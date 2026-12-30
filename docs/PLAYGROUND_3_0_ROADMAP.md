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

**Editorial rule:** Premier League football, past and present, remains the main focus. Use familiar clubs and players across eras first, a smaller EFL layer next, and recognisable major European/international football where it adds useful breadth. Data coverage does not by itself make a player or question suitable for a UK audience.

### Implementation on the feature branch

- [x] Use Wikidata QIDs as canonical player and club identities wherever available; retain source/legacy IDs.
- [x] Preserve name-only players as explicitly unresolved/ambiguous records. Do not join their aliases, awards, squads, top-scorer entries or transfers by name.
- [x] Add deterministic club IDs to career spells and reuse them in compact game pools.
- [x] Generate a separate canonical club archive with aliases, country metadata and season/competition participation for English pyramid levels 1–4, selected major European first divisions and UEFA Champions League participation.
- [x] Import player-level national season stats, award records, national winning-squad listings, top-scorer records and sourced transfer records from their distinct upstream tables.
- [x] Keep senior and youth international caps/goals separate; retain team lists and national season-stat records separately.
- [x] Preserve null statistics, birth-date precision, source titles/revisions, upstream release/checksum, table coverage and field provenance.
- [x] Distinguish individual award rank, winning-squad listing, club winning-season squad listing and top-scorer ranking. Do not claim appearance or medal evidence the source does not provide.
- [x] Preserve transfer types and fee states (known amount, free, undisclosed, loan, swap and not stated); label EUR conversions approximate.
- [x] Reuse the shared player identity in the game-specific pools and keep those payloads compact.
- [x] Add player/club knowledge validators and wire generation/validation into the shard refresh workflow and CI.
- [x] Update data-source and licence documentation for the 15 December 2026 upstream release.

### Verification gates still open

- [ ] Run the full upstream extraction against the pinned/current release and publish the v2 player shards and club archive.
- [ ] Pass player identity, senior/youth, provenance, null-stat, transfer, club-history and published-asset validators on the generated files.
- [ ] Pass the complete CI suite and receive a successful Cloudflare Pages preview for the resulting commit.
- [ ] Owner tests the preview on iPhone Safari and desktop, including Career File 2.0 and all games consuming the refreshed pools.

**Data-quality limits:** OpenFootballBase career totals, caps, season statistics, awards and transfer-list entries are source-reported and not independently audited. Wikidata-derived fields are CC0; Wikipedia-derived fields are CC BY-SA 4.0. The upstream code's MIT licence does not relicense its data. Missing values stay unknown, not zero. The new club archive deliberately omits logo/photo URLs because image rights vary by file.
 
## Phase 3 — game and content upgrades

**Content rule:** Keep the Premier League and English football as the primary answer mix, while retaining a meaningful selection of recognisable EFL, major European and international names. No quota is met by inventing a record, treating an unknown statistic as zero, or merging namesakes.

### Implementation scope

- [x] Footle uses a generated, release-pinned 5/6-letter football surname answer deck, with a separate accepted-guess dictionary, stable daily draw, unlimited seeded practice, an initial clue and progressive point-cost hints. The build fails rather than silently falling back to a small sampled list.
- [x] Football Grid catalogue adds Nations × Premier League Clubs as a reverse orientation of verified Premier League × Nations boards. Candidate intersections and the 16 distinct assigned players are transposed from the original validated boards, not made up. The board audit now requires all eight difficulty/orientation combinations.
- [x] Connections expands from four simple dimensions to a wider source-backed pool of nationality, position, latest recorded league, career-start decade, first/latest recorded club and career club-count groups. The solver still has to create four disjoint groups of four distinct players.
- [x] Player-name guessing and archive sampling reject explicitly ambiguous identities and duplicate normalized names where the complete dataset is available. QID-linked aliases remain available as accepted variants; ambiguous surnames are not silently mapped to one player.
- [x] Quick Quiz player bank advances to schema v5. It excludes name-only/ambiguous or non-unique normalized player names before participant counts are calculated, while enforcing the 90/10 English-football / recognisable major-international player mix, competition-result pool, Odd One Out and daily/practice rules.
- [x] Quick Quiz category labels distinguish Premier League, Championship, League One, League Two, Champions League, Euros and World Cup question sources.
- [x] The Climb removes duplicate difficulty messaging and retains the four tier progression, question explanations and source notes.
- [x] The Reveal now scores its starting free clue consistently, shows a career span only when both boundary years exist, and can surface source-labelled individual award, top-scorer and national winning-squad evidence. Squad listing is explicitly not presented as proof of appearance or medal.
- [x] Scout Signal comparisons use recorded senior-cap bands rather than an approximate age band. Missing caps stay “not recorded”; they are never treated as zero.
- [x] Football 501 no longer substitutes Premier League goal totals into an international-caps game when the caps pool is insufficient. It reports insufficient source coverage instead.
- [x] Strands retains its 6×8 connected-letter board (the current eight-theme-words-plus-spangram format), seeded practice, difficulty ordering and pointer-based drag selection. A 4×4 board would require a different Strands ruleset rather than a cosmetic resize.
- [x] The shared archive sample filters explicitly ambiguous players and normalised-name collisions. Its IndexedDB cache key is versioned so older unsanitised samples are not reused. The 90/10 release target is audited independently for the generated Footle and Quick Quiz player-answer banks; match-result questions are reported separately.
- [x] Footle generation, validation and published-asset checks are wired into local build, CI and the upstream data-refresh workflow.
- [x] Career File 1 remains the existing style and route. Career File 2.0 remains a separate route and is not promoted over it; the two versions can be compared after owner testing.
- [x] Existing Lowball, Link Up, Teammate Bridge, Missing XI, Tournament Nation, Draft XI, Undercard and Mystery Player remain separate game modes. Their answer inputs benefit from the shared safe player-sample/alias policy where they consume the shared archive.

### Verification gates

- [ ] Run the generated Footle deck against the latest verified player-shard release and confirm at least 500 unique answers, the 90/10 English-football / major-international balance and accepted-word coverage.
- [ ] Generate all eight Football Grid variants; pass the full uniqueness, identity, non-empty-intersection, candidate and clue-signature audit.
- [ ] Regenerate Question Bank v5 and pass all source, participant, competition, answer-option and 90/10 player-pool validators.
- [ ] Pass TypeScript, Vite, mobile-pool, Career File special-pool, data, published-asset and Cloudflare Pages preview checks on the final Phase 3 commit.
- [ ] Owner tests every game on iPhone Safari and desktop. Career File 1 and 2.0 are compared side by side; no choice is made for the owner.
- [ ] Keep main and production deployment unchanged until owner acceptance.

**Data-quality limits:** The upstream career statistics, caps, awards, top-scorer tables and transfer records are source-reported and not independently audited. The source release, SHA-256 and licence notes are preserved. A winning-squad listing is not proof of playing time or an individual medal, and approximate transfer-fee conversions are not exact fees.
 
### Phase 3 implementation notes — feature branch

The game/content upgrades are being kept separate from the visual overhaul. Career File 1 remains the original baseline and Career File 2.0 remains a separate route; the original Career File styling has not been replaced.

The source-backed content systems retained and integrated in this phase are:
- Footle: up to 800 QID-backed unique answer surnames (90% English-football, 10% recognisable major-international club careers) plus a separate accepted-guess dictionary. Missing identity matches are not silently merged.
- Quick Quiz: four tiers of player questions, an English/international split, Odd One Out format, and separate competition questions for Premier League, EFL, Champions League, Euros and World Cup. Daily structure remains 5 Easy, 5 Medium, 5 Hard and 2 Extreme.
- Football Grid: generated Nations × Clubs and Clubs × Clubs combinations, unique player answers, sparse-board checks and difficulty tiers. The latest source refresh generated 2,080 boards (260 per combination).
- Strands: ten-board daily run, archive-derived name themes and a 6 × 8 letter board with touch-capable selection.
- Career File, The Reveal, Scout Signal, Ladder, The Climb, Connections, Off Radar, Mystery Player, Teammate Bridge, Tournament Nation and the other existing routes remain in the shared arcade.

Phase 3 code changes:
- Footle practice avoids recently completed answers while daily answers remain date-deterministic. The answer stays fixed on the completed result screen.
- Connections practice cycles through alternate seeded boards to avoid recent repeats and now gives a three-of-four "ONE AWAY" clue on a near miss.
- Off Radar, Mystery Player and Teammate Bridge practice draws avoid recent rounds, targets and routes using bounded device-local history. Daily challenges remain deterministic.
- The Reveal now includes the winning guess in its score calculation.
- The normal Pages build now generates the question bank, competition bank, Football Grid catalogue and Footle dictionary before building the site, then runs the published-asset checks. CI uses this same Pages build path.

Data accuracy rule: appearances, goals, caps, awards, transfers and career spells are source-reported records with uneven coverage, not independently audited official statistics. Unknown values remain unknown; a missing statistic must not be presented as zero. Teammate Bridge establishes a shared recorded club-year, not proof of a specific matchday.

Phase 3 implementation and automated release gates are complete on the feature branch: CI passed (run 49669791252), the data-1.47.3 archive and all generated game datasets passed the full refresh workflow (run 49669791380), and the matching Cloudflare preview deployed successfully at https://dfc1778d.playground-football-games.pages.dev. The 90/10 mix is enforced in Footle, every Quick Quiz player tier and all three shared mobile player pools. The only remaining acceptance gate is owner testing on iPhone Safari and desktop; production main remains unchanged.

## Phase 4 — visual and interaction system

**Status: first implementation batch committed; automated preview validation pending and owner visual acceptance outstanding.**

- [x] Preserve and formalise the warm chalk, ink black, pitch green and signal orange design language in a dedicated premium visual layer.
- [x] Upgrade the home hero into a stronger matchday-front-cover composition with editorial scale, pitch graphic framing and a clearer primary action.
- [x] Improve the daily record strip, game directory hierarchy, game-card depth and hover/tap feedback.
- [x] Apply a consistent premium navigation, focus-visible and interaction treatment across arcade routes.
- [x] Add responsive iPhone layouts for the home hero, daily strip, game directory and footer.
- [x] Add a shared reduced-motion override and keep animation effects short and interaction-led.
- [ ] Review every individual game route for distinct art direction and any game-specific visual regressions.
- [ ] Complete loading, empty, offline, retry and error-state coverage across all games.
- [ ] Run the complete CI/build and verify the Cloudflare Pages preview for the final Phase 4 batch.
- [ ] Owner checks the preview on iPhone Safari and desktop before any production decision.

### Phase 4 implementation notes — first batch

Added `src/phase4-premium.css` as a dedicated visual layer imported after the existing arcade stylesheet. It intentionally reuses the existing palette and typography rather than introducing an unrelated theme or external font dependency. The first pass concentrates on the homepage, navigation, daily status strip, game discovery cards, responsive layout, focus states and reduced-motion behaviour. Existing gameplay components and data contracts are left intact.


- [x] Add individual accent signatures and subtle panel treatments for the arcade routes (Footle, Football Grid, Mystery Player, Quick Quiz, Strands, Connections, The Reveal, Scout Signal, Off Radar and supporting modes) while retaining shared layout rules.
- [ ] Review custom Career File 1 and Career File 2.0 surfaces separately because they use dedicated page components and stylesheets rather than the shared arcade frame.

**Acceptance note:** a successful build/deployment is not a substitute for manual visual and gameplay testing. Phase 4 remains in progress until route-by-route checks and owner acceptance are complete.



- [ ] Preserve the warm chalk, ink black, pitch green and signal orange design language.
- [ ] Improve the home page, game discovery, daily challenge hierarchy and mobile navigation.
- [ ] Give each game a distinct visual identity rather than reusing one generic template.
- [ ] Add purposeful motion: board feedback, transitions, reveals, celebrations and card animations.
- [ ] Improve loading, empty, offline, retry and error states.
- [ ] Keep keyboard targets, text and controls comfortable on iPhone.

### Phase 4 research direction — proposed art direction

**PLAYGROUND: Football zine × stadium tunnel × arcade cabinet.** Keep the existing warm chalk, ink black, pitch green and signal orange identity, but make the experience more theatrical and tactile rather than turning every screen into a generic gradient dashboard.

- Build the home screen like a matchday front cover: one dominant featured game, oversized editorial type, live-looking score strips, small fixture/ticket details and a visible daily challenge.
- Give each game its own art direction (for example: Footle as a tactile letter-board, Grid as an editorial tactics sheet, Career File as a player dossier, Cult Hero as collectible card packs) while sharing navigation, typography rules and motion tokens.
- Use stadium atmosphere as framing, not a constant background: floodlight sweeps, tunnel silhouettes, pitch markings, paper grain, crowd texture and scoreboard geometry. Reserve true 3D for hero moments, card/pack reveals and trophy/achievement scenes; lazy-load it and retain a fast 2D fallback.
- Make gameplay motion short and informative: tile flips, letter feedback, badge snaps, progress fills, reveal wipes, goal flashes and compact celebrations. Avoid endless parallax, constant floating objects or animation that delays the next action.
- Prefer transform/opacity for animation performance; respect reduced-motion settings and offer an explicit motion control. Keep drag interactions optional where a tap alternative works. Aim beyond WCAG's 24 × 24 CSS-pixel minimum with generous mobile controls and spacing.
- Design the iPhone layout first: large readable answer areas, thumb-reachable actions, stable board geometry, safe-area padding and no horizontal overflow. Desktop can add richer side panels and hover details without hiding core information.

Research references: Apple Human Interface Guidelines on purposeful, brief, optional motion; web.dev guidance on reduced motion and compositor-friendly animation; WCAG 2.2 target-size and dragging alternatives; football digital concepts from PSG, Bayer 04 and Newcastle United; 2026 games/entertainment design trends showing strong use of colour, 3D, animation and micro-interactions. These are references for principles, not templates to copy.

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
- Phase 2 changes are being prepared as one atomic feature-branch commit. Generated v2 archive publication, CI and Pages verification must pass before this roadmap is marked accepted.
- Separate Footle validation passed in GitHub Actions run 49415719982, and its isolated preview deployed successfully at https://e11b4aa7.playground-football-games.pages.dev.
- The published-asset audit is in scripts/validate-published-assets.mjs; both build:full and CI run it after Vite has emitted dist/.
- The scheduled workflow on main remains unchanged until the owner accepts the feature preview. Its old validation ordering is fixed on the feature branch and will become active only after an approved production merge.
- PR #1: gameplay changes overlap the current foundation; retain only discrete improvements for later review rather than merging the old branch.
- PR #4: Career File source expansion is a Phase 2/3 donor. Review Quiz FC's CC BY-SA terms, attribution, source provenance and field coverage before adoption.
- PR #2: a large alternative dataset/game integration. It includes Wikipedia-derived CC BY-SA records as well as Wikidata-derived CC0 fields; its title must not be interpreted as proving every file is CC0.
