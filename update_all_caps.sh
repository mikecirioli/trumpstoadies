#!/usr/bin/env bash
set -euo pipefail

# update_all_caps.sh — Automated incremental ALL CAPS feed updater
# 1. Pulls latest origin/main (if clean)
# 2. Snapshots existing post IDs and runs `ingest_posts.js --incremental`
# 3. Queues ONLY newly ingested post IDs into state/.pending_roast_ids.json
# 4. Roasts ALL queued new eligible posts in batches via personal AGY (never dips into backlog)
# 5. Commits & pushes public/data/all-caps/ (triggers GitHub Pages deploy) only when all queued new posts succeed
# 6. Optionally builds & mirrors dist/ to $MIRROR_DIST (e.g. /export/homeassistant/trumpstoadies/dist)

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_DIR"

export PATH="${HOME}/.local/bin:/usr/local/bin:/usr/bin:/bin"

# Ensure agy uses file-based token storage in headless cron sessions (matches SSH login storage)
export SSH_CONNECTION="${SSH_CONNECTION:-127.0.0.1 0 127.0.0.1 22}"

# Guarantee personal AGY only (never corporate AWS/Bedrock)
unset CLAUDE_CODE_USE_BEDROCK AWS_REGION AWS_DEFAULT_REGION AWS_PROFILE \
      AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY ANTHROPIC_API_KEY ANTHROPIC_BASE_URL

DATA_DIR="${REPO_DIR}/public/data/all-caps"
STATE_DIR="${REPO_DIR}/state"
LOCK_FILE="${STATE_DIR}/.all_caps_update.lock"
SOCIAL_STATE="${STATE_DIR}/.social_state.json"
BEFORE_IDS="${STATE_DIR}/.ids_before.json"
PENDING_IDS="${STATE_DIR}/.pending_roast_ids.json"
BATCH_SIZE="${BATCH_SIZE:-10}"
MIRROR_DIST="${MIRROR_DIST:-}"
DRY_RUN="${DRY_RUN:-0}"

mkdir -p "$STATE_DIR"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
    echo "[$(date -u +%FT%TZ)] Another ALL CAPS update is already running. Exiting."
    exit 0
fi

echo "[$(date -u +%FT%TZ)] Starting ALL CAPS incremental update (repo=${REPO_DIR}, batchSize=${BATCH_SIZE}, dryRun=${DRY_RUN})"

# Initialize social state from committed shards if missing (prevents accidental full backfill)
if [[ ! -f "$SOCIAL_STATE" ]]; then
    echo "[$(date -u +%FT%TZ)] Initializing state/.social_state.json from local shards..."
    node ingest_posts.js --recompute
fi

# Pull latest main only when working tree is clean (avoids breaking partial retry state)
if git diff --quiet && git diff --cached --quiet; then
    echo "[$(date -u +%FT%TZ)] Pulling latest origin/main..."
    git pull --rebase origin main
else
    echo "[$(date -u +%FT%TZ)] Working tree has uncommitted changes (likely pending roasts from prior run); skipping git pull."
fi

# Ensure pending queue exists
if [[ ! -f "$PENDING_IDS" ]]; then
    echo "[]" > "$PENDING_IDS"
fi

# Snapshot existing post IDs before ingest
node -e '
const fs = require("fs");
const path = require("path");
const dir = process.argv[1];
const out = process.argv[2];
const manifestPath = path.join(dir, "manifest.json");
const ids = [];
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  for (const m of manifest.months || []) {
    const p = path.join(dir, m.file);
    if (!fs.existsSync(p)) continue;
    for (const r of JSON.parse(fs.readFileSync(p, "utf8"))) {
      ids.push(String(r.id));
    }
  }
}
fs.writeFileSync(out, JSON.stringify(ids));
' "$DATA_DIR" "$BEFORE_IDS"

# Ingest only new posts since high-water mark
echo "[$(date -u +%FT%TZ)] Running ingest_posts.js --incremental..."
node ingest_posts.js --incremental

# Diff post IDs and merge ONLY newly ingested IDs into state/.pending_roast_ids.json
NEW_COUNT="$(node -e '
const fs = require("fs");
const path = require("path");
const dir = process.argv[1];
const beforePath = process.argv[2];
const pendingPath = process.argv[3];
const before = new Set(JSON.parse(fs.readFileSync(beforePath, "utf8")).map(String));
const pending = new Set(JSON.parse(fs.readFileSync(pendingPath, "utf8")).map(String));
const manifestPath = path.join(dir, "manifest.json");
let added = 0;
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  for (const m of manifest.months || []) {
    const p = path.join(dir, m.file);
    if (!fs.existsSync(p)) continue;
    for (const r of JSON.parse(fs.readFileSync(p, "utf8"))) {
      const id = String(r.id);
      if (!before.has(id)) {
        pending.add(id);
        added++;
      }
    }
  }
}
fs.writeFileSync(pendingPath, JSON.stringify([...pending], null, 2) + "\n");
console.log(added);
' "$DATA_DIR" "$BEFORE_IDS" "$PENDING_IDS")"
rm -f "$BEFORE_IDS"

PENDING_COUNT="$(node -e 'const fs=require("fs"); console.log(JSON.parse(fs.readFileSync(process.argv[1],"utf8")).length);' "$PENDING_IDS")"
echo "[$(date -u +%FT%TZ)] New posts ingested: ${NEW_COUNT} | Queued for roasting: ${PENDING_COUNT}"

# Roast ALL queued new eligible posts before publishing anything
if [[ "$PENDING_COUNT" -gt 0 ]]; then
    echo "[$(date -u +%FT%TZ)] Roasting all ${PENDING_COUNT} queued new post(s) in batches of ${BATCH_SIZE}..."
    if ! node enrich_posts.js --ids-file "$PENDING_IDS" --batch-size "$BATCH_SIZE"; then
        echo "[$(date -u +%FT%TZ)] ERROR: Not all queued new posts were roasted. Skipping commit/push; remaining IDs stay in state/.pending_roast_ids.json for retry." >&2
        exit 1
    fi
fi

# Check whether any tracked/untracked changes exist in public/data/all-caps/
if [[ -z "$(git status --porcelain public/data/all-caps/)" ]]; then
    echo "[$(date -u +%FT%TZ)] No ALL CAPS data changes to publish."
    exit 0
fi

TOTAL_POSTS="$(node -e 'const fs=require("fs"); console.log(JSON.parse(fs.readFileSync(process.argv[1],"utf8")).totalPosts ?? "?");' "${DATA_DIR}/manifest.json")"
TOTAL_ROASTS="$(node -e 'const fs=require("fs"); console.log(Object.keys(JSON.parse(fs.readFileSync(process.argv[1],"utf8"))).length);' "${DATA_DIR}/roasts.json")"

if [[ "$DRY_RUN" == "1" ]]; then
    echo "[$(date -u +%FT%TZ)] DRY_RUN=1 — skipping commit, push, and mirror sync."
    git status --short public/data/all-caps/
    exit 0
fi

echo "[$(date -u +%FT%TZ)] Committing and pushing public/data/all-caps/ (${NEW_COUNT} new, ${TOTAL_POSTS} total, ${TOTAL_ROASTS} roasts)..."
git add public/data/all-caps/
git commit -m "chore(all-caps): sync ${NEW_COUNT} new post(s) (${TOTAL_POSTS} total, ${TOTAL_ROASTS} roasts)"
git push origin main

if [[ -n "$MIRROR_DIST" ]]; then
    echo "[$(date -u +%FT%TZ)] Building static site and mirroring to ${MIRROR_DIST}..."
    npm run build
    rsync -a --delete dist/ "${MIRROR_DIST%/}/"
fi

echo "[$(date -u +%FT%TZ)] ALL CAPS update complete."
