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


## Footle motion direction — reusable project standard

Footle uses the existing `motion` package (Motion for React); do not add another animation dependency for routine game feedback. Prefer CSS transforms and opacity, short spring transitions and small stagger delays. Avoid layout animation where a transform will do.

### Footle interaction set
- [x] Staggered tile feedback using the existing Motion tile transitions and CSS flip treatment.
- [x] Progressive scouting clue entrance with a short scanning highlight.
- [x] Hint purchase feedback: animated `−75 PTS` indicator and spring press response.
- [x] Goal moment: football travels/spins into the result with a brief, low-cost confetti burst and existing goal shine.
- [x] Miss feedback: restrained one-shot wobble.
- [x] Keyboard press feedback and visible focus treatment.
- [x] Responsive square tiles sized to the mobile viewport.
- [x] Reduced-motion overrides for decorative CSS effects.
- [ ] Verify the tile reveal timing and row feedback in a real browser.
- [ ] Check 390px iPhone Safari, desktop Chrome and reduced-motion settings.
- [ ] Profile a cold load and a full game on a mid-range mobile device before release.

### Performance guardrails for all future games
1. Reuse Motion already installed; no GSAP, Lottie or Rive dependency unless a specific feature genuinely needs it.
2. Animate `transform` and `opacity` first. Avoid animating large blur filters, shadows, dimensions or positional layout properties.
3. Keep celebrations brief and event-triggered. No perpetual particle fields, video backgrounds or idle motion behind active gameplay.
4. Keep decorative effects to a few CSS layers or a tiny number of DOM elements; never create hundreds of particles.
5. Respect `prefers-reduced-motion`; every animation must leave the same information and controls available without motion.
6. Animation must never block typing, submission, hint purchase, keyboard input or navigation.
7. Test mobile memory, scroll, input responsiveness and battery/thermal behaviour before release.
8. Free third-party assets are optional, not the default. Check each asset's licence, size and loading behaviour; prefer native CSS/Motion when the same result is achievable.

### Research/tool shortlist for future motion work
- Motion for React: https://motion.dev/ — primary implementation tool, already installed.
- GSAP: https://gsap.com/ — reserve for complex timeline choreography that Motion cannot reasonably handle.
- LottieFiles: https://lottiefiles.com/ — optional lightweight vector assets; check each asset's licence.
- Rive: https://rive.app/ — reserve for genuinely interactive character/illustration states; avoid adding runtime cost for simple feedback.

The standing direction is polished, tactile football-themed motion with performance and accessibility taking priority over spectacle.


### Footle keyboard interaction standard
- [x] Rebuild the on-screen keyboard as three familiar QWERTY rows, with the middle row inset.
- [x] Give every letter a larger touch target and retain green / amber / grey answer-state feedback.
- [x] Put ENTER at the left and a dedicated DELETE / backspace key at the right of the bottom row.
- [x] Keep physical keyboard and text-field entry available alongside the on-screen keys.
- [x] Add touch press feedback, clear disabled states, accessible labels and visible keyboard focus.
- [x] Scale key height and row widths for narrow iPhone screens without horizontal overflow.
- [ ] Verify all keys, deletion, Enter, duplicate guesses and completed-game disabled states in browser QA.
