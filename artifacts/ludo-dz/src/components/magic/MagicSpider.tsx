import { memo } from 'react';

export interface MagicSpiderProps {
  /** Board-space centre of the spider's cell (cell column + 0.5). */
  x: number;
  /** Board-space centre of the spider's cell (cell row + 0.5). */
  y: number;
  /** Degrees clockwise from "facing up" (head toward the top of the board). */
  rotation?: number;
}

// ─── The Spider (Magic Mode tool #4, Step 1: look only) ───────────────────────
// A pure black silhouette of a real spider, seen from above, head up: a small
// oval cephalothorax, a large round abdomen joined to it by a visibly pinched
// waist (one connected body — never two blobs), and eight long, thin legs that
// leave the body at eight different angles, bend at a SHARP knee and run out to
// a needle point. The pose is deliberately asymmetric, as in life: the two
// front legs sweep up and out, the middle pair reaches evenly to both sides, one
// leg curves down-right, one reaches down-left, a short stub hangs under the
// body and a small leg sits by the shoulder. No face, no eyes, no cartoon.
//
// Geometry notes
// - The path data lives in a 1×1 art box, mapped onto the cell with a single
//   scale(SPIDER_SPAN). At SPIDER_SPAN = 1 the silhouette's bounding box is
//   exactly one cell, edge to edge, centred on the cell centre.
// - Two paths only: all eight legs in one `d` (fill-rule nonzero, so the
//   self-overlapping tapered segments simply union), then the body in a second
//   path (fill-rule evenodd). The body paints over every leg root, so each leg
//   appears to grow out of the body with no seam and no collar of ink.
// - Legs are built from tapered quads plus a disc at each knee: the outer edge
//   of a sharp bend stays continuous, so the knee reads as a crisp elbow
//   instead of a rounded arc.
//
// Size at SPIDER_SPAN = 1, on a 22 / 24 / 26 CSS px cell:
//   bounding box 1.00 cell = 22 / 24 / 26 px (fills the cell exactly)
//   body length 0.61 cell = 13.5 / 14.7 / 15.9 px
//   body width  0.36 cell =  7.9 /  8.6 /  9.3 px
//   thickest leg 0.055 cell = 1.21 / 1.33 / 1.44 px, tapering to a needle
//   the middle legs are a matched pair: same length, same knee, mirrored
//
// No halo, no filter, no animation, no listeners, no extra DOM: two <path>
// elements plus one flat shadow ellipse. The group is never clipped, never
// captures the pointer, and paints above the board cells and the other tool
// markers but below the pawns (see GameBoardScreen).
//
// Knobs: SPIDER_SPAN scales the whole drawing about the cell centre (1 = one
// cell); SPIDER_BODY_SCALE makes the body heavier or slimmer about the waist
// without moving the legs. Everything else (per-leg routes, thickness profile)
// is baked into the path data below, generated offline from authored geometry —
// nothing traced, nothing embedded from the reference image.

/** Bounding-box size of the whole silhouette, in board cells. 1 = one cell. */
export const SPIDER_SPAN = 1;
/** Body size multiplier, applied about the waist. 1 = the drawn size. */
export const SPIDER_BODY_SCALE = 1;
/** Body length at that scale, in board cells (cephalothorax front → abdomen back). */
export const SPIDER_BODY_LEN = 0.612;
/** Thickness of the thickest leg, in cells (≈1.2–1.4 CSS px on a phone). */
export const SPIDER_LEG_W = 0.055;

// All eight legs as one path, in the 0..1 art box. Subpath order is hind →
// front so the front legs paint over the hind ones where they cross.
const SPIDER_LEGS_D =
  'M0.266 0.617L0.416 0.591L0.478 0.567L0.495 0.620L0.427 0.636L0.277 0.667L0.165 0.751' +
  'L0.106 0.879L0.071 0.998L0.086 0.876L0.130 0.739L0.139 0.723L0.243 0.629' +
  'L0.255 0.619M0.276 0.514L0.420 0.541L0.491 0.565L0.472 0.614L0.409 0.585L0.268 0.564' +
  'L0.143 0.564L0.037 0.594L0.030 0.575L0.129 0.531L0.263 0.514M0.742 0.646L0.800 0.706' +
  'L0.807 0.720L0.823 0.788L0.805 0.795L0.774 0.730L0.708 0.679L0.606 0.637L0.541 0.623' +
  'L0.555 0.574L0.620 0.596L0.725 0.634M0.349 0.484L0.311 0.434L0.366 0.463L0.438 0.510' +
  'L0.499 0.556L0.471 0.590L0.416 0.543L0.352 0.488M0.463 0.666L0.373 0.702L0.321 0.737' +
  'L0.346 0.688L0.353 0.675L0.445 0.624L0.484 0.595L0.513 0.634L0.468 0.664M0.051 0.169' +
  'L0.000 0.064L0.069 0.158L0.168 0.272L0.292 0.388L0.457 0.517L0.510 0.546L0.480 0.593' +
  'L0.430 0.556L0.257 0.428L0.139 0.297L0.052 0.169M0.905 0.107L0.870 0.239L0.790 0.382' +
  'L0.778 0.397L0.595 0.536L0.550 0.587L0.510 0.547L0.562 0.500L0.744 0.356L0.833 0.227' +
  'L0.884 0.102L0.905 0.002L0.905 0.102M0.767 0.514L0.893 0.528L1.000 0.575L0.993 0.594' +
  'L0.886 0.564L0.762 0.564L0.621 0.585L0.558 0.614L0.539 0.565L0.609 0.541L0.754 0.515';

// The body: cephalothorax + pinched waist + abdomen, one connected outline, in
// the same 0..1 art box. evenodd so the waist overlap cannot cancel out.
const SPIDER_BODY_D =
    'M0.541 0.611L0.549 0.606L0.556 0.599L0.561 0.591L0.566 0.582L0.568 0.572L0.569 0.562' +
    'L0.568 0.552L0.566 0.542L0.561 0.533L0.556 0.525L0.549 0.518L0.541 0.513L0.532 0.509' +
    'L0.523 0.507L0.513 0.507L0.504 0.509L0.495 0.513L0.487 0.518L0.480 0.525L0.475 0.533' +
    'L0.471 0.542L0.468 0.552L0.467 0.562L0.468 0.572L0.471 0.582L0.475 0.591L0.480 0.599' +
    'L0.487 0.605L0.496 0.626L0.483 0.629L0.467 0.635L0.453 0.645L0.440 0.657L0.430 0.671' +
    'L0.422 0.687L0.418 0.704L0.416 0.722L0.418 0.740L0.422 0.757L0.430 0.773L0.440 0.787' +
    'L0.453 0.799L0.467 0.809L0.483 0.815L0.499 0.819L0.516 0.819L0.533 0.815L0.549 0.809' +
    'L0.563 0.799L0.576 0.787L0.586 0.773L0.593 0.757L0.598 0.740L0.600 0.722L0.598 0.704' +
    'L0.593 0.687L0.586 0.671L0.576 0.657L0.563 0.645L0.549 0.635L0.533 0.629L0.541 0.611';

export const MagicSpider = memo(function MagicSpider({ x, y, rotation = 0 }: MagicSpiderProps) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotation}) scale(${SPIDER_SPAN}) translate(-0.5 -0.5)`}
      pointerEvents="none"
      aria-hidden="true"
    >
      {/* Soft ground shadow under the abdomen: one flat ellipse, no filter. */}
      <ellipse cx="0.508" cy="0.80" rx="0.11" ry="0.028" fill="#000000" opacity="0.16" />
      <path d={SPIDER_LEGS_D} fill="#000000" fillRule="nonzero" shapeRendering="geometricPrecision" />
      <path
        d={SPIDER_BODY_D}
        fill="#000000"
        fillRule="evenodd"
        shapeRendering="geometricPrecision"
        transform={`translate(0.5 0.5) scale(${SPIDER_BODY_SCALE}) translate(-0.5 -0.5)`}
      />
    </g>
  );
});
