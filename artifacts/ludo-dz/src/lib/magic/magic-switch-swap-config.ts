// ─── Magic Switch step 4 — swap choreography config ──────────────────────────
//
// EVERY timing, distance and easing of the swap lives here. Nothing else in the
// feature hard-codes a number, so the whole exchange can be retuned in one
// place, and the test fixture's `timeScale` divides every duration uniformly
// (production runs at timeScale 1 through the identical code path).

/** Motion profile for one swap run, in production (timeScale 1) units. */
export interface MagicSwitchSwapProfile {
  /** Rise: the chosen pawn lifts into the air on the mover's own hover
   *  language, just slower and softer. */
  riseMs: number;
  /** How far the chosen pawn lifts, in board cells. */
  riseCells: number;
  /** A gentle outward drift so the two lifted pawns read as a pair. */
  riseDriftCells: number;
  riseRotateDeg: number;
  riseEase: readonly [number, number, number, number];
  /** How much the lifted pawn grows while airborne. */
  riseScale: number;

  /** The teleport flash at the exchange instant. */
  flashMs: number;
  /** Peak opacity of the flash core. */
  flashOpacity: number;
  /** Final radius of the expanding flash ring, in board cells. */
  flashRadiusCells: number;
  flashEase: readonly [number, number, number, number];
  /** A second, wider shockwave ring that lingers slightly longer. */
  shockMs: number;
  shockRadiusCells: number;
  shockOpacity: number;

  /** Lower: both pawns descend into their new cells, softly. */
  lowerMs: number;
  lowerEase: readonly [number, number, number, number];

  /** How long the rings/field take to fade away with the swap. */
  ringFadeMs: number;

  /** Reduced motion: a short cross-fade with no lift and no flash burst. */
  reducedMs: number;
  reducedFadeMs: number;

  /**
   * The lift is applied to the pawn's own switch-lift control, which is the
   * same channel Step 2/3 uses, so the pawn never fights its hover, its stack
   * scale or the hop arc.
   */
  liftChannel: 'switch-lift';
}

export const MAGIC_SWITCH_SWAP_CONFIG: MagicSwitchSwapProfile = {
  riseMs: 660,
  riseCells: 0.55,
  riseDriftCells: 0.10,
  riseRotateDeg: 5,
  riseEase: [0.22, 0.61, 0.24, 1],
  riseScale: 1.06,

  flashMs: 230,
  flashOpacity: 1,
  flashRadiusCells: 1.15,
  flashEase: [0.15, 0.7, 0.3, 1],
  shockMs: 320,
  shockRadiusCells: 1.85,
  shockOpacity: 0.5,

  lowerMs: 620,
  lowerEase: [0.33, 0, 0.16, 1],

  ringFadeMs: 420,

  reducedMs: 220,
  reducedFadeMs: 180,

  liftChannel: 'switch-lift',
};

/** Scale a production duration by the fixture's timeScale (1 in production). */
export function scaleSwapMs(ms: number, timeScale: number): number {
  const safe = Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1;
  return Math.max(1, Math.round(ms / safe));
}

/** Total wall-clock length of one swap at a given timeScale. */
export function magicSwitchSwapDurationMs(timeScale = 1): number {
  const p = MAGIC_SWITCH_SWAP_CONFIG;
  return (
    scaleSwapMs(p.riseMs, timeScale) +
    scaleSwapMs(p.flashMs, timeScale) +
    scaleSwapMs(p.lowerMs, timeScale)
  );
}
