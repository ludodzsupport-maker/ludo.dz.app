import { memo, useId } from 'react';

export interface MagicSpiderProps {
  /** Board-space centre of the spider's cell (cell column + 0.5). */
  x: number;
  /** Board-space centre of the spider's cell (cell row + 0.5). */
  y: number;
  /**
   * Degrees clockwise from "facing up" (head toward the top of the board).
   * Step 1 always mounts it at 0; later steps rotate it toward the pawn's
   * direction of travel. Purely a static transform — nothing animates here.
   */
  rotation?: number;
}

// ─── The Spider (Magic Mode tool #4, Step 1: look only) ─────────────────────
// A pure black silhouette seen from above, facing UP by default: a large,
// slightly teardrop abdomen, a smaller oval cephalothorax, and eight long
// tapered legs with a real elbow at each joint, the front pair longest, in a
// subtly asymmetric natural pose. No face, no eyes, nothing childish.
//
// Hand-crafted as filled shapes (never uniform strokes): each leg is a
// closed 5-point outline — outer edge base → knee → sharp tip → inner edge
// back to the body — so it stays thick where it leaves the body and tapers
// to a genuine point. In art units the base measures ~3 and the knee ~1.5,
// which is ~0.7 px and ~0.35 px at the real phone cell size (~22–26 CSS px),
// while the tip taper only happens over the last third: the silhouette reads
// as one clean mark at that size and still holds up enlarged.
//
// The body is ~0.62 of a cell (abdomen 0.62 wide, cephalothorax 0.44), the
// whole spider spans ~1.2 cells, so the front legs poke just beyond the cell.
// The group is never clipped and is pointer-events none.
//
// The only extras, kept subtle enough that the silhouette still reads as one
// shape: a faint white halo copy behind it (so it stays legible on dark
// green / blue / red cells), a static-gradient sheen at 9–13 % opacity on the
// body, and a soft ground shadow — one gradient ellipse, no filters, no blur.
//
// No animation, no listeners, no canvas, no images. Layer: above the board
// cells and the other tool markers, below the pawns (see GameBoardScreen).
// Artwork space is 100×100 units centred on (50, 50); one unit = one cell.

// Legs, hind pair first so the front pair paints over them at the body.
const LEG_PATHS: readonly string[] = [
  'M46.0,46.2 L27.4,68.8 L19.0,93.0 L28.6,69.2 L48.0,47.8 Z',
  'M42.5,40.7 L16.5,52.5 L-2.0,74.0 L17.5,53.5 L43.5,43.3 Z',
  'M41.4,33.7 L14.1,25.3 L-9.0,22.0 L13.9,26.7 L40.6,36.3 Z',
  'M44.1,26.9 L25.2,9.2 L0.0,3.0 L24.8,10.8 L41.9,29.1 Z',
  'M58.1,29.1 L76.2,9.8 L101.0,1.0 L75.8,8.2 L55.9,26.9 Z',
  'M59.5,36.3 L87.1,24.7 L111.0,19.0 L86.9,23.3 L58.5,33.7 Z',
  'M56.5,43.3 L83.5,52.5 L103.0,72.0 L84.5,51.5 L57.5,40.7 Z',
  'M52.1,47.9 L72.4,68.2 L83.0,92.0 L73.6,67.8 L53.9,46.1 Z',
];

const CEPHALOTHORAX_PATH =
  'M50,25 C57.5,25 61.5,31.5 60.8,40 C60.2,46.5 55.5,50.5 50,50.5 C44.5,50.5 39.8,46.5 39.2,40 C38.5,31.5 42.5,25 50,25 Z';
const ABDOMEN_PATH =
  'M50,44 C58.5,44 65.5,50.5 65.5,61 C65.5,71.5 58,81.5 50,81.5 C42,81.5 34.5,71.5 34.5,61 C34.5,50.5 41.5,44 50,44 Z';

export const MagicSpider = memo(function MagicSpider({ x, y, rotation = 0 }: MagicSpiderProps) {
  // Gradient ids must be unique per mount but stable across renders.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const shadowId = `magic-spider-shadow-${uid}`;
  const sheenId = `magic-spider-sheen-${uid}`;

  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotation}) scale(0.01) translate(-50 -50)`}
      pointerEvents="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={shadowId}>
          <stop offset="0" stopColor="#000000" stopOpacity="0.32" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sheenId} x1="0.2" y1="0.05" x2="0.7" y2="0.9">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow — a static gradient ellipse, no blur, no filter. */}
      <ellipse cx="50" cy="78" rx="31" ry="9" fill={`url(#${shadowId})`} />

      {/* Faint light halo, so the silhouette survives on the darkest cells. */}
      <g fill="#ffffff" opacity="0.2" transform="translate(50 50) scale(1.055) translate(-50 -50)">
        {LEG_PATHS.map((d, index) => (
          <path key={index} d={d} />
        ))}
        <path d={CEPHALOTHORAX_PATH} />
        <path d={ABDOMEN_PATH} />
      </g>

      {/* The silhouette itself: legs first so their bases tuck under the body. */}
      <g fill="#000000" transform="translate(-0.3 -0.2)">
        {LEG_PATHS.map((d, index) => (
          <path key={index} d={d} />
        ))}
        <path d={CEPHALOTHORAX_PATH} />
        <path d={ABDOMEN_PATH} />
      </g>

      {/* Glossy sheen: static gradient copies at the lowest useful opacity. */}
      <path d={ABDOMEN_PATH} fill={`url(#${sheenId})`} opacity="0.13" />
      <path d={CEPHALOTHORAX_PATH} fill={`url(#${sheenId})`} opacity="0.09" />
    </g>
  );
});
