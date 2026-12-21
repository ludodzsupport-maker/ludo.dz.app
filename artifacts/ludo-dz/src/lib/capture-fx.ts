// ─── Capture Effects selection (pure, no React) ──────────────────────────────
// The Capture Effects picker in the setup sheet offers a single-select choice
// of what plays on an ordinary pawn capture: the Original defeat arc, or the
// Double-Barrel Shotgun ("Double canon" / "البارود"). The player picks the
// effect once in the setup sheet; it stays fixed for the whole match and is
// stored on GameConfig so the existing saved-game snapshot carries it
// automatically — exactly like the Magic Tools selection.
//
// Old saves have no `captureFx` field at all: they resolve to "original", so
// every legacy match keeps its capture visuals byte-for-byte untouched.

export type CaptureFxId = "original" | "shotgun";

/** Safe default for fresh matches and legacy saves: the Original visuals. */
export const DEFAULT_CAPTURE_FX: CaptureFxId = "original";

/**
 * Optional-field validator for the saved config (same shape/style as the
 * other saved-game validators): "original" | "shotgun" accepted when present.
 * Absence is validated upstream (accepted as "original" for old saves).
 */
export function isCaptureFxId(value: unknown): value is CaptureFxId {
  return value === "original" || value === "shotgun";
}
