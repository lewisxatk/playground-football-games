# Quick Quiz 2.0 — build and recovery checklist

Branch: quick-quiz-2.0  
Backup: main (unchanged)  
Pull request: #6 — https://github.com/lewisxatk/playground-football-games/pull/6  
Scope: Quick Quiz only. Lowball remains a separate crowd-prediction game and is not modified.

## Completed

- [x] Audit the existing Quick Quiz, question-bank runtime, generator and CI.
- [x] Keep Lowball separate from the knowledge quiz.
- [x] Preserve main as the untouched backup branch.
- [x] Daily challenge: 17 questions (5 Easy, 5 Medium, 5 Hard, 2 Extreme).
- [x] Daily challenge includes exactly one Odd One Out question at each difficulty; the other 13 are standard multiple-choice.
- [x] Practice: 15 mixed-format questions at the selected tier.
- [x] Typewriter reveal: approximately 3.5 seconds before the answer timer starts.
- [x] Answer windows: Easy 10s, Medium 15s, Hard 25s, Extreme 30s.
- [x] Scoring: 100 / 150 / 200 / 300 base points plus a modest speed bonus.
- [x] Player bank schema v4: 800 player-derived questions per tier (740 standard + 60 Odd One Out).
- [x] Player bank regional balance: 600 English-classified / 200 international-classified per tier.
- [x] Player-level deduplication: 980 distinct player participants per tier; Odd One Out stores all four participant IDs.
- [x] Odd One Out uses source-record position or nationality, four player options and a verifiable explanation.
- [x] Competition bank: 300 questions per tier, 225 English / 75 international, 1,200 unique match records across all four tiers.
- [x] English coverage per tier: 125 Premier League, 50 Championship, 25 League One, 25 League Two.
- [x] International coverage per tier: 25 Champions League, 25 European Championship (Euros), 25 World Cup.
- [x] Pin source commits and licences; keep the compiled competition bank local and reproducible rather than downloading at build time.
- [x] Daily and practice selection deduplicates player and match participants within each round.
- [x] Runtime and data validation check bank versions, counts, options, categories, source notes, regional splits and unique participant/match IDs.
- [x] Full CI run 46526980928 passed: typecheck, player bank build, competition bank build, data validation, Career File pool validation, Football Grid build, production Vite build and Football Grid audit.

## Pending release checks

- [ ] Wait for the latest Cloudflare Pages preview deployment to finish building.
- [ ] Confirm the preview loads and the generated question-bank asset is served.
- [ ] Test daily and practice flows on iPhone and desktop: reveal timing, timers, answer selection, scoring, explanations and round completion.
- [ ] Confirm daily completion/streak saving still works with the mixed question formats.
- [ ] Mark PR #6 ready, merge to main, and verify the production deployment before calling the feature live.

## Explicit source limitations

- [x] Imported pinned CC0 result data for Premier League, Championship, League One, League Two, Champions League, Euros and World Cup.
- [ ] Do not add player honours, individual medal eligibility, transfers or manager-career questions until reliable fact-level sources and reuse terms are verified. Do not infer these facts from match results or incomplete player records.

## Current checkpoint — 2026-11-30

- Player-derived bank: 800 questions per tier.
- Competition-results bank: 300 questions per tier.
- Combined selectable pool: 1,100 questions per tier (4,400 total).
- Standard questions have five answer options; Odd One Out has four player options.
- Latest full CI: success (run 46526980928).
- Latest Cloudflare preview for branch commit 4906efae674fc32742c6432ea1d8051a732255b5: https://8a48c3b6.playground-football-games.pages.dev — build stage was active at the last check.
- Production remains unchanged until the preview checks pass and PR #6 is merged.
