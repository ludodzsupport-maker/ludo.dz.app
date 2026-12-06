# Phase 4 investigation — partial; no fix passed the gates

All data: diagnostic copy, headless Chrome 149, ANGLE SwiftShader on desktop, 412×915 DPR 3, mobile UA, 4× CDP throttle; not Android hardware or heat. Prior DZ checkpoint injected into each theme in the app's saved-game format. Early and late refer to checkpoints, not equal-duration sessions. A `getBBox` wrapper installed before app startup counted calls during one ~20-second idle sample after warm-up; one sample per cell, no A/B inference. Wrapper captures stack of first call per target, but none occurred, so no getBBox call sites were observed. It does not intercept native internal geometry calculations, getBoundingClientRect, or calls outside SVGGraphicsElement.prototype.

| Theme | Early getBBox/s | Late getBBox/s | Early layouts/s | Late layouts/s |
|---|---:|---:|---:|---:|
| Normal | 0 | 0 | 0 | 25.86 |
| DZ | 0 | 0 | 0 | 7.54 |
| Classic | 0 | 0 | 0 | 7.89 |
| Neon | 0 | 0 | 5.89 | 5.49 |

The getBBox theory is not supported by these samples, but native layout and other geometry APIs remain unexcluded. A traced Neon early window (5 s, tracing overhead) associated layout invalidations with four empty-safe-cell star polygons at GameBoardScreen.tsx:4565–4575, border rect at 4877–4889, and active scan sweep rect at 4165–4171. Invalidation is not exclusive causal attribution. Trace style invalidation stacks for the sweep and stars show Framer Motion renderHTML → renderSVG → renderInstance → VisualElement.render → triggerCallback → process → processBatch; the border attributes show renderSVG and the same downstream chain, including stroke-width mutation. Browser-internal layout reasoning could not be assigned to a unique JS call site. Backend node IDs were resolved to DOM attributes in the same trace; scripts `phase3/trace-neon.mjs` and `phase3/bbox-investigation.mjs` reproduce this investigation. The large trace is ignored.

Separate runtime diagnostic node-detach experiments, five interleaved A/B windows of at least 20 seconds at 4×, early Neon injected state (not visual fixes). Values are layouts/s median (min–max):

| Detached elements | A present | B detached |
|---|---:|---:|
| Border only | 5.84 (5.79–6.18) | 6.09 (5.69–6.29) |
| Four safe-star polygons only | 5.84 (5.54–5.94) | 5.79 (5.64–5.95) |
| Sweep + border + four stars | 5.80 (5.59–5.99) | 0 (0–0) |

Sweep-only logs recorded counts per ~20 s A: 111,110,108,118,109; B: 112,117,120,120,119. Its raw file was inadvertently overwritten by the later trace harness initialization, so these logged counts are not independently reproducible from the raw file. A rerun is necessary. In all detach experiments Framer work can continue on detached elements; removal changes pixels and is not a valid fix or a clean per-animation toggle. Individual border/star removals did not reduce layout; together the six detached nodes eliminated it in this state. It is incorrect to call the scan sweep alone the Neon layout source. Further tests must isolate interacting causes and verify other states.

No source fix attempted or committed: the required before/after phase-controlled screenshot/pixel-diff, paint metrics and validation across themes/states are not yet implemented. CDP Animation.seekAnimations alone is insufficient evidence of controlling JS-driven Framer animation phases. Production typecheck, build and tests have not been run. No performance/heat improvement claimed. Existing tests require the workspace dependency installation (root dependencies currently absent); the app package has no test script. More work is needed to implement and validate deterministic timing and complete all gates before any source change can be kept.
