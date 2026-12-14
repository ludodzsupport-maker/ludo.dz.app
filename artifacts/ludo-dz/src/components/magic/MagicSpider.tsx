import { memo, useInsertionEffect, type CSSProperties } from 'react';

import {
  currentSpiderMotionAmplitude,
  currentSpiderMotionEnabled,
  currentSpiderMotionSpeed,
  currentSpiderTilt,
  SPIDER_ART_D,
  SPIDER_BASE_ROTATION_DEG,
  SPIDER_IDLE_MOTION,
  SPIDER_IDLE_MOTION_CSS,
  SPIDER_INK,
  SPIDER_PATH_SPAN,
  SPIDER_SILVER,
  SPIDER_SPAN_CELLS,
} from '../../lib/magic/magic-spider-config';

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

const SPIDER_MOTION_STYLE_ID = 'ludo-dz-magic-spider-motion';

/**
 * The keyframes are generated from the one motion config and installed before
 * paint. This avoids a second CSS source of truth without adding a stylesheet
 * node to the board SVG. It runs once when the enabled spider first mounts,
 * never on an animation frame.
 */
function useSpiderMotionStyles(): void {
  useInsertionEffect(() => {
    if (typeof document === 'undefined') return;
    if (document.getElementById(SPIDER_MOTION_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = SPIDER_MOTION_STYLE_ID;
    style.textContent = SPIDER_IDLE_MOTION_CSS;
    document.head.appendChild(style);
  }, []);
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
    '--spider-motion-will-change': enabled ? 'transform' : 'auto',
  };

  // The fixture changes these variables directly on the wrapper. Keeping the
  // resolved angles as custom properties avoids relying on typed CSS
  // multiplication at 68 px while still making amplitude compositor-safe.
  for (const { at, angleDeg } of SPIDER_IDLE_MOTION.keyframes) {
    style[`--spider-motion-angle-${at}`] = `${angleDeg * amplitude}deg`;
  }
  return style as CSSProperties;
}

/**
 * Magic Mode spider — traced TOP VIEW, head-up, one closed outline.
 *
 * The outer group remains the placement and future travel-direction rotation
 * prop. The inner group is the only animated node, so the two transforms
 * compose around the existing waist pivot without changing artwork, size or
 * cell placement. The rigid fallback is intentional: splitting this one
 * traced outline would introduce a seam at the leg roots at this cell size.
 *
 * CSS keyframes animate only `transform`; no React state, timers, rAF or
 * per-frame JavaScript is involved. `memo` keeps the subtree untouched by
 * unrelated board commits.
 */
export const MagicSpider = memo(function MagicSpider({
  x,
  y,
  rotation = 0,
  spanCells = SPIDER_SPAN_CELLS,
  lightBoard = true,
}: MagicSpiderProps) {
  useSpiderMotionStyles();
  const angle = rotation + SPIDER_BASE_ROTATION_DEG + currentSpiderTilt();
  const scale = spanCells / SPIDER_PATH_SPAN;
  return (
    <g
      transform={
        `translate(${x} ${y})` +
        (angle !== 0 ? ` rotate(${angle})` : '') +
        ` scale(${scale})`
      }
      pointerEvents="none"
      aria-hidden="true"
    >
      <g
        className="magic-spider-idle-motion"
        data-spider-idle-motion="true"
        style={getSpiderMotionStyle()}
      >
        <path d={SPIDER_ART_D} fill={lightBoard ? SPIDER_INK : SPIDER_SILVER} />
      </g>
    </g>
  );
});
