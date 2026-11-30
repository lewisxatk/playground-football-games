# Quick Quiz 2.0 — build and recovery checklist

Branch: quick-quiz-2.0
Backup: main (unchanged)
Scope: Quick Quiz only. Lowball is a separate crowd-prediction game and must not be modified.

- [x] Inspect current Quick Quiz implementation, question-bank runtime and builder.
- [x] Preserve Lowball as a separate game and mechanic.
- [x] Create isolated feature branch from main.
- [x] Define daily round: 17 questions (5 Easy, 5 Medium, 5 Hard, 2 Extreme).
- [x] Define practice: 15 questions at selected tier.
- [x] Define question reveal: approximately 3.5 seconds.
- [x] Define answer windows: Easy 10s, Medium 15s, Hard 25s, Extreme 30s.
- [x] Define base scoring: 100 / 150 / 200 / 300 with a modest speed bonus.
- [x] Keep the 75/25 English/international target.
- [x] Upgrade bank schema to version 3 and require category counts.
- [x] Change bank generation to at most one question per player ID per tier.
- [x] Add runtime checks for 800 questions, 980 distinct player participants, category diversity, unique IDs and unique options.
- [x] Add 60 Odd One Out questions per tier, using four distinct player records and position/nationality comparisons.
- [x] Make daily challenge include one Odd One Out question at each difficulty; practice can draw both formats.
- [x] Update schema/runtime/data validation for mixed four-option and five-option question formats.
- [x] Document current source caveats and external dataset research.
- [x] Run full 61-shard question-bank generation: all four tiers built with 800 questions and 800 distinct player IDs each.
- [x] TypeScript typecheck passed on first CI run.
- [ ] Run uninterrupted CI for schema v4 and inspect the question-bank generation results.
- [ ] Confirm the generated bank contains 80 valid Odd One Out questions per tier and no participant reuse within each tier; confirm competition bank contains 1,200 unique matches.
- [ ] Run production build and inspect final branch diff.
- [ ] Complete mobile gameplay QA for daily and practice rounds.
- [ ] Future expansion: import CC0 English/EFL and competition results from openfootball with pinned release/commit and dedupe by canonical fact keys.
- [ ] Future expansion: add separately licensed World Cup/Euros/club competition results with attribution.
- [ ] Future expansion: add player honours/transfers/managers only from sources that substantiate those facts.
- [x] Future gameplay: add Odd One Out using structured player position/nationality fields and participant-level deduplication.
- [x] Import 1,200 pinned CC0 Premier League, Champions League, Euros and World Cup match-result questions (300 per tier, 225/75 split, 1,200 unique matches).
- [ ] Add honours, transfers and manager questions only after acquiring sources that substantiate those facts and preserve provenance.


## Current execution checkpoint — 2026-11-30

- Current implementation schema: question bank v4.
- Current gameplay: 17-question daily (5/5/5/2) with one Odd One Out question in each tier; remaining daily questions are standard four-option multiple choice.
- Practice: 15 questions from the selected tier, drawn from both standard and Odd One Out formats.
- Reveal: approximately 3.5 seconds; answer windows Easy 10s, Medium 15s, Hard 25s, Extreme 30s.
- Each tier target: 800 question records (720 standard + 80 Odd One Out), 600 English-classified + 200 international-classified question records, and 1,040 distinct player participants. The four options in Odd One Out correspond to four distinct source player records.
- Important classification caveat: "English" is based on source club country/league metadata, not nationality.
- CI runs 46524086980 and 46524189481 were cancelled by newer branch commits before the full pipeline completed. They are not passes. A fresh uninterrupted run is required after this checkpoint.
- Do not merge or deploy until the full pipeline passes, inspect the generated JSON artifact and review mobile gameplay.


Competition match results are now included in both daily and practice question selection. They are separately sourced, pinned to upstream CC0 commits, and runtime/data validation checks enforce 300 distinct matches per difficulty tier. The source bank is 1,200 match questions; the player archive remains 800 records per tier, including 80 Odd One Out.
