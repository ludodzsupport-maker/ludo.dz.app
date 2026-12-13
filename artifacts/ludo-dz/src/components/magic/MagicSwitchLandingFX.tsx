import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import {
  MAGIC_SWITCH_ARROW_BOTTOM,
  MAGIC_SWITCH_ARROW_CENTRES,
  MAGIC_SWITCH_ARROW_PALETTE,
  MAGIC_SWITCH_ARROW_TOP,
  MAGIC_SWITCH_ARROW_VIEWBOX_SIZE,
} from './magic-switch-geometry';
import './magic-switch-landing.css';

export type MagicSwitchLandingPhase = 'idle' | 'enter' | 'hold' | 'exit';

/** The only tuning surface for the Switch landing effect. */
export const MAGIC_SWITCH_LANDING_CONFIG = {
  failsafeMs: 7000,
  overlaySizeCells: 2.2,
  pawnClearanceRadiusCells: 0.45,
  standard: {
    enterMs: 360,
    holdMs: 4500,
    exitMs: 360,
    liftCells: 0.60,
    liftScale: 1.06,
    swayDegrees: 7,
    swayPeriodMs: 1900,
    driftCells: 0.065,
    driftPeriodMs: 2700,
    bobCells: 0.078,
    bobPeriodMs: 2300,
    shadowScale: 0.78,
    shadowOpacity: 0.20,
    shadowBreatheScale: 0.025,
    shadowBreatheOpacity: 0.04,
    arrowOrbitRadiusCells: 0.65,
    arrowOrbitScale: 0.72,
    arrowOpacity: 0.92,
    orbitDegrees: 360,
    orbitMs: 4000,
    orbitEase: [0.42, 0, 0.58, 1] as const,
    enterEase: [0.16, 1, 0.3, 1] as const,
    exitEase: [0.4, 0, 0.2, 1] as const,
    swayEase: [0.42, 0, 0.58, 1] as const,
  },
  reduced: {
    enterMs: 80,
    holdMs: 0,
    exitMs: 80,
    liftCells: 0.08,
    liftScale: 1.02,
    swayDegrees: 0,
    swayPeriodMs: 0,
    driftCells: 0,
    driftPeriodMs: 0,
    bobCells: 0,
    bobPeriodMs: 0,
    shadowScale: 0.94,
    shadowOpacity: 0.72,
    shadowBreatheScale: 0,
    shadowBreatheOpacity: 0,
    arrowOrbitRadiusCells: 0.65,
    arrowOrbitScale: 0.72,
    arrowOpacity: 0.38,
    orbitDegrees: 360,
    orbitMs: 0,
    orbitEase: [0.42, 0, 0.58, 1] as const,
    enterEase: [0.16, 1, 0.3, 1] as const,
    exitEase: [0.4, 0, 0.2, 1] as const,
    swayEase: [0.42, 0, 0.58, 1] as const,
  },
} as const;

export type MagicSwitchLandingProfile =
  | typeof MAGIC_SWITCH_LANDING_CONFIG.standard
  | typeof MAGIC_SWITCH_LANDING_CONFIG.reduced;

export interface MagicSwitchLandingFXHandle {
  /** Starts immediately on a pre-mounted overlay. timeScale is a speed multiplier. */
  start: (id: number, timeScale?: number) => void;
  /** Stops immediately and restores every animated value to its baseline. */
  cancel: () => void;
}

interface Props {
  cell: readonly [number, number];
  lightBoard: boolean;
  paused: boolean;
  timeScale: number;
  debugGeometry: boolean;
  setMarkerArrowOpacity: (opacity: number, durationMs: number, easing: string) => void;
  onPhase: (
    phase: MagicSwitchLandingPhase,
    profile: MagicSwitchLandingProfile,
    timeScale: number,
  ) => void;
  onDone: (id: number) => void;
}

interface ActiveRun {
  id: number;
  speed: number;
  completed: boolean;
  timers: Set<number>;
  frameId: number | null;
  removeListeners: () => void;
}

const TEST_TIMING_ENABLED = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
function emitTestTiming(event: string, id: number, extra: Record<string, unknown> = {}) {
  if (!TEST_TIMING_ENABLED || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('magic-switch-test-timing', {
    detail: { event, id, at: performance.now(), ...extra },
  }));
}

function safeTimeScale(value: number) {
  return Number.isFinite(value) ? Math.max(0.1, Math.min(1, value)) : 1;
}

function scaledDurationMs(durationMs: number, speed: number) {
  return durationMs <= 0 ? 0 : Math.max(1, Math.round(durationMs / speed));
}

function easingString(ease: readonly [number, number, number, number]) {
  return `cubic-bezier(${ease.join(', ')})`;
}

/**
 * One pre-mounted controller in the unclipped board overlay. Pawn lift and
 * sway remain owned by PawnToken; the SVG overlay mirrors only the lift so it
 * stays centred on the Switch cell without inheriting the pawn's sway.
 */
const MagicSwitchLandingFX = forwardRef<MagicSwitchLandingFXHandle, Props>(function MagicSwitchLandingFX({
  cell,
  lightBoard,
  paused,
  timeScale,
  debugGeometry,
  setMarkerArrowOpacity,
  onPhase,
  onDone,
}, ref) {
  const reducedMotion = useReducedMotion() === true;
  const profile: MagicSwitchLandingProfile = reducedMotion
    ? MAGIC_SWITCH_LANDING_CONFIG.reduced
    : MAGIC_SWITCH_LANDING_CONFIG.standard;
  const [phase, setPhase] = useState<MagicSwitchLandingPhase>('idle');
  const orbitControls = useAnimationControls();
  const liftControls = useAnimationControls();
  const firstArrowControls = useAnimationControls();
  const secondArrowControls = useAnimationControls();
  const fadeRef = useRef<SVGGElement | null>(null);
  const fadeAnimationRef = useRef<Animation | null>(null);
  const activeRunRef = useRef<ActiveRun | null>(null);
  const startRef = useRef<(id: number, requestedTimeScale?: number) => void>(() => {});
  const cancelRef = useRef<() => void>(() => {});
  const timeScaleRef = useRef(timeScale);
  const gradientId = `magic-switch-landing-${useId().replace(/:/g, '')}-fill`;
  const clipId = `magic-switch-landing-${useId().replace(/:/g, '')}-clearance`;
  timeScaleRef.current = timeScale;

  const overlayCells = MAGIC_SWITCH_LANDING_CONFIG.overlaySizeCells;
  const overlayUnits = overlayCells * MAGIC_SWITCH_ARROW_VIEWBOX_SIZE;
  const overlayInsetUnits = (overlayCells - 1) * MAGIC_SWITCH_ARROW_VIEWBOX_SIZE / 2;
  const overlayCenterUnits = overlayUnits / 2;
  const overlayX = cell[1] + 0.5 - overlayCells / 2;
  const overlayY = cell[0] + 0.5 - overlayCells / 2;
  const markerArrowX = overlayInsetUnits;
  const markerArrowY = overlayInsetUnits;
  const orbitRadiusUnits = profile.arrowOrbitRadiusCells * MAGIC_SWITCH_ARROW_VIEWBOX_SIZE;
  const firstArrowTarget = {
    x: overlayCenterUnits + orbitRadiusUnits - (markerArrowX + MAGIC_SWITCH_ARROW_CENTRES.top[0]),
    y: overlayCenterUnits - (markerArrowY + MAGIC_SWITCH_ARROW_CENTRES.top[1]),
  };
  const secondArrowTarget = {
    x: overlayCenterUnits - orbitRadiusUnits - (markerArrowX + MAGIC_SWITCH_ARROW_CENTRES.bottom[0]),
    y: overlayCenterUnits - (markerArrowY + MAGIC_SWITCH_ARROW_CENTRES.bottom[1]),
  };
  const palette = lightBoard ? MAGIC_SWITCH_ARROW_PALETTE.light : MAGIC_SWITCH_ARROW_PALETTE.dark;
  const debugVisible = TEST_TIMING_ENABLED && debugGeometry;

  const resetArrowControls = useCallback(() => {
    fadeAnimationRef.current?.cancel();
    fadeAnimationRef.current = null;
    orbitControls.stop();
    liftControls.stop();
    firstArrowControls.stop();
    secondArrowControls.stop();
    if (fadeRef.current) fadeRef.current.style.opacity = '0';
    orbitControls.set({ rotate: 0 });
    liftControls.set({ y: 0, scale: 1 });
    firstArrowControls.set({ x: 0, y: 0, scale: 1 });
    secondArrowControls.set({ x: 0, y: 0, scale: 1 });
    setMarkerArrowOpacity(1, 0, 'linear');
  }, [firstArrowControls, liftControls, orbitControls, secondArrowControls, setMarkerArrowOpacity]);

  const animateFade = useCallback((
    from: number,
    to: number,
    durationMs: number,
    ease: readonly [number, number, number, number],
  ) => {
    const element = fadeRef.current;
    if (!element) return;
    fadeAnimationRef.current?.cancel();
    element.style.opacity = String(from);
    if (typeof element.animate === 'function' && durationMs > 0) {
      fadeAnimationRef.current = element.animate(
        [{ opacity: from }, { opacity: to }],
        {
          duration: durationMs,
          easing: easingString(ease),
          fill: 'forwards',
        },
      );
    } else {
      element.style.opacity = String(to);
      fadeAnimationRef.current = null;
    }
  }, []);

  const updatePhase = useCallback((next: MagicSwitchLandingPhase, id: number, speed: number) => {
    setPhase(next);
    onPhase(next, profile, speed);
    emitTestTiming('phase', id, { phase: next, timeScale: speed });
  }, [onPhase, profile]);

  const endRun = useCallback((run: ActiveRun, notifyDone: boolean) => {
    if (run.completed) return;
    run.completed = true;
    run.timers.forEach(timer => window.clearTimeout(timer));
    run.timers.clear();
    if (run.frameId !== null) {
      window.cancelAnimationFrame(run.frameId);
      run.frameId = null;
    }
    run.removeListeners();
    if (activeRunRef.current === run) activeRunRef.current = null;
    resetArrowControls();
    updatePhase('idle', run.id, run.speed);
    if (notifyDone) onDone(run.id);
  }, [onDone, resetArrowControls, updatePhase]);

  const cancel = useCallback(() => {
    const run = activeRunRef.current;
    if (run) endRun(run, true);
    else resetArrowControls();
  }, [endRun, resetArrowControls]);
  cancelRef.current = cancel;

  const start = useCallback((id: number, requestedTimeScale?: number) => {
    cancelRef.current();
    const speed = safeTimeScale(requestedTimeScale ?? timeScaleRef.current);
    if (paused || document.visibilityState === 'hidden') {
      resetArrowControls();
      onPhase('idle', profile, speed);
      onDone(id);
      return;
    }

    const run: ActiveRun = {
      id,
      speed,
      completed: false,
      timers: new Set(),
      frameId: null,
      removeListeners: () => {},
    };
    activeRunRef.current = run;
    resetArrowControls();

    const enterMs = scaledDurationMs(profile.enterMs, speed);
    const holdMs = scaledDurationMs(profile.holdMs, speed);
    const exitMs = scaledDurationMs(profile.exitMs, speed);
    const plannedRunMs = profile.enterMs + profile.holdMs + profile.exitMs;
    const failsafeMs = scaledDurationMs(
      Math.max(MAGIC_SWITCH_LANDING_CONFIG.failsafeMs, plannedRunMs + 1500),
      speed,
    );
    const enterTransition = { duration: enterMs / 1000, ease: profile.enterEase };

    updatePhase('enter', id, speed);
    setMarkerArrowOpacity(0, enterMs, easingString(profile.enterEase));
    animateFade(0, profile.arrowOpacity, enterMs, profile.enterEase);
    void liftControls.start({
      y: -profile.liftCells,
      scale: profile.liftScale,
      transition: enterTransition,
    });
    void firstArrowControls.start({
      x: firstArrowTarget.x,
      y: firstArrowTarget.y,
      scale: profile.arrowOrbitScale,
      transition: enterTransition,
    });
    void secondArrowControls.start({
      x: secondArrowTarget.x,
      y: secondArrowTarget.y,
      scale: profile.arrowOrbitScale,
      transition: enterTransition,
    });

    if (TEST_TIMING_ENABLED) {
      const firstFrameStart = performance.now();
      let probeFrame = 0;
      const pollFirstVisibleFrame = () => {
        if (activeRunRef.current !== run || run.completed) return;
        probeFrame += 1;
        const opacity = fadeRef.current
          ? Number(window.getComputedStyle(fadeRef.current).opacity)
          : 0;
        if (opacity > 0.001) {
          emitTestTiming('first-visible-frame', id, {
            opacity,
            probeFrame,
            latencyMs: performance.now() - firstFrameStart,
          });
          run.frameId = null;
          return;
        }
        if (performance.now() - firstFrameStart < 1500) {
          run.frameId = window.requestAnimationFrame(pollFirstVisibleFrame);
        } else {
          run.frameId = null;
        }
      };
      run.frameId = window.requestAnimationFrame(pollFirstVisibleFrame);
    }

    const schedule = (callback: () => void, delayMs: number) => {
      const timer = window.setTimeout(() => {
        run.timers.delete(timer);
        if (activeRunRef.current !== run || run.completed) return;
        callback();
      }, delayMs);
      run.timers.add(timer);
      return timer;
    };
    const finish = () => endRun(run, true);
    const abortForEnvironment = () => finish();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') abortForEnvironment();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', abortForEnvironment);
    window.addEventListener('resize', abortForEnvironment, { passive: true });
    window.addEventListener('orientationchange', abortForEnvironment, { passive: true });
    run.removeListeners = () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', abortForEnvironment);
      window.removeEventListener('resize', abortForEnvironment);
      window.removeEventListener('orientationchange', abortForEnvironment);
    };

    schedule(() => {
      updatePhase('hold', id, speed);
      if (profile.orbitMs > 0) {
        void orbitControls.start({
          rotate: profile.orbitDegrees,
          transition: {
            duration: scaledDurationMs(profile.orbitMs, speed) / 1000,
            ease: profile.orbitEase,
            repeat: Infinity,
          },
        });
      }
      schedule(() => {
        updatePhase('exit', id, speed);
        const currentOpacity = fadeRef.current
          ? Number(window.getComputedStyle(fadeRef.current).opacity)
          : profile.arrowOpacity;
        setMarkerArrowOpacity(1, exitMs, easingString(profile.exitEase));
        animateFade(currentOpacity, 0, exitMs, profile.exitEase);
        const exitTransition = { duration: exitMs / 1000, ease: profile.exitEase };
        orbitControls.stop();
        void orbitControls.start({ rotate: 0, transition: exitTransition });
        void liftControls.start({ y: 0, scale: 1, transition: exitTransition });
        void firstArrowControls.start({ x: 0, y: 0, scale: 1, transition: exitTransition });
        void secondArrowControls.start({ x: 0, y: 0, scale: 1, transition: exitTransition });
        schedule(finish, exitMs);
      }, holdMs);
    }, enterMs);

    schedule(finish, failsafeMs);
  }, [
    animateFade,
    endRun,
    firstArrowControls,
    firstArrowTarget.x,
    firstArrowTarget.y,
    liftControls,
    onDone,
    onPhase,
    orbitControls,
    paused,
    profile,
    resetArrowControls,
    secondArrowControls,
    secondArrowTarget.x,
    secondArrowTarget.y,
    setMarkerArrowOpacity,
    updatePhase,
  ]);
  startRef.current = start;

  useImperativeHandle(ref, () => ({
    start: (id, requestedTimeScale) => startRef.current(id, requestedTimeScale),
    cancel: () => cancelRef.current(),
  }), []);

  useEffect(() => {
    if (paused) cancelRef.current();
  }, [paused]);

  useEffect(() => () => {
    const run = activeRunRef.current;
    if (run) endRun(run, false);
    resetArrowControls();
  }, [endRun, resetArrowControls]);

  const debugCenter = overlayCenterUnits;
  const debugRadius = profile.arrowOrbitRadiusCells * MAGIC_SWITCH_ARROW_VIEWBOX_SIZE;
  const debugClearance = MAGIC_SWITCH_LANDING_CONFIG.pawnClearanceRadiusCells * MAGIC_SWITCH_ARROW_VIEWBOX_SIZE;

  return (
    <motion.g
      animate={liftControls}
      initial={{ y: 0, scale: 1 }}
      style={{
        transformBox: 'fill-box',
        transformOrigin: '50% 50%',
        willChange: phase === 'idle' ? undefined : 'transform',
      }}
      pointerEvents="none"
    >
      <svg
        x={overlayX}
        y={overlayY}
        width={overlayCells}
        height={overlayCells}
        viewBox={`0 0 ${overlayUnits} ${overlayUnits}`}
        overflow="visible"
        pointerEvents="none"
        aria-hidden="true"
        data-phase={phase}
        data-testid="magic-switch-landing-overlay"
        className="magic-switch-landing"
        style={{ overflow: 'visible', pointerEvents: 'none' }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={palette.start}/>
            <stop offset="1" stopColor={palette.end}/>
          </linearGradient>
          <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
            <path
              d={`M0 0 H${overlayUnits} V${overlayUnits} H0 Z M${debugCenter - debugClearance},${debugCenter} a${debugClearance},${debugClearance} 0 1,0 ${debugClearance * 2},0 a${debugClearance},${debugClearance} 0 1,0 ${-debugClearance * 2},0`}
              clipRule="evenodd"
            />
          </clipPath>
        </defs>
        <g
          ref={fadeRef}
          style={{ opacity: 0 }}
          className="magic-switch-landing__fade"
          clipPath={`url(#${clipId})`}
          pointerEvents="none"
        >
          <motion.g
            animate={orbitControls}
            initial={{ rotate: 0 }}
            className="magic-switch-landing__orbit"
            style={{
              transformBox: 'view-box',
              transformOrigin: '50% 50%',
              willChange: phase === 'idle' ? undefined : 'transform',
            }}
            pointerEvents="none"
          >
            <g transform={`translate(${markerArrowX} ${markerArrowY})`} pointerEvents="none">
              <motion.g
                animate={firstArrowControls}
                initial={{ x: 0, y: 0, scale: 1 }}
                className="magic-switch-landing__arrow"
                style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
                pointerEvents="none"
              >
                <path
                  d={MAGIC_SWITCH_ARROW_TOP}
                  fill={`url(#${gradientId})`}
                  stroke={palette.stroke}
                  strokeWidth={lightBoard ? '2.5' : '1.5'}
                  strokeLinejoin="round"
                />
                {lightBoard && (
                  <path
                    d={MAGIC_SWITCH_ARROW_TOP}
                    fill="none"
                    stroke={MAGIC_SWITCH_ARROW_PALETTE.highlight}
                    strokeWidth="0.8"
                    strokeLinejoin="round"
                  />
                )}
              </motion.g>
              <motion.g
                animate={secondArrowControls}
                initial={{ x: 0, y: 0, scale: 1 }}
                className="magic-switch-landing__arrow"
                style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
                pointerEvents="none"
              >
                <path
                  d={MAGIC_SWITCH_ARROW_BOTTOM}
                  fill={`url(#${gradientId})`}
                  stroke={palette.stroke}
                  strokeWidth={lightBoard ? '2.5' : '1.5'}
                  strokeLinejoin="round"
                />
                {lightBoard && (
                  <path
                    d={MAGIC_SWITCH_ARROW_BOTTOM}
                    fill="none"
                    stroke={MAGIC_SWITCH_ARROW_PALETTE.highlight}
                    strokeWidth="0.8"
                    strokeLinejoin="round"
                  />
                )}
              </motion.g>
            </g>
          </motion.g>
        </g>
        {debugVisible && (
          <g
            data-testid="magic-switch-orbit-debug"
            className="magic-switch-landing__debug"
            fill="none"
            pointerEvents="none"
          >
            <rect
              x="0.5"
              y="0.5"
              width={overlayUnits - 1}
              height={overlayUnits - 1}
              stroke="#FF42D0"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <circle
              cx={debugCenter}
              cy={debugCenter}
              r={debugRadius}
              stroke="#FFD166"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <circle
              cx={debugCenter}
              cy={debugCenter}
              r={debugClearance}
              stroke="#7EE7FF"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <path
              d={`M${debugCenter - 7},${debugCenter} H${debugCenter + 7} M${debugCenter},${debugCenter - 7} V${debugCenter + 7}`}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <circle cx={debugCenter} cy={debugCenter} r="2.5" fill="#FF42D0" stroke="none"/>
          </g>
        )}
      </svg>
    </motion.g>
  );
});

export default MagicSwitchLandingFX;
