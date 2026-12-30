#!/usr/bin/env node
/**
 * enrich_posts.js — Generates sharp parody roast + "plain English translation" cards
 * for Trump's social media posts using personal AGY CLI (never corporate AWS Bedrock).
 *
 * Writes to public/data/all-caps/roasts.json (keyed by post ID) so ingest runs never overwrite roasts.
 *
 * Usage:
 *   node enrich_posts.js                  # Roast latest 20 un-roasted original text posts
 *   node enrich_posts.js --limit 30       # Roast up to N posts
 *   node enrich_posts.js --bursts         # Prioritize posts from the biggest bursts
 *   node enrich_posts.js --batch-size 5   # Posts per AGY call (default: 5)
 *   node enrich_posts.js --id 117836...   # Roast a specific post ID
 *   node enrich_posts.js --ids-file path  # Roast ALL eligible posts listed in a JSON array file (ignores --limit; rewrites file with any failed IDs)
 *   node enrich_posts.js --force          # Re-roast posts even if they already exist in roasts.json (with --id or --ids-file)
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { execFileSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, 'public/data/all-caps');
const MANIFEST_PATH = join(OUT_DIR, 'manifest.json');
const VELOCITY_PATH = join(OUT_DIR, 'velocity.json');
const ROASTS_PATH = join(OUT_DIR, 'roasts.json');

const AGY_BIN = process.env.AGY_BIN ?? 'agy';

const ROAST_SCHEMA = JSON.stringify({
    type: 'object',
    properties: {
        items: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    id:          { type: 'string' },
                    roast:       { type: 'string' },
                    translation: { type: 'string' },
                    vibe:        { type: 'string' },
                },
                required: ['id', 'roast', 'translation', 'vibe'],
            },
        },
    },
    required: ['items'],
});

function parseArgs(argv) {
    const args = { limit: 20, batchSize: 5, burstsOnly: false, targetId: null, idsFile: null, force: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--limit' && argv[i + 1]) args.limit = parseInt(argv[++i], 10);
        else if (a === '--batch-size' && argv[i + 1]) args.batchSize = Math.max(1, parseInt(argv[++i], 10));
        else if (a === '--bursts') args.burstsOnly = true;
        else if (a === '--id' && argv[i + 1]) args.targetId = argv[++i];
        else if (a === '--ids-file' && argv[i + 1]) args.idsFile = argv[++i];
        else if (a === '--force') args.force = true;
    }
    return args;
}

function callAgy(prompt) {
    // Strip any corporate AWS/Bedrock env vars to guarantee personal AGY only
    const env = { ...process.env };
    delete env.CLAUDE_CODE_USE_BEDROCK;
    delete env.AWS_REGION;
    delete env.AWS_DEFAULT_REGION;
    delete env.AWS_PROFILE;
    delete env.AWS_ACCESS_KEY_ID;
    delete env.AWS_SECRET_ACCESS_KEY;
    delete env.ANTHROPIC_API_KEY;
    delete env.ANTHROPIC_BASE_URL;

    return execFileSync(
        AGY_BIN,
        ['--print', prompt, '--output-format', 'json', '--json-schema', ROAST_SCHEMA, '--print-timeout', '120s', '--no-server'],
        { encoding: 'utf8', timeout: 135000, env, maxBuffer: 4 * 1024 * 1024 }
    );
}

function parseJSON(raw) {
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('No JSON found in AGY response');
    const obj = JSON.parse(match[0]);
    if (obj && !obj.items && typeof obj.result === 'string') return parseJSON(obj.result);
    if (obj && !obj.items && obj.structured_output && typeof obj.structured_output === 'object') return obj.structured_output;
    if (obj && !obj.items && obj.response && typeof obj.response === 'string') return parseJSON(obj.response);
    return obj;
}

function buildPrompt(posts) {
    const payload = posts.map((p) => {
        const text = p.text || '';
        const entry = {
            id: p.id,
            date: p.date,
            platform: p.platform,
            allCapsPct: p.allCapsPct,
            text,
        };
        if (text.length >= 3990) {
            entry.archiveTruncated = true;
        }
        return entry;
    });
    return `You are writing for "ALL CAPS: Translated" in the unmistakable comedic voice of golden-era Cracked.com and Seanbaby: ruthless, absurd, hyper-specific, mock-heroic, and joyfully unimpressed.
For each social media post below by Donald Trump, write:
- "roast": 2-3 punchy, blistering sentences packed with hyper-specific, absurdly vivid analogies, escalating disbelief, and mock-scientific/sports-commentary/action-movie framing aimed squarely at the exact claims, logic, contradictions, and self-mythology in the post. (Smart, merciless, and funny — NOT hateful, NO slurs, NO calls for violence.)
- "translation": 1 short, deadpan sentence translating what he is actually saying into calm, plain English.
- "vibe": a 1-2 word mood tag (e.g. "Full Meltdown", "Humble Brag", "Late-Night Grievance", "Old Man Yells", "Promo Mode", "Victory Lap", "Random Shoutout", "Conspiracy Hour").

Style & content rules:
- Channel Seanbaby / classic Cracked.com: invent ridiculously specific comparisons (forgotten 90s appliances, cursed infomercials, feral bowling alleys, low-level RPG bosses, gas-station legal advice) instead of generic late-night filler.
- Hit the exact bizarre phrases, numbers, name-drops, and logic pretzels actually in the post.
- BANNED AI-comedy crutches — do NOT use: "Nothing says...", "According to Trump...", "Bonus points for...", "is the [X] equivalent of...", "peak [X] energy", "Even while...", "Yelp review", "participation trophy", "gold-star", or "thank-you card".
- Keep analogies fresh and non-repetitive across a batch (never reuse the same prop/metaphor twice).
- Vary your sentence rhythm and openings across posts.
- Focus strictly on the substance, rhetoric, timing, and tone of the post.
- NEVER joke about stray spaces inside URLs, broken/unclickable hyperlinks, non-breaking spaces, "\\n" escape characters, or scraping/formatting glitches — those are upstream archive HTML-stripping artifacts.
- If a post has "archiveTruncated": true, the upstream archive API clipped the end of the text — do NOT joke about the post cutting off mid-word or hitting a character limit.

Keep every entry grounded in the exact text of that post. Return ONLY valid JSON matching the schema with an "items" array containing the exact "id" for each post.

Posts:
${JSON.stringify(payload, null, 2)}`;
}

function loadCandidatePosts(args, roasts) {
    const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
    const velocity = existsSync(VELOCITY_PATH) ? JSON.parse(readFileSync(VELOCITY_PATH, 'utf8')) : null;
    const candidates = [];

    if (args.targetId) {
        for (const m of manifest.months) {
            const rows = JSON.parse(readFileSync(join(OUT_DIR, m.file), 'utf8'));
            const hit = rows.find((r) => r.id === args.targetId);
            if (hit) return [hit];
        }
        return [];
    }

    const isBareRT = (text) => /^RT:\s*https?:\/\/\S+\s*$/i.test((text || '').trim());

    if (args.idsFile) {
        if (!existsSync(args.idsFile)) return [];
        const rawIds = JSON.parse(readFileSync(args.idsFile, 'utf8'));
        const wanted = new Set(Array.isArray(rawIds) ? rawIds.map(String) : []);
        if (wanted.size === 0) return [];
        for (const m of manifest.months) {
            const rows = JSON.parse(readFileSync(join(OUT_DIR, m.file), 'utf8'));
            for (const r of rows) {
                if (!wanted.has(String(r.id))) continue;
                if (r.repost || (!args.force && roasts[r.id])) continue;
                if (!r.text || r.text.length < 30 || isBareRT(r.text)) continue;
                candidates.push(r);
            }
        }
        return candidates;
    }

    if (args.burstsOnly && velocity?.bursts?.length) {
        const sampleIds = new Set(velocity.bursts.map((b) => b.sampleId));
        for (const m of manifest.months) {
            const rows = JSON.parse(readFileSync(join(OUT_DIR, m.file), 'utf8'));
            for (const r of rows) {
                if (sampleIds.has(r.id) && !roasts[r.id] && r.text && r.text.length >= 25 && !isBareRT(r.text)) {
                    candidates.push(r);
                }
            }
        }
        return candidates.slice(0, args.limit);
    }

    // Default: newest un-roasted original posts with substantive text
    for (const m of manifest.months) {
        const rows = JSON.parse(readFileSync(join(OUT_DIR, m.file), 'utf8'));
        for (const r of rows) {
            if (r.repost || roasts[r.id]) continue;
            if (!r.text || r.text.length < 30 || isBareRT(r.text)) continue;
            candidates.push(r);
            if (candidates.length >= args.limit) return candidates;
        }
    }
    return candidates;
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    if (!existsSync(MANIFEST_PATH)) {
        console.error('Missing manifest.json — run `node ingest_posts.js` first.');
        process.exit(1);
    }

    const roasts = existsSync(ROASTS_PATH) ? JSON.parse(readFileSync(ROASTS_PATH, 'utf8')) : {};
    const candidates = loadCandidatePosts(args, roasts);
    if (candidates.length === 0) {
        if (args.idsFile && existsSync(args.idsFile)) {
            writeFileSync(args.idsFile, '[]\n');
        }
        console.log('No un-roasted candidate posts found.');
        return;
    }

    console.log(`Roasting ${candidates.length} posts in batches of ${args.batchSize} via personal AGY...`);
    let saved = 0;
    const completedIds = new Set();

    for (let i = 0; i < candidates.length; i += args.batchSize) {
        const batch = candidates.slice(i, i + args.batchSize);
        const batchNum = Math.floor(i / args.batchSize) + 1;
        const totalBatches = Math.ceil(candidates.length / args.batchSize);
        console.log(`  Batch ${batchNum}/${totalBatches} (${batch.length} posts)...`);
        try {
            const raw = callAgy(buildPrompt(batch));
            const parsed = parseJSON(raw);
            const items = parsed?.items || [];
            const now = new Date().toISOString();
            for (const item of items) {
                if (!item.id || !item.roast) continue;
                const id = String(item.id);
                roasts[id] = {
                    roast: item.roast.trim(),
                    translation: (item.translation || '').trim(),
                    vibe: (item.vibe || 'Post').trim(),
                    generatedAt: now,
                };
                completedIds.add(id);
                saved++;
            }
            writeFileSync(ROASTS_PATH, JSON.stringify(roasts, null, 2));
            console.log(`    ✓ saved ${items.length} roasts (total stored: ${Object.keys(roasts).length})`);
        } catch (err) {
            console.error(`    ✗ batch ${batchNum} failed: ${err.message}`);
        }
    }

    if (args.idsFile) {
        const remainingIds = candidates
            .map((c) => String(c.id))
            .filter((id) => !completedIds.has(id) && (args.force || !roasts[id]));
        writeFileSync(args.idsFile, JSON.stringify(remainingIds, null, 2) + '\n');
        if (remainingIds.length > 0) {
            console.error(`\nIncomplete: ${remainingIds.length} post(s) still un-roasted (saved back to ${args.idsFile}).`);
            process.exit(1);
        }
    }

    console.log(`\nDone. Added ${saved} new roasts → ${ROASTS_PATH}`);
}

main().catch((err) => {
    console.error('Fatal:', err);
    process.exit(1);
});
