# Spider Web Mortar — visual reference archive

These files are retained as visual reference from the former isolated Chromium fixture. The fixture and its query-string route have been removed; this directory is not part of the app and does not provide a way to trigger the effect.

The live effect is now wired into ordinary Magic Mode matches only when the Spider tool is enabled. The historical screenshots and clip show the earlier animation rendering, but **do not** verify live turn timing, current pawn attachment, gameplay non-interference, or performance on a phone. Those require the normal-gameplay checks described in the integration report.

## Current live redesign QA

`redesign/` contains fresh captures from the ordinary production `/` route in Spider-only Magic Mode matches. Unlike the historical fixture archive below, these show the redesigned effect during real game turns, with deterministic rolls/target selection used only for repeatability.

- `phone-*.png` — 390×844 CSS viewport at DPR 2. Red targets were checked on Classic, DZ, Flag, Neon, and Normal boards; color-specific captures also cover blue on Normal, yellow on Classic, and green on Neon.
- `detail-classic-red.png` — 390×844 CSS viewport at DPR 3; `enlarged-classic-red.png` — 1080×1920 viewport at DPR 1.
- `close-*.png` — close crops of settled target pawns for theme/color legibility review.
- Normal-motion instrumentation observed preparation → launch → flight → impact → unfolding → settled over about 2.45 s; sampled projectile travel was about 117 px. Reduced-motion QA confirmed immediate settled display and release cleanup. No console/page errors occurred in these runs.

These are Chromium viewport checks, not physical Android FPS, thermal, or battery evidence.

## Historical evidence index

- `spider-web-mortar-normal-speed.webm` — silent 390×844 WebM, 25 fps, 2.68 s, showing the earlier launch, trap hold, and release.
- `phone-board-initial.png`, `phone-board-trapped.png`, `phone-board-release.png`, `phone-board-released.png` — earlier phone-size fixture states.
- `phone-qa-controls-expanded.png` — screenshot of the removed review-only controls.
- `enlarged-board-trapped.png` — 1080×1920 browser viewport with the earlier board rendering.
- `contact-sheet-full-sequence.png` — preparation, launch, apex, descent, impact, unfold, settled web, retraction, and restored pawn.
- `contact-sheet-closeups.png` — enlarged Spider, silk-ball, impact, wrap, release, and restoration details.
- `contact-sheet-themes.png` — Neon, Classic, DZ, Normal, and Flag boards.
- `contact-sheet-pawn-colours.png` — four pawn colours under the settled wrap.
- `contact-sheet-target-layouts.png` — near, far, and diagonal target placements.
- `reduced-motion-trapped.png` — earlier reduced-motion settled state.

## Review limits

The archive was rendered in headless Chromium at phone and desktop viewport sizes. It is **not** an Android-device test, an FPS/performance claim, or evidence that the previous fixture worked during a real match.
