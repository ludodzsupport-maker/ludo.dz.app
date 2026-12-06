# Phase 3 always-on inventory — INCOMPLETE

This is not a complete inventory. Sequential reading of GameBoardScreen.tsx reached lines 1–800 of 6,545; selected later excerpts and search results were inspected separately. Imports were not fully audited. Counts, modal/background behavior, effect restarts and early/late theme coverage are not established.

| Item | Evidence | Mechanism / limitation |
|---|---|---|
| Ambient decorations | GameBoardScreen.tsx:191–205 | Three perpetual animation declarations; exact pipeline and visibility behavior need tracing. |
| Threat target beacon | GameBoardScreen.tsx:1373–1403 | Motion SVG group repeats x/y and opacity, unless reduced; the target subtree was detached in the experiment described in phase3-report.md. Layout association is confirmed in that particular state, but the exact invalidation initiator/property is not traced. |
| Threat attacker eye | GameBoardScreen.tsx near 1360 | Animated threat indicator; complete count, pipeline and lifetime not measured. |
| Board memo | GameBoardScreen.tsx:3241,4893 | boardStatic memo depends on entire game state; component commit cost and triggers are unmeasured. |
| Neon hop burst | GameBoardScreen.tsx:2874–2926 | Has a four-second cleanup path; not evidence that all animations are bounded or leak-free. |
| Defeat cleanup | GameBoardScreen.tsx:2282–2288 | A separate cleanup exists; it does not establish absence of other leaks. |
| Voice metadata/watchdog | voice-line-manager.ts:1117–1130 | Potential stale callback interaction; not tested or established as a performance cause. |

The search scan at ../phase3/results/static-infinity-scan.txt is a lead list, not a comprehensive audit. Browser document.getAnimations() does not enumerate all Framer animations.
