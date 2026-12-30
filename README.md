# PLAYGROUND — football games

A distinctive home for quick-fire football games, challenges and daily competitions.

## Principles
- Preserve the existing game rules and behaviour when integrating the games.
- Give the platform a recognisable editorial identity rather than a generic AI-template look.
- Mobile-first, fast, accessible and keyboard-friendly.
- Keep game logic independent from presentation and shared UI.

## Design direction
- Display: Cabinet Grotesk (self-hosted font files go in `public/fonts/` once licensed files are supplied).
- Utility: General Sans / system sans stack.
- Numeric/sport details: Barlow Condensed.
- Palette: warm chalk, ink black, vivid pitch green and signal orange.
- Graphic language: ticket edges, scoreboard typography, bold rules, illustrated football details and restrained motion.

## Development

```sh
npm install
npm run dev
npm run build        # fast frontend-only production build
npm run build:full   # regenerate question banks, Football Grid and mobile pools, then build frontend
```

## Deployment
Cloudflare Pages builds this repository with `npm run build` and publishes `dist/`. The frontend build intentionally does not regenerate football datasets. The separate player-shard workflow runs `npm run build:full`, validates the generated data and commits refreshed static pools. Keep production on `main`; test feature branches through Pages preview deployments.


## Development status

The persistent, item-by-item implementation tracker and session handover is in [PROJECT_CHECKLIST.md](./PROJECT_CHECKLIST.md). The full-site audit and per-game upgrade programme is in [PLAYGROUND_FULL_SITE_AUDIT_AND_UPGRADES.md](./docs/PLAYGROUND_FULL_SITE_AUDIT_AND_UPGRADES.md). Update it after every development batch; it is the source of truth for completed and outstanding work. The current recovery, new-game and data architecture programme is tracked in [PLAYGROUND 2.0 Recovery and Data Plan](./docs/PLAYGROUND_2_RECOVERY_AND_DATA_PLAN.md). The coordinated next-stage programme is tracked in [PLAYGROUND 3.0 Roadmap](./docs/PLAYGROUND_3_0_ROADMAP.md).

Data sources, licences and coverage limitations are documented in [DATA_SOURCES.md](./DATA_SOURCES.md). The production site is deployed to Cloudflare Pages at https://playground-football-games.pages.dev.
