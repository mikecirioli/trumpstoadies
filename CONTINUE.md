# CONTINUE.md - Trump's Toadies Project

## December 23, 2026 Floor Vote Ingestion & Rankings Update

### 1. New Votes Ingested (Dec 18 – Dec 21, 2026)
* **Senate (10 substantive votes ingested, Rolls 321–338)**:
  * **Judicial Confirmations**:
    * Roll 321 (2026-12-18): PN 1429-7 — Eric James Hamilton (U.S. District Judge, D. Neb.; R: 49-0, D: 0-44).
    * Roll 323 (2026-12-18): PN 1429-1 — Philip Lawrence Aubart (U.S. District Judge, M.D.N.C.; R: 50-0, D: 0-38).
    * Roll 325 (2026-12-18): PN 1272-6 — Bradford J. Kelley (U.S. District Judge, E.D. La.; R: 49-0, D: 0-43).
    * Roll 329 (2026-12-19): PN 1505-3 — James P. Sullivan (U.S. District Judge, W.D. Tex.; R: 51-0, D: 0-44).
    * Roll 330 (2026-12-19): PN 1429-8 — Brian S. Meyers (U.S. District Judge, E.D.N.C.; R: 51-0, D: 0-45).
    * Roll 338 (2026-12-20): PN 1429-2 — Gregory Todd Butler (U.S. Circuit Judge, 5th Cir.; R: 51-0, D: 0-45).
  * **Executive & Diplomatic Nominations**:
    * Roll 334 (2026-12-20): PN 1425 — Christopher Mufarrige (FTC Commissioner; R: 47-4, D: 0-45).
    * Roll 335 (2026-12-20): PN 1427 — Gary Lawkowski (General Counsel, ODNI; R: 51-0, D: 0-45).
    * Roll 336 (2026-12-20): PN 1479-9 — Peter A. Feldman (CPSC Commissioner; R: 51-0, D: 0-45).
    * Roll 337 (2026-12-20): PN 1022-24 — Nathaniel Morris (Ambassador to Colombia; R: 44-7, D: 0-45).
* **House of Representatives (2 substantive votes ingested, Rolls 381–382)**:
  * Roll 381 (2026-12-21): S. 2440 — Directing the Secretary of Agriculture to convey certain National Forest System land in Franklin County, MS (R: 159-9, D: 0-164).
  * Roll 382 (2026-12-21): S. 6088 — Export Controls Modernization Act (bipartisan neutral; R: 166-0, D: 165-0).

### 2. Follow-Up Ingestion of Concurrence & En Bloc Votes (Dec 20–21, 2026)
* Expanded `check_new_votes.js` to capture votes previously skipped due to generic/missing question text:
  * Added `"On Motion to Suspend the Rules and Concur"` to `TRACK_QUESTIONS`.
  * Updated `shouldSkip()` to include Senate `"On the Motion"` concurrence motions and `"Confirmation: En Bloc Nominations"` (even when `<question>` is omitted in `vote_menu` XML, while still skipping cloture).
* Ingested 4 additional recorded votes (0 unmatched members):
  * **Senate Roll 331 (2026-12-20):** PN 937-3 — En Bloc Confirmations under S. Res. 979 (R: 50-0, D: 0-45).
  * **Senate Roll 333 (2026-12-20):** S. 4668 — Motion to Concur in House Amendments to Protect College Sports Act (ingested with `--prefix sen-s-4668-119-2-r333` so it does not overwrite Senate Roll 250 from Sep 28; R: 46-5, D: 24-21).
  * **Senate Roll 339 (2026-12-20):** S. 1353 — Motion to Concur in House Amendment to Second Division Memorial authority extension (R: 45-6, D: 27-18).
  * **House Roll 383 (2026-12-21):** H.R. 6504 — Haiti Economic Lift Program Extension Act concurrence (R: 167-0, D: 15-150, failed 2/3).

### 3. Full Corpus Re-Enrichment via AGY (No AWS Bedrock)
* Replaced all local Ollama (`mistral:7b-instruct`) summaries across the entire 313-event corpus using **personal AGY** (8 parallel batches, zero AWS Bedrock usage).
  * Fixed swapped `why_yes`/`why_no` fields (e.g., `S.J.Res. 37`), removed generic/fabricated `trump_signal` claims (e.g., `H.R. 6504`), identified legislative vehicle swaps (e.g., `S. 1383` → SAVE America Act, `S. 1318` → FISA Section 702), and accurately noted bipartisan vs. partisan votes.
  * Cleaned 8 orphaned cloture/procedural keys (including stuck `2026-06-11-pn-851-7-motion-to-invoke-cloture-just`).
  * **Follow-up anomaly noted**: Several earlier 2026 events in `actions.json` (flagged in batches 3–6) are coded `proVote: "Yea"` despite Republican majorities voting Nay and Democratic majorities voting Yea; `trump_signal` accurately flags those discrepancies.
* Updated `enrich_pending.js` to use `agy --print --output-format json --json-schema ...` by default (explicitly stripping `CLAUDE_CODE_USE_BEDROCK` and `AWS_*` env vars), falling back to Ollama only if `agy` is unavailable or `USE_OLLAMA=1` is set.

### 4. Fixed 23 Inverted `proVote` Alignments
* Audited and flipped `pro` ↔ `anti` across **23 events (5,450 action rows)** in `src/data/actions.json` that had been ingested with default `proVote: "Yea"` despite Republican majorities voting Nay and Democratic majorities voting Yea (0 remaining anomalies across all 313 events):
  * Iran War Powers resolutions (`S.J.Res. 185`, `H.Con.Res. 86` House & Senate, `S.J.Res. 172`, `S.J.Res. 180`, `H.Con.Res. 89`, `S.J.Res. 181`, `H.Con.Res. 93`).
  * CRA disapprovals of Trump-era rules (`S.J.Res. 188`, `S.J.Res. 190`, `S.J.Res. 198`, `S.J.Res. 199`, `S.J.Res. 187`).
  * Emergency tariff & foreign-policy resolutions (`H.J.Res. 72`, `H.R. 2913`, `H.Res. 518`, `S.Res. 616`, `S.Res. 932`, `S.Amdt. 6715`).
  * Domestic partisan votes (`H.R. 1834`, `H.R. 5408`, `H.Res. 1140`, `H.R. 9237`).
* Cleaned all 23 `trump_signal` strings in `src/data/events_meta.json` and recalculated `src/data/rankings.json`.

### 5. Data Totals & Deployments
* **Match Rate**: 0 unmatched members across all 16 newly ingested votes.
* **Enrichment**: All 313 active events enriched via AGY (0 missing, 0 failed, 0 orphaned keys). Total entries in `events_meta.json`: 313.
* **Actions & Rankings**: 94,475 total voting actions across 313 substantive tracked events (111 Senate, 202 House) spanning 541 lawmakers (103 Senate, 438 House).
* **Build & Deploy**: 895 static pages built cleanly, mirrored to Optiplex (`/export/homeassistant/trumpstoadies/dist/`), pushed to `origin/main` for GitHub Pages deployment.

---

## December 18, 2026 Late-December Vote Ingestion, SEO & Sitemaps

### 1. SEO & Search Engine Submission
* **Astro Sitemap Integration**:
  * Installed `@astrojs/sitemap` (`^3.7.8`) and registered in `astro.config.mjs` with canonical site `https://trumpstoadies.com`.
  * Generates `dist/sitemap-index.xml` and `dist/sitemap-0.xml` covering all 879 static pages (events, member scorecards, state delegations, rankings, issues, and feed).
  * Added `public/robots.txt` referencing `https://trumpstoadies.com/sitemap-index.xml`.
  * Added JSON-LD Schema.org `WebSite` metadata, canonical URLs, and Google/Bing verification meta tags to `Layout.astro`.
* **IndexNow Protocol**:
  * Generated IndexNow API key file `public/e805af2ec3dcaf420ad20659cce66847.txt`.
  * Created `submit_indexnow.js` script (`npm run submit:indexnow`) targeting both `api.indexnow.org` and `bing.com/indexnow`.
  * Successfully submitted 870+ URLs to IndexNow (HTTP 200 OK).
* **Domain Clarification**: Canonical sitemaps and indexing are directed to `https://trumpstoadies.com`; alias domain `trumpsbootlickers.com` forwards via 301.

### 2. Ingestion of Missing Floor Votes (Dec 16 – Dec 18, 2026)
* **House of Representatives (7 substantive votes ingested, Rolls 366–379)**:
  * Roll 366 (2026-12-16): H.R. 11244 NDAA FY2027 passage under suspension (Foreign Policy, R: 200-15, D: 4-201).
  * Roll 370 (2026-12-16): H.R. 11158 Unaccompanied Children Protection and Accountability Act passage under suspension (Social Issues, R: 203-8, D: 0-205).
  * Roll 371 (2026-12-16): H.R. 11115 Fuel Freedom Act passage under suspension (Social Issues, R: 114-97, D: 3-203).
  * Roll 372 (2026-12-16): H.J.Res. 152 Proposing an amendment to the Constitution of the United States to ensure only citizens are eligible to vote in Federal elections (Social Issues, R: 215-0, D: 34-173).
  * Roll 373 (2026-12-16): H.R. 4931 Authorize the Secretary of the Interior to extend certain leases within National Park System without bidding (Social Issues, R: 211-4, D: 5-203).
  * Roll 374 (2026-12-16): H.R. 11346 D.C. Violent Crime Accountability Act (Social Issues, R: 210-4, D: 6-202).
  * Roll 379 (2026-12-17): H.R. 185 Epstein Files Transparency Act II Presidential Veto Override (`oppose = true`, pro-Trump: Nay to sustain veto; R: 5-204, D: 0-210).
* **Senate (2 substantive votes ingested, Rolls 316–319)**:
  * Roll 316 (2026-12-17): H.R. 185 Epstein Files Transparency Act II Presidential Veto Override (`oppose = true`, pro-Trump: Nay to sustain veto; R: 1-51, D: 0-45).
  * Roll 319 (2026-12-18): PN 1429-5 Confirmation of Joseph Patrick Falvey to be U.S. District Judge for the Northern District of Indiana (R: 49-0, D: 0-39).
  * Note on Roll 321: Eric James Hamilton nomination vote concluded on Dec 18, but Senate clerk XML remained unavailable (301 redirect to placeholder).

### 3. Pipeline & Ingestion Enhancements
* **Expanded Vote Tracking Patterns** in `check_new_votes.js`:
  * Added `"On Motion to Suspend the Rules and Pass"`.
  * Added veto override question formats: `"Passage, Objections of the President"` and `"On Overriding the Veto"`.
  * Added `inferOppose()` detection for presidential veto overrides so Nay is properly scored as pro-administration.
* **Safety Guards**: Added check for non-XML HTML redirect responses from Senate clerk and House XML in `ingest_vote.js`.
* **Dynamic Event Column Headers** in `src/pages/events/[id].astro`:
  * Replaced hardcoded "Yay" / "Nay" headers with dynamic `{proVoteText}` and `{antiVoteText}`, ensuring reverse/oppose bills (such as veto overrides where Nay = Pro) display correctly.
* **Enrichment Robustness** in `enrich_pending.js`:
  * Ground truth `isOpposeEvent` checks action alignments directly from `actions.json`.
  * Increased Ollama timeout to 120s to allow cold model load into VRAM without aborting.

### 4. Data Totals & Deployments
* **Enrichment**: All 9 new events enriched via Ollama (`mistral:7b-instruct`). Total events in `events_meta.json`: 297.
* **Actions & Rankings**: 92,227 total actions across 297 substantive tracked votes (98 Senate, 199 House) spanning 541 lawmakers.
* **Production Status**:
  * Built cleanly (`npm run build` - 879 pages).
  * Synced to Optiplex mirror (`/export/homeassistant/trumpstoadies/dist/`).
  * Deployed to GitHub Pages (`trumpstoadies.com`).
  * Submitted 879 URLs via IndexNow.

---

## December 18, 2026 Ingestion & Lame-Duck Vote Refresh

### 1. Ingestion of Floor Votes (Dec 8 – Dec 18, 2026)
* **House of Representatives (3 substantive votes ingested, Rolls 354–364)**:
  * Roll 354 (2026-12-10): H.Con.Res. 126 (Directing the President pursuant to War Powers Resolution to remove US Armed Forces from hostilities with Iran; oppose=true, pro-Trump: Nay; R: 207-4, D: 0-209).
  * Roll 355 (2026-12-11): H.R. 11270 (Farm, Food, and National Security Act / Farm Bill passage; bipartisan neutral; R: 168-43, D: 207-0).
  * Roll 364 (2026-12-15): S. 4668 (Protect College Sports Act passage; pro-Trump: Yea; R: 191-21, D: 26-184).
* **Senate (8 substantive votes ingested, Rolls 296–317)**:
  * Judicial Nominations:
    * Roll 296 (2026-12-08): PN 1272-11 (Confirmation: Trevor Scott Pemberton to be U.S. District Judge for the Northern District of Oklahoma; R: 53-0, D: 0-41).
    * Roll 301 (2026-12-10): PN 1272-16 (Confirmation: Zachary Paul West to be U.S. District Judge for the Eastern District of Oklahoma; R: 51-0, D: 0-44).
    * Roll 308 (2026-12-15): PN 1478 (Confirmation: James Cody Hiland to be U.S. Circuit Judge for the Eighth Circuit; R: 51-0, D: 0-45).
    * Roll 310 (2026-12-16): PN 1272-2 (Confirmation: Philip Axt to be U.S. District Judge for the District of North Dakota; R: 51-0, D: 0-45).
    * Roll 312 (2026-12-16): PN 1272-1 (Confirmation: Samuel D. Adkisson to be U.S. District Judge for the Eastern District of Tennessee; R: 50-0, D: 0-44).
    * Roll 314 (2026-12-16): PN 1505-2 (Confirmation: William Grayson Lambert to be U.S. District Judge for the District of South Carolina; R: 49-0, D: 0-40).
  * Substantive Floor Resolutions & Bills:
    * Roll 302 (2026-12-10): S.Res. 932 (Motion to Discharge from Foreign Relations Committee a resolution requesting information on Venezuela's human rights practices; opposition held; D: 43-1, R: 1-49).
    * Roll 317 (2026-12-18): H.R. 11270 (Farm, Food, and National Security Act / Farm Bill passage; bipartisan neutral; R: 42-9, D: 44-0).

### 2. Lawmaker Mappings for Newly Seated Members
* Identified and mapped 7 newly seated members across Senate and House:
  * **Senate**: Sherrod Brown (D-OH, bioguide `B000944`, LIS `S307`).
  * **House**: Everton Blair Jr. (D-GA-13, `B001328`), Clay Fuller (R-GA-14, `F000485`), James Gallagher (R-CA-1, `G000607`), Analilia Mejia (D-NJ-11, `M001246`), Mark Tedford (R-OK-1, `T000493`), Aisha Wahab (D-CA-14, `W000832`).
* Added roster records to `legislators-current.yaml` and `src/data/subjects.json`.
* Re-ingested all affected roll calls with 100% match rate (0 unmatched).

### 3. Data & Deployments
* **Enrichment**: Enriched all 11 newly ingested events via Ollama (`mistral:7b-instruct`) with summaries, Trump alignment signals, and balanced arguments. Total events in `events_meta.json`: 296.
* **Rankings Recomputed**: 89,092 total actions across 288 substantive tracked votes (96 Senate, 192 House) spanning 541 lawmakers (103 senators, 438 representatives).
* **Production Status**:
  * Built cleanly (`npm run build` - 870 pages).
  * Synced to Optiplex mirror (`/export/homeassistant/trumpstoadies/dist/`).
  * Pushed to `origin/main` for automated deployment to GitHub Pages (`trumpstoadies.com`).

---

## December 5, 2026 Ingestion & Post-Election Floor Vote Refresh

### 1. Ingestion of Post-Election Lame-Duck Votes (Nov 16 – Dec 3, 2026)
* **House of Representatives (6 substantive votes ingested, Rolls 317–339)**:
  * Roll 317: H.Res. 1655 (Impeaching Pete Hegseth, Secretary of Defense - Motion to Refer to House Armed Services Committee to effectively kill impeachment; R: 210-1, D: 0-203, pro-Trump: Yea).
  * Roll 321: H.R. 1013 (Retirement Fairness for Charities and Educational Institutions Act passage; R: 211-0, D: 83-128, pro-Trump: Yea).
  * Roll 323: H.R. 2102 (Major Richard Star Act passage; R: 181-18, D: 210-0, pro-Trump: Yea).
  * Roll 332: H.R. 2347 (Survivor Justice Tax Prevention Act concurrence; R: 202-11, D: 46-165, pro-Trump: Yea).
  * Roll 337: H.R. 5267 (American Franchise Act passage; R: 210-0, D: 20-187, pro-Trump: Yea).
  * Roll 339: H.R. 3495 (Direct Seller and Real Estate Agent Harmonization Act passage; R: 209-0, D: 27-180, pro-Trump: Yea).
* **Senate (13 substantive votes ingested, Rolls 263–291)**:
  * Judicial Nominations: Confirmed 10th Circuit Judge Daniel Desmond Domenico (Roll 263), 5th Circuit Judge Anna St. John (Roll 265), and 7 U.S. District Court Judges across TX, AK, KY, FL, LA, MO (Rolls 272, 274, 280, 281, 282, 283, 284).
  * Roll 269: H.Con.Res. 93 (Iran War Powers Resolution directing removal of US Armed Forces; oppose=true, pro-Trump: Nay).
  * Roll 270: H.R. 2347 (Survivor Justice Tax Prevention Act passage; pro-Trump: Yea).
  * Rolls 288 & 291: H.J.Res. 210 & H.J.Res. 213 (CRA resolutions disapproving EPA California ocean-going vessels and harbor craft emissions waivers; pro-Trump: Yea).

### 2. Pipeline Enhancements & Appointees
* **House Clerk Endpoint Migration**: Updated `ingest_vote.js` and `check_new_votes.js` from deprecated `clerk.house.gov/cgi-bin/vote.asp` endpoint to canonical XML path `https://clerk.house.gov/evs/${year}/roll${pad}.xml`.
* **Automated Question Filtering & Polling**:
  * Added `On Motion to Concur` and selective `On Motion to Refer` (filtered for impeachment/censure) to tracked House vote questions in `check_new_votes.js`.
  * Added `inferOppose()` for War Powers resolutions to correctly score troop-removal mandates as opposing the administration (`Nay` = pro-Trump).
  * Fixed Senate vote ordering bug in `checkSenate()`: sorted votes ascending by vote number before processing so non-tracked votes do not prematurely skip earlier roll calls.
* **New Senator Appointees Mapped**:
  * Alan Armstrong (R-OK, bioguide `A000440`, LIS `S440`).
  * Darline Graham (R-SC, bioguide `G000441`, LIS `S441`).
  * Kevin Hern (R-OK, appointed to Senate, mapped LIS `S442` to bioguide `H001082`).
  * Added subjects to `legislators-current.yaml` and `src/data/subjects.json`.

### 3. Data & Deployments
* **Enrichment**: All 19 new events enriched with objective context, administration stances, and partisan arguments via Ollama (`mistral:7b-instruct`). Total events in `events_meta.json`: 285.
* **Rankings Recomputed**: 87,061 total actions across 277 substantive tracked votes (88 Senate, 189 House) spanning 534 lawmakers (102 senators, 432 representatives).
* **Production Status**:
  * Built cleanly (`npm run build` - 852 pages).
  * Synced to Optiplex mirror (`/export/homeassistant/trumpstoadies/dist/`).
  * Pushed to `origin/main` for automated deployment to GitHub Pages (`trumpstoadies.com`).

---

## November 13–15, 2026 Overhaul & Production Launch Summary

### 1. Production Hosting & DNS Configuration
* **GitHub Pages**: Configured automated CI/CD pipeline via GitHub Actions (`.github/workflows/deploy.yml`) building the Astro static site and publishing to GitHub Pages on repository `3-bad-dogs/trumpstoadies`.
* **Primary Domain**: `trumpstoadies.com` with enforced HTTPS via Let's Encrypt / GitHub Pages.
* **Alias Domain**: `trumpsbootlickers.com` configured to permanently redirect (301) to `trumpstoadies.com`.
* **Optiplex Mirror**: Static builds synced directly to `/export/homeassistant/trumpstoadies/dist/` and served at `https://cirioli.duckdns.org/toadies/`.

### 2. Data Pipeline & Vote Synchronization
* **Data Refresh**: Ingested and enriched all House and Senate roll-call votes through November 12, 2026 (258 tracked roll-call votes total: 183 House, 75 Senate).
* **AI Synthesis**: Event metadata synthesized and enriched with non-partisan summaries, Trump alignment signals, and "why yes / why no" arguments (`events_meta.json`).
* **Member Rankings**: Computed loyalty rankings across all 532 sitting members of the 119th Congress (`rankings.json`).
* **Automated Checker**: `check_new_votes.js` checks Senate (`vote_menu_119_2.xml`) and House live feeds and triggers builds upon new votes.

### 3. Site Redesign & Key Features
* **Interactive Scoreboard & Delegation Map** (`src/components/ScoreboardMap.astro`):
  * Pure SVG choropleth of all 50 states color-coded by delegation Trump loyalty or midterm seat change.
  * Zoom and pan controls, auto-fit on load, and alphabetical state jump dropdown.
  * Interactive delegation card listing Senators and Representatives with individual loyalty scores and links.
* **Congressional Outliers & Spotlights** (`src/components/LeaderboardTabs.astro`):
  * **Top Loyalists**: Highest loyalty scores across Congress.
  * **Crossover Democrats**: Democratic members voting most frequently with Trump's agenda.
  * **Rare GOP Defectors**: Republican lawmakers breaking ranks most often.
  * **Live Search**: Client-side instant filter across all 532 members by name, state, party, and chamber.
* **Site Explainer & Methodology** (`src/components/SiteExplainer.astro`, `src/pages/about.astro`):
  * Clear guide to badge definitions, data provenance (`senate.gov`, `clerk.house.gov`), and loyalty score math.
* **2026 Midterm Election Cross-Correlation** (`src/components/MidtermAnalysis.astro`):
  * Interactive Cook PVI vs Loyalty Score quadrant scatter plot visualizer.
  * "Loyalty Penalty" analysis in swing districts (88.9% defeat rate for swing GOP with >93% loyalty).
  * Map overlay layer toggle (Loyalty Heatmap vs 2026 Midterm Shift).
  * Incumbent accountability table tagging ousted and retiring lawmakers in the post-election lame-duck session.
* **Trump's Lies & Snopes Fact-Checks** (`src/pages/lies.astro`, `src/data/lies.json`):
  * Curated false and misleading statements investigated and rated by Snopes.
  * Instant search and topic filter pills.
  * Direct links to primary source transcripts and Snopes investigations.
* **Site Footer**:
  * Displays dynamic last updated date and total roll-call vote count from `rankings.json`.

---

## Historical Context: May & June 2026

### May 22, 2026 (Initial Astro Migration)
* Resolved Nginx subpath routing under `/toadies/` by setting `alias /usr/share/nginx/html/;` in container configuration.

### June 12, 2026 (Ollama Enrichment Investigation)
* Investigated container cron data stagnation; identified unreachable Ollama endpoint when host/laptop firewall blocked port 11434. Subsequent enrichments run reliably.
