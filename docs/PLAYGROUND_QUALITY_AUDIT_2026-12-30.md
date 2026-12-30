# PLAYGROUND — Full Product & Data Quality Audit

**Audit date:** 30 December 2026  
**Baseline:** `main` at `8430fe942f598bd0e4355c19535f4344c92726fd`  
**Audit branch:** `audit/quality-and-gameplay-upgrades`  
**Production:** https://playground-football-games.pages.dev

## Scope and confidence

This is a repository-wide source, route, game-rule, data-manifest, build-pipeline and existing project-checklist audit. The application registers 20 playable game routes plus the Locker Room. The live Pages URL was not independently inspectable through the available browser session in this audit, and no physical iPhone/desktop browser session was run. Therefore visual/layout and interaction findings below are source-backed risks or outstanding QA items, not claims that every live screen was manually clicked.

## Executive assessment

The project has a strong base: a real archive-backed data model, deterministic daily seeds, substantial generated question/player pools, per-game routes, and CI validation. The biggest remaining risks are not simply styling:

1. **Data refresh is broken on main.** The 30 December player-shard workflow failed with HTTP 404 from the upstream release API; the Career File special-pool workflow failed with HTTP 401. The Career File workflow currently escapes the GitHub Actions expression, so the token is passed literally rather than expanded. The source manifests and distribution report in main are dated 15 December 2026.
2. **Large player payloads remain a mobile performance risk.** The shared fallback path downloads whole 1,000-player JSON shards and samples only 1,600 records in the browser; Football Grid can load several shards. The static archive is 66,376 records across 67 shards, but most games still work from a sampled subset.
3. **Several games are feature-complete only at the surface.** The master checklist itself records missing game-specific answer QA, repeat protection, explanatory results, clue coverage, no-repeat practice, touch testing and end-of-game summaries.
4. **Data completeness is easy to overstate.** Wikipedia-derived career totals and season statistics are source-reported, not independently audited. Missing values must remain unknown, and the UI needs to keep that distinction clear.
5. **No end-to-end acceptance evidence exists.** CI success confirms compilation and scripted validators, not every game interaction, daily scoring path, iPhone Safari layout or offline/retry behaviour.

## Confirmed pipeline issues

- **Player shard refresh:** run 52846164370 failed in `scripts/build_player_shards.py` at `RELEASES_API` with HTTP 404. It did not reach dataset generation or validation.
- **Career File special-pool refresh:** run 52846164438 failed in `scripts/build-career-file-special-pools.py` at the same upstream release endpoint with HTTP 401.
- **Career workflow token expression:** `.github/workflows/build-career-file-special-pools.yml` contains an escaped `\${{ secrets.GITHUB_TOKEN }}` expression. GitHub Actions will not interpolate an escaped expression.
- **Data freshness:** the committed player archive / question distribution report is generated 15 December 2026; the 30 December refresh attempts failed. Current published data is therefore not proven current as of the audit date.
- **Main CI:** run 52846164346 completed successfully. This is a code/build success, not a successful data refresh.

## Shared platform findings

### P0 — Data pipeline and integrity
- Restore reliable authenticated upstream release discovery and fail with actionable diagnostics when the upstream repository/release is unavailable.
- Pin the selected upstream release tag and checksum into a single refresh run; player shards, club archive, special pools, Footle, Quiz and Grid must all use the same source release.
- Verify the byte length and SHA-256 of every downloaded player shard and compact game pool before parsing or caching. Previously, the manifest carried hashes but the shared player loader did not enforce them.
- Add a freshness gate and report the exact source release/date in the app; never silently label stale data as current.
- Keep generated datasets and the code version compatible; add a validator for all manifests, content-addressed filenames, checksums, totals and cross-file release IDs.

### P1 — Mobile performance and resilience
- Replace browser-side multi-shard scans with game-specific compact pools for every archive-driven game. Fetch only the fields and candidate rows the current game needs.
- Keep heavy Parquet/DuckDB discovery out of the initial mobile experience; make a bounded static/edge dataset the primary path, with an explicit and measured fallback.
- Add request timeout, cancellation, retry/backoff and clear offline states. A retry must clear failed promise caches and must not leave a page permanently loading.
- Measure transfer size, parse time, first playable time and memory on narrow iPhone Safari and mid-range Android.
- Use lazy loading for game-specific data and defer non-visible game assets.

### P1 — Shared rules, accessibility and account state
- Centralise daily UTC date handling, daily-seed generation, score banking and once-only completion so each game follows the same contract.
- Verify that practice never banks a daily score, a completed daily cannot be replayed for extra points, and a date rollover while the app is open cannot leave stale state.
- Add keyboard and screen-reader paths for all drag/pointer interactions; keep touch targets at least 44px and essential text comfortably readable.
- Add a standard end-state contract: score, correct answers, misses, explanation, replay/practice action and shareable result.
- Keep the Locker Room explicitly labelled as a local browser save. Cloud sync and global leaderboards do not exist.

### P1 — Visual quality
- Keep the approved premium homepage and bottom navigation direction.
- Remove leftover emoji-as-illustration and placeholder symbols from gameplay where bespoke CSS/SVG or real badges/flags make more sense.
- Audit each game independently for typography, line-height, clipped labels, punctuation spacing, low-contrast microcopy, mobile overflow and inconsistent button hierarchy.
- Respect reduced motion and prevent animated elements from consuming attention or layout space.

## Game-by-game findings and upgrade plan

| Game | Current issues / risks | Lead developer upgrade plan |
|---|---|---|
| Lowball | Uses source-recorded league goals only when the archive pool has enough eligible records; otherwise it falls back to a small starter list. No persistent best streak/share card. Pair quality and repeated-pair behaviour need broader testing. | Expand compact stat pool; explicitly label competition/stat scope; enforce no-repeat pairs; persist best streak; add result/share card; test daily ten-duel scoring and every difficulty boundary. |
| The Climb | Dynamic question content is not yet a fully curated, independently verified bank. Difficulty and lives need broad answer QA. | Build a versioned question deck with source, explanation and difficulty; test all life-loss/win/timeout transitions; add post-answer explanation and clear final breakdown; add no-repeat daily/practice tests. |
| Draft XI | Budget/position/club constraints and player coverage need systematic QA; no evidence of exhaustive player availability or all formation edge cases. | Validate every position/formation/budget combination; use canonical IDs and current pool coverage; prevent duplicate players; improve squad validation, remaining budget feedback, save/share XI and clear invalid-pick reasons. |
| Career File 1 | Legacy candidate pool and special player sources are mixed; PL-only difficulty counts and repeated draws still need measured verification. Hint/stat coverage and one-club/unknown-stat handling need QA. | Preserve as the stable backup; verify 20+ draws per tier; validate timeline club scope and dates; ensure missing stats never appear as zero; fix score deduction only when a hint is available; add a proper round summary and data-source note. |
| Career File 2.0 | Newer archive path is stronger, but depends on special-player archive refresh and candidate coverage. Practice category rotation and real-device timeline readability need verification. | Keep separate from Career File 1; repair refresh pipeline; validate 95/3/2 category rotation and every difficulty; add source/coverage details; test hint costs and daily completion; compare answer quality against v1 before selecting a default. |
| Footle | 800-answer dictionary is substantial, but ambiguous surname identity and fairness need independent QA. Result sharing is outstanding. | Audit duplicate/ambiguous surname answer set; only accept answer aliases that map unambiguously; add shareable tile grid, keyboard accessibility, hard reload/daily-seed checks and full-length answer coverage tests. |
| The Connection / Connections | Dynamic generator uses one grouping dimension per board and cannot yet guarantee global uniqueness or eliminate accidental overlapping groups. | Move to constraint-based board generation; detect alternate valid groupings; add club, teammate and honour categories only when evidence is strong; persist recent practice boards; show category explanations after solve. |
| Football Grid | 2,080 boards pass structural audits, but candidate pools and archive directory are not exhaustive for every user's accepted answer; large catalogue payload and difficulty balance need live QA. | Retain the eight audited variants; validate no duplicate answer IDs per completed grid; add board-level hint/guess rules and daily/practice split; benchmark catalogue loading on mobile; test every clue type and aliases. |
| The Ladder | Metric coverage varies; labels/timeframe/scope and no-repeat practice need strengthening. Touch reordering is not proven on iOS. | Add more metrics only when coverage is sound; display source scope and units; add no-repeat sets; verify drag plus accessible up/down controls; animate result reveal and share score. |
| The Reveal | Uses a sampled archive pool and has a fallback risk; clue completeness and repeat avoidance need QA. | Require a complete minimum clue set before a player can be selected; add no-repeat practice history; ensure all clues are factual and source-backed; show concise explanation and shareable result. |
| Football 501 | Game rules exist but scoring/banking semantics need a final documented contract; player choices are not guaranteed no-repeat across a run. | Freeze rules in a testable rules module; guarantee unique players; add daily/practice tests; clearly distinguish league goals from senior caps; test bust, visit reset, exact checkout and banked score. |
| The Link Up | Graph edges mean dated club overlap, not confirmed same-match teammate status. Current candidate generation can still have ambiguity due incomplete career spells. | Label the evidence accurately; exclude uncertain edges; add answer uniqueness proof and source evidence; typed answers for hard modes; larger indexed graph and recent-puzzle protection. |
| Missing XI | Source is verified starting XIs, but the displayed formation is schematic and not historical positional data. | Keep schematic label explicit until positional data is sourced; validate all 11 starters and tournament metadata; add progressive clues and better answer review; do not imply real formation coordinates. |
| Football Strands | Static fallback packs coexist with dynamic generation; board paths and the spangram need automated verification; hint tiers and multi-board daily completion need QA. | Validate all 48 cells, 9 word paths, no overlap, spelling and edge-to-edge spangram; make archive-generated puzzles the primary path; retain tap and drag; complete 10-board daily run; add hint explanation and no-repeat practice. |
| Scout Signal | Falls back to a small local player list when archive loading fails; current attribute cells can be misleading if fields are missing or the attribute is only partially known. | Never treat missing attributes as a match; show six independent comparisons with source-backed values; add difficulty and no-repeat target history; display correct club badge/flag; test ambiguous aliases and daily target stability. |
| Tournament Nation | Uses World Cup XIs 1982–2022, but club lookup is partial and historical positions are not always verified. Some fallback layout groups may look like real positional rows. | Keep formation labels provisional unless all positions are sourced; disclose missing club clues; add Euros only after sourcing; improve difficulty clue count; verify national team options and answer explanations. |
| The Quick Quiz | Large bank exists, but the result screen lacks a full answer/miss breakdown and share card. Daily 17-question run score is banked at the end; timeouts and answer lock need regression coverage. | Keep source-backed 800-per-tier player bank and competition bank; test all 17 daily slots and tier mix; enforce distinct options and unique participants; add final review, correct answers, explanations and share card; audit question factual accuracy. |
| Off Radar | Correctly limits comparisons to recorded league-appearance rows, but 1,800 candidates and five rounds are a sample; rarity bonus and uniqueness need QA. | Expand eligible pool, keep missing values excluded, validate unique lowest answer per round, persist no-repeat practice, and make source coverage visible. |
| Teammate Bridge | Graph uses dated club-spell overlap, which proves squad/career overlap rather than a shared match appearance. Sample size and graph build cost need QA. | Build a compact precomputed adjacency graph; require date overlap and canonical club identity; disclose the evidence as career overlap; exclude ambiguous bridge paths; add proof trail and difficulty-specific path lengths. |
| Mystery Player | Six clues/five guesses work from a compact pool, but missing clue quality and candidate uniqueness need a data audit. | Require a minimum set of non-empty clues before drawing; add source-backed honours only when exact; ensure five attempts, no free clue leakage, stable daily target and no-repeat practice. |

## Database upgrade plan

1. **Canonical identity:** QID-first identity; keep provisional name-only records separate; flag namesakes and ambiguous aliases rather than merging them.
2. **Canonical clubs and competitions:** stable IDs and aliases, dated club history, competition scope and country mapping.
3. **Field-level provenance:** source URL/page, revision, retrieval date, licence and confidence for every sourced field, not just a general archive warning.
4. **Statistics model:** separate league, cup, continental and all-competition totals; season rows with coverage completeness; explicit unknown/null versus zero.
5. **Career integrity:** validate impossible dates, duplicate/overlapping spells, loans, transfers, namesake collisions and club-ID mismatches.
6. **Coverage model:** publish field coverage by game and tier so a game never chooses a player whose required clue/stat is missing.
7. **Curated knowledge layer:** independently verify answer/distractor/explanation/source for every authored question; archive-derived questions remain labelled as generated/source-reported.
8. **Game-specific pools:** compact, content-addressed pools with deterministic release IDs and checksum validation; build for all games rather than only Off Radar, Mystery Player and Teammate Bridge.
9. **Automated data QA:** distributions, uniqueness, clue sufficiency, answer ambiguity, no-singleton grid cells, source-release consistency and freshness checks.
10. **Licensing:** retain CC BY-SA attribution for Wikipedia-derived data, CC0 for Wikidata fields, and a separate rights review for club badges/logos.

## Work started on the audit branch

- Added SHA-256 and byte-size verification before parsing static player shards and compact mobile pools. The manifest now also has to describe a coherent shard count and valid checksums.
- Corrected the GitHub Actions token wiring on both data refresh workflows: use the workflow-provided token expression rather than the escaped secret expression / old secret reference.
- Created a separate audit branch; production/main has not been changed.

## Not yet complete

- Live browser walkthrough of all 20 routes on iPhone Safari and desktop.
- End-to-end automated tests for each game and daily/practice state transitions.
- Full database provenance and answer-by-answer factual audit.
- Compact purpose-built pools for all archive-driven games.
- Full route-by-route upgrades listed above.
- Successful upstream refresh and proof that all generated datasets share the same current release.
- Production deployment; changes remain isolated on the audit branch pending CI and review.
