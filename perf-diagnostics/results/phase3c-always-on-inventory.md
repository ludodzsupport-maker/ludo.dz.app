# Phase 3C static inventory — in progress, incomplete

Prior sequential read: GameBoardScreen.tsx lines 1–800 (Phase 3), 801–1200 (Phase 3C). Full file and imports are NOT yet read. Counts per theme/state, hidden/offscreen behavior and rerender restart behavior are unknown unless explicitly stated. A declaration of `motion` with `repeat: Infinity` does not establish its runtime driver or pipeline stage.

## Lines 801–1200
- CONFIRMED-IN-CODE, performance consequence UNPROVEN: GameBoardScreen.tsx:884–896 Neon active panel edge opacity repeat 1.4s, settles when `paused`; lines 899–909 DZ active edge opacity repeat 1.4s, no explicit paused condition there. At most one active panel if game invariant holds; counts in real sessions and hidden behavior unmeasured.
- CONFIRMED-IN-CODE, impact UNPROVEN: lines 939–951 Classic and 954–966 DZ active inner shimmer opacity repeat 1.9s; no explicit paused condition there.
- CONFIRMED-IN-CODE, impact UNPROVEN: lines 983–997 Neon active color indicator boxShadow repeats 1.4s unless paused; Classic/Normal animate empty object, DZ uses SVG instead.
- CONFIRMED-IN-CODE, impact UNPROVEN: lines 1020–1029 tap-eligible, non-rolling die ring repeats scale/opacity 1.5s unless paused. Count depends on canTap; no offscreen handling established.
- CONFIRMED-IN-CODE, impact UNPROVEN: lines 1140–1190 active speaking aura includes opacity/scale halo and boxShadow ring repeats while active, reduced motion or paused settles. Speaking is conditional, not necessarily idle work. Rerender restart, actual animation backend, and offscreen behavior unverified.

## Lines 1201–1600
- CONFIRMED-IN-CODE, impact UNPROVEN: SpeakingPawnPulse lines 1269–1305 loops SVG circle opacity and `r`/opacity sonar while active; reduced mode removes sonar. Active count and pipeline not measured.
- CONFIRMED-IN-CODE, impact UNPROVEN: threat target lines 1373–1403 repeats SVG motion x/y and opacity, reduced mode settles; attacker eye lines 1435–1458 repeats opacity with fixed x/y, reduced mode settles. Count depends on threat state, themes reuse tokens; runtime driver and whether values set SVG attribute vs CSS require traces.
- CONFIRMED-IN-CODE, impact UNPROVEN: EscapeReliefMarker lines 1560–1590 uses mount-only timeout with cleanup; its animation is one-shot. No conclusion about global leak behavior.

## Lines 1601–2000
- CONFIRMED-IN-CODE, impact UNPROVEN: SpeakingIndicator lines 1695–1723 repeats scaleY on three spans only when active and not reduced; inactive remains mounted. PlayerChip lines 1756–1765 has active, non-Classic opacity repeat, but actual use and mounted counts not yet verified.
- CONFIRMED-IN-CODE, impact UNPROVEN: lines 1955–1970 describe selectable pawn floating loop; implementation later in file still to audit. Text comments are not evidence of measured cost.

## Lines 2001–2400
- CONFIRMED-IN-CODE, impact UNPROVEN: PawnToken lines 2271–2280 animates `y` indefinitely after lift for movable non-Normal pawn if not reduced/paused; effect depends on ready and pulseReduced, not all rerenders. Hop effect depends on hopSteps identity (line 2254), so unstable identity could restart it; whether parent supplies unstable value is unverified. Cleanup at 2282–2288 stops controls and invalidates sequence. Normal is excluded from this ready loop.
- CONFIRMED-IN-CODE, impact UNPROVEN: asynchronous movement uses waits and motion controls, lines 2086–2254; timer cleanup/cancel during all paths and runtime frequency not demonstrated. Comments asserting GPU compositing are not measured proof.

## Lines 2401–2800
- CONFIRMED-IN-CODE, impact UNPROVEN: Normal movable pawn circle opacity loops at lines 2560–2565 without an explicit paused/reduced check. Number follows movable pawn state. Threat elements appear conditionally at 2734–2753, inside pawn transform groups.
- CONFIRMED-IN-CODE, impact UNPROVEN: ShockwaveEffect lines 2778–2781 timeout cleanup depends on `onDone` identity; possible restart if parent changes callback during effect lifetime, not tested.

## Lines 2801–3200
- CONFIRMED-IN-CODE, impact UNPROVEN: HopBurstEffect 2874–2930 uses 4-second cleanup and 1.8–3.6 second one-shot animations, despite nearby comments describing shorter durations; six rays and three circles per burst. Each hop step may create one. Memo comparator ignores onDone identity. Lifetime/accumulation during real match not verified.
- CONFIRMED-IN-CODE, impact UNPROVEN: DustPuffEffect 2945–2976 uses a 320ms timeout and three one-shot circles; dependency on callback but comparator ignores callback. Runtime identity and accumulation unverified.
- CONFIRMED-IN-CODE, impact UNPROVEN: BoardSVG derives threat roles and occupancy via memo keyed by pieces (and winner for roles); effect on commit time is unmeasured.

## Lines 3201–3600
- CONFIRMED-IN-CODE, impact UNPROVEN: boardStatic useMemo begins at 3241, includes numerous SVG filters/gradients and large JSX. Filter definitions alone are not proof of ongoing cost; actual uses and invalidations require tracing. movableHighlights is Normal/selecting-only (3228–3239).

## Lines 3601–4000
- CONFIRMED-IN-CODE, impact UNPROVEN: board home-zone geometry maps all four positions and conditionally renders DZ empty perch SVG with blur filter (3759–3795). Occupancy changes can alter static DOM, but no continuous loop identified in this chunk; runtime cost unmeasured.

## Lines 4001–4400
- CONFIRMED-IN-CODE, impact UNPROVEN: Neon active home scan sweep lines 4165–4171 uses motion.rect `y` repeated (2.8s + 1s delay), and four active reticle polylines lines 4246–4253 animate strokeOpacity at 1.15s. isPaused settles both. Whether `y` becomes SVG geometry mutation and triggers per-frame layout is a hypothesis needing trace/attribution; not proven.

## Lines 4401–4800
- CONFIRMED-IN-CODE, impact UNPROVEN: Neon exits repeat frame strokeOpacity and two glowing arrow paths per start cell, lines 4415–4436. Active exits depend on player slots; no verified runtime count.
- CONFIRMED-IN-CODE, impact UNPROVEN: Classic occupied non-start safe cells loop one strokeOpacity (4498–4504); DZ occupied safe cells loop two strokeOpacity rectangles, one filtered (4522–4536); Neon empty/multiple-occupied safe cells loop opacity/scale and occupied cells loop strokeOpacity (4560–4584), with Neon pause handling. Normal occupied border is static. Counts depend on occupancy and need measurement.
- CONFIRMED-IN-CODE, impact UNPROVEN: Normal selectable tile highlight opacity repeats with filter (4623–4631), only selecting state.

## Lines 4801–5200
- CONFIRMED-IN-CODE, impact UNPROVEN: Neon board border motion rect 4877–4889 animates strokeOpacity and strokeWidth, settling while paused. Whole game dependency at 4893 invalidates boardStatic memo whenever its game object changes; relative cost not measured. Pawns use stable player/index key (4941). Burst callbacks allocated inline but the child comparator ignores callback identity; consequences unmeasured.
- CONFIRMED-IN-CODE, impact UNPROVEN: exit modal 5178–5200 contains rotating filtered element and bobbing element infinite loops unless reduced motion. Modal is itself conditional; visibility/background behavior not measured.

## Lines 5201–5600
- CONFIRMED-IN-CODE, impact UNPROVEN: exit dialog includes three dots and title with repeating y/opacity/scale (5210–5234), reduced-motion conditional.
- CONFIRMED-IN-CODE, impact UNPROVEN: hop and dust add/remove each update React state (5371–5386); how many commits and CPU cost unmeasured. Speaking subscription unregisters on unmount (5504–5507). exitPause is Neon-only (5475–5482), so other themes have no blanket pause through this path.

## Lines 5601–6000
- CONFIRMED-IN-CODE, impact UNPROVEN: roll uses a chain of setTimeouts and failsafe; only the resolved roll writes dice/game state, not every cadence tick (5601–5675). Movement computes threat/voice context and updates React state at move transitions; repeated work frequency and CPU share unmeasured.

## Lines 6001–6400
- CONFIRMED-IN-CODE, impact UNPROVEN: AI roll/move and human reminder use conditionally scheduled timeouts with effect cleanup (6114–6149); not inherently polling loops. Whether dependency changes restart them too often needs runtime checks.
- CONFIRMED-IN-CODE, impact UNPROVEN: restart increments restartKey and keys root motion.div with it (6190, 6215), remounting its subtree; memory return to baseline unmeasured. AmbientDecorations mounts for every theme at 6278, not gated by exitPause here.

## Lines 6401–6545
- CONFIRMED-IN-CODE, impact UNPROVEN: four CornerDice receive whole game and lastDice objects; whole-game identity can affect memoized panels, but actual renders/CPU cost unmeasured. Modal overlays are conditional; settings overlay does not supply exitPause.

Sequential GameBoardScreen.tsx reading is complete across Phase 3 and Phase 3C. Imported modules remain outstanding; full inventory and per-theme counts are not complete.
