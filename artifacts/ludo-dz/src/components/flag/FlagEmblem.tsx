// ─── Flag theme — the one Algerian crescent-and-star emblem ──────────────────
// Single source of truth for the flag motif. Every place in the flag theme that
// draws a crescent/star renders this component: the board-centre medallion, the
// safe cells, the start cells, the pawn badge and the Settings thumbnail.
//
// Geometry follows the official construction of Law 63-145 (25 April 1963),
// normalised to the crescent's outer radius Rc (= 1/4 of the flag height H).
// Units: Rc = 1, origin at the centre of the crescent's outer circle, y-down.
//
//   crescent : outer circle  R = 1.00        centred on the emblem origin
//              inner circle  r = 0.80        (= H/5) offset +0.241526 along +x
//              horn tips at ±30°             (law: "arc = 5/6 of the circumference")
//              -> thick body, horns very nearly meeting (0.008 Rc apart)
//   star     : circumscribed circle R = 0.50 (= H/8 = 0.5 Rc)
//              centre at +0.40 along +x      -> two tips land on the flag's
//                                               vertical median (x = 0) and one
//                                               tip points straight right
//              barb radius = 0.381966 R      (regular pentagram)
//
// The crescent is drawn as ONE outline (outer arc out, inner arc back) rather
// than as a boolean disc difference, so the horns come to a true point.
//
// Fully static, plain SVG: no filters, no blur, no gradients, no animation.

import { memo } from 'react';

// ─── Construction constants (Rc units) ───────────────────────────────────────

/** Outer radius of the crescent. Everything else is relative to it. */
export const EMBLEM_RC = 1;

/** Emblem origin = centre of the crescent's outer circle. */
export const EMBLEM_CX = 0;
export const EMBLEM_CY = 0;

/** Inner ("cut") circle radius and its offset along +x. */
export const EMBLEM_RI = 0.8;
export const EMBLEM_INNER_DX = 0.241526;

/** Star circumscribed radius, centre offset and barb radius. */
export const EMBLEM_STAR_R = 0.5;
export const EMBLEM_STAR_CX = 0.4;
export const EMBLEM_STAR_BARB = 0.381966;

/** Half-angle (degrees) of the crescent's horn tips. */
export const EMBLEM_HORN_DEG = 30;

const f = (n: number) => n.toFixed(5);

// ─── Crescent: one closed outline, outer arc + inner arc ─────────────────────

function crescentPath(): string {
  const t = (EMBLEM_HORN_DEG * Math.PI) / 180;
  const cx = EMBLEM_CX;
  const cy = EMBLEM_CY;
  const ro = EMBLEM_RC;
  const ri = EMBLEM_RI;

  // Horn tips, shared by both arcs: top (-30°) then bottom (+30°).
  const ax = cx + ro * Math.cos(-t), ay = cy + ro * Math.sin(-t);
  const bx = cx + ro * Math.cos(t),  by = cy + ro * Math.sin(t);

  // Outer arc: horn A -> horn B the long way round the left (large-arc, sweep 0,
  // y-down). Inner arc: horn B -> horn A with large-arc, sweep 1 — the sweep that
  // puts the inner circle's centre at +EMBLEM_INNER_DX.
  return (
    `M ${f(ax)},${f(ay)} ` +
    `A ${f(ro)},${f(ro)} 0 1 0 ${f(bx)},${f(by)} ` +
    `A ${f(ri)},${f(ri)} 0 1 1 ${f(ax)},${f(ay)} Z`
  );
}

// ─── Star: one closed polygon ────────────────────────────────────────────────

function starPath(rIn: number): string {
  const cx = EMBLEM_CX + EMBLEM_STAR_CX;
  const cy = EMBLEM_CY;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? EMBLEM_STAR_R : rIn;
    const a = (i * Math.PI) / 5; // starts at 0° → one tip points straight right
    pts.push(`${f(cx + r * Math.cos(a))},${f(cy + r * Math.sin(a))}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

// Paths never change — build once at module scope.
const CRESCENT_D = crescentPath();
const STAR_D = starPath(EMBLEM_STAR_R * EMBLEM_STAR_BARB);

// ─── Components ──────────────────────────────────────────────────────────────

interface FlagEmblemProps {
  /** Emblem centre, in the parent SVG's user units. */
  cx: number;
  cy: number;
  /** Outer crescent radius in the parent's units (= 1 Rc). */
  scale: number;
  /** Emblem colour (flag red, or a light ink on dark player fills). */
  fill: string;
  /** Optional whole-emblem opacity. */
  opacity?: number;
}

/**
 * Full-detail emblem for larger sizes (centre medallion, Settings thumbnail).
 * The emblem's centre is exactly (cx, cy) and its outer extent is ±scale, so
 * callers keep the same position, bounding box and size as before.
 */
export const FlagEmblem = memo(function FlagEmblem({
  cx,
  cy,
  scale,
  fill,
  opacity,
}: FlagEmblemProps) {
  return (
    <g
      transform={`translate(${cx.toFixed(4)} ${cy.toFixed(4)}) scale(${scale.toFixed(5)})`}
      opacity={opacity}
    >
      <path d={CRESCENT_D} fill={fill} />
      <path d={STAR_D} fill={fill} />
    </g>
  );
});

// ─── Simplified silhouette for small sizes (safe cells, pawn badges) ─────────
// Below ~0.4 units of red the true horns (0.008 Rc apart) and the star's points
// anti-alias into mush. The micro variant keeps the same outer envelope, centre,
// scale and star orientation, but: the crescent's mouth is capped short of the
// rim so the ring reads closed, and the star barbs are fuller so all five points
// survive at 3-4 px. Both discs stay concentric-ish and fully nested, so there is
// no stray spur past the horns and no boolean edge cases.

const MICRO_INNER_DX = 0.22;        // cap the mouth 0.08 Rc short of the rim
const MICRO_INNER_R = 0.70;
const MICRO_STAR_BARB = 0.52;       // fuller than the true 0.381966

function circleOutline(cx: number, cy: number, r: number): string {
  return (
    `M ${f(cx - r)},${f(cy)} ` +
    `A ${f(r)},${f(r)} 0 1 1 ${f(cx + r)},${f(cy)} ` +
    `A ${f(r)},${f(r)} 0 1 1 ${f(cx - r)},${f(cy)} Z`
  );
}

const MICRO_CRESCENT_D =
  circleOutline(EMBLEM_CX, EMBLEM_CY, EMBLEM_RC) + ' ' +
  circleOutline(EMBLEM_CX + MICRO_INNER_DX, EMBLEM_CY, MICRO_INNER_R);

const MICRO_STAR_D = starPath(EMBLEM_STAR_R * MICRO_STAR_BARB);

/**
 * Simplified silhouette for small sizes. Same call signature and same outer
 * envelope as FlagEmblem, so positions, bounding boxes and sizes are unchanged.
 */
export const FlagEmblemMicro = memo(function FlagEmblemMicro({
  cx,
  cy,
  scale,
  fill,
  opacity,
}: FlagEmblemProps) {
  return (
    <g
      transform={`translate(${cx.toFixed(4)} ${cy.toFixed(4)}) scale(${scale.toFixed(5)})`}
      opacity={opacity}
    >
      <path d={MICRO_CRESCENT_D} fill={fill} fillRule="evenodd" />
      <path d={MICRO_STAR_D} fill={fill} />
    </g>
  );
});
