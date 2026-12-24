# PLAYGROUND data sources, attribution and coverage

Last reviewed: 15 December 2026.

## Player, club and career archive

PLAYGROUND generates its shared player shards and canonical club archive from the latest checksum-verified [OpenFootballBase-Data](https://github.com/florentfougeres/OpenFootballBase-Data) release. The current generated build uses `data-1.47.0` (published 15 December 2026 at 08:36 UTC; archive SHA-256 `9f51fcefca4889be5676d3ce3b251b1b6db2c08d45ce146a6d3704c995c919c2`). The latest release is selected at refresh time and its tag/checksum are recorded in the generated manifests. The first verified club export from this release contains 332 clubs across the declared English and selected European/UEFA scope. The manifests record exact counts, output checksums, table coverage and field provenance; use those generated manifests rather than copying upstream README figures from older releases.

The player archive is split into compact 1,000-record static shards. Player-game pools are smaller derived selections and retain their own counts and checksums. Exact Wikidata QIDs are the canonical identity where available. Records without a QID keep an explicitly provisional name-based key; the system does not merge different people by name. Additional language/article aliases and enrichment are attached only through exact QID joins. The separate club archive stores canonical club IDs, source IDs, aliases and dated competition history for the English pyramid (levels 1–4), selected major European first divisions and UEFA Champions League participation.

- Wikipedia text-derived data: CC BY-SA 4.0. Attribution to Wikipedia contributors and links/revision provenance should be retained wherever the upstream records provide it.
- Wikidata data: CC0.
- OpenFootballBase-Data code: MIT. This does not make all underlying data MIT-licensed.
- Data coverage and career/stat totals are not guaranteed complete. Missing values remain missing; recorded career totals should not be represented as audited official statistics.

Upstream documentation: [repository and source overview](https://github.com/florentfougeres/OpenFootballBase-Data), [data model and caveats](https://github.com/florentfougeres/OpenFootballBase-Data/blob/main/docs/en/data-model.md).

## Career File selection and limits

Career File currently targets Premier League club careers. The candidate draw, difficulty totals, season-stat preflight and displayed club timeline use the same club identity mapping: `competition_club.competition = ENG-PL`, joined to `club.wikipedia_title` and the club's Wikidata QID. This is deliberately based on competition membership rather than a generic country field, which can be too broad for distinguishing English and other UK clubs.

A player must have at least two qualifying Premier League club spells and a usable name. Only qualifying club spells contribute to the candidate's appearance and club counts; the timeline and season clues are filtered to those Premier League clubs. A player is not admitted merely because one spell was at an English club while their unrelated overseas spells are displayed. The source defines an empty career `end_year` as ongoing or unknown; Career File preserves that uncertainty instead of converting it into a false one-year stay. Where an end year is unknown, the timeline shows the start and any separately recorded club-season rows without inventing an end date.

Coverage is not complete. OpenFootballBase's `career` table records club spells transcribed from English Wikipedia infoboxes. Its `stat_club` table records club/season/competition rows only for a subset of players (the published data model describes players of Champions League clubs from seven major countries since 2010). Career and season figures are published as found, not independently audited; blanks remain unknown, not zero. Premier League-only Career File is therefore a curated game pool, not a complete record of every English professional or every historical season.

For a future EFL and lower-league expansion, English Football Vault describes an eight-tier English pyramid archive from 1888–89 onwards. Its coverage is useful research context, but no data has been imported from it; API access, reuse terms and field-level provenance must be checked before integration.

Upstream technical reference: [OpenFootballBase data model](https://github.com/florentfougeres/OpenFootballBase-Data/blob/main/docs/en/data-model.md). Further English-football archive research: [English Football Vault — About](https://englishfootballvault.co.uk/about.html).

## World Cup starting line-ups

The World Cup data file in `public/data/worldcup-lineups.json` is derived from [openfootball/worldcup.json](https://github.com/openfootball/worldcup.json), whose repository publishes its data under CC0 1.0 Universal. PLAYGROUND includes 1,312 team starting-line-up records across the 1982, 1986, 1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018 and 2022 FIFA World Cups.

The source includes match context and eleven starters. It does not provide reliable on-pitch coordinates or a consistently verified position for every historical player. PLAYGROUND therefore shows a full schematic pitch; where its career archive has a unique player profile position it can group shirts by broad role, but it does not claim to reproduce the historical match formation. Year-matched clubs are shown only when an exact player-name/year career-spell match exists.

## Club and national badges

The badge path index in `public/data/club-badges-index.json` is built from [JoseArroyave/football-logos](https://github.com/JoseArroyave/football-logos), which lists 4,700+ SVG paths and provides direct raw GitHub URLs. The upstream repository describes its code repository under MIT and its README says the logos are free to use for personal and commercial projects.

That repository-level licence is not a blanket clearance of every underlying club or national-team crest. Crests can remain trademarks or have separate rights. PLAYGROUND uses remote badge assets for identification/illustration, provides a text fallback when a path cannot be resolved, and does not imply club endorsement. Verify specific asset rights before any commercial advertising or merchandise use.

## Animation and UI assets

The game visuals and motion effects are implemented in CSS/SVG and Motion for React. No third-party video or stock motion clips are bundled into the games. The `motion` dependency is the code package; its code licence does not change the rights in club crests or football data.


## Shared player and club knowledge: caps, honours, transfers and history

The shared player records now carry QID-linked aliases, season-based national-team statistics, individual award entries, national tournament winning-squad listings, league top-scorer records and transfer history. The same player identity and source release are carried into compact game pools. The Career File 2.0 live enrichment endpoint can load optional upstream tables without breaking older manifests.

- `national`: senior and youth national-team caps/goals are split using the team label (U10–U23 and Under-age variants are youth). Senior caps never include youth-team totals. These records are infobox-derived and unverified.
- `stat_national`: team/year/competition-group appearances and goals. This is a separate career-stat source, also unverified; it is not silently added to the `national` roll-up.
- `national_title`: a player listed in the winning national-team squad. The source warns the player may not have played; PLAYGROUND labels this as a squad listing, not proof of an appearance or medal.
- `award`: individual award records. The table includes Ballon d'Or editions since 1956, other award rankings/winners and teams-of-the-year. The UI does not label every row as a win; the displayed rank is described as the source order/rank because team-of-the-year rows use positional order.
- `top_scorer`: season/competition rankings from the published top-scorers table, including ties and goals. These are source records, not independently audited.
- `winner`: competition-season winners at club level. Career File only turns a club honour into a player clue where the player is also present in the same club's winning-season squad. Even then, an appearance or individual medal is not claimed.
- `transfer`: sourced transfers and loans. A move with `fee_kind=undisclosed` is identified as undisclosed; `free`, `loan` and `swap` remain distinct; a missing fee stays “not stated”. `fee_eur` is an approximate annual-conversion estimate for order-of-magnitude context, never an exact fee. Dates and fees remain blank where the source does not provide them.
- `entity_wiki`: English/French article-title aliases are joined only by the player's QID. Name-only records are not cross-joined to award, squad or transfer data.

The club archive is keyed by club QID where available, preserves aliases and season/competition membership, and stores competition winners as club-level honours only. Those club honours are not copied into a player record unless a player is independently listed in the matching winning-season squad. The archive deliberately excludes logo/photo URLs because the source's individual image rights vary. It covers English league levels 1–4, the selected major European first divisions and UEFA Champions League participation.

The dataset is derived from Wikipedia (CC BY-SA 4.0, with source-page/revision provenance where present) and Wikidata (CC0). OpenFootballBase-Data's MIT code licence does not relicense its data. Career totals, caps, season stats, awards and transfer-list entries remain source-reported, not independently audited; null is not zero.


## Career File weighted player pools (2026-11-28)

The Career File draw uses the same 100-pick cycle at every difficulty: 95 Premier League slots, 3 EFL-only slots and 2 world-legend slots. The practice draw advances through this exact 95/3/2 cycle; the daily file uses a deterministic date-based slot. A special-category draw is never silently replaced with a Premier League player. If a verified profile is unavailable, the game reports the source gap rather than presenting the wrong category.

The Premier League pool includes current and former players with at least one fully recorded Premier League club-season row and ten recorded league appearances. It no longer requires two different Premier League clubs, so a player with one PL club spell remains eligible. The displayed Premier League stats remain league-only and missing figures stay blank.

The EFL lookup list is a discovery list, not proof that every name belongs in the EFL pool. Each resolved player is classified using historical English club-season evidence: Championship, League One and League Two are pyramid levels 2–4; Premier League is level 1. Career spell dates are matched against the club's competition seasons, and squad records provide direct confirmation where available. A player is accepted into the EFL-only pool only when there is EFL evidence and no Premier League evidence. Names that fail that test are excluded, even if they appear in a hand-curated search list. Research references: [Planet Football EFL XI](https://www.planetfootball.com/lists-and-rankings/amazing-xi-efl-legends-never-played-premier-league), [The Real EFL](https://therealefl.co.uk/2025/06/03/legendary-efl-strikers-who-never-played-in-the-premier-league/), [The League Paper](https://www.theleaguepaper.com/guest-blogs/435562/the-best-efl-players-never-to-play-in-the-premier-league/).

The global list contains non-Premier-League legends including Messi, Maradona, Zidane, Ronaldinho, Iniesta, Maldini, Buffon, Pirlo, Totti, Del Piero, Cruyff, Beckenbauer, Eusébio, Platini, Baggio, Stoichkov, Figo, Zico, Casillas, Riquelme, Batistuta, Klose, Matthäus, Rivaldo, Neymar, Benzema and Lewandowski.

EFL/global career rows can come from the OpenFootballBase career infobox or Wikidata P54 club-membership statements. Wikidata-only records are now checked against the same historical OpenFootballBase competition and squad tables before they can enter the EFL pool; an unclassified Wikidata career is not assumed to be English. National-team entities are explicitly excluded from the Wikidata club query. Wikidata fallback rows show dates where qualifiers exist, but appearances/goals/assists are deliberately blank because P54 does not provide those statistics. OpenFootballBase appearances/goals are unverified senior-career club-spell totals, not necessarily league-only figures; the UI labels this difference and leaves assists unavailable. Youth national-team rows are excluded from the senior-cap hint; the remaining Wikipedia-infobox cap totals are still marked unverified. OpenFootballBase is Wikipedia CC BY-SA 4.0 (source page/revision attribution) and Wikidata CC0.

## Career File pool expansion update (2026-11-28)

The curated EFL and world-legend lookup lists have been expanded substantially (the source-name lists now contain well over 100 entries per category). These are lookup candidates, **not verified profile counts**: a name is only playable when the source resolves it to a player identity and the resulting career timeline passes the usable-career check. OpenFootballBase/Wikipedia spell records are labelled unverified; Wikidata-only records provide club membership and dates where present, not appearance, goal or assist totals.

Special-category candidates are now deduplicated against the Premier League candidate pool by stable player ID/QID before selection, preventing the same canonical player from being drawn in both the Premier League and special categories when the PL source resolves that identity. Name matching remains dependent on source labels and coverage; unresolved or ambiguous names are omitted, and an empty special pool falls back to a Premier League file.

The 95/3/2 weighting remains a draw-frequency rule, not a claim that the source has a fixed number of records. The actual number of resolved, playable EFL and world profiles and the live Premier League candidate count must be measured against the deployed data endpoint. Do not report the target pool sizes as achieved until that count check and repeat-draw QA have passed.


## Career File 2.0 enrichment (2026-11-30)

Career File 2.0 is a separate route and component; the original Career File route and component remain available as the v1 fallback. The 2.0 page reads season-level squad clues from the existing OpenFootballBase squad table: shirt number, position, nationality, club and season. A shared-squad clue means both players are listed in the same club-season squad snapshot; it does not prove they appeared together in a match.

Career File 2.0 optionally reads the award and national_title tables when those tables are published in the archive manifest. Ballon d'Or rankings are displayed as an award ranking, not as a general trophy list. National-team title records are explicitly labelled 'listed in winning squad'; the source warns that a listed player may not have played. If a player QID does not resolve in these tables, the relevant clue is unavailable rather than inferred from name alone.

The page reuses the site's club badge resolver and country flag component. Club crests remain subject to their underlying trademark/image rights; the existing fallback text badge remains available. The v2 page uses its own local recent-player key and daily score key (career-file-2), separate from v1.


## Quick Quiz 2.0 — source research and content boundaries (2026-11-30)

Quick Quiz is a conventional football-knowledge quiz and is intentionally separate from Lowball. Lowball is a crowd-prediction / least-popular-answer game; its rules, scoring and answer model are not reused by Quick Quiz.

### Current player-derived bank

The current player archive is OpenFootballBase-Data release data-1.26.0. Its manifest reports 60,711 player records across 61 shards. The generator uses Wikipedia-derived (CC BY-SA 4.0) and Wikidata-derived (CC0) fields and carries the upstream warnings: career infobox totals and national caps are unverified, season statistics are partial, and missing values are not zero. This source is useful for player identity, nationality, latest squad metadata and selected career statistics; it is not a complete historical football encyclopedia.

Quick Quiz 2.0's player-bank build targets 800 questions in each tier, with 720 English-football and 80 recognisable major-international player questions (90/10). Each tier must contain at least 500 distinct player IDs; the new builder selects at most one question per player per tier. Runtime validation checks tier counts, distinct players, category coverage, unique question IDs, five distinct options and answer inclusion. The build must fail on a shortfall rather than publish a falsely labelled bank.

### External datasets researched for the next content expansion

- [openfootball/england](https://github.com/openfootball/england): CC0 public-domain structured results and competition data for English football, including Premier League, Championship, League One and League Two. First-choice source for English league tables, results and season-based club questions. It does not provide complete player honours or all player-level statistics.
- [openfootball/leagues](https://github.com/openfootball/leagues): CC0 public-domain competition schedules/results across domestic leagues and international club competitions, including Champions League and Europa League.
- [openfootball/worldcup](https://github.com/openfootball/worldcup): CC0 public-domain World Cup match data, including historic tournaments and 2026 material. The project already has a separate World Cup line-up file for 1982–2022.
- [World Football Database historical results subset](https://doi.org/10.5281/zenodo.24420784): CC BY 4.0; catalogue describes 114,654 results across 57 competitions from 1888–89 to 2025–26, including EFL, Premier League, World Cup and Euros. Preserve row-level source and attribution if used.
- [Fjelstul English Football Database](https://github.com/jfjelstul/english-football): candidate historical English results/appearance/standings source; verify exact repository availability, schema and CC BY-SA 4.0 obligations before importing.
- [football-data.co.uk](https://www.football-data.co.uk/): match results and match statistics for multiple leagues; review reuse terms before ingestion. Publicly downloadable does not automatically mean public domain.

### Import rules

Do not silently merge datasets with different licences. Preserve source URL, release/version, row-level upstream attribution where supplied, and last-verified date. Normalise club/team aliases before joining; use stable competition/season/team IDs where available. Deduplicate by canonical entity and fact key, not question wording. Do not invent facts to fill category quotas.

The openfootball sources primarily provide match fixtures/results and competition structure. They do not by themselves prove player medals, individual honours, exact transfer fees, or a player's personal participation in a winning squad. Those categories require additional appropriately licensed sources and explicit evidence.

### Quick Quiz 2.0 gameplay

Daily: 17 questions (5 Easy, 5 Medium, 5 Hard, 2 Extreme), fixed by UTC day, with a 90/10 English-football / major-international mix in the player-derived pool. Competition-result questions are audited separately. No repeated player or match participant in a run. It includes one Odd One Out question at each difficulty. Practice: 15 mixed-format questions from the selected tier. The typewriter reveal takes approximately 3.5 seconds; the answer clock starts after reveal (Easy 10s, Medium 15s, Hard 25s, Extreme 30s). Base scores are 100 / 150 / 200 / 300, with a modest speed bonus. Lowball remains a separate game.


## Quick Quiz 2.0 — mixed-format player question bank (2026-11-30)

The v5 Quick Quiz bank is generated from the current checksum-pinned OpenFootballBase-Data player shards. It targets 800 player-derived questions in each tier (720 English-football and 80 recognisable major-international), plus 300 separately sourced CC0 competition-result questions per tier. Each tier keeps 740 conventional multiple-choice questions and 60 Odd One Out questions, with at least 980 distinct player participants across the tier's 800 player questions. The daily run includes one Odd One Out question at each difficulty; practice mixes the selected tier.

The v5 generator first counts normalized player names across the full source archive, then excludes name-only identities, explicit identity collisions and duplicate normalized names before selecting answers. It preserves all source IDs/participant IDs for repeat protection. It does not choose an arbitrary player where a surname or player name maps to more than one source record.

Odd One Out compares the source archive's recorded position or nationality. It is a database-trait puzzle, not proof of a player's preferred or historical role. Career totals, caps and season statistics are source-reported, often partial and not independently audited; missing values remain unknown, not zero.

### Imported competition-results bank

Quick Quiz includes a separately validated competition-results pool alongside the player archive: 1,200 questions total, 300 per difficulty. Each tier contains 225 English-league questions (125 Premier League, 50 Championship, 25 League One and 25 League Two) and 75 international questions, split evenly across 25 Champions League, 25 European Championship (Euros) and 25 World Cup results. The pool uses 1,200 unique match records across tiers; each match is used once. Questions ask for the winning side only when the recorded full-time score is not level, otherwise they ask for the exact full-time score. Draws are never treated as wins.

Pinned sources:
- [OpenFootball football.json](https://github.com/openfootball/football.json), CC0 1.0, commit `e6744429ee395bc86f247348c6184bb08d4eb361`: Premier League, Championship, League One and League Two results from seasons 2010/11, 2014/15, 2018/19 and 2024/25.
- [OpenFootball Champions League](https://github.com/openfootball/champions-league), CC0 1.0, commit `abfaeddc2ee3d14f99ecc163c9ddb46cb4d67cef`: seasons 2011/12, 2014/15, 2018/19 and 2024/25.
- [OpenFootball Euro](https://github.com/openfootball/euro), CC0 1.0, commit `88d150a6c8db43925ea327b87e990f653c999b11`: tournaments 2008, 2012, 2016 and 2024.
- [OpenFootball worldcup.json](https://github.com/openfootball/worldcup.json), CC0 1.0, commit `516d3825c3bd23fdc298c4014e84bde78f2d4965`: tournaments 1986, 1998, 2010 and 2022.

The compiled static pool is stored in `public/data/competition-quiz-bank.json`; the build step checks source metadata, unique match IDs, answer inclusion, five distinct options, 75/25 regional balance, competition-type counts and source notes before merging it into the runtime question bank. The build does not depend on live upstream requests, so a temporary source outage cannot break a deployment.

These sources substantiate match fixtures/results, not a comprehensive player transfer history, club honours/medal eligibility, manager career archive, or individual player award record. Those categories remain excluded until fact-level sources and their reuse terms are verified; match results must not be used to infer them.

### Footle surname dictionary — Phase 3 (15 December 2026)

Footle's answer words are now built as a versioned static asset from the exact source-pinned player-shard release, rather than from the limited random player sample loaded into a mobile game. The builder checks the raw shard SHA-256 values and source release before reading any records.

- Answer words are normalized five- or six-letter football surnames, each linked to one selected Wikidata QID record; one answer word is stored once even where multiple players share a surname.
- The answer deck targets at least 500 entries, with a 90% English-football and 10% recognisable major-international club-career mix. The build stops with an explicit failure if the source release cannot meet that target; it does not invent answers or silently substitute a tiny starter list.
- The accepted-guess dictionary is separate from the answer deck. It contains source-linked 5/6-letter surnames and aliases, so a valid guess need not be a daily target.
- The runtime loads the daily/practice deck from /data/footle-dictionary.json; source release and archive checksum must match the published player-shard manifest.
- Player career clues are descriptive source records; they are not claims of independently audited official statistics. Multiple players may share a surname, so the clue trail supplies the disambiguation.

### Football Grid reverse orientation — Phase 3

Nations × Premier League Clubs is compiled by transposing the verified Premier League × Nations board intersections. Each reverse board keeps the same candidate players and the same sixteen distinct assigned answer identities; only the row/column axis direction changes. Both axis types are represented explicitly in the catalogue and UI. The audit requires eight combinations (four orientations across Easy and Hard), sixteen non-empty cells, at least two candidates per cell, unique assigned identities and unique clue signatures.