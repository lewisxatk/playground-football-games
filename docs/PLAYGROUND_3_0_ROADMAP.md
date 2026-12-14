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

- [ ] Confirm the PLAYGROUND 2.0 branch build and preview.
- [ ] Test Off Radar, Teammate Bridge, Mystery Player and Locker Room persistence.
- [ ] Verify the corrected data-refresh order: generate question banks and all dependent outputs before running validators.
- [ ] Confirm generated game-pool manifest v2 and all referenced assets are actually published by Pages.
- [ ] Finish Footle 2.0 typecheck/build and verify five- and six-letter gameplay.
- [ ] Keep Footle PR based on the PLAYGROUND 2.0 branch so it does not duplicate the entire expansion diff.
- [ ] Resolve old overlapping PRs (#1, #2, #4) by selectively porting useful changes after compatibility and provenance review.
- [ ] Do not deploy to production before owner acceptance.

## Phase 2 — shared football knowledge database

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

- PLAYGROUND 2.0 PR #7 is the foundation branch for the new games, Locker Room and compact-pool workflow changes.
- Footle 2.0 PR #11 is now retargeted onto the PLAYGROUND 2.0 branch so it contains only the Footle change rather than repeating the full expansion diff.
- The previous Footle CI failure was a TypeScript inference/type-guard issue; a correction has been committed and the replacement CI run must finish before the change is considered build-verified.
- The main-branch scheduled player-shard workflow still has the old validation order. The corrected workflow is on the PLAYGROUND 2.0 branch; it must be accepted through preview and release review before main is updated.
- PR #2 is a large alternative CC0 data/game integration based on an older gameplay branch. Reuse only audited, compatible pieces; do not merge wholesale.
