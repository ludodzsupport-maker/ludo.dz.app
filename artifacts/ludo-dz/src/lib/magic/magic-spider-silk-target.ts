// ─── Spider silk shot — deterministic target selection ───────────────────────
//
// Visual-only: picks which pawn the Spider throws at. No RNG, no rule, no
// engine write — the decision is a pure function of the committed board state,
// so the same state always produces the same target.
//
// Valid targets are pawns standing on the SHARED MAIN TRACK (relPos 0…50):
// home-base, home-column and finished pawns are not on the track the Spider
// watches. A pawn sitting on the Spider's own cell is skipped (it belongs to
// the pounce, not to the silk shot). Among the valid pawns the nearest one to
// the Spider's cell wins (squared grid distance), with a stable tie-break on
// (player, index) — never random.

import { TRACK_SIZE, getGridPos, type GameState } from '../ludo-engine';

export interface MagicSpiderSilkTarget {
  readonly player: number;
  readonly index: number;
  /** Cell ([row, col]) the chosen pawn stands on. */
  readonly cell: readonly [number, number];
}

/** Deterministic nearest-main-track-pawn selection; null when none is valid. */
export function chooseMagicSpiderSilkTarget(
  state: GameState,
  spiderCell: readonly [number, number],
): MagicSpiderSilkTarget | null {
  const [sr, sc] = spiderCell;
  let best: { player: number; index: number; cell: [number, number]; d: number } | null = null;
  for (const piece of state.pieces) {
    if (piece.relPos < 0 || piece.relPos >= TRACK_SIZE) continue;
    const cell = getGridPos(piece.player, piece.relPos);
    if (!cell) continue;
    const [r, c] = cell;
    if (r === sr && c === sc) continue;
    const d = (r - sr) * (r - sr) + (c - sc) * (c - sc);
    if (
      best === null
      || d < best.d
      || (d === best.d && (piece.player < best.player || (piece.player === best.player && piece.index < best.index)))
    ) {
      best = { player: piece.player, index: piece.index, cell: [r, c], d };
    }
  }
  return best ? { player: best.player, index: best.index, cell: best.cell } : null;
}

/**
 * Pawn head-top offset from the pawn's cell centre, in board cells (negative =
 * up-screen), at stack scale 1. Mirrors each theme's own pawn silhouette top:
 *   classic — the dome (`domeCY − domeR` = −0.06 − 0.275)
 *   dz      — the onion dome's top (`domeCY − 1.15·domeR`)
 *   normal / flag — the map-pin head (`−0.12 − 0.28`)
 *   neon (default) — the hex body's top (`−HR`)
 * Stacked pawns are drawn at `getStackScale(count)`, so callers multiply this
 * offset by that scale.
 */
export function magicSpiderPawnHeadTop(boardStyle?: string): number {
  switch (boardStyle) {
    case 'classic': return -0.335;
    case 'dz': return -0.376;
    case 'normal':
    case 'flag': return -0.4;
    default: return -0.325;
  }
}
