import { memo, type CSSProperties, useEffect, useRef } from 'react';

import './MagicSpider.css';

import {
  currentSpiderHidden,
  currentSpiderLegsEnabled,
  currentSpiderMotionAmplitude,
  currentSpiderMotionEnabled,
  currentSpiderMotionSpeed,
  currentSpiderTilt,
  SPIDER_BASE_ROTATION_DEG,
  SPIDER_BODY_D,
  SPIDER_IDLE_MOTION,
  SPIDER_INK,
  SPIDER_PATH_SPAN,
  SPIDER_SILVER,
  SPIDER_SPAN_CELLS,
} from '../../lib/magic/magic-spider-config';
import { buildSpiderTurnPlan, type SpiderKeyframe } from '../../lib/magic/magic-spider-gait';
import { SPIDER_LEG_BONES, type SpiderBoneName } from '../../lib/magic/magic-spider-bones';

const SPIDER_LEG_ORDER = ['L1', 'L2', 'L3', 'L4', 'R1', 'R2', 'R3', 'R4'] as const;

interface MagicSpiderProps {
  /** Board-space X of the spider's waist pivot (cell centre). */
  x: number;
  /** Board-space Y of the spider's waist pivot (cell centre). */
  y: number;
  /** Clockwise orientation in degrees; 0 = traced head-up orientation. */
  rotation?: number;
  /** On-screen span of the animal in board cells. */
  spanCells?: number;
  /** Fill follows the board palette: ink on dark boards, silver on Neon. */
  lightBoard?: boolean;
}

function getSpiderMotionStyle(): CSSProperties {
  const amplitude = currentSpiderMotionAmplitude();
  const enabled = currentSpiderMotionEnabled();
  const style: Record<string, string> = {
    '--spider-motion-duration': `${SPIDER_IDLE_MOTION.durationMs}ms`,
    '--spider-motion-easing': SPIDER_IDLE_MOTION.easing,
    '--spider-motion-speed': String(currentSpiderMotionSpeed()),
    '--spider-motion-amplitude': String(amplitude),
    '--spider-motion-animation': enabled ? SPIDER_IDLE_MOTION.name : 'none',
    '--spider-counter-ratio': String(-SPIDER_IDLE_MOTION.counterRotation),
    '--spider-breath-scale': String(SPIDER_IDLE_MOTION.bodyScale[1].scale),
  };

  for (const { at, angleDeg } of SPIDER_IDLE_MOTION.bodyYaw) {
    style[`--spider-motion-angle-${at}`] = `${angleDeg * amplitude}deg`;
  }
  return style as CSSProperties;
}

/**
 * Magic Mode spider — articulated skeletal rig.
 *
 * The resting subtree is the original artwork: each leg path is split into a
 * femur and a tibia at a generated knee whose overlapping joint band keeps
 * the union pixel-identical to the single traced path (zero gaps), and the
 * torso sits exactly where it always did. In the flagged test build only,
 * manual turns are enabled; production schedules one inspection every few
 * seconds.
 *
 * Every turn is planned by magic-spider-gait as pure math — femur/tibia
 * angles, the yaw+mass-shift and the body impact cue — then handed to WAAPI
 * as `transform`-only keyframes on the nested bone groups: no WebGL/3D, no
 * React updates during the turn, no frame-by-frame JS, 0% CPU at rest.
 */
const SPIDER_TURN_EVENT = 'magic-spider-turn';
const SPIDER_PAUSE_EVENT = 'magic-spider-pause';
const SPIDER_STARTED_EVENT = 'magic-spider-motion-start';
const SPIDER_ENDED_EVENT = 'magic-spider-motion-end';
const SPIDER_CANCELLED_EVENT = 'magic-spider-motion-cancel';
const AUTO_SPIDER_INSPECTIONS = import.meta.env.VITE_MAGIC_SWITCH_TEST !== '1';
const spiderCancellationCallbacks = new Set<() => void>();

/** Stop all mounted Spider inspection timers and active motion immediately. */
export function cancelMagicSpider(): void {
  spiderCancellationCallbacks.forEach((cancel) => cancel());
}

export const MagicSpider = memo(function MagicSpider({
  x,
  y,
  rotation = 0,
  spanCells = SPIDER_SPAN_CELLS,
  lightBoard = true,
}: MagicSpiderProps) {
  const angle = rotation + SPIDER_BASE_ROTATION_DEG + currentSpiderTilt();
  const scale = spanCells / SPIDER_PATH_SPAN;
  const motionEnabled = currentSpiderMotionEnabled();
  const legsEnabled = currentSpiderLegsEnabled();
  const className = [
    'magic-spider-rig',
    !motionEnabled && 'magic-spider-motion-off',
    !legsEnabled && 'magic-spider-rigid-legs',
    currentSpiderHidden() && 'magic-spider-suppressed',
  ]
    .filter(Boolean)
    .join(' ');
  const fill = lightBoard ? SPIDER_INK : SPIDER_SILVER;
  const rootRef = useRef<SVGGElement>(null);
  const yawRef = useRef<SVGGElement>(null);
  const bodyRef = useRef<SVGPathElement>(null);
  const femurRefs = useRef<Partial<Record<SpiderBoneName, SVGGElement | null>>>({});
  const tibiaRefs = useRef<Partial<Record<SpiderBoneName, SVGGElement | null>>>({});
  const headingRef = useRef(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let active: Animation[] = [];
    let timer: number | null = null;
    let autoStopped = false;
    let disposed = false;
    const baseTransform = () =>
      `translate(${x} ${y})${angle + headingRef.current !== 0 ? ` rotate(${angle + headingRef.current})` : ''} scale(${scale})`;
    const clearTimer = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
    };
    const scheduleInspection = (minMs: number, maxMs: number) => {
      if (
        !AUTO_SPIDER_INSPECTIONS ||
        autoStopped ||
        disposed ||
        timer !== null ||
        active.length ||
        document.hidden ||
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !currentSpiderMotionEnabled()
      )
        return;
      timer = window.setTimeout(
        () => {
          timer = null;
          if (
            autoStopped ||
            disposed ||
            document.hidden ||
            matchMedia('(prefers-reduced-motion: reduce)').matches ||
            !currentSpiderMotionEnabled()
          )
            return;
          const degrees = Math.round(45 + Math.random() * 315) * (Math.random() < 0.5 ? -1 : 1);
          window.dispatchEvent(new CustomEvent(SPIDER_TURN_EVENT, { detail: { degrees } }));
        },
        minMs + Math.random() * (maxMs - minMs),
      );
    };
    const clearMarkers = () => {
      root.querySelectorAll<SVGElement>('[data-spider-animated="true"]').forEach((element) => {
        element.style.willChange = '';
        element.removeAttribute('data-spider-animated');
      });
    };
    const cancel = (reason: string) => {
      const cancelledCount = active.length;
      for (const animation of active) animation.cancel();
      active = [];
      clearMarkers();
      if (!disposed) root.setAttribute('transform', baseTransform());
      if (cancelledCount)
        window.dispatchEvent(
          new CustomEvent(SPIDER_CANCELLED_EVENT, { detail: { reason, animationCount: cancelledCount } }),
        );
    };
    const onPause = (event: Event) => {
      const paused = Boolean((event as CustomEvent<{ paused?: boolean }>).detail?.paused);
      for (const animation of active) paused ? animation.pause() : animation.play();
    };
    const onTurn = (event: Event) => {
      if (
        autoStopped ||
        !currentSpiderMotionEnabled() ||
        document.hidden ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return;
      clearTimer();
      const detail = (event as CustomEvent<{ degrees?: number }>).detail;
      const requested = Number(detail?.degrees);
      if (!Number.isFinite(requested) || requested === 0) return;
      cancel('replaced');
      const degrees = Math.max(-360, Math.min(360, requested));

      // Pure-math plan: every bone angle and body transform is precomputed
      // before the first frame — WAAPI only interpolates `transform`.
      const plan = buildSpiderTurnPlan(degrees);
      const timing: KeyframeAnimationOptions = {
        duration: plan.durationMs,
        easing: 'linear',
        fill: 'forwards',
      };
      const targets: Array<{ element: SVGElement; frames: SpiderKeyframe[] }> = [];
      const bodyYaw = yawRef.current;
      if (bodyYaw) targets.push({ element: bodyYaw, frames: plan.yawFrames });
      for (const name of SPIDER_LEG_ORDER) {
        const femur = femurRefs.current[name];
        const tibia = tibiaRefs.current[name];
        if (femur) targets.push({ element: femur, frames: plan.femurFrames[name] });
        if (tibia) targets.push({ element: tibia, frames: plan.tibiaFrames[name] });
      }
      const body = bodyRef.current;
      if (body) targets.push({ element: body, frames: plan.bodyFrames });

      active = targets.map(({ element, frames }) => {
        element.dataset.spiderAnimated = 'true';
        element.style.willChange = 'transform';
        return element.animate(frames as unknown as Keyframe[], timing);
      });
      const completed = active.slice();
      window.dispatchEvent(
        new CustomEvent(SPIDER_STARTED_EVENT, {
          detail: { degrees, animationCount: active.length },
        }),
      );
      Promise.all(completed.map((animation) => animation.finished.catch(() => undefined))).then(() => {
        if (disposed || completed.some((animation) => animation.playState === 'idle')) return;
        headingRef.current = (((headingRef.current + degrees + 180) % 360) + 360) % 360 - 180;
        root.setAttribute('transform', baseTransform());
        for (const animation of completed) animation.cancel();
        active = [];
        clearMarkers();
        window.dispatchEvent(
          new CustomEvent(SPIDER_ENDED_EVENT, {
            detail: { degrees, animationCount: completed.length },
          }),
        );
        scheduleInspection(3000, 6000);
      });
    };
    const onVisibility = () => {
      if (document.hidden) {
        clearTimer();
        cancel('hidden');
      } else {
        scheduleInspection(3000, 6000);
      }
    };
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionPreference = () => {
      if (media.matches) {
        clearTimer();
        cancel('reduced-motion');
      } else {
        scheduleInspection(1500, 2500);
      }
    };
    const stopAuto = () => {
      autoStopped = true;
      clearTimer();
      cancel('api');
    };
    window.addEventListener(SPIDER_TURN_EVENT, onTurn);
    window.addEventListener(SPIDER_PAUSE_EVENT, onPause);
    document.addEventListener('visibilitychange', onVisibility);
    media.addEventListener('change', onMotionPreference);
    spiderCancellationCallbacks.add(stopAuto);
    if (AUTO_SPIDER_INSPECTIONS) scheduleInspection(1500, 2500);
    return () => {
      disposed = true;
      autoStopped = true;
      clearTimer();
      spiderCancellationCallbacks.delete(stopAuto);
      window.removeEventListener(SPIDER_TURN_EVENT, onTurn);
      window.removeEventListener(SPIDER_PAUSE_EVENT, onPause);
      document.removeEventListener('visibilitychange', onVisibility);
      media.removeEventListener('change', onMotionPreference);
      cancel('unmount');
    };
  }, [x, y, rotation, spanCells, lightBoard, scale]);

  return (
    <g
      ref={rootRef}
      transform={
        `translate(${x} ${y})` +
        (angle + headingRef.current !== 0 ? ` rotate(${angle + headingRef.current})` : '') +
        ` scale(${scale})`
      }
      className={className}
      pointerEvents="none"
      aria-hidden="true"
      style={getSpiderMotionStyle()}
    >
      <g className="magic-spider-body-yaw" ref={yawRef}>
        {/* Static bounding anchor: keeps the yaw fill-box (and therefore the
            transform-origin) fixed at the waist no matter how the bones move. */}
        <path className="spider-yaw-anchor" d="M-200 -200H200V200H-200Z" />
        {SPIDER_LEG_ORDER.map((name) => {
          const bone = SPIDER_LEG_BONES[name];
          return (
            <g key={name} transform={`translate(${bone.pivot[0]} ${bone.pivot[1]})`}>
              <g
                ref={(el) => {
                  femurRefs.current[name] = el;
                }}
                className="magic-spider-femur"
                data-testid={`${name}-femur`}
                style={{ transformOrigin: bone.femurOrigin }}
              >
                <path d={bone.femurD} fill={fill} />
              </g>
              <g
                ref={(el) => {
                  tibiaRefs.current[name] = el;
                }}
                className="magic-spider-tibia"
                data-testid={`${name}-tibia`}
                style={{ transformOrigin: bone.tibiaOrigin }}
              >
                <path d={bone.tibiaD} fill={fill} />
              </g>
            </g>
          );
        })}
        <path className="magic-spider-body" ref={bodyRef} d={SPIDER_BODY_D} fill={fill} />
      </g>
    </g>
  );
});
