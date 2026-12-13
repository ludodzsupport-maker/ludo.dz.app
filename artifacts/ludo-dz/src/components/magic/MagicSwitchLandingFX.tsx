import { createPortal } from "react-dom";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  type MotionValue,
} from "framer-motion";
import { MAGIC_SWITCH_ARROW_PALETTE } from "./magic-switch-geometry";
import "./magic-switch-landing.css";

export type MagicSwitchLandingPhase = "idle" | "enter" | "hold" | "exit";
export type MagicSwitchFreezeAngle = 0 | 90 | 180 | 270;

/** The only tuning surface for the Switch landing effect. */
export const MAGIC_SWITCH_LANDING_CONFIG = {
  failsafeMs: 7000,
  failsafeMarginMs: 1500,
  orbit: {
    centerYOffsetCells: 0.2,
    radiusCells: 0.85,
    perspectivePx: 120,
    tiltDegrees: 68,
    arcDegrees: 100,
    orientationOffsetDegrees: 45,
    arrowSeparationDegrees: 180,
    bodyWidthCells: 0.105,
    headWidthCells: 0.23,
    headLengthCells: 0.19,
    tailWidthExponent: 0.72,
    pathStepDegrees: 3,
    outlineWidthPx: 0.85,
    highlightWidthPx: 0.65,
    highlightOpacity: 0.92,
    periodMs: 4000,
    revolutions: 1,
    rampMs: 600,
    accelerationEase: [0.42, 0, 0.58, 0.58] as const,
    decelerationEase: [0.42, 0.42, 0.58, 1] as const,
    backOpacity: 0.55,
    startScale: 0.4,
    clipOverlapCells: 0.025,
    layerBoundsMarginCells: 0.25,
  },
  standard: {
    enterMs: 360,
    holdMs: 4500,
    exitMs: 360,
    liftCells: 0.6,
    liftScale: 1.06,
    swayDegrees: 7,
    swayPeriodMs: 1900,
    driftCells: 0.065,
    driftPeriodMs: 2700,
    bobCells: 0.078,
    bobPeriodMs: 2300,
    shadowScale: 0.78,
    shadowOpacity: 0.2,
    shadowBreatheScale: 0.025,
    shadowBreatheOpacity: 0.04,
    orbitEnabled: true,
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
    orbitEnabled: false,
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
  start: (
    id: number,
    pid: string,
    requestedTimeScale?: number,
    freezeAngle?: MagicSwitchFreezeAngle | null,
  ) => void;
  /** Stops immediately and restores every animated value to its baseline. */
  cancel: () => void;
}

interface Props {
  cell: readonly [number, number];
  lightBoard: boolean;
  paused: boolean;
  timeScale: number;
  debugGeometry: boolean;
  getPawnPosition: (pid: string) => readonly [number, number] | null;
  getBackLayerHost: () => SVGGElement | null;
  setMarkerArrowOpacity: (
    opacity: number,
    durationMs: number,
    easing: string,
  ) => void;
  /**
   * Step 3: when present, the hold phase has no timer of its own — it keeps
   * orbiting until this resolves with the chosen pawn id (or null for "no
   * target"/abort). Step 4 plugs the swap in here without touching the FX.
   * When absent, the profile's fixed holdMs applies exactly as before.
   */
  requestHoldChoice?: (() => Promise<string | null>) | null;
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
  freezeAngle: MagicSwitchFreezeAngle | null;
  /**
   * Step 3: true while the hold phase waits for a player/computer choice.
   * Such a run has no own hold timer and must NOT be cancelled by pause or by
   * a viewport change — only by a real teardown (unmount / pagehide / abort).
   */
  choiceMode: boolean;
  completed: boolean;
  timers: Set<number>;
  frameId: number | null;
  animations: Array<{ stop: () => void }>;
  removeListeners: () => void;
}

interface Point {
  x: number;
  y: number;
}

interface OrbitArrowGeometry {
  path: string;
  highlightPath: string;
}

const TEST_TIMING_ENABLED = import.meta.env.VITE_MAGIC_SWITCH_TEST === "1";

function emitTestTiming(
  event: string,
  id: number,
  extra: Record<string, unknown> = {},
) {
  if (!TEST_TIMING_ENABLED || typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("magic-switch-test-timing", {
      detail: { event, id, at: performance.now(), ...extra },
    }),
  );
}

function safeTimeScale(value: number) {
  return Number.isFinite(value) ? Math.max(0.1, Math.min(1, value)) : 1;
}

function scaledDurationMs(durationMs: number, speed: number) {
  return durationMs <= 0 ? 0 : Math.max(1, Math.round(durationMs / speed));
}

function easingString(ease: readonly [number, number, number, number]) {
  return `cubic-bezier(${ease.join(", ")})`;
}

function fmt(value: number) {
  return Number(value.toFixed(5));
}

/**
 * Build one clockwise curved ribbon arrow. The paired copy is the same path
 * rotated 180 degrees, so the two heads always chase in the same direction.
 */
function createRingArrowGeometry(): OrbitArrowGeometry {
  const orbit = MAGIC_SWITCH_LANDING_CONFIG.orbit;
  const radius = orbit.radiusCells;
  const startAngle =
    ((orbit.orientationOffsetDegrees - orbit.arcDegrees / 2) * Math.PI) / 180;
  const endAngle =
    ((orbit.orientationOffsetDegrees + orbit.arcDegrees / 2) * Math.PI) / 180;
  const headSweep = Math.min(
    endAngle - startAngle,
    orbit.headLengthCells / radius,
  );
  const bodyEndAngle = endAngle - headSweep;
  const sampleCount = Math.max(
    16,
    Math.ceil(((bodyEndAngle - startAngle) * 180) / Math.PI / orbit.pathStepDegrees),
  );
  const pointAt = (angle: number): Point => ({
    x: radius * Math.cos(angle),
    y: radius * Math.sin(angle),
  });
  const radialAt = (angle: number): Point => ({
    x: Math.cos(angle),
    y: Math.sin(angle),
  });
  const pathPoint = (point: Point) => `${fmt(point.x)},${fmt(point.y)}`;
  const outer: Point[] = [];
  const inner: Point[] = [];

  for (let index = 0; index <= sampleCount; index += 1) {
    const t = index / sampleCount;
    const angle = startAngle + (bodyEndAngle - startAngle) * t;
    const point = pointAt(angle);
    const radial = radialAt(angle);
    const width = orbit.bodyWidthCells * Math.pow(t, orbit.tailWidthExponent);
    outer.push({
      x: point.x + (radial.x * width) / 2,
      y: point.y + (radial.y * width) / 2,
    });
    inner.push({
      x: point.x - (radial.x * width) / 2,
      y: point.y - (radial.y * width) / 2,
    });
  }

  const headBase = pointAt(bodyEndAngle);
  const headRadial = radialAt(bodyEndAngle);
  const headTip = pointAt(endAngle);
  const headOuter = {
    x: headBase.x + (headRadial.x * orbit.headWidthCells) / 2,
    y: headBase.y + (headRadial.y * orbit.headWidthCells) / 2,
  };
  const headInner = {
    x: headBase.x - (headRadial.x * orbit.headWidthCells) / 2,
    y: headBase.y - (headRadial.y * orbit.headWidthCells) / 2,
  };
  const path = [
    `M ${pathPoint(outer[0])}`,
    ...outer.slice(1).map((point) => `L ${pathPoint(point)}`),
    `L ${pathPoint(headOuter)}`,
    `L ${pathPoint(headTip)}`,
    `L ${pathPoint(headInner)}`,
    ...inner
      .slice(0, -1)
      .reverse()
      .map((point) => `L ${pathPoint(point)}`),
    "Z",
  ].join(" ");

  // A fine highlight follows the outer edge of the shaft and stops before the
  // arrowhead, echoing the marker's bright leading edge without a filter.
  const highlightStartIndex = Math.max(2, Math.floor(sampleCount * 0.12));
  const highlightEndIndex = Math.max(
    highlightStartIndex + 2,
    Math.floor(sampleCount * 0.88),
  );
  const highlightPath = [
    `M ${pathPoint(outer[highlightStartIndex])}`,
    ...outer
      .slice(highlightStartIndex + 1, highlightEndIndex + 1)
      .map((point) => `L ${pathPoint(point)}`),
  ].join(" ");

  return { path, highlightPath };
}

const ORBIT_ARROW = createRingArrowGeometry();
type NumericMotionValue = MotionValue<number>;

interface OrbitLayerProps {
  layer: "back" | "front";
  pawnPosition: readonly [number, number];
  lightBoard: boolean;
  phase: MagicSwitchLandingPhase;
  gradientId: string;
  orbitAngle: NumericMotionValue;
  orbitOpacity: NumericMotionValue;
  orbitScale: NumericMotionValue;
  liftY: NumericMotionValue;
  liftScale: NumericMotionValue;
}

/**
 * One static half-clip containing a copy of the same spinning ring. The rear
 * copy is portaled behind PawnToken; the front copy sits above the pawn.
 */
function MagicSwitchOrbitLayer({
  layer,
  pawnPosition,
  lightBoard,
  phase,
  gradientId,
  orbitAngle,
  orbitOpacity,
  orbitScale,
  liftY,
  liftScale,
}: OrbitLayerProps) {
  const isBack = layer === "back";
  const orbit = MAGIC_SWITCH_LANDING_CONFIG.orbit;
  const palette = lightBoard
    ? MAGIC_SWITCH_ARROW_PALETTE.light
    : MAGIC_SWITCH_ARROW_PALETTE.dark;
  const active = phase !== "idle";
  const extent = orbit.radiusCells + orbit.layerBoundsMarginCells;
  const overlap = orbit.clipOverlapCells;
  const clipY = isBack ? -extent : -overlap;
  const clipHeight = extent + overlap;
  const clipViewBoxY = clipY;

  return (
    <motion.g
      className="magic-switch-landing__layer"
      data-testid={
        TEST_TIMING_ENABLED
          ? isBack
            ? "magic-switch-orbit-back-layer"
            : "magic-switch-landing-overlay"
          : undefined
      }
      data-phase={TEST_TIMING_ENABLED ? phase : undefined}
      data-orbit-anchor-x={TEST_TIMING_ENABLED ? pawnPosition[0] : undefined}
      data-orbit-anchor-y={TEST_TIMING_ENABLED ? pawnPosition[1] : undefined}
      style={{
        y: liftY,
        scale: liftScale,
        transformBox: "fill-box",
        transformOrigin: "50% 50%",
        willChange: active ? "transform" : undefined,
      }}
      pointerEvents="none"
      aria-hidden="true"
    >
      <g
        transform={`translate(${pawnPosition[0]} ${pawnPosition[1] + orbit.centerYOffsetCells})`}
      >
        <svg
          className="magic-switch-landing__perspective"
          data-testid={
            TEST_TIMING_ENABLED
              ? `magic-switch-orbit-perspective-${layer}`
              : undefined
          }
          x={-extent}
          y={-extent}
          width={extent * 2}
          height={extent * 2}
          viewBox={`${-extent} ${-extent} ${extent * 2} ${extent * 2}`}
          preserveAspectRatio="none"
          overflow="visible"
          style={{
            transform: `perspective(${orbit.perspectivePx}px) rotateX(${orbit.tiltDegrees}deg)`,
            transformBox: "fill-box",
            transformOrigin: "50% 50%",
            transformStyle: "preserve-3d",
            willChange: active ? "transform" : undefined,
          }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={gradientId}
              gradientUnits="userSpaceOnUse"
              x1={-orbit.radiusCells}
              y1={-orbit.radiusCells}
              x2={orbit.radiusCells}
              y2={orbit.radiusCells}
            >
              <stop stopColor={palette.start} />
              <stop offset="1" stopColor={palette.end} />
            </linearGradient>
          </defs>
          <svg
            className="magic-switch-landing__clip"
            data-testid={
              TEST_TIMING_ENABLED
                ? `magic-switch-orbit-${layer}-clip`
                : undefined
            }
            x={-extent}
            y={clipY}
            width={extent * 2}
            height={clipHeight}
            viewBox={`${-extent} ${clipViewBoxY} ${extent * 2} ${clipHeight}`}
            preserveAspectRatio="none"
            overflow="hidden"
            opacity={isBack ? orbit.backOpacity : 1}
            aria-hidden="true"
          >
            <motion.g
              data-testid={
                TEST_TIMING_ENABLED
                  ? `magic-switch-orbit-ring-${layer}`
                  : undefined
              }
              style={{
                scale: orbitScale,
                opacity: orbitOpacity,
                transformBox: "fill-box",
                transformOrigin: "50% 50%",
                willChange: active ? "transform, opacity" : undefined,
              }}
              pointerEvents="none"
            >
              <motion.g
                className="magic-switch-landing__rotation"
                data-testid={
                  TEST_TIMING_ENABLED
                    ? `magic-switch-orbit-rotation-${layer}`
                    : undefined
                }
                style={{
                  rotate: orbitAngle,
                  transformBox: "fill-box",
                  transformOrigin: "50% 50%",
                  willChange: active ? "transform" : undefined,
                }}
                pointerEvents="none"
              >
                <g
                  data-testid={
                    TEST_TIMING_ENABLED
                      ? `magic-switch-orbit-svg-${layer}`
                      : undefined
                  }
                  data-arc-degrees={
                    TEST_TIMING_ENABLED ? orbit.arcDegrees : undefined
                  }
                  data-arrow-separation-degrees={
                    TEST_TIMING_ENABLED
                      ? orbit.arrowSeparationDegrees
                      : undefined
                  }
                >
                  <path
                    data-testid={
                      TEST_TIMING_ENABLED
                        ? `magic-switch-orbit-arrow-a-${layer}`
                        : undefined
                    }
                    d={ORBIT_ARROW.path}
                    fill={`url(#${gradientId})`}
                    stroke={palette.stroke}
                    strokeWidth={orbit.outlineWidthPx}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={ORBIT_ARROW.highlightPath}
                    fill="none"
                    stroke={MAGIC_SWITCH_ARROW_PALETTE.highlight}
                    strokeWidth={orbit.highlightWidthPx}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={orbit.highlightOpacity}
                    vectorEffect="non-scaling-stroke"
                  />
                  <g transform={`rotate(${orbit.arrowSeparationDegrees})`}>
                    <path
                      data-testid={
                        TEST_TIMING_ENABLED
                          ? `magic-switch-orbit-arrow-b-${layer}`
                          : undefined
                      }
                      d={ORBIT_ARROW.path}
                      fill={`url(#${gradientId})`}
                      stroke={palette.stroke}
                      strokeWidth={orbit.outlineWidthPx}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={ORBIT_ARROW.highlightPath}
                      fill="none"
                      stroke={MAGIC_SWITCH_ARROW_PALETTE.highlight}
                      strokeWidth={orbit.highlightWidthPx}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={orbit.highlightOpacity}
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                </g>
              </motion.g>
            </motion.g>
          </svg>
        </svg>
      </g>
    </motion.g>
  );
}

/**
 * Pre-mounted controller, so a landing never waits for a React phase render.
 * The pawn owns its existing lift/sway; the ring mirrors lift/scale only and
 * stays at the resolved pawn anchor instead of following sway rotation.
 */
const MagicSwitchLandingFX = forwardRef<MagicSwitchLandingFXHandle, Props>(
  function MagicSwitchLandingFX(
    {
      cell,
      lightBoard,
      paused,
      timeScale,
      debugGeometry,
      getPawnPosition,
      getBackLayerHost,
      setMarkerArrowOpacity,
      requestHoldChoice,
      onPhase,
      onDone,
    },
    ref,
  ) {
    const reducedMotion = useReducedMotion() === true;
    const profile: MagicSwitchLandingProfile = reducedMotion
      ? MAGIC_SWITCH_LANDING_CONFIG.reduced
      : MAGIC_SWITCH_LANDING_CONFIG.standard;
    const [phase, setPhase] = useState<MagicSwitchLandingPhase>("idle");
    const [pawnPosition, setPawnPosition] = useState<readonly [number, number]>(
      [cell[1] + 0.5, cell[0] + 0.5],
    );
    const [backLayerHost, setBackLayerHost] = useState<SVGGElement | null>(
      null,
    );
    const orbitAngle = useMotionValue(0);
    const orbitOpacity = useMotionValue(0);
    const orbitScale = useMotionValue(MAGIC_SWITCH_LANDING_CONFIG.orbit.startScale);
    const liftY = useMotionValue(0);
    const liftScale = useMotionValue(1);
    const activeRunRef = useRef<ActiveRun | null>(null);
    const startRef = useRef<
      (
        id: number,
        pid: string,
        requestedTimeScale?: number,
        requestedFreezeAngle?: MagicSwitchFreezeAngle | null,
      ) => void
    >(() => {});
    const cancelRef = useRef<() => void>(() => {});
    const timeScaleRef = useRef(timeScale);
    const gradientBase = `magic-switch-landing-${useId().replace(/:/g, "")}`;
    timeScaleRef.current = timeScale;

    const debugVisible = TEST_TIMING_ENABLED && debugGeometry;

    useLayoutEffect(() => {
      const host = getBackLayerHost();
      if (host) setBackLayerHost(host);
    }, [getBackLayerHost]);

    const resetMotionValues = useCallback(() => {
      orbitAngle.stop();
      orbitOpacity.stop();
      orbitScale.stop();
      liftY.stop();
      liftScale.stop();
      orbitAngle.set(0);
      orbitOpacity.set(0);
      orbitScale.set(MAGIC_SWITCH_LANDING_CONFIG.orbit.startScale);
      liftY.set(0);
      liftScale.set(1);
      setMarkerArrowOpacity(1, 0, "linear");
    }, [liftScale, liftY, orbitAngle, orbitOpacity, orbitScale, setMarkerArrowOpacity]);

    const updatePhase = useCallback(
      (next: MagicSwitchLandingPhase, id: number, speed: number) => {
        setPhase(next);
        onPhase(next, profile, speed);
        emitTestTiming("phase", id, { phase: next, timeScale: speed });
      },
      [onPhase, profile],
    );

    const endRun = useCallback(
      (run: ActiveRun, notifyDone: boolean) => {
        if (run.completed) return;
        run.completed = true;
        run.timers.forEach((timer) => window.clearTimeout(timer));
        run.timers.clear();
        run.animations.forEach((animation) => animation.stop());
        run.animations = [];
        if (run.frameId !== null) {
          window.cancelAnimationFrame(run.frameId);
          run.frameId = null;
        }
        run.removeListeners();
        if (activeRunRef.current === run) activeRunRef.current = null;
        resetMotionValues();
        updatePhase("idle", run.id, run.speed);
        if (notifyDone) onDone(run.id);
      },
      [onDone, resetMotionValues, updatePhase],
    );

    const cancel = useCallback(() => {
      const run = activeRunRef.current;
      if (run) endRun(run, true);
      else resetMotionValues();
    }, [endRun, resetMotionValues]);
    cancelRef.current = cancel;

    const start = useCallback(
      (
        id: number,
        pid: string,
        requestedTimeScale?: number,
        requestedFreezeAngle?: MagicSwitchFreezeAngle | null,
      ) => {
        cancelRef.current();
        const speed = safeTimeScale(requestedTimeScale ?? timeScaleRef.current);
        const anchor =
          getPawnPosition(pid) ?? ([cell[1] + 0.5, cell[0] + 0.5] as const);
        setPawnPosition(anchor);
        const freeze = TEST_TIMING_ENABLED &&
          (requestedFreezeAngle === 0 || requestedFreezeAngle === 90 ||
            requestedFreezeAngle === 180 || requestedFreezeAngle === 270)
          ? requestedFreezeAngle
          : null;

        if (paused || document.visibilityState === "hidden") {
          resetMotionValues();
          setPhase("idle");
          onPhase("idle", profile, speed);
          onDone(id);
          return;
        }

        const choiceMode = typeof requestHoldChoice === "function";
        const run: ActiveRun = {
          id,
          speed,
          freezeAngle: freeze,
          choiceMode,
          completed: false,
          timers: new Set(),
          frameId: null,
          animations: [],
          removeListeners: () => {},
        };
        activeRunRef.current = run;
        resetMotionValues();

        const enterMs = scaledDurationMs(profile.enterMs, speed);
        const holdMs = scaledDurationMs(profile.holdMs, speed);
        const exitMs = scaledDurationMs(profile.exitMs, speed);
        const plannedRunMs = profile.enterMs + profile.holdMs + profile.exitMs;
        const failsafeMs = scaledDurationMs(
          Math.max(
            MAGIC_SWITCH_LANDING_CONFIG.failsafeMs,
            plannedRunMs + MAGIC_SWITCH_LANDING_CONFIG.failsafeMarginMs,
          ),
          speed,
        );
        const orbit = MAGIC_SWITCH_LANDING_CONFIG.orbit;

        const schedule = (callback: () => void, delayMs: number) => {
          const timer = window.setTimeout(() => {
            run.timers.delete(timer);
            if (activeRunRef.current !== run || run.completed) return;
            callback();
          }, delayMs);
          run.timers.add(timer);
          return timer;
        };
        const addAnimation = (animation: { stop: () => void }) => {
          run.animations.push(animation);
          return animation;
        };
        const animateValue = (
          value: MotionValue<number>,
          target: number,
          durationMs: number,
          ease: readonly [number, number, number, number],
          delayMs = 0,
        ) => {
          const begin = () => {
            if (activeRunRef.current !== run || run.completed) return;
            if (durationMs <= 0) value.set(target);
            else
              addAnimation(
                animate(value, target, { duration: durationMs / 1000, ease }),
              );
          };
          if (delayMs > 0) schedule(begin, delayMs);
          else begin();
        };
        const finish = () => endRun(run, true);

        updatePhase("enter", id, speed);
        if (profile.orbitEnabled) {
          setMarkerArrowOpacity(0, enterMs, easingString(profile.enterEase));
          animateValue(orbitScale, 1, enterMs, profile.enterEase);
          animateValue(orbitOpacity, 1, enterMs, profile.enterEase);
        } else {
          setMarkerArrowOpacity(1, 0, "linear");
        }

        animateValue(liftY, -profile.liftCells, enterMs, profile.enterEase);
        animateValue(liftScale, profile.liftScale, enterMs, profile.enterEase);

        if (TEST_TIMING_ENABLED) {
          const firstFrameStart = performance.now();
          let probeFrame = 0;
          const pollFirstVisibleFrame = () => {
            if (activeRunRef.current !== run || run.completed) return;
            probeFrame += 1;
            const opacity = orbitOpacity.get();
            if (opacity > 0.001) {
              emitTestTiming("first-visible-frame", id, {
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

        // A recording run ends when its environment changes (unchanged Step 2
        // behaviour). A CHOICE run must survive every one of those events — a
        // hidden tab, an address-bar resize or a rotation may not cancel the
        // swap — so it only honours a real teardown (pagehide / unmount) and
        // delegates pause/resume to the selection store.
        const abortForEnvironment = () => finish();
        const onVisibilityChange = () => {
          if (document.visibilityState === "hidden" && !run.choiceMode) abortForEnvironment();
        };
        const onEnvironmentAbort = () => {
          if (!run.choiceMode) abortForEnvironment();
        };
        const onPageHide = () => abortForEnvironment();
        document.addEventListener("visibilitychange", onVisibilityChange);
        window.addEventListener("pagehide", onPageHide);
        window.addEventListener("resize", onEnvironmentAbort, { passive: true });
        window.addEventListener("orientationchange", onEnvironmentAbort, {
          passive: true,
        });
        run.removeListeners = () => {
          document.removeEventListener("visibilitychange", onVisibilityChange);
          window.removeEventListener("pagehide", onPageHide);
          window.removeEventListener("resize", onEnvironmentAbort);
          window.removeEventListener("orientationchange", onEnvironmentAbort);
        };

        // ── Exit: identical for both hold modes ───────────────────────────
        const beginExit = () => {
          updatePhase("exit", id, speed);
          run.animations.forEach((animation) => animation.stop());
          run.animations = [];
          if (profile.orbitEnabled) {
            if (run.freezeAngle === null) {
              // Pin the final pose to an exact whole revolution before handoff.
              orbitAngle.set(orbit.revolutions * 360);
            }
            animateValue(orbitOpacity, 0, exitMs, profile.exitEase);
            animateValue(
              orbitScale,
              orbit.startScale,
              exitMs,
              profile.exitEase,
            );
            setMarkerArrowOpacity(
              1,
              exitMs,
              easingString(profile.exitEase),
            );
          }
          animateValue(liftY, 0, exitMs, profile.exitEase);
          animateValue(liftScale, 1, exitMs, profile.exitEase);
        };
        const finishExit = () => {
          if (activeRunRef.current !== run || run.completed) return;
          beginExit();
          schedule(finish, exitMs);
        };

        // ── Hold: two modes, one shared orbit choreography ────────────────
        // A choice-mode hold has no duration of its own; it keeps orbiting
        // until the awaited promise resolves, then exits. Everything else
        // (recording runs, no requestHoldChoice) keeps holdMs untouched.
        const startHoldOrbit = (orbitRunMs: number) => {
          if (!profile.orbitEnabled || orbitRunMs <= 0) return;
          if (run.freezeAngle !== null) {
            orbitAngle.set(run.freezeAngle);
            emitTestTiming("freeze-angle", id, { angle: run.freezeAngle });
            return;
          }
          const effectiveMs = Math.max(orbitRunMs, scaledDurationMs(orbit.rampMs, speed) * 2);
          const rampMs = Math.min(
            scaledDurationMs(orbit.rampMs, speed),
            Math.floor(effectiveMs / 2),
          );
          const periodMs = scaledDurationMs(orbit.periodMs, speed);
          const revolutionDegrees = orbit.revolutions * 360;
          const rampDegrees = 0.5 * (360 / periodMs) * rampMs;
          const cruiseDegrees = revolutionDegrees - 2 * rampDegrees;
          const rampFraction = rampMs / effectiveMs;
          addAnimation(
            animate(
              orbitAngle,
              [
                0,
                rampDegrees,
                rampDegrees + cruiseDegrees,
                revolutionDegrees,
              ],
              {
                duration: effectiveMs / 1000,
                times: [0, rampFraction, 1 - rampFraction, 1],
                ease: [
                  orbit.accelerationEase,
                  "linear",
                  orbit.decelerationEase,
                ],
              },
            ),
          );
        };

        schedule(() => {
          updatePhase("hold", id, speed);
          if (choiceMode && requestHoldChoice) {
            // Orbit for one planned revolution (or the full standard hold when
            // slowed), then keep the ring alive on its final pose while the
            // choice is pending. No timer, no polling, no per-frame React work.
            const plannedHold = Math.max(holdMs, scaledDurationMs(orbit.periodMs, speed));
            startHoldOrbit(plannedHold);
            let settled = false;
            const settleWith = (pid: string | null, why: string) => {
              if (settled) return;
              settled = true;
              if (activeRunRef.current !== run || run.completed) return;
              emitTestTiming("choice-resolved", id, { pid, source: why });
              finishExit();
            };
            requestHoldChoice().then(
              (pid) => settleWith(pid ?? null, "choice"),
              () => settleWith(null, "choice-rejected"),
            );
            return;
          }
          if (profile.orbitEnabled && profile.holdMs > 0) startHoldOrbit(holdMs);
          schedule(finishExit, holdMs);
        }, enterMs);

        // Choice mode owns its own end-of-run safety through the selection
        // store (which fails safe to a mandatory target or an abort), so the
        // fixed recording failsafe must not cut a legitimate pending choice.
        if (!choiceMode) schedule(finish, failsafeMs);
      },
      [
        cell,
        endRun,
        getPawnPosition,
        liftScale,
        liftY,
        onDone,
        onPhase,
        orbitAngle,
        orbitOpacity,
        orbitScale,
        paused,
        profile,
        requestHoldChoice,
        resetMotionValues,
        setMarkerArrowOpacity,
        updatePhase,
      ],
    );
    startRef.current = start;

    useImperativeHandle(
      ref,
      () => ({
        start: (id, pid, requestedTimeScale, requestedFreezeAngle) =>
          startRef.current(id, pid, requestedTimeScale, requestedFreezeAngle),
        cancel: () => cancelRef.current(),
      }),
      [],
    );

    useEffect(() => {
      // A choice-mode hold is paused by the selection store, not cancelled:
      // opening settings (or any other `paused` cause) must not dodge the swap.
      if (paused && !activeRunRef.current?.choiceMode) cancelRef.current();
    }, [paused]);

    useEffect(
      () => () => {
        const run = activeRunRef.current;
        if (run) endRun(run, false);
        resetMotionValues();
      },
      [endRun, resetMotionValues],
    );

    const orbit = MAGIC_SWITCH_LANDING_CONFIG.orbit;
    const frontGradientId = `${gradientBase}-front-fill`;
    const backGradientId = `${gradientBase}-back-fill`;
    const debugExtent = orbit.radiusCells + orbit.layerBoundsMarginCells;
    const debugLayer = debugVisible ? (
      <g
        data-testid="magic-switch-orbit-debug"
        className="magic-switch-landing__debug"
        pointerEvents="none"
      >
        <g
          transform={`translate(${pawnPosition[0]} ${pawnPosition[1] + orbit.centerYOffsetCells})`}
        >
          <motion.g
            style={{
              y: liftY,
              scale: liftScale,
              transformBox: "fill-box",
              transformOrigin: "50% 50%",
            }}
          >
            <svg
              x={-debugExtent}
              y={-debugExtent}
              width={debugExtent * 2}
              height={debugExtent * 2}
              viewBox={`${-debugExtent} ${-debugExtent} ${debugExtent * 2} ${debugExtent * 2}`}
              preserveAspectRatio="none"
              overflow="visible"
              className="magic-switch-landing__perspective"
              style={{
                transform: `perspective(${orbit.perspectivePx}px) rotateX(${orbit.tiltDegrees}deg)`,
                transformBox: "fill-box",
                transformOrigin: "50% 50%",
                transformStyle: "preserve-3d",
              }}
              aria-hidden="true"
            >
              <ellipse
                data-testid="magic-switch-orbit-debug-ellipse"
                cx="0"
                cy="0"
                rx={orbit.radiusCells}
                ry={orbit.radiusCells}
                fill="none"
                stroke="#FFD166"
                strokeWidth="1.1"
                strokeDasharray="3 2"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                data-testid="magic-switch-orbit-debug-ring-center"
                cx="0"
                cy="0"
                r="0.035"
                fill="#FF42D0"
                stroke="#FFFFFF"
                strokeWidth="0.7"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </motion.g>
        </g>
        <g transform={`translate(${pawnPosition[0]} ${pawnPosition[1]})`}>
          <path
            data-testid="magic-switch-orbit-debug-pawn-center"
            d="M -0.075 0 H 0.075 M 0 -0.075 V 0.075"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.1"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx="0" cy="0" r="0.025" fill="#FFFFFF" stroke="none" />
        </g>
      </g>
    ) : null;

    const backLayer = backLayerHost
      ? createPortal(
          <MagicSwitchOrbitLayer
            layer="back"
            pawnPosition={pawnPosition}
            lightBoard={lightBoard}
            phase={phase}
            gradientId={backGradientId}
            orbitAngle={orbitAngle}
            orbitOpacity={orbitOpacity}
            orbitScale={orbitScale}
            liftY={liftY}
            liftScale={liftScale}
          />,
          backLayerHost,
        )
      : null;

    return (
      <>
        <MagicSwitchOrbitLayer
          layer="front"
          pawnPosition={pawnPosition}
          lightBoard={lightBoard}
          phase={phase}
          gradientId={frontGradientId}
          orbitAngle={orbitAngle}
          orbitOpacity={orbitOpacity}
          orbitScale={orbitScale}
          liftY={liftY}
          liftScale={liftScale}
        />
        {debugLayer}
        {backLayer}
      </>
    );
  },
);

export default MagicSwitchLandingFX;
