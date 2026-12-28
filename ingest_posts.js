#!/usr/bin/env node
/**
 * ingest_posts.js — Ingests Donald Trump's social media posts from Roll Call Factba.se API
 * into compact monthly JSON shards under public/data/all-caps/ plus precomputed velocity/burst stats.
 *
 * Usage:
 *   node ingest_posts.js                  # Backfill/update current term (since 2025-01-20)
 *   node ingest_posts.js --incremental    # Fetch only new posts since high-water mark
 *   node ingest_posts.js --since 2024-01-01
 *   node ingest_posts.js --all            # Pull full archive (2009–present)
 *   node ingest_posts.js --max-pages 5    # Cap pages for quick test
 *   node ingest_posts.js --by-day --since 2025-01-20 --until 2025-10-11
 *   node ingest_posts.js --recompute      # Recompute velocity.json & manifest.json from local shards
 *   node ingest_posts.js --delay 250      # Delay in ms between API requests (default: 150)
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, 'public/data/all-caps');
const STATE_DIR = join(__dirname, 'state');
const STATE_FILE = join(STATE_DIR, '.social_state.json');
const API_BASE = 'https://rollcall.com/api/factbase/social';

// Burst detection thresholds
const BURST_MAX_GAP_SEC = 15 * 60; // 15 min max gap between consecutive posts in a burst
const BURST_MIN_POSTS = 5;         // Minimum posts to qualify as a burst

// ── CLI Args ──────────────────────────────────────────────────────────────────

function parseArgs(argv) {
    const args = {
        since: '2025-01-20',
        until: null,
        all: false,
        incremental: false,
        recompute: false,
        byDay: false,
        maxPages: Infinity,
        delayMs: 150,
    };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--all') { args.all = true; args.since = '2009-01-01'; }
        else if (a === '--incremental') args.incremental = true;
        else if (a === '--recompute') args.recompute = true;
        else if (a === '--by-day') args.byDay = true;
        else if (a === '--since' && argv[i + 1]) args.since = argv[++i];
        else if (a === '--until' && argv[i + 1]) args.until = argv[++i];
        else if (a === '--max-pages' && argv[i + 1]) args.maxPages = parseInt(argv[++i], 10);
        else if (a === '--delay' && argv[i + 1]) args.delayMs = parseInt(argv[++i], 10);
    }
    return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function calcAllCapsPct(text) {
    if (!text) return 0;
    const letters = text.match(/[a-zA-Z]/g);
    if (!letters || letters.length < 10) return 0;
    const upper = letters.filter((c) => c === c.toUpperCase()).length;
    return Math.round((upper / letters.length) * 100);
}

function getETParts(isoStr) {
    const d = new Date(isoStr);
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        weekday: 'short',
        hour12: false,
    });
    const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
    const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const hour = parseInt(parts.hour, 10) % 24;
    return {
        dateKey: `${parts.year}-${parts.month}-${parts.day}`,
        monthKey: `${parts.year}-${parts.month}`,
        hour,
        dow: dowMap[parts.weekday] ?? 0,
    };
}

function cleanUrlSpaces(text, urls) {
    if (!text) return text;
    if (Array.isArray(urls) && urls.length > 0) {
        for (const u of urls) {
            if (!u || typeof u !== 'string') continue;
            // Escape regex chars, then allow optional whitespace between any two characters
            // so Factba.se's </span><span> HTML-strip spaces inside URLs collapse back to clean URLs.
            const tokens = u.match(/[.*+?^${}()|[\]\\]|./g).map((c) =>
                /[.*+?^${}()|[\]\\]/.test(c) ? '\\' + c : c
            );
            const pattern = new RegExp(tokens.join('\\s*'), 'g');
            text = text.replace(pattern, u);
        }
    }
    return text;
}

function normalizePost(raw) {
    const social = raw.social || {};
    const date = raw.date;
    const ts = Math.floor(new Date(date).getTime() / 1000);
    const rawText = (raw.text || social.post_text || '').trim();
    const text = cleanUrlSpaces(rawText, social.urls);
    const repost = Boolean(social.repost_flag);
    const quote = Boolean(social.quote_flag);
    const deleted = Boolean(raw.deleted_flag);
    const media = Number(social.media_count || 0);
    const likes = Number(social.favorite_count || 0);
    const reposts = Number(social.repost_count || 0);
    const words = Number(raw.word_count || (text ? text.split(/\s+/).length : 0));

    return {
        id: String(raw.id || raw.document_id),
        date,
        ts,
        platform: raw.platform || 'Truth Social',
        text,
        url: raw.post_url || '',
        repost,
        quote,
        deleted,
        media,
        likes,
        reposts,
        words,
        allCapsPct: repost ? 0 : calcAllCapsPct(text),
    };
}

async function fetchJson(url, retries = 4) {
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const res = await fetch(url, {
                headers: { 'User-Agent': 'TrumpsToadiesBot/1.0 (+https://trumpstoadies.com)' },
                signal: AbortSignal.timeout(25000),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        } catch (err) {
            if (attempt === retries) throw err;
            const wait = 1000 * attempt * attempt;
            console.warn(`  [retry ${attempt}/${retries}] ${err.message} — waiting ${wait}ms`);
            await sleep(wait);
        }
    }
}

async function fetchPlatformCounts() {
    const [all, tw, ts, del] = await Promise.all([
        fetchJson(`${API_BASE}?sort=date&sort_order=desc&page=1`),
        fetchJson(`${API_BASE}?platform=Twitter&page=1`),
        fetchJson(`${API_BASE}?platform=Truth+Social&page=1`),
        fetchJson(`${API_BASE}?deleted=true&page=1`),
    ]);
    return {
        total: all?.meta?.total_hits || 0,
        twitter: tw?.meta?.total_hits || 0,
        truthSocial: ts?.meta?.total_hits || 0,
        deleted: del?.meta?.total_hits || 0,
    };
}

// ── Load & Save Monthly Shards ────────────────────────────────────────────────

function loadExistingShards() {
    const byId = new Map();
    if (!existsSync(OUT_DIR)) return byId;
    for (const file of readdirSync(OUT_DIR)) {
        if (!/^posts-\d{4}-\d{2}\.json$/.test(file)) continue;
        const rows = JSON.parse(readFileSync(join(OUT_DIR, file), 'utf8'));
        for (const r of rows) byId.set(r.id, r);
    }
    return byId;
}

function computeBurstsAndStats(posts) {
    // Sort ascending for burst & gap computation
    const asc = [...posts].sort((a, b) => a.ts - b.ts);

    // Clear old burstId
    for (const p of asc) delete p.burstId;

    const bursts = [];
    let group = [];
    const flushGroup = () => {
        if (group.length >= BURST_MIN_POSTS) {
            const first = group[0];
            const last = group[group.length - 1];
            const durationSec = Math.max(1, last.ts - first.ts);
            const avgGapSec = Math.round(durationSec / (group.length - 1));
            const burstId = `b-${first.date.slice(0, 16).replace(/[:T]/g, '-')}`;
            for (const p of group) p.burstId = burstId;
            const origCount = group.filter((p) => !p.repost).length;
            const sample = group.find((p) => !p.repost && p.text.length > 20) || first;
            bursts.push({
                id: burstId,
                startDate: first.date,
                endDate: last.date,
                startTs: first.ts,
                endTs: last.ts,
                count: group.length,
                originals: origCount,
                durationMin: Math.round((durationSec / 60) * 10) / 10,
                avgGapSec,
                postsPerMin: Math.round((group.length / Math.max(durationSec / 60, 0.5)) * 10) / 10,
                monthKey: first.date.slice(0, 7),
                sampleId: sample.id,
                sampleText: sample.text.slice(0, 180),
            });
        }
        group = [];
    };

    let longestQuietSec = 0;
    let longestQuietStart = null;
    let longestQuietEnd = null;

    for (let i = 0; i < asc.length; i++) {
        const cur = asc[i];
        if (i === 0) {
            group = [cur];
            continue;
        }
        const prev = asc[i - 1];
        const gap = cur.ts - prev.ts;
        if (gap > longestQuietSec) {
            longestQuietSec = gap;
            longestQuietStart = prev.date;
            longestQuietEnd = cur.date;
        }
        if (gap <= BURST_MAX_GAP_SEC) {
            group.push(cur);
        } else {
            flushGroup();
            group = [cur];
        }
    }
    flushGroup();

    // Sort bursts by count desc, then rate desc
    bursts.sort((a, b) => b.count - a.count || b.postsPerMin - a.postsPerMin);

    // Daily, hourly (ET), and day-of-week aggregates
    const dailyMap = new Map();
    const byHourET = Array(24).fill(0);
    const byDow = Array(7).fill(0);
    let totalOriginals = 0;
    let totalReposts = 0;
    let totalDeleted = 0;
    let totalWords = 0;
    let capsSum = 0;
    let capsCount = 0;

    for (const p of asc) {
        const et = getETParts(p.date);
        byHourET[et.hour]++;
        byDow[et.dow]++;
        if (p.repost) totalReposts++; else totalOriginals++;
        if (p.deleted) totalDeleted++;
        totalWords += p.words || 0;
        if (!p.repost && p.allCapsPct > 0) {
            capsSum += p.allCapsPct;
            capsCount++;
        }
        let d = dailyMap.get(et.dateKey);
        if (!d) {
            d = { date: et.dateKey, total: 0, orig: 0, re: 0 };
            dailyMap.set(et.dateKey, d);
        }
        d.total++;
        if (p.repost) d.re++; else d.orig++;
    }

    const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    let peakDay = null;
    for (const d of daily) {
        if (!peakDay || d.total > peakDay.count) {
            peakDay = { date: d.date, count: d.total, orig: d.orig, re: d.re };
        }
    }

    let peakHourIdx = 0;
    for (let h = 1; h < 24; h++) {
        if (byHourET[h] > byHourET[peakHourIdx]) peakHourIdx = h;
    }

    const oldest = asc[0]?.date || null;
    const newest = asc[asc.length - 1]?.date || null;
    const spanDays = oldest && newest
        ? Math.max(1, Math.round(((asc[asc.length - 1].ts - asc[0].ts) / 86400) * 10) / 10)
        : 1;

    return {
        summary: {
            totalPosts: asc.length,
            originals: totalOriginals,
            reposts: totalReposts,
            deleted: totalDeleted,
            totalWords,
            avgPerDay: Math.round((asc.length / spanDays) * 10) / 10,
            daysTracked: Math.round(spanDays),
            oldestDate: oldest,
            newestDate: newest,
            peakDay,
            peakHourET: { hour: peakHourIdx, count: byHourET[peakHourIdx] },
            burstCount: bursts.length,
            postsInBursts: bursts.reduce((s, b) => s + b.count, 0),
            busiestBurst: bursts[0] || null,
            longestQuietHours: Math.round((longestQuietSec / 3600) * 10) / 10,
            longestQuietStart,
            longestQuietEnd,
            avgAllCapsPct: capsCount ? Math.round((capsSum / capsCount) * 10) / 10 : 0,
        },
        daily,
        byHourET,
        byDow,
        bursts: bursts.slice(0, 60),
        burstThreshold: { minPosts: BURST_MIN_POSTS, maxGapMin: BURST_MAX_GAP_SEC / 60 },
    };
}

function writeShardsAndMeta(byId, allTimeMeta) {
    mkdirSync(OUT_DIR, { recursive: true });
    mkdirSync(STATE_DIR, { recursive: true });

    const allPosts = [...byId.values()].sort((a, b) => b.ts - a.ts);
    const velocity = computeBurstsAndStats(allPosts);

    // Group into monthly shards
    const monthBuckets = new Map();
    for (const p of allPosts) {
        const key = getETParts(p.date).monthKey;
        if (!monthBuckets.has(key)) monthBuckets.set(key, []);
        monthBuckets.get(key).push(p);
    }

    const months = [];
    const sortedKeys = [...monthBuckets.keys()].sort((a, b) => b.localeCompare(a));
    for (const key of sortedKeys) {
        const rows = monthBuckets.get(key).sort((a, b) => b.ts - a.ts);
        const filename = `posts-${key}.json`;
        const json = JSON.stringify(rows);
        writeFileSync(join(OUT_DIR, filename), json);
        months.push({
            key,
            file: filename,
            count: rows.length,
            originals: rows.filter((r) => !r.repost).length,
            bursts: rows.filter((r) => Boolean(r.burstId)).length,
            sizeBytes: Buffer.byteLength(json, 'utf8'),
        });
    }

    const generated = new Date().toISOString();
    const manifest = {
        generated,
        source: 'https://rollcall.com/factbase/trump/topic/social/',
        totalPosts: velocity.summary.totalPosts,
        totalOriginals: velocity.summary.originals,
        totalReposts: velocity.summary.reposts,
        oldestDate: velocity.summary.oldestDate,
        newestDate: velocity.summary.newestDate,
        allTimeMeta: allTimeMeta || null,
        months,
    };

    writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
    writeFileSync(join(OUT_DIR, 'velocity.json'), JSON.stringify({ generated, ...velocity }));

    const state = {
        updatedAt: generated,
        newestDate: velocity.summary.newestDate,
        oldestDate: velocity.summary.oldestDate,
        totalStored: velocity.summary.totalPosts,
        allTimeMeta: allTimeMeta || null,
    };
    writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

    console.log(`\nSaved ${allPosts.length} posts across ${months.length} monthly shards → ${OUT_DIR}`);
    console.log(`Velocity: ${velocity.summary.avgPerDay}/day | ${velocity.summary.burstCount} bursts | Peak day: ${velocity.summary.peakDay?.date} (${velocity.summary.peakDay?.count})`);
    if (velocity.summary.busiestBurst) {
        const b = velocity.summary.busiestBurst;
        console.log(`Busiest burst: ${b.count} posts in ${b.durationMin} min (${b.startDate} → ${b.endDate})`);
    }
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
    const args = parseArgs(process.argv.slice(2));
    mkdirSync(OUT_DIR, { recursive: true });
    mkdirSync(STATE_DIR, { recursive: true });

    const byId = loadExistingShards();
    const prevState = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {};
    console.log(`Loaded ${byId.size} existing local posts.`);

    if (args.recompute) {
        writeShardsAndMeta(byId, prevState.allTimeMeta || null);
        return;
    }

    const sinceTs = Math.floor(new Date(`${args.since}T00:00:00Z`).getTime() / 1000);
    const highWaterTs = args.incremental && prevState.newestDate
        ? Math.floor(new Date(prevState.newestDate).getTime() / 1000)
        : null;

    console.log(`Querying Factba.se platform counts...`);
    const allTimeMeta = await fetchPlatformCounts();
    console.log(`All-time remote: ${allTimeMeta.total} total (${allTimeMeta.twitter} Twitter, ${allTimeMeta.truthSocial} Truth Social, ${allTimeMeta.deleted} deleted)`);

    if (args.byDay) {
        const endDate = args.until || new Date().toISOString().slice(0, 10);
        const start = new Date(`${args.since}T00:00:00Z`);
        const end = new Date(`${endDate}T00:00:00Z`);
        const dates = [];
        for (let d = new Date(end); d >= start; d.setUTCDate(d.getUTCDate() - 1)) {
            dates.push(d.toISOString().slice(0, 10));
        }
        console.log(`Day-by-day backfill: ${dates.length} days (${endDate} → ${args.since})...`);
        let added = 0;
        let updated = 0;
        for (let i = 0; i < dates.length; i++) {
            const day = dates[i];
            let p = 1;
            let dayAdded = 0;
            while (true) {
                const json = await fetchJson(`${API_BASE}?date=${day}&sort=date&sort_order=desc&page=${p}`);
                const rows = json?.data || [];
                if (rows.length === 0) break;
                for (const raw of rows) {
                    const post = normalizePost(raw);
                    if (byId.has(post.id)) { byId.set(post.id, post); updated++; }
                    else { byId.set(post.id, post); added++; dayAdded++; }
                }
                if (!json?.meta?.pagination?.next_page || p >= (json?.meta?.page_count || 1)) break;
                p++;
                if (args.delayMs > 0) await sleep(args.delayMs);
            }
            if (i === 0 || (i + 1) % 25 === 0 || i === dates.length - 1) {
                console.log(`  [${i + 1}/${dates.length}] ${day} (+${added} new, ${updated} upd, total=${byId.size})`);
            }
            if (args.delayMs > 0) await sleep(args.delayMs);
        }
        writeShardsAndMeta(byId, allTimeMeta);
        return;
    }

    let page = 1;
    let added = 0;
    let updated = 0;
    let stop = false;

    console.log(
        highWaterTs
            ? `Incremental sync down to ${prevState.newestDate}...`
            : `Fetching posts down to ${args.since} (maxPages=${args.maxPages === Infinity ? '∞' : args.maxPages})...`
    );

    while (!stop && page <= args.maxPages) {
        const url = `${API_BASE}?sort=date&sort_order=desc&page=${page}`;
        const json = await fetchJson(url);
        const rows = json?.data || [];
        if (rows.length === 0) break;

        let olderThanCutoff = 0;
        let seenExistingCount = 0;
        for (const raw of rows) {
            const p = normalizePost(raw);
            if (highWaterTs && p.ts <= highWaterTs && byId.has(p.id)) {
                seenExistingCount++;
            }
            if (p.ts < sinceTs && !highWaterTs) {
                olderThanCutoff++;
                continue;
            }
            if (byId.has(p.id)) {
                // Keep fresher counts/deleted flag
                byId.set(p.id, p);
                updated++;
            } else {
                byId.set(p.id, p);
                added++;
            }
        }

        const firstDate = rows[0]?.date?.slice(0, 10);
        const lastDate = rows[rows.length - 1]?.date?.slice(0, 10);
        if (page === 1 || page % 10 === 0 || olderThanCutoff === rows.length || (highWaterTs && seenExistingCount === rows.length)) {
            console.log(`  page ${page}/${json?.meta?.page_count || '?'} [${firstDate}..${lastDate}] (+${added} new, ${updated} upd, total=${byId.size})`);
        }

        if (highWaterTs && seenExistingCount === rows.length) {
            console.log(`  Reached high-water mark (${prevState.newestDate}). Stopping.`);
            stop = true;
            break;
        }
        if (!highWaterTs && olderThanCutoff === rows.length) {
            console.log(`  Passed cutoff ${args.since}. Stopping.`);
            stop = true;
            break;
        }
        if (!json?.meta?.pagination?.next_page) break;

        page++;
        if (args.delayMs > 0) await sleep(args.delayMs);
    }

    writeShardsAndMeta(byId, allTimeMeta);
}

main().catch((err) => {
    console.error('Fatal:', err);
    process.exit(1);
});
