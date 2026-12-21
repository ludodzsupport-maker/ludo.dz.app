// ─── Spider silk shot — random target selection ──────────────────────────────
//
// Visual-only: picks which pawn the Spider throws at. No rule, no engine write.
//
// Selection is genuinely uniform random over the eligible INDIVIDUAL pawns:
// every eligible pawn has exactly the same probability of being chosen, no
// matter its distance from the Spider, its owner or its colour; distant pawns
// are never excluded and the same pawn may be chosen on consecutive shots.
// The draw happens ONCE per genuine activation (the caller builds one run per
// shot), never per render.
//
// Randomness comes from an isolated lightweight PRNG (mulberry32) seeded once
// at module load from the wall clock. It is a private stream: it never touches
// the gameplay dice RNG, the AI RNG or Math.random(), so a silk shot can never
// disturb any gameplay sequence.
//
// Valid targets are all unfinished pawns owned by active participants, including
// yard and home-lane pawns.

import { FINISHED_POS, HOME_BASES, getGridPos, type GameState } from '../ludo-engine';

export interface MagicSpiderSilkTarget {
  readonly player: number;
  readonly index: number;
  /** Cell ([row, col]) the chosen pawn stands on. */
  readonly cell: readonly [number, number];
}

// ── Isolated randomness source (mulberry32) ──────────────────────────────────
// Seeded once per session from the wall clock only — no external RNG is
// consumed, so gameplay streams are untouched. Visual-only decisions.
let silkRngState = (Date.now() ^ 0x9e3779b9) >>> 0;

/** Next float of the silk-only PRNG stream, uniform in [0, 1). */
export function silkRandom(): number {
  silkRngState = (silkRngState + 0x6d2b79f5) >>> 0;
  let t = silkRngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Uniform random selection among individual eligible main-track pawns; null
 * when none is valid. Called exactly once per genuine silk activation.
 */
export function chooseMagicSpiderSilkTarget(
  state: GameState,
  spiderCell: readonly [number, number],
): MagicSpiderSilkTarget | null {
  void spiderCell; // retained in the API; endpoint geometry comes from the chosen pawn.
  const eligible: MagicSpiderSilkTarget[] = [];
  const activePlayers = new Set(state.playerSlots);
  for (const piece of state.pieces) {
    if (!activePlayers.has(piece.player) || piece.relPos === FINISHED_POS) continue;
    const cell = getGridPos(piece.player, piece.relPos);
    // Yard pawns have no path cell; use their real starting-yard position.
    // Projectile endpoint construction then applies the live pawn stack offset.
    const [r, c] = cell ?? HOME_BASES[piece.player][piece.index];
    eligible.push({ player: piece.player, index: piece.index, cell: [r, c] });
  }
  if (eligible.length === 0) return null;
  const k = Math.min(eligible.length - 1, Math.floor(silkRandom() * eligible.length));
  return eligible[k];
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
