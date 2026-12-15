/**
 * Spider geometry, inspection config, and test-only fixture overrides.
 *
 * ── Artwork provenance ──────────────────────────────────────────────────────
 * Traced from the supplied reference sheet's TOP VIEW panel (864x1152 source,
 * crop x 30-425, y 110-570): thresholded at luminance 128, closed (7x7
 * ellipse), largest connected component with holes filled, Douglas-Peucker at
 * 1.5 px (IoU 0.950, 155 vertices, one closed subpath).
 *
 * Head-up on a 96-unit grid (2-unit margin), waist at (0, 0). The rig scales
 * by `spanCells / SPIDER_PATH_SPAN`, so the longest dimension equals
 * `spanCells` cells.
 */

export const SPIDER_GRID = 96;
export const SPIDER_PATH_SPAN = 92;

/** Original single-path outline; kept for silhouette diffs, tree-shaken when unused. */
export const SPIDER_ART_D =
  'M-11 -45 -12 -44 -13 -36 -13 -32 -14 -30 -13 -24 -13 -19 -13 -18 -12 -15 -12 -11 -8 -6 -10 -6 -18 -9 -20 -12 -22 -12 -27' +
  ' -17 -29 -17 -37 -24 -39 -24 -40 -23 -32 -16 -30 -14 -25 -11 -23 -8 -20 -7 -19 -5 -14 -3 -8 -1 -13 3 -17 7 -20 9 -22 10 -26' +
  ' 12 -28 14 -37 19 -36 20 -33 18 -32 18 -26 16 -25 16 -19 12 -17 12 -8 4 -8 5 -10 8 -13 11 -17 21 -17 24 -19 30 -19 31 -21 40' +
  ' -21 47 -20 47 -19 42 -16 32 -15 31 -15 28 -14 23 -12 22 -12 18 -11 16 -10 24 -7 30 -2 33 2 33 8 30 11 24 11 16 12 18 13 22' +
  ' 14 24 16 31 17 32 19 41 19 42 20 47 21 47 21 39 20 31 20 29 18 24 17 21 13 11 11 8 9 5 18 12 22 13 25 16 27 16 36 20 37 20' +
  ' 38 19 33 16 28 13 27 12 23 11 20 8 18 7 13 3 9 0 8 -1 11 -3 14 -3 23 -8 24 -10 30 -14 31 -16 35 -19 40 -23 40 -24 38 -24 29' +
  ' -17 28 -17 23 -13 20 -12 18 -9 9 -6 12 -11 12 -15 14 -18 13 -24 14 -30 14 -32 13 -39 12 -44 12 -45 11 -44 11 -30 10 -30 10' +
  ' -25 10 -21 9 -19 9 -15 8 -14 8 -16 8 -20 7 -21 5 -20 5 -15 3 -17 0 -16 -2 -17 -4 -15 -5 -20 -7 -21 -8 -20 -7 -16 -8 -13 -9' +
  ' -15 -9 -19 -9 -20 -10 -25 -10 -30 -11 -39 -10 -44Z';

/** Body outline (cephalothorax, palps, abdomen) painted above all leg roots. */
export const SPIDER_BODY_D =
  'M-11 16-10 24-7 30-2 33 2 33 8 30 11 24 11 16 9 5 9 0 9-6 8-14 8-16 8-20 7-21 5-20 5-15 3-17 0-16-2-17-4-15-5-20-7-21-8-20-7-16-8-13-8-6-8-1-8 4Z';

export type SpiderLegName = 'L1' | 'L2' | 'L3' | 'L4' | 'R1' | 'R2' | 'R3' | 'R4';
/** Tetrapod gait group: 0 = A (L1, R2, L3, R4), 1 = B (R1, L2, R3, L4). */
export type SpiderLegGroup = 0 | 1;
type Vec2 = readonly [number, number];

/** `[name, group, root, kneeFromRoot, tipFromKnee, proxD, distD]` */
export type SpiderLegSpec = readonly [
  SpiderLegName,
  SpiderLegGroup,
  Vec2,
  Vec2,
  Vec2,
  string,
  string,
];

/**
 * Two-segment articulated leg rig extracted from SPIDER_ART_D.
 * Each leg is cut across its centerline at its main angular knee bend
 * (piecewise-linear 2-segment fit, RMS 0.12-0.31 units): L1/R1 y=-29,
 * L2/R2 (+-18,-7), L3/R3 (-17/18,9), L4/R4 y=31. Each distal path carries a
 * rounded root cap strictly inside `proxD` (0.15-unit interior inset) and
 * paints beneath `proxD` so no seam opens at any bend angle.
 */
export const SPIDER_LEG_RIG: readonly SpiderLegSpec[] = [
  ['L1', 0, [-4, -8], [-8, -21], [1, -16], 'M-4-5-5-7-5-11-5-12-6-17-6-21.5-8-22.3-9.9-21.5-9-16-9-11-9-10-8-7-8-3-4 2 0 0Z', 'M2-.5 2-1 1-10 2-15 1-16 0-15-1-7-1-3-2-1-1.9-.5-1.4.6-.5 1.2.6 1.2 1.5.6Z'],
  ['L2', 1, [-4, -2], [-14, -5], [-22, -16], 'M-4-4-6-4-13.8-6.9-15.2-5.4-15.1-3.3-15-3-10-1-4 1 0 0Z', 'M.2-1.9 0-2-2-5-4-5-9-10-11-10-19-17-21-17-22-16-14-9-12-7-7-4-5-1-2 0-1.1 1.7 0 1.6 1 1 1.3 0 1-1.1Z'],
  ['L3', 0, [-5, 2], [-12, 7], [-20, 10], 'M-3-3-8 1-12 5-13 5.7-12.7 7.8-11.1 9.2-3 2 0 0Z', 'M-1-1.3-3 0-5 1-9 3-11 5-20 10-19 11-16 9-15 9-9 7-8 7-2 3 0 3 .9 2.2 1.6 1.2 1.8.1 1.2-.9.2-1.4Z'],
  ['L4', 1, [-5, 11], [-12, 20], [-4, 16], 'M-3-7-3-6-5-3-8 0-12 10-12 13-14 19-14 20-12 20.8-10 20-10 17-9 12-7 11-7 7-6 5 0 0Z', 'M-2 0-4 9-4 16-3 16-2 11 1 1 2 0 1.5-1.1.6-1.8-.6-1.8-1.5-1.1Z'],
  ['R1', 1, [4, -8], [8, -21], [0, -16], 'M5 2 8-3 8-7 10-10 9-16 9.9-21.5 8-22.3 6-21.5 6-17 6-13 5-11 5-7 4-6 0 0Z', 'M1.9-.5 2-1 2-3 1-10 0-15 0-16-1-15-1-1-2-1-2-.5-1.5.6-.6 1.2.5 1.2 1.4.6Z'],
  ['R2', 0, [4, -2], [14, -5], [22, -17], 'M5 2 4 1 7-1 10-1 15-3.8 15.1-5.6 13.8-6.9 5-4 0 0Z', 'M1 1.2 5-1 6-3 12-7 13-9 17-12 22-16 22-17 20-17 11-10 10-10 5-6 2-5 0-2-.2-1.9-.9-1.2-1.2-.3-.8.6-.1 1.1Z'],
  ['R3', 1, [5, 2], [13, 7], [20, 10], 'M4 3 12 9.3 13.8 7.8 14.1 5.5 13 5 8 1 4-2 0 0Z', 'M-1 2.3 0 3 4 4 7 7 9 7 18 11 19 11 20 10 15 7 10 4 9 3 5 2 2-1 1.1-1.5-.2-1.6-1.3-1-1.9 0-1.7 1.2Z'],
  ['R4', 0, [5, 11], [13, 20], [3, 16], 'M6 5 7 7 8 11 9 13 11 20 13 20.8 15 20 15 18 13 13 12 10 8 0 6-3 4-6 0 0Z', 'M-2 0-1 1 1 10 1 11 2 16 3 16 3 8 2 0 1.5-1.1.6-1.8-.6-1.8-1.5-1.1Z'],
];

/** Ink for the four light board skins (Classic, DZ, Normal, Flag). */
export const SPIDER_INK = '#000000';
/** Light fill for the Neon board, where black would vanish into the path. */
export const SPIDER_SILVER = '#E9EEF7';

/** Overall span in cells. The only scale the production board ever draws. */
export const SPIDER_SPAN_CELLS = 1.5;

/** Native-pixel dilation radius baked into SPIDER_ART_D. */
export const SPIDER_LEG_OFFSET = 3;

/** Head straight up is 0; the trace needs no corrective rotation. */
export const SPIDER_BASE_ROTATION_DEG = 0;

/**
 * Single source of truth for every Step 3A inspection and ground-contact value.
 * Idle stays completely still (zero animations, zero timers); only `inspect()`
 * reads these numbers to build WAAPI keyframes at call time.
 */
export const SPIDER_INSPECT_CONFIG = {
  /** Base and max duration of one swing step in ms (350-550 ms). */
  stepMs: 350,
  maxStepMs: 550,
  /** All-8-legs-planted hold between alternating groups in ms (120-250 ms). */
  holdMs: 120,
  /** Final damped-overshoot settle duration in ms (all 8 legs planted). */
  settleMs: 180,
  /** Minimum total inspection duration in ms. */
  minDurationMs: 1500,
  /** Max full-stride yaw per step in deg (keeps clear daylight between all 8 legs). */
  maxStepDeg: 24,
  /** Minimum alternating steps for any non-zero turn. */
  minSteps: 3,
  /** Normalized sample points within each step (lift arc, touchdown, press, settle). */
  stepPhases: [0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.92, 1] as const,
  /** Sample count for the damped settle tail. */
  settleSamples: 6,
  /** Swing-leg peak scale about root (1.05-1.08) and mid-swing radial tuck. */
  liftScale: 1.07,
  liftTuck: 0.012,
  /** Touchdown compression scale about root and normalized landing phase. */
  pressScale: 0.985,
  pressFrac: 0.84,
  /** Ease-in-out exponents for body yaw and swing-foot polar travel. */
  yawEase: 2,
  swingEase: 3,
  /** Max body shift toward the planted group in cells (<=0.03) and load sink scale. */
  swayCells: 0.022,
  sinkScale: 0.99,
  /** Peak damped-settle overshoot in deg (1-2 deg), ramped up to `overshootRampDeg`. */
  overshootDeg: 1.5,
  overshootRampDeg: 60,
  overshootDecay: 3.4,
  overshootNorm: 0.44,
  settleSink: 0.002,
  /** Gentle outward brace (deg) on L1/R1 during wide strides; 0 on final 2 steps. */
  frontFlareDeg: 3.5,
  flareStartDeg: 14,
  flareSpanDeg: 10,
  /** 2-link IK reach ceiling before subtle un-arching scale keeps feet locked. */
  maxReach: 0.998,
  /** Static ground-contact shadow: down-right offset (cells), opacity, ellipse (grid units). */
  shadowOffsetCells: 0.04,
  shadowOpacity: 0.25,
  shadowRx: 11.5,
  shadowRy: 25.5,
  shadowCy: 7,
} as const;

// ─── Test-only overrides (fixture; dead in production) ──────────────────────
const SPIDER_TEST = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';

export const SPIDER_SPAN_SCENARIOS = [1, 1.25, 1.5, 2] as const;

let testSpanOverride: number | null = null;
let testTiltDeg = 0;
let testSpiderHidden = false;

export function currentSpiderSpan(): number {
  return SPIDER_TEST ? (testSpanOverride ?? SPIDER_SPAN_CELLS) : SPIDER_SPAN_CELLS;
}

export function currentSpiderTilt(): number {
  return SPIDER_TEST ? testTiltDeg : 0;
}

export function currentSpiderHidden(): boolean {
  return SPIDER_TEST ? testSpiderHidden : false;
}

export function setTestSpiderSpan(value: number | null): void {
  if (SPIDER_TEST) testSpanOverride = value;
}

export function setTestSpiderTilt(value: number): void {
  if (SPIDER_TEST) testTiltDeg = Number.isFinite(value) ? value : 0;
}

export function setTestSpiderHidden(value: boolean): void {
  if (SPIDER_TEST) testSpiderHidden = value;
}

export function readTestSpanOverride(): number | null {
  if (!SPIDER_TEST || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('spiderSpan');
  const value = raw === null ? NaN : Number(raw);
  return (SPIDER_SPAN_SCENARIOS as readonly number[]).includes(value) ? value : null;
}

export function readTestTiltOverride(): number | null {
  if (!SPIDER_TEST || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('spiderTilt');
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? value : null;
}
