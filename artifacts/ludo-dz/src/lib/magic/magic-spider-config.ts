/**
 * Spider geometry config and test-only board placement controls.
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
 * Coordinates retain the source sheet's 96-unit grid and waist origin (0, 0).
 * The group scales by `spanCells / SPIDER_PATH_SPAN`; the articulated feet
 * define the new stance span and the spider rotates around its planted centre.
 *
 * The source trace supplies the compact body outline. Eight articulated limbs
 * are rendered from explicit hip/knee/foot coordinates in
 * magic-spider-motion.ts; stride reach is reserved in that analytic rig, not
 * baked into a constantly animated silhouette.
 *
 * ── The knobs the reference cannot answer ───────────────────────────────────
 * - `spanCells` is the on-board scale; 1.5 cells keeps the body readable while
 *   the feet maintain a broad, grounded stance.
 * - `rotation` is the component's placement orientation. Inspection turns are
 *   animated relative to this stationary board-space placement.
 */

// ─── Artwork constants; never rebuilt at runtime ───────────────────────────

/** Longest dimension of the articulated foot-contact envelope in grid units. */
export const SPIDER_PATH_SPAN = 74;

/** Body outline isolated from the source trace; leg contours are articulated separately. */
/** Compact trunk silhouette, painted above the eight independent leg rigs. */
export const SPIDER_BODY_D =
  'M-11 16 -10 24 -7 30 -2 33 2 33 8 30 11 24 11 16 9 5 9 0 9 -6 8 -14 8 -16 8 -20 7 -21 5 -20 5 -15 3 -17 0 -16 -2 -17 -4 -15 -5 -20 -7 -21 -8 -20 -7 -16 -8 -13 -8 -6 -8 -1 -8 4Z';

/** Ink for the four light board skins (Classic, DZ, Normal, Flag). */
export const SPIDER_INK = '#000000';
/** Light fill for the Neon board, where black would vanish into the path. */
export const SPIDER_SILVER = '#E9EEF7';

// ─── Shipped constants ──────────────────────────────────────────────────────

/** Overall span in cells. The only scale the production board ever draws. */
export const SPIDER_SPAN_CELLS = 1.5;

/** Head straight up is 0; the trace needs no corrective rotation. */
export const SPIDER_BASE_ROTATION_DEG = 0;

// The fixture alone can suppress the static specimen.
const SPIDER_TEST = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
let testSpiderHidden = false;

export function currentSpiderHidden(): boolean {
  return SPIDER_TEST ? testSpiderHidden : false;
}

export function setTestSpiderHidden(value: boolean): void {
  if (!SPIDER_TEST) return;
  testSpiderHidden = value;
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
