# PLAYGROUND 3.0 — delivery roadmap

Updated: 2026-12-14

## Product direction

Build PLAYGROUND as a premium, mobile-first football games platform. The programme is balanced across gameplay quality, football-data depth, visual identity and repeat engagement. Do not add games merely to increase the game count; improve the existing catalogue and its shared foundations first.

## Release safeguards

- Keep `main` and the current Cloudflare production deployment stable until the owner accepts the complete preview.
- Develop on feature branches and use Cloudflare Pages previews.
- Preserve the existing production version and known-good backups.
- Do not merge overlapping pull requests wholesale. Rebase/retarget dependent work so each PR contains only its intended change.
- Treat CI as structural validation, not proof of correct gameplay or device usability.
- Do not claim a player count, statistic, honour, transfer, appearance or career spell unless supported by the dataset and its coverage metadata.
- Keep unavailable facts distinct from zero.

## Phase 1 — integration and recovery

**Status: engineering integration complete; final owner device/gameplay acceptance remains.**

- [x] Establish the PLAYGROUND 2.0 feature branch as the combined integration base and retain main as production.
- [x] Correct the player-shard refresh order so question banks, competition questions, mobile pools and Football Grid outputs are generated before their validators run.
- [x] Add validate:published-assets to build:full and CI. It verifies dist/index.html, both data manifests, every referenced raw shard's presence/size/SHA-256, and each compact game-pool file's presence/size/SHA-256/schema/count.
- [x] Expand CI pull-request coverage to include feature-branch targets, so dependent PRs keep their build checks.
- [x] Validate the version-2 mobile game-pool contract: Off Radar/Undercard (1,800), Mystery Player (1,800) and Teammate Bridge (2,400), tied to the same source release and asset hash.
- [x] Fix the Footle 2.0 TypeScript candidate type guard. Its standalone CI and Pages preview both passed; PR #11 was then merged into the PLAYGROUND 2.0 feature branch only.
- [x] Keep the Footle dependency clean: PR #11 contained only the Footle source/style changes against the foundation branch, not a duplicate copy of the full expansion.
- [x] Harden Mystery Player so incomplete appearance totals display as unavailable instead of being formatted as a number.
- [x] Triage overlapping PRs #1, #2 and #4. Keep them as donor work rather than merging stale snapshots: #1's gameplay candidates are for Phase 3 review; #4's Quiz FC career records need CC BY-SA attribution/coverage review in Phase 2; #2 contains mixed CC0 and CC BY-SA material and must not be treated as a CC0-only drop-in.
- [x] Keep production untouched while the combined preview is prepared.
- [~] Final combined-branch CI and the latest Pages preview are running against the integrated feature-branch head; the completed result will be recorded in the handover.
- [~] Manual interaction acceptance still needs a real browser/device session: Off Radar, Teammate Bridge, Mystery Player, Footle's five/six-letter keyboard, and Locker Room collection persistence/export. CI and a Pages deployment cannot prove those interactions work on an iPhone.

Phase 1 is considered code-integrated, not production-released. Do not mark the manual acceptance item complete until the owner has tested the preview.


## Phase 2 — shared football knowledge database

**Content priority for every question and answer bank:** Premier League football, past and present, is the main focus. Build around recognisable Premier League clubs and players from different eras, including popular teams, star players, cult heroes and well-known former players. Add a smaller supporting layer of EFL clubs, players and history. Other major competitions and globally popular clubs/players can appear where they are genuinely recognisable to the intended audience; obscure global records must not crowd out core English-football knowledge.

- [ ] Establish stable player and club IDs; retain aliases and source IDs.
- [ ] Track identity confidence and ambiguous same-name records.
- [ ] Add source, release/revision, licence and field-coverage provenance.
- [ ] Normalise dated club career spells, including loans and overlapping dates.
- [ ] Add season/competition-level appearances and goals only where sourced.
- [ ] Add international caps/goals and honours where source coverage is explicit.
- [ ] Integrate transfer records with fee type and unknown/undisclosed states.
- [ ] Keep CC0, CC BY-SA and other source/licence scopes separate.
- [ ] Generate validation reports for duplicate identities, impossible dates, inconsistent clubs and suspicious statistics.
- [ ] Apply the English-football editorial weighting consistently across question banks: Premier League past and present first; popular clubs and players past and present next; a smaller EFL contribution; other football only where it adds useful breadth.
- [ ] Audit every question set for recognisability, answer verification, duplicate questions, era balance and fair wording. Do not pad counts with obscure or weakly sourced questions.

- [ ] Establish stable player and club IDs; retain aliases and source IDs.
- [ ] Track identity confidence and ambiguous same-name records.
- [ ] Add source, release/revision, licence and field-coverage provenance.
- [ ] Normalise dated club career spells, including loans and overlapping dates.
- [ ] Add season/competition-level appearances and goals only where sourced.
- [ ] Add international caps/goals and honours where source coverage is explicit.
- [ ] Integrate transfer records with fee type and unknown/undisclosed states.
- [ ] Keep CC0, CC BY-SA and other source/licence scopes separate.
- [ ] Generate validation reports for duplicate identities, impossible dates, inconsistent clubs and suspicious statistics.

## Phase 3 — game and content upgrades

- [ ] Footle: at least 500 verified, unique, football-relevant five- or six-letter answer surnames; separate accepted-guess dictionary; English-league emphasis; daily/practice modes; free clue and paid progressive hints.
- [ ] Career File: improve readable career timelines, season facts, honours and transparent hint costs; keep Career File 1 as a safe baseline and 2.0 separate.
- [ ] Football Grid: expand the generated board catalogue, Nations × Clubs and Clubs × Clubs, enforce unique valid answers and sparse/duplicate audits.
- [ ] Strands and Connections: improve generated-puzzle validation, player-name aliases, difficulty and touch interaction.
- [ ] Quick Quiz and The Climb: expand source-backed question pools, accepted answer variants, timing and difficulty QA.
- [ ] The Reveal, Mystery Player and Scout Signal: improve clue quality, profile coverage and comparison facts.
- [ ] Lowball, Link Up, Teammate Bridge, Missing XI, Tournament Nation, Draft XI and other existing games: expand only where source coverage and game mechanics support meaningful variety.
- [ ] Add repeat protection, end-of-game explanations, scoring consistency and practice replay across games.

## Phase 4 — visual and interaction system

- [ ] Preserve the warm chalk, ink black, pitch green and signal orange design language.
- [ ] Improve the home page, game discovery, daily challenge hierarchy and mobile navigation.
- [ ] Give each game a distinct visual identity rather than reusing one generic template.
- [ ] Add purposeful motion: board feedback, transitions, reveals, celebrations and card animations.
- [ ] Improve loading, empty, offline, retry and error states.
- [ ] Keep keyboard targets, text and controls comfortable on iPhone.

## Phase 5 — Locker Room and retention

- [ ] Validate XP, levels, streaks, objectives and achievements.
- [ ] Test card pack and album uniqueness/persistence and export/import migration.
- [ ] Add mastery and personal records where backed by saved results.
- [ ] Keep local-only saves clearly labelled; server-backed accounts, global leaderboards and private leagues require real authentication, storage and abuse controls.

## Phase 6 — acceptance and release

- [ ] Run full CI, generated-data validators and Football Grid audits.
- [ ] Test daily seed consistency, practice randomness, scoring and hint deductions.
- [ ] Test iPhone Safari and desktop for every game and Locker Room.
- [ ] Measure cold/warm data transfer, parse time and first-interaction latency.
- [ ] Check badges/flags, fallbacks, accessibility and reduced-motion behaviour.
- [ ] Owner accepts preview before production merge/deployment.

## Current integration notes

- Foundation branch: feat/playground-2-expansion-and-locker-room; PR #7 remains the preview-only integration PR targeting main.
- Footle PR #11 was squash-merged into that feature branch at ba2f75bab19b52758086a8d1bf0dcb95a02359a5; this did not merge or deploy to production.
- Latest feature-branch code commit at this audit: 8644ab7d6566e7c3e6c1f789186a967cc9e20405. Its combined CI and Pages preview were still running when this note was prepared.
- Separate Footle validation passed in GitHub Actions run 49415719982, and its isolated preview deployed successfully at https://e11b4aa7.playground-football-games.pages.dev.
- The published-asset audit is in scripts/validate-published-assets.mjs; both build:full and CI run it after Vite has emitted dist/.
- The scheduled workflow on main remains unchanged until the owner accepts the feature preview. Its old validation ordering is fixed on the feature branch and will become active only after an approved production merge.
- PR #1: gameplay changes overlap the current foundation; retain only discrete improvements for later review rather than merging the old branch.
- PR #4: Career File source expansion is a Phase 2/3 donor. Review Quiz FC's CC BY-SA terms, attribution, source provenance and field coverage before adoption.
- PR #2: a large alternative dataset/game integration. It includes Wikipedia-derived CC BY-SA records as well as Wikidata-derived CC0 fields; its title must not be interpreted as proving every file is CC0.
