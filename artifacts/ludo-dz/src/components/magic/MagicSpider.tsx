import { memo, type CSSProperties } from 'react';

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

  return (
    <g
      transform={
        `translate(${x} ${y})` +
        (angle !== 0 ? ` rotate(${angle})` : '') +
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
