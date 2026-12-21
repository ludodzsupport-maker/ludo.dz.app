// ─── Spider silk net — pre-authored mesh geometry + deployment choreography ──
//
// Visual-only. Builds the silk net that wraps a pawn after the Spider's silk
// ball impacts its head: a lightweight pre-authored curved mesh, designed
// around each theme's real pawn silhouette (neon hex, classic dome+base, DZ
// onion dome, normal/flag map-pin), plus the transient keyframes that unfold
// it over the pawn.
//
// Everything here is PURE and computed once per (theme, side): strand paths
// are authored in the pawn's own local space (cells, origin at the cell
// centre, y grows downward), so the net automatically rides every pawn
// transform — position, stack scale, hop arc and lift. No simulation, no
// per-frame math at runtime.
//
// Volume illusion (deliberate, cheap, static after settling):
//   • the mesh is drawn as a surface of revolution around the pawn's
//     silhouette profile r(y): meridians follow the surface, rings project as
//     ellipses (board perspective factor ≈ 0.33);
//   • FRONT strands (longitude facing the viewer) are drawn over the pawn art,
//     REAR strands underneath it, so the pawn occludes the back of the net;
//   • rear strands carry a small outward slack, so they poke past the
//     silhouette at the sides — the impression that the net continues behind
//     the pawn and reappears around its edges;
//   • every light strand sits on a slightly wider dark under-strand (contact
//     shading + readability on bright and dark cells);
//   • strands alternate white / silver for restrained material variation.
//
// Deployment (≈850 ms, transform + opacity only, WAAPI started once):
//   impact → the net opens from the crown at the contact point (the ball's
//   own place), meridians grow downward with staggered timing, rings unfurl
//   as the descent reaches them, the lower rim follows last, and a final
//   elastic tightening settles the mesh. The last keyframe of every strand is
//   the identity, so cancelling the finished animations leaves exactly the
//   static pre-authored art — the settled net costs nothing per frame.

export type SilkNetTheme = 'neon' | 'classic' | 'dz' | 'normal' | 'flag';

export interface SilkNetStrand {
  readonly d: string;
  readonly stroke: string;
  readonly width: number;
  readonly opacity: number;
}

export interface SilkNetGroup {
  readonly key: string;
  /** transform-origin in px, measured from the group bbox's top-left (fill-box). */
  readonly origin: readonly [number, number];
  /** Starting transform of the unfold (identity is the settled state). */
  readonly from: string;
  /** Optional elastic overshoot pose before the identity. */
  readonly overshoot: string | null;
  readonly delay: number;
  readonly duration: number;
  /** Fade-in reaches full opacity this fraction into the unfold. */
  readonly fadeIn: number;
  readonly strands: readonly SilkNetStrand[];
  /** Geometry bbox in path units, for root anchoring. */
  readonly bbox: readonly [number, number, number, number];
}

export interface SilkNetLayerGeom {
  readonly groups: readonly SilkNetGroup[];
}

// ── Timeline (ms from the silk ball's contact) ───────────────────────────────
export const SILK_NET = {
  /** Full impact → settled span (artistic target ≈ 650–950 ms). */
  DEPLOY_MS: 850,
  CROWN_DELAY: 30,
  CROWN_MS: 220,
  MERIDIAN_BASE_DELAY: 45,
  /** Front-centre meridians unfold first, the back ones last. */
  MERIDIAN_SPREAD: 215,
  MERIDIAN_MS: 430,
  RING_BASE_DELAY: 75,
  /** Top rings unfurl before the lower mesh, which follows the opening. */
  RING_SPREAD: 330,
  RING_MS: 350,
  RIM_EXTRA_DELAY: 85,
  RIM_MS: 410,
  /** Elastic tightening — the restraint reads here. */
  TIGHTEN_DELAY: 515,
  TIGHTEN_MS: 335,
  /** Restrained release when the trapped state ends. */
  RELEASE_MS: 330,
  REDUCED_IN_MS: 220,
  REDUCED_OUT_MS: 260,
} as const;

/** Board-view perspective squash for horizontal rings (matches the pawns' base ellipses). */
const PERSP = 0.33;
/**
 * Outward mesh slack at the crown → mid → base (cells). Silk hangs LOOSE:
 * it gathers near the knot at the crown, bags away from the body at the
 * middle and drifts wider at the base — the drape read, not a tight cage.
 */
const SLACK = [0.020, 0.052, 0.072] as const;
/** Organic waviness amplitude of the meridians (cells) — two harmonics. */
const WOBBLE = 0.008;
/** Golden angle (deg): meridians distribute with organic, non-mechanical spacing. */
const GOLDEN_DEG = 137.50776405;
/**
 * Delicate silk threads (cells). Each strand draws a soft contact shadow plus
 * a fine light core; `WIDTH_VARIANT` modulates the core width so a few accent
 * threads stand out among finer ones (silk is spun, not extruded).
 */
const W_FRONT = 0.021;
const W_BACK = 0.015;
const WIDTH_VARIANT = [1.22, 1.0, 0.82] as const;
const SHADE_FRONT = 'rgba(16, 26, 32, 0.30)';
const SHADE_BACK = 'rgba(16, 26, 32, 0.18)';
const SILK_WHITE = '#f5fafa';
const SILK_SILVER = '#d9e5e7';

// ── Silhouette profiles: [y, half-width r(y)] top → bottom, pawn-local cells ─
type Profile = readonly (readonly [number, number])[];

type CoreTheme = Exclude<SilkNetTheme, 'flag'>;

const PROFILES: Record<CoreTheme, Profile> = {
  // Classic — glossy dome (circle r=0.275 at cy=−0.06) on a base ellipse
  // (rx=0.30, ry=0.10 at cy=0.19). The waist at y≈0.115 is the "neck".
  classic: [
    [-0.335, 0.05], [-0.305, 0.13], [-0.26, 0.185], [-0.20, 0.232], [-0.13, 0.26],
    [-0.06, 0.275], [0.01, 0.274], [0.06, 0.251], [0.115, 0.212], [0.155, 0.267],
    [0.19, 0.30], [0.225, 0.283], [0.255, 0.245], [0.275, 0.175], [0.285, 0.10],
  ],
  // DZ — onion dome (R=0.275 at cy=−0.06): steep taper to the finial, wide
  // bulge just above the neck pinch (y=−0.2135), foot rim at y≈0.091.
  dz: [
    [-0.376, 0.03], [-0.345, 0.085], [-0.30, 0.13], [-0.255, 0.163], [-0.2135, 0.185],
    [-0.13, 0.248], [-0.03, 0.295], [0.03, 0.283], [0.068, 0.238], [0.091, 0.178],
  ],
  // Normal / Flag — map-pin teardrop: head circle r=0.28 at cy=−0.12, straight
  // taper to the tip at y=0.34.
  normal: [
    [-0.40, 0.045], [-0.37, 0.12], [-0.33, 0.175], [-0.27, 0.229], [-0.19, 0.267],
    [-0.12, 0.28], [-0.04, 0.272], [0.05, 0.26], [0.12, 0.197], [0.19, 0.134],
    [0.26, 0.072], [0.31, 0.035],
  ],
  // Neon — hex body (HR=0.325): flat hexagonal taper top and bottom.
  neon: [
    [-0.325, 0.035], [-0.28, 0.09], [-0.24, 0.15], [-0.1625, 0.278], [0, 0.278],
    [0.1625, 0.278], [0.24, 0.15], [0.28, 0.09], [0.31, 0.045],
  ],
};

const RINGS: Record<CoreTheme, readonly number[]> = {
  classic: [-0.26, -0.135, 0.02, 0.115, 0.19],
  dz: [-0.30, -0.2135, -0.06, 0.045],
  normal: [-0.33, -0.21, -0.06, 0.09, 0.21],
  neon: [-0.245, -0.11, 0.03, 0.17],
};

const RIMS: Record<CoreTheme, number> = {
  classic: 0.262,
  dz: 0.088,
  normal: 0.305,
  neon: 0.275,
};

const CROWNS: Record<CoreTheme, number> = {
  classic: -0.335,
  dz: -0.376,
  normal: -0.40,
  neon: -0.325,
};

// Shared profile lookup for normal/flag (identical map-pin envelope).
const profileFor = (theme: SilkNetTheme): Profile =>
  PROFILES[theme === 'flag' ? 'normal' : theme];
const ringsFor = (theme: SilkNetTheme): readonly number[] =>
  RINGS[theme === 'flag' ? 'normal' : theme];
const rimFor = (theme: SilkNetTheme): number =>
  RIMS[theme === 'flag' ? 'normal' : theme];
const crownFor = (theme: SilkNetTheme): number =>
  CROWNS[theme === 'flag' ? 'normal' : theme];

// ── Small pure helpers ───────────────────────────────────────────────────────

function shapeAt(profile: Profile, y: number): number {
  if (y <= profile[0][0]) return profile[0][1];
  const last = profile[profile.length - 1];
  if (y >= last[0]) return last[1];
  for (let i = 1; i < profile.length; i += 1) {
    const [y1, r1] = profile[i];
    if (y <= y1) {
      const [y0, r0] = profile[i - 1];
      const u = (y - y0) / (y1 - y0 || 1);
      return r0 + (r1 - r0) * u;
    }
  }
  return last[1];
}

function slackAt(theme: SilkNetTheme, y: number): number {
  const c = crownFor(theme);
  const b = rimFor(theme);
  const u = Math.min(1, Math.max(0, (y - c) / (b - c || 1)));
  return SLACK[0] + (SLACK[2] - SLACK[0]) * u;
}

/** Catmull-Rom through the points, emitted as cubic Béziers. */
function smoothPath(pts: readonly (readonly [number, number])[]): string {
  const n = pts.length;
  if (n < 2) return '';
  const f = (v: number) => v.toFixed(3);
  let d = `M ${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

function bboxOf(pts: readonly (readonly [number, number])[]): [number, number, number, number] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

const round3 = (v: number) => Number(v.toFixed(3));

// ── Strand builders ──────────────────────────────────────────────────────────

interface RawStrand {
  pts: (readonly [number, number])[];
  front: boolean;
  variant: number;
  /** Meridian angle (deg) — deploy order and tilt read from this, not the index. */
  thetaDeg: number;
}

function meridianStrands(theme: SilkNetTheme): RawStrand[] {
  const profile = profileFor(theme);
  const c = crownFor(theme);
  const b = rimFor(theme);
  const out: RawStrand[] = [];
  const N = 8;
  for (let i = 0; i < 10; i += 1) {
    // Golden-angle distribution: organic clustering instead of a wire globe.
    const thetaDeg = (i * GOLDEN_DEG) % 360;
    const theta = (thetaDeg * Math.PI) / 180;
    // Deterministic per-strand radius drift — spun-thread irregularity.
    const drift = 1 + 0.055 * Math.sin(i * 2.399 + theme.length);
    const pts: (readonly [number, number])[] = [];
    for (let j = 0; j <= N; j += 1) {
      // Slightly uneven sampling along the strand (keeps the silhouette exact
      // at the ends where the profile anchors, loosens the middle).
      const u = j === 0 ? 0 : j === N ? 1 : (j / N) + 0.035 * Math.sin(j * 2.7 + i * 1.61);
      const yEnd = j === N ? b + 0.020 * Math.sin(i * 2.31 + 0.7) : c + (b - c) * u;
      const y = j === N ? yEnd : c + (b - c) * u;
      const r = (shapeAt(profile, y) + slackAt(theme, y)) * drift;
      // Organic silk waviness — two harmonics, deterministic per strand.
      const wobble = WOBBLE * (
        Math.sin(u * 6.9 + i * 2.13) * (0.35 + 0.65 * u)
        + 0.45 * Math.sin(u * 12.1 + i * 4.31) * u
      );
      pts.push([round3(r * Math.sin(theta) + wobble), round3(y)]);
    }
    out.push({ pts, front: Math.cos(theta) >= 0, variant: i % 3, thetaDeg: round3(thetaDeg) });
  }
  return out;
}

/**
 * Cross-links: real net mesh hangs in catenary SWAGS between the meridians —
 * never as perfect latitude rings. Each swag spans two adjacent meridians at
 * a row's height and droops below them; some pairs are skipped (organic
 * holes), and the sag depth varies row by row.
 */
function hash2(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function swagStrands(
  theme: SilkNetTheme,
  meridians: readonly RawStrand[],
  y: number,
  rowIdx: number,
  front: boolean,
  sagScale: number,
): RawStrand[] {
  const out: RawStrand[] = [];
  // Point on a meridian at height y (linear over its sampled polyline).
  const atY = (m: RawStrand): readonly [number, number] | null => {
    const pts = m.pts;
    const yTop = pts[0][1];
    const yBot = pts[pts.length - 1][1];
    if (y < yTop - 0.001 || y > yBot + 0.001) return null;
    for (let k = 1; k < pts.length; k += 1) {
      if (y <= pts[k][1]) {
        const [x0, y0] = pts[k - 1];
        const [x1, y1] = pts[k];
        const t = (y - y0) / (y1 - y0 || 1);
        return [round3(x0 + (x1 - x0) * t), round3(y)];
      }
    }
    return null;
  };
  const n = meridians.length;
  for (let i = 0; i < n; i += 1) {
    const a = meridians[i];
    const b = meridians[(i + 1) % n];
    const pairFront = a.front || b.front;
    if (pairFront !== front) continue;
    // Organic holes — a draped net is never a complete lattice; the mesh is
    // sparsest near the crown knot and denser across the body.
    const skip = rowIdx <= 1 ? 0.44 : 0.20;
    if (hash2(i + 1, rowIdx + 1) < skip) continue;
    const pa = atY(a);
    const pb = atY(b);
    if (!pa || !pb) continue;
    const sag = (0.030 + 0.028 * hash2(i + 7, rowIdx + 3)) * sagScale;
    const mx = (pa[0] + pb[0]) / 2 + 0.012 * (hash2(i + 3, rowIdx + 5) - 0.5);
    const my = Math.max(pa[1], pb[1]) + sag;
    // Five-point droop: endpoints ride the meridians, the middle hangs low.
    const q1x = pa[0] + (mx - pa[0]) * 0.52;
    const q1y = pa[1] + (my - pa[1]) * 0.52;
    const q2x = pb[0] + (mx - pb[0]) * 0.52;
    const q2y = pb[1] + (my - pb[1]) * 0.52;
    out.push({
      pts: [pa, [round3(q1x), round3(q1y)], [round3(mx), round3(my)], [round3(q2x), round3(q2y)], pb],
      front: pairFront,
      variant: (i + rowIdx) % 3,
      thetaDeg: 0,
    });
  }
  return out;
}

function ringPath(pts: readonly (readonly [number, number])[]): string {
  // Half-ellipse arcs: cheap and exactly right for a circle in perspective.
  const [[x0, y0], [xm, ym], [x1, y1]] = pts as [
    readonly [number, number], readonly [number, number], readonly [number, number],
  ];
  const rx = Math.abs(x1 - x0) / 2 || 0.01;
  const ry = Math.abs(ym - y0) || 0.01;
  const sweep = ym > y0 ? 1 : 0;
  const f = (v: number) => v.toFixed(3);
  return `M ${f(x0)},${f(y0)} A ${f(rx)},${f(ry)} 0 0 ${sweep} ${f(x1)},${f(y1)}`;
}

function arcBBox(pts: readonly (readonly [number, number])[]): [number, number, number, number] {
  const [[x0, y0], [xm, ym], [x1]] = pts as [
    readonly [number, number], readonly [number, number], readonly [number, number],
  ];
  return [Math.min(x0, x1), Math.min(y0, ym), Math.max(x0, x1), Math.max(y0, ym)];
}

// ── Layer assembly ───────────────────────────────────────────────────────────

const deployEase = 'cubic-bezier(0.18, 0.85, 0.32, 1)';
const settleEase = 'cubic-bezier(0.32, 0, 0.42, 1)';

function strandStyle(front: boolean, variant: number): { dark: SilkNetStrand; light: SilkNetStrand } {
  const width = (front ? W_FRONT : W_BACK) * WIDTH_VARIANT[variant % WIDTH_VARIANT.length];
  return front
    ? {
        dark: { d: '', stroke: SHADE_FRONT, width: width + 0.013, opacity: 1 },
        light: { d: '', stroke: variant === 1 ? SILK_SILVER : SILK_WHITE, width, opacity: 1 },
      }
    : {
        dark: { d: '', stroke: SHADE_BACK, width: width + 0.009, opacity: 1 },
        light: { d: '', stroke: SILK_SILVER, width, opacity: 0.58 },
      };
}

function groupFromPts(
  key: string,
  raw: RawStrand[],
  dOf: (pts: readonly (readonly [number, number])[]) => string,
  bboxOfStrand: (pts: readonly (readonly [number, number])[]) => [number, number, number, number],
  anchor: readonly [number, number],
  fromOf: (dx: number, dy: number) => string,
  overshootOf: (() => string) | null,
  delay: number,
  duration: number,
  fadeIn: number,
): SilkNetGroup {
  const strands: SilkNetStrand[] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const rawStrand of raw) {
    const d = dOf(rawStrand.pts);
    const [x0, y0, x1, y1] = bboxOfStrand(rawStrand.pts);
    minX = Math.min(minX, x0); minY = Math.min(minY, y0);
    maxX = Math.max(maxX, x1); maxY = Math.max(maxY, y1);
    const style = strandStyle(rawStrand.front, rawStrand.variant);
    strands.push({ ...style.dark, d });
    strands.push({ ...style.light, d });
  }
  return {
    key,
    origin: [round3(anchor[0] - minX), round3(anchor[1] - minY)],
    from: fromOf(anchor[0], anchor[1]),
    overshoot: overshootOf ? overshootOf() : null,
    delay,
    duration,
    fadeIn,
    strands,
    bbox: [minX, minY, maxX, maxY],
  };
}

function buildLayer(theme: SilkNetTheme, side: 'front' | 'back'): SilkNetLayerGeom {
  const profile = profileFor(theme);
  const c = crownFor(theme);
  const b = rimFor(theme);
  const span = b - c || 1;
  const groups: SilkNetGroup[] = [];
  const isFront = side === 'front';

  // ── Crown gathering ring + knot — where the silk ball made contact ──
  {
    const crownY = c + 0.032;
    const rx = Math.max(0.055, shapeAt(profile, crownY) * 0.8 + 0.018);
    const ry = PERSP * rx + 0.010;
    const raw: RawStrand[] = [
      { pts: [[-rx, crownY], [0, crownY + ry], [rx, crownY]], front: true, variant: 0, thetaDeg: 0 },
      { pts: [[-rx, crownY], [0, crownY - ry * 0.9], [rx, crownY]], front: false, variant: 1, thetaDeg: 0 },
    ];
    if (isFront) {
      groups.push(groupFromPts(
        'crown', raw, ringPath, arcBBox, [0, crownY],
        () => 'scale(0.5)',
        () => 'scale(1.07)',
        SILK_NET.CROWN_DELAY, SILK_NET.CROWN_MS, 0.4,
      ));
    } else {
      groups.push(groupFromPts(
        'crown', raw.filter(s => !s.front), ringPath, arcBBox, [0, crownY],
        () => 'scale(0.5)',
        () => 'scale(1.07)',
        SILK_NET.CROWN_DELAY, SILK_NET.CROWN_MS, 0.4,
      ));
    }
  }

  // ── Meridians — long strands growing from the crown down to the base ──
  const meridians = meridianStrands(theme);
  meridians.forEach((raw, i) => {
    if (raw.front !== isFront) return;
    const thetaDeg = raw.thetaDeg;
    // Angular distance from the front centre (0°): front-centre first.
    const dist = Math.min(thetaDeg, 360 - thetaDeg);
    const delay = SILK_NET.MERIDIAN_BASE_DELAY + (SILK_NET.MERIDIAN_SPREAD * dist) / 180;
    const rot = i % 2 ? 15 : -13;
    groups.push(groupFromPts(
      `m${i}`, [raw], smoothPath, bboxOf, [raw.pts[0][0], raw.pts[0][1]],
      (ax) => `translate(${round3(-ax * 0.92)}px, 0px) scale(0.32) rotate(${rot}deg)`,
      () => `translate(${round3(-raw.pts[0][0] * 0.92)}px, 0px) scale(1.035) rotate(${(rot * -0.25).toFixed(1)}deg)`,
      round3(delay), SILK_NET.MERIDIAN_MS, 0.3,
    ));
  });

  // ── Cross-link swags — rows of drooping net mesh between the meridians ──
  ringsFor(theme).forEach((y, j) => {
    const raw = swagStrands(theme, meridians, y, j, isFront, 1);
    if (raw.length === 0) return;
    const u = (y - c) / span;
    const delay = SILK_NET.RING_BASE_DELAY + SILK_NET.RING_SPREAD * u;
    const rot = j % 2 ? 12 : -10;
    groups.push(groupFromPts(
      `r${j}`, raw, smoothPath, bboxOf, [0, y],
      () => `translate(0px, ${round3((c - y) * 0.48)}px) scale(0.3) rotate(${rot}deg)`,
      () => 'scale(1.05)',
      round3(delay), SILK_NET.RING_MS, 0.25,
    ));
  });

  // ── Bottom hem — the lowest swags follow last, with a deeper settle sag ──
  {
    const y = b;
    const raw = swagStrands(theme, meridians, y, 9, isFront, 1.5);
    if (raw.length > 0) {
      const u = (y - c) / span;
      const delay = SILK_NET.RING_BASE_DELAY + SILK_NET.RING_SPREAD * u + SILK_NET.RIM_EXTRA_DELAY;
      groups.push(groupFromPts(
        'rim', raw, smoothPath, bboxOf, [0, y],
        () => `translate(0px, ${round3((c - y) * 0.45)}px) scale(0.32) rotate(-7deg)`,
        () => 'scale(1.06)',
        round3(delay), SILK_NET.RIM_MS, 0.25,
      ));
    }
  }

  return { groups };
}

// ── Per-(theme, side) cache — geometry is precomputed once ──────────────────
const geomCache = new Map<string, SilkNetLayerGeom>();

export function silkNetLayerGeometry(theme: SilkNetTheme, side: 'front' | 'back'): SilkNetLayerGeom {
  const key = `${theme}:${side}`;
  let geom = geomCache.get(key);
  if (!geom) {
    geom = buildLayer(theme, side);
    geomCache.set(key, geom);
  }
  return geom;
}

// ── Keyframe builders (transform + opacity only) ─────────────────────────────

/**
 * Unfold keyframes of one strand group: crumple → (overshoot) → identity.
 * Opacity and transform are keyed separately (missing properties pass
 * through), so the strands fade in early while the motion keeps unfolding —
 * the silk ball's mass visibly becomes the net instead of blinking out.
 */
export function silkNetDeployFrames(group: SilkNetGroup): Keyframe[] {
  const fadeOff = Math.min(0.55, Math.max(0.12, group.fadeIn));
  const frames: Keyframe[] = [
    { transform: group.from, opacity: 0, easing: deployEase, offset: 0 },
    { opacity: 1, easing: deployEase, offset: fadeOff },
  ];
  if (group.overshoot) {
    frames.push({ transform: group.overshoot, easing: settleEase, offset: 0.78 });
  }
  frames.push({ transform: 'none', opacity: 1, offset: 1 });
  return frames;
}

/** Elastic tightening of the whole layer — the "restrained" read. */
export function silkNetTightenFrames(): Keyframe[] {
  return [
    { transform: 'scale(1.03)', opacity: 1, easing: 'ease-out' },
    { transform: 'scale(0.986)', opacity: 1, offset: 0.45, easing: 'ease-in-out' },
    { transform: 'none', opacity: 1 },
  ];
}

/** Restrained release: the net loosens slightly and fades away. */
export function silkNetReleaseFrames(): Keyframe[] {
  return [
    { transform: 'none', opacity: 1, easing: 'ease-out' },
    { transform: 'scale(1.055)', opacity: 0 },
  ];
}

/** Reduced motion: the net simply fades in (or out), never unfolds. */
export function silkNetReducedFrames(inward: boolean): Keyframe[] {
  return inward
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 1 }, { opacity: 0 }];
}

/** Restrained impact dip of the wrapped pawn — transform only, one-shot. */
export function silkNetPawnDipFrames(): Keyframe[] {
  return [
    { transform: 'none', easing: 'cubic-bezier(0.25, 0.9, 0.3, 1)' },
    { transform: 'translateY(0.014px) scale(1.035, 0.945)', offset: 0.22, easing: 'ease-out' },
    { transform: 'translateY(-0.005px) scale(0.982, 1.014)', offset: 0.55, easing: 'ease-in-out' },
    { transform: 'translateY(0.001px) scale(1.005, 0.996)', offset: 0.78 },
    { transform: 'none' },
  ];
}

/** Total span of one layer's unfold (for settle bookkeeping). */
export function silkNetDeploySpan(groups: readonly SilkNetGroup[]): number {
  let end = SILK_NET.TIGHTEN_DELAY + SILK_NET.TIGHTEN_MS;
  for (const g of groups) end = Math.max(end, g.delay + g.duration);
  return end;
}
