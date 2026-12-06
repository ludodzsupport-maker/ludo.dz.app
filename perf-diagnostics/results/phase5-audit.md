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
### Batch 3 cordova/README.md 1–79 (complete)
- CONFIRMED-IN-CODE: documents ignored generated platforms/plugins/www and static bundle generation (:19–48), PNG splash; SVG and vector described as unreferenced (:70–77). This is documentation, not proof of installed release output. Actual generated Android manifest/Gradle/plugins are absent from this checkout; cannot assert effective rendering mode or installed plugin set.
### Batch 3 codemagic.yaml 1–50 (complete)
- CONFIRMED-IN-CODE: CI builds static Cordova web bundle, regenerates Android and runs `cordova build android`, collecting debug APK (:30–49); explicit workflow is debug, not proof that an actually distributed app uses this artifact. No dev server in workflow. Unpinned global Cordova CLI (:34–36) and generated platform defaults mean effective release configuration must be inspected from actual build.
### Batch 3 root package.json 1–27 (complete)
- CONFIRMED-IN-CODE: root build delegates app build (:7–11); no root dev server invocation in build script, separate typecheck and omniroute validation commands.
### Batch 3 Cordova config.xml 1–22 (re-read complete)
- CONFIRMED-IN-CODE: local `index.html` content (:5); AndroidX, min SDK 24, Gradle 8.13 and splash preferences only (:7–13); no explicit target SDK, BackgroundColor, DisallowOverscroll, Fullscreen, hardware acceleration, keep-awake, wake-lock, background-mode, webview engine or plugin declaration in this config. Absence here is not proof of effective generated manifest/platform/plugin behavior.
### Batch 3 Cordova package.json 1–11 (re-read complete)
- CONFIRMED-IN-CODE: only android platform and cordova-android 15.1.0 dev dependency declared, no plugins field. Generated platform/plugin installation is not present and cannot be inferred from this alone.
### Batch 3 Cordova generated-file reconciliation
- CONFIRMED-IN-CODE/checkout: `cordova/platforms`, `plugins`, `www`, `node_modules` absent; repository-wide filesystem name search excluding dependency, diagnostics and Git trees found no AndroidManifest.xml, Gradle files, plugin.xml or cordova_plugins.js. `cordova/package-lock.json` keyword search found no Cordova plugin, WebView engine, wake-lock, keep-awake, background-mode, hardware acceleration or software-rendering setting; not a full source review of dependencies. Generated artifacts and actual distributed APK remain unavailable, so hardware acceleration, effective SDK and actual release/debug status are UNKNOWN.
- CONFIRMED-IN-CODE: codemagic.yaml:43–49 explicitly builds/collects a debug APK; no proof this is the shipped production APK. Static Cordova web bundle via Vite config and no dev server in the inspected workflow. No fix recommended without inspection of actual artifact.

## Batch 3 repository marker sweep — INDEX, not a final adjudication

Tracked and nonignored untracked text searched; excludes this self-referential audit/progress file, binary/non-UTF8 files, generated/dependency directories absent from Git, and files over 10 MB. Each hit below is classified by game-entry reachability or role, not proof that the matching line executes; comments, definitions, tests and conditional paths can match. Timers/listeners require contextual pairing and remain pending review. `setTimeout` includes all calls as candidate chains; line matching is case-insensitive only for markers and sourcemap.

### TEMP: 13 matching lines
- `.agents/memory/MEMORY.md:12` — CONFIG/DOC/ASSET, no direct JS reachability established — `- [Temp entry-point screenshot harness](temp-entry-point-harness.md) — swap main.tsx to mount a hard-to-reach component with mock props, screenshot, then revert exactly; safe because it never lands in the diff.`
- `.agents/memory/ludo-corner-mascot-motion.md:30` — CONFIG/DOC/ASSET, no direct JS reachability established — `Harness: '/tmp/pptr' (npm i puppeteer @sparticuz/chromium), binary '/tmp/chromium', libs '/tmp/al2023/lib', run with 'LD_LIBRARY_PATH=/tmp/al2023/lib'. Gotchas: puppeteer 25 lacks 'page.addInitScript' (use 'evaluateOnNew`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2878` — GAME-REACHABLE — `const t = setTimeout(onDone, 4000); // TEMP-DEBUG-VERIFY was 340`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2893` — GAME-REACHABLE — `transition={{ duration: 3.6, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.30 */`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2901` — GAME-REACHABLE — `transition={{ duration: 2.4, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.20 */`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2909` — GAME-REACHABLE — `transition={{ duration: 1.8, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.15 */`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2926` — GAME-REACHABLE — `transition={{ duration: 2.88, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.24 */`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Diagnostic-only-change-_1786018636444.txt:17` — NOT-REACHABLE from game entry; separate tool/app possible — `2. Add a TEMP DEBUG log (to the same on-screen diagnostic overlay used before)`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Diagnostic-only-change-_1786018636444.txt:24` — NOT-REACHABLE from game entry; separate tool/app possible — `content, add a TEMP DEBUG log the moment that listener is registered, AND`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Diagnostic-only-change-_1786018636444.txt:30` — NOT-REACHABLE from game entry; separate tool/app possible — `add TEMP DEBUG logs before the promise starts and after it resolves/rejects —`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Keep-all-existing-TEMP-_1786020433069.txt:1` — NOT-REACHABLE from game entry; separate tool/app possible — `DO NOT push or commit to GitHub. Keep all existing TEMP DEBUG logging in place — do not remove any of it.`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Keep-all-existing-TEMP-_1786020433069.txt:23` — NOT-REACHABLE from game entry; separate tool/app possible — `3. After the fix, add ONE additional TEMP DEBUG log right after AppContent's existing entry-point log, confirming which path this fix matched on (e.g. log the pathname that triggered the render). This is to verify the fi`
- `perf-diagnostics/results/timing-context.txt:200` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2878:    const t = setTimeout(onDone, 4000); // TEMP-DEBUG-VERIFY was 340`
### DEBUG: 58 matching lines
- `.gitignore:35` — NOT-REACHABLE from game entry; separate tool/app possible — `npm-debug.log`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2878` — GAME-REACHABLE — `const t = setTimeout(onDone, 4000); // TEMP-DEBUG-VERIFY was 340`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2893` — GAME-REACHABLE — `transition={{ duration: 3.6, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.30 */`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2901` — GAME-REACHABLE — `transition={{ duration: 2.4, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.20 */`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2909` — GAME-REACHABLE — `transition={{ duration: 1.8, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.15 */`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2926` — GAME-REACHABLE — `transition={{ duration: 2.88, ease: 'easeOut' }} /* TEMP-DEBUG-VERIFY was 0.24 */`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Diagnostic-only-change-_1786018636444.txt:17` — NOT-REACHABLE from game entry; separate tool/app possible — `2. Add a TEMP DEBUG log (to the same on-screen diagnostic overlay used before)`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Diagnostic-only-change-_1786018636444.txt:24` — NOT-REACHABLE from game entry; separate tool/app possible — `content, add a TEMP DEBUG log the moment that listener is registered, AND`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Diagnostic-only-change-_1786018636444.txt:30` — NOT-REACHABLE from game entry; separate tool/app possible — `add TEMP DEBUG logs before the promise starts and after it resolves/rejects —`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Keep-all-existing-TEMP-_1786020433069.txt:1` — NOT-REACHABLE from game entry; separate tool/app possible — `DO NOT push or commit to GitHub. Keep all existing TEMP DEBUG logging in place — do not remove any of it.`
- `attached_assets/Pasted-DO-NOT-push-or-commit-to-GitHub-Keep-all-existing-TEMP-_1786020433069.txt:23` — NOT-REACHABLE from game entry; separate tool/app possible — `3. After the fix, add ONE additional TEMP DEBUG log right after AppContent's existing entry-point log, confirming which path this fix matched on (e.g. log the pathname that triggered the render). This is to verify the fi`
- `codemagic.yaml:5` — PACKAGING/BUILD or resource; not proof of runtime — `# and produces a debug Android APK as a build artifact.`
- `codemagic.yaml:15` — PACKAGING/BUILD or resource; not proof of runtime — `name: Ludo DZ - Cordova Android (debug)`
- `codemagic.yaml:43` — PACKAGING/BUILD or resource; not proof of runtime — `- name: Build debug APK`
- `codemagic.yaml:49` — PACKAGING/BUILD or resource; not proof of runtime — `- cordova/platforms/android/app/build/outputs/apk/debug/*.apk`
- `perf-diagnostics/package-lock.json:70` — DIAGNOSTIC, not shipped game — `"debug": "^4.1.0",`
- `perf-diagnostics/package-lock.json:274` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.1"`
- `perf-diagnostics/package-lock.json:810` — DIAGNOSTIC, not shipped game — `"debug": "^4.4.3",`
- `perf-diagnostics/package-lock.json:2476` — DIAGNOSTIC, not shipped game — `"node_modules/debug": {`
- `perf-diagnostics/package-lock.json:2478` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/debug/-/debug-4.4.3.tgz",`
- `perf-diagnostics/package-lock.json:2673` — DIAGNOSTIC, not shipped game — `"debug": "^4.1.1",`
- `perf-diagnostics/package-lock.json:2801` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4"`
- `perf-diagnostics/package-lock.json:2820` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4"`
- `perf-diagnostics/package-lock.json:2833` — DIAGNOSTIC, not shipped game — `"debug": "4"`
- `perf-diagnostics/package-lock.json:3270` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4",`
- `perf-diagnostics/package-lock.json:3375` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4",`
- `perf-diagnostics/package-lock.json:3420` — DIAGNOSTIC, not shipped game — `"debug": "^4.4.3",`
- `perf-diagnostics/package-lock.json:3560` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4",`
- `perf-diagnostics/phase3/ab-beacon.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-border.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-combined.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-scan.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-stars.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/package-lock.json:70` — DIAGNOSTIC, not shipped game — `"debug": "^4.1.0",`
- `perf-diagnostics/phase3/package-lock.json:274` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.1"`
- `perf-diagnostics/phase3/package-lock.json:810` — DIAGNOSTIC, not shipped game — `"debug": "^4.4.3",`
- `perf-diagnostics/phase3/package-lock.json:2476` — DIAGNOSTIC, not shipped game — `"node_modules/debug": {`
- `perf-diagnostics/phase3/package-lock.json:2478` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/debug/-/debug-4.4.3.tgz",`
- `perf-diagnostics/phase3/package-lock.json:2673` — DIAGNOSTIC, not shipped game — `"debug": "^4.1.1",`
- `perf-diagnostics/phase3/package-lock.json:2801` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4"`
- `perf-diagnostics/phase3/package-lock.json:2820` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4"`
- `perf-diagnostics/phase3/package-lock.json:2833` — DIAGNOSTIC, not shipped game — `"debug": "4"`
- `perf-diagnostics/phase3/package-lock.json:3270` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4",`
- `perf-diagnostics/phase3/package-lock.json:3375` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4",`
- `perf-diagnostics/phase3/package-lock.json:3420` — DIAGNOSTIC, not shipped game — `"debug": "^4.4.3",`
- `perf-diagnostics/phase3/package-lock.json:3560` — DIAGNOSTIC, not shipped game — `"debug": "^4.3.4",`
- `perf-diagnostics/phase3/trace-neon.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/results/timing-context.txt:200` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2878:    const t = setTimeout(onDone, 4000); // TEMP-DEBUG-VERIFY was 340`
- `pnpm-lock.yaml:1882` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug@4.4.3:`
- `pnpm-lock.yaml:3119` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
- `pnpm-lock.yaml:3203` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
- `pnpm-lock.yaml:3313` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
- `pnpm-lock.yaml:4376` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
- `pnpm-lock.yaml:4528` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug@4.4.3:`
- `pnpm-lock.yaml:4652` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
- `pnpm-lock.yaml:4713` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
- `pnpm-lock.yaml:5326` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
- `pnpm-lock.yaml:5350` — CONFIG/DOC/ASSET, no direct JS reachability established — `debug: 4.4.3`
### TODO: 0 matching lines
### HACK: 0 matching lines
### console.log/warn/error: 36 matching lines
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5615` — GAME-REACHABLE — `console.warn('[dice] forced roll cleanup skipped logical resolution because game state already advanced', {`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5633` — GAME-REACHABLE — `console.warn('[dice] roll resolution fallback fired', {`
- `artifacts/ludo-dz/src/lib/board-style-pref.ts:34` — GAME-REACHABLE — `console.warn('[board-style] invalid stored value discarded', { key: BOARD_STYLE_STORAGE_KEY, raw });`
- `artifacts/ludo-dz/src/lib/board-style-pref.ts:39` — GAME-REACHABLE — `console.warn('[board-style] read failed', { key: BOARD_STYLE_STORAGE_KEY, error });`
- `artifacts/ludo-dz/src/lib/board-style-pref.ts:50` — GAME-REACHABLE — `console.warn('[board-style] write failed', { key: BOARD_STYLE_STORAGE_KEY, style, error });`
- `artifacts/ludo-dz/src/lib/saved-game.ts:112` — GAME-REACHABLE — `console.warn('[saved-game] invalid snapshot discarded', { key: SAVED_GAME_STORAGE_KEY });`
- `artifacts/ludo-dz/src/lib/saved-game.ts:119` — GAME-REACHABLE — `console.warn('[saved-game] unreadable snapshot discarded', { key: SAVED_GAME_STORAGE_KEY, error });`
- `artifacts/ludo-dz/src/lib/saved-game.ts:132` — GAME-REACHABLE — `console.error('[saved-game] snapshot write failed', { key: SAVED_GAME_STORAGE_KEY, error });`
- `lib/omniroute/src/validate.ts:14` — NOT-REACHABLE from game entry; separate tool/app possible — `console.error('OmniRoute validation configuration error: ${error.message}');`
- `lib/omniroute/src/validate.ts:16` — NOT-REACHABLE from game entry; separate tool/app possible — `console.error("OmniRoute validation request failed", {`
- `lib/omniroute/src/validate.ts:22` — NOT-REACHABLE from game entry; separate tool/app possible — `console.error('OmniRoute validation failed: ${error.message}');`
- `lib/omniroute/src/validate.ts:24` — NOT-REACHABLE from game entry; separate tool/app possible — `console.error("OmniRoute validation failed with an unknown error.");`
- `perf-diagnostics/current.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';const b=await puppeteer.connect({browserURL:'http://127.0.0.1:44523'});let p=(await b.pages()).find(x=>x.url().includes('4173'));console.log(JSON.stringify(await p.evaluate(()=>{let`
- `perf-diagnostics/explore.mjs:3` — DIAGNOSTIC, not shipped game — `let bin=await chromium.executablePath();console.log('bin',bin); let browser=await puppeteer.launch({executablePath:bin,args:[...chromium.args,'--no-sandbox'],headless:true});let page=await browser.newPage(); await page.s`
- `perf-diagnostics/fiber-inspect.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';const b=await puppeteer.connect({browserURL:'http://127.0.0.1:44523'});let p=(await b.pages()).find(x=>x.url().includes('4173'));console.log(await p.evaluate(()=>{let e=document.que`
- `perf-diagnostics/inspect-state.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';const b=await puppeteer.connect({browserURL:'http://127.0.0.1:44523'});let p=(await b.pages()).find(x=>x.url().includes('4173'));console.log(await p.evaluate(()=>{let e=document.que`
- `perf-diagnostics/inspect.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';let b=await puppeteer.connect({browserURL:'http://127.0.0.1:44523'});let p=(await b.pages()).find(x=>x.url().includes('4173'));console.log(await p.evaluate(()=>({text:document.body.`
- `perf-diagnostics/pawns.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';const b=await puppeteer.connect({browserURL:'http://127.0.0.1:44523'});let p=(await b.pages()).find(x=>x.url().includes('4173'));console.log(await p.evaluate(()=>{let svg=document.q`
- `perf-diagnostics/phase3/ab-beacon.mjs:18` — DIAGNOSTIC, not shipped game — `async function sample(condition,n){await c.send('HeapProfiler.collectGarbage');let before={metrics:await metrics(),process:await processInfo(),diag:await diag(),at:Date.now()};await sleep(secs*1000);let after={metrics:aw`
- `perf-diagnostics/phase3/ab-border.mjs:18` — DIAGNOSTIC, not shipped game — `async function sample(condition,n){await c.send('HeapProfiler.collectGarbage');let before={metrics:await metrics(),process:await processInfo(),diag:await diag(),at:Date.now()};await sleep(secs*1000);let after={metrics:aw`
- `perf-diagnostics/phase3/ab-combined.mjs:18` — DIAGNOSTIC, not shipped game — `async function sample(condition,n){await c.send('HeapProfiler.collectGarbage');let before={metrics:await metrics(),process:await processInfo(),diag:await diag(),at:Date.now()};await sleep(secs*1000);let after={metrics:aw`
- `perf-diagnostics/phase3/ab-scan.mjs:18` — DIAGNOSTIC, not shipped game — `async function sample(condition,n){await c.send('HeapProfiler.collectGarbage');let before={metrics:await metrics(),process:await processInfo(),diag:await diag(),at:Date.now()};await sleep(secs*1000);let after={metrics:aw`
- `perf-diagnostics/phase3/ab-stars.mjs:18` — DIAGNOSTIC, not shipped game — `async function sample(condition,n){await c.send('HeapProfiler.collectGarbage');let before={metrics:await metrics(),process:await processInfo(),diag:await diag(),at:Date.now()};await sleep(secs*1000);let after={metrics:aw`
- `perf-diagnostics/phase3/bbox-investigation.mjs:7` — DIAGNOSTIC, not shipped game — `let p=await b.newPage();p.on('pageerror',e=>console.log('pageerror',e.message));p.on('console',e=>{if(e.type()==='error')console.log('console',e.text())});await p.setViewport({width:412,height:915,deviceScaleFactor:3,isM`
- `perf-diagnostics/phase3/bbox-investigation.mjs:10` — DIAGNOSTIC, not shipped game — `let phase=await p.evaluate(()=>document.body.innerText.slice(-300));let before=await p.evaluate(()=>{window.__bbox={total:0,targets:{}};return performance.now()});let mb=Object.fromEntries((await c.send('Performance.getM`
- `perf-diagnostics/phase3/diff-png.mjs:2` — DIAGNOSTIC, not shipped game — `import {PNG} from 'pngjs';import fs from 'node:fs';let a=PNG.sync.read(fs.readFileSync(process.argv[2])),b=PNG.sync.read(fs.readFileSync(process.argv[3]));if(a.width!==b.width||a.height!==b.height)throw Error('dimensions`
- `perf-diagnostics/phase3/smoke.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';import path from 'node:path';process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('libs');let b=await puppeteer`
- `perf-diagnostics/phase3/trace-neon.mjs:18` — DIAGNOSTIC, not shipped game — `async function sample(condition,n){await c.send('HeapProfiler.collectGarbage');let before={metrics:await metrics(),process:await processInfo(),diag:await diag(),at:Date.now()};await sleep(secs*1000);let after={metrics:aw`
- `perf-diagnostics/phase3/visual-clock-frozen.mjs:8` — DIAGNOSTIC, not shipped game — `p.on('pageerror',e=>console.log('pageerror',e.message));await p.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});async function step(ms){let n=Math.ceil(ms/(1000/60));for(let i=0;i<n;i++)await p.evaluate(dt=`
- `perf-diagnostics/phase3/visual-clock-frozen.mjs:11` — DIAGNOSTIC, not shipped game — `results.push(record);await ctx.close();console.log('run',run,record.map(x=>x.sha256.slice(0,12)));`
- `perf-diagnostics/phase3/visual-clock.mjs:8` — DIAGNOSTIC, not shipped game — `p.on('pageerror',e=>console.log('pageerror',e.message));await p.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});async function step(ms){let n=Math.ceil(ms/(1000/60));for(let i=0;i<n;i++)await p.evaluate(dt=`
- `perf-diagnostics/phase3/visual-clock.mjs:11` — DIAGNOSTIC, not shipped game — `results.push(record);await ctx.close();console.log('run',run,record.map(x=>x.sha256.slice(0,12)));`
- `perf-diagnostics/results/timing-context.txt:242` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx-5633-      console.warn('[dice] roll resolution fallback fired', {`
- `perf-diagnostics/soak.mjs:13` — DIAGNOSTIC, not shipped game — `async function sample(label,seconds=3){await cdp.send('HeapProfiler.collectGarbage');let a=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));let st=await state();let frames=a`
- `perf-diagnostics/threat-probe.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';import fs from 'node:fs';import path from 'node:path';process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('lib`
- `scripts/src/hello.ts:1` — NOT-REACHABLE from game entry; separate tool/app possible — `console.log("Hello from @workspace/scripts");`
### setInterval: 5 matching lines
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:153` — GAME-REACHABLE — `const rotation = window.setInterval(() => {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:111` — GAME-REACHABLE — `sfxDuckFadeTimer = setInterval(() => {`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:3` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/lib/sound-manager.ts:111:  sfxDuckFadeTimer = setInterval(() => {`
- `perf-diagnostics/results/timing-context.txt:61` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/lib/sound-manager.ts:111:  sfxDuckFadeTimer = setInterval(() => {`
- `perf-diagnostics/results/timing-context.txt:154` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/AboutScreen.tsx:153:    const rotation = window.setInterval(() => {`
### setTimeout: 81 matching lines
- `artifacts/ludo-dz/src/App.tsx:88` — GAME-REACHABLE; chain/cancellation requires context — `const maxWait = new Promise<void>((resolve) => setTimeout(resolve, MAX_SPLASH_MS));`
- `artifacts/ludo-dz/src/App.tsx:93` — GAME-REACHABLE; chain/cancellation requires context — `setTimeout(() => {`
- `artifacts/ludo-dz/src/App.tsx:110` — GAME-REACHABLE; chain/cancellation requires context — `const timer = setTimeout(() => navigate('game'), PREPARING_MATCH_MS);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1553` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(() => onDoneRef.current(), ESCAPE_PUFF_HOLD_MS);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2103` — GAME-REACHABLE; chain/cancellation requires context — `await new Promise<void>(r => setTimeout(r, 95));`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2234` — GAME-REACHABLE; chain/cancellation requires context — `await new Promise<void>(r => setTimeout(r, Math.ceil(SQUASH_MS * 1.6)));`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2238` — GAME-REACHABLE; chain/cancellation requires context — `await new Promise<void>(r => setTimeout(r, INTER_MS));`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2762` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(onDone, 750);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2800` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(onDone, 950);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2878` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(onDone, 4000); // TEMP-DEBUG-VERIFY was 340`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2947` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(onDone, 320);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2987` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(onDone, 340);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5455` — GAME-REACHABLE; chain/cancellation requires context — `setTimeout(() => setHomeImpact(null), 750);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5627` — GAME-REACHABLE; chain/cancellation requires context — `const clear = setTimeout(() => setJustLanded(false), 560);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5632` — GAME-REACHABLE; chain/cancellation requires context — `const failsafe = setTimeout(() => {`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5663` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(() => {`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5968` — GAME-REACHABLE; chain/cancellation requires context — `moveRecoveryTimer.current = setTimeout(() => {`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6009` — GAME-REACHABLE; chain/cancellation requires context — `setTimeout(() => setHomeImpact(null), 750);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6119` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(() => setGame(E.autoPassTurn), passMs);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6128` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(handleRoll, 620 + Math.random() * 320);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6138` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(() => triggerMove(pid), 480);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6154` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(() => triggerMove(pid), 480);`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6162` — GAME-REACHABLE; chain/cancellation requires context — `const t = setTimeout(() => playVoiceLine('turn_reminder', { speaker: humanPlayer }), TURN_REMINDER_IDLE_MS);`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:67` — GAME-REACHABLE; chain/cancellation requires context — `greetTimer1.current = window.setTimeout(() => setGreeting(true), 280);`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:68` — GAME-REACHABLE; chain/cancellation requires context — `greetTimer2.current = window.setTimeout(() => setGreeting(false), 1320);`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:255` — GAME-REACHABLE; chain/cancellation requires context — `setTimeout(() => setBoardStyle(style), 260);`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:256` — GAME-REACHABLE; chain/cancellation requires context — `setTimeout(() => setPendingStyle(null), 480);`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:332` — GAME-REACHABLE; chain/cancellation requires context — `const timer = setTimeout(() => setShowTapPrompt(true), TAP_PROMPT_DELAY_MS);`
- `artifacts/ludo-dz/src/hooks/use-toast.ts:59` — GAME-REACHABLE; chain/cancellation requires context — `const timeout = setTimeout(() => {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2024` — GAME-REACHABLE; chain/cancellation requires context — `bgmSchedulerTimer = setTimeout(() => {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2098` — GAME-REACHABLE; chain/cancellation requires context — `setTimeout(() => {`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1080` — GAME-REACHABLE; chain/cancellation requires context — `replyGapTimer = setTimeout(() => {`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1127` — GAME-REACHABLE; chain/cancellation requires context — `activeWatchdog = setTimeout(onExpire, remainingMs + VOICE_WATCHDOG_GRACE_MS);`
- `artifacts/mockup-sandbox/src/hooks/use-toast.ts:63` — NOT-REACHABLE from game entry; separate tool/app possible; chain/cancellation requires context — `const timeout = setTimeout(() => {`
- `lib/omniroute/src/index.ts:194` — NOT-REACHABLE from game entry; separate tool/app possible; chain/cancellation requires context — `const timeout = setTimeout(() => controller.abort(), config.timeoutMs);`
- `perf-diagnostics/explore.mjs:3` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `let bin=await chromium.executablePath();console.log('bin',bin); let browser=await puppeteer.launch({executablePath:bin,args:[...chromium.args,'--no-sandbox'],headless:true});let page=await browser.newPage(); await page.s`
- `perf-diagnostics/phase3/ab-beacon.mjs:16` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const sleep=ms=>new Promise(r=>setTimeout(r,ms));await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});await sleep(7000);async function click(s){await page.evaluate(s=>{let x=[...document.querySelector`
- `perf-diagnostics/phase3/ab-border.mjs:16` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const sleep=ms=>new Promise(r=>setTimeout(r,ms));await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});await sleep(7000);async function click(s){await page.evaluate(s=>{let x=[...document.querySelector`
- `perf-diagnostics/phase3/ab-combined.mjs:16` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const sleep=ms=>new Promise(r=>setTimeout(r,ms));await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});await sleep(7000);async function click(s){await page.evaluate(s=>{let x=[...document.querySelector`
- `perf-diagnostics/phase3/ab-scan.mjs:16` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const sleep=ms=>new Promise(r=>setTimeout(r,ms));await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});await sleep(7000);async function click(s){await page.evaluate(s=>{let x=[...document.querySelector`
- `perf-diagnostics/phase3/ab-stars.mjs:16` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const sleep=ms=>new Promise(r=>setTimeout(r,ms));await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});await sleep(7000);async function click(s){await page.evaluate(s=>{let x=[...document.querySelector`
- `perf-diagnostics/phase3/bbox-investigation.mjs:4` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const b=await puppeteer.launch({executablePath:await chromium.executablePath(),args:[...args,'--no-sandbox'],headless:true});let result=fs.existsSync('../results/phase4-bbox-investigation.json') ? JSON.parse(fs.readFileS`
- `perf-diagnostics/phase3/smoke.mjs:1` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';import path from 'node:path';process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('libs');let b=await puppeteer`
- `perf-diagnostics/phase3/trace-neon.mjs:16` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const sleep=ms=>new Promise(r=>setTimeout(r,ms));await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});await sleep(7000);async function click(s){await page.evaluate(s=>{let x=[...document.querySelector`
- `perf-diagnostics/phase3/visual-clock-frozen.mjs:4` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('libs');const theme=process.argv[2]||'normal',state=process.argv[3]||'late';let d=JSON.parse(fs.readFileSync('../results/dz.json'));let game`
- `perf-diagnostics/phase3/visual-clock.mjs:4` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('libs');const theme=process.argv[2]||'normal',state=process.argv[3]||'late';let d=JSON.parse(fs.readFileSync('../results/dz.json'));let game`
- `perf-diagnostics/results/timing-context.txt:27` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1080:  replyGapTimer = setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:33` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1127:    activeWatchdog = setTimeout(onExpire, remainingMs + VOICE_WATCHDOG_GRACE_MS);`
- `perf-diagnostics/results/timing-context.txt:73` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/lib/sound-manager.ts:2024:  bgmSchedulerTimer = setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:79` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/lib/sound-manager.ts:2098:  setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:110` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/hooks/use-toast.ts:59:  const timeout = setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:128` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/SettingsScreen.tsx:255:    setTimeout(() => setBoardStyle(style), 260);`
- `perf-diagnostics/results/timing-context.txt:129` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/SettingsScreen.tsx:256:    setTimeout(() => setPendingStyle(null), 480);`
- `perf-diagnostics/results/timing-context.txt:135` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:67:    greetTimer1.current = window.setTimeout(() => setGreeting(true), 280);`
- `perf-diagnostics/results/timing-context.txt:136` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:68:    greetTimer2.current = window.setTimeout(() => setGreeting(false), 1320);`
- `perf-diagnostics/results/timing-context.txt:142` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/SplashScreen.tsx:332:    const timer = setTimeout(() => setShowTapPrompt(true), TAP_PROMPT_DELAY_MS);`
- `perf-diagnostics/results/timing-context.txt:166` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1553:    const t = setTimeout(() => onDoneRef.current(), ESCAPE_PUFF_HOLD_MS);`
- `perf-diagnostics/results/timing-context.txt:172` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2103:        await new Promise<void>(r => setTimeout(r, 95));`
- `perf-diagnostics/results/timing-context.txt:178` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2234:          await new Promise<void>(r => setTimeout(r, Math.ceil(SQUASH_MS * 1.6)));`
- `perf-diagnostics/results/timing-context.txt:182` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2238:          await new Promise<void>(r => setTimeout(r, INTER_MS));`
- `perf-diagnostics/results/timing-context.txt:188` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2762:    const t = setTimeout(onDone, 750);`
- `perf-diagnostics/results/timing-context.txt:194` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2800:    const t = setTimeout(onDone, 950);`
- `perf-diagnostics/results/timing-context.txt:200` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2878:    const t = setTimeout(onDone, 4000); // TEMP-DEBUG-VERIFY was 340`
- `perf-diagnostics/results/timing-context.txt:206` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2947:    const t = setTimeout(onDone, 320);`
- `perf-diagnostics/results/timing-context.txt:212` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2987:    const t = setTimeout(onDone, 340);`
- `perf-diagnostics/results/timing-context.txt:224` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5455:            setTimeout(() => setHomeImpact(null), 750);`
- `perf-diagnostics/results/timing-context.txt:236` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5627:        const clear = setTimeout(() => setJustLanded(false), 560);`
- `perf-diagnostics/results/timing-context.txt:241` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5632:    const failsafe = setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:247` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5663:      const t = setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:253` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5968:    moveRecoveryTimer.current = setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:259` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6009:              setTimeout(() => setHomeImpact(null), 750);`
- `perf-diagnostics/results/timing-context.txt:265` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6119:    const t = setTimeout(() => setGame(E.autoPassTurn), passMs);`
- `perf-diagnostics/results/timing-context.txt:271` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6128:    const t = setTimeout(handleRoll, 620 + Math.random() * 320);`
- `perf-diagnostics/results/timing-context.txt:277` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6138:    const t = setTimeout(() => triggerMove(pid), 480);`
- `perf-diagnostics/results/timing-context.txt:283` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6154:    const t = setTimeout(() => triggerMove(pid), 480);`
- `perf-diagnostics/results/timing-context.txt:289` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6162:    const t = setTimeout(() => playVoiceLine('turn_reminder', { speaker: humanPlayer }), TURN_REMINDER_IDLE_MS);`
- `perf-diagnostics/results/timing-context.txt:295` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/App.tsx:88:    const maxWait = new Promise<void>((resolve) => setTimeout(resolve, MAX_SPLASH_MS));`
- `perf-diagnostics/results/timing-context.txt:300` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/App.tsx:93:      setTimeout(() => {`
- `perf-diagnostics/results/timing-context.txt:306` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `artifacts/ludo-dz/src/App.tsx:110:    const timer = setTimeout(() => navigate('game'), PREPARING_MATCH_MS);`
- `perf-diagnostics/soak.mjs:4` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `const sleep=ms=>new Promise(r=>setTimeout(r,ms));const write=()=>fs.writeFileSync(out,JSON.stringify(data,null,2));`
- `perf-diagnostics/threat-probe.mjs:1` — DIAGNOSTIC, not shipped game; chain/cancellation requires context — `import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';import fs from 'node:fs';import path from 'node:path';process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('lib`
### requestAnimationFrame: 10 matching lines
- `perf-diagnostics/phase3/ab-beacon.mjs:10` — DIAGNOSTIC, not shipped game — `const ra=window.requestAnimationFrame,ca=window.cancelAnimationFrame,ids=new Set();window.requestAnimationFrame=function(cb){d.rafCalls++;let id=ra.call(this,t=>{ids.delete(id);d.rafLive=ids.size;d.rafFired++;cb(t)});ids`
- `perf-diagnostics/phase3/ab-border.mjs:10` — DIAGNOSTIC, not shipped game — `const ra=window.requestAnimationFrame,ca=window.cancelAnimationFrame,ids=new Set();window.requestAnimationFrame=function(cb){d.rafCalls++;let id=ra.call(this,t=>{ids.delete(id);d.rafLive=ids.size;d.rafFired++;cb(t)});ids`
- `perf-diagnostics/phase3/ab-combined.mjs:10` — DIAGNOSTIC, not shipped game — `const ra=window.requestAnimationFrame,ca=window.cancelAnimationFrame,ids=new Set();window.requestAnimationFrame=function(cb){d.rafCalls++;let id=ra.call(this,t=>{ids.delete(id);d.rafLive=ids.size;d.rafFired++;cb(t)});ids`
- `perf-diagnostics/phase3/ab-scan.mjs:10` — DIAGNOSTIC, not shipped game — `const ra=window.requestAnimationFrame,ca=window.cancelAnimationFrame,ids=new Set();window.requestAnimationFrame=function(cb){d.rafCalls++;let id=ra.call(this,t=>{ids.delete(id);d.rafLive=ids.size;d.rafFired++;cb(t)});ids`
- `perf-diagnostics/phase3/ab-stars.mjs:10` — DIAGNOSTIC, not shipped game — `const ra=window.requestAnimationFrame,ca=window.cancelAnimationFrame,ids=new Set();window.requestAnimationFrame=function(cb){d.rafCalls++;let id=ra.call(this,t=>{ids.delete(id);d.rafLive=ids.size;d.rafFired++;cb(t)});ids`
- `perf-diagnostics/phase3/trace-neon.mjs:10` — DIAGNOSTIC, not shipped game — `const ra=window.requestAnimationFrame,ca=window.cancelAnimationFrame,ids=new Set();window.requestAnimationFrame=function(cb){d.rafCalls++;let id=ra.call(this,t=>{ids.delete(id);d.rafLive=ids.size;d.rafFired++;cb(t)});ids`
- `perf-diagnostics/phase3/visual-clock-frozen.mjs:7` — DIAGNOSTIC, not shipped game — `await p.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));let nativeNow=performance.now.bind(performance),nativeRAF=window.requestAnimationFrame.bind(window),nativeCancel=window.cance`
- `perf-diagnostics/phase3/visual-clock.mjs:7` — DIAGNOSTIC, not shipped game — `await p.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));let clock=0,seq=0,q=new Map(),seen=new WeakMap(),capture=false;Object.defineProperty(performance,'now',{value:()=>clock});win`
- `perf-diagnostics/soak.mjs:13` — DIAGNOSTIC, not shipped game — `async function sample(label,seconds=3){await cdp.send('HeapProfiler.collectGarbage');let a=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));let st=await state();let frames=a`
- `perf-diagnostics/threat-probe.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';import fs from 'node:fs';import path from 'node:path';process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('lib`
### repeat: Infinity: 180 matching lines
- `.agents/memory/ludo-corner-mascot-motion.md:26` — CONFIG/DOC/ASSET, no direct JS reachability established; loop declaration, mount/guards require context — `- Joy loops with 'repeat: Infinity, repeatDelay: 0.55' in presentation contexts (sustained celebration); base-life fills the pauses.`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:178` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:185` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 3 }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:192` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 15, repeat: Infinity, ease: "easeInOut", delay: 6 }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:250` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:204` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 13+i*3, repeat: Infinity, ease: 'easeInOut', delay }}>`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:472` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition: { duration: 0.62, repeat: Infinity, ease: 'linear' },`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:876` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:888` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.4, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:941` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.9, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:953` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.9, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:975` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1013` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={paused ? SETTLE_TRANSITION : { duration: 1.5, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1168` — GAME-REACHABLE; loop declaration, mount/guards require context — `: { duration: breath, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1188` — GAME-REACHABLE; loop declaration, mount/guards require context — `: { duration: breath, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1274` — GAME-REACHABLE; loop declaration, mount/guards require context — `: { opacity: [0.32, 0.62, 0.32], transition: { duration: period, repeat: Infinity, ease: 'easeInOut' } }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1295` — GAME-REACHABLE; loop declaration, mount/guards require context — `repeat: Infinity,`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1403` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition: { duration: THREAT_BEACON_S, times: [0, 0.22, 0.44, 0.66, 1], repeat: Infinity, ease: 'easeInOut' },`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1464` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition: { duration: THREAT_EYE_S, times: [0, 0.48, 1], repeat: Infinity, ease: 'easeInOut' },`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1750` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.1, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2276` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition: { duration: READY_FLOAT_S, repeat: Infinity, ease: 'easeInOut' },`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2606` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4143` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 2.8, repeat: Infinity, ease: 'linear', repeatDelay: 1.0 }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4222` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4419` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4428` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4435` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4521` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4548` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4554` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4588` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4595` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4610` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4666` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 0.88, repeat: Infinity, ease: 'easeInOut', delay: i*0.14 }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4888` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={isPaused ? SETTLE_TRANSITION : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5189` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5199` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5214` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.45, repeat: Infinity, ease: 'easeInOut', delay: dot * 0.18 }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5227` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:539` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:588` — GAME-REACHABLE; loop declaration, mount/guards require context — `<motion.div className="relative flex items-center justify-center w-[78px] h-[78px] rounded-3xl" animate={{ boxShadow: ['0 0 18px ${themeColors[previewPlayer]}35', '0 0 34px ${themeColors[previewPlayer]}70', '0 0 18px ${t`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:848` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.5, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:426` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 2.5, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:462` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:478` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.1, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:593` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:718` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:759` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.8, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:839` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:846` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 20, repeat: Infinity, ease: "easeInOut", delay: 3 }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:853` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 13, repeat: Infinity, ease: "easeInOut", delay: 7 }}`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:78` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={reduced ? undefined : { duration: 1.15, repeat: Infinity, ease: 'linear' }}`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:98` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={reduced ? undefined : { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:170` — GAME-REACHABLE; loop declaration, mount/guards require context — `y:      { duration: 3.7, times: [0, 0.38, 0.72, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:171` — GAME-REACHABLE; loop declaration, mount/guards require context — `rotate: { duration: 6.3, times: [0, 0.42, 0.78, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:172` — GAME-REACHABLE; loop declaration, mount/guards require context — `scaleY: { duration: 4.6, times: [0, 0.38, 0.72, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:224` — GAME-REACHABLE; loop declaration, mount/guards require context — `? { duration: 0.62, times: [0, 0.3, 0.55, 0.8, 1], ease: "easeInOut" as const, repeat: Infinity, repeatDelay: 0.55 }`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:229` — GAME-REACHABLE; loop declaration, mount/guards require context — `y:      { duration: 0.38, times: [0, 0.5, 1], repeat: Infinity, repeatDelay: 0.42, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:230` — GAME-REACHABLE; loop declaration, mount/guards require context — `rotate: { duration: 1.9, times: [0, 0.5, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:231` — GAME-REACHABLE; loop declaration, mount/guards require context — `scaleY: { duration: 0.38, times: [0, 0.5, 1], repeat: Infinity, repeatDelay: 0.42, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:234` — GAME-REACHABLE; loop declaration, mount/guards require context — `y:      { duration: 2.8, times: [0, 0.42, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:235` — GAME-REACHABLE; loop declaration, mount/guards require context — `rotate: { duration: 5.6, times: [0, 0.28, 0.62, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:253` — GAME-REACHABLE; loop declaration, mount/guards require context — `? { duration: 0.4, repeat: Infinity, ease: "easeInOut" as const }`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:255` — GAME-REACHABLE; loop declaration, mount/guards require context — `? { duration: 0.5, repeat: Infinity, ease: "easeInOut" as const }`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:256` — GAME-REACHABLE; loop declaration, mount/guards require context — `: { duration: 2.4, repeat: Infinity, ease: "easeInOut" as const };`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:362` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 0.7, delay: s.delay, repeat: Infinity, repeatDelay: 0.9, ease: "easeOut" as const }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:280` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 17, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:289` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 21, repeat: Infinity, ease: "easeInOut", delay: 4 }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:298` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 2 }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:307` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 19, repeat: Infinity, ease: "easeInOut", delay: 7 }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:120` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition: { duration: 11, ease: "linear", repeat: Infinity },`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:156` — GAME-REACHABLE; loop declaration, mount/guards require context — `opacity: { duration: 4.2, repeat: Infinity, ease: "easeInOut" },`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:157` — GAME-REACHABLE; loop declaration, mount/guards require context — `rotate  : { duration: 22, repeat: Infinity, ease: "linear" },`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:241` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={reduced ? {} : { duration: 3.4, repeat: Infinity, ease: "easeInOut", delay }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:273` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: b.dur, repeat: Infinity, delay: b.delay, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:300` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={reduced ? {} : { duration: 1.5, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:515` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={reduced ? {} : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:79` — GAME-REACHABLE; loop declaration, mount/guards require context — `repeat: Infinity, repeatDelay: 0.3,`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:70` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 3, repeat: Infinity, repeatDelay: 2, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:150` — GAME-REACHABLE; loop declaration, mount/guards require context — `: { duration: 6.5, repeat: Infinity, ease: "easeInOut" }`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:197` — GAME-REACHABLE; loop declaration, mount/guards require context — `repeat: Infinity,`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:362` — GAME-REACHABLE; loop declaration, mount/guards require context — `: { duration: 2.6, repeat: Infinity, ease: "easeInOut" }`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:425` — GAME-REACHABLE; loop declaration, mount/guards require context — `: { duration: 1.8, repeat: Infinity }`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:530` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:537` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 20, repeat: Infinity, ease: "easeInOut", delay: 3 }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:544` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 13, repeat: Infinity, ease: "easeInOut", delay: 7 }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:565` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:571` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.35 }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:583` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.35 }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:616` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:641` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:657` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.9, repeat: Infinity, ease: "easeInOut", delay: 0.75 }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:669` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.9, repeat: Infinity, ease: "easeInOut", delay: 0.75 }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:711` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.8, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:783` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.0, repeat: Infinity, ease: "easeInOut" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:804` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 1.1, repeat: Infinity }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:909` — GAME-REACHABLE; loop declaration, mount/guards require context — `transition={{ duration: 2.4 + idx * 0.3, repeat: Infinity, ease: "easeInOut", delay: idx * 0.4 }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:5` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:170:        y:      { duration: 3.7, times: [0, 0.38, 0.72, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:6` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:171:        rotate: { duration: 6.3, times: [0, 0.42, 0.78, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:7` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:172:        scaleY: { duration: 4.6, times: [0, 0.38, 0.72, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:8` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:224:      ? { duration: 0.62, times: [0, 0.3, 0.55, 0.8, 1], ease: "easeInOut" as const, repeat: Infinity, repeatDelay: 0.55 }`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:9` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:229:          y:      { duration: 0.38, times: [0, 0.5, 1], repeat: Infinity, repeatDelay: 0.42, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:10` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:230:          rotate: { duration: 1.9, times: [0, 0.5, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:11` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:231:          scaleY: { duration: 0.38, times: [0, 0.5, 1], repeat: Infinity, repeatDelay: 0.42, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:12` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:234:          y:      { duration: 2.8, times: [0, 0.42, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:13` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:235:          rotate: { duration: 5.6, times: [0, 0.28, 0.62, 1], repeat: Infinity, ease: "easeInOut" as const },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:14` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:253:        ? { duration: 0.4, repeat: Infinity, ease: "easeInOut" as const }`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:15` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:255:          ? { duration: 0.5, repeat: Infinity, ease: "easeInOut" as const }`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:16` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:256:          : { duration: 2.4, repeat: Infinity, ease: "easeInOut" as const };`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:17` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/MascotCharacter.tsx:362:                    transition={{ duration: 0.7, delay: s.delay, repeat: Infinity, repeatDelay: 0.9, ease: "easeOut" as const }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:18` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/VictoryScreen.tsx:79:            repeat: Infinity, repeatDelay: 0.3,`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:19` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:204:          transition={{ duration: 13+i*3, repeat: Infinity, ease: 'easeInOut', delay }}>`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:20` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:472:      transition: { duration: 0.62, repeat: Infinity, ease: 'linear' },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:23` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:876:          transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:24` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:888:          transition={{ duration: 1.4, repeat: Infinity }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:25` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:941:          transition={{ duration: 1.9, repeat: Infinity }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:26` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:953:          transition={{ duration: 1.9, repeat: Infinity }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:27` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:975:            transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:28` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1013:            transition={paused ? SETTLE_TRANSITION : { duration: 1.5, repeat: Infinity }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:29` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1168:                : { duration: breath, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:30` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1188:                : { duration: breath, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:31` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1274:          : { opacity: [0.32, 0.62, 0.32], transition: { duration: period, repeat: Infinity, ease: 'easeInOut' } }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:32` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1295:              repeat: Infinity,`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:33` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1403:                transition: { duration: THREAT_BEACON_S, times: [0, 0.22, 0.44, 0.66, 1], repeat: Infinity, ease: 'easeInOut' },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:34` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1464:                transition: { duration: THREAT_EYE_S, times: [0, 0.48, 1], repeat: Infinity, ease: 'easeInOut' },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:36` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1750:          transition={{ duration: 1.1, repeat: Infinity }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:37` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2276:        transition: { duration: READY_FLOAT_S, repeat: Infinity, ease: 'easeInOut' },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:38` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2606:                transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:39` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4143:                transition={isPaused ? SETTLE_TRANSITION : { duration: 2.8, repeat: Infinity, ease: 'linear', repeatDelay: 1.0 }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:40` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4222:                    transition={isPaused ? SETTLE_TRANSITION : { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:41` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4419:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:42` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4428:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:43` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4435:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:44` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4521:                        transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:45` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4548:                          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:46` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4554:                          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:47` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4588:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:48` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4595:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:49` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4610:                      transition={isPaused ? SETTLE_TRANSITION : { duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:50` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4666:          transition={isPaused ? SETTLE_TRANSITION : { duration: 0.88, repeat: Infinity, ease: 'easeInOut', delay: i*0.14 }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:51` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:4888:          transition={isPaused ? SETTLE_TRANSITION : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:52` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5189:          transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:53` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5199:          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:54` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5214:            transition={{ duration: 1.45, repeat: Infinity, ease: 'easeInOut', delay: dot * 0.18 }}`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:55` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5227:              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/phase3c-always-on-inventory.md:3` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `Prior sequential read: GameBoardScreen.tsx lines 1–800 (Phase 3), 801–1200 (Phase 3C). Full file and imports are NOT yet read. Counts per theme/state, hidden/offscreen behavior and rerender restart behavior are unknown u`
- `perf-diagnostics/results/repeat-context.txt:4` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `204:          transition={{ duration: 13+i*3, repeat: Infinity, ease: 'easeInOut', delay }}>`
- `perf-diagnostics/results/repeat-context.txt:12` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `472:      transition: { duration: 0.62, repeat: Infinity, ease: 'linear' },`
- `perf-diagnostics/results/repeat-context.txt:20` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `876:          transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}`
- `perf-diagnostics/results/repeat-context.txt:28` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `888:          transition={{ duration: 1.4, repeat: Infinity }}`
- `perf-diagnostics/results/repeat-context.txt:36` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `941:          transition={{ duration: 1.9, repeat: Infinity }}`
- `perf-diagnostics/results/repeat-context.txt:44` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `953:          transition={{ duration: 1.9, repeat: Infinity }}`
- `perf-diagnostics/results/repeat-context.txt:52` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `975:            transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}`
- `perf-diagnostics/results/repeat-context.txt:60` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1013:            transition={paused ? SETTLE_TRANSITION : { duration: 1.5, repeat: Infinity }}`
- `perf-diagnostics/results/repeat-context.txt:68` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1168:                : { duration: breath, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:76` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1188:                : { duration: breath, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:84` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1274:          : { opacity: [0.32, 0.62, 0.32], transition: { duration: period, repeat: Infinity, ease: 'easeInOut' } }}`
- `perf-diagnostics/results/repeat-context.txt:92` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1295:              repeat: Infinity,`
- `perf-diagnostics/results/repeat-context.txt:100` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1403:                transition: { duration: THREAT_BEACON_S, times: [0, 0.22, 0.44, 0.66, 1], repeat: Infinity, ease: 'easeInOut' },`
- `perf-diagnostics/results/repeat-context.txt:108` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1464:                transition: { duration: THREAT_EYE_S, times: [0, 0.48, 1], repeat: Infinity, ease: 'easeInOut' },`
- `perf-diagnostics/results/repeat-context.txt:116` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `1750:          transition={{ duration: 1.1, repeat: Infinity }}`
- `perf-diagnostics/results/repeat-context.txt:124` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `2276:        transition: { duration: READY_FLOAT_S, repeat: Infinity, ease: 'easeInOut' },`
- `perf-diagnostics/results/repeat-context.txt:132` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `2606:                transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:140` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4143:                transition={isPaused ? SETTLE_TRANSITION : { duration: 2.8, repeat: Infinity, ease: 'linear', repeatDelay: 1.0 }}`
- `perf-diagnostics/results/repeat-context.txt:148` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4222:                    transition={isPaused ? SETTLE_TRANSITION : { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:156` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4419:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:164` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4428:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:171` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4435:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:179` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4521:                        transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/results/repeat-context.txt:187` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4548:                          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/results/repeat-context.txt:193` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4554:                          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/results/repeat-context.txt:201` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4588:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/results/repeat-context.txt:208` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4595:                        transition={isPaused ? SETTLE_TRANSITION : { duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/results/repeat-context.txt:216` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4610:                      transition={isPaused ? SETTLE_TRANSITION : { duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}`
- `perf-diagnostics/results/repeat-context.txt:224` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4666:          transition={isPaused ? SETTLE_TRANSITION : { duration: 0.88, repeat: Infinity, ease: 'easeInOut', delay: i*0.14 }}`
- `perf-diagnostics/results/repeat-context.txt:232` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `4888:          transition={isPaused ? SETTLE_TRANSITION : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:240` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `5189:          transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}`
- `perf-diagnostics/results/repeat-context.txt:248` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `5199:          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}`
- `perf-diagnostics/results/repeat-context.txt:256` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `5214:            transition={{ duration: 1.45, repeat: Infinity, ease: 'easeInOut', delay: dot * 0.18 }}`
- `perf-diagnostics/results/repeat-context.txt:264` — DIAGNOSTIC, not shipped game; loop declaration, mount/guards require context — `5227:              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}`
### <animate: 0 matching lines
### animateTransform: 0 matching lines
### @keyframes: 5 matching lines
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:385` — GAME-REACHABLE — `@keyframes ludoSplashGoldShimmer {`
- `cordova/res/splash/ludo-dz-splash.svg:67` — PACKAGING/BUILD or resource; not proof of runtime — `@keyframes drawLine {`
- `cordova/res/splash/ludo-dz-splash.svg:71` — PACKAGING/BUILD or resource; not proof of runtime — `@keyframes pop {`
- `cordova/res/splash/ludo-dz-splash.svg:76` — PACKAGING/BUILD or resource; not proof of runtime — `@keyframes fadeUp {`
- `perf-diagnostics/results/timing-context.txt:148` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/SplashScreen.tsx:385:              @keyframes ludoSplashGoldShimmer {`
### animation:: 4 matching lines
- `artifacts/ludo-dz/src/lib/sound-manager.ts:737` — GAME-REACHABLE — `// Sample outlasts the roll animation: speed it up (capped) so the whole`
- `cordova/res/splash/ludo-dz-splash.svg:25` — PACKAGING/BUILD or resource; not proof of runtime — `animation: drawLine 760ms cubic-bezier(.22,.8,.24,1) forwards;`
- `cordova/res/splash/ludo-dz-splash.svg:49` — PACKAGING/BUILD or resource; not proof of runtime — `animation: pop 360ms cubic-bezier(.2,.9,.2,1.25) forwards;`
- `cordova/res/splash/ludo-dz-splash.svg:64` — PACKAGING/BUILD or resource; not proof of runtime — `animation: fadeUp 420ms ease-out 760ms forwards;`
### backdrop-filter: 20 matching lines
- `.agents/memory/ludo-board-layout.md:28` — CONFIG/DOC/ASSET, no direct JS reachability established — `2. **'backdropFilter: isActive ? 'blur(10px)' : 'none''** — backdrop blur on inactive panels blurs the board SVG content showing through them. Must be disabled for inactive panels.`
- `.agents/memory/ludo-splash-screen-churn.md:8` — CONFIG/DOC/ASSET, no direct JS reachability established — `**CSS 3D confirmed viable in this stack:** the "Destiny Die" tumble was verified via live 'Screenshot(appPreview)' to render genuine perspective foreshortening (two faces meeting at a visibly receding edge, not a flat ca`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:212` — GAME-REACHABLE — `backdropFilter: "blur(8px)",`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:330` — GAME-REACHABLE — `backdropFilter: "blur(18px) saturate(1.2)",`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:820` — GAME-REACHABLE — `backdropFilter: (isClassic || isDz || isNormal) ? 'none' : 'blur(10px)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5050` — GAME-REACHABLE — `style={{ backdropFilter: 'blur(18px)', background: 'rgba(3,11,22,0.85)' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5166` — GAME-REACHABLE — `backdropFilter: 'blur(22px) saturate(1.25)',`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:491` — GAME-REACHABLE — `style={{ background: "rgba(4,6,20,0.72)", backdropFilter: "blur(8px)" }}`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:923` — GAME-REACHABLE — `style={{ background: "rgba(4,6,20,0.72)", backdropFilter: "blur(6px)", borderRadius: "28px 28px 0 0" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:445` — GAME-REACHABLE — `backdropFilter: "blur(6px)",`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:576` — GAME-REACHABLE — `backdropFilter: "blur(6px)",`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:662` — GAME-REACHABLE — `style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(5px)" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:874` — GAME-REACHABLE — `backdropFilter: "blur(8px)",`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:116` — GAME-REACHABLE — `style={{ backdropFilter: isCurtain ? 'blur(14px)' : 'blur(5px)', background: theme.scrim }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:328` — GAME-REACHABLE — `backdropFilter: "blur(8px)",`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:246` — GAME-REACHABLE — `style={{ backdropFilter: 'blur(16px)', background: theme.scrim }}>`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:166` — GAME-REACHABLE — `backdropFilter: "blur(10px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:260` — GAME-REACHABLE — `backdropFilter: "blur(0.75px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:295` — GAME-REACHABLE — `style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(5px)" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:888` — GAME-REACHABLE — `backdropFilter: "blur(6px)",`
### filter:: 30 matching lines
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:319` — GAME-REACHABLE — `initial={{ opacity: 0, y: 18, scale: 0.94, rotate: dir === "rtl" ? -2.5 : 2.5, filter: "blur(6px)" }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:320` — GAME-REACHABLE — `animate={{ opacity: 1, y: 0, scale: 1, rotate: 0, filter: "blur(0px)" }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:321` — GAME-REACHABLE — `exit={{ opacity: 0, y: -16, scale: 0.96, rotate: dir === "rtl" ? 2 : -2, filter: "blur(5px)" }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:717` — GAME-REACHABLE — `filter: isClassic ? 'none' : isDz ? (isActive ? 'drop-shadow(0 0 3px ${DZ.BORDER_GOLD}90)' : 'none') : isNormal ? 'none' : (isActive ? 'drop-shadow(0 0 3px ${neon})' : 'none'),`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5193` — GAME-REACHABLE — `filter: 'blur(0.2px)', opacity: 0.82,`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:664` — GAME-REACHABLE — `? { filter: ['drop-shadow(0 0 5px ${r.neon}55)', 'drop-shadow(0 0 12px ${r.neon}88)', 'drop-shadow(0 0 5px ${r.neon}55)'] }`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:665` — GAME-REACHABLE — `: { filter: "none" }`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:92` — GAME-REACHABLE — `style={{ filter: 'drop-shadow(0 0 6px ${theme.glow})' }}`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:100` — GAME-REACHABLE — `<Dices size={Math.round(size * 0.36)} color={theme.icon} style={{ filter: 'drop-shadow(0 0 8px ${theme.glow})' }} />`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:122` — GAME-REACHABLE — `filter: sadFilter,`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:240` — GAME-REACHABLE — `? { filter: glowFilter(glowStrength) }`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:242` — GAME-REACHABLE — `? { filter: glowFilter(0.3) }`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:244` — GAME-REACHABLE — `? { filter: [glowFilter(0.7), glowFilter(1), glowFilter(0.7)] }`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:246` — GAME-REACHABLE — `? { filter: [glowFilter(0.5), glowFilter(0.85), glowFilter(0.5)] }`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:247` — GAME-REACHABLE — `: { filter: [glowFilter(0.3), glowFilter(0.6), glowFilter(0.3)] };`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:316` — GAME-REACHABLE — `filter: glowFilter(glowStrength),`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:148` — GAME-REACHABLE — `filter: "blur(52px) saturate(1.4)", willChange: "transform, opacity",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:239` — GAME-REACHABLE — `style={{ position: "absolute", inset: 0, ...BRACKET_BORDER[corner](color), filter: 'drop-shadow(0 0 6px ${color})' }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:270` — GAME-REACHABLE — `filter: "blur(1px)", pointerEvents: "none",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:349` — GAME-REACHABLE — `exit={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:410` — GAME-REACHABLE — `filter       : gold`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:73` — GAME-REACHABLE — `filter: shape === 'petal' ? 'blur(1px)' : shape === 'spark' ? 'drop-shadow(0 0 4px ${p.color})' : undefined,`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:277` — GAME-REACHABLE — `style={{ filter: 'drop-shadow(0 0 6px ${theme.gold})' }} />`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:168` — GAME-REACHABLE — `filter: "blur(0.45px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:370` — GAME-REACHABLE — `filter: 'drop-shadow(0 0 8px ${LEADERBOARD_NEON}90)',`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:577` — GAME-REACHABLE — `filter: [`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:635` — GAME-REACHABLE — `filter: [`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:663` — GAME-REACHABLE — `filter: [`
- `artifacts/ludo-dz/src/index.css:128` — GAME-REACHABLE — `filter: drop-shadow(0px 8px 4px rgba(0,0,0,0.4));`
- `perf-diagnostics/soak.mjs:15` — DIAGNOSTIC, not shipped game — `await sample('early-idle-60s',60);await profile('early');await sample('filter-control-before',10);await page.addStyleTag({content:'svg * { filter: none !important; }'});await sleep(1000);await sample('filters-disabled-di`
### drop-shadow: 27 matching lines
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:265` — GAME-REACHABLE — `<img src={logoPath} alt={t.logoAlt} className="relative z-10 h-full w-full object-contain drop-shadow-[0_0_18px_rgba(30,144,255,0.55)]" />`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:340` — GAME-REACHABLE — `<activeFeature.Icon className="h-6 w-6 drop-shadow-[0_0_10px_rgba(255,255,255,0.22)]" style={{ color: activeFeature.neon }} aria-hidden="true" />`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:717` — GAME-REACHABLE — `filter: isClassic ? 'none' : isDz ? (isActive ? 'drop-shadow(0 0 3px ${DZ.BORDER_GOLD}90)' : 'none') : isNormal ? 'none' : (isActive ? 'drop-shadow(0 0 3px ${neon})' : 'none'),`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:664` — GAME-REACHABLE — `? { filter: ['drop-shadow(0 0 5px ${r.neon}55)', 'drop-shadow(0 0 12px ${r.neon}88)', 'drop-shadow(0 0 5px ${r.neon}55)'] }`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:92` — GAME-REACHABLE — `style={{ filter: 'drop-shadow(0 0 6px ${theme.glow})' }}`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:100` — GAME-REACHABLE — `<Dices size={Math.round(size * 0.36)} color={theme.icon} style={{ filter: 'drop-shadow(0 0 8px ${theme.glow})' }} />`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:42` — GAME-REACHABLE — `/** Board-theme glow treatment (classic drop-shadow halo, DZ gold, neon).`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:93` — GAME-REACHABLE — `? 'drop-shadow(0 4px 10px rgba(0,0,0,0.55)) drop-shadow(0 0 ${Math.round(4 + t * 12)}px ${glow}${Math.round(t * 70).toString(16).padStart(2, "0")})'`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:95` — GAME-REACHABLE — `? 'drop-shadow(0 4px 10px rgba(0,0,0,0.55)) drop-shadow(0 0 ${Math.round(3 + t * 12)}px ${glow}${Math.round(t * 90).toString(16).padStart(2, "0")})'`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:96` — GAME-REACHABLE — `: 'drop-shadow(0 0 ${Math.round(3 + t * 12)}px ${glow}${Math.round(t * 130).toString(16).padStart(2, "0")}) drop-shadow(0 4px 10px rgba(0,0,0,0.5))';`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:239` — GAME-REACHABLE — `style={{ position: "absolute", inset: 0, ...BRACKET_BORDER[corner](color), filter: 'drop-shadow(0 0 6px ${color})' }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:411` — GAME-REACHABLE — `? "drop-shadow(0 3px 16px rgba(255,180,40,0.95)) drop-shadow(0 0 22px rgba(255,220,120,0.5))"`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:73` — GAME-REACHABLE — `filter: shape === 'petal' ? 'blur(1px)' : shape === 'spark' ? 'drop-shadow(0 0 4px ${p.color})' : undefined,`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:277` — GAME-REACHABLE — `style={{ filter: 'drop-shadow(0 0 6px ${theme.gold})' }} />`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:370` — GAME-REACHABLE — `filter: 'drop-shadow(0 0 8px ${LEADERBOARD_NEON}90)',`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:578` — GAME-REACHABLE — `"drop-shadow(0 0 10px rgba(0,165,80,0.38)) drop-shadow(0 6px 14px rgba(0,0,0,0.60))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:579` — GAME-REACHABLE — `"drop-shadow(0 0 22px rgba(0,165,80,0.68)) drop-shadow(0 6px 14px rgba(0,0,0,0.60))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:580` — GAME-REACHABLE — `"drop-shadow(0 0 10px rgba(0,165,80,0.38)) drop-shadow(0 6px 14px rgba(0,0,0,0.60))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:636` — GAME-REACHABLE — `"drop-shadow(0 0 10px rgba(30,144,255,0.45)) drop-shadow(0 4px 20px rgba(0,0,0,0.70))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:637` — GAME-REACHABLE — `"drop-shadow(0 0 22px rgba(30,144,255,0.70)) drop-shadow(0 4px 20px rgba(0,0,0,0.70))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:638` — GAME-REACHABLE — `"drop-shadow(0 0 10px rgba(30,144,255,0.45)) drop-shadow(0 4px 20px rgba(0,0,0,0.70))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:664` — GAME-REACHABLE — `"drop-shadow(0 0 10px rgba(0,165,80,0.38)) drop-shadow(0 6px 14px rgba(0,0,0,0.60))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:665` — GAME-REACHABLE — `"drop-shadow(0 0 22px rgba(0,165,80,0.68)) drop-shadow(0 6px 14px rgba(0,0,0,0.60))",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:666` — GAME-REACHABLE — `"drop-shadow(0 0 10px rgba(0,165,80,0.38)) drop-shadow(0 6px 14px rgba(0,0,0,0.60))",`
- `artifacts/ludo-dz/src/index.css:127` — GAME-REACHABLE — `.drop-shadow-title {`
- `artifacts/ludo-dz/src/index.css:128` — GAME-REACHABLE — `filter: drop-shadow(0px 8px 4px rgba(0,0,0,0.4));`
- `attached_assets/Pasted-NEW-CODE-IMPLEMENTATION-REQUEST-FRESH-VISUAL-CONCEPT-RE_1785886789409.txt:17` — NOT-REACHABLE from game entry; separate tool/app possible — `- The 4 corner pawns (Red, Green, Blue, Yellow) must return. They are essential to the game's identity. Render them with a frosted glassmorphism effect and a clear, bright neon drop-shadow matching their respective color`
### blur(: 32 matching lines
- `.agents/memory/ludo-board-layout.md:28` — CONFIG/DOC/ASSET, no direct JS reachability established — `2. **'backdropFilter: isActive ? 'blur(10px)' : 'none''** — backdrop blur on inactive panels blurs the board SVG content showing through them. Must be disabled for inactive panels.`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:212` — GAME-REACHABLE — `backdropFilter: "blur(8px)",`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:319` — GAME-REACHABLE — `initial={{ opacity: 0, y: 18, scale: 0.94, rotate: dir === "rtl" ? -2.5 : 2.5, filter: "blur(6px)" }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:320` — GAME-REACHABLE — `animate={{ opacity: 1, y: 0, scale: 1, rotate: 0, filter: "blur(0px)" }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:321` — GAME-REACHABLE — `exit={{ opacity: 0, y: -16, scale: 0.96, rotate: dir === "rtl" ? 2 : -2, filter: "blur(5px)" }}`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:330` — GAME-REACHABLE — `backdropFilter: "blur(18px) saturate(1.2)",`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:820` — GAME-REACHABLE — `backdropFilter: (isClassic || isDz || isNormal) ? 'none' : 'blur(10px)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:821` — GAME-REACHABLE — `WebkitBackdropFilter: (isClassic || isDz || isNormal) ? 'none' : 'blur(10px)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5050` — GAME-REACHABLE — `style={{ backdropFilter: 'blur(18px)', background: 'rgba(3,11,22,0.85)' }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5166` — GAME-REACHABLE — `backdropFilter: 'blur(22px) saturate(1.25)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5193` — GAME-REACHABLE — `filter: 'blur(0.2px)', opacity: 0.82,`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:491` — GAME-REACHABLE — `style={{ background: "rgba(4,6,20,0.72)", backdropFilter: "blur(8px)" }}`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:923` — GAME-REACHABLE — `style={{ background: "rgba(4,6,20,0.72)", backdropFilter: "blur(6px)", borderRadius: "28px 28px 0 0" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:445` — GAME-REACHABLE — `backdropFilter: "blur(6px)",`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:576` — GAME-REACHABLE — `backdropFilter: "blur(6px)",`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:662` — GAME-REACHABLE — `style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(5px)" }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:874` — GAME-REACHABLE — `backdropFilter: "blur(8px)",`
- `artifacts/ludo-dz/src/components/LoadingOverlay.tsx:116` — GAME-REACHABLE — `style={{ backdropFilter: isCurtain ? 'blur(14px)' : 'blur(5px)', background: theme.scrim }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:328` — GAME-REACHABLE — `backdropFilter: "blur(8px)",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:148` — GAME-REACHABLE — `filter: "blur(52px) saturate(1.4)", willChange: "transform, opacity",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:270` — GAME-REACHABLE — `filter: "blur(1px)", pointerEvents: "none",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:349` — GAME-REACHABLE — `exit={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:73` — GAME-REACHABLE — `filter: shape === 'petal' ? 'blur(1px)' : shape === 'spark' ? 'drop-shadow(0 0 4px ${p.color})' : undefined,`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:246` — GAME-REACHABLE — `style={{ backdropFilter: 'blur(16px)', background: theme.scrim }}>`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:166` — GAME-REACHABLE — `backdropFilter: "blur(10px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:167` — GAME-REACHABLE — `WebkitBackdropFilter: "blur(10px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:168` — GAME-REACHABLE — `filter: "blur(0.45px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:260` — GAME-REACHABLE — `backdropFilter: "blur(0.75px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:261` — GAME-REACHABLE — `WebkitBackdropFilter: "blur(0.75px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:295` — GAME-REACHABLE — `style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(5px)" }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:888` — GAME-REACHABLE — `backdropFilter: "blur(6px)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:889` — GAME-REACHABLE — `WebkitBackdropFilter: "blur(6px)",`
### box-shadow: 133 matching lines
- `.agents/memory/MEMORY.md:18` — CONFIG/DOC/ASSET, no direct JS reachability established — `- [Ludo DZ board frame shadow](ludo-board-frame-shadow.md) — DZ/Neon used to run an infinite 2.6s box-shadow loop on the board wrapper; static now, with measured before/after.`
- `.agents/memory/ludo-board-frame-shadow.md:3` — CONFIG/DOC/ASSET, no direct JS reachability established — `description: The animated board-wrapper box-shadow that DZ and Neon used to run, why it was expensive, and the measured before/after of replacing it with the static shadow Classic/Normal already used.`
- `.agents/memory/ludo-board-layout.md:32` — CONFIG/DOC/ASSET, no direct JS reachability established — `4. **Board 'boxShadow' animation** — 2.6s Framer Motion loop cycling between dim and bright phases. Screenshots may capture either phase; this is expected animation behavior, not a bug.`
- `.agents/memory/ludo-dice-glow-measurements.md:27` — CONFIG/DOC/ASSET, no direct JS reachability established — `corner-panel box-shadow loop, the tumble's animated 'scale', the tumble itself`
- `.agents/memory/sandbox-headless-chromium.md:43` — CONFIG/DOC/ASSET, no direct JS reachability established — `Runtime probes that paid off: 'getComputedStyle(el).transform' matrix → translateY/rotate/scale; bounding-rect intersection with the clip window → visible fraction; 'page.emulateMediaFeatures([{name:'prefers-reduced-moti`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:241` — GAME-REACHABLE — `boxShadow: pulseShadow,`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:244` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:298` — GAME-REACHABLE — `boxShadow: '0 10px 22px rgba(0,0,0,0.36), 0 0 18px ${neon}1f, inset 0 1px 0 rgba(255,255,255,0.14)',`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:302` — GAME-REACHABLE — `<div className="relative grid h-11 w-11 place-items-center rounded-2xl" style={{ background: 'linear-gradient(145deg, ${neon}2e, rgba(255,255,255,0.08))', boxShadow: '0 0 16px ${neon}32' }}>`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:329` — GAME-REACHABLE — `boxShadow: '0 14px 28px rgba(0,0,0,0.46), 0 0 24px ${activeFeature.neon}24, inset 0 1px 0 rgba(255,255,255,0.17)',`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:338` — GAME-REACHABLE — `<div className="relative grid h-[52px] w-[52px] place-items-center rounded-[18px]" style={{ background: 'linear-gradient(145deg, ${activeFeature.neon}32, rgba(255,255,255,0.08))', boxShadow: '0 0 20px ${activeFeature.neo`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:339` — GAME-REACHABLE — `<span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border border-white/25" style={{ background: activeFeature.neon, boxShadow: '0 0 14px ${activeFeature.neon}' }} />`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:371` — GAME-REACHABLE — `boxShadow: activeFeatureIndex === index ? '0 0 12px ${neon}' : undefined,`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:385` — GAME-REACHABLE — `boxShadow: "0 8px 28px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.05)",`
- `artifacts/ludo-dz/src/components/AboutScreen.tsx:423` — GAME-REACHABLE — `boxShadow: "0 8px 28px rgba(0,0,0,0.48), 0 0 20px rgba(30,144,255,0.18)",`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:733` — GAME-REACHABLE — `boxShadow: isActive`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:743` — GAME-REACHABLE — `boxShadow: isActive`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:753` — GAME-REACHABLE — `boxShadow: isActive`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:759` — GAME-REACHABLE — `boxShadow: isActive`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:773` — GAME-REACHABLE — `boxShadow: SETTLE_TRANSITION,`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:779` — GAME-REACHABLE — `boxShadow: { duration: 0.3 },`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:785` — GAME-REACHABLE — `boxShadow: { duration: isActive ? 1.6 : 0.3, repeat: isActive ? Infinity : 0, ease: 'easeInOut' },`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:790` — GAME-REACHABLE — `boxShadow: { duration: 1.8, repeat: isActive ? Infinity : 0, ease: 'easeInOut' },`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:972` — GAME-REACHABLE — `? { boxShadow: '0 0 3px ${neon}80' }`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:973` — GAME-REACHABLE — `: { boxShadow: ['0 0 3px ${neon}80', '0 0 10px ${neon}', '0 0 3px ${neon}80'] })`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:980` — GAME-REACHABLE — `boxShadow: isClassic ? '0 0 0 1px rgba(160,120,32,0.42)' : isNormal ? '0 0 0 1px rgba(58,58,58,0.28)' : undefined,`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1072` — GAME-REACHABLE — `boxShadow: (isClassic || isDz || isNormal)`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1178` — GAME-REACHABLE — `? { boxShadow: '0 0 0 2px ${ringColor}99, 0 0 ${near}px ${ringColor}aa, 0 0 ${far}px ${ringColor}55' }`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1180` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1698` — GAME-REACHABLE — `boxShadow: '0 0 3px ${color}55',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1724` — GAME-REACHABLE — `boxShadow: isClassic`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1763` — GAME-REACHABLE — `boxShadow: isClassic ? 'none' : '0 0 4px ${neon}80',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1790` — GAME-REACHABLE — `boxShadow: (!isClassic && st === 'done') ? '0 0 4px ${neon}' : 'none',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1816` — GAME-REACHABLE — `boxShadow: '0 2px 8px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.85)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:1866` — GAME-REACHABLE — `boxShadow: isActive ? '0 0 0 1px rgba(160,120,32,0.42)' : 'none',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5184` — GAME-REACHABLE — `boxShadow: '0 30px 90px rgba(0,0,0,0.68), 0 0 42px rgba(255,199,44,0.16), inset 0 1px 0 rgba(255,255,255,0.18)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5204` — GAME-REACHABLE — `boxShadow: '0 12px 30px rgba(255,183,0,0.42), inset 0 2px 0 rgba(255,255,255,0.68)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5217` — GAME-REACHABLE — `background: '#FFE76B', boxShadow: '0 0 16px rgba(255,231,107,0.85)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:5261` — GAME-REACHABLE — `boxShadow: '0 14px 30px rgba(255,184,0,0.32), inset 0 2px 0 rgba(255,255,255,0.58)',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6380` — GAME-REACHABLE — `animate={{ boxShadow: boardShadow }}`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:6389` — GAME-REACHABLE — `boxShadow: (isClassic || isDz)`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:305` — GAME-REACHABLE — `boxShadow: value ? '0 0 14px ${neon}55' : "none",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:306` — GAME-REACHABLE — `transition: "background 0.22s, border-color 0.22s, box-shadow 0.22s",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:320` — GAME-REACHABLE — `boxShadow: value ? '0 2px 8px ${neon}70' : "none",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:389` — GAME-REACHABLE — `boxShadow: active ? '0 0 12px ${accent}40' : "none",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:391` — GAME-REACHABLE — `transition: "background 0.20s ease, border-color 0.20s ease, box-shadow 0.20s ease, opacity 0.20s ease",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:407` — GAME-REACHABLE — `boxShadow: '0 0 7px ${accent}90',`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:505` — GAME-REACHABLE — `boxShadow:`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:537` — GAME-REACHABLE — `boxShadow: ['0 0 10px ${mode.neon}35', '0 0 20px ${mode.neon}60', '0 0 10px ${mode.neon}35'],`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:585` — GAME-REACHABLE — `<div className="relative overflow-hidden rounded-3xl px-5 pt-5 pb-4 mb-5" style={{ background: 'linear-gradient(145deg, ${mode.neon}18 0%, rgba(7,10,34,0.72) 58%, rgba(4,7,22,0.88) 100%)', border: '1px solid ${mode.neon}`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:588` — GAME-REACHABLE — `<motion.div className="relative flex items-center justify-center w-[78px] h-[78px] rounded-3xl" animate={{ boxShadow: ['0 0 18px ${themeColors[previewPlayer]}35', '0 0 34px ${themeColors[previewPlayer]}70', '0 0 18px ${t`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:604` — GAME-REACHABLE — `{themeColors.map((color, index) => { const active = humanColor === index; const unavailable = resolvedExcludedColor === index; return <motion.button key={color} disabled={unavailable} onClick={() => { playSelection(); se`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:612` — GAME-REACHABLE — `{themeColors.map((color, index) => { const active = resolvedExcludedColor === index; const unavailable = showHumanColor && humanColor === index; return <motion.button key={'exclude-${color}'} disabled={unavailable} onCli`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:616` — GAME-REACHABLE — `<motion.button whileHover={{ scale: 1.018, y: -2 }} whileTap={{ scale: 0.978 }} onClick={() => { playStartPress(); onStart({ rule: mode.id === "teamup" ? "teamup" : rule, players: mode.id === "teamup" ? 4 : players, mode`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:636` — GAME-REACHABLE — `boxShadow: active`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:639` — GAME-REACHABLE — `transition: "box-shadow 0.22s ease, background 0.22s ease",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:688` — GAME-REACHABLE — `style={{ background: r.neon, boxShadow: '0 0 6px ${r.neon}' }}`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:712` — GAME-REACHABLE — `boxShadow: '0 0 22px ${mode.neon}1a, inset 0 1px 0 rgba(255,255,255,0.06)',`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:777` — GAME-REACHABLE — `boxShadow: active ? '0 0 22px ${mode.neon}40, inset 0 1px 0 rgba(255,255,255,0.08)' : "none",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:835` — GAME-REACHABLE — `boxShadow: '0 8px 28px rgba(0,0,0,0.50), 0 0 24px ${mode.neon}30',`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:888` — GAME-REACHABLE — `boxShadow: "0 8px 28px rgba(0,0,0,0.50)",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:934` — GAME-REACHABLE — `boxShadow: "0 24px 64px rgba(0,0,0,0.80), 0 0 0 1px rgba(255,255,255,0.09)",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:972` — GAME-REACHABLE — `boxShadow: teamAttack ? '0 0 20px ${RULES[2].neon}1a' : "none",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:973` — GAME-REACHABLE — `transition: "border-color 0.22s, box-shadow 0.22s",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:1001` — GAME-REACHABLE — `boxShadow: turnPass ? '0 0 20px ${RULES[2].neon}1a' : "none",`
- `artifacts/ludo-dz/src/components/GameConfigOverlay.tsx:1002` — GAME-REACHABLE — `transition: "border-color 0.22s, box-shadow 0.22s",`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:410` — GAME-REACHABLE — `boxShadow: '0 8px 32px rgba(0,0,0,0.55), 0 0 0 1px ${mode.neon}40, inset 0 1px 0 rgba(255,255,255,0.07)',`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:459` — GAME-REACHABLE — `boxShadow: '0 0 22px ${mode.neon}40',`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:461` — GAME-REACHABLE — `animate={{ boxShadow: ['0 0 18px ${mode.neon}38', '0 0 30px ${mode.neon}55', '0 0 18px ${mode.neon}38'] }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:552` — GAME-REACHABLE — `boxShadow: '0 6px 24px rgba(0,0,0,0.50), 0 0 0 1px ${mode.neon}38, inset 0 1px 0 rgba(255,255,255,0.06)',`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:590` — GAME-REACHABLE — `boxShadow: '0 0 16px ${mode.neon}35',`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:592` — GAME-REACHABLE — `animate={{ boxShadow: ['0 0 12px ${mode.neon}30', '0 0 22px ${mode.neon}50', '0 0 12px ${mode.neon}30'] }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:675` — GAME-REACHABLE — `boxShadow: '0 24px 64px rgba(0,0,0,0.72), 0 0 0 1px ${mode.neon}40',`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:712` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:758` — GAME-REACHABLE — `animate={{ boxShadow: ['0 0 5px ${mode.neon}', '0 0 12px ${mode.neon}', '0 0 5px ${mode.neon}'] }}`
- `artifacts/ludo-dz/src/components/GameModeScreen.tsx:785` — GAME-REACHABLE — `boxShadow: '0 0 18px ${mode.neon}20',`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:369` — GAME-REACHABLE — `boxShadow: '0 0 8px ${s.color}',`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:146` — GAME-REACHABLE — `boxShadow: value ? '0 0 12px ${neon}50' : "none",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:157` — GAME-REACHABLE — `boxShadow: value ? '0 0 8px ${neon}' : "none",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:377` — GAME-REACHABLE — `boxShadow: "0 6px 24px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0.06)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:391` — GAME-REACHABLE — `style={{ background: "rgba(30,144,255,0.15)", boxShadow: "0 0 16px rgba(30,144,255,0.30)" }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:442` — GAME-REACHABLE — `boxShadow: active ? "0 0 18px rgba(30,144,255,0.25)" : "none",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:487` — GAME-REACHABLE — `boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:493` — GAME-REACHABLE — `style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:511` — GAME-REACHABLE — `boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:517` — GAME-REACHABLE — `style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:551` — GAME-REACHABLE — `boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:557` — GAME-REACHABLE — `style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:596` — GAME-REACHABLE — `boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:601` — GAME-REACHABLE — `style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:621` — GAME-REACHABLE — `boxShadow: "0 6px 24px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0.06)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:635` — GAME-REACHABLE — `style={{ background: "rgba(0,255,238,0.12)", boxShadow: "0 0 16px rgba(0,255,238,0.25)" }}`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:702` — GAME-REACHABLE — `boxShadow: "0 0 18px rgba(0,255,238,0.18)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:712` — GAME-REACHABLE — `style={{ boxShadow: "0 0 10px rgba(0,255,238,0.30)", border: "1px solid rgba(0,255,238,0.30)" }}>`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:738` — GAME-REACHABLE — `boxShadow: "0 0 18px rgba(180,130,40,0.16)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:754` — GAME-REACHABLE — `? { boxShadow: "0 0 10px rgba(180,130,40,0.35)", border: "1px solid rgba(180,130,40,0.35)" }`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:781` — GAME-REACHABLE — `boxShadow: "0 0 18px rgba(0,98,51,0.20)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:797` — GAME-REACHABLE — `? { boxShadow: "0 0 10px rgba(201,162,39,0.35)", border: "1px solid rgba(201,162,39,0.40)" }`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:824` — GAME-REACHABLE — `boxShadow: "0 0 18px rgba(68,114,196,0.18)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:840` — GAME-REACHABLE — `? { boxShadow: "0 0 10px rgba(68,114,196,0.35)", border: "1px solid rgba(68,114,196,0.40)" }`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:882` — GAME-REACHABLE — `boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.04)",`
- `artifacts/ludo-dz/src/components/SettingsScreen.tsx:887` — GAME-REACHABLE — `style={{ background: "rgba(0,165,80,0.18)", boxShadow: "0 0 14px rgba(0,165,80,0.28)" }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:75` — GAME-REACHABLE — `boxShadow: "inset 0 2px 5px rgba(255,255,255,0.22), inset 0 -9px 20px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,0,0,0.4)",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:90` — GAME-REACHABLE — `boxShadow: "0 0 8px 1px rgba(255,215,0,0.85), inset 0 1px 1px rgba(255,255,255,0.6)",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:290` — GAME-REACHABLE — `boxShadow: "inset 0 1px 3px rgba(0,0,0,0.5)",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:354` — GAME-REACHABLE — `<div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 150px 50px rgba(0,0,0,0.65)", pointerEvents: "none" }} />`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:258` — GAME-REACHABLE — `boxShadow: theme.ringGlow,`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:351` — GAME-REACHABLE — `boxShadow: isWinnerRow ? '0 0 8px ${color}' : undefined,`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:397` — GAME-REACHABLE — `boxShadow: theme.ctaShadow,`
- `artifacts/ludo-dz/src/components/VictoryScreen.tsx:418` — GAME-REACHABLE — `boxShadow: hasContinue ? undefined : theme.ctaShadow,`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:165` — GAME-REACHABLE — `boxShadow: "inset 0 1px 0 rgba(255,255,255,0.10), 0 14px 32px rgba(0,0,0,0.30)",`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:215` — GAME-REACHABLE — `boxShadow: podium`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:312` — GAME-REACHABLE — `boxShadow: '0 24px 64px rgba(0,0,0,0.72), 0 0 0 1px ${LEADERBOARD_NEON}40',`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:350` — GAME-REACHABLE — `? { boxShadow: '0 0 22px ${LEADERBOARD_NEON}35' }`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:352` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:413` — GAME-REACHABLE — `? { boxShadow: '0 0 5px ${LEADERBOARD_NEON}' }`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:415` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:455` — GAME-REACHABLE — `boxShadow: '0 0 18px ${LEADERBOARD_NEON}20',`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:610` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:710` — GAME-REACHABLE — `animate={{ boxShadow: ["0 0 6px #1E90FF", "0 0 14px #1E90FF", "0 0 6px #1E90FF"] }}`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:751` — GAME-REACHABLE — `boxShadow:`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:777` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:856` — GAME-REACHABLE — `boxShadow:  '0 6px 20px rgba(0,0,0,0.50), 0 0 0 1px ${btn.neon}35, inset 0 1px 0 rgba(255,255,255,0.06)',`
- `artifacts/ludo-dz/src/components/WelcomeScreen.tsx:903` — GAME-REACHABLE — `boxShadow: [`
- `artifacts/ludo-dz/src/components/ui/input-group.tsx:14` — NOT-REACHABLE from game entry; separate tool/app possible — `'group/input-group border-input dark:bg-input/30 shadow-xs relative flex w-full items-center rounded-md border outline-none transition-[color,box-shadow]',`
- `artifacts/mockup-sandbox/src/components/ui/input-group.tsx:15` — NOT-REACHABLE from game entry; separate tool/app possible — `"group/input-group border-input dark:bg-input/30 shadow-xs relative flex w-full items-center rounded-md border outline-none transition-[color,box-shadow]",`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:21` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:785:              boxShadow: { duration: isActive ? 1.6 : 0.3, repeat: isActive ? Infinity : 0, ease: 'easeInOut' },`
- `perf-diagnostics/phase3/results/static-infinity-scan.txt:22` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:790:              boxShadow: { duration: 1.8, repeat: isActive ? Infinity : 0, ease: 'easeInOut' },`
- `perf-diagnostics/results/phase3c-always-on-inventory.md:8` — DIAGNOSTIC, not shipped game — `- CONFIRMED-IN-CODE, impact UNPROVEN: lines 983–997 Neon active color indicator boxShadow repeats 1.4s unless paused; Classic/Normal animate empty object, DZ uses SVG instead.`
- `perf-diagnostics/results/phase3c-always-on-inventory.md:10` — DIAGNOSTIC, not shipped game — `- CONFIRMED-IN-CODE, impact UNPROVEN: lines 1140–1190 active speaking aura includes opacity/scale halo and boxShadow ring repeats while active, reduced motion or paused settles. Speaking is conditional, not necessarily i`
- `perf-diagnostics/results/repeat-context.txt:49` — DIAGNOSTIC, not shipped game — `972-                  ? { boxShadow: '0 0 3px ${neon}80' }`
- `perf-diagnostics/results/repeat-context.txt:50` — DIAGNOSTIC, not shipped game — `973-                  : { boxShadow: ['0 0 3px ${neon}80', '0 0 10px ${neon}', '0 0 3px ${neon}80'] })`
- `perf-diagnostics/results/repeat-context.txt:259` — DIAGNOSTIC, not shipped game — `5217-              background: '#FFE76B', boxShadow: '0 0 16px rgba(255,231,107,0.85)',`
### mix-blend-mode: 0 matching lines
### will-change: 13 matching lines
- `artifacts/ludo-dz/src/App.tsx:30` — GAME-REACHABLE — `willChange: 'transform, opacity',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:515` — GAME-REACHABLE — `willChange: 'transform',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2359` — GAME-REACHABLE — `willChange: 'transform',`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2370` — GAME-REACHABLE — `<motion.g animate={scaleCtrl} initial={{ scale: stackScaleVal }} style={{ willChange: 'transform' }}>`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2430` — GAME-REACHABLE — `<motion.g animate={arcCtrl} initial={{ y: 0 }} style={{ willChange: 'transform' }}>`
- `artifacts/ludo-dz/src/components/GameBoardScreen.tsx:2515` — GAME-REACHABLE — `<motion.g animate={liftCtrl} initial={{ y: 0, scale: 1 }} style={{ willChange: 'transform' }}>`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:281` — GAME-REACHABLE — `willChange: "transform",`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:292` — GAME-REACHABLE — `willChange: "transform",`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:303` — GAME-REACHABLE — `willChange: "transform",`
- `artifacts/ludo-dz/src/components/MascotCharacter.tsx:317` — GAME-REACHABLE — `willChange: "filter",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:130` — GAME-REACHABLE — `style={{ width: CUBE, height: CUBE, position: "relative", transformStyle: "preserve-3d", willChange: "transform" }}`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:148` — GAME-REACHABLE — `filter: "blur(52px) saturate(1.4)", willChange: "transform, opacity",`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:417` — GAME-REACHABLE — `willChange   : "transform, opacity",`
### new Audio: 3 matching lines
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1809` — GAME-REACHABLE — `audio = new Audio('${base}${SOUND_FILES[name]}');`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:970` — GAME-REACHABLE — `const audio = new Audio(clip.url);`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1135` — GAME-REACHABLE — `const audio = preloaded ?? new Audio(clip.url);`
### AudioContext: 40 matching lines
- `.agents/memory/ludo-bgm-system.md:7` — CONFIG/DOC/ASSET, no direct JS reachability established — `The BGM system is a self-contained block in 'sound-manager.ts' (search "Background Music (BGM)"), structurally separate from the per-theme click/pawn/capture/dice cues documented in 'ludo-sound-architecture.md'. It owns `
- `.agents/memory/ludo-bgm-system.md:20` — CONFIG/DOC/ASSET, no direct JS reachability established — `## Gotcha: 'pointerdown'/'touchstart'/'mousedown' do not reliably unlock a suspended AudioContext`
- `artifacts/ludo-dz/src/App.tsx:62` — GAME-REACHABLE — `// the AudioContext in the same gesture event, so BGM starts fading in`
- `artifacts/ludo-dz/src/components/SplashScreen.tsx:488` — GAME-REACHABLE — `user gesture that unlocks the AudioContext for BGM — so from the`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:64` — GAME-REACHABLE — `function getSfxDestination(context: AudioContext): AudioNode {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:153` — GAME-REACHABLE — `// move. Both themes share one AudioContext and scheduler (below); each keeps`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:155` — GAME-REACHABLE — `let synthAudioContext: AudioContext | null = null;`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:196` — GAME-REACHABLE — `type AudioContextConstructor = new () => AudioContext;`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:198` — GAME-REACHABLE — `function getSynthAudioContext(): AudioContext | null {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:205` — GAME-REACHABLE — `window.AudioContext`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:223` — GAME-REACHABLE — `function playSynthCue(render: (context: AudioContext, now: number) => void): void {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:248` — GAME-REACHABLE — `function getNeonNoiseBuffer(context: AudioContext): AudioBuffer {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:462` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:574` — GAME-REACHABLE — `function getWoodNoiseBuffer(context: AudioContext): AudioBuffer {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:599` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:642` — GAME-REACHABLE — `function loadClassicDiceRollBuffer(context: AudioContext): Promise<AudioBuffer | null> {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:772` — GAME-REACHABLE — `function getClassicPawnNoiseBuffer(context: AudioContext): AudioBuffer {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:813` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:969` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1057` — GAME-REACHABLE — `// contact. Shares the module's one AudioContext/scheduler but keeps its own`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1060` — GAME-REACHABLE — `function getDzNoiseBuffer(context: AudioContext): AudioBuffer {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1090` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1195` — GAME-REACHABLE — `function getDzPlopNoiseBuffer(context: AudioContext): AudioBuffer {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1222` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1367` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1500` — GAME-REACHABLE — `function getNormalNoiseBuffer(context: AudioContext): AudioBuffer {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1543` — GAME-REACHABLE — `context: AudioContext,`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1947` — GAME-REACHABLE — `function loadBgmBuffer(context: AudioContext): Promise<AudioBuffer | null> {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1988` — GAME-REACHABLE — `function scheduleBgmLoopIteration(context: AudioContext, startTime: number): void {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2036` — GAME-REACHABLE — `function startBgm(context: AudioContext): void {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2077` — GAME-REACHABLE — `function stopBgm(context: AudioContext): void {`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2111` — GAME-REACHABLE — `// AudioContext leave its "suspended" state on specific trusted input events —`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2132` — GAME-REACHABLE — `* 'resume()' on each qualifying event, until the AudioContext actually`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2235` — GAME-REACHABLE — `* Best-effort attempt to unlock the AudioContext and start BGM immediately.`
- `perf-diagnostics/phase3/ab-beacon.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-border.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-combined.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-scan.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/ab-stars.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
- `perf-diagnostics/phase3/trace-neon.mjs:13` — DIAGNOSTIC, not shipped game — `const anim=Element.prototype.animate;Element.prototype.animate=function(...a){d.animateCalls++;return anim.apply(this,a)};const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...a){d.storageWrites++;ret`
### addEventListener: 23 matching lines
- `artifacts/ludo-dz/src/components/ui/sidebar.tsx:107` — NOT-REACHABLE from game entry; separate tool/app possible; same-file removal found, pairing not proven — `window.addEventListener('keydown', handleKeyDown);`
- `artifacts/ludo-dz/src/hooks/use-mobile.tsx:15` — NOT-REACHABLE from game entry; separate tool/app possible; same-file removal found, pairing not proven — `mql.addEventListener('change', onChange);`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2166` — GAME-REACHABLE; same-file removal found, pairing not proven — `document.addEventListener(type, onFirstGesture, { capture: true, passive: true });`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2283` — GAME-REACHABLE; same-file removal found, pairing not proven — `window.addEventListener("pagehide", stopBgmImmediately, { capture: true });`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2284` — GAME-REACHABLE; same-file removal found, pairing not proven — `document.addEventListener("visibilitychange", () => {`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1130` — GAME-REACHABLE; no same-file remove found, inspect lifecycle — `audio.addEventListener('loadedmetadata', schedule, { once: true });`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1155` — GAME-REACHABLE; no same-file remove found, inspect lifecycle — `audio.addEventListener('loadedmetadata', updateDuration, { once: true });`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1183` — GAME-REACHABLE; no same-file remove found, inspect lifecycle — `audio.addEventListener('ended', finish, { once: true });`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1184` — GAME-REACHABLE; no same-file remove found, inspect lifecycle — `audio.addEventListener('error', finish, { once: true });`
- `artifacts/mockup-sandbox/src/components/ui/sidebar.tsx:103` — NOT-REACHABLE from game entry; separate tool/app possible; same-file removal found, pairing not proven — `window.addEventListener("keydown", handleKeyDown)`
- `artifacts/mockup-sandbox/src/hooks/use-mobile.tsx:13` — NOT-REACHABLE from game entry; separate tool/app possible; same-file removal found, pairing not proven — `mql.addEventListener("change", onChange)`
- `attached_assets/Pasted-I-need-you-to-attempt-a-fix-for-the-blank-blue-screen-i_1785997829566.txt:7` — NOT-REACHABLE from game entry; separate tool/app possible; no same-file remove found, inspect lifecycle — `2. **Global error visibility**: Add a global error handler in main.tsx (window.onerror and window.addEventListener('unhandledrejection', ...)) that catches any uncaught error and renders a visible message into the page (`
- `lib/omniroute/src/index.ts:280` — NOT-REACHABLE from game entry; separate tool/app possible; no same-file remove found, inspect lifecycle — `primary.addEventListener("abort", abort, { once: true });`
- `lib/omniroute/src/index.ts:281` — NOT-REACHABLE from game entry; separate tool/app possible; no same-file remove found, inspect lifecycle — `secondary.addEventListener("abort", abort, { once: true });`
- `perf-diagnostics/results/timing-context.txt:36` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1130:  audio.addEventListener('loadedmetadata', schedule, { once: true });`
- `perf-diagnostics/results/timing-context.txt:42` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1155:  audio.addEventListener('loadedmetadata', updateDuration, { once: true });`
- `perf-diagnostics/results/timing-context.txt:48` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1183:  audio.addEventListener('ended', finish, { once: true });`
- `perf-diagnostics/results/timing-context.txt:49` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1184:  audio.addEventListener('error', finish, { once: true });`
- `perf-diagnostics/results/timing-context.txt:85` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/lib/sound-manager.ts:2166:    document.addEventListener(type, onFirstGesture, { capture: true, passive: true });`
- `perf-diagnostics/results/timing-context.txt:91` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/lib/sound-manager.ts:2283:  window.addEventListener("pagehide", stopBgmImmediately, { capture: true });`
- `perf-diagnostics/results/timing-context.txt:92` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/lib/sound-manager.ts:2284:  document.addEventListener("visibilitychange", () => {`
- `perf-diagnostics/results/timing-context.txt:116` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/hooks/use-mobile.tsx:15:    mql.addEventListener('change', onChange);`
- `perf-diagnostics/results/timing-context.txt:122` — DIAGNOSTIC, not shipped game; same-file removal found, pairing not proven — `artifacts/ludo-dz/src/components/ui/sidebar.tsx:107:    window.addEventListener('keydown', handleKeyDown);`
### removeEventListener: 7 matching lines
- `artifacts/ludo-dz/src/components/ui/sidebar.tsx:108` — NOT-REACHABLE from game entry; separate tool/app possible — `return () => window.removeEventListener('keydown', handleKeyDown);`
- `artifacts/ludo-dz/src/hooks/use-mobile.tsx:17` — NOT-REACHABLE from game entry; separate tool/app possible — `return () => mql.removeEventListener('change', onChange);`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2141` — GAME-REACHABLE — `document.removeEventListener(type, onFirstGesture, { capture: true });`
- `artifacts/mockup-sandbox/src/components/ui/sidebar.tsx:104` — NOT-REACHABLE from game entry; separate tool/app possible — `return () => window.removeEventListener("keydown", handleKeyDown)`
- `artifacts/mockup-sandbox/src/hooks/use-mobile.tsx:15` — NOT-REACHABLE from game entry; separate tool/app possible — `return () => mql.removeEventListener("change", onChange)`
- `perf-diagnostics/results/timing-context.txt:118` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/hooks/use-mobile.tsx-17-    return () => mql.removeEventListener('change', onChange);`
- `perf-diagnostics/results/timing-context.txt:123` — DIAGNOSTIC, not shipped game — `artifacts/ludo-dz/src/components/ui/sidebar.tsx-108-    return () => window.removeEventListener('keydown', handleKeyDown);`
### localStorage.setItem: 22 matching lines
- `artifacts/ludo-dz/src/lib/board-style-pref.ts:48` — GAME-REACHABLE — `window.localStorage.setItem(BOARD_STYLE_STORAGE_KEY, style);`
- `artifacts/ludo-dz/src/lib/haptics-manager.ts:39` — GAME-REACHABLE — `window.localStorage.setItem(HAPTICS_STORAGE_KEY, enabled ? "1" : "0");`
- `artifacts/ludo-dz/src/lib/saved-game.ts:128` — GAME-REACHABLE — `window.localStorage.setItem(SAVED_GAME_STORAGE_KEY, JSON.stringify(snapshot));`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:190` — GAME-REACHABLE — `window.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:1941` — GAME-REACHABLE — `window.localStorage.setItem(BGM_VOLUME_STORAGE_KEY, String(bgmVolume));`
- `artifacts/ludo-dz/src/lib/sound-manager.ts:2186` — GAME-REACHABLE — `window.localStorage.setItem(BGM_STORAGE_KEY, enabled ? "1" : "0");`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1673` — GAME-REACHABLE — `try { window.localStorage.setItem(VOICE_ENABLED_STORAGE_KEY, enabled ? '1' : '0'); } catch { /* ignore */ }`
- `artifacts/ludo-dz/src/lib/voice-line-manager.ts:1683` — GAME-REACHABLE — `try { window.localStorage.setItem(VOICE_VOLUME_STORAGE_KEY, String(voiceLineVolume)); } catch { /* ignore */ }`
- `perf-diagnostics/phase3/ab-beacon.mjs:8` — DIAGNOSTIC, not shipped game — `await page.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));const d=window.__perf={commits:0,commitDetails:[],rafCalls:0,rafFired:0,rafLive:0,timeoutCalls:0,timeoutFired:0,timersLive`
- `perf-diagnostics/phase3/ab-border.mjs:8` — DIAGNOSTIC, not shipped game — `await page.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));const d=window.__perf={commits:0,commitDetails:[],rafCalls:0,rafFired:0,rafLive:0,timeoutCalls:0,timeoutFired:0,timersLive`
- `perf-diagnostics/phase3/ab-combined.mjs:8` — DIAGNOSTIC, not shipped game — `await page.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));const d=window.__perf={commits:0,commitDetails:[],rafCalls:0,rafFired:0,rafLive:0,timeoutCalls:0,timeoutFired:0,timersLive`
- `perf-diagnostics/phase3/ab-scan.mjs:8` — DIAGNOSTIC, not shipped game — `await page.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));const d=window.__perf={commits:0,commitDetails:[],rafCalls:0,rafFired:0,rafLive:0,timeoutCalls:0,timeoutFired:0,timersLive`
- `perf-diagnostics/phase3/ab-stars.mjs:8` — DIAGNOSTIC, not shipped game — `await page.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));const d=window.__perf={commits:0,commitDetails:[],rafCalls:0,rafFired:0,rafLive:0,timeoutCalls:0,timeoutFired:0,timersLive`
- `perf-diagnostics/phase3/bbox-investigation.mjs:8` — DIAGNOSTIC, not shipped game — `await p.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));let orig=SVGGraphicsElement.prototype.getBBox;window.__bbox={total:0,targets:{}};SVGGraphicsElement.prototype.getBBox=functio`
- `perf-diagnostics/phase3/trace-neon.mjs:8` — DIAGNOSTIC, not shipped game — `await page.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));const d=window.__perf={commits:0,commitDetails:[],rafCalls:0,rafFired:0,rafLive:0,timeoutCalls:0,timeoutFired:0,timersLive`
- `perf-diagnostics/phase3/visual-clock-frozen.mjs:7` — DIAGNOSTIC, not shipped game — `await p.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));let nativeNow=performance.now.bind(performance),nativeRAF=window.requestAnimationFrame.bind(window),nativeCancel=window.cance`
- `perf-diagnostics/phase3/visual-clock.mjs:7` — DIAGNOSTIC, not shipped game — `await p.evaluateOnNewDocument(s=>{localStorage.setItem('ludo-dz:saved-game',JSON.stringify(s));let clock=0,seq=0,q=new Map(),seen=new WeakMap(),capture=false;Object.defineProperty(performance,'now',{value:()=>clock});win`
- `perf-diagnostics/results/audio-lifecycle-context.txt:20` — DIAGNOSTIC, not shipped game — `190:    window.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");`
- `perf-diagnostics/results/audio-lifecycle-context.txt:411` — DIAGNOSTIC, not shipped game — `1941:    window.localStorage.setItem(BGM_VOLUME_STORAGE_KEY, String(bgmVolume));`
- `perf-diagnostics/results/audio-lifecycle-context.txt:444` — DIAGNOSTIC, not shipped game — `2186:      window.localStorage.setItem(BGM_STORAGE_KEY, enabled ? "1" : "0");`
- `perf-diagnostics/soak.mjs:7` — DIAGNOSTIC, not shipped game — `await page.evaluateOnNewDocument((theme)=>localStorage.setItem('ludo-dz:board-style',theme),theme);`
- `perf-diagnostics/threat-probe.mjs:1` — DIAGNOSTIC, not shipped game — `import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';import fs from 'node:fs';import path from 'node:path';process.env.TMPDIR=path.resolve('tmp');process.env.LD_LIBRARY_PATH=path.resolve('lib`
### StrictMode: 0 matching lines
### sourcemap: 43 matching lines
- `perf-diagnostics/package-lock.json:69` — DIAGNOSTIC, not shipped game — `"convert-source-map": "^2.0.0",`
- `perf-diagnostics/package-lock.json:765` — DIAGNOSTIC, not shipped game — `"@jridgewell/sourcemap-codec": "^1.5.0",`
- `perf-diagnostics/package-lock.json:788` — DIAGNOSTIC, not shipped game — `"node_modules/@jridgewell/sourcemap-codec": {`
- `perf-diagnostics/package-lock.json:790` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/@jridgewell/sourcemap-codec/-/sourcemap-codec-1.6.0.tgz",`
- `perf-diagnostics/package-lock.json:801` — DIAGNOSTIC, not shipped game — `"@jridgewell/sourcemap-codec": "^1.4.14"`
- `perf-diagnostics/package-lock.json:1784` — DIAGNOSTIC, not shipped game — `"source-map-js": "^1.2.1",`
- `perf-diagnostics/package-lock.json:2449` — DIAGNOSTIC, not shipped game — `"node_modules/convert-source-map": {`
- `perf-diagnostics/package-lock.json:2451` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/convert-source-map/-/convert-source-map-2.0.0.tgz",`
- `perf-diagnostics/package-lock.json:2624` — DIAGNOSTIC, not shipped game — `"source-map": "~0.6.1"`
- `perf-diagnostics/package-lock.json:3166` — DIAGNOSTIC, not shipped game — `"@jridgewell/sourcemap-codec": "^1.5.5"`
- `perf-diagnostics/package-lock.json:3340` — DIAGNOSTIC, not shipped game — `"source-map-js": "^1.2.4"`
- `perf-diagnostics/package-lock.json:3567` — DIAGNOSTIC, not shipped game — `"node_modules/source-map": {`
- `perf-diagnostics/package-lock.json:3569` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/source-map/-/source-map-0.6.1.tgz",`
- `perf-diagnostics/package-lock.json:3577` — DIAGNOSTIC, not shipped game — `"node_modules/source-map-js": {`
- `perf-diagnostics/package-lock.json:3579` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/source-map-js/-/source-map-js-1.3.0.tgz",`
- `perf-diagnostics/phase3/package-lock.json:69` — DIAGNOSTIC, not shipped game — `"convert-source-map": "^2.0.0",`
- `perf-diagnostics/phase3/package-lock.json:765` — DIAGNOSTIC, not shipped game — `"@jridgewell/sourcemap-codec": "^1.5.0",`
- `perf-diagnostics/phase3/package-lock.json:788` — DIAGNOSTIC, not shipped game — `"node_modules/@jridgewell/sourcemap-codec": {`
- `perf-diagnostics/phase3/package-lock.json:790` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/@jridgewell/sourcemap-codec/-/sourcemap-codec-1.6.0.tgz",`
- `perf-diagnostics/phase3/package-lock.json:801` — DIAGNOSTIC, not shipped game — `"@jridgewell/sourcemap-codec": "^1.4.14"`
- `perf-diagnostics/phase3/package-lock.json:1784` — DIAGNOSTIC, not shipped game — `"source-map-js": "^1.2.1",`
- `perf-diagnostics/phase3/package-lock.json:2449` — DIAGNOSTIC, not shipped game — `"node_modules/convert-source-map": {`
- `perf-diagnostics/phase3/package-lock.json:2451` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/convert-source-map/-/convert-source-map-2.0.0.tgz",`
- `perf-diagnostics/phase3/package-lock.json:2624` — DIAGNOSTIC, not shipped game — `"source-map": "~0.6.1"`
- `perf-diagnostics/phase3/package-lock.json:3166` — DIAGNOSTIC, not shipped game — `"@jridgewell/sourcemap-codec": "^1.5.5"`
- `perf-diagnostics/phase3/package-lock.json:3340` — DIAGNOSTIC, not shipped game — `"source-map-js": "^1.2.4"`
- `perf-diagnostics/phase3/package-lock.json:3567` — DIAGNOSTIC, not shipped game — `"node_modules/source-map": {`
- `perf-diagnostics/phase3/package-lock.json:3569` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/source-map/-/source-map-0.6.1.tgz",`
- `perf-diagnostics/phase3/package-lock.json:3577` — DIAGNOSTIC, not shipped game — `"node_modules/source-map-js": {`
- `perf-diagnostics/phase3/package-lock.json:3579` — DIAGNOSTIC, not shipped game — `"resolved": "https://registry.npmjs.org/source-map-js/-/source-map-js-1.3.0.tgz",`
- `perf-diagnostics/phase3/vite.config.mjs:2` — DIAGNOSTIC, not shipped game — `export default defineConfig({root:path.resolve('app'),base:'./',plugins:[react(),tailwindcss()],resolve:{alias:[{find:'@',replacement:path.resolve('app/src')},{find:/^react-dom\/client$/,replacement:path.resolve('node_mo`
- `pnpm-lock.yaml:744` — CONFIG/DOC/ASSET, no direct JS reachability established — `'@jridgewell/sourcemap-codec@1.5.5':`
- `pnpm-lock.yaml:1792` — CONFIG/DOC/ASSET, no direct JS reachability established — `convert-source-map@2.0.0:`
- `pnpm-lock.yaml:2859` — CONFIG/DOC/ASSET, no direct JS reachability established — `source-map-js@1.2.1:`
- `pnpm-lock.yaml:3118` — CONFIG/DOC/ASSET, no direct JS reachability established — `convert-source-map: 2.0.0`
- `pnpm-lock.yaml:3260` — CONFIG/DOC/ASSET, no direct JS reachability established — `'@jridgewell/sourcemap-codec': 1.5.5`
- `pnpm-lock.yaml:3270` — CONFIG/DOC/ASSET, no direct JS reachability established — `'@jridgewell/sourcemap-codec@1.5.5': {}`
- `pnpm-lock.yaml:3275` — CONFIG/DOC/ASSET, no direct JS reachability established — `'@jridgewell/sourcemap-codec': 1.5.5`
- `pnpm-lock.yaml:4169` — CONFIG/DOC/ASSET, no direct JS reachability established — `source-map-js: 1.2.1`
- `pnpm-lock.yaml:4454` — CONFIG/DOC/ASSET, no direct JS reachability established — `convert-source-map@2.0.0: {}`
- `pnpm-lock.yaml:4912` — CONFIG/DOC/ASSET, no direct JS reachability established — `'@jridgewell/sourcemap-codec': 1.5.5`
- `pnpm-lock.yaml:5147` — CONFIG/DOC/ASSET, no direct JS reachability established — `source-map-js: 1.2.1`
- `pnpm-lock.yaml:5420` — CONFIG/DOC/ASSET, no direct JS reachability established — `source-map-js@1.2.1: {}`

Search skipped 270 binary/non-UTF8 files and 0 text files over 10 MB: none.
### Batch 3 pnpm-workspace.yaml 1–160 (complete)
- CONFIRMED-IN-CODE: workspace packages include artifacts/lib/scripts (:37–42), shared dependency catalog and install/build dependency/architecture overrides (:44–160). These affect install/build resolution, not evidence that workspace clients execute at runtime.
### Batch 3 contextual review: listeners, logs and exceptional markers
- CONFIRMED-IN-CODE: sound-manager.ts:2141,2166 matches gesture listener removal in unbindAll; :2283–2286 register module-lifetime pagehide/visibility handlers with no matching removal. Imported once normally, so not evidence of per-turn listener multiplication; hot reload/runtime module duplication is unknown.
- CONFIRMED-IN-CODE: voice-line-manager.ts:1130,1155,1183–1184 installs once media listeners; stopped elements can retain listeners until event or garbage collection, not proven leak. Nonreachable ui/sidebar.tsx:107–108 and hooks/use-mobile.tsx:15–17 have matching removals.
- CONFIRMED-IN-CODE: only app `setInterval` actual sites found are sound-manager.ts:111 (duck ramp clears; see :102–122) and AboutScreen.tsx:153–162 (screen-scoped cleanup); other setInterval mentions may be type/diagnostic. App logging hits are failure/roll-fallback warnings or errors (saved-game.ts:112,119,132; board-style-pref.ts:34,39,50; GameBoardScreen.tsx:5615,5633), not unconditional per-turn console logging.
- CONFIRMED-IN-CODE: app TEMP-DEBUG-VERIFY flags at GameBoardScreen.tsx:2878,2893,2901,2909,2926 alter Neon hop durations. app local CSS keyframe is SplashScreen.tsx:385 and is splash-scoped; no app source rAF literal found. Keyword absence from searched Vite/Cordova config is not proof of emitted sourcemap or debug behavior.
