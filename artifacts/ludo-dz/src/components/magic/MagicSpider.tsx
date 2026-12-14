import { memo, useId } from 'react';

export interface MagicSpiderProps {
  /** Board-space centre of the spider's cell (cell column + 0.5). */
  x: number;
  /** Board-space centre of the spider's cell (cell row + 0.5). */
  y: number;
  /** Degrees clockwise from "facing up" (head toward the top of the board). */
  rotation?: number;
}

// ─── The Spider (Magic Mode tool #4, Step 1: look only) ───────────────────────
// One creature, built as ONE solid mass.
//
// Earlier versions were a body path plus a legs path whose eight legs radiated
// from a single point buried under the body, so at phone size they read as lines
// stuck on top of an unrelated ball. This version is a single union:
//
// - Body: a small round cephalothorax, a short NARROW waist, and a teardrop
//   abdomen. 0.53 cell long, about 45-48% of the silhouette, so the creature has
//   mass instead of reading as a pin with a bead on it.
// - Legs: eight, rooted INSIDE the sides of the cephalothorax, four per side
//   (front pair up and out, then level, then down, then the short rear pair).
//   Every root sits a quarter of the way inside the rim, so body and leg overlap
//   by far more than the 0.5 px the design asks for, and the join has no seam.
// - Taper: 0.074 cell at the root (1.7 px at a 22.7 px cell), 0.040 at the knee
//   (0.9 px), then a needle. Each leg is five corners — two at the root, two at
//   the knee, one at the tip — so the knee is a genuine angular bend and the
//   outer edge stays continuous through it.
// - Legs and body are unioned into ONE polygon and shipped as ONE path, so
//   fill-rule nonzero also fills the sliver the geometry leaves between a leg
//   and the waist. That is what removes the last hairline seam.
//
// Depth, limited to what is visible at 68 physical px per cell (22.7 CSS px at
// DPR 3): a charcoal-to-black radial fill on the body so the abdomen reads as a
// dome rather than a flat sticker, and ONE soft shadow ellipse under the body,
// offset slightly down. The per-foot contact dots, the leg-shadow copy and the
// knee highlights of the previous pass were invisible at this size and are gone.
//
// Two nodes per spider: one <path> and one <ellipse>, both static, plus one
// gradient. No filter, no blur, no animation, no image, no listener. The group
// never captures the pointer and paints below the pawns, above the cells.

/** Bounding-box width of the silhouette, in board cells (0.97 of the cell). */
export const SPIDER_SPAN = 0.97;
/** Body length, cephalothorax front to abdomen rear, in board cells. */
export const SPIDER_BODY_LEN = 0.53;
/** Thickness of a leg at its root, in cells (about 1.7 CSS px on a phone). */
export const SPIDER_LEG_W = 0.074;

// Eight legs + body, unioned into one outline: 67 vertices, one subpath, 0.7 kB.
const SPIDER_D =
  'M0.26 0.06L0.50 0.19L0.49 0.20L0.50 0.20L0.51 0.20L0.50 0.20L0.72 0.05L0.95 0.03L0.95 0.03L0.75 0.09' +
  'L0.57 0.23L0.58 0.24L0.59 0.24L0.83 0.35L0.99 0.51L0.99 0.51L0.82 0.38L0.59 0.32L0.80 0.60L0.91 0.87' +
  'L0.90 0.88L0.77 0.62L0.62 0.46L0.72 0.65L0.81 0.95L0.80 0.95L0.68 0.67L0.63 0.59L0.63 0.60L0.62 0.62' +
  'L0.62 0.64L0.60 0.66L0.59 0.67L0.57 0.69L0.54 0.71L0.50 0.73L0.46 0.71L0.43 0.69L0.41 0.67L0.40 0.66' +
  'L0.38 0.64L0.38 0.62L0.37 0.60L0.36 0.58L0.36 0.57L0.32 0.64L0.22 0.90L0.22 0.90L0.28 0.62L0.28 0.62' +
  'L0.36 0.46L0.20 0.66L0.06 0.95L0.06 0.94L0.16 0.64L0.17 0.64L0.39 0.31L0.19 0.33L0.01 0.43L0.01 0.43' +
  'L0.17 0.29L0.18 0.29L0.42 0.23L0.24 0.09L0.02 0.06L0.02 0.06L0.25 0.06Z'

export const MagicSpider = memo(function MagicSpider({ x, y, rotation = 0 }: MagicSpiderProps) {
  // useId can return characters that are unsafe inside url(#…) — React 19 emits
  // «R1» — so the suffix is reduced to letters and digits.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const shadeId = `spider-shade-${uid}`;
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotation}) scale(${SPIDER_SPAN}) translate(-0.5 -0.5)`}
      pointerEvents="none"
      aria-hidden="true"
    >
      <defs>
        {/* Charcoal to black across the body: a dome, not a flat sticker. */}
        <radialGradient id={shadeId} cx="40%" cy="24%" r="82%">
          <stop offset="0" stopColor="#4a4a54" />
          <stop offset="0.55" stopColor="#16161b" />
          <stop offset="1" stopColor="#050507" />
        </radialGradient>
      </defs>
      {/* The one depth cue that reads at this size: the body's own shadow. */}
      <ellipse cx="0.5" cy="0.989" rx="0.14" ry="0.036" fill="#12100c" opacity="0.17" />
      <path d={SPIDER_D} fill={`url(#${shadeId})`} fillRule="nonzero"
        shapeRendering="geometricPrecision" />
    </g>
  );
});
