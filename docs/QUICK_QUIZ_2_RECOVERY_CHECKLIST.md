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
- [x] Add runtime checks for 800 questions, 500+ distinct players, category diversity, unique IDs and unique options.
- [x] Document current source caveats and external dataset research.
- [x] Run full 61-shard question-bank generation: all four tiers built with 800 questions and 800 distinct player IDs each.
- [x] TypeScript typecheck passed on first CI run.
- [ ] Update the full data validator for schema v3 (first CI run exposed its stale version-2 assertion); rerun.
- [ ] Run production build.
- [ ] Fix any CI/build failures and inspect final branch diff.
- [ ] Create pull request only after all tests pass; do not merge/deploy before QA.
- [ ] Future expansion: import CC0 English/EFL and competition results from openfootball with pinned release/commit and dedupe by canonical fact keys.
- [ ] Future expansion: add separately licensed World Cup/Euros/club competition results with attribution.
- [ ] Future expansion: add player honours/transfers/managers only from sources that substantiate those facts.
- [ ] Future gameplay: add Odd Man Out only when the shared connection and exception are backed by structured source data.
