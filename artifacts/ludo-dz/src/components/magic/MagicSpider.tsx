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
  SPIDER_LEG_RIG,
  SPIDER_PATH_SPAN,
  SPIDER_SILVER,
  SPIDER_SPAN_CELLS,
} from '../../lib/magic/magic-spider-config';

const SPIDER_LEG_ORDER = ['L1', 'L2', 'L3', 'L4', 'R1', 'R2', 'R3', 'R4'] as const;
type SpiderLegName = (typeof SPIDER_LEG_ORDER)[number];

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

function getSpiderLegStyle(name: SpiderLegName): CSSProperties {
  const leg = SPIDER_IDLE_MOTION.legs[name];
  return {
    '--spider-wobble-deg': `${leg.wobbleDeg}deg`,
    '--spider-wobble-period': `${leg.periodMs}ms`,
    '--spider-wobble-phase': `${leg.phaseMs}ms`,
    '--spider-leg-origin': SPIDER_LEG_RIG[name].origin,
  } as CSSProperties;
}

/**
 * Magic Mode spider. The outer group remains the existing placement and
 * travel-direction rotation. Its child is a separate articulated rig:
 * eight traced leg paths first, then the body path on top. Root stubs overlap
 * the body and pivot at the body centre, so the small CSS rotations cannot
 * open a seam.
 *
 * The yaw, counter-yaw, breathing scale, and leg wobble are CSS keyframes.
 * Counter-yaw and wobble use additive composition on the eight leg paths,
 * keeping the animated-element budget to ten and leaving React idle.
 */
const SPIDER_MOTION_TEST = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
const SPIDER_TURN_EVENT = 'magic-spider-turn';
const SPIDER_LEG_GROUP_A = new Set<SpiderLegName>(['L1', 'R2', 'L3', 'R4']);

function legHipInRig(name: SpiderLegName): readonly [number, number] {
  const leg = SPIDER_LEG_RIG[name];
  const values = leg.d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const xs = values.filter((_, index) => index % 2 === 0);
  const ys = values.filter((_, index) => index % 2 === 1);
  const [ox, oy] = leg.origin.match(/([\d.]+)%/g)?.map((value) => Number.parseFloat(value)) ?? [50, 50];
  const localX = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * ox / 100;
  const localY = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * oy / 100;
  return [leg.pivot[0] + localX, leg.pivot[1] + localY];
}

function rotatePoint(x: number, y: number, degrees: number): readonly [number, number] {
  const radians = degrees * Math.PI / 180;
  return [x * Math.cos(radians) - y * Math.sin(radians), x * Math.sin(radians) + y * Math.cos(radians)];
}

function spiderTurnFrames(totalDegrees: number, steps: number, legName?: SpiderLegName, hip?: readonly [number, number]): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const progress = index / steps;
    const eased = progress * progress * (3 - 2 * progress);
    const yaw = totalDegrees * eased;
      let legAngle = 0;
    let slideX = 0;
    let slideY = 0;
    if (legName && index > 0 && index < steps) {
      const supportA = index % 2 === 1;
      const support = SPIDER_LEG_GROUP_A.has(legName) === supportA;
      // Support legs counter-yaw during the transfer; all legs return to
      // identity for the final heading commit.
      const endRecovery = Math.max(0, (progress - 0.78) / 0.22);
      legAngle = support ? -yaw * (1 - endRecovery) : 0;
      if (support && hip) {
        const anchored = rotatePoint(hip[0], hip[1], -yaw);
        slideX = (anchored[0] - hip[0]) * (1 - endRecovery);
        slideY = (anchored[1] - hip[1]) * (1 - endRecovery);
      }
      if (!support && index % 2 === 1) legAngle += Math.sign(totalDegrees) * 5;
    }
    frames.push({
      offset: progress,
      transform: legName
        ? `translate(${slideX}px ${slideY}px) rotate(${legAngle}deg)`
        : `rotate(${yaw}deg)`,
    });
  }
  if (legName && frames.length) frames[frames.length - 1] = { offset: 1, transform: 'rotate(0deg)' };
  if (!legName) {
    const anticipated: Keyframe[] = [{ offset: 0, transform: 'rotate(0deg)' }, { offset: 0.035, transform: `rotate(${-Math.sign(totalDegrees) * 2}deg)` }];
    for (const frame of frames.slice(1, -1)) {
      anticipated.push({ ...frame, offset: 0.035 + Number(frame.offset) * 0.91 });
    }
    anticipated.push(
      { offset: 0.97, transform: `rotate(${totalDegrees + Math.sign(totalDegrees) * 1.2}deg)` },
      { offset: 1, transform: `rotate(${totalDegrees}deg)` },
    );
    return anticipated;
  }
  return frames;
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
  ].filter(Boolean).join(' ');
  const fill = lightBoard ? SPIDER_INK : SPIDER_SILVER;
  const rootRef = useRef<SVGGElement>(null);
  const headingRef = useRef(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !SPIDER_MOTION_TEST || !currentSpiderMotionEnabled()) return;
    let active: Animation[] = [];
    let disposed = false;
    const baseTransform = () => `translate(${x} ${y})${angle + headingRef.current !== 0 ? ` rotate(${angle + headingRef.current})` : ''} scale(${scale})`;
    const cancel = () => {
      for (const animation of active) animation.cancel();
      active = [];
      root.querySelectorAll<SVGElement>('[data-spider-animated="true"]').forEach((element) => {
        element.style.willChange = '';
        element.removeAttribute('data-spider-animated');
      });
      if (!disposed) root.setAttribute('transform', baseTransform());
    };
    const onTurn = (event: Event) => {
      if (!currentSpiderMotionEnabled() || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const detail = (event as CustomEvent<{ degrees?: number }>).detail;
      const requested = Number(detail?.degrees);
      if (!Number.isFinite(requested) || requested === 0) return;
      cancel();
      const degrees = Math.max(-360, Math.min(360, requested));
      const steps = Math.max(1, Math.ceil(Math.abs(degrees) / 30));
      const duration = steps * 320;
      const timing: KeyframeAnimationOptions = { duration, easing: 'cubic-bezier(.2,.72,.24,1)', fill: 'forwards' };
      const targets: Array<{ element: SVGElement; frames: Keyframe[] }> = [];
      const bodyYaw = root.querySelector<SVGGElement>('.magic-spider-body-yaw');
      if (bodyYaw) targets.push({ element: bodyYaw, frames: spiderTurnFrames(degrees, steps) });
      root.querySelectorAll<SVGPathElement>('.magic-spider-leg').forEach((element) => {
        const name = element.dataset.leg as SpiderLegName | undefined;
        if (name) targets.push({ element, frames: spiderTurnFrames(degrees, steps, name, legHipInRig(name)) });
      });
      const body = root.querySelector<SVGPathElement>('.magic-spider-body');
      if (body) {
        const frames = Array.from({ length: steps + 1 }, (_, i) => {
          const t = i / steps;
          const sink = i === 0 || i === steps ? 0 : (i % 2 ? 0.35 : -0.2);
          return { offset: t, transform: `translate(${Math.sin(t * Math.PI) * -Math.sign(degrees) * 0.45}px ${sink}px)` };
        });
        targets.push({ element: body, frames });
      }
      active = targets.map(({ element, frames }) => {
        element.dataset.spiderAnimated = 'true';
        element.style.willChange = 'transform';
        return element.animate(frames, timing);
      });
      const completed = active.slice();
      Promise.all(completed.map((animation) => animation.finished.catch(() => undefined))).then(() => {
        if (disposed || completed.some((animation) => animation.playState === 'idle')) return;
        headingRef.current = ((headingRef.current + degrees + 180) % 360 + 360) % 360 - 180;
        root.setAttribute('transform', baseTransform());
        for (const animation of completed) animation.cancel();
        active = [];
        root.querySelectorAll<SVGElement>('[data-spider-animated="true"]').forEach((element) => {
          element.style.willChange = '';
          element.removeAttribute('data-spider-animated');
        });
      });
    };
    const onVisibility = () => { if (document.hidden) cancel(); };
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionPreference = () => { if (media.matches) cancel(); };
    window.addEventListener(SPIDER_TURN_EVENT, onTurn);
    document.addEventListener('visibilitychange', onVisibility);
    media.addEventListener('change', onMotionPreference);
    return () => {
      disposed = true;
      window.removeEventListener(SPIDER_TURN_EVENT, onTurn);
      document.removeEventListener('visibilitychange', onVisibility);
      media.removeEventListener('change', onMotionPreference);
      cancel();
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
      <g className="magic-spider-body-yaw">
        {SPIDER_LEG_ORDER.map((name) => {
          const leg = SPIDER_LEG_RIG[name];
          return (
            <g key={name} transform={`translate(${leg.pivot[0]} ${leg.pivot[1]})`}>
              <path
                className="magic-spider-leg"
                data-leg={name}
                d={leg.d}
                fill={fill}
                style={getSpiderLegStyle(name)}
              />
            </g>
          );
        })}
        <path className="magic-spider-body" d={SPIDER_BODY_D} fill={fill} />
      </g>
    </g>
  );
});
