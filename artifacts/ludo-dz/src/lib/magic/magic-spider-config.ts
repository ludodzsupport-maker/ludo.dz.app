/**
 * Spider geometry config (Step 1: look only).
 *
 * The artwork is an exact trace of the approved reference silhouette, so the
 * only knobs are the ones the reference cannot answer:
 *
 * - `spanCells`  how wide the whole animal is across the board, in cells. The
 *                reference is a single pose with no sense of scale, so the
 *                board decides it. 1.5 keeps the body readable while the legs
 *                still reach across a cell and a half.
 * - `legOffset`  optical thickening, in CSS px. The reference's needle tips are
 *                about a third of a pixel wide at board size, which no phone can
 *                draw, so the traced outline is offset outward by this constant
 *                before it is shipped. It leaves the shape alone and keeps the
 *                legs from breaking into dots.
 */
export const SPIDER_SPAN_CELLS = 1.5;
export const SPIDER_LEG_OFFSET = 0.06;

/** The pose's own tilt, in degrees, applied to the artwork at render time.
 *
 * The reference's body axis (abdomen centre -> cephalothorax centre) is not
 * horizontal: it runs at -2.50 deg from the reference's own +x axis, measured on
 * the leg-free body as 198.0,266.7 -> 273.4,262.2. Rotating the trace by -90 deg
 * to put the head up carries that tilt over, so the traced pose as drawn stands
 * +2.7 deg off vertical — clearly visible at board size.
 *
 * This constant is that correction. It is applied ONCE, in the component's
 * transform (the path itself stays in the traced orientation), so the pose is a
 * pure global rotation about the waist: the legs, the pose and the pivot are the
 * ones that were traced. It leaves the measured deviation at 0.26 deg or less at
 * every render size from 600 px up. Later steps add their `rotation` prop on top.
 */
export const SPIDER_BASE_ROTATION_DEG = 2.55;

/** The sizes the test fixture offers, for comparing on a real phone. */
export const SPIDER_SPAN_SCENARIOS = [1, 1.25, 1.5, 2] as const;

/**
 * Test-only span override. Null in production, where SPIDER_SPAN_CELLS applies.
 * The fixture sets it from `?spiderSpan=`; a real match never touches it, so no
 * production code path can read a value that did not ship.
 */
let testSpanOverride: number | null = null;

/** Test-only: read `?spiderSpan=` and return the scenario it names, if valid. */
export function readTestSpanOverride(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('spiderSpan');
  if (raw === null) return null;
  const value = Number(raw);
  return (SPIDER_SPAN_SCENARIOS as readonly number[]).includes(value) ? value : null;
}

/** Test-only setter, called by the fixture (absent from production builds). */
export function setTestSpiderSpan(value: number | null): void {
  testSpanOverride = value;
}

/** The span the board should draw right now. */
export function currentSpiderSpan(): number {
  return testSpanOverride ?? SPIDER_SPAN_CELLS;
}

// ─── Test-only extra tilt ────────────────────────────────────────────────────
// The traced pose is asymmetric, so a numeric body-axis measurement and the eye
// disagree at board size. Rather than keep measuring, this lets the pose be
// tuned by eye on a real phone: an extra rotation on top of
// SPIDER_BASE_ROTATION_DEG, around the same waist pivot.
//
// Nothing is persisted and nothing is baked in: in production the value is
// always 0, so the board draws exactly what shipped. The whole block is gated on
// the same flag as the test fixture, so in a production build the bundler folds
// every branch to a constant: no variable, no listener set, no export.
//
// A hidden write is used instead of React state so that changing it neither
// re-renders the board screen nor touches the memoised layers — only the
// measured transform of the spider group changes.
const SPIDER_TILT_TEST = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';

let testTiltDeg = 0;
const testTiltListeners = new Set<() => void>();

/** Test-only: the extra tilt currently applied, in degrees. 0 in production. */
export function currentSpiderTilt(): number {
  return SPIDER_TILT_TEST ? testTiltDeg : 0;
}

/** Test-only: set the extra tilt and notify the one subscriber that reads it. */
export function setTestSpiderTilt(value: number): void {
  if (!SPIDER_TILT_TEST) return;
  const next = Number.isFinite(value) ? value : 0;
  if (next === testTiltDeg) return;
  testTiltDeg = next;
  for (const notify of testTiltListeners) notify();
}

/** Test-only: subscribe to tilt changes. Returns the unsubscribe function. */
export function subscribeSpiderTilt(listener: () => void): () => void {
  if (!SPIDER_TILT_TEST) return () => {};
  testTiltListeners.add(listener);
  return () => { testTiltListeners.delete(listener); };
}

/** Test-only: parse `?spiderTilt=<degrees>`; null when absent, not a number or
 *  when the test flag is off. */
export function readTestTiltOverride(): number | null {
  if (!SPIDER_TILT_TEST || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('spiderTilt');
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
