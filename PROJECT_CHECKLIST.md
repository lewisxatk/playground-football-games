# PLAYGROUND — Master Build Checklist & Handover

**Last audited:** 2026-12-15 — PLAYGROUND 3.0 Phase 3 generated-data, validation and preview acceptance
**Repository:** https://github.com/lewisxatk/playground-football-games  
**Production:** https://playground-football-games.pages.dev  
**Purpose:** This file is the persistent project memory and source of truth for implementation status. Update it at the end of every development batch. Do not mark a task complete merely because a route or visual mock-up exists; the behaviour must be implemented and build-tested.

## Status key

- [x] **Done** — present in the current code and build-verified.
- [~] **Partial** — code or groundwork exists, but required functionality, data coverage or verification is missing.
- [ ] **Not done** — still needs implementation.
- [!] **Blocker / decision** — needs a technical or data decision before claiming completion.

## 0. Current verified baseline

**Latest verified code commit:** `54c7be282e90e9002ef602fe962d5716921ea712` — CI run [49669791252](https://github.com/lewisxatk/playground-football-games/actions/runs/49669791252) passed all type, data, mobile-pool, question-bank, Footle, Career File, Football Grid, distribution and published-asset checks.  
**Latest generated-data commit:** `a63ded89f1e6070238606eaf04f15ec569c0b22d` — player refresh run [49669791380](https://github.com/lewisxatk/playground-football-games/actions/runs/49669791380) passed the full generation build and validators before committing the data-1.47.3 archive and 90/10 mobile pools.  
**Latest successful feature preview:** https://dfc1778d.playground-football-games.pages.dev — Cloudflare Pages deployment `dfc1778d-4903-4bf7-926d-1f8d7d33eae6`, build and deploy stages passed for generated-data commit `a63ded8`.  
**Production:** `main` and the canonical production deployment remain unchanged; Phase 3 is preview-only pending owner acceptance.

- [x] Sixteen game routes and a 16-tile home directory exist: Lowball, The Climb, Draft XI, Career File, Footle, Connections, Football Grid, Ladder, The Reveal, Football 501, Link Up, Missing XI, Football Strands, Scout Signal, Tournament Nation and The Quick Quiz.
- [x] The shared home/menu/navigation shell, unique per-game colour palettes and display-heading fonts, responsive layouts and Motion/CSS/SVG animation system are implemented.
- [x] Main arcade body text now uses the loaded Space Grotesk font; the dedicated Career File screen also uses Space Grotesk. Career File mobile input/select/textarea controls now have a 16px minimum to prevent iOS Safari focus zoom.
- [x] A local Locker Room profile records nickname, daily results, totals and streaks in browser localStorage. JSON export/restore can move that local player card between devices; this is still not live account sync.
- [x] Daily challenges use UTC date seeds; practice runs use separate session seeds and do not award daily streak credit.
- [x] The shared archive-backed game pool is connected to Lowball, The Climb, Draft XI, Footle, Connections, Football Grid, Ladder, The Reveal, Football 501, Link Up, Football Strands, The Quick Quiz and Scout Signal. Career File uses its own bounded candidate/profile flow; Tournament Nation and Missing XI use the tournament dataset plus historical career lookups.
- [x] Each archive-driven practice session uses a fresh seeded cached player sample; the daily pool keeps a stable shared seed. Pools are cached in memory and IndexedDB for seven days.
- [~] Most archive pools return up to 1,600 game-ready player records. Football Grid now requests up to 3,200 records from four static shards; this is a sampled pool, not the complete 60,711-record static archive. This is a meaningful game pool, but it is **not** the complete 85k-player source and does not mean every source field exists for every player.
- [x] The source-backed World Cup file contains 1,312 team starting-XI records from 11 editions (1982–2022), exactly 11 unique starter names per record. CI validates the line-up file and the 4,700+ SVG path badge index.
- [x] Tournament Nation shows all eleven shirts on a responsive 2D schematic pitch; difficulty changes the number of club clues shown. The career lookup adds club and broad player-position hints only where exact name/year data matches.
- [x] Missing XI uses the same tournament data, randomises the missing starter and shows a schematic formation. It does not claim that the source contains verified match-day coordinates.
- [x] The separate DATA_SOURCES.md records upstream sources, licence distinctions and coverage limits. Club badges can still be trademarks; no club endorsement or blanket crest clearance is claimed.
- [!] No real-player browser session / manual iPhone Safari or desktop acceptance run has been performed in this build batch. CI proves typecheck, data validation and bundling; it does not prove every interaction works on physical devices.
- [!] No head-to-head room system, server-side user account, or cross-device save sync exists yet.
- [!] The full upstream player archive is still queried client-side through DuckDB-WASM and remote Parquet on first use. IndexedDB caching makes repeat visits faster, but it is not a generated edge-cached JSON API or a guaranteed instant first load.
- [!] Transfer hints are sourced from a proxied CSV and indexed on demand. Name matches, fee interpretation, licence and coverage have not yet received a full audit.
- [!] Dynamic question generation is not the same as a curated/verified question bank containing thousands of independently audited questions. The Climb and Quick Quiz still need wider question QA; player-stat totals and historical club records inherit upstream coverage limitations.
- [!] Strands has archive-generated 6×8 boards when a valid player-group/spangram fit can be built, with a curated fallback when the generator cannot produce one. Every possible generated path and puzzle needs more automated QA.
- [!] Full historical positions/formation for tournament games, dedicated verified national-team crests, player portraits and global league coverage remain incomplete.

**How to read earlier sections:** Sections 11–12 below are historical session snapshots. Their older unchecked tasks are superseded by the latest status in Sections 13–14 and should not be treated as the current build state. Update the relevant item in Sections 1–10 when a task is finally verified.

## 1. Master football data platform

### 1.1 Player identity and shared archive
- [~] Shared archive player pool is now implemented for ten data-driven games. A build-time/edge-generated canonical master dataset and connection for the remaining curated games is still outstanding.
- [~] Archive pool is connected to Footle, Scout Signal, Lowball, Connections, Grid, Ladder, Reveal, Football 501, Link Up and Quick Quiz. Career File and tournament games use their archive-specific lookups/data paths; Missing XI/Tournament Nation use a verified 1982–2022 World Cup XI dataset. The Climb and Draft XI are not yet archive-generated.
- [ ] Build a stable canonical identity layer (Wikidata QID where available; careful name fallback where it is not).
- [ ] Store full name, display name, surname, known aliases, nationality, position, date of birth/age precision, current/last known club, league, career clubs, career years and international teams.
- [ ] Store appearances/goals at club and season level wherever the source actually supplies them; keep league, domestic cup, continental and all-competition scope separate.
- [ ] Store assists, caps, international goals and other statistics only when the source has them.
- [ ] Record source URL/page, source revision/date, data retrieval date and coverage flags at the record or field level.
- [ ] Deduplicate players and club spells; handle accents, hyphens, compound surnames, aliases, loans, overlapping spells, calendar-year seasons and transfer dates.
- [ ] Show “not recorded” distinctly from zero. Do not silently infer missing appearances, goals, fees or positions.
- [ ] Add data quality checks for impossible dates, duplicate spells, suspicious totals, incompatible club identity and invalid country/competition.
- [ ] Add a visible data coverage/source note to relevant games.

### 1.2 Transfer histories and fees
- [~] Career File can request transfer hints through a Cloudflare Pages Function proxy and streams the CSV into a name index on demand. It is not yet merged into the common archive model and has not had full coverage/name-match QA.
- [ ] Match records to canonical player and club identities, retaining unmatched rows separately for review.
- [ ] Display transfer year, origin, destination, raw fee and cleaned fee; preserve “undisclosed”/unknown rather than inventing a price.
- [ ] Distinguish reported nominal fee from adjusted/estimated value; never mix market value with transfer fee.
- [ ] Make transfer hints useful in Career File, Scout Signal and future transfer games.
- [ ] Add source, licence and coverage disclosure.

### 1.3 Lightweight delivery / performance
- [ ] Move heavy archive scanning away from the initial iPhone page load.
- [ ] Pick and document the delivery architecture: cached Cloudflare Worker/Durable Object query API, generated compact JSON shards, or a hybrid.
- [ ] Do not ship DuckDB/WASM plus large Parquet scans to every visitor just to start a quick game.
- [~] One seeded archive pool is shared by ten game components and cached in memory/IndexedDB for seven days; lazy loading and deterministic daily seeds exist. A compressed build-time/edge data export and shared generated question shards remain outstanding.
- [ ] Keep player-pool refresh and daily puzzle generation server-side or build-time where possible.
- [~] Loading, retry and error/fallback states exist in the archive-backed games; offline behaviour, explicit timeout handling and privacy-preserving telemetry are not complete.
- [ ] Manual iPhone Safari performance/interaction testing is still required. Automated CI does not prove device performance.

## 2. Badges, flags and visual data

- [x] Badge path index and `ClubBadge` component exist, with initials fallback.
- [~] Check actual asset path resolution for a representative set of English, Spanish, Italian, German, French and other-world clubs. Some manual aliases may not match the indexed SVG paths.
- [x] Scout Signal matching cells turn green and show a club crest/name for shared and latest club matches; nationality cells show flags. Representative crest path QA and rights/attribution review remain [~].
- [x] Scout Signal uses nationality flags and explicit position/league/age labels in its comparison columns.
- [~] Tournament Nation uses the club badge resolver for dated club clues; country flags are available, but a separate verified national-team crest/tournament-badge set is not yet complete.
- [ ] Lazy-load images, cache results, reserve fixed image dimensions and use readable initials when a crest is unavailable.
- [ ] Review logo repository terms and underlying crest/trademark rights; maintain attribution and do not imply that a club endorses PLAYGROUND.
- [ ] Add a logo source/licensing note in the project.

## 3. Existing game upgrades

### 3.1 Career File
- [~] Faster bounded player draw committed; live usability and repeat avoidance still require real-device verification.
- [~] Candidate selection, difficulty totals, season-stat preflight and displayed timeline now use the same Premier League club identity filter on branch `fix/career-file-premier-league-only`. The previous code admitted a player through one Premier League club, then counted and displayed every career spell including overseas clubs.
- [~] Difficulty bands are now mutually exclusive and are calculated from appearances/clubs at qualifying Premier League clubs: Easy 450+ appearances; Medium 250–449; Hard 100–249; Extreme 20–99. All require at least two clubs. Candidate counts and a gameplay sample still need verification.
- [~] Invalid dated spells (missing start year or end year earlier than start year) are excluded from the database draw. A same-year spell is displayed as one year, not a redundant `2005–2005` range. A blank source end year means ongoing OR unknown, so the timeline preserves that uncertainty and does not invent a finish date.
- [ ] Confirm the available candidate counts for all four difficulty levels against the live archive and adjust thresholds only from measured coverage.
- [ ] Show two free season clues with club, season, appearances and goals only when both statistics are present.
- [ ] Make season rows and club spells readable, with clear gaps and unavailable statistics.
- [ ] Keep purchasable position, nationality, career dates, club count, appearances/goals, international record and transfer-fee hints.
- [ ] Ensure each hint has a clear point cost; failed/unavailable data lookups must not deduct points.
- [x] Mobile form sizing/keyboard behaviour has an iPhone Safari focus-zoom guard; continue real-device review for contrast and layout.
- [ ] Run CI/build, deploy the change, then test at least 20 consecutive rounds across all four difficulties and check for foreign clubs, invalid dates and duplicate draws.
- [ ] Test thousands of draws across every difficulty/league filter and check duplicate rate.


### 3.2 Who’s Got More? / Lowball
- [x] Hide totals until the player chooses; reveal the correct answer after the choice.
- [x] Lowball now escalates through Easy, Standard, Hard and Extreme tiers after five consecutive correct answers.
- [x] Lowball has an endless practice streak and difficulty increases every five right answers; daily is a fixed ten-duel run.
- [~] Lowball now draws from recorded league-goal rows with at least two goal-stat seasons and hides totals until chosen. Current archive sample and stat-scope caveat remain.
- [ ] Build a large pool (thousands where source coverage supports it) rather than repeating ten fixed names.
- [~] Lowball has score and run-result feedback; persisted longest streak and shareable result card remain outstanding.
- [ ] Ensure daily challenge is deterministic/shared, while unlimited practice gets random fresh matchups.

### 3.3 Scout Signal
- [~] Six attribute comparisons exist in the current small local player list (nation, shared club, current club, position, league, age band).
- [x] Scout Signal target and guess list are drawn from the shared archive pool, with starter fallback on archive error.
- [ ] Show each attribute independently; only matching attribute cells turn green.
- [ ] For club matches, show the actual club crest and name; for nation matches, show flag/name.
- [ ] Add helpful labels for current-club match versus shared-career-club match.
- [ ] Difficulty settings, larger target pool, no-repeat practice and more robust alias matching.
- [ ] Ensure the daily target is shared across users and not accidentally changed by rerender/reset.

### 3.4 Footle (football Wordle)
- [x] Green/yellow/grey Wordle tile evaluation exists and the answer is hidden until completion.
- [~] Footle builds a five-letter surname bank from the shared archive, with a small fallback bank. The bank is not yet independently vetted for ambiguous or duplicate surnames.
- [x] Daily Footle answer is deterministic by UTC date; practice seed randomizes its archive bank/target.
- [x] Footle keyboard tracks green/yellow/grey priority; grey keys remain tappable.
- [~] On-screen QWERTY keyboard, colour priority, accessible labels and simple feedback are implemented; share-grid result is not yet implemented.
- [ ] Ensure full-name/surname aliases do not create duplicate or unfair answers.

### 3.5 Football Strands
- [~] A 6×8 (48-cell) board and ten starter packs exist; current selection is tap-based, not real drag-to-connect.
- [x] Strands now uses touch/pointer drag over adjacent letter cells, releases to submit, allows cancel/clear, disables touch scrolling on the grid and displays an animated SVG path trail.
- [ ] Keep the NYT-style 6×8 footprint and circular letter cells; make it responsive without changing the board dimensions.
- [ ] Verify every pack has exactly 48 letters, valid non-overlapping paths, full-name spangram joining opposite sides, and all footballer names are valid.
- [ ] Strands still uses ten curated static packs; procedural archive-generated boards are not implemented.
- [ ] Add Strands-style hint progression, found-word colours, animated path tracing and end-of-board completion.
- [ ] 10 daily boards; unlimited randomly generated practice boards.

### 3.6 Fill the Grid
- [x] Fill the Grid is now a generated 4×4 club × nationality board with sixteen cells and archive-backed valid answers.
- [x] Fill the Grid offers Easy, Standard, Hard and Extreme difficulty levels.
- [ ] Easy: broadly famous players/simple club-country intersections.
- [ ] Standard: top-five leagues and senior national teams.
- [ ] Hard: broader European/global clubs, historical players and less obvious intersections.
- [ ] Extreme: historic and global club/national combinations where source coverage is strong.
- [x] Grid row headers show club crests and column headers show nationality flags.
- [x] Fill the Grid accepts any matching player in the current archive sample through normalized name/surname lookup; its data sample is not exhaustive.
- [ ] Add optional limited guesses/hints, completed-cell animations and a daily/unlimited split.

### 3.7 The Connection
- [x] Connections generates sixteen unique player tiles and four groups from the archive-backed pool.
- [~] Connections generates fresh combinations dynamically from the shared pool; it currently selects one grouping dimension per board and cannot promise thousands of globally unique boards.
- [~] Connections offers Easy/Standard/Hard/Extreme and grouping dimensions for nationality, position, latest league and career-start decade. Club/team-mate/honour groups remain outstanding.
- [ ] Use constraint-based generation so each tile has one intended group and accidental multiple valid groupings are checked.
- [ ] Unlimited practice should draw a fresh board, avoid repeats and show category explanations after solve.
- [ ] Preserve a deterministic daily board per UTC date.

### 3.8 The Ladder
- [x] Ladder now uses archive-backed player statistics, multiple metrics/difficulty levels and Motion drag-and-drop reordering; up/down controls remain as fallback.
- [ ] Add true touch-friendly drag-and-drop reordering with Motion layout animation; keep arrow buttons as accessible fallback.
- [~] Ladder offers difficulty and archive-backed league goals, career appearances/goals and international caps. Assists/transfer-fee metrics are not yet included.
- [ ] Clearly label statistic scope, season/timeframe and units.
- [ ] Build fresh random five-player sets, no immediate repeats, unlimited practice and a shared daily puzzle.
- [ ] Animate order changes and result reveal.

### 3.9 Football 501
- [x] Football 501 now has three-dart visits, player-stat values, a bust rule, exact checkout, bank-score option, difficulty, stat selection and an animated darts board.
- [ ] Research and settle scoring rules: selecting a player subtracts their stat; bust means crossing below zero; exact zero is best, with a clear bank/closest-finish scoring system if enabled.
- [x] Football 501 offers Easy/Standard/Hard/Extreme and league goals/international caps when available.
- [x] Custom dartboard, animated dart flight, three dart slots, visit totals and checkout/bust feedback are in the interface. Real haptics not implemented.
- [ ] Randomize player choices from the shared database and prevent duplicate player picks within a run.
- [ ] Add daily challenge and unlimited practice.

### 3.10 The Link Up
- [~] Link Up dynamically builds a teammate-overlap graph from dated career spells, uses multiple-choice Standard and typed Hard/Extreme, and only emits candidate pairs with a single shared teammate within the current sample. Archive completeness and manual answer QA remain.
- [x] Link Up Standard mode is multiple-choice; graph generation checks for a unique common teammate in the sample.
- [ ] Hard/Extreme: typed surname/full-name response, or a single clear player from verified teammate intersection.
- [x] Link Up now requires overlapping dated club spells rather than simply any club overlap; it still cannot prove the exact same matchday appearance.
- [ ] Provide the two endpoints, sensible hints, explanation and evidence source.
- [ ] Generate thousands of combinations from archive relationships, test uniqueness and exclude ambiguous questions.
- [ ] Unlimited mode and difficulty selector.

### 3.11 Missing XI
- [x] Missing XI is now randomized from verified World Cup starting-lineup records and shown on a schematic animated pitch with a hidden shirt. The displayed arrangement is explicitly not an exact historical formation.
- [ ] Render a responsive 2D pitch with formation positions and numbered player markers.
- [x] Missing XI and Tournament Nation use a 1,312-entry OpenFootball World Cup line-up dataset for editions 1982–2022; CI asserts eleven unique starters per record.
- [~] Missing XI hides a random starter and has four difficulty-controlled choice counts. Pitch layout is schematic; position/formation-specific historical placement is not available from current source.
- [~] Missing XI and Tournament Nation have daily/unlimited modes, difficulty, tournament context and badges where club matches exist. Dedicated national-team crests and a genuine formation-aware layout remain.
- [ ] Do not use a “starting XI” example unless the listed ten plus the answer truly match the starting lineup.

## 4. New games requested

### 4.1 Tournament Nation
- [x] Tournament Nation has its own route and menu entry.
- [ ] Show a major tournament and year (World Cup / Euros first; extend when data is sound), with a full 11-position layout.
- [ ] Each position reveals the player's club from that tournament's squad; user guesses the national team.
- [ ] Start at the 1980s and go forward; avoid tournaments before 1980.
- [~] Tournament Nation uses sourced starting XIs and attempts exact archive club lookup at tournament year. Source does not provide reliable positional coordinates and club coverage is partial.
- [ ] Add progressive hints, difficulty, badges, daily and unlimited modes.

### 4.2 Timed Football Quiz
- [x] The Quick Quiz has its own route and menu entry.
- [x] Standard Quick Quiz attempts 15 questions (5 each tier), with five options and a ten-second clock. If source coverage cannot produce a valid question, the page shows an error/retry state rather than fabricating a question.
- [x] Typewriter question reveals first; the answer options and ten-second timer begin after the question finishes typing.
- [ ] At time-out or answer selection, lock the answer, show correct answer and a short source-backed explanation, then continue.
- [ ] End screen shows score, correct answers, missed answers and shareable result.
- [x] Quick Quiz offers Easy, Medium, Hard and Extreme-only runs in addition to Standard mixed difficulty.
- [~] Quick Quiz generates varied templates from structured archive fields and uses fifteen unique player IDs per run; this is not yet a separately versioned, fully audited question bank and answer option distinctness depends on archive coverage.
- [ ] Do not generate factual questions from missing or uncertain fields. Store answer, distractors, explanation, source and difficulty with every authored question.

## 5. Visual design, accessibility and motion

- [~] PLAYGROUND now has per-game palettes, bespoke heading fonts, Strands drag trails, Ladder reorder motion, animated dartboard/flight, quiz typewriter/clock, pitch-shirt reveals and badge/flag cells. A full component-level bespoke art-direction audit across every screen remains.
- [x] Every current game route now has its own background palette and distinct display heading typeface. Further game-specific layout/illustration work remains.
- [ ] Keep a consistent navigation/interaction system so each page is still easy to learn.
- [ ] Improve readability across all games: stronger contrast, minimum comfortable mobile font sizes, clear hierarchy, larger tap targets and no pale grey microcopy for essential instructions.
- [x] Mobile game input/textarea/select font-size is forced to at least 16px to prevent iOS Safari focus-zoom. Real-device visual verification remains.
- [~] Motion/reorder, Strands SVG trails, typewriter, shirt reveals, animated ball/dartboard and reveal effects are present; a full motion pass and animation QA remains.
- [x] Shared arcade CSS disables transitions/animations for `prefers-reduced-motion`; further device profiling remains.
- [ ] Use custom CSS/SVG and original vector pitch/ball/scoreboard graphics where practical; avoid generic giant emoji-like artwork and unlicensed third-party motion clips.
- [ ] Test every interaction at narrow iPhone widths and desktop widths.

## 6. Daily / account / unlimited play

- [x] Local nickname, streak and daily scorecard exist in localStorage.
- [x] UTC midnight is the daily rollover boundary; GMT midnight means 00:00 UTC year-round.
- [~] Daily/practice modes exist across current games, but verify every game banks once only, daily puzzle is deterministic and practice never modifies streak.
- [ ] Persist recent practice targets locally so refreshes do not immediately repeat a player/puzzle.
- [ ] Add a calendar/history and best scores/streak record.
- [x] Export/restore local save is implemented: the Locker Room exports a versioned JSON backup and validates/imports it on another device. It replaces the current local save; cloud sync remains separate.
- [ ] Add optional cross-device account sync later, with authentication and server-side persistence; do not imply localStorage is a cloud account.
- [ ] Test daylight-saving transitions, date changes while a tab is open, multiple games finished on same day and offline storage failure.

## 7. Head-to-head Games Room (later phase)

- [x] Feasibility confirmed: Cloudflare Durable Objects can coordinate multiplayer rooms over WebSockets.
- [ ] Build room creation with a short join code and share/copy invite link.
- [ ] Allow two or more players to join, select a game and agree the match settings.
- [ ] Synchronize questions, timers, turns, answers and scores server-side to prevent client-side score cheating.
- [ ] Support simultaneous and turn-based formats depending on game mechanics.
- [ ] Add ready states, reconnect, host handover, room expiry, abuse limits and graceful disconnect handling.
- [ ] Start only after solo game data and game rules are stable.
- [ ] Add private room testing on two real phones before release.

## 8. Data sources, licences and research notes

**OpenFootballBase-Data** is the primary existing archive integration. Its documentation describes roughly 85,099 players and 479,110 career rows (snapshot 2026-11-14), with 911,539 club-season stats rows. It explicitly says career/caps are sourced from Wikipedia infoboxes and unverified; detailed player season stats cover a subset of players and competitions, not everyone. It is useful as a career/squad backbone, not a universal complete appearance/goals database.

- OpenFootballBase data/repository: https://github.com/florentfougeres/OpenFootballBase-Data
- Schema/caveats/licensing: https://github.com/florentfougeres/OpenFootballBase-Data/blob/main/docs/en/data-model.md
- OpenFootballBase spec/caveats: https://github.com/florentfougeres/OpenFootballBase-Data/blob/main/docs/en/spec.md

**Transfer dataset:** Football Transfers Dataset (2005–2024) reports 141,538 transfers, 41,734 players and 50 leagues, with raw and cleaned fee fields. It is CC BY 4.0 and requires citation; player-name matching still needs validation.

- Dataset: https://doi.org/10.5281/zenodo.17921143
- README and field descriptions: https://github.com/TiagoCumetti/football_transfers_dataset

**Club badges:** the current index is derived from JoseArroyave/football-logos, described by its README as a public 4,700+ SVG collection and free for personal/commercial use. Keep attribution, verify exact paths and review individual crest rights/trademarks. Do not bundle remote logos into the app without checking licence/source provenance.

- Logo source: https://github.com/JoseArroyave/football-logos

**Animation engineering:** Motion for React supports drag gestures, drag feedback and animated layout/reordering; use the installed `motion/react` package rather than embedding heavy video clips.

- Drag gestures: https://motion.dev/docs/react-drag
- Layout animation: https://motion.dev/docs/react-layout-animations

**Competitor patterns researched (inspiration only, do not copy implementation/design):** Daily Football Games, Extra Time, FootyIQ, Kickabout, PlayFutbol and Triviverse use familiar daily Wordle, grid, connections, career-path, lineup, quiz and 501 mechanics. Reuse only general game patterns; implement original PLAYGROUND rules, visuals and code.

- https://dailyfootballgames.com/
- https://extratime.games/
- https://www.footyiq.games/
- https://kickabout.games/
- https://playfutbol.app/
- https://triviverse.com/

**Multiplayer:** Cloudflare Durable Objects support WebSocket-based multi-client coordination and are a suitable foundation for private rooms. This confirms technical feasibility, not implementation.

- https://developers.cloudflare.com/durable-objects/best-practices/websockets/

## 9. Next implementation batches (do these in order)

1. **Reliability/readability batch:** mobile input zoom/contrast, Career File draw and repeat handling, Scout Signal visuals and real badge use; verify iPhone flows.
2. **Shared data batch:** wire the existing archive pool into a small reusable data hook, deduplicate/canonicalize, add badge/flag resolution, add transfer dataset with attribution and coverage.
3. **Core gameplay batch:** Lowball endless escalating streak, Footle validated larger wordbank/keyboard, Connections dynamic valid groups, Grid 4×4 difficulty.
4. **Interaction batch:** Strands drag paths, Ladder drag ordering, 501 darts presentation/rules, Link Up multiple-choice and verified teammate relationships, Missing XI pitch.
5. **New games batch:** Tournament Nation and Timed Football Quiz with sourced question/squad banks.
6. **Polish/testing batch:** unique page art direction/fonts, motion, responsive QA, reduced-motion/accessibility, daily/unlimited verification and production smoke tests.
7. **Multiplayer batch:** room codes and WebSocket multiplayer after solo game quality and source-backed datasets are stable.

## 10. Session handover rule

At the end of every implementation update:
1. Update this checklist with what changed and what remains.
2. Record commit SHA, CI result and Cloudflare deployment result (separately).
3. Never call a feature done until it is wired to the real data, has passed the build, and has been manually tested where possible.
4. Keep the next 3–5 concrete actions at the top of the next update.
5. Do not restart or replace the project. Continue in this repository and preserve working routes/assets.

## 11. Latest implementation log (2026-11-27)

> Historical snapshot retained for continuity. Current implementation status is maintained in Sections 0, 13 and 14; older unchecked items below may already have been superseded.


- [x] Added this persistent master tracker and linked it from README (commit `ea869129e3833321da4ebf08e3c17ed3eb7dbcf4`).
- [x] Scout Signal club crest/flag value cells added (commit `07d6c51f0a74fed6cf2b8cb04a46311289db8727`; CI run 45927424482 passed).
- [x] iOS-safe 16px form controls and badge/microcopy CSS added (commit `7b5607b790075c2619812e09d184a7e04a6b44d5`; CI run 45927453117 passed).
- [x] Career File recent-player history persisted across refreshes (commit `c32517b5dedd3d7a2ec7aa4ed7d0f52027ef8898`; CI run 45927522190 passed).
- [x] Individual page palette and display-font pass added (commit `04ea0152e8222f39287d1f778e2857a1dd02c781`; CI run 45927599317 passed and Cloudflare deploy `4a2618cf-d2cc-4443-a132-ab615d85f135` succeeded).
- [x] Footle on-screen keyboard with Wordle priority states added (code commit `ef0effe6114b4d7d112651627a8cf5f16bf87a1b`; CI run 45927653789 passed). The following wording/CSS commits are still building at the time of this note.
- [ ] Wire the archive-backed pool into Scout Signal and the other player-driven games. Do not call the 1,600-row helper a live database feature until it is actually connected to the game routes.

**Next concrete actions:** (1) complete build/deployment verification for the Footle keyboard CSS; (2) replace the small hand-curated player source with a shared cached archive data endpoint; (3) expand and validate dynamic quiz/connection/grid pools; (4) implement 4×4 Grid difficulty; (5) implement Strands pointer/touch drag selection.

## 12. Verification update (2026-11-27, continued)

> Historical snapshot retained for continuity. Current implementation status is maintained in Sections 0, 13 and 14; older unchecked items below may already have been superseded.


- [x] Scout Signal club crests and nationality flags now render in the attribute feedback cells; matches are green. CI run: https://github.com/lewisxatk/playground-football-games/actions/runs/45927424482
- [x] Mobile inputs use 16px minimum text size to avoid iOS Safari focus zoom. CI run: https://github.com/lewisxatk/playground-football-games/actions/runs/45927453117
- [x] Career File remembers up to 600 recently tried player IDs in localStorage across refreshes. CI run: https://github.com/lewisxatk/playground-football-games/actions/runs/45927522190
- [x] All current games have their own colour palette and heading display typeface. CI run: https://github.com/lewisxatk/playground-football-games/actions/runs/45927599317
- [x] Footle has a tappable on-screen QWERTY keyboard; key states use green/yellow/grey feedback and grey keys are still available to type. CI run: https://github.com/lewisxatk/playground-football-games/actions/runs/45927677818
- [x] Production deployment for the Footle keyboard styles succeeded at https://7dd7a119.playground-football-games.pages.dev.
- [~] The shared game-ready archive helper can return up to 1,600 player records, but the game routes still use PLAYER_DATABASE for most choices. This is the main blocker to a genuinely massive and varied player experience.
- [!] Research confirmed OpenFootballBase-Data release data-1.25.0 publishes a 41,488,189-byte compressed archive. This makes a build-time compact JSON/shard pipeline worth testing, rather than asking iPhones to scan remote Parquet files at play time. Any generated dataset must retain the source's incomplete-stat and provenance flags.
- [ ] The two requested new games (Tournament Nation and Timed Football Quiz) are still not built.
- [ ] 4×4 Grid, dynamic Connections, Strands pointer drag, Ladder drag, escalating Lowball, expanded 501 and verified Link Up/Missing XI pools remain outstanding.

**Next batch (priority order):**
1. Decide and prototype the build-time player-data export from OpenFootballBase-Data, producing small compressed files with identity, aliases, clubs, nationality, position, career span, available stats and source coverage.
2. Connect that shared pool to Scout Signal and Lowball first; then reuse it for Footle, Connections, Grid, Ladder, Career File and Link Up.
3. Replace the static Connections groups with a generator that only emits unique, valid groups and difficulty levels.
4. Build 4×4 Grid with league/national-team filters and Easy/Standard/Hard/Extreme settings.
5. Implement actual pointer/touch drag paths in Strands (not tap-to-select).
6. Build Tournament Nation and Timed Football Quiz using source-backed tournament/question records.
7. Only then add private head-to-head rooms with server-authoritative state.

## 13. Verified implementation batch (2026-11-27, latest)

- [x] Shared archive pool now uses one constant seed across all ten archive-driven game components; 1,600-player sample is reused via seven-day IndexedDB caching. This improves repeated navigation but does not remove the initial DuckDB archive cost.
- [x] Lowball now uses archive-backed league-goal player records with at least two explicit league-goal seasons, hides the totals pre-guess, supports a ten-duel daily challenge and endless escalating practice streak (difficulty rises every five correct answers).
- [x] Scout Signal uses the shared pool, shows actual club badges/names and nationality flags in green matching cells, and shows position/league/age matches.
- [x] Footle builds a five-letter surname pool from archive names, daily deterministic answer, unlimited practice, six guesses and green/yellow/grey keyboard states. Its pool is not yet independently curated for duplicate or ambiguous surnames.
- [x] Connections generates four unique dynamic groups from nationality, position, latest league or career-start decade, with Easy/Standard/Hard/Extreme and unlimited practice. Groups are generated on demand, not a huge static authored question library.
- [x] Fill the Grid is 4×4, archive-generated, difficulty-selectable, and uses club crests/nationality flags. Its generator pre-indexes club/country intersections to avoid scanning all players for every random candidate.
- [x] Ladder uses archive player statistics (league goals, career appearances, career goals, international caps), difficulty tiers and Motion drag/reorder plus accessible arrow controls.
- [x] Reveal uses archive-backed player targets and career clues rather than the initial tiny hard-coded player rotation.
- [x] Football 501 uses the archive, supports league-goal/international-cap values, three-dart visits, bust, bank and checkout scoring, difficulty and a custom animated dartboard/flight.
- [x] Link Up generates unique teammate bridges from overlapping dated club spells, offers Standard multiple choice and Hard/Extreme typed input.
- [x] Missing XI draws randomized historic World Cup starting-XI records (1982–2022) and displays a schematic pitch with one hidden shirt, difficulty and unlimited practice.
- [x] Tournament Nation has its own route, sourced tournament year/round/opponent, club clues when exact year/name matches exist, multiple-choice difficulty and daily/practice.
- [x] The Quick Quiz has its own route, typewriter questions, 10-second timer, five answer options, Standard mixed tiers and Easy/Medium/Hard/Extreme modes. Templates cover nationality, position, club history, league, recorded goals/apps, caps and career dates; fifteen distinct players are used per run.
- [x] Career File daily first dossier is now deterministic by UTC day/difficulty/league; later files become random practice and don't bank another daily result. Current commit: `8e2661a33c90beaff94c7e78d90a3f63b8e682f3`.
- [x] Missing XI / Tournament Nation source file has 1,312 World Cup team line-ups, 11 unique starters per record, 11 editions from 1982–2022. Automated validation checks it alongside the 4,700+ badge index.
- [x] CI now runs `npm run validate:data` before `npm run build`.
- [x] Latest code build and data validation passed on commit `8e2661a33c90beaff94c7e78d90a3f63b8e682f3`: [GitHub Actions run 45931865447](https://github.com/lewisxatk/playground-football-games/actions/runs/45931865447).
- [x] Cloudflare Pages deployment for that commit succeeded: deployment `f1d9a2b9-b587-4eb9-b978-284710ccdfd0`, preview URL https://f1d9a2b9.playground-football-games.pages.dev; production alias resolves to latest successful production build.
- [!] No full browser/real-iPhone manual QA tool has been used in this batch. User must test the live pages and report layout/interaction issues.
- [!] A build-time compact/sharded export from the entire OpenFootballBase archive has not been created; initial first-load still uses browser-side remote DuckDB/Parquet. Shared IndexedDB caching improves repeat visits, but does not equal a complete edge-cached database.
- [!] Transfer CSV is proxied and streamed into the Career File transfer-hint index on demand; it has not been merged into the shared player model or fully audited for player name/fee coverage.
- [!] Head-to-head Rooms are still not implemented. Durable Objects + WebSockets are technically suitable; a separate Worker, room code flow, server-authoritative game state, reconnect and two-device QA remain to be built.
- [x] The Climb now builds five-question runs from archive-generated quiz templates, with a small curated fallback only when archive data is unavailable. Draft XI now draws archive-backed players and applies difficulty budgets. Strands builds dynamic 6×8 puzzles from archive names when a valid player group is available; the ten curated boards remain as fallback.
- [!] Cloud Locker Room account sync, real player portraits, complete national-team crest library, national league/global club coverage and full human QA remain outstanding.

**Next work order (supersedes the earlier list above):**
1. Replace the first-visit browser DuckDB/Parquet cost with compact build-time player-data shards or an edge-cached query endpoint; preserve source, season coverage and missing-stat flags.
2. Normalise and connect the 2005–2024 transfer-fee dataset to canonical player IDs where the match is unambiguous; keep name-only and ambiguous matches flagged.
3. Run systematic QA across all 16 routes: daily/personal seed repeatability, practice shard rotation, difficulty quality, no-repeat rules, scoring, iPhone touch gestures and small-screen typography.
4. Improve historical player and national-team coverage beyond the World Cup 1982–2022 archive, only when sourced records are available.
5. Add save-file export/restore (now implemented) to the test matrix; cloud account sync remains a separate optional service.
6. Build the head-to-head Games Room as a separate Cloudflare Worker + Durable Object service with join codes, lobby/game picker, server-authoritative rounds, reconnect, room expiry and two-device testing.

## 14. Recovery and production verification (2026-11-27, 09:30–09:40 UTC)

- [x] Recovered from the interrupted session by checking the GitHub main branch, checklist, latest commits, CI runs and Cloudflare production deployment before making further changes. No earlier work was reset or overwritten.
- [x] Fixed Strands drag tracking: removed pointer capture from the starting tile because it prevented the pointer from entering neighbouring tiles during a drag.
- [x] Corrected the 14-letter Strands spangram route so it begins at the top edge and completes at the opposite edge; the 13-letter route remains edge-to-edge.
- [x] Extended the historical career lookup to return broad player-profile position metadata alongside club spells that overlap the selected World Cup year. Only exact normalized player-name matches are used.
- [x] Reworked Tournament Nation to display the complete eleven-shirt pitch. Difficulty reveals 11, 9, 7 or 5 club clues; the pitch uses profile-position groupings only when enough compatible position data exists, otherwise the UI explicitly labels a schematic 4-3-3.
- [x] Added responsive full-XI pitch and club-clue styling for desktop and mobile.
- [x] Updated README with the Cloudflare Pages production address and link to data provenance.
- [x] Added DATA_SOURCES.md documenting OpenFootballBase-Data, openfootball/worldcup.json, the club badge index, licences and caveats.
- [x] Replaced the unloaded Cabinet Grotesk body font declaration with the already-loaded Space Grotesk family for the main arcade.
- [x] Aligned the home arcade directory/progress strip with all 16 game routes.
- [x] Created a new random practice archive shard per practice session while keeping the daily archive sample stable; a shard remains cached for seven days.
- [x] Fixed the separate Career File screen's mobile iOS focus zoom by raising form-control text to 16px and improving critical mobile microcopy sizes.
- [x] Latest CI run: [45975239424](https://github.com/lewisxatk/playground-football-games/actions/runs/45975239424) — install, data validation, TypeScript build and Vite production build passed.
- [x] Latest Cloudflare production deployment: 'b8b42f73-ad9f-437e-892c-2bec1ff5de81', commit 'd2bd46983dcb27a4df497104aab0beaf5e4124fc'. Cloudflare reports build and deploy stages successful. Preview URL: https://b8b42f73.playground-football-games.pages.dev. The stable production alias remains https://playground-football-games.pages.dev.
- [!] Real-device iPhone Safari interaction/readability testing remains outstanding; this batch has not claimed a physical device test.
- [!] First-use archive loading still depends on remote DuckDB-WASM/Parquet and needs a lighter generated shard or edge-cache architecture.

**Next work order:**
1. Design and prototype a compressed static player-data shard export that removes the initial full DuckDB/Parquet scan from the iPhone play path. Preserve field-level missing-data, source and scope metadata; do not turn missing stats into zero.
2. Audit and normalise the transfer-fee source into player/club-linked hints, keeping raw reported fees separate from cleaned approximate fee values.
3. QA the question and puzzle generators for distinct distractors, ambiguous names, accidental duplicate answers and valid game-specific difficulty.
4. Carry out a real iPhone Safari and desktop test pass for every game route, focusing on input zoom, scrolling, drag behaviour, loading states, colour contrast and timer behaviour.
5. Build the head-to-head Games Room as a separate Cloudflare Durable Objects/WebSockets service only after solo rounds and their answer sources are stable; server-authoritative score/timer state and two-device testing are mandatory.

## 15. Latest continuation batch (2026-11-27, 09:40 UTC)

- [x] Home scoreboard and tile artwork now reflect all 16 game routes (not the former 14); commit `115f281e188e447de6a9f2cd0095d003ec200d7c`, CI run [45975054441](https://github.com/lewisxatk/playground-football-games/actions/runs/45975054441), Pages deployment completed.
- [x] All 13 archive-driven game hooks now keep the same deterministic pool for Daily, but use a different seed for each Practice run. Each seed uses the existing seven-day IndexedDB cache. This enables fresh 1,600-player slices from different archive samples over repeat sessions, rather than always returning the same fixed 1,600 players. Commit `e8476533890e0cc3276ef0b4ac5197b6fa3af88b`, CI run [45975163359](https://github.com/lewisxatk/playground-football-games/actions/runs/45975163359), Cloudflare production deployment completed in later build sequence.
- [x] Body typography now uses loaded Space Grotesk rather than the unbundled Cabinet Grotesk family; individual game headings keep their own display font. Commit `eeba7dc43c40cac97f387031073b8d34428da32e`, CI run [45975087644](https://github.com/lewisxatk/playground-football-games/actions/runs/45975087644), Pages deployment succeeded.
- [x] Career File input font-size and microcopy have an additional iPhone Safari zoom/readability guard. Commit `d2bd46983dcb27a4df497104aab0beaf5e4124fc`, CI run [45975239424](https://github.com/lewisxatk/playground-football-games/actions/runs/45975239424), deployment succeeded.
- [x] Locker Room now exports the local player card to a JSON backup and can restore it on another browser/device. Import validation checks expected fields and bounds file size; restore replaces the current local record. Commit `46926bf1cebbb502f8d5f48bb5215467dd3e4cac`, CI run [45975488108](https://github.com/lewisxatk/playground-football-games/actions/runs/45975488108).
- [x] Mobile styling for save export/import controls added. Commit `e7f021a38d81832f053ede786aa9d63432e86719`, CI run [45975506506](https://github.com/lewisxatk/playground-football-games/actions/runs/45975506506), Cloudflare Pages production deployment `71fd4b94-60e4-4d64-a6d3-29fb0d750357` succeeded at https://71fd4b94.playground-football-games.pages.dev.
- [~] Practice archive shards still use browser-side DuckDB and remote Parquet on first use of a new seed. IndexedDB speeds repeat visits for that seed; this is not yet a fully static/offline player database.
- [~] Transfer fees still load from the source CSV on demand for Career File; the fee dataset has not yet been normalised into the shared archive player records.
- [!] No full real-iPhone manual QA or multi-user multiplayer test has been performed in this tool session. Production builds and automated data checks passing do not replace real-device testing.

**Next actions:** (1) prototype a compact build-time/edge-served player shard, (2) integrate transfer-fee data with canonical player matching, (3) audit all game route behaviour and difficulty levels, (4) retain source/coverage notices for every derived statistic, (5) build the separate head-to-head room service only after solo-game QA.


## 16. Latest continuation and recovery audit (2026-11-27, 11:40–12:04 UTC)

- [x] Recovered the actual current main branch rather than relying on the prior chat's claimed checkpoint. Main branch was inspected through commit history, source files, CI run details and Cloudflare Pages deployment metadata.
- [x] Confirmed the current static player archive is present in production source: 60,711 OpenFootballBase-Data player records in 61 checksum-verified shards, release `data-1.26.0`. The shared archive hook selects static shards first, samples up to 1,600 game-ready records and caches the result in memory/IndexedDB; the older remote DuckDB/Parquet route remains a fallback if static assets fail.
- [x] Confirmed the question-bank generator builds 3,200 source-derived questions: 800 each for EASY, MEDIUM, HARD and EXTREME, with 600 English-region and 200 international-region questions per tier. The data validator checks tier counts, region counts, unique IDs, five distinct options, answer inclusion, explanations/source notes, and excludes career-history/advanced-stat templates from EASY.
- [x] Improved EASY eligibility to major-division players with a meaningful recorded career footprint (100 appearances, 25 goals, 15 caps or 15 league goals). This is a source-based accessibility filter, not a guarantee that every player is famous or universally recognisable.
- [x] Corrected country/league classification so Scottish and other non-English UK records do not leak into the English pool unless English competition metadata supports that classification. Career File's region balancing and quiz-bank region diagnostics were tightened.
- [x] Standardised visible tier labels to MEDIUM / STANDARD where appropriate.
- [x] Added animated correct-answer / goal-reveal feedback to Who's Got More and shared arcade feedback styles.
- [x] Tournament Nation now reports the number of club clues actually matched against the selected XI, rather than presenting the intended clue count as if every club were resolved. Exact name/year matches only; unverified clubs remain unrecorded.
- [x] Career File transfer-feed failure handling now distinguishes blocked/unavailable data, states that no points were deducted, and leaves the player identity/career clues playable. This is graceful failure handling, **not** a fix for the upstream 403.
- [x] Footle input now advertises a mobile Go key, requests character capitalisation, disables autocomplete/spellcheck, and routes Enter / Go / NumpadEnter through the form's native `requestSubmit()` path. The on-screen Enter button remains available.
- [x] GitHub Actions run [45995395088](https://github.com/lewisxatk/playground-football-games/actions/runs/45995395088) passed: install, question-bank generation, data validation and production build.
- [x] Cloudflare Pages production deployment `080c98c9-1d0b-4d61-bf4a-6ffe734c6d8a` for commit `03c738e3f31d63b5f02d66d88d75dc50e2efb18b` completed successfully. Preview: https://080c98c9.playground-football-games.pages.dev. Stable production URL: https://playground-football-games.pages.dev.
- [!] Footle Enter behaviour has been code-hardened and build/deploy verified, but has **not** yet been manually exercised on the user's iPhone Safari keyboard. Do not claim a physical-device test.
- [!] The quiz pool is generated from source player/career records, not 3,200 individually researched general football trivia facts. EASY is filtered to established major-division player records but still needs a human recognisability audit and real playtesting.
- [!] The transfer CSV endpoint has previously returned 403 in the user's screenshot. The current app explains this without charging points, but the source has not been made reliably downloadable or replaced with a separately verified feed. Dataset documentation describes 141,538 transfers across 41,734 players, 50 leagues and 2005–2024 under CC BY 4.0; the endpoint/access problem remains.
- [!] Tournament Nation's club resolver still relies on exact normalized player-name and tournament-year overlap; many records may legitimately show no club match. The count is now honest, but historical coverage needs improving from a reliable source.
- [!] No real-device iPhone Safari / desktop acceptance test has been completed for all 16 routes. CI confirms build and data validation, not end-to-end interaction quality.
- [!] No live multiplayer rooms, server-side account sync or cross-device cloud saves have been implemented; Locker Room remains local with JSON export/restore.

**Next actions (priority):**
1. Run the live Footle keyboard flow on iPhone Safari; verify both software-keyboard Go and the on-screen Enter button, including valid and invalid surnames.
2. Review actual EASY quiz draws for recognisable names and remove ambiguous/outdated club metadata; add a separate researched general-football trivia pool only with source citations per fact.
3. Replace or reliably serve the blocked transfer-history CSV without bypassing provider restrictions; test actual player matching and fee semantics.
4. Improve Tournament Nation's historical club matching with canonical player identity and dated spells where available; keep missing clues explicit.
5. Complete a structured desktop/iPhone test matrix across all 16 games (loading, difficulty, daily/practice, timers, touch, scoring, reduced motion and no-repeat behaviour).



## 17. Career File compact pathway and scoring update (2026-11-28)

- [x] Replaced the season-by-season table with one chronological row per Premier League club spell.
- [x] Club rows show the club and first/last recorded PL season range, with appearances visible.
- [x] Added separate Goals and Assists columns, blurred while a round is in progress.
- [x] Added independent stat unlocks: Goals −100 points; Assists −100 points.
- [x] Missing goals/assists stay as an explicit dash; unavailable columns cannot be purchased or charged.
- [x] Reworked hints and costs: Position −60; first-name initial −45; surname initial −45; current age −110; international caps −150 when recorded; nationality −200.
- [x] Unavailable hints are hidden rather than displayed as dead "NO DATA" controls.
- [x] Completing or losing a round reveals the hidden goals/assists columns; no further point purchase is needed after the result.
- [x] Kept wrong guesses at −50 and the starting score at 1,000.
- [!] Honours are not yet offered by the active Quiz FC PL endpoint. Research identified OpenFootballBase-Data as a possible enrichment source: it publishes national-title squad lists, competition winners and Ballon d’Or rankings under a Wikipedia-derived CC BY-SA 4.0 data licence. National-title lists can include squad members who did not play, so the hint must be labelled precisely and not presented as a medal actually won by the player.
- [!] International caps are not populated by the current Quiz FC Premier League source; the hint appears only for player records where a verified cap total exists. A separate international-stat enrichment is needed for broad coverage.
- [!] Validate club-spell aggregation against known player examples and verify that missing/partial season stats are not presented as complete totals.
- [x] Removed the unreliable Transfermarkt-fee hint from Career File so the new hint list and point economy are consistent.
- [!] Run GitHub Actions typecheck/data validation/production build and test the deployed Career File on iPhone Safari before calling this update complete.


## 18. Career File weighted player pool (2026-11-28)

- [x] Set the draw mix to 95% players with recorded Premier League careers (current and former), 3% curated EFL legends who never played in the Premier League, and 2% global legends from other leagues.
- [x] Practice selection follows an exact 100-pick cycle (95 PL / 3 EFL / 2 world); the daily draw is date-deterministic.
- [x] Relaxed the Premier League pool to accept one qualifying PL club spell and one full recorded PL season row, so one-club former PL players are not excluded.
- [x] Added curated EFL and global legend name lists, resolved first against OpenFootballBase infobox career records and then Wikidata P54 club-membership history; missing statistics stay blank.
- [x] Added EFL/global club-spell appearances and goals from sourced Wikipedia infobox career rows, with explicit unverified/non-league-only warning in the UI.
- [x] Filtered youth international teams out of the OpenFootballBase senior-cap hint.
- [x] Added pool mix indicator and source/research links to Career File.
- [!] Verify curated names resolve to OpenFootballBase or Wikidata QIDs and check actual club spells/stat values on examples before production release.
- [!] Confirm the 95/3/2 ratio in a 100-round automated draw test and test deterministic daily selection.
- [!] Run CI and mobile browser tests before merging/deploying.


## 19. Production release and source-query hardening (2026-11-28)

- [x] GitHub Actions question-bank build, data validation, TypeScript and Vite production build passed on the 95/3/2 release branch.
- [x] Production commit deployed successfully to Cloudflare Pages; Career File route returned HTTP 200 and rendered a live player dossier with club pathway.
- [x] Browser-rendered smoke test confirmed the 95% current/former PL, 3% EFL, 2% world pool indicator and the compact pathway table.
- [x] Verified the 100-slot category mapping contains 95 Premier League, 3 EFL and 2 world slots.
- [x] Queried curated EFL/global names against Wikidata P54 and found source-backed multi-club records for the majority of the curated list.
- [x] Excluded national-team entities from the Wikidata club-membership query so international teams cannot appear as club spells.
- [x] Removed ambiguous short-name duplicates (Kaká, Pelé, Ronaldo, Romário) from the global-legend candidate list.
- [!] Re-run CI and production deployment after the final source-query/name-list hardening commits.
- [!] Manually test the live game in iPhone Safari and play through an EFL round and a global-legend round.


## 20. One-club legend eligibility (2026-11-28)

- [x] Permit a single sourced club spell when it has recorded dates or appearances/goals.
- [x] Keep multi-club special careers eligible and reject records with no usable dates or statistics.
- [x] Preserve the explicit no-invented-statistics rule for Wikidata-only club memberships.
- [x] Re-run the production build and deploy the one-club legend eligibility change to Cloudflare Pages (28 Nov 2026).

- [x] Live Wikidata P54 coverage check: 23 curated EFL and 28 curated global legend records returned with usable club history after excluding national teams.

## 2026-11-28 — Career File pool expansion batch

- [x] Expanded the EFL and world-legend source lookup name lists to well over 100 candidate names per category.
- [x] Special-pool selection now requires source-backed category classification: EFL candidates must resolve through OpenFootballBase with an English-football classification; world candidates must resolve as international; both are deduplicated against the Premier League identity deck.
- [x] Removed silent Premier League substitution when a special category has no verified candidates; the game now reports a clear source-coverage error instead of presenting the wrong category.
- [~] Actual eligible profile counts (500+ PL, 100+ EFL, 100+ world) remain unmeasured against the live sources; candidate-name totals are not playable-profile totals.
- [x] Special-category candidates are deduplicated against the Premier League candidate deck by stable player ID/QID before draw selection.
- [x] Existing source-quality gate retained: special profiles need a usable sourced career pathway; Wikidata-only profiles do not receive invented apps/goals/assists.
- [~] Actual live Premier League eligible count (target 500+) still needs to be measured against the deployed Quiz FC history endpoint.
- [~] Actual resolved EFL and world playable-profile counts (target 100–200+ combined) still need to be measured against the deployed Wikidata/OpenFootballBase sources. Lookup-name count is not the same as playable-profile count.
- [ ] Build/CI and Cloudflare deployment verification for this batch.
- [ ] Manual iPhone Safari test, then repeat-draw test across all categories and four difficulties.


## 15. Football Grid — Editorial Clubhouse implementation (2026-11-28)

**Implementation status:** Full-archive catalogue and playable UI are connected. Automated archive generation, TypeScript, production build and catalogue audit passed on commit `418d5e4e5cd9ffa4c1c825de2ed15f2aec5a4921`. Follow-up commits normalize nation labels and club aliases and are awaiting their final CI run. Manual browser/device acceptance remains outstanding.

### Product and rules
- [x] Editorial Clubhouse identity: warm ivory, editorial black typography and lime accents.
- [x] 4×4 board with sixteen row/column intersections.
- [x] Three formats: **PREM × PREM**, **PREM × EUROPE**, **PREM × NATIONS**.
- [x] Two levels: Easy and Hard. Easy cells have at least three verified candidate players; Hard cells have at least two.
- [x] One footballer can only fill one cell on a board; all sixteen assigned solutions have distinct archive IDs.
- [x] Every accepted answer and hint is checked against the remaining intersections, so a locally valid pick cannot make it impossible to complete the board with sixteen distinct players.
- [x] Correct answers lock the cell and award a rarity-weighted bonus; incorrect answers deduct points and consume an attempt.
- [x] Hints reveal the assigned valid player with a score penalty; full solution review is available.
- [x] Daily mode uses a deterministic UTC date seed; practice mode uses a separate random seed and recent-board history.
- [x] Share result, reset/new grid, attempt counter, progress and score are wired to real state.

### Full archive and board catalogue
- [x] Source: OpenFootballBase-Data release `data-1.26.0`, with source shard hashes checked during generation.
- [x] Full archive identity directory: **60,711 players** across 61 verified shards.
- [x] Generation pool: **57,551 players** after excluding 3,160 ambiguous duplicate-name identities; ambiguous names are not silently accepted as separate people.
- [x] Build-time generation creates **1,560 unique boards**: 260 for each of the six format/difficulty combinations.
- [x] Automated audit verifies all sixteen intersections, known player IDs, distinct assigned solutions, candidate validity and unique clue/answer sets.
- [x] Latest verified audit: 1,560/1,560 unique clue boards and answer sets; 204,940 candidate references; minimum two candidates in every cell, three in Easy and two in Hard; zero single-answer cells. Catalogue size: 10,534,907 bytes; the asset URL is content-hashed so immutable caching cannot serve a stale catalogue after a data/code change.
- [x] Catalogue is a compact, versioned static JSON asset (about 10.2 MB in the verified build), generated during the site build and loaded only when Football Grid is opened. The raw ~300 MB shard collection is not downloaded to the player's phone.
- [x] Runtime autocomplete is scoped to the selected intersection and searches every valid candidate for that cell; it is not limited to a 3,200-player sample or a seven-result dropdown.
- [x] Player selection and answer checking use stable archive IDs, not names alone.
- [x] Nation labels normalize common three-letter source codes into readable country names; common club-name aliases are canonicalized before intersections are built.

### Source quality and attribution
- [x] The catalogue retains source release, immutable source-asset hash, catalogue hash, licence and source warnings.
- [x] Attribution: OpenFootballBase-Data; Wikipedia-derived text is CC BY-SA 4.0 and Wikidata-derived fields are CC0.
- [x] Do not present unverified career apps/goals/caps as verified facts; missing values remain unknown, not zero.
- [x] Nationality and latest-club metadata may reflect the latest squad/source record rather than the historical season. Career spells are used for club intersections, and source limitations remain visible in the game copy.

### Build and acceptance
- [x] CI generates the question bank before data validation, generates the Football Grid catalogue, runs TypeScript, runs the production Vite build and audits the generated catalogue.
- [x] Final verified CI: [run 46155920685](https://github.com/lewisxatk/playground-football-games/actions/runs/46155920685) — question/data validation, full-archive catalogue generation, TypeScript, production Vite build and grid audit all passed.
- [x] Final CI rerun after nation-label and club-alias normalization passed on commit `95aa69cd2d87f8e752d7a56381bcc9aac5322e92`.
- [ ] Manual desktop browser acceptance: test all six variants, answer suggestions, duplicate-player rejection, hints, scoring, solutions, share, daily completion and practice resets.
- [ ] Manual iPhone Safari acceptance: verify the 4×4 board fits, autocomplete scroll/tap works, no keyboard overlap, and the ~10 MB catalogue loads without freezing or excessive memory use.
- [ ] Visual QA: verify real club badges and mapped nation flags/labels, including fallback rendering for unsupported teams/countries.
- [ ] Keyboard/accessibility pass: visible focus, usable inputs/buttons, and readable labels alongside badges/flags.
- [ ] Confirm production deployment and then complete the live playtest before moving on.



## 22. Football Grid — answer guard and club identity correction (2026-11-28)

- [x] Corrected the distinct-answer completion guard so it excludes already completed cell indexes before checking whether the remaining unanswered cells can still be filled by unique players.
- [x] Wired the completed-cell list into both normal answer submission and hint selection; the guard no longer treats already solved cells as if they need another unused answer.
- [x] Added an automated regression case where a completed cell has no alternate candidate after its player is used; a valid next selection must still be accepted.
- [x] Canonicalized each player's club aliases before building club, nation-club and club-pair indexes. This prevents one player appearing twice in the same intersection when source records use aliases such as Brighton / Brighton & Hove Albion.
- [x] Added the Brighton alias mapping so the common short and full club names resolve to one club identity.
- [x] Aligned practice-history retention with the generated catalogue size (all 1,560 boards across six variants), so switching variants does not evict boards from the no-repeat window; repeat fallback is reached only after that variant is exhausted.
- [x] Fixed the history-key mismatch: both catalogue filtering and stored practice history now use the exact same `difficulty + clueSignature` key, preserving spaces, accents and punctuation exactly as generated.
- [x] Added a regression assertion for the canonical catalogue history-key helper.
- [~] GitHub Actions build, TypeScript, catalogue generation and audit must pass on the new commits before this correction is marked build-verified.
- [ ] Complete manual desktop and iPhone Safari acceptance across all six grid variants, including sequential answers after several cells are already filled, hints, duplicate-player prevention, score, share and practice rotation.
- [ ] Confirm the resulting production deployment after CI passes.


## Career File 2.0 — separate upgrade track (2026-11-30)

- [x] Preserve the original /career-file route and CareerFilePage.tsx as v1 backup.
- [x] Create a separate /career-file-2 route, CareerFile2Page.tsx, independent recent-player history and daily score key.
- [x] Add the 2.0 game to the site game directory and menu.
- [x] Build a distinct dark archive-room visual theme.
- [x] Add club crests to revealed career pathway rows and a responsive visual career timeline.
- [x] Add nationality flag display where player nationality exists.
- [x] Add season-specific shirt-number clue from squad records.
- [x] Add position clue based on the most frequently recorded squad position across available seasons.
- [x] Add shared-squad clue, labelled as squad overlap rather than confirmed match appearance.
- [x] Add honours clue from Ballon d'Or ranking and national-title squad records, with explicit evidence wording.
- [x] Keep unavailable enrichment clues hidden; no points are deducted for missing data.
- [ ] Build/typecheck latest commit and run browser/device gameplay QA.
- [ ] Verify optional award and national_title tables exist in deployed manifest; if absent, add them to archive export.
- [ ] Check sample players across PL, EFL and international profiles for correct shirt, honours and shared-squad clues.
- [ ] Confirm Cloudflare production deployment and manually test /career-file-2 on iPhone.


## Career File 2.0 loading reliability and branded loader (2026-11-30)

- [x] Remove the generic green asterisk/spinner from the 2.0 loading state.
- [x] Add a PLAYGROUND wordmark loading panel with an animated football travelling along a progress bar.
- [x] Show meaningful loading stages while the archive connects, indexes, selects and builds a career file.
- [x] Add a 30-second browser-side timeout and actionable connection/timeout messages for the large PL history dataset.
- [x] Add a 20-second timeout to the Cloudflare Pages upstream history request.
- [x] Add an in-page retry action rather than requiring a full browser refresh.
- [ ] Run typecheck and production build on this loading fix.
- [ ] Confirm the live route loads on iPhone Safari and that slow/offline connections produce a visible retry state.

## Career File 2.0 empty-pool recovery (2026-11-30)

- [x] Remove cross-category substitution: an EFL/world slot must never silently become a Premier League player.
- [x] Clear the loading-player state in initial-load, retry and next-player error handlers so the loader cannot remain stuck beside the error panel.
- [x] Correct the selection code so all difficulties use the same exact 95% Premier League / 3% EFL / 2% world-legend cycle.
- [x] Replace current-club/current-division EFL guessing with historical competition evidence from club-season records (English levels 2–4 = EFL; level 1 = Premier League).
- [x] Add direct season-squad evidence and dated career-spell overlap checks for both OpenFootballBase and Wikidata-only records.
- [x] Reject EFL candidates with any recorded Premier League career evidence; never accept a name-list entry as category proof.
- [x] Repair malformed literal escaped newlines in the Career File data loader and history proxy that caused TypeScript parsing to fail.
- [x] Remove numbered section prefixes from the 2.0 headings and difficulty cards; clarify difficulty-card counts as Premier League files.
- [ ] Run typecheck and production build for commits `d14ed282` and `f07fa99f`.
- [ ] Confirm Cloudflare Pages deployment has completed.
- [ ] Test /career-file-2 on iPhone Safari across Easy, Medium, Hard and Extreme, including an EFL/world fallback draw.
- [ ] Improve the underlying verified EFL legend source; the fallback restores playability but does not increase the verified EFL profile count.


## Career File 2.0 wording tidy-up (2026-11-30)

- [x] Change the difficulty heading to “CHOOSE YOUR LEVEL”.
- [x] Remove unnecessary numbered prefixes from the “MAKE YOUR CALL” and “THE INTELLIGENCE ROOM” section labels.
- [x] Keep the established 95% Premier League / 3% EFL / 2% world-legend draw mix; EFL means the Championship, League One and League Two, not the Premier League.
- [ ] Build and verify the wording update in the deployed /career-file-2 route.


## Career File 2.0 historical EFL classification repair (2026-11-30)

- [x] Load the OpenFootballBase competition metadata alongside career, club and competition-club tables.
- [x] Classify a player's English career from dated club spells intersecting historical competition seasons, supplemented by direct squad membership.
- [x] Apply the same classification to Wikidata P54 career records before considering them for the EFL pool.
- [x] Allow a single sourced club spell with recorded dates to qualify as a one-club legend file.
- [x] Require evidence of a non-English league career before treating an unclassified Wikidata player as an international/world legend.
- [x] Keep Premier League and EFL evidence separate: Premier League level 1; EFL levels 2–4.
- [x] Fix honours hint line breaks so multiple awards render as separate readable lines.
- [x] Keep all special-pool statistics honest: Wikidata-only appearance, goal and assist values remain unavailable.
- [ ] Confirm CI typecheck and production build pass on the final historical-classification commit.
- [ ] Measure the live playable EFL-only profile count and inspect sample profiles (Bialkowski, Keogh, Flint, Trundle, Grigg and others).
- [ ] Confirm a full 100-pick practice cycle is 95 PL / 3 EFL / 2 world at every difficulty.
- [ ] Verify Cloudflare deployment and test all four difficulty levels on iPhone Safari.


## Career File 2.0 — historical EFL pool repair (2026-11-30)

- [x] Define EFL correctly as English tiers 2–4 (Championship, League One, League Two); keep tier 1 Premier League separate.
- [x] Add a historical EFL candidate query using season-by-season squad evidence and dated career-spell overlap with English league competitions.
- [x] Exclude any candidate with documented English tier-1 / Premier League evidence from the EFL-only pool.
- [x] Resolve dynamic EFL candidates by stable Wikidata player QID, not name-only matching, to avoid namesake collisions.
- [x] Combine the dynamic historical EFL pool with the curated EFL legend list for older or missing squad records.
- [x] Keep source-backed career pathways only; do not invent appearances, goals or assists for Wikidata-only membership records.
- [x] Make Easy / Medium / Hard / Extreme fame-rank bands mutually exclusive; remove the previous Easy/Medium overlap.
- [x] Ensure the branded loading panel is hidden whenever an archive error is displayed.
- [ ] Verify the EFL query against the current published manifest and record eligible profile counts by difficulty.
- [ ] Pass GitHub Actions typecheck, data validation, question-bank build, Football Grid build/audit and Vite production build.
- [ ] Confirm Cloudflare Pages deployment and live /career-file-2 response.
- [ ] Play-test all four levels on desktop and iPhone Safari, including at least one EFL-only draw and one world-legend draw.


## Career File 2.0 — iPhone answer, contrast and nationality flag fixes (2026-11-30)

- [x] Inspect the supplied iPhone screenshots and identify the low-contrast player input, pale pathway panel, unclear answer feedback and black-flag fallback.
- [x] Make Enter explicitly request native form submission; retain the same submit handler as the visible button.
- [x] Set the answer button's submit type explicitly and keep its disabled/enabled colours legible.
- [x] Force iOS/WebKit input background, typed text, caret and placeholder contrast.
- [x] Display immediate, accessible correct/incorrect feedback and scroll the final outcome into view.
- [x] Replace the black-flag-only England/Wales/Scotland/Northern Ireland mappings with image-based regional flags and country-code flag assets; retain emoji fallback if an image fails.
- [x] Normalise common nationality aliases before flag lookup.
- [x] Add high-contrast styling for answer feedback and country flags.
- [ ] Complete GitHub Actions on the latest main commit and confirm all steps pass.
- [ ] Confirm latest Cloudflare Pages deployment is successful and production points at the updated build.
- [ ] Verify answer submission with Enter and visible correct/incorrect feedback on iPhone Safari.
- [ ] Verify England and other nationality flags render as images, including fallback behaviour.
- [ ] Recheck mobile contrast in a fresh production screenshot; do not mark complete based only on source changes.


## Career File 2.0 — prebuilt special-player archive (2026-11-30)

- [x] Move EFL/world special-pool classification out of the iPhone browser; the client now loads a compact static archive instead of scanning remote Parquet tables.
- [x] Add a repeatable GitHub Actions generator using the versioned OpenFootballBase-Data source and CC BY-SA 4.0 attribution.
- [x] Keep EFL strictly to English competition tiers 2–4 and exclude any player with a verified Premier League tier-1 career.
- [x] Keep world legends to non-English top-division careers with no verified English EFL/Premier League overlap.
- [x] Run the archive-generation workflow successfully: **300 EFL and 300 world profiles** generated from dated historical competition records; final JSON serialization validated by the generator.
- [x] Commit the minified **~2.06 MB** static archive to main; the client no longer scans remote Parquet data before revealing either PL or special-category players.
- [x] Display OpenFootballBase-Data / CC BY-SA 4.0 and Wikidata / CC0 attribution in the EFL/world source note.
- [x] Make an empty or not-yet-published static archive retryable instead of caching an empty result.
- [x] Add a CI validator for pool counts, identity uniqueness, source flags and usable career spells.
- [x] Confirm the Cloudflare Pages production deployment completed successfully on commit `9230a601`.
- [ ] Re-test Career File 2.0 on a 390px mobile viewport: EFL draw, world draw, all four levels, no stuck loader, and no horizontal overflow.
- [ ] Confirm optional shirt-number, position, shared-squad and honours enrichment completes after the player is displayed.


## PLAYGROUND 2.0 — new games, Locker Room and recovery (2026-12-14)

**Feature branch:** `feat/playground-2-expansion-and-locker-room`

- [x] Add Off Radar route: five rounds, four eligible players, unique lowest recorded league-appearance answer, rarity bonus, daily/practice modes.
- [x] Add Teammate Bridge route: one/two intermediate links, built from overlapping recorded club-years with an explicit year-level evidence caveat, distinct from the existing single-player Link Up mechanic.
- [x] Add Mystery Player route: progressive archive clues, five guesses, daily/practice modes, missing stats remain unavailable.
- [x] Add Locker Room 2.0 dashboard: XP/levels, daily objectives, achievements, reward cards, streaks, weekly personal form, game mastery, personal leaderboard and recent daily archive.
- [x] Add a persistent player-card album: earn a three-card pack for every five daily game completions, with unique cards and archive-based rarity bands.
- [x] Include player album and opened-pack progress in local save export/import.
- [x] Add shareable daily matchday challenge links with score/streak context.
- [x] Cache the shared mobile manifest once and fetch only the selected game's content-addressed pool.
- [x] Add three content-addressed compact mobile pools: Off Radar (1,800), Mystery Player (1,800) and Teammate Bridge (2,400), with canonical IDs, source IDs, aliases, identity confidence, club IDs and spell fact IDs.
- [x] Make each new game fetch only its own compact pool, with a legacy shard fallback until the generated pools are published.
- [x] Add per-game pool checksum, identity uniqueness and candidate-coverage validation to CI.
- [x] Update the shard refresh workflow to generate and commit the mobile pool and run validators after dataset generation.
- [x] Keep the existing site-wide design unchanged; new pages reuse current shared styles.
- [x] Record the verified recovery state, canonical ID plan, mobile delivery architecture and release gates in `docs/PLAYGROUND_2_RECOVERY_AND_DATA_PLAN.md`.
- [ ] Remove unused imports and pass strict TypeScript build.
- [ ] Run all CI data-generation, data-validation, Football Grid audit and production build steps.
- [x] Diagnose the 2026-12-07 shard workflow failure: data validation ran before `question-bank.json` was generated.
- [x] Correct the shard workflow order so `npm run build` runs before data/Career File/Grid validation.
- [ ] Re-run the corrected scheduled/manual shard workflow to publish the generated 65,317-player / 66-shard archive.
- [ ] Verify the new Teammate Bridge route finds valid routes from the compact mobile pool; if coverage is too sparse, build prevalidated bridge packs during the data build.
- [ ] Measure each per-game pool's compressed bytes and iPhone Safari cold/warm load performance.
- [ ] After all existing games have compact pools, migrate the 359 MB raw archive from Git/Pages to Cloudflare R2 Standard; retain versioned manifest, CORS, immutable caching and rollback.
- [ ] Verify the Undercard can generate five unique-answer rounds without treating missing stats as zero.
- [ ] Verify Mystery Player clue availability and answer matching across ambiguous names.
- [ ] Confirm Locker Room 2.0 preserves and migrates existing local save exports.
- [ ] Confirm Cloudflare preview deployment now uses the fast frontend-only build and perform desktop/iPhone Safari acceptance.
- [ ] Keep global leaderboards, accounts and cross-device sync disabled until a server-side authenticated score store and anti-cheat validation exist.
- [ ] Do not deploy production until all release gates pass.

**Recovery facts:** main was at `cfb1333` (2026-11-30); Pages production was successfully deployed from that commit. The 2026-12-07 scheduled player-shard workflow failed during its build/validation step; retrieve its full log before changing the generator. PR #2 contains a separate, unmerged CC0 knowledge-database implementation based on an unmerged branch; audit and selectively reuse it, do not merge wholesale.


## PLAYGROUND 2.1 — design and motion refresh (2026-12-14)

**Feature branch:** `feat/playground-2-expansion-and-locker-room`
**Design/motion spec:** `docs/PLAYGROUND_2_1_DESIGN_AND_MOTION.md`

- [x] Add progressive same-origin View Transitions for page navigation, with a graceful entrance fallback.
- [x] Add subtle page entrances and staggered game-card arrivals.
- [x] Refine arcade surfaces, card radii, borders, shadows, pill controls and sticky translucent navigation.
- [x] Add responsive hover/press feedback, icon-card motion, success/reveal feedback and visible keyboard focus.
- [x] Add Career File 1.0/2.0 page entrances, sticky header and answer/hint feedback motion.
- [x] Respect `prefers-reduced-motion`; remove persistent pulsing from the Career File live indicator.
- [x] Preserve both pre-design backup branches and keep production main untouched.
- [ ] Confirm the latest CI workflow completes successfully (run 49326426245 was still in progress at the last check).
- [ ] Confirm Cloudflare Pages preview completes for commit `62cc0b2` (deployment `90abf048` was queued at the last check).
- [ ] Check Chrome and iPhone Safari page transitions and fallback behaviour.
- [ ] Check iPhone 390px and desktop layouts, sticky navigation/menu, keyboard focus and reduced-motion settings.
- [ ] Compare the refreshed site against both backup snapshots before release.

**Release note:** this is a feature-branch design update only. It has not changed production `main`; do not merge until the build and manual acceptance checks pass. The 90% Premier League / 10% major-international content requirement remains tracked separately in GitHub issue #9 and must be implemented/audited before release.


### 3.7 Footle — progressive clue upgrade (2026-12-14)
- [x] Accept any five alphabetic letters as a guess; no longer require a surname from the answer pool.
- [x] Preserve Wordle-style duplicate-letter evaluation, six attempts, keyboard feedback and mobile text entry.
- [x] Add a free opening football clue based on the selected player's recorded career span or league.
- [x] Add progressive nationality, position and club/career hints with a visible 75-point-per-hint scoring deduction.
- [x] Keep target answers sourced from the archive where possible, with the existing curated starter player data as fallback.
- [~] Implementation committed to the PLAYGROUND 2.0 feature branch; automated CI/build and deployed preview interaction checks are pending.
- [ ] Verify daily target determinism, hint order/accuracy, scoring, practice resets and iPhone Safari keyboard behaviour before merge.


### 3.8 Footle — motion and feedback pass (2026-12-14)
- [x] Reuse the installed Motion package; add no animation dependency.
- [x] Add animated clue scanning/reveal and a floating 75-point deduction indicator.
- [x] Enhance the goal football with a short travelling/spinning entrance and a restrained confetti burst.
- [x] Add a short miss wobble, keyboard press feedback and focus-visible states.
- [x] Make Footle tiles responsive square cells on narrow screens.
- [x] Add reduced-motion overrides and document reusable motion/performance guardrails.
- [ ] Run TypeScript and production build; inspect any JSX/CSS regressions.
- [ ] Confirm the new tile stagger/flip timing, clue animation, points indicator and goal celebration in-browser.
- [ ] Test 390px iPhone Safari, desktop Chrome and reduced-motion mode.
- [ ] Profile a full game on mobile; confirm no input lag, layout shift or excessive battery/memory use.
- [ ] Keep this feature on the PLAYGROUND 2.0 feature branch until CI and manual acceptance pass.


### 3.9 Footle — Wordle-style keyboard refresh (2026-12-14)
- [x] Replace the cramped key layout with three inset QWERTY rows.
- [x] Increase letter-key height and touch area; retain correct/present/absent colour states.
- [x] Add dedicated ENTER and DELETE keys to the bottom row.
- [x] Keep text-field and physical keyboard entry available as alternatives.
- [x] Add touch feedback, accessible action labels, focus states and responsive iPhone sizing.
- [ ] Typecheck and build the latest keyboard changes.
- [ ] Test all letter keys, backspace, Enter, duplicate guesses, end-state disabling and iPhone Safari viewport fit.


## 2026-12-14 — PLAYGROUND 3.0 Phase 1 integration and stability batch

**Feature branch:** feat/playground-2-expansion-and-locker-room  
**Latest code commit at the time of this entry:** 8644ab7d6566e7c3e6c1f789186a967cc9e20405  
**Foundation PR:** #7 — https://github.com/lewisxatk/playground-football-games/pull/7  
**Footle PR:** #11 — https://github.com/lewisxatk/playground-football-games/pull/11, squash-merged into the feature branch only at ba2f75bab19b52758086a8d1bf0dcb95a02359a5.

### Completed engineering work
- [x] Corrected data-generation sequence in the feature-branch player-shard workflow: generate mobile pools and question/competition banks before validators; then generate Football Grid data, build the app and audit the outputs.
- [x] Added a published-output audit after Vite build. It checks the deployable dist/index.html, both manifests, all 66 raw player-shard assets, byte counts and SHA-256 checksums; it also checks the three compact game pools' schema, source release, player count, byte count and SHA-256.
- [x] Included the published-output audit in build:full and the normal CI workflow.
- [x] Extended PR CI triggers to include feature-branch targets, preserving checks for dependent feature PRs.
- [x] Confirmed the current mobile pool contract: 65,465 source players across 66 raw shards; compact pools contain 1,800 Undercard, 1,800 Mystery Player and 2,400 Teammate Bridge records.
- [x] Corrected Footle 2.0 TypeScript narrowing. Standalone run 49415719982 passed and the separate Footle Pages preview deployed.
- [x] Integrated Footle 2.0 into the foundation feature branch without merging to main.
- [x] Hardened Mystery Player's appearance clue against incomplete source totals.
- [x] Reviewed overlapping PRs #1/#2/#4 and assigned non-compatible/dataset changes to later phase review. PR #2 is mixed-licence data, not a clean CC0-only replacement.

### Combined verification
- [~] Latest combined CI for commit 8644ab7d6566e7c3e6c1f789186a967cc9e20405: run 49417383346 was still in progress when this entry was written. It includes typecheck, pool generation/validation, question-bank generation, data validation, Career File pool validation, Football Grid build/audit, Vite build and the published-output audit.
- [~] Latest Cloudflare preview for that commit: https://2071ed06.playground-football-games.pages.dev; deployment was still queued/building when this entry was written.
- [!] Physical iPhone Safari and desktop interaction testing has not been performed in this development session. In particular, test Off Radar, Teammate Bridge, Mystery Player, five/six-letter Footle, and Locker Room card/packs persistence before production acceptance.
- [x] Production main and the live production deployment were left unchanged.

### Local-only Locker Room note
The collection and packs-opened count are persisted in this browser's local storage. That is not account sync or cloud backup. Test refresh persistence and the export/import controls separately; do not describe the profile as a server account.

### Phase 1 handover
The code integration, branch dependency cleanup, build-order correction and deployable-data integrity checks are implemented. The final gate is the combined CI/Pages result followed by owner-led browser/device acceptance. Keep the production merge blocked until that acceptance is recorded.


## 2026-12-14 — Footle board layout and Phase 2 editorial rule

- [x] Fix Footle guess rows to use the answer's actual letter count as the CSS grid column count. Six-letter guesses now remain on one line instead of wrapping the final tile.
- [x] Reduce and constrain tile sizing so five- and six-letter rows remain compact and centred on mobile.
- [x] Record the Phase 2 content priority: Premier League past and present as the main focus; popular clubs and players from past and present; a smaller EFL contribution; other major/global football only where recognisable and useful.
- [x] Require question-bank audits for answer verification, recognisability, duplicates, era balance and fair wording. Avoid padding question counts with obscure or weakly sourced trivia.


## 2026-12-15 — PLAYGROUND 3.0 Phase 2 shared football knowledge

- [x] Verify the latest OpenFootballBase-Data release (data-1.47.0, 15 December 2026), its actual table schema, SHA-256 publication and licence boundaries before implementing enrichment.
- [x] Extend raw player shards with QID-based canonical identities, explicit unresolved name-only identities, QID-only aliases, player source IDs, source revision coverage and separate club IDs on career spells.
- [x] Add separate senior/youth national caps and goals. Youth teams are excluded from senior totals.
- [x] Import source-backed national season stats, individual awards/ranks, national tournament winning-squad listings, top-scorer rankings and transfer/loan records. Preserve source fee types and approximate EUR conversion caveats.
- [x] Preserve missing appearances, goals and assists as null rather than converting unknown values into zero.
- [x] Generate a distinct canonical club archive with source IDs, aliases, competition history and country/league context. Exclude logo/photo URLs with varying reuse rights.
- [x] Reuse canonical player and club identities in compact game pools; keep unverified names out of cross-game QID enrichment.
- [x] Extend Career File 2.0 with accurate award labels, squad-list caveats, top-scorer/transfer hints and separate youth-international information. Keep Career File 1 untouched as the backup.
- [x] Add player/club data validators, published-asset integrity checks and GitHub Actions generation/validation steps.
- [x] Update DATA_SOURCES.md with current release, field provenance, licence separation and data-quality caveats.
- [ ] Run the actual upstream data extraction and publish v2 data manifests and archives.
- [ ] Pass generated-data validators, full CI, Football Grid audit and Cloudflare Pages preview.
- [ ] Owner acceptance on iPhone Safari and desktop. Production main and production deployment must remain unchanged until acceptance.

**Important:** All completed code changes above are scoped to the feature branch. Source statistics and honours remain unverified source records; a winning-squad entry is not proof of playing time or a medal, and estimated EUR fees are approximate only.

## 2026-12-15 — PLAYGROUND 3.0 Phase 3 game and content upgrades

- [x] Replace sampled Footle answers with a generated 5/6-letter QID-linked surname answer deck and separate accepted-guess dictionary (builder, validator, runtime loader, retry states and published-asset checks added).
- [x] Enforce a 90/10 English-football / recognisable major-international answer distribution and fail the Footle build if the minimum 500 verified-answer target cannot be met.
- [x] Add Nations × Premier League Clubs to the existing Football Grid catalogue by transposing already validated Premier League × Nations boards. Keep sixteen distinct player solutions and audit both row/column axis labels.
- [x] Expand Connections group categories using source-backed club, nationality, position, latest league, career start decade and career club-count facts.
- [x] Upgrade Question Bank to version 5 and remove ambiguous or non-unique player identities before calculating answer-participant coverage.
- [x] Clarify Quick Quiz competition labels and remove duplicate Climb difficulty text.
- [x] Improve Reveal source clues with award/top-scorer/winning-squad wording and correct the free-clue score; never claim a squad list proves an appearance.
- [x] Use senior international-cap comparison bands in Scout Signal; null caps remain unavailable.
- [x] Prevent 501 international-caps mode from falling back to Premier League goals.
- [x] Preserve Strands' 6×8 connected-letter format, progressive hint flow and drag/pointer control; it is a different ruleset from a 4×4 letter-grid game.
- [x] Filter ambiguous/duplicate-name identities from archive-driven game samples and version the local cache key.
- [x] Keep Career File 1 styling and route intact; keep Career File 2.0 separately selectable.
- [x] Wire Footle generation and validation into build, CI and source refresh.
- [ ] Pass final generation, all validators, Vite/TypeScript build and Cloudflare preview for the Phase 3 commit.
- [ ] Manual owner acceptance on iPhone Safari and desktop; compare Career File 1 and 2.0 before selecting a preferred version.

- [x] Add bounded recent-practice history to Footle, Connections, Off Radar, Mystery Player and Teammate Bridge without changing deterministic daily seeds.
- [x] Add Connections' three-of-four "ONE AWAY" feedback and correct The Reveal's winning-guess score calculation.
- [x] Make the standard Pages build generate question, competition, Football Grid and Footle assets before Vite, then audit the grid and published assets.
- [x] Replace the old 75/25 player-answer mix with the issue #9 90/10 English-football / recognisable major-international rule in both Footle and every Quick Quiz tier.
- [x] Generate the data-1.47.3 archive: 66,376 player records across 67 verified shards, 332 canonical clubs and refreshed mobile pools.
- [x] Generate and validate Footle: 800 unique QID-backed answers (720 English / 80 major international) and 4,637 accepted guesses.
- [x] Generate and validate Quick Quiz v5: 800 player questions per tier (720/80), 980 distinct player participants per tier, plus 300 separate competition-result questions per tier (1,200 total).
- [x] Balance all shared mobile player pools independently: Undercard 1,620/180; Mystery Player 1,620/180; Teammate Bridge 2,160/240 (English/major international). Every pool has unique canonical identities and zero unclassified records.
- [x] Regenerate Football Grid: 2,080 boards, 260 for each of eight difficulty/orientation combinations; 2,080 unique clue signatures and answer sets, no single-answer cells.
- [x] Generate `reports/phase3-content-distribution.json`; Footle, all four Quick Quiz tiers, competition-result reporting and Football Grid checks pass with zero audit failures.
- [x] Pass TypeScript, Vite, player/mobile pool, football knowledge, Career File special pools, Footle, question-bank, Football Grid, distribution and published-asset validators. CI run 49666654818 and player refresh run 49666654815 passed.
- [x] Deploy the generated-data feature branch to Cloudflare preview: https://65d29e58.playground-football-games.pages.dev.
- [ ] Manual owner acceptance on iPhone Safari and desktop; compare Career File 1 and 2.0 before selecting a preferred version. Keep production `main` untouched until this is accepted.

**Scope note:** Phase 3 implementation, generated data and automated build/validation gates are complete on the feature branch. Physical iPhone Safari and desktop acceptance remains an owner test; Career File 1 stays the fallback and Career File 2.0 remains separate.

## 2026-12-30 — Full-site audit and upgrade programme
- [x] Source audit of all 20 game routes, shared navigation/account state, player archive, generated pools and CI workflows.
- [x] Correct shared matchday boundary to 12:00 GMT across arcade games, expansion games, Career File v1/v2 and Locker Room history.
- [x] Add deterministic matchday-boundary tests to CI.
- [x] Remove project-scoped authentication from public upstream release requests and correct the malformed special-pool workflow token configuration.
- [x] Add an explicit not-found page instead of silently rendering the homepage for unknown routes.
- [x] Publish the full findings and per-game/database upgrade plan in docs/PLAYGROUND_FULL_SITE_AUDIT_AND_UPGRADES.md.
- [x] Verify byte size and SHA-256 for static player shards and compact mobile pools before parsing; validate manifest filenames, checksums, shard byte counts and aggregate player count.
- [x] Bump the static-player cache namespace so previously cached, unverified shard samples cannot bypass the new integrity check.
- [x] Add CI regression tests for valid assets, checksum mismatch and byte-length mismatch.
- [x] Add bounded asset-fetch timeouts, retry recovery for failed manifest promises and safe IndexedDB cache-miss handling.
- [x] Validate compact game-pool manifest entries and required pool names.
- [x] Make the special-player-pool refresh workflow safe to run on an isolated audit branch.
- [ ] Restore a valid public/authorised upstream release source; verify both generated archives use the same release and digest.
- [ ] Complete real-data browser QA on iPhone Safari and desktop.
- [x] Improve Lowball pair fairness by matching players with similar recorded-season coverage and showing each player's recorded-season count.
- [x] Add a Quick Quiz final review showing the user's answer, correct answer, explanation, source and timeout status for each question.
- [x] Fix Career File v1 daily-completion callback identity so banking the score no longer resets the just-won round.
- [ ] Verify the refreshed upstream archive on the audit branch and confirm every generated dataset shares one release ID.
- [ ] Measure the actual mobile transfer/parse cost and replace the remaining multi-shard browser sample with per-game compact pools.
- [ ] Re-run and verify upstream data refresh workflows; investigate upstream release availability if the API still returns 404.
- [ ] Complete live iPhone Safari and desktop interaction/accessibility acceptance for all 20 games.
- [ ] Implement the per-game data integrity, scoring and regression-test programme in batches.
