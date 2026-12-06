# Phase 3 diagnostic report — partial, not a root-cause determination

No production source or behavior was changed. This is an interim report, not completion of the requested investigation. No cause of progressive slowdown or Galaxy S22 Ultra overheating is proven. No fixes are proposed for approval on this evidence.

## Repeated experiment: normal theme, injected late state

A previous DZ partial-match checkpoint was loaded as a saved game in a fresh profiling build, then displayed using the normal theme. It is not a completed four-bot match and it is not a comparison of the same session before and after long play. Mobile viewport 412×915, DPR 3, Android mobile UA, CDP CPU throttling 4×. Chrome 149 headless in sandbox, ANGLE SwiftShader software rendering; SystemInfo confirms a separate GPU process, but it is a software GPU, not the phone's hardware GPU. React profiling and measurement hooks add overhead. A and B were alternated five times, each approximately 20 seconds; B detached one target-beacon SVG group and A restored it. Detaching is diagnostic, may also change painting/style and does not stop the detached Framer work. This was not a clean isolated animation toggle.

| Counter, per ~20s | A present: median (min–max) | B detached: median (min–max) |
|---|---:|---:|
| CDP LayoutCount | 500 (478–500) | 0 (0–0) |
| CDP LayoutDuration | 132.9 ms (91.7–168.7) | 0 ms (0–0) |
| CDP RecalcStyleDuration | 636.8 ms (540.3–705.3) | 478.0 ms (454.3–559.8) |
| CDP TaskDuration | 6115.3 ms (5520.6–6564.7) | 5695.1 ms (5270.6–6318.1) |

**PROVEN, limited to this test:** detaching this target subtree eliminated the recorded layout events in all five paired windows. This establishes a reproducible relationship with layout counts, not that it causes the user's progressive slowdown or overheating. **SUPPORTED:** the animated beacon's SVG x/y/opacity at GameBoardScreen.tsx:1373–1403 is a plausible contributor. The exact browser invalidation initiator was not traced and cannot be called proven. The duration and process CPU ranges overlap; no overall CPU or energy saving is established. LayoutDuration is a main-thread metric, not a share of total device work. GPU process CPU was roughly 25.7–26.9 CPU-seconds per 20-second window across both conditions; CPU time can exceed wall time due to multiple threads and this is SwiftShader CPU, not hardware GPU utilization. Renderer process CPU was roughly 11.3–11.9 seconds in both conditions. React hook saw 16 commits before the first sample and zero during each idle sample; it has not been independently validated for per-component attribution, so treat the zero as provisional.

Raw samples, snapshot, browser arguments and SystemInfo: `phase3-normal-rate4-beacon-ab.json`. The first launch failed because a profiling alias incorrectly replaced the base react-dom package; that diagnostic-only build configuration was corrected before the recorded run. Initial snapshot shape follows the existing validated probe and application saved-game format. Selection used the one matching beacon-colored path's grandparent; exactly one match was checked each repeat. The harness has partial instrumentation only and listener counters are add/remove totals, not reliable live counts.

## Remaining questions and limitations

- **UNPROVEN:** time-dependent cause or leak, heap growth versus plateau, retained objects, detached DOM, animation accumulation, and the exact Neon per-frame layout initiator. No three heap snapshots/retainer comparisons or ≥15-minute same-state idle were completed.
- **UNPROVEN:** S22 Ultra CPU/GPU/thermal causes and a healthy idle gap. This environment has no connected phone and cannot measure its energy, temperature or hardware GPU.
- Per-theme early/mid/late tables with repeat variance, 1×/6× experiments, full real-time match, re-entry cycles, complete React component profiling, traces and pipeline breakdown, and the requested single-category/combined elimination matrix remain outstanding. Earlier Phase 2 single-sample theme measurements cannot substitute for those controlled repeats.
- The full sequential source/import audit, complete inventory, visibility/modal/restart accounting and comprehensive timers/listeners/audio/network/animation instrumentation remain incomplete. See `always-on-inventory.md`; it is explicitly partial.
- CDP task/script/style/layout timings overlap in meaning and cannot be added into a full pipeline budget. No paint, raster, compositor or hardware GPU attribution was measured. A fresh-versus-long-lived identical-state comparison was not done.

To establish device-specific causes, provide an S22 Ultra with remote Chrome/WebView debugging access (or reproducible device recordings: performance traces with screenshots disabled, process CPU/GPU and temperature/battery-power time series, app build/version, theme, exact state and steps) for early, ≥15-minute idle and late/re-entry runs. Desktop controlled experiments and the source audit still also need completing; device data alone does not replace them. Any future proposal must preserve pixels, timing, gameplay and audio by default. Await explicit approval before production changes.
