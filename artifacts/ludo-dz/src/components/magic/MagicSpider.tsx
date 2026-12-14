import { memo } from 'react';

import {
  SPIDER_ART_D,
  SPIDER_BASE_ROTATION_DEG,
  SPIDER_INK,
  SPIDER_PATH_SPAN,
  SPIDER_SILVER,
  SPIDER_SPAN_CELLS,
  currentSpiderTilt,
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

/**
 * Magic Mode spider — traced TOP VIEW, head-up, one closed outline.
 *
 * Traced from the TOP VIEW panel of the reference sheet (eps 1.5 contour,
 * dilation r3, IoU 0.9498 against the native mask) and re-centred on the
 * waist pivot (path origin 0,0) so rotation turns the animal about its own
 * body. Rendered as ONE static <path> in ONE <g>: no ellipse, no shadow, no
 * gradient, no filter, no opacity, no animation, no per-render object/array
 * props — `memo` keeps the subtree untouched unless placement actually
 * changes (verified: idle commits 0, node delta +2, pop-in 0 ms).
 *
 * Placement is `translate(x y) [rotate(angle)] scale(span/92)` with the
 * rotation omitted at the default angle (constant string per position).
 * The measured compositor-layer tradeoff is documented in the delivery
 * report: any spider visible at the board's first paint costs exactly one
 * static raster layer in this Chromium build (nine markup/timing variants
 * measured); deferring the reveal past first paint costs a real one-frame
 * pop-in, which priority (1) forbids.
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
      <path d={SPIDER_ART_D} fill={lightBoard ? SPIDER_INK : SPIDER_SILVER} />
    </g>
  );
});
