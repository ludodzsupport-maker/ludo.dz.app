# Phase 5 static audit — IN PROGRESS

No browser, runtime test, benchmark or game-source modification. This report is incomplete until checklist and imports are fully read. Code findings are not proof of the symptom or relative impact. Counts, lifecycle and proposed fixes will be marked unknown where not established.

## Sequential read notes

### GameBoardScreen.tsx lines 1–400
- CONFIRMED-IN-CODE: lines 191–205 define exactly three ambient motion divs (`y`, `rotate`, `repeat: Infinity`, 13/16/19 s with 0/5/9 s delays) independent of match state. Whether mounted under each modal, offscreen or hidden requires reading later lines; effect on thermal load and execution backend are unmeasured. Transform is not automatically compositor-only.
- CONFIRMED-IN-CODE: lines 77–94 danger scan nests pieces and six hypothetical dice rolls, conditional on game transitions (call sites not yet reviewed); lines 365–382 compute stack by filtering/sorting piece collection. Their cost and frequency need later call-site analysis, not assumed idle work.
### GameBoardScreen.tsx lines 401–800
- CONFIRMED-IN-CODE: DieFace 461–474 loops 3D transforms only while rolling and not paused; 479–484 stop/set for resting face. No evidence in this chunk that it loops on idle or leaks.
- CONFIRMED-IN-CODE: CornerDice 730–799 makes active panel box-shadow repeat indefinitely in Classic and DZ (1.6 s) and Neon (1.8 s), Normal static; Neon has paused branch. One active panel if the game invariant holds; hidden/offscreen behavior is not established. Paint/compositor cost is a hypothesis, not a measured result.
### GameBoardScreen.tsx lines 801–1200
- CONFIRMED-IN-CODE: active panel opacity shimmer loops in Neon (paused condition), DZ (two elements), Classic (one), lines 886–966; Neon active dot animates boxShadow (983–997). In a waiting-to-roll state, one active panel is expected, but counts require engine invariant check.
- CONFIRMED-IN-CODE: rollable nonrolling active die ring repeats scale/opacity (1020–1029); paused settles it. Speaking aura is conditional on `active`, and loops opacity/scale plus boxShadow only when not reduced or paused (1147–1195); it is not established to persist while idle without voice.
- HYPOTHESIS: the animated shadows/backdrop blur can increase paint or raster work; runtime backend, visibility and thermal cost not statically established.
### GameBoardScreen.tsx lines 1201–1600
- CONFIRMED-IN-CODE: speaking pulse halo (1270–1275) repeats opacity; sonar ring(s) 1283–1305 repeat SVG `r` and opacity only during speaking and non-reduced state. Calls and instance lifetimes need tracing in parent; no idle claim.
- CONFIRMED-IN-CODE: target beacon 1381–1402 repeats motion x/y and opacity at 1.05s; predator eye 1442–1456 has fixed x/y and repeats opacity at 1.66s; reduced branch holds still. These are state-conditional declarations, not evidence of an infinite leak. Runtime CSS-vs-attribute implementation and cost are not proven from the declaration.
- CONFIRMED-IN-CODE: escape marker mount effect 1563–1566 uses 950ms timeout with cleanup and latest callback ref. Does not establish global boundedness of markers.
### GameBoardScreen.tsx lines 1601–2000
- CONFIRMED-IN-CODE: SpeakingIndicator (1694–1723) declares three scaleY loops only while active and not reduced; mounted count depends on caller. PlayerChip (1756–1765) declares active non-Classic opacity loop; whether PlayerChip is used is not yet established.
- CONFIRMED-IN-CODE: buildHopPath (1970–1991) allocates up to one step per traversed path cell, on invocation only; no background loop here. Comments about historical measured costs are not evidence in this static audit.
### GameBoardScreen.tsx lines 2001–2400
- CONFIRMED-IN-CODE: each PawnToken creates four animation controls (2029–2032); nested SVG groups receive willChange:transform (2358, 2369), but compositing/layer allocation is browser-dependent. At most four controls per mounted token; piece count determined later.
- CONFIRMED-IN-CODE: ready-lift effect (2264–2280) loops `y` only while movable, non-Normal, not reduced/paused. Effect dependencies `[ready,pulseReduced]` do not restart on every render. Unmount cleanup stops all four controls (2282–2288), not proof all asynchronous work is bounded.
- HYPOTHESIS: `hopSteps` identity changes can restart move effect (2088–2252); parent identity and real frequency not yet audited. Per-hop timers 95/50/74 ms are not individually canceled but continuation checks a stale sequence key; inspect parent and unmount paths before judging retention.
### Cordova config.xml (complete, 22 lines)
- CONFIRMED-IN-CODE: Android min SDK 24 and splash/icon preferences are declared; no explicit hardware acceleration or WebView rendering preference appears in this file. This does NOT establish the effective Android platform default or merged manifest; those have not been read.
### src/main.tsx (complete, 9 lines)
- CONFIRMED-IN-CODE: creates one React root and renders App without an explicit StrictMode wrapper. Runtime effects and other dev wrappers are not ruled out elsewhere.
### artifacts/ludo-dz/index.html (complete, 24 lines)
- CONFIRMED-IN-CODE: mobile viewport uses width=device-width and initial-scale=1, no forced DPR; root imports main.tsx; preconnects Google font hosts. No service-worker registration in this file, but others remain unreviewed.
### cordova/package.json (complete, 11 lines)
- CONFIRMED-IN-CODE: Cordova Android 15.1.0 is a dev dependency and Android is the sole declared platform. No plugins are declared in this package file; this is not proof that generated Android project plugins are absent.
### GameBoardScreen.tsx lines 2401–2800
- CONFIRMED-IN-CODE: Normal movable pawn uses infinite opacity ring at 2564–2569; no explicit paused/reduced condition at this site. Target/attacker elements mount when threatRole matches (2738–2756), potential occupancy-dependent work; no evidence of monotonic growth.
- CONFIRMED-IN-CODE: ShockwaveEffect has one 750ms timeout with cleanup, dependency on onDone (2780–2783). Whether callback identity changes while mounted requires parent read; effect expiration alone does not establish bounds of all VFX.
### GameBoardScreen.tsx lines 2801–3200
- CONFIRMED-IN-CODE: Neon HopBurstEffect 2874–2934 includes `TEMP-DEBUG-VERIFY` timeouts/durations: 4000ms cleanup, 3.6/2.4/1.8/2.88s animations, rather than old durations in comments; each burst comprises 3 circles and 6 lines. Earlier code invokes per landing. HYPOTHESIS: overlapping burst work during play can be elevated; not established as a leak or as lasting after idle.
- CONFIRMED-IN-CODE: DustPuffEffect sets 320ms timeout and 3 one-shot circles; comparator ignores onDone. DZ sparkle declaration has 340ms timeout but comment saying retired must be checked at call sites. BoardSVG memoizes positions, roles, occupancy keyed by pieces; cost and repeated frequency unknown.
### GameBoardScreen.tsx lines 3201–3600
- CONFIRMED-IN-CODE: Normal selecting state maps movable pawns to highlighted cells (3228–3240). `boardStatic` begins a large memoized SVG tree (3242), defining Gaussian-blur filters and gradients. Definitions alone do not prove continuous paint or raster cost; users and dependencies must be read before assessment.
### GameBoardScreen.tsx lines 3601–4000
- CONFIRMED-IN-CODE: DZ vacated home slots render additional filtered perch groups (3758–3795); more pawns leaving base can increase resident SVG geometry, bounded by number of slots, not necessarily monotonically because captures can return pawns. Runtime raster cost remains a hypothesis.
- CONFIRMED-IN-CODE: Classic home areas generate extensive static ornament and per-slot geometry; rebuilding frequency is not established until memo dependencies are read.
### GameBoardScreen.tsx lines 4001–4400
- CONFIRMED-IN-CODE: Neon active home-zone scan motion rect repeats y (4164–4171), and four active reticle polylines repeat strokeOpacity (4245–4254), both settled on `isPaused`. One active home-zone applies when phase is not done. SVG animation pipeline and heat contribution are HYPOTHESES.
- CONFIRMED-IN-CODE: path cells derive filtered lane glow in Neon for qualifying home-column cells (4308–4345); a static filter is not itself proof of continuous per-frame rasterization.
### GameBoardScreen.tsx lines 4401–4800
- CONFIRMED-IN-CODE: Neon exits have per-active-start pulsing frame and two filtered pulsing chevrons (4413–4437); chevrons are not themselves gated on exitActive, but are inside isStart. `isPaused` settles each.
- CONFIRMED-IN-CODE: occupied non-start safe cells add 1 infinite stroke-opacity loop Classic, 2 DZ (one filtered), 0 Normal, and 1 Neon; Neon empty or multiple occupancy also renders 2 filtered motion shapes, single occupancy replaces them with pawn badge (4451–4647). Counts depend on safe-cell occupancy, not elapsed time alone. No explicit pause in Classic/DZ branches.
- CONFIRMED-IN-CODE: Normal movable cell highlights repeat opacity with tile-glow filter (4684–4695); Normal pawn also repeats ring. Performance implications need runtime evidence.
### GameBoardScreen.tsx 4801–5200
- CONFIRMED-IN-CODE: Neon border loops strokeOpacity/strokeWidth, settles on pause (4884–4895). boardStatic memo depends on entire game object and occupancy among others (4899); state object replacement may rebuild large SVG tree per game update; reconcile is not proven paint.
- CONFIRMED-IN-CODE: arrays map to transient burst components with inline onDone callbacks (4930–4948); these components' custom comparator ignores callback, relevant when assessing timer resets. Pawn count follows piecePositions and marker lookup scans escapeMarkers (4951–4990).
- CONFIRMED-IN-CODE: settings uses 18px backdrop blur (5043); exit uses 22px blur/saturation and repeating modal ornaments (5174 onward), affected by reduced-motion condition. Modal impact unmeasured.
### GameBoardScreen.tsx 5201–5600
- CONFIRMED-IN-CODE: exit modal repeats ornament, three dot animations and title unless reduced motion; visible only when mounted. `exitPause = isNeon && showExitConfirm` (5503): other themes do not pause board through this mechanism, settings overlay does not set it.
- CONFIRMED-IN-CODE: hop/dust event arrays append and filter by ID (5392–5411); escape markers replace existing same-pawn marker then filter (5425–5436); DZ sparkle arrays and producers exist but rendering/call reachability still to check. IDs increment; no conclusion on actual accumulation without following all call sites.
- CONFIRMED-IN-CODE: speaking subscription unsubscribes on unmount (5531–5534). Roll timers are tracked and cleared via helper (5445–5448); lifecycle below still to inspect. `resumePausedMove` has untracked 750ms homeImpact clear timer (5476), potential race, not proof of monotonic growth.
### GameBoardScreen.tsx 5601–6000
- CONFIRMED-IN-CODE: roll cadence pushes timeout handles, clearRollTimers empties on resolution/start (5601–5672); finite per-roll sequence, verify unmount cleanup next chunk. No per-tick React face update in current code.
- CONFIRMED-IN-CODE: Neon spawnHopBurst per hop; Classic dust per hop; DZ sparkle callback only sound/haptics, not spawn (5688–5731), so uncalled sparkle producer appears dead within this examined path, repo-wide search pending.
- CONFIRMED-IN-CODE: each move computes danger, threats/diff, safe gatherings, near-miss and other scans and may fire multiple voice events (5740–5963). Work is per move and state-dependent, not established as time-growing; voice manager queue still unread. Recovery timeout replaced per move (5980–5987).
### GameBoardScreen.tsx 6001–6400
- CONFIRMED-IN-CODE: per-turn auto-pass, AI roll/move, auto-move and reminder effects each set one timeout with effect cleanup (6108–6161); tracked roll and recovery timers cleared on unmount (6164–6169). Home-impact 750ms timeout at 6009 is not tracked by that cleanup; finite delay, not evidence of sustained leak.
- CONFIRMED-IN-CODE: Neon exit effect clears hop bursts and other VFX (6189–6203); `handleRestart` resets several VFX but does not explicitly clear hopBursts, dustPuffs, escapeMarkers (6217–6245). Component subtree key changes and timer behavior on remount warrant analysis; this alone does not prove accumulation.
- CONFIRMED-IN-CODE: AmbientDecorations mounts unconditionally on game screen (6340), including all themes and overlay visibility; document visibility handling not present at this location. Screen-entry audio cleanup calls stopVoiceLines/resumeBgmForMenu (6076–6085), implementations unread.
### GameBoardScreen.tsx 6401–6545 (complete)
- CONFIRMED-IN-CODE: BoardSVG and four CornerDice are mounted below exit/settings/victory overlays (6401–6542); only exitPause (Neon exit) passed to board/panels. Ambient decorations also remain mounted; other game-screen loops may continue behind overlays, subject to their own guards.
- CONFIRMED-IN-CODE: dzSparkles is passed but not mapped in BoardSVG's rendered VFX list; do not infer live DZ sparkle instances. Threat/occupancy effects fluctuate with board state, not shown to grow indefinitely over time.
### AboutScreen.tsx 1–400
- CONFIRMED-IN-CODE: feature carousel interval every 2600ms has cleanup and is disabled for reduced motion (155–162); menu-only screen declares drift loops and animated box-shadow (180–203, 248–259); mount/lifetime depends on App routing.
### AboutScreen.tsx 401–434 (complete)
- Remaining chunk contains static credit rows and back action; no additional timer observed.
### BoardThemeThumbnail.tsx (complete)
- CONFIRMED-IN-CODE: four memoized static SVG preview trees; no timers/animations in this file. Actual mount sites remain to check.
### GameConfigOverlay.tsx 1–400
- CONFIRMED-IN-CODE: preliminary setup contains SVG icons with blur filters and static theme thumbnails, not evidence of continuous game-screen activity; later portions unread.
### GameConfigOverlay.tsx 401–800
- CONFIRMED-IN-CODE: setup overlay backdrop blur 8px; header boxShadow loop, selected rule filter loop, color-picker boxShadow loop and multiple MascotCharacter mounts (496–670). They apply while sheet is mounted; underlying mode-screen lifetime still requires App review.
### GameConfigOverlay.tsx 801–1035 (complete)
- CONFIRMED-IN-CODE: start-button backgroundPosition shimmer repeats with delay while setup view is mounted (839–850); nested settings backdrop blur 6px (925–929). No additional timer in final chunk.
### GameModeScreen.tsx 1–400
- CONFIRMED-IN-CODE: static SVG mode icon definitions use blur filters and a 15×15 watermark; no timer in this chunk. Mount and animation declarations later in file.
### GameModeScreen.tsx 401–800
- CONFIRMED-IN-CODE: featured card repeats shimmer/background-position, boxShadow and opacity; grid cards each repeat boxShadow (420–429, 465–469, 487–492, 615–621). ComingSoonPopup adds 5px backdrop blur and repeated boxShadow (666–760). Visibility/lifecycle determined by parent.
### GameModeScreen.tsx 801–976 (complete)
- CONFIRMED-IN-CODE: three background piece loops (839–862); configuration and coming-soon overlays mount within mode screen (946–972), so card/background animation declarations remain mounted beneath overlays. App route controls lifetime across gameplay.
### ludo-engine.ts 1–400
- CONFIRMED-IN-CODE: createGame constructs up to four players with normally 2 or 4 pieces each (326–332); detectThreats constructs transient maps/arrays from current pieces, threat pairs bounded by current pieces (234–272), not history. `diffThreats` allocates maps/sets per call (301–318).
- CONFIRMED-IN-CODE: weighted roll examines six outcomes and calls opponent scans (372–400); event-driven per roll, no idle loop in this chunk. Runtime cost or growth across time not established.
### ludo-engine.ts 401–612 (complete)
- CONFIRMED-IN-CODE: doRoll/doMove replace state and scan/copy pieces per action (419–498); AI maps and scores movable pieces, scans opponents and sorts once per invocation (574–611), no recursive search or idle work in engine. Finish order grows on wins, ordinarily bounded by active colors; invalid external state not analyzed here.
### saved-game.ts 1–142 (complete)
- CONFIRMED-IN-CODE: single localStorage key read/validated/write/replaced/cleared on explicit call (104–141), no interval or per-turn history in this module. Validation checks element types but does not impose array length caps (51–75, 84–101); unusual externally altered saves could create larger scan/render inputs, not normal-time growth evidence.
### sound-manager.ts 1–400
- CONFIRMED-IN-CODE: one lazy shared synth AudioContext (161, 206–220); short 16ms SFX ducking interval replaces prior timer and stops when ramp completes (102–122). Audio cache is module Map keyed by seven UI sound names; later code determines insertion.
- CONFIRMED-IN-CODE: Neon roll schedules finite sample/noise/oscillator sources with explicit stop times (297–388). Native node release/retention and suspended-context resume behavior require runtime validation; no timer leak established.
### sound-manager.ts 401–800
- CONFIRMED-IN-CODE: per-hop Neon creates oscillator with explicit stop and minimum 38ms spacing (431–454); welcome and knock source nodes similarly schedule stop. Noise buffers and decoded roll sample are cached module-wide; one in-flight sample-load promise, retried on failure (656–689). AudioContext and fetch are initiated at module import (695–699), even before a cue; native idle cost and actual release need measurement.
### sound-manager.ts 801–1200
- CONFIRMED-IN-CODE: Classic pawn step creates a noise source and two oscillators with explicit stop, 46ms guard (812–910); repeated nodes per hop may cause allocation churn but source-level code does not prove retention after stop. Classic jingle and DZ knock source nodes in this chunk are finite scheduled events.
### sound-manager.ts 1201–1600
- CONFIRMED-IN-CODE: DZ per-hop cue schedules two separate multi-source plops with explicit stops and 42ms guard (1223–1337); multiple native nodes per hop are transient by intent, not verified memory growth. Normal boing modulation graph starts here and continues next chunk.
### sound-manager.ts 1601–2000
- CONFIRMED-IN-CODE: Normal hop schedules two multi-node boings, including oscillators modulating frequency and explicit stop times (1601–1654); no per-turn retained array shown. Seven named HTMLAudio cached/reused (1828–1854).
- CONFIRMED-IN-CODE: BGM uses a shared buffer, active-source array and recursive scheduling timeout (1885–1999); preloads on import even if disabled (1984–1989). Full cleanup and race behavior await next chunk; decode size is not encoded file size.
### sound-manager.ts 2001–2288 (complete)
- CONFIRMED-IN-CODE: BGM iteration pushes sources and `onended` filters them, schedules one next timeout; stop clears timer, fades then stops captured sources (2015–2027, 2081–2112). Native callbacks/decoding behavior remain runtime questions.
- HYPOTHESIS with confirmed race path: `pauseBgmForGameplay` calls stop only and sets no gameplay suppression flag (2215–2220); pending `startBgm` load continuation (2040–2044) or unlock/resume callbacks (2158–2168, 2250–2256) may start enabled BGM after the pause if their async completion falls later. The first gesture listener can also call startBgm in gameplay if still bound. Does not prove it happened or scales per turn; inspect App and verify timing.
- CONFIRMED-IN-CODE: pagehide/hidden stop BGM but do not close/suspend shared AudioContext (2259–2287); event delivery and background CPU are platform-dependent.
### voice-line-manager.ts 1–400
- CONFIRMED-IN-CODE: eager glob registers audio asset URLs; queue max declared 2 (107–114); only six registered Arabic events, remaining triggers documented as empty. Speaking subscribers stored in Set with explicit unsubscribe (333–348); caller GameBoardScreen uses cleanup. Selector and actual queue semantics remain unread.
### voice-line-manager.ts 401–800
- CONFIRMED-IN-CODE: selector arrays allocated once proportional to fixed clip pools (414–480); numeric play/draw counters increase but array sizes do not per draw. Selection scans pool per event, not idle. Global queue and pending reply slots defined (601–630); watchdog and reply gap clearing available, implementations still to review.
### voice-line-manager.ts 801–1200
- CONFIRMED-IN-CODE: priority insertion paths enforce MAX_QUEUE_SIZE=2 (817–890); reply preparation creates a new preloaded Audio element per qualifying run (954–970), one pending reply slot; cancel pauses and clears reference (650–655). Clip playback creates new Audio per primary and once listeners/watchdog (1122–1191).
- HYPOTHESIS: interrupted/error or watchdog-stalled media can retain native resources/listeners beyond intended lifetime; JS drops active reference but no explicit src removal here. Browser GC/native media behavior unknown; no proven cumulative leak. Watchdog is re-armed by metadata and guards active identity (1102–1118).
### voice-line-manager.ts 1201–1600
- CONFIRMED-IN-CODE: queue is drained while idle (1251–1273), unregistered events return immediately (1277–1280). Stacked capture unshift, threat push, finish push and exit push paths (1323–1335, 1398–1407, 1518–1538, 1592–1598) bypass the global MAX_QUEUE_SIZE test, although each removes its own event type first. Therefore the declared max 2 is not a universal hard cap; distinct event types may occupy more. Whether any actual sequence reaches larger sizes requires state-path analysis/runtime; do not claim unlimited turn-by-turn growth.
- CONFIRMED-IN-CODE: voice activity can span successive line/reply events, driving duck ramps and speaking visuals, not necessarily idle after a clip; behavior depends on event sequence and playback completion.
### voice-line-manager.ts 1601–1685 (complete)
- CONFIRMED-IN-CODE: stopVoiceLines clears queue, watchdog, reply gap, pending reply and runs; pauses active audio, clears speaking, restores duck (1649–1665). It does not reset fixed selector histories, which use fixed-length arrays, or explicitly remove media src/listeners. Screen unmount calls this; no visibility handler appears in this file.

## BATCH 1 interim ranked suspects — NOT final
Ranked by investigation priority, not measured impact; no phone/browser/benchmark has been run in this audit. `GameBoardScreen.tsx` paths below refer to `artifacts/ludo-dz/src/components/`; manager/engine paths to `artifacts/ludo-dz/src/lib/`.

1. **HYPOTHESIS — persistent idle rendering and thermal pressure:** GameBoardScreen.tsx:197–205, :6321 mounts three unconditional ambient loops; :730–799 and :886–997 include active dice-panel shadow/opacity loops; :4164–4171, :4245–4254, :4413–4437, :4880–4893 add Neon SVG loops. Continuous activity is CONFIRMED-IN-CODE; actual CPU/GPU use, heat and thermal throttling over time are unmeasured. Alone they are mostly fixed-load, not an ever-growing leak. Board remains beneath overlays; Neon exit pause is partial, ambient remains.
2. **HYPOTHESIS — occupancy changes raise active visual work as a match develops:** GameBoardScreen.tsx:1381–1402, :1442–1456, :2738–2756 show conditional threat markers; :4451–4647 adds occupancy-dependent safe-square loops; :3758–3795 adds filtered DZ empty perches. Number fluctuates with board state and is normally bounded by pieces/cells; it need not monotonically grow with elapsed time. Runtime rendering cost needs measurement.
3. **CONFIRMED-IN-CODE — prolonged Neon hop VFX can overlap across steps:** GameBoardScreen.tsx:2878–2926 has TEMP-DEBUG-VERIFY 4s cleanup and 1.8–3.6s animation durations; :5392–5401 appends/filters event list, :5688–5703 spawns per landing. HYPOTHESIS: repeated turns increase concurrent work during movement relative to short-lived effects; timers normally remove entries, so this is not proof of permanent accumulation or idle degradation.
4. **HYPOTHESIS — gameplay BGM async-start race:** sound-manager.ts:2036–2044 starts after load if enabled, :2210–2215 pauses without recording gameplay suppression; :2150–2169 first-gesture/resume callbacks may also start. Depending on async order, music can restart after entering gameplay, adding continuous audio work. Verify actual ordering, state and device impact; not a per-turn multiplier established in code.
5. **CONFIRMED-IN-CODE — voice queue cap is not universal:** voice-line-manager.ts:111 declares max 2 but :1321, :1396, :1524, :1537 and :1597 enqueue without a cap check; per-type coalescing removes prior same-type entries in those branches. HYPOTHESIS: bursts of distinct voice events can create extra audio/duck/visual work longer than intended. This does not establish unbounded queue growth; runtime sequences, watchdog and native media retention need checking.
6. **HYPOTHESIS — repeated audio graph/media allocation and possible native retention:** sound-manager.ts:431–454, :812–910, :1223–1337, :1570–1654 create finite scheduled per-hop audio nodes; voice-line-manager.ts:954–970, :1134–1195 creates new preloaded media elements with listeners. Stopped sources, cleared watchdogs and dropped references do not establish whether platform-native memory is reclaimed promptly; no leak is proven. Contrast sound-off and long-session native heap in a future authorized runtime test.
7. **HYPOTHESIS — per-turn React reconciliation/board scans contribute action jank:** GameBoardScreen.tsx:3241, :4893 memoizes boardStatic but depends on whole `game`; :5740–5963 performs move-state analyses. ludo-engine.ts:228–273, :419–498 and :576–611 scan current pieces/choices. These are event-driven, bounded in ordinary game state, and are not an idle or time-only growing loop.
8. **HYPOTHESIS — full-screen blurred overlay over animated board:** GameBoardScreen.tsx:5043 and :5174 onward use backdrop blur with game tree still mounted (:6401–6542). Cost and whether animation continues when app hidden require actual platform observation; Neon exitPause does not cover every loop.

Corrections to earlier read notes: exact unconditional AmbientDecorations mount is GameBoardScreen.tsx:6321 (not 6340); boardStatic dependency list is :4893 (not 4899). Queue insertion check references are :1321, :1396, :1524, :1537, :1597. The earlier ranges are working notes, not all independently line-verified. Further phases must verify all citations and reconcile untracked/ignored runtime scope before a final report.
### Batch 2 App.tsx 1–223 (complete)
- CONFIRMED-IN-CODE: `AnimatePresence mode="wait"` conditionally routes one keyed screen (:140–204), so mode/menu do not remain mounted during established game except exit transition; global TooltipProvider and Toaster persist (:209–220). AppContent owns state, not a game provider value; screen changes re-render shell. Layer uses willChange/translateZ (:27–31); layer cost is platform-dependent.
- CONFIRMED-IN-CODE: splash readiness sets finite max-wait and min-wait timeouts without clearTimeout, with cancellation guard on unmount (:74–105); tap dismiss does not cancel effect, so automatic callback can later invoke tryUnlockBgm (:63–67, :90–101). HYPOTHESIS: that pending callback can race gameplay BGM pause, depending on timing; no proof normal navigation reaches game first.
- Preparing-match timer cleans up (:108–112). No app-level visibility pause in this file.
### Batch 2 index.css 1–183 (complete)
- CONFIRMED-IN-CODE: imports Tailwind v4, tw-animate-css and typography plugin (:1–4); theme inline variables act as Tailwind config (:8–49), no explicit local @keyframes or recurring animation declaration in this stylesheet. Reduced-motion blanket shortens CSS animations and transitions (:177–182), not proof JS-driven Motion loops stop. Global font prefetch external availability is environment-dependent.
### Batch 2 GamePiece.tsx 1–124 (complete)
- CONFIRMED-IN-CODE: memoized motion SVG with gradients and static geometry; no own repeat/timer. Parent may animate it.
### Batch 2 LoadingOverlay.tsx 1–139 (complete)
- CONFIRMED-IN-CODE: reduced-motion guarded rotating filtered SVG and pulse loops (:75–107), 14px/5px backdrop blur (:119–123); applies only while loading overlay mounted, preparing-match route normally 800ms (App.tsx:25,108–112), not persistent board idle.
### Batch 2 MascotCharacter.tsx 1–384 (complete)
- CONFIRMED-IN-CODE: per mounted mascot, unless reduced motion, independent base transform tracks loop (:160–180), mood gesture loops (:182–239) and animated CSS drop-shadow filter (:242–260), with nested will-change hints (:289–326); joy adds four repeating sparkle elements (:353–373). Greeting timers are cleared on dependency change/unmount (:63–79). Hypothesis: multiple mascots under setup/victory overlays raise idle rendering cost; verify mount sites, not general board assumption.
### Batch 2 SettingsScreen.tsx 1–400
- CONFIRMED-IN-CODE: settings mounts four drifting blurred pawns with infinite transform loops (:289–323), without a local reduced-motion guard. Board style selection schedules two finite uncancelled timeouts (:260–266); quick repeated changes may race, not evidence of continuous leak. In-game settings lifetime and remaining animations need review.
### Batch 2 SettingsScreen.tsx 401–800
- CONFIRMED-IN-CODE: audio/voice/music toggle and sliders call manager setters on user events (:486–602); expanded selectors/thumbnail geometry conditional, no new recurring timer in chunk. Actual audio start from settings delegates to setBgmEnabled; confirm whether this specific settings screen is used in-game.
### Batch 2 SettingsScreen.tsx 801–934 (complete)
- CONFIRMED-IN-CODE: reskin flourish is conditional on pendingStyle (:871–875), timer controlled as previously noted; no new recurring timer in final chunk.
### Batch 2 anim-speed.ts 1–89 (complete)
- CONFIRMED-IN-CODE: pure clamped interpolation, dice cycles range 8–16 and hop duration 90–240ms (:30–88); no timers or history. Speed can affect transient overlap, not unbounded growth.
### Batch 2 haptics-manager.ts 1–81 (complete)
- CONFIRMED-IN-CODE: feature-detected vibration API only on explicit roll/hop/capture calls (:44–80), no JS scheduler; per-hop haptic frequency and platform impact depend on device, not idle CPU.
### Batch 2 board-style-pref.ts 1–53 (complete)
- CONFIRMED-IN-CODE: reads/writes one validated localStorage string on invocation (:28–51); warns on invalid/failure, no idle recurring work.
### Batch 2 board-theme-dz.ts 1–86 (complete)
- CONFIRMED-IN-CODE: fixed palette/decorative constants only; no timers, dynamic allocations per turn, or rendering on their own.
### Batch 2 board-theme-normal.ts 1–64 (complete)
- CONFIRMED-IN-CODE: fixed palette constants only; no timers or per-turn histories.
### Batch 2 utils.ts 1–22 (complete)
- CONFIRMED-IN-CODE: class merge is called on demand, CSS.supports executed once at module initialization; no timer/listener.
### Batch 2 vite.config.ts 1–69 (complete)
- CONFIRMED-IN-CODE: React, Tailwind Vite plugin, runtime error overlay and conditional nonproduction Replit plugins (:18–35); aliases @ and @assets (:37–48), default base './' (:15). Build/dev plugins can influence runtime output but their internals are external/unreviewed; no claim of production instrumentation.
### Batch 2 vite.cordova.config.ts 1–62 (complete)
- CONFIRMED-IN-CODE: dedicated relative-base Cordova build, same aliases and React/Tailwind plugins, es2015 syntax target (:22–61). Does not include Replit overlay plugin. Actual Cordova shell/generated files remain Batch 3.
### Batch 2 use-toast.ts 1–188 (complete)
- CONFIRMED-IN-CODE: module-global timeout Map inserts a timer for each distinct dismissed id and removes it only after 1,000,000ms (:4–5, :52–69); display list is capped at one but outstanding removal timers are not explicitly capped or canceled when a toast is displaced (:73–77). `useToast` effect resubscribes on state changes and removes the old listener (:169–180). HYPOTHESIS: repeated toast dismissals could temporarily grow timers for ~16m40s, but actual toast calls must be established from reachable code; a dormant exported API alone does not establish match-time growth. No recurring idle timer.
### Batch 2 ui/toast.tsx 1–127 (complete)
- CONFIRMED-IN-CODE: wrappers around Radix toast with conditional state transition utility classes (:8–123); no local scheduler. External Radix implementation not examined.
### Batch 2 ui/toaster.tsx 1–34 (complete)
- CONFIRMED-IN-CODE: persistent App Toaster subscribes through useToast and maps current toast state (:10–31); it does not itself create toast notifications.
### Batch 2 ui/tooltip.tsx 1–32 (complete)
- CONFIRMED-IN-CODE: global TooltipProvider is Radix provider alias (:7), content wrapper uses state transition CSS (:13–28); no local context value recreated or local timer here. Radix internals remain external.

## BATCH 2 interim ranking update (partial; Batch 2 incomplete)
1. **HYPOTHESIS:** the Batch 1 persistent board animation/filtered SVG + overlay leads remain top priority; App.tsx:140–204 confirms normal screen replacement rather than indefinite retained menu screens. Actual CPU/GPU or hidden execution not measured.
2. **CONFIRMED-IN-CODE:** MascotCharacter.tsx:160–180, :221–260 repeats independent transform and animated filter tracks per mounted mascot, plus joy sparkles (:353–373); GameConfigOverlay.tsx:496–670 mounts multiple mascots. **HYPOTHESIS:** this adds idle work in configuration and any other mascot-containing screen; not evidence they stay mounted throughout gameplay.
3. **CONFIRMED-IN-CODE:** SettingsScreen.tsx:289–323 has four continuous drifting blurred pawns during that screen; LoadingOverlay.tsx:75–107 has looping filtered spinner while mounted. **HYPOTHESIS:** additional rendering pressure for these limited lifetimes; App.tsx:140–204 normally unmounts the settings route before the game.
4. **HYPOTHESIS:** sound-manager.ts:2036–2044, :2150–2169, :2210–2215 BGM pending starts can race gameplay pause. App.tsx:63–67, :90–105 also permits a finite splash auto-dismiss callback after tap dismissal; test timing before asserting a real occurrence.
5. **CONFIRMED-IN-CODE / conditional growth:** use-toast.ts:4–5, :52–69 retains one timer per dismissed id for 1,000,000ms, potentially accumulating while toast calls occur; repository src search for `toast(` and `useToast(` found only the hook definition and Toaster subscription (ui/toaster.tsx:12), so no application toast producer found in that search. **HYPOTHESIS:** temporary growth only if some producer calls the exported function; no indication this explains current per-turn slowdown.
6. **HYPOTHESIS:** Batch 1 prolonged hop bursts, voice enqueue cap bypass and native media allocations remain candidates; these remain conditional and no unbounded accumulation or thermal effect is proven. Earlier ranked list retains detailed references.
7. **CONFIRMED-IN-CODE:** index.css:177–182 sets global reduced-motion CSS duration/iteration overrides; this cannot be assumed to stop JS-driven animation loops. The stylesheet has no local keyframes or unconditional CSS animation declarations; Tailwind/plugin generated CSS and third-party internals remain unverified.
### Batch 2 SplashScreen.tsx 1–400
- CONFIRMED-IN-CODE: startup-only screen uses reduced-motion-guarded 3D die, blurred rotating glow, four brackets and seven bokeh loops (:110–165, :240–292), plus animated sweep (:299–319), inline keyframes (:388–395). Tap prompt timer cleanup (:357–360); async die effect has alive guard (:112–130). App route unmounts splash after dismissal; no evidence these persist in gameplay.
### Batch 2 SplashScreen.tsx 401–525 (complete)
- CONFIRMED-IN-CODE: two gold letters apply infinite CSS background-position shimmer when motion allowed (:401–416); tap prompt similarly repeats opacity (:515–516). Both confined to splash mount.
### Batch 2 VictoryScreen.tsx 1–400
- CONFIRMED-IN-CODE: victory overlay includes 22 indefinitely repeating confetti animations with optional filter (:50–82, :262–263), 16px backdrop blur (:257–260) and one joy MascotCharacter (:281–285). No reduced-motion guard in Confetti; mascot has its own. Board remains mounted beneath per GameBoardScreen.tsx:6401–6542. HYPOTHESIS: prolonged victory/placement overlay increases rendering work; impact unmeasured.
### Batch 2 VictoryScreen.tsx 401–438 (complete)
- Remaining chunk has finite button interactions only; no extra local timer or accumulating state.
### Batch 2 WelcomeScreen.tsx 1–400
- CONFIRMED-IN-CODE: welcome Shimmer repeats backgroundPosition (:61–73); leaderboard popup adds 5-row repeat and blurred/backdrop layers when opened (:124–278), plus repeated icon box-shadow (:378–400), reduced-motion guarded within popup. App.tsx route unmounts welcome before game except transition.
### Batch 2 WelcomeScreen.tsx 401–800
- CONFIRMED-IN-CODE: welcome screen adds three floating blurred pawns (:529–550), stacked hero translation and animated drop-shadows (:561–687), animated logo box-shadow and two shimmer instances (:608–652, :779), and a play badge glow (:781–799). Main screen declarations have no local reduced-motion guards; continue while leaderboard popup is displayed. App routing confines lifetime to welcome screen.
### Batch 2 WelcomeScreen.tsx 801–953 (complete)
- CONFIRMED-IN-CODE: active play dot and three secondary tile icon box-shadow loops (:801–804, :900–920); popup is conditional and layers above welcome without removing it (:942–951).
### Batch 2 app package.json 1–79 (complete)
- CONFIRMED-IN-CODE: build scripts select regular vs Cordova config (:6–11), dependencies include React 19, Framer Motion 12 and Tailwind 4 (:53–74). A listed workspace API client (:58) is not proof of import reachability; graph needs separate verification.
### Batch 2 app tsconfig.json 1–23 (complete)
- CONFIRMED-IN-CODE: typechecking includes src and references workspace API client (:3, :17–21), but TS reference does not by itself establish a runtime import; @ path matches Vite alias.

### BATCH 2 ranking refinement after remaining screen reads
- **CONFIRMED-IN-CODE / HYPOTHESIS — victory overlay load:** VictoryScreen.tsx:50–82, :257–285 mounts 22 infinite confetti tracks, 16px backdrop blur and joy mascot above the still-mounted game board (GameBoardScreen.tsx:6401–6542); potentially significant during placement/victory idle, not during ordinary uninterrupted gameplay. Real paint/compositing/CPU cost unknown; confetti has no local reduced-motion gate.
- **CONFIRMED-IN-CODE / HYPOTHESIS — menu idle load:** WelcomeScreen.tsx:529–550, :561–687 and :900–920 has moving blurred artwork, repeated animated filters and shadows. Its leaderboard modal layers on top (:942–951). This load is screen-scoped because App.tsx:140–204 switches screens; no evidence of cumulative menu retention during gameplay.
- **CONFIRMED-IN-CODE:** startup SplashScreen.tsx:110–165, :272–292 and :410–416 uses multiple reduced-motion-gated loops and CSS shimmer; this is startup only, not a late-match growth explanation.
