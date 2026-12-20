# Spider Web Mortar — Stage 1 visual QA

This directory contains **isolated visual-review evidence**, not a live-game ability trigger. The screenshots and clip were rendered from the real Ludo DZ board and pawn artwork in Chromium.

## Open the temporary phone-review fixture

From the repository root, run a development build with the explicit preview flag:

```sh
VITE_SPIDER_WEB_PREVIEW=1 corepack pnpm --filter @workspace/ludo-dz run dev
```

Open `/?qa=spider-web` on the Vite origin. The fixture exposes Replay/Stop/Release, target layout, board theme, pawn colour, reduced-motion, reset, and exit controls. Target-colour labels follow the selected theme’s player palette.

The preview requires **both** the build flag and `?qa=spider-web`. A default production build does not set the flag, so it has no preview route or controls. The fixture seeds an in-memory board, disables saved-game persistence, blocks board input, and does not enable Magic Mode. It adds no turn/round counters, gameplay rules, targeting decisions, movement restrictions, AI changes, sound, or save-data changes.

### Before merging

If the owner does not want to retain the QA route, remove `SpiderWebPreviewFixture.tsx` and `SpiderWebMortarFX.tsx`, remove the flag/glob/route branch from `src/App.tsx`, remove the flag-gated pawn PID attribute from `src/components/GameBoardScreen.tsx`, remove the optional mortar-pose hooks from `src/components/magic/MagicSpider.tsx`, and delete this QA directory. The flag-gated attribute and `spiderWebPose` hooks are inert in normal play; the only controls are rendered by the explicit fixture route.

## Evidence index

- `spider-web-mortar-normal-speed.webm` — silent 390×844 WebM, 25 fps, 2.68 s. Encoded from actual Chromium-rendered frames sampled at 40 ms intervals (25 fps), including the complete launch, trap hold, and release at normal playback speed.
- `phone-board-initial.png`, `phone-board-trapped.png`, `phone-board-release.png`, `phone-board-released.png` — phone-size fixture states with QA replay controls.
- `phone-qa-controls-expanded.png` — temporary phone review controls.
- `enlarged-board-trapped.png` — 1080×1920 browser viewport with the real board rendered at 1060×1060.
- `contact-sheet-full-sequence.png` — prepare/gather, rear launch, apex, descent, impact, unfold, settled web, retraction, and restored pawn.
- `contact-sheet-closeups.png` — enlarged Spider, silk-ball, impact, wrap, release, and restoration details.
- `contact-sheet-themes.png` — Neon, Classic, DZ, Normal, and Flag boards.
- `contact-sheet-pawn-colours.png` — red, blue, yellow, and green Classic pawns under the settled wrap; full-screen counterparts are `pawn-*.png`.
- `contact-sheet-target-layouts.png` — near, far, and diagonal target placement; individual full-screen examples are `target-*.png`.
- `reduced-motion-trapped.png` — reduced-motion path, which settles/releases immediately without an animation loop.

## Review limits

Visual review was performed in headless Chromium 158 at 390×844 and 1080×1920. This is browser-rendered evidence, **not** an Android-device test or an FPS/performance claim. The effect is deliberately visual-only and is not wired to gameplay activation or rules in this stage.
