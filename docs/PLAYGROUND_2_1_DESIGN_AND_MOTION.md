# PLAYGROUND 2.1 — design and motion refresh

Updated: 2026-12-14

## Design intent

Keep the existing PLAYGROUND identity (chalk/paper, ink, pitch green and restrained signal accents), but make the interface calmer, more modern and easier to scan. Use a consistent interaction language across the arcade and both Career File experiences. Game-specific colour and typography can remain where they help recognition.

## Motion research and decisions

- **Native View Transitions:** use same-origin cross-document view transitions as progressive enhancement for navigation. Source: Chrome for Developers, Motion / modern web guidance: https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/motion and web.dev, Designing view transitions (19 Nov 2026): https://web.dev/articles/designing-view-transitions?hl=en
- **Animate composited properties:** favour opacity and transform over layout-affecting properties such as width, top or left. Source: https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/motion
- **Short, purposeful feedback:** use small transitions tied to a player's action; do not make users wait for decorative animation. Source: Apple Human Interface Guidelines — Motion: https://developer.apple.com/design/human-interface-guidelines/motion
- **Mobile microinteractions:** press feedback, clear state changes and restrained confirmation moments; haptics are optional and never the only feedback. Source: https://www.floow.design/blog/haptics-and-microinteractions
- **Reduced motion:** respect `prefers-reduced-motion`, keep content visible in the final state, and avoid continuous movement without a pause control. Source: https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/motion

## Implemented in this phase

- Added native same-origin navigation View Transitions with a simple fade/short vertical continuity cue where supported.
- Added an entrance fallback for page content and a staggered arrival for game tiles.
- Refined arcade surfaces with softer backgrounds, lighter borders/shadows, rounded cards and pill-shaped controls.
- Added tactile press states, restrained hover lift, icon-card movement, focus-visible rings and success/feedback entrances.
- Added sticky translucent arcade and Career File headers to preserve navigation context while scrolling.
- Added matching entrance and button feedback to Career File 1.0 and 2.0.
- Preserved existing game-specific interactions and the football pitch motif.
- Added reduced-motion handling so spatial/entrance animations and view transitions are disabled when requested.

## Intentionally not added

- No always-moving background, flashing elements, auto-playing sound or mandatory celebration sequence.
- No new animation dependency; the project already uses `motion` for interaction-level animation.
- No change to daily scoring, local-save schema, question answers or player data in this design-only commit.

## QA required before release

- [ ] Confirm feature branch Pages preview deploys successfully.
- [ ] Check route transitions in Chrome and Safari; ensure fallback remains clean on browsers without cross-document View Transitions.
- [ ] Check reduced-motion on iOS and desktop.
- [ ] Check sticky header, menu and scroll behaviour at 390px and desktop widths.
- [ ] Test game tiles, answer controls, hints, success states and keyboard focus.
- [ ] Run strict TypeScript and full data validation; this CSS-only commit must not be treated as complete release QA.
- [ ] Compare against both pre-design backup branches before merge.
