/**
 * Spider geometry config (Step 1: look only).
 *
 * ── Artwork provenance ──────────────────────────────────────────────────────
 * The silhouette is a trace of the supplied reference sheet's TOP VIEW panel
 * (864x1152 source, panel crop x 30-425, y 110-570): thresholded at luminance
 * 128, morphologically closed (7x7 ellipse), reduced to its largest connected
 * component with holes filled, then contoured and simplified with
 * Douglas-Peucker at 1.5 px. Measured IoU against the cropped reference
 * silhouette: 0.950 (155 vertices, one closed subpath, implicit lineto).
 *
 * The trace is HEAD-UP as drawn — the reference panel is already a top view
 * with the head toward the top of the image — so the base rotation is 0 and
 * the pose is not rotated, mirrored or symmetrised anywhere.
 *
 * Coordinates are integers on a 96-unit grid (a 2-unit margin kept around the
 * shape), with the WAIST — the reference sheet's own registration cross, the
 * junction between abdomen and cephalothorax — at the origin (0, 0). The group
 * scales by `spanCells / SPIDER_PATH_SPAN`, so the whole animal measures
 * exactly `spanCells` cells across its longest dimension and rotation turns it
 * about its own body.
 *
 * ── The knobs the reference cannot answer ───────────────────────────────────
 * - `spanCells`  how large the animal is on the board, in cells. The reference
 *                is a single pose with no sense of scale, so the board decides
 *                it. 1.5 keeps the body readable while the legs still reach
 *                across a cell and a half.
 * - `legOffset`  optical thickening. The reference's needle legs are about
 *                0.5 CSS px wide at board size (cell 22-26 px, span 1.5 cells),
 *                which no phone can draw, so the silhouette was dilated by
 *                SPIDER_LEG_OFFSET native px (an ellipse of radius 3 on the
 *                447-px-tall trace) BEFORE simplification. That puts the legs
 *                at about 1.0 CSS px. The offset is baked into the path:
 *                applying it at runtime would need either a stroke (a halo,
 *                which is out) or a second path (over the node budget), so
 *                this constant records the value and the trace re-runs if it
 *                ever changes. Measured: pre-offset trace IoU 0.950, post-
 *                offset trace IoU against the dilated silhouette 0.958.
 * - `rotation`   the component's prop; the shipped base rotation is 0
 *                (head straight up) and later steps add travel direction on
 *                top.
 */

// ─── Artwork (module-level constants; never rebuilt at runtime) ─────────────

/** Raster grid the trace was quantised to; the shape keeps a 2-unit margin. */
export const SPIDER_GRID = 96;

/** Longest dimension of the traced shape in grid units (its bounding box). */
export const SPIDER_PATH_SPAN = 92;

/**
 * The traced outline: 155 vertices, one closed subpath, waist at (0, 0),
 * head up. 1034 characters.
 */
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

/**
 * Rest-pose rig extracted from SPIDER_ART_D. The eight contour intervals are
 * closed on their original root chords, then a tiny center-bound stub is added
 * under the body. The body is painted after all legs, so those overlaps never
 * show as seams. The nine visible paths total 195 vertices.
 */
export const SPIDER_BODY_D =
  'M-11 16 -10 24 -7 30 -2 33 2 33 8 30 11 24 11 16 9 5 9 0 9 -6 8 -14 8 -16 8 -20 7 -21 5 -20 5 -15 3 -17 0 -16 -2 -17 -4 -15 -5 -20 -7 -21 -8 -20 -7 -16 -8 -13 -8 -6 -8 -1 -8 4Z';

export const SPIDER_LEG_RIG = {
  L1: { pivot: [-4, -8] as const, origin: '100% 94.872%', d: 'M-4 -5 -5 -7 -5 -11 -5 -12 -6 -17 -6 -22 -7 -31 -6 -36 -7 -37 -8 -36 -9 -28 -9 -24 -10 -22 -9 -16 -9 -11 -9 -10 -8 -7 -8 -3 -4 2Z M-4 -5 -4 2 0 0Z' },
  L2: { pivot: [-4, -2] as const, origin: '100% 95.652%', d: 'M-4 -4 -6 -4 -14 -7 -16 -10 -18 -10 -23 -15 -25 -15 -33 -22 -35 -22 -36 -21 -28 -14 -26 -12 -21 -9 -19 -6 -16 -5 -15 -3 -10 -1 -4 1Z M-4 -4 -4 1 0 0Z' },
  L3: { pivot: [-5, 4] as const, origin: '100% 23.810%', d: 'M-3 -5 -8 -1 -12 3 -15 5 -17 6 -21 8 -23 10 -32 15 -31 16 -28 14 -27 14 -21 12 -20 12 -14 8 -12 8 -3 0Z M-3 -5 -3 0 0 0Z' },
  L4: { pivot: [-5, 11] as const, origin: '100% 16.279%', d: 'M-3 -7 -3 -6 -5 -3 -8 0 -12 10 -12 13 -14 19 -14 20 -16 29 -16 36 -15 36 -14 31 -11 21 -10 20 -10 17 -9 12 -7 11 -7 7 -6 5Z M-3 -7 -6 5 0 0Z' },
  R1: { pivot: [4, -8] as const, origin: '0% 94.872%', d: 'M5 2 8 -3 8 -7 10 -10 9 -16 10 -22 10 -24 9 -31 8 -36 8 -37 7 -36 7 -22 6 -22 6 -17 6 -13 5 -11 5 -7 4 -6Z M5 2 4 -6 0 0Z' },
  R2: { pivot: [4, -2] as const, origin: '0% 91.667%', d: 'M5 2 4 1 7 -1 10 -1 19 -6 20 -8 26 -12 27 -14 31 -17 36 -21 36 -22 34 -22 25 -15 24 -15 19 -11 16 -10 14 -7 5 -4Z M5 2 5 -4 0 0Z' },
  R3: { pivot: [5, 4] as const, origin: '0% 20%', d: 'M4 1 13 8 17 9 20 12 22 12 31 16 32 16 33 15 28 12 23 9 22 8 18 7 15 4 13 3 8 -1 4 -4Z M4 1 4 -4 0 0Z' },
  R4: { pivot: [5, 11] as const, origin: '0% 14.286%', d: 'M6 5 7 7 8 11 9 13 11 20 12 21 14 30 14 31 15 36 16 36 16 28 15 20 15 18 13 13 12 10 8 0 6 -3 4 -6Z M6 5 4 -6 0 0Z' },
} as const;

/** Ink for the four light board skins (Classic, DZ, Normal, Flag). */
export const SPIDER_INK = '#000000';
/** Light fill for the Neon board, where black would vanish into the path. */
export const SPIDER_SILVER = '#E9EEF7';

// ─── Shipped constants ──────────────────────────────────────────────────────

/** Overall span in cells. The only scale the production board ever draws. */
export const SPIDER_SPAN_CELLS = 1.5;

/** Native-pixel dilation radius baked into SPIDER_ART_D (see header). */
export const SPIDER_LEG_OFFSET = 3;

/** Head straight up is 0; the trace needs no corrective rotation. */
export const SPIDER_BASE_ROTATION_DEG = 0;

/**
 * One source of truth for every idle-rig constant. The body yaw is shared by
 * the body and legs; each leg then adds a 65% counter-yaw plus its own slow,
 * antiphased wobble. The 4 s breathing cycle is body-only.
 */
export const SPIDER_IDLE_MOTION = {
  name: 'magic-spider-idle',
  durationMs: 12_000,
  easing: 'cubic-bezier(.45,.05,.55,.95)',
  defaultSpeed: 1,
  defaultAmplitude: 1,
  counterRotation: 0.65,
  bodyYaw: [
    { at: 0, angleDeg: 0 },
    { at: 22, angleDeg: 14 },
    { at: 32, angleDeg: 14 },
    { at: 58, angleDeg: -10 },
    { at: 70, angleDeg: -10 },
    { at: 88, angleDeg: 4 },
    { at: 100, angleDeg: 0 },
  ],
  bodyScale: [
    { at: 0, scale: 1 },
    { at: 50, scale: 1.012 },
    { at: 100, scale: 1 },
  ],
  legs: {
    L1: { wobbleDeg: 7, periodMs: 3400, phaseMs: 0, group: 'A' },
    R1: { wobbleDeg: 7, periodMs: 3600, phaseMs: 1800, group: 'B' },
    L2: { wobbleDeg: 4, periodMs: 4100, phaseMs: 2050, group: 'B' },
    R2: { wobbleDeg: 4, periodMs: 4300, phaseMs: 700, group: 'A' },
    L3: { wobbleDeg: 4, periodMs: 3700, phaseMs: 300, group: 'A' },
    R3: { wobbleDeg: 4, periodMs: 3300, phaseMs: 1650, group: 'B' },
    L4: { wobbleDeg: 3, periodMs: 4500, phaseMs: 2250, group: 'B' },
    R4: { wobbleDeg: 3, periodMs: 4700, phaseMs: 900, group: 'A' },
  },
} as const;

// Test-only motion controls. They are module values, not React state: the
// panel writes the wrapper's CSS variables directly, and a later fixture
// remount simply reads the last selected values. Production always resolves
// to the shipped defaults and the setters are no-ops.
const SPIDER_TEST = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
let testSpiderMotionSpeed: number = SPIDER_IDLE_MOTION.defaultSpeed;
let testSpiderMotionAmplitude: number = SPIDER_IDLE_MOTION.defaultAmplitude;
let testSpiderMotionEnabled = true;
let testSpiderLegsEnabled = true;
let testSpiderHidden = false;

export function currentSpiderMotionSpeed(): number {
  return SPIDER_TEST ? testSpiderMotionSpeed : SPIDER_IDLE_MOTION.defaultSpeed;
}

export function currentSpiderMotionAmplitude(): number {
  return SPIDER_TEST ? testSpiderMotionAmplitude : SPIDER_IDLE_MOTION.defaultAmplitude;
}

export function currentSpiderMotionEnabled(): boolean {
  return SPIDER_TEST ? testSpiderMotionEnabled : true;
}

export function currentSpiderLegsEnabled(): boolean {
  return SPIDER_TEST ? testSpiderLegsEnabled : true;
}

export function currentSpiderHidden(): boolean {
  return SPIDER_TEST ? testSpiderHidden : false;
}

export function setTestSpiderLegsEnabled(value: boolean): void {
  if (!SPIDER_TEST) return;
  testSpiderLegsEnabled = value;
}

export function setTestSpiderHidden(value: boolean): void {
  if (!SPIDER_TEST) return;
  testSpiderHidden = value;
}

export function setTestSpiderMotionSpeed(value: number): void {
  if (!SPIDER_TEST || !Number.isFinite(value) || value <= 0) return;
  testSpiderMotionSpeed = value;
}

export function setTestSpiderMotionAmplitude(value: number): void {
  if (!SPIDER_TEST || !Number.isFinite(value) || value <= 0) return;
  testSpiderMotionAmplitude = value;
}

export function setTestSpiderMotionEnabled(value: boolean): void {
  if (!SPIDER_TEST) return;
  testSpiderMotionEnabled = value;
}

/** The sizes the test fixture offers, for comparing on a real phone. */
export const SPIDER_SPAN_SCENARIOS = [1, 1.25, 1.5, 2] as const;

// ─── Test-only overrides (fixture; dead in production) ──────────────────────
// The fixture applies a change by remounting the board (its reset counter),
// and BoardSVG samples these functions during render — so there is no
// subscription, no listener and no effect anywhere on this path. In a
// production build the flag folds to false and every setter is a no-op: the
// board always draws SPIDER_SPAN_CELLS with zero extra rotation.

let testSpanOverride: number | null = null;
let testTiltDeg = 0;

/** The span the board should draw right now. Always 1.5 in production. */
export function currentSpiderSpan(): number {
  return testSpanOverride ?? SPIDER_SPAN_CELLS;
}

/** Test-only: the extra tilt currently applied, in degrees. Always 0 in
 *  production. */
export function currentSpiderTilt(): number {
  return SPIDER_TEST ? testTiltDeg : 0;
}

/** Test-only: set the span the next board render reads. */
export function setTestSpiderSpan(value: number | null): void {
  if (!SPIDER_TEST) return;
  testSpanOverride = value;
}

/** Test-only: set the extra tilt the next board render reads. */
export function setTestSpiderTilt(value: number): void {
  if (!SPIDER_TEST) return;
  testTiltDeg = Number.isFinite(value) ? value : 0;
}

/** Test-only: parse `?spiderSpan=<cells>`; null when absent, not one of the
 *  scenarios, or when the test flag is off. */
export function readTestSpanOverride(): number | null {
  if (!SPIDER_TEST || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('spiderSpan');
  if (raw === null) return null;
  const value = Number(raw);
  return (SPIDER_SPAN_SCENARIOS as readonly number[]).includes(value) ? value : null;
}

/** Test-only: parse `?spiderTilt=<degrees>`; null when absent, not a number,
 *  or when the test flag is off. */
export function readTestTiltOverride(): number | null {
  if (!SPIDER_TEST || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('spiderTilt');
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
