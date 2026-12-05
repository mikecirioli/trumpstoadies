---
name: trumpstoadies-sync
description: >-
  Use this skill when checking, ingesting, enriching, recalculating rankings for,
  or publishing congressional vote records (House and Senate floor votes) for
  the Trump's Toadies project (trumpstoadies.com).
---

# Trump's Toadies Congressional Vote Sync & Deployment

This runbook guides you through polling, ingesting, enriching, and publishing new congressional roll-call votes for the Trump's Toadies tracker.

## Overview & Architecture

* **Repository Root**: `/export/git/3-bad-dogs/trumpstoadies`
* **Production URLs**:
  * Primary: `https://trumpstoadies.com` (enforced HTTPS, GitHub Pages)
  * Alias: `https://trumpsbootlickers.com` (301 redirect to primary)
  * Optiplex Local Mirror: `https://cirioli.duckdns.org/toadies/` (served from `/export/homeassistant/trumpstoadies/dist/`)
* **Core Data Stores**:
  * `src/data/actions.json`: Raw voting actions per member per event.
  * `src/data/events_meta.json`: AI-enriched non-partisan bill summaries, Trump alignment rationale, and "why yes / no" policy arguments.
  * `src/data/rankings.json`: Calculated member loyalty scores, percentiles, badges, and chamber statistics.
  * `src/data/subjects.json`: Lawmaker bioguide metadata, names, states, parties, and photo slugs.
  * `legislators-current.yaml`: Up-to-date congressional roster with bioguide and Senate LIS mappings.
  * `state/.vote_state.json`: High-water marks for polled rolls (`lastHouseRoll`, `lastSenateRoll`).
* **Enrichment LLM**: Local Ollama instance (`http://localhost:11434`, model: `mistral:7b-instruct`).

---

## Standard End-to-End Pipeline

Run these steps sequentially whenever synchronizing votes.

### Step 1: Pre-flight Verification
1. Ensure Ollama is running and responsive:
   ```bash
   curl -s http://localhost:11434/api/tags | jq '.models[].name'
   ```
2. Verify state file exists and check current high-water marks:
   ```bash
   cat state/.vote_state.json
   ```

### Step 2: Ingest New Votes
Run the automated vote poller:
```bash
node check_new_votes.js
```
* Poller scans Senate `vote_menu_${CONGRESS}_${SESSION}.xml` and House Clerk raw XML `https://clerk.house.gov/evs/${YEAR}/roll${pad}.xml`.
* Procedural votes (cloture, previous question, quorum, adjournments) are automatically skipped.
* Substantive floor votes (passage, nominations, CRA joint resolutions, war powers resolutions, impeachment motions) are ingested.

#### Manual Targeted Ingestion
If a specific vote needs manual ingestion or backfill:
```bash
# House vote: node ingest_vote.js house <YEAR>/<ROLL> [TOPIC] [--oppose]
node ingest_vote.js house 2026/317 "Nominations"

# Senate vote: node ingest_vote.js senate <CONGRESS>/<SESSION>/<ROLL> [TOPIC] [--oppose]
node ingest_vote.js senate 119/2/269 "Foreign Policy" --oppose
```

> [!IMPORTANT]
> **When to use `--oppose`**: Use `--oppose` whenever a **Nay** vote represents support for the Trump administration or executive power. Examples:
> - War Powers resolutions directing the President to remove armed forces (voting Yea demands troop withdrawal; voting Nay defends the President's authority).
> - Motions to discharge or resolutions of disapproval targeting administration executive orders or cabinet secretaries.

### Step 3: Handle New Appointments & Unmapped Members
If ingestion reports unmatched senators or representatives:
1. Identify member's Bioguide ID, party, state, and Senate LIS code (e.g., `S440`, `S441`).
2. Add member entry to `legislators-current.yaml`.
3. Add member entry to `src/data/subjects.json`.
4. Re-run ingestion for affected roll numbers so all votes match with 0 unmatched.

### Step 4: AI Enrichment via Ollama
Run the automated enrichment script:
```bash
node enrich_pending.js
```
* Compares `src/data/actions.json` event IDs against `src/data/events_meta.json`.
* Calls `mistral:7b-instruct` on `http://localhost:11434` for any un-enriched events.
* Produces strictly non-partisan metadata:
  * `summary`: Objective summary of what the legislation or nomination does.
  * `trump_signal`: Factual explanation of how the vote measures alignment with the Trump administration.
  * `why_yes` and `why_no`: Balanced arguments representing both sides of the issue.
  * `tags`: Standardized thematic tags.

### Step 5: Recalculate Loyalty Rankings
Regenerate rankings across all members:
```bash
npm run rankings
```
Verify that `src/data/rankings.json` has updated member scores, correct total votes count, and valid percentiles.

### Step 6: Build & Mirror Deploy
1. Build the Astro site:
   ```bash
   npm run build
   ```
2. Mirror build output to the local Optiplex server:
   ```bash
   rsync -av --delete dist/ root@optiplex:/export/homeassistant/trumpstoadies/dist/
   ```

### Step 7: Commit, Push, and Verify
1. Stage all updated data and state files:
   ```bash
   git add check_new_votes.js ingest_vote.js legislators-current.yaml \
           src/data/actions.json src/data/events_meta.json src/data/rankings.json \
           src/data/subjects.json CONTINUE.md
   ```
2. Commit with descriptive message:
   ```bash
   git commit -m "feat: ingest congressional votes (House rolls X-Y, Senate rolls A-B) and update rankings"
   ```
3. Push to GitHub:
   ```bash
   git push origin main
   ```
4. Monitor GitHub Pages deployment workflow:
   ```bash
   gh run list -L 1
   # Or watch the active run ID:
   gh run watch <run_id>
   ```
5. Verify live production site:
   ```bash
   curl -sI https://trumpstoadies.com
   ```
6. Update [CONTINUE.md](file:///export/git/3-bad-dogs/trumpstoadies/CONTINUE.md) with roll calls and session notes.
