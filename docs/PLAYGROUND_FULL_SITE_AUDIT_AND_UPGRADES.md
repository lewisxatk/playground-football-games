# PLAYGROUND full-site audit and upgrade programme

Audit baseline: main commit 8430fe942f598bd0e4355c19535f4344c92726fd (30 December 2026).
Scope: all 20 game routes, homepage/navigation, shared account state, player archive, compact pools, generated question banks, validation scripts and GitHub Actions workflows.

## Audit method and confidence

This is a source-and-pipeline audit of the deployed main revision. All 20 route IDs were checked against the route registry and page map; game builders, state transitions, data loaders, manifests, CI workflows and project checklist were inspected. The public site could not be rendered in an interactive browser in this audit session, so pixel-level visual defects, real-device touch behaviour, network timing and live Safari/Chrome compatibility remain an explicit acceptance pass, not claims of completed testing.

Severity: P0 = data integrity or daily-game correctness; P1 = gameplay fairness, availability or material usability; P2 = polish, content depth or maintainability.

## Confirmed issues and actions

### P0 — daily clock and matchday boundaries

The shared arcade clock, expansion games, Career File date seeds and Locker Room history were using UTC midnight. The intended PLAYGROUND reset is 12:00 GMT. This caused a split matchday and could reset daily challenge IDs, streaks and charts six hours? No: twelve hours earlier than intended. It also meant the app's reload timer refreshed at midnight rather than at the intended boundary.

**Action in audit branch:** centralised matchday helpers in `src/dailyClock.ts`; all 20 arcade daily seeds and the expansion games now use the noon-UTC day key; Career File v1/v2 use the same helper; the reload timer targets the next noon UTC; Locker Room weekly/monthly chart dates use the same matchday. Updated UI copy to 12:00 GMT and added deterministic tests for the before/at boundary and history dates.

### P1 — upstream player refresh is not healthy

The main CI build passed on the merged main commit, but two separate scheduled/push data jobs failed on the same revision:
- Generate compact player shards: upstream latest-release API returned HTTP 404.
- Build Career File special pools: upstream latest-release API returned HTTP 401.

These are not frontend build failures, but they mean the deployed data can age without the main CI turning red. The checked-in player manifest is release `data-1.47.3`, generated 15 December 2026, with 66,376 player records in 67 shards. Refresh health must be visible separately from website build health.

**Action in audit branch:** removed the current repository's scoped `GITHUB_TOKEN` from requests to the public upstream repository (a token scoped to this project should not be sent to another owner) and removed the malformed escaped token environment from the special-pool workflow. This needs a fresh Actions run to prove the upstream endpoint now responds; if the source still returns 404 anonymously, the upstream release URL/availability must be resolved rather than masking the failure or silently publishing old data.

### P1 — data truth and source coverage

The archive correctly keeps missing stats as null and documents that Wikipedia-derived careers, appearances, goals, caps, honours and transfers are source-reported and not independently audited. However, several games turn these partial facts into competitive comparisons. The UI needs stronger, consistent coverage warnings and a visible source/season scope beside every stat. Current club/country metadata can describe the latest upstream squad record, not a historical season.

**Upgrade:** every fact should carry source, source revision/release, competition scope, season coverage, identity confidence and a last-verified date. Distinguish zero from missing, league from all-competition totals, squad listing from appearance/medal, and club-year overlap from same-match teammate proof. Add automated collision, alias, impossible-date, duplicate-season, negative-stat and coverage audits before publishing.

### P1 — account persistence is device-local

Locker Room, streaks, game totals and player collection use browser localStorage. The UI does disclose this and provides JSON export/import; it is not a cross-device account. Clearing browser storage can lose the record, and a shared device shares one local profile.

**Upgrade:** retain local-first play, add robust schema migrations, corruption recovery and a visible backup status. Consider optional authenticated sync only as a separately scoped feature; do not imply a cloud account before it exists.

### P1 — monolithic game runtime

Twenty games and their route map live in a single `src/ArcadeApp.tsx` file of roughly 1,980 lines. Game-specific CSS and logic are also coupled. This makes changes risky, slows review and makes isolated regression testing difficult. Unknown paths silently render the homepage rather than a deliberate not-found state.

**Upgrade:** split each game into a route component and pure game engine, then share only the shell, matchday, score ledger, archive adapters, keyboard/input primitives and result components. Add a proper unknown-route page and route smoke tests. Do this incrementally; no gameplay rewrite simply for code aesthetics.

### P2 — test coverage does not match the size of the product

The package had no test command or test runner. Data validators are useful and CI checks TypeScript, generated assets and distribution, but they do not exercise game state transitions, scoring, repeated answers, timer expiry, local save migration or keyboard/touch interactions.

**Action in audit branch:** added a focused daily-clock test command to CI. Further game-engine tests are in the priority plan below.

## Per-game audit and upgrade list

These are the upgrades I would make based on the current implementation and data contracts. Items described as risks are not claims that a live user-facing bug was reproduced.

### 01 — Lowball
- Current: ten daily higher/lower duels, escalating difficulty, based on recorded league goals; uses an archive pool and a labelled starter fallback.
- Risk: player totals can have different season/competition coverage; a raw career total is not automatically a fair comparison. A fallback list is a different source from the archive pool.
- Implemented on the audit branch: pair selection now prefers players with season coverage within three recorded seasons; when a tier has no pair in that window it chooses the closest available coverage match. Each player card shows how many seasons the displayed total covers.
- Still outstanding: show a fuller source/competition scope on reveal; separate PL-only and global modes; add other stat packs only where coverage is adequate; add tie rules and audit every generated pair for meaningful difficulty.

### 02 — The Climb
- Current: five-question survival run, three lives, selectable difficulty and the shared question bank.
- Upgrade: a clear lives/score timeline, no duplicate question IDs in a run, transparent scoring after every answer, category balance, difficulty calibration from answer success, and a fair end state when the question pool cannot satisfy a tier. Add a review screen for missed answers and source notes.

### 03 — Draft XI
- Current: 4-3-3 squad builder, 72-player pool, positional requirements and a game-credit budget; credits are explicitly not real transfer fees.
- Risk: the current game-credit formula is based on recorded career output and can favour positions with better source coverage. A small fallback roster changes the experience when the archive is unavailable.
- Upgrade: position-adjusted ratings, era/league filters, role profiles (not just GK/DEF/MID/FWD), multiple formations, chemistry/club/nation objectives, bench/substitutes, challenge constraints, saved squads and a transparent explanation of every player's rating and data coverage.

### 04 — Career File (v1)
- Current: Premier League career mystery with a separate v1 component and a recent-player history.
- Confirmed bug fixed on the audit branch: awarding the daily score changed the `dailyDone` prop, which changed the player-loader callback identity and reran the initial-load effect. That could wipe the just-won result and silently draw a new file. The daily flag now updates through a ref, so the round loader remains stable.
- Still outstanding: preserve its familiar layout as the dependable classic; improve candidate sampling and no-repeat guarantees; display season, apps and goals only when sourced; show unavailable stats as unavailable; keep hints affordable and clearly priced; add source-backed honours and nationality/position clues without changing the established game feel.

### 05 — Career File 2.0
- Current: separate global player archive, season timeline, extra clues for honours, shirt number, shared squad, transfers and international record.
- Risk: several underlying facts are partial or squad-level; Wikidata club membership does not prove appearances, and winning-squad membership does not prove a medal or match appearance.
- Upgrade: clue provenance on tap, chronology validation, stronger identity resolution, explicit PL/EFL/world category pools, era/difficulty balancing, exact source coverage labels, more reliable honour eligibility and a data-quality score for each playable profile. Keep v1 available as a fallback.

### 06 — Footle
- Current: verified five- and six-letter surnames, separate answer/guess dictionaries, six tries, Wordle-style feedback and clue unlocks.
- Upgrade: harden duplicate-letter keyboard-state tests; accept verified aliases and diacritic variants; prevent ambiguous surname answers unless clues uniquely identify the intended player; add themed practice, archive statistics and difficulty pools; track answer exposure so daily words do not recur too soon.

### 07 — The Connection (Connections)
- Current: sixteen player tiles, four groups built from career/identity dimensions, four difficulty levels and recent-board protection.
- Risk: generated categories can feel arbitrary if the relationship is not obvious or if two dimensions overlap.
- Upgrade: category clue previews, a short explanation for every group, ambiguity scoring, stricter non-overlap tests, hand-curated editorial packs alongside generated boards, and a larger history of seen board signatures.

### 08 — Football Grid
- Current: 4x4 grid, Nations × Clubs and Clubs × Clubs catalogue variants, difficulty modes and a generated board audit. Current catalogue target is 2,080 boards.
- Upgrade: keep all 16 answers unique; validate every answer against both axes and the correct season/competition; add 300+ genuinely distinct board combinations over time; include crests/flags with text fallback; improve on-screen keyboard/answer input, clue reveal and mobile cell sizing; add a post-game answer explanation and board archive. Track player reuse across each board and avoid repeated board signatures.

### 09 — The Ladder
- Current: rank five players by a selected statistical metric and difficulty.
- Risk: ties, missing values and mixed stat scopes can make a strict ordering unfair.
- Upgrade: explicitly support ties or exclude ambiguous sets; compare the same metric and source coverage; label the direction and unit; add a reorderable mobile-first interaction, partial-credit scoring and an explanation of the final order.

### 10 — The Reveal
- Current: mystery-player deduction with a progressive clue set.
- Upgrade: ensure clues are non-redundant and progressively informative; avoid clues derived from incomplete or latest-only metadata; add clue cost/score preview, a source-backed reveal timeline and a difficulty score based on how distinctive the clue set is.

### 11 — Football 501
- Current: football-themed countdown game with a bust limit.
- Upgrade: make the scoring rules and bust threshold visible before play; validate every generated player/stat value; support exact-finish and bust feedback; add selectable stat packs, difficulty bands and an end-of-run breakdown. Unit-test edge cases at zero, exact finish and overshoot.

### 12 — The Link Up
- Current: identify a player connecting two football names using career links.
- Risk: career spells can overlap only at year granularity and may not prove a same-season or same-match relationship.
- Upgrade: label the exact relationship type (same club, overlapping season, same squad snapshot or same match) and only use the strongest claim the source supports; add shortest-path explanations, alternate valid answers where the graph supports them and a verified path audit.

### 13 — Missing XI
- Current: identify the missing player from a known line-up.
- Upgrade: store match/season/competition, source URL and lineup status with each puzzle; distinguish starting XI from squad lists; add shirt/position/club clues, multiple difficulty tiers and accepted-name aliases; validate the answer belongs to the exact lineup and that the remaining ten names are unique.

### 14 — Football Strands
- Current: word-search style football-name puzzle with a spangram/game-winner route, bonus words and earned hints; combines curated packs with dynamic player themes.
- Upgrade: rigorous board-path validator (every letter used once where intended, no accidental alternate answers, all target names traceable); make drag/touch selection reliable on iPhone; add clear selection/undo feedback, accessible keyboard controls, themed packs, and a post-board explanation of each player/theme.

### 15 — Scout Signal
- Current: guess a player using nationality, clubs, position, league and caps-band comparisons.
- Risk: unknown attributes and broad source labels can create misleading matches; the fallback player set is not equivalent to the full archive.
- Upgrade: consistent green/amber/grey semantics for exact/partial/unknown; no colour-only feedback; compare normalized country/position aliases; hide unsupported attributes instead of treating them as mismatches; add source/coverage panel and more balanced answer selection.

### 16 — Tournament Nation
- Current: identify a World Cup country from an historic starting XI, with club clues and difficulty; source range 1982–2022.
- Risk: the UI uses a schematic 4-3-3 when verified positions are missing. The copy discloses this, but the pitch should not imply those are historical match positions.
- Upgrade: add Euros and other international tournaments only with verified line-ups; show formation as schematic unless sourced; include country flags, club crests, tournament stage and source citation; balance eras and countries; audit every starting XI against a primary or reputable match record.

### 17 — The Quick Quiz
- Current: 17 daily questions (5 Easy, 5 Medium, 5 Hard, 2 Extreme), timed answer windows and player/competition-result banks.
- Implemented on the audit branch: every answer and timeout is recorded during a run; the final screen now shows correct/missed totals and a question-by-question review with the selected answer, correct answer, explanation and source.
- Still outstanding: retain the 90/10 English/international mix where specified; improve EFL/PL/CL/World Cup/Euros category balance; add fact-level source links and explanations to every generated item; validate answer options are plausible but unambiguous; add date/duplicate protection and timer pause/visibility handling. Avoid claiming a player stat is official when it is source-reported.

### 18 — Off Radar (Undercard)
- Current: five rounds of four players; choose the player with the fewest recorded league appearances; 1,800-player compact pool.
- Risk: total appearances across unlike leagues/eras are not directly comparable; source coverage varies.
- Upgrade: compare like-for-like competitions or normalize per recorded season; show seasons and source coverage; require all four candidates to have comparable stat provenance; add country/league/era modes and a wider eligible pool.

### 19 — Teammate Bridge
- Current: find one or two intermediate players through shared recorded club-years.
- Important boundary: shared club-year is not proof of a shared match or even month-level overlap.
- Upgrade: make the relationship label explicit on every edge; use season-specific squad evidence where possible; add route difficulty, alternate shortest paths, hints with exact score cost, and graph audits to ensure no ambiguous player identity or invalid edge is shown.

### 20 — Mystery Player
- Current: Premier League-themed mystery, three free clues, five guesses and a compact 1,800-player pool.
- Risk: eligibility currently checks whether a career spell is attached to a club that has played in the Premier League. That is weaker than proof the player made a Premier League appearance; a club spell alone may include youth or non-league involvement.
- Upgrade: require direct PL competition-season appearance evidence for the strict mode; otherwise label the mode "Premier League club career"; add stronger clue distinctiveness, aliases, no-repeat windows, position/club badges and source-backed clue history.

## Shared database and data-engineering upgrades

1. **Canonical identity layer:** QID first, stable source IDs second, explicit provisional identities for unresolved names; never merge on name alone. Preserve alias language and collision flags.
2. **Fact-level provenance:** every appearance, goal, cap, honour, transfer and club spell carries source, revision, season, competition, extraction date and confidence.
3. **Competition/season model:** canonical club IDs, competition IDs, season IDs and level/country mappings; no joins by display-name strings where stable IDs exist.
4. **Coverage-aware stats:** store recorded coverage alongside totals. Null is unknown; zero is only a verified zero with evidence. Separate league, cup, continental and all-competition totals.
5. **Line-up and match layer:** ingest properly licensed CC0/CC BY match results and line-ups; distinguish starting XI, squad list, appearance and unused substitute.
6. **Honours evidence:** club competition winner, squad membership, appearance, individual award and medal are separate facts. Do not infer one from another.
7. **Transfer quality:** preserve published currency/fee kind/date; label conversions approximate; keep undisclosed, free, loan, swap and unknown distinct.
8. **Data release pinning:** source tag, archive SHA-256, schema version and generated timestamp must be recorded; builds must fail on checksum or schema mismatch.
9. **Automated quality gates:** duplicate identities, ambiguous aliases, broken foreign keys, impossible years, duplicate player-season rows, implausible stats, missing source notes and stale release age.
10. **Pool quality gates:** verify counts, English/international ratios, unique players, non-repeated answers, valid clue coverage and actual playable round count before publish.
11. **License discipline:** keep CC0 and CC BY-SA 4.0 fields traceable and attributed; do not treat a source code licence as a data licence. Audit crests and images separately.
12. **Refresh observability:** expose last successful data refresh, source release, refresh age and workflow result; do not let a green frontend build imply a green data pipeline.

## Prioritised implementation sequence

### Batch A — correctness and reliability (in progress in audit branch)
- Noon-UTC daily clock shared across all games, Career File and Locker Room.
- Automated tests for matchday boundary and history.
- Correct external public-data API authentication handling.
- Re-run and verify both source refresh workflows; if the upstream API still returns 404, investigate the upstream release availability rather than weakening validation.

### Batch B — game integrity
- Pure unit tests for each game engine: scoring, attempts, timers, daily lock, answer matching, tie rules and repeat prevention.
- Fix Mystery Player's strict Premier League eligibility to require competition evidence.
- Add source/coverage comparability rules to Lowball, Ladder and Off Radar.
- Add exact relationship evidence to Link Up and Teammate Bridge.
- Validate all generated Football Grid, Connections, Strands, Missing XI and Tournament Nation boards against answer uniqueness and provenance.

### Batch C — data expansion
- Increase usable player and club coverage only when source-backed.
- Build a canonical match/line-up/results layer from compatible licences.
- Improve English EFL coverage and European/international coverage without losing the site's English-football focus.
- Add current-season freshness without overwriting frozen historical data.
- Add source release and fact provenance to player-facing clues.

### Batch D — experience and design
- Run full iPhone Safari and desktop browser checks for all 20 routes.
- Fix keyboard, touch targets, text wrapping, loading/error/retry and reduced-motion behaviour.
- Give each game a distinctive but coherent identity; preserve the editorial homepage and avoid unnecessary decorative clutter.
- Improve results/review screens, daily progress, practice history and accessibility.
- Split the monolithic arcade runtime into isolated route/game modules after regression tests exist.

## Guardrails

- Work on `audit/quality-and-gameplay-upgrades`; do not push directly to main or deploy production from this branch.
- Preserve the current homepage direction and the original Career File as a backup.
- Never fabricate missing football statistics, player identities, line-ups, honours or transfers.
- Do not silently replace a failed source pool with an unrelated one.
- Do not claim browser/device acceptance until it has actually been exercised.


Audit implementation note: the unknown-route fallback now renders a deliberate 404 page with clear links back to the game directory instead of silently sending visitors to the homepage.

## Supplemental audit — player asset integrity

The shared archive loader previously trusted the manifest's SHA-256 values but parsed the downloaded player shard and compact mobile-pool JSON without verifying the downloaded bytes against those values. A valid-looking but truncated, stale or mismatched asset could therefore be accepted if its shape still passed the structural checks.

**Implemented on the audit branch:** static player shards and compact Off Radar / Mystery Player / Teammate Bridge pools now verify exact byte size and SHA-256 using Web Crypto before JSON parsing. The player-shard manifest is also rejected unless filenames, byte counts, checksum formats and the sum of shard record counts agree with the declared archive count. This check is performed before the assets enter the IndexedDB cache.

**Validation still required:** CI must confirm the TypeScript build and existing data validators pass; the preview must be exercised on a secure browser context. The full 66k-player payload remains large, so checksum verification improves integrity but does not solve the separate mobile transfer-size problem. Game-specific compact pools for the remaining archive-driven games remain a priority.

### Upstream refresh retest — 30 December 2026

The refresh workflow was rerun on the isolated audit branch after removing the repository-scoped token. It still fails at `https://api.github.com/repos/florentfougeres/OpenFootballBase-Data/releases/latest` with HTTP 404, before any archive is downloaded or any generated file is changed. This confirms the remaining blocker is not the PLAYGROUND token configuration alone: the upstream public Releases endpoint is not returning a latest release to the runner. The workflow now emits an actionable error instead of an unhelpful raw traceback. The source owner/repository visibility or published-release availability must be resolved before new data can be generated. The committed 15 December dataset is retained unchanged and is not described as fresh.

## Phase 1 — platform stabilisation close-out (30 December 2026)

### Implemented in the isolated audit branch
- Daily matchday remains noon UTC, with deterministic clock tests.
- Career File v1 daily completion no longer changes the loader callback and resets the just-won round.
- Player shard and compact game-pool bytes are checked against manifest size and SHA-256 before JSON parsing.
- Player shard manifest filenames, checksums, byte counts and aggregate player count are validated; cache namespace was bumped.
- Compact game-pool entries now require all three named pools, valid content hashes, positive counts/byte sizes, and eligible counts not below record counts.
- Player asset requests now have a 20-second abort timeout and a user-readable retry message.
- Static manifests are fetched with revalidation; retry clears the failed in-memory manifest/pool promises so a transient failure does not remain stuck for the life of the tab.
- IndexedDB cache open/read failures are treated as cache misses rather than blocking the game.
- Invalid routes render a deliberate 404 page.
- The special-player-pool workflow can be run on the audit branch and pushes only to the selected branch, not main.
- Upstream refresh failures now include actionable diagnostics.

### Confirmed external blocker
The configured upstream source is `florentfougeres/OpenFootballBase-Data`. On 30 December 2026, both the GitHub repository endpoint and its `releases/latest` endpoint returned HTTP 404 through GitHub's API. This is not a PLAYGROUND token issue: the repository itself is not publicly discoverable at that owner/name, so the release archive cannot be fetched anonymously. No replacement source or dataset was guessed, and no generated data was overwritten. The source owner/repository name or public visibility must be corrected by the data owner before a fresh release can be produced.

### Still outstanding before Phase 1 can be called fully closed
- Obtain a working, authorised upstream repository/release URL and a published archive with SHA-256.
- Run both player-shard and special-player-pool refreshes successfully on the audit branch, verify they use the exact same release tag and asset digest, and run every data validator.
- Confirm a complete browser preview with real data loads, retries and cache recovery on iPhone Safari and desktop.
- Confirm the current full CI run for the latest audit head.

**Status:** application-side stability work is implemented; upstream refresh and real-device acceptance remain blocked. Phase 1 is not represented as fully complete until those checks pass.
