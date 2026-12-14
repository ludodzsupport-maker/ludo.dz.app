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
 * The single source of truth for the idle look-around loop. The board keeps
 * the shipped span, placement and outer travel rotation exactly as before;
 * this config only describes the new inner, rigid-spider motion. Keeping the
 * percentages, angles and easing together prevents the CSS and the fixture
 * controls from drifting apart.
 */
export const SPIDER_IDLE_MOTION = {
  name: 'magic-spider-idle',
  durationMs: 12_000,
  easing: 'cubic-bezier(.45,.05,.55,.95)',
  defaultSpeed: 1,
  defaultAmplitude: 1,
  keyframes: [
    { at: 0, angleDeg: 0 },
    { at: 22, angleDeg: 16 },
    { at: 32, angleDeg: 16 },
    { at: 58, angleDeg: -12 },
    { at: 70, angleDeg: -12 },
    { at: 88, angleDeg: 5 },
    { at: 100, angleDeg: 0 },
  ],
} as const;

/**
 * Build the keyframes from SPIDER_IDLE_MOTION rather than repeating the
 * angles, percentages or easing in a second source. This is inserted once as
 * a document stylesheet when the enabled spider first mounts, before paint.
 */
export const SPIDER_IDLE_MOTION_CSS = [
  `@keyframes ${SPIDER_IDLE_MOTION.name}{`,
  ...SPIDER_IDLE_MOTION.keyframes.map(({ at }) => (
    `${at}%{transform:rotate(var(--spider-motion-angle-${at}));}`
  )),
  '}',
  `.magic-spider-idle-motion{` +
    `animation-name:var(--spider-motion-animation,${SPIDER_IDLE_MOTION.name});` +
    `animation-duration:calc(var(--spider-motion-duration,${SPIDER_IDLE_MOTION.durationMs}ms)/var(--spider-motion-speed,${SPIDER_IDLE_MOTION.defaultSpeed}));` +
    `animation-timing-function:var(--spider-motion-easing,${SPIDER_IDLE_MOTION.easing});` +
    'animation-iteration-count:infinite;' +
    'animation-fill-mode:both;' +
    'transform:rotate(0deg);' +
    'transform-box:fill-box;' +
    'transform-origin:0 0;' +
    'will-change:var(--spider-motion-will-change,transform);' +
  '}',
  '@media (prefers-reduced-motion:reduce){' +
    `.magic-spider-idle-motion{animation-name:none!important;transform:rotate(0deg);will-change:auto!important;}` +
  '}',
].join('');

// Test-only motion controls. They are module values, not React state: the
// panel writes the wrapper's CSS variables directly, and a later fixture
// remount simply reads the last selected values. Production always resolves
// to the shipped defaults and the setters are no-ops.
const SPIDER_TEST = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
let testSpiderMotionSpeed: number = SPIDER_IDLE_MOTION.defaultSpeed;
let testSpiderMotionAmplitude: number = SPIDER_IDLE_MOTION.defaultAmplitude;
let testSpiderMotionEnabled = true;

export function currentSpiderMotionSpeed(): number {
  return SPIDER_TEST ? testSpiderMotionSpeed : SPIDER_IDLE_MOTION.defaultSpeed;
}

export function currentSpiderMotionAmplitude(): number {
  return SPIDER_TEST ? testSpiderMotionAmplitude : SPIDER_IDLE_MOTION.defaultAmplitude;
}

export function currentSpiderMotionEnabled(): boolean {
  return SPIDER_TEST ? testSpiderMotionEnabled : true;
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
