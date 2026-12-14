# PLAYGROUND 2.0 — recovery, game expansion and data architecture

Updated: 2026-12-14

This document records the verified repository state, the current expansion implementation and the work required before production release. It is deliberately separate from the visual redesign: **do not change the existing site-wide design in this programme.**

## 1. Verified release state

- Repository: `lewisxatk/playground-football-games`.
- Default branch: `main`.
- Main head at audit: `cfb13330039c91b574e414560ff486e6e30e1f14`, committed 2026-11-30.
- Latest merged pull request: #6, Quick Quiz 2.0.
- Cloudflare Pages project: `playground-football-games`.
- Production branch: `main`.
- Production deployment observed: 2026-11-30, commit `cfb1333`, successful.
- Cloudflare Pages automatically created a preview for the new feature branch; production must not be updated until CI and owner acceptance pass.
- Open work includes PR #1, PR #2 and PR #4. PR #2 is a large alternate CC0 knowledge-database/game integration branch based on another unmerged branch. Reuse its useful work selectively; do not merge it wholesale without a compatibility, licensing and regression audit.
- The scheduled player-shard workflow failed on 2026-12-07 in **Build and validate compact player shards**. The generator itself succeeded and produced 65,317 player records across 66 verified shards; shard validation also passed. The workflow then ran `npm run validate:data` before generating `public/data/question-bank.json`, which the validator requires, causing `ENOENT`. The workflow order is corrected on this feature branch: run the complete build first, then data, Career File pool and Football Grid audits.
- The current README design direction is warm chalk, ink black, pitch green and signal orange, with editorial/scoreboard details and restrained motion. This programme does not adopt Watched or any Watched-inspired visual language.

## 2. New games added on the feature branch

The new routes are separate from the existing games that have overlapping mechanics:

### Off Radar
A rarity/obscurity challenge. Four footballers are shown; select the one with the fewest **recorded league appearances**. The five-round daily run rewards close comparisons with a rarity bonus. It does not claim to represent fan polling or real-world popularity. Only players with recorded league-appearance rows are eligible; missing values are not treated as zero.

### Teammate Bridge
A multi-hop career-connection puzzle. Connect a start player to a destination through one or two intermediate teammates. Each edge requires a dated overlap at the same club. This is distinct from the existing Link Up, which asks for a single bridge player. The UI explicitly distinguishes squad/career overlap from proof of playing in the same match.

### Mystery Player
A separate daily player-file game with progressive nationality, position, first/last recorded club, career-span and appearance clues. It is separate from the existing The Reveal route. Missing fields stay unavailable; the game does not invent clues.

Each new game now has its own compact, content-addressed pool: Off Radar (1,800 candidates), Mystery Player (1,800) and Teammate Bridge (2,400). The small manifest is shared and cached; each game downloads only its own data file. A common raw-shard sample remains as a temporary fallback. Daily puzzles use the UTC date and practice uses deterministic seed changes.

## 3. Locker Room 2.0

The feature branch adds a progression dashboard on the existing Locker Room route:

- XP and levels, calculated from banked daily points and completions.
- Current and best streak.
- Daily objectives: three games, five games and a points target.
- Achievement milestones: first game, hat-trick, ten, one hundred, streak milestones and perfect matchday.
- Milestone reward-card collection.
- Player-card album with packs earned from every five daily completions, three unique player cards per pack, rarity tiers based on recorded league-appearance bands, and local persistence.
- Player album and pack progress are included in local save export/import.
- Shareable daily matchday challenge link, with today's score, game count and streak; daily seeds are shared deterministically.
- Seven-day personal form, per-game personal-best scores and a rolling 30-day daily archive.
- Game-by-game mastery levels.
- Personal most-played leaderboard.
- Rolling 30-day daily archive.

Important boundary: the current account is still a browser-local save. The dashboard must not present local figures as a global leaderboard. Cross-device sync, private leagues, friend challenges and true shared leaderboards require an authenticated account and server-side score store (D1 plus appropriate API/anti-cheat rules); those are not silently simulated by this UI.

## 4. Canonical football identity model

The current OpenFootballBase player archive contains 65,465 player records in 66 shards (upstream release data-1.46.5). Some records have a Wikidata QID; the manifest warns that some unidentified players still use name-based keys and cannot always be distinguished from namesakes. The Football Grid already uses archive IDs rather than names alone, but this is not yet a complete canonical identity model for every dataset.

Target schema:

- `player_id`: permanent PLAYGROUND ID, never derived from a display name alone.
- `wikidata_qid`: nullable canonical external identity, e.g. Q-number.
- `source_ids[]`: source namespace + source key + source release.
- `display_name`, `full_name`, `aliases[]`, `name_variants[]`.
- `birth_date` with precision, nationality entities, position history.
- `identity_confidence`: verified, strong-match, provisional or ambiguous.
- `source_provenance[]`: source, source row/page, revision or release, licence, retrieval date and field coverage.
- `career_spell_id`: stable fact ID linked to `player_id` and canonical `club_id`, with start/end dates and evidence.
- `stat_fact_id`: stable fact ID linked to player, club, season, competition and metric; each metric retains coverage and source.
- `club_id`: permanent canonical club ID; QID when available, otherwise a stable source-backed ID plus country and aliases.

Identity resolution rules:

1. Exact Wikidata QID or trusted source identifier is the strongest match.
2. For records without a stable external ID, create a deterministic namespaced SHA-256 ID from normalized name plus available birth-date, nationality and dated-career evidence. Mark it provisional; do not pretend a hash proves identity.
3. Merge only on strong identity evidence. Same-name records without enough disambiguation remain separate and flagged ambiguous.
4. Maintain a separate alias index mapping every accepted alias to one or more player IDs. If an alias maps to multiple players, require disambiguation rather than choosing the first result.
5. Never use a display name as a primary key.
6. Give clubs the same canonical-ID and alias treatment.
7. Preserve source and licence metadata at field/fact level. Wikidata CC0 fields and Wikipedia-derived CC BY-SA 4.0 material must not be conflated.

## 5. Mobile-first data delivery

The refreshed raw archive contains 65,465 players across 66 verified shards. The old browser sampler selects whole shards to reach a 1,600-player pool, then deduplicates and trims in the browser; a cold iPhone visit can transfer and parse several megabytes of records it never needs. The new build-time generator instead reads all raw shards on GitHub Actions and emits separate compact pools for each new game. The browser fetches only the selected game's file and caches its content-addressed URL; the raw-shard sampler remains a fallback.

Current feature-branch implementation: `scripts/build_mobile_game_pool.py` reads the verified raw shards and emits three content-addressed game files plus a small manifest. Every player carries a canonical ID, legacy source ID, source release, aliases and identity confidence; career-spell pools also carry stable club IDs and spell fact IDs. QID-backed players use `wikidata:Q…`; non-QID records use deterministic provisional composite hashes and remain explicitly provisional/ambiguous. The validator checks each file's checksum, unique identities and game-specific eligibility. The scheduled refresh workflow builds and commits these pools alongside the raw shards. The remaining migration is to move other existing data-driven games off the legacy whole-shard sampler.

Target delivery layers:

1. **Tiny manifest** — version, schema version, source release, hashes, licence and URLs only.
2. **Player core index** — compact identity/search fields only: player ID, display name, aliases, nationality, primary position, club IDs and date range.
3. **Game-specific pools** — precomputed Off Radar candidates, Mystery Player candidates, Teammate Bridge graph edges and other game-specific facts. Do not ship every career field to every game.
4. **Deep profile on demand** — fetch a single player's career/stat detail only when a game actually needs it.
5. **Puzzle catalogues** — pre-generate deterministic daily puzzle packs at build time where possible; keep practice selection seeded and server/build validated.
6. **Content-addressed assets** — immutable URLs with hashes for data packs; short-cache the manifest so clients discover new versions.
7. **Browser caching** — IndexedDB or Cache API keyed by manifest version/hash, with stale-cache recovery and an explicit retry state.
8. **No full archive scans on the main thread** — do filtering/index generation during the build. Use a Web Worker only for genuinely expensive client-side work that cannot be precomputed.
9. **Measure cold and warm loads** — record transferred bytes, JSON parse time, first-interaction time, memory and failure rate on iPhone Safari.

Initial acceptance targets:
- Home page does not load the player archive.
- Opening one game downloads only its game pool and small manifest.
- Cold game data target: under 1 MB compressed where practical; larger game catalogues should be split by variant/page.
- Warm repeat visit should normally be served from browser cache/IndexedDB.
- No game downloads all 66 raw player shards as a prerequisite to playing.
- A failed request has a visible retry and never leaves an indefinite loading state.

### Deployment integration correction (2026-12-14)

The committed game-pools manifest on the feature branch was still format v1 and contained one shared 4,000-player file, while the new client loader requires manifest format v2 with three game-specific pool entries. The CI workflow generated and validated the new pools in its temporary runner workspace, but the Cloudflare Pages build did not run that generator and therefore would not publish those generated files.

**Correction:** the feature branch now separates a fast frontend `npm run build` (TypeScript + Vite) from `npm run build:full` (question banks, Football Grid, compact mobile pools, TypeScript and Vite). The player-shard refresh workflow runs `build:full`, validates the generated datasets and commits the raw shards plus three content-addressed per-game pools. Cloudflare Pages then publishes those committed assets using the fast frontend build; it does not need to regenerate the 65k-player archive on every preview or production deployment. The Cloudflare Pages v3 build image includes Python 3.13, so the separate data-generation job and Pages environment have the required Python runtime. The preview must still confirm the v2 manifest and all three pool files are served successfully.

## 6. Build/deploy separation

Cloudflare Pages is configured with `npm run build` as its build command. Previously that command regenerated question banks, Football Grid and mobile pools on every website deploy, even when no dataset changed. The feature branch now separates:
- `npm run build`: fast frontend-only TypeScript + Vite build for Pages.
- `npm run build:full`: regenerate question banks, competition questions, Football Grid and per-game mobile pools, then build the frontend.
- The scheduled player-shard workflow uses `build:full` followed by data, Career File, mobile-pool and Football Grid validation.

This keeps expensive data generation in the data workflow and makes normal Pages previews/deploys compile the already-generated static assets only. The Cloudflare project build command remains `npm run build`.

## 7. Recovery and release gates

- [x] Retrieve the full 2026-12-07 player-shard Actions log and identify the exact failure: validator ran before question-bank generation.
- [x] Correct the workflow ordering so the complete build generates all datasets before data/Career File/Grid validators run.
- [ ] Re-run the shard generator against the upstream release whose SHA-256 is recorded in its manifest; verify manifest, all checksums, player counts and legacy ID uniqueness.
- [ ] Confirm all three per-game mobile pools are generated, committed and served by Cloudflare preview; record each compressed transfer size and cold-load time.
- [ ] Decide whether the upstream release should remain pinned or be refreshed through an explicit reviewed update.
- [ ] Audit PR #2's CC0 data branch against main's 65,465-player archive, existing game routes and source/licence policy. Reuse stable-ID and compact-pool work selectively.
- [ ] Audit open PR #1 and #4; close, merge or supersede only after preserving any unique fixes and recording the decision.
- [ ] Run data validation, question-bank generation, Football Grid generation/audit, TypeScript and production Vite build on this feature branch.
- [ ] Confirm Cloudflare preview build/deploy succeeds and test all three new routes.
- [ ] Test iPhone Safari: cold load, warm load, keyboard behaviour, touch targets, loading retry, daily lock, practice reset and result save.
- [ ] Test same daily seed in two browsers; daily puzzles must match.
- [ ] Test that Teammate Bridge only accepts dated overlapping club spells and never invents a teammate.
- [ ] Test that Mystery Player never displays missing stats as zero.
- [ ] Test Off Radar ties, missing appearance rows and unique lowest-answer selection.
- [ ] Test Locker Room migration with existing local saves; do not overwrite or invalidate old save exports.
- [ ] Production deployment only after all checks and manual acceptance.

## 8. Large-archive hosting: next infrastructure priority

The latest raw player archive is approximately 359 MB uncompressed across 66 JSON shards. It currently lives in the Git repository and is included in Pages builds. That makes every code-only preview/deploy clone and process a large dataset, even though the new games now use separate compact pools.

Cloudflare Pages Free currently documents one concurrent build, a 20-minute build timeout, a 20,000-file site limit and a 25 MiB per-file asset limit. The current shard count and individual shard sizes are within the file-count/per-file limits, but the repository checkout and upload/build time are a risk.

Recommended next step after existing games are migrated to compact data:
- Move the raw immutable archive to Cloudflare R2 Standard.
- Keep only a small manifest and per-game compact pools in the website repository/Pages output.
- Use versioned, content-addressed R2 object keys and immutable caching.
- Keep a short-cache manifest with the current source release and hashes.
- Configure CORS for the website origin and use a public bucket/custom domain or a controlled Worker endpoint.
- Retain a tested fallback and rollback path before removing the raw shards from Pages.

R2's current Standard free allowance is 10 GB-month storage, 1 million Class A operations, 10 million Class B operations and free egress. This is a strong fit for the current archive size, but usage should be monitored and no bucket should be created until the account configuration and public-access policy are agreed.

## 9. Not included in this build

- Site-wide visual redesign.
- Watched-inspired styling or Earth/satellite/orbital visuals.
- Global leaderboards or fake crowd-vote percentages.
- Cross-device accounts and multiplayer. These require a separate authenticated backend and anti-cheat design.
- Merging PR #2 wholesale or replacing the current player archive without a source/licence/coverage comparison.
