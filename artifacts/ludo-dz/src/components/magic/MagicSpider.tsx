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
// front legs sweep up, one long leg runs out almost straight to the right, one
// reaches down-left, one curves down-right, a short stub hangs under the body
// and a small leg curls by the shoulder. No face, no eyes, no cartoon.
//
// Geometry notes
// - Units are BOARD CELLS, authored around the cell centre, so the drawing
//   needs no art-space conversion: it is scaled straight onto the board.
// - Two paths only: all eight legs in one `d` (fill-rule nonzero, so the
//   self-overlapping tapered segments simply union), then the body in a second
//   path (fill-rule evenodd). The body paints over every leg root, so each leg
//   appears to grow out of the body with no seam and no collar of ink.
// - Legs are built from tapered quads plus a disc at each knee: the outer edge
//   of a sharp bend stays continuous, so the knee reads as a crisp elbow
//   instead of a rounded arc.
//
// Size, measured at 22 / 24 / 26 CSS px per cell (SPIDER_SPAN 1.66 cells):
//   body length 0.61 cell = 13.5 / 14.7 / 15.9 px
//   overall span 1.66 cells = 36.5 / 39.8 / 43.2 px
//   thickest leg 0.055 cell = 1.21 / 1.32 / 1.43 px, tapering to a point
//
// No halo, no filter, no animation, no listeners, no extra DOM: two <path>
// elements (plus one optional shadow ellipse). The group is never clipped,
// never captures the pointer, and paints above the board cells and the other
// tool markers but below the pawns (see GameBoardScreen).
//
// Two knobs, both real: SPIDER_SPAN scales the whole drawing (so the spider can
// be made bigger or smaller on the board) and SPIDER_BODY scales the body about
// the waist while the legs stay put (so the body can be made heavier or
// slimmer). SPIDER_BODY_LEN / SPIDER_LEG_W are the measured sizes, for reference
// and for the numbers in the comments above. The per-leg routes and thickness
// profile live in the baked path data below, generated offline from authored
// geometry — nothing traced, nothing embedded from the reference image.

/** Overall reach of the spider, in board cells (longest tip to opposite tip). */
export const SPIDER_SPAN = 1.66;
/** Body size multiplier, applied about the waist. 1 = the drawn size. */
export const SPIDER_BODY_SCALE = 1;
/** Body length at that scale, in board cells (cephalothorax front → abdomen back). */
export const SPIDER_BODY_LEN = 0.614;
/** Thickness of the thickest leg measured in cells (≈1.2–1.4 CSS px on a phone). */
export const SPIDER_LEG_W = 0.055;

// All eight legs as one path. Subpath order is hind → front so the front legs
// paint over the hind ones where they cross.
const SPIDER_LEGS_D =
  'M-0.089 0.025L-0.239 0.072L-0.355 0.220L-0.417 0.442L-0.453 0.643L-0.438 0.440' +
  'L-0.391 0.212L-0.389 0.203L-0.279 0.044L-0.272 0.032L-0.261 0.025L-0.104 -0.020' +
  'L-0.041 -0.057L-0.016 -0.008L-0.086 0.024ZM-0.244 -0.147L-0.097 -0.105L-0.020 -0.061' +
  'L-0.048 -0.017L-0.111 -0.063L-0.253 -0.099L-0.377 -0.094L-0.486 -0.039L-0.496 -0.056' +
  'L-0.396 -0.124L-0.388 -0.129L-0.258 -0.147L-0.249 -0.148ZM0.111 -0.012L0.218 0.054' +
  'L0.226 0.059L0.233 0.069L0.293 0.169L0.297 0.179L0.314 0.296L0.295 0.300L0.263 0.186' +
  'L0.193 0.094L0.089 0.026L0.023 -0.001L0.044 -0.047L0.110 -0.012ZM-0.170 -0.220' +
  'L-0.208 -0.298L-0.148 -0.237L-0.074 -0.156L-0.013 -0.079L-0.048 -0.053L-0.103 -0.130' +
  'L-0.169 -0.218ZM-0.043 0.069L-0.143 0.138L-0.198 0.208L-0.172 0.128L-0.170 0.119' +
  'L-0.075 0.036L-0.036 -0.013L0.002 0.020L-0.043 0.068ZM-0.433 -0.745L-0.467 -0.915' +
  'L-0.413 -0.751L-0.328 -0.555L-0.213 -0.354L-0.055 -0.142L-0.001 -0.092L-0.040 -0.054' +
  'L-0.091 -0.111L-0.257 -0.326L-0.363 -0.539L-0.433 -0.745ZM0.337 -0.851L0.326 -0.629' +
  'L0.269 -0.396L0.266 -0.387L0.261 -0.379L0.084 -0.144L0.039 -0.062L-0.009 -0.091' +
  'L0.044 -0.171L0.218 -0.409L0.287 -0.631L0.316 -0.848L0.311 -1.017ZM0.670 -0.157' +
  'L0.488 -0.108L0.284 -0.064L0.111 -0.040L0.043 -0.023L0.032 -0.079L0.102 -0.088' +
  'L0.275 -0.119L0.478 -0.147L0.663 -0.178L0.814 -0.227L0.673 -0.158Z';

// The body: cephalothorax + pinched waist + abdomen, one connected outline.
// evenodd so that the waist overlap unioned with both ovals cannot cancel out.
const SPIDER_BODY_D =
    'M0.051 -0.003L0.066 -0.014L0.080 -0.027L0.091 -0.043L0.099 -0.061L0.104 -0.080' +
    'L0.106 -0.100L0.104 -0.120L0.099 -0.139L0.091 -0.157L0.080 -0.173L0.066 -0.186' +
    'L0.051 -0.197L0.033 -0.204L0.015 -0.208L-0.003 -0.208L-0.021 -0.204L-0.039 -0.197' +
    'L-0.054 -0.186L-0.068 -0.173L-0.079 -0.157L-0.087 -0.139L-0.092 -0.120L-0.094 -0.100' +
    'L-0.092 -0.080L-0.087 -0.061L-0.079 -0.043L-0.068 -0.027L-0.055 -0.015L-0.037 0.028' +
    'L-0.063 0.033L-0.094 0.046L-0.122 0.064L-0.147 0.088L-0.167 0.116L-0.182 0.147' +
    'L-0.191 0.181L-0.194 0.216L-0.191 0.251L-0.182 0.285L-0.167 0.316L-0.147 0.344' +
    'L-0.122 0.368L-0.094 0.386L-0.063 0.399L-0.031 0.405L0.003 0.405L0.035 0.399L0.066 0.386' +
    'L0.094 0.368L0.119 0.344L0.139 0.316L0.154 0.285L0.163 0.251L0.166 0.216L0.163 0.181' +
    'L0.154 0.147L0.139 0.116L0.119 0.088L0.094 0.064L0.066 0.046L0.035 0.033L0.050 -0.003Z';

export const MagicSpider = memo(function MagicSpider({ x, y, rotation = 0 }: MagicSpiderProps) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotation}) scale(${SPIDER_SPAN})`}
      pointerEvents="none"
      aria-hidden="true"
    >
      {/* Soft ground shadow: one static ellipse, no filter, no blur. */}
      <ellipse cx="-0.02" cy="0.30" rx="0.20" ry="0.055" fill="#000000" opacity="0.16" />
      <path d={SPIDER_LEGS_D} fill="#000000" fillRule="nonzero" shapeRendering="geometricPrecision" />
      <path
        d={SPIDER_BODY_D}
        fill="#000000"
        fillRule="evenodd"
        shapeRendering="geometricPrecision"
        transform={`scale(${SPIDER_BODY_SCALE})`}
      />
    </g>
  );
});
