# resume.md — Trump's Toadies Session Handoff

**Last Updated:** December 23, 2026 (`main` @ `a19e284` + this handoff)
**Status:** Clean working tree, pushed to `origin/main`, mirrored to Optiplex, live on GitHub Pages. Automated ALL CAPS cron job live on `optiplex` (`mcirioli`).

## Live URLs & State
* **Primary:** https://trumpstoadies.com (GitHub Pages, HTTP/2 200 verified)
* **Alias:** https://trumpsbootlickers.com (301 redirect)
* **Optiplex Mirror:** `/export/homeassistant/trumpstoadies/dist/`
* **High-Water Marks (`state/.vote_state.json`, gitignored):**
  * `lastHouseRoll`: **383** (Dec 21, 2026)
  * `lastSenateRoll`: **340** (Dec 20, 2026)
  * `totalIngested`: **289**
* **Dataset Totals:**
  * **313** tracked substantive events (**111** Senate, **202** House)
  * **94,475** voting actions across **541** ranked lawmakers (**103** Senate, **438** House)
  * **313** entries in `src/data/events_meta.json` (0 missing, 0 failed, 0 orphaned)
  * **896** static pages built by Astro
  * **0** remaining `proVote=Yea` alignment anomalies
* **ALL CAPS Social Archive (`public/data/all-caps/`):**
  * **14,782** current-term posts (`2025-01-20` → `2026-12-23`) across **24** monthly shards (**8.9 MB** total, lazy-loaded client-side)
  * **21/day** average, **634** posting bursts (5+ posts, ≤15m gaps), peak day **2026-11-03 (190 posts)**, busiest burst **148 posts in 98.8 min** (`2025-12-01`)
  * **208** AGY parody roasts in `public/data/all-caps/roasts.json` (newest ~165 posts + all 43 eligible top burst highlights)

## What Was Done This Session (Dec 18–23, 2026)
1. **`e0302da` — Ingested 12 new votes (0 unmatched):**
   * Senate Rolls 321–338 (10 confirmations: 5 district judges, 5th Cir. judge Gregory Todd Butler, FTC/ODNI/CPSC/Colombia ambassador).
   * House Rolls 381–382 (`S. 2440`, `S. 6088`).
2. **`030007b` — Broadened vote capture & ingested 4 skipped votes:**
   * Updated `check_new_votes.js` to capture House `"On Motion to Suspend the Rules and Concur"`, Senate `"On the Motion"` concurrence motions, and Senate `"Confirmation: En Bloc Nominations"` (even when `<question>` is omitted in `vote_menu` XML).
   * Ingested Senate Rolls **331** (en bloc confirmations), **333** (`S. 4668` concurrence, prefixed `sen-s-4668-119-2-r333` to preserve Sep 28 Roll 250), **339** (`S. 1353` concurrence), and House Roll **383** (`H.R. 6504` Haiti Economic Lift Program Extension Act).
3. **`a17f9c7` — Full corpus re-enrichment via AGY & pipeline switch:**
   * Re-enriched all **313 active events** via **personal AGY** (no AWS Bedrock). Removed 8 orphaned cloture/procedural keys (including stuck `2026-06-11-pn-851-7-motion-to-invoke-cloture-just`).
   * Fixed swapped `why_yes`/`why_no` fields (e.g. `S.J.Res. 37`), removed generic/fabricated `trump_signal` claims (e.g. `H.R. 6504`), identified legislative vehicle swaps (`S. 1383` → SAVE America Act, `S. 1318` → FISA §702).
   * Updated `enrich_pending.js` to call `agy --print --output-format json --json-schema ...` by default and explicitly strip `CLAUDE_CODE_USE_BEDROCK` and `AWS_*` env vars (Ollama fallback only if `agy` is unavailable or `USE_OLLAMA=1`).
4. **`288c96e` — Fixed 23 inverted `proVote` alignments (5,450 action rows):**
   * Flipped `pro` ↔ `anti` on 23 events that had been coded `proVote: "Yea"` despite R majorities voting Nay and D majorities voting Yea (Iran War Powers resolutions, CRA disapprovals, `H.J.Res. 72`, `H.R. 2913`, `H.Res. 518`, `H.R. 5408`, `H.Res. 1140`, `H.R. 9237`, `S.Res. 616`, `S.Res. 932`, `S.Amdt. 6715`, `H.R. 1834`).
   * Cleaned all 23 `trump_signal` strings and recalculated `src/data/rankings.json`.
   * Top 3 Senate: Alan Armstrong (R-OK) `100% (6/6)`, Jon Husted (R-OH) `100% (91/91)`, Lindsey Graham (R-SC) `100% (38/38)`.
   * Top 3 House: Tony Gonzales (R-TX) `100% (80/80)`, Dan Crenshaw (R-TX) `99.4% (179/180)`, Neal P. Dunn (R-FL) `99.2% (132/133)`.
5. **`d415af4` → `a19e284` — Automated ALL CAPS cron updater on `optiplex` (`mcirioli`):**
   * Added `--ids-file` support to `enrich_posts.js` (ignores `--limit`, batches through **all** newly ingested eligible posts, leaves failed IDs queued and exits non-zero so partial batches are never pushed).
   * Added `update_all_caps.sh` with `flock`, `AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1`, AWS/Bedrock env stripping, auto-commit/push to `origin/main` (triggers GitHub Pages deploy), and local `dist/` mirror sync to `/export/homeassistant/trumpstoadies/dist/`.
   * Cloned repo to `/home/mcirioli/trumpstoadies-sync`, updated `github.com` `known_hosts`, initialized `state/.social_state.json`, verified `agy` `1.6.3` auth as `mikecirioli@gmail.com` (`consumer`), and installed cron entry (`15 */8 * * *` → `00:15`, `08:15`, `16:15` UTC).
   * Documented full service dependencies in `ENGINEERING.md`.

## Important Notes for Next Session
* **Corporate Bedrock Warning:** `CLAUDE_CODE_USE_BEDROCK` and `AWS_REGION` are set in the shell env. **Do not** run `/usr/bin/claude` directly for this personal project — use **AGY** (`enrich_pending.js` already strips Bedrock env vars).
* **120th Congress Rollover (Jan 2027):** When the new Congress convenes in January 2027, update `CONGRESS`, `SESSION`, and `YEAR` in `check_new_votes.js` and reset/track the new roll numbers cleanly.
* **Large File Warning:** `src/data/actions.json` is now **62.44 MB** (GitHub warns above 50 MB). Consider splitting by year/congress or switching to compact JSON (no pretty-print) in a future maintenance pass.
* **Duplicate Prefix Watch:** `ingest_vote.js` derives `autoPrefix` from `legisNum`, so multiple floor votes on the same bill number in one session can overwrite each other unless `--prefix` is passed (e.g. `sen-s-4668-119-2-r333`).
* **Standard Sync Command Sequence:**
  1. `node check_new_votes.js`
  2. Handle any unmatched members in `legislators-current.yaml` + `src/data/subjects.json`
  3. `node enrich_pending.js` (uses AGY by default)
  4. `npm run rankings && npm run build`
  5. `rsync -av --delete dist/ root@optiplex:/export/homeassistant/trumpstoadies/dist/`
  6. Update `CONTINUE.md`, commit, `git push origin main`, and verify GitHub Actions + `curl -sI https://trumpstoadies.com`.
* **ALL CAPS Sync Command Sequence:**
  1. `node ingest_posts.js --incremental` (uses Factba.se API; use `--by-day --since YYYY-MM-DD --until YYYY-MM-DD` to bypass the 10k pagination cap for backfills)
  2. `node enrich_posts.js --limit 20` (or `--bursts --limit 60`, runs personal AGY with Bedrock stripped)
  3. `npm run build` && deploy dist/ to Optiplex + push to `origin/main`.
* **Automated ALL CAPS Updater (Optiplex Cron, added Dec 23, 2026):**
  * Runs on **`optiplex`** as **`mcirioli`** every 8 hours (`15 */8 * * *` → `00:15`, `08:15`, `16:15` UTC) from `/home/mcirioli/trumpstoadies-sync/update_all_caps.sh`.
  * **Log file:** `/home/mcirioli/trumpstoadies-sync/state/all-caps-update.log`
  * Uses `node enrich_posts.js --ids-file state/.pending_roast_ids.json --batch-size 10` to roast **all** newly ingested eligible posts (never touches backlog), pushes `public/data/all-caps/` to `origin/main` (triggers GitHub Pages deploy), and mirrors `dist/` to `/export/homeassistant/trumpstoadies/dist/`.
  * **Dependencies:** personal `agy` (`/home/mcirioli/.local/bin/agy`, `mikecirioli@gmail.com`) with `AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1`, GitHub SSH push access for `mcirioli`, and Node (`v20.20.2` on optiplex — `sitemap@10.0.0` warns it wants `>=22.22.1`). See `ENGINEERING.md` for full details.
  * **Watch items over next few days:** verify first live cron run (build on Node 20, push, GitHub Pages deploy), and check whether 0-new-post runs trigger empty timestamp-only commits in `manifest.json`/`velocity.json` (add `NEW_COUNT > 0` guard if needed).
* **Deferred — Daily Votes Cron (Optiplex):**
  * Hold for now (especially with **120th Congress rollover in Jan 2027**). If added later, schedule 1x/day isolated from ALL CAPS (e.g. `30 4 * * *` UTC), copy `state/.vote_state.json` to `optiplex`, share a `flock` lock file, and stop without pushing on unmatched members or failed enrichments.
* **ALL CAPS Roast Backfill Deferred Options (Dec 23, 2026):**
  * Current term has **8,797** eligible substantive text posts (≥30 chars, excluding reposts and bare `RT: https://...` links).
  * First wave is **done** (**208** roasts stored via personal AGY); remaining ~8,595 eligible posts are deferred:
    * **Option 2 (AGY bulk):** Resume `node enrich_posts.js --limit 500 --batch-size 15` in chunks (saves after every batch; ~5–6 hrs total at single-threaded pace, uses AGY quota).
    * **Option 3 (Local Ollama):** Add Ollama fallback support to `enrich_posts.js` (mirroring `enrich_pending.js`) for free, zero-quota bulk backfill.
