# CONTINUE.md - Trump's Toadies Project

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
