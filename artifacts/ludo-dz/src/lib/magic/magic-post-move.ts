// ─── Magic Mode step 4A — post-move resolution (pure) ─────────────────────────
//
// One seam, one mint, one final state. `applyMagicPostMove` runs exactly once
// per move, at the single place where the landing outcome is computed
// (`E.doMove`), so every downstream consumer — capture diff, voice lines, hop
// animation, commit closures, moveCommitRef, the move-recovery timer and the
// Neon exit-modal re-commit — sees the SAME final state.
//
// NORMAL (ivory) die only: a move that ENDS on the normal marker mints a value
// N once (the very N the reveal shows), records a pending forced move of
// exactly N steps for the same pawn, and relocates the marker to a new random
// eligible cell with a new random face. The RED die keeps today's reveal-only
// behaviour and never enters this module.
import {
  FINISHED_POS,
  TRACK_SIZE,
  autoPassTurn,
  getGridPos,
  type GameState,
  type Piece,
} from '../ludo-engine';
import {
  magicDieEligibleCells,
  magicKindAtRelPos,
  rollMagicDieValue,
  type MagicDiePlacement,
  type MagicForcedMove,
} from './magic-dice';

export interface MagicPostMoveContext {
  /** The moved pawn, as "player:index". */
  pid: string;
  /** The pawn's relPos before the move (-1 = home base). */
  pFrom: number;
  /** The pawn's relPos after the move (as returned by E.doMove). */
  pTo: number;
  /** The game config's Magic Mode flag. False → byte-for-byte inert. */
  magicMode: boolean;
}

export interface MagicPostMoveResult {
  /** The state every downstream consumer must use. No-op paths return the
   *  `nextState` they were given — the SAME object reference. */
  state: GameState;
  /** The minted magic value N, or null when no magic applies to this move. */
  magicValue: number | null;
}

function cellKey(cell: readonly [number, number]): string {
  return `${cell[0]},${cell[1]}`;
}

/**
 * Relocate the NORMAL marker after it was used: a NEW random eligible cell
 * (the initial-placement rule minus the vacated cell, the other marker's cell,
 * every cell a pawn currently occupies, and the forced move's destination) and
 * a NEW random face. When no eligible cell exists the marker stays where it is
 * (still refreshed to a new face).
 */
function relocateNormalDie(
  placements: readonly MagicDiePlacement[],
  pieces: readonly Piece[],
  mover: number,
  vacatedRel: number,
  destRel: number | null,
): readonly MagicDiePlacement[] {
  const normal = placements.find(d => d.kind === 'normal');
  if (!normal) return placements;

  const blocked = new Set<string>();
  // The vacated cell — the one the mover's landing move just left.
  if (vacatedRel >= 0 && vacatedRel < TRACK_SIZE) {
    const vacated = getGridPos(mover, vacatedRel);
    if (vacated) blocked.add(cellKey(vacated));
  }
  // The other marker's cell.
  for (const d of placements) {
    if (d.kind !== 'normal') blocked.add(cellKey(d.cell));
  }
  // Every cell currently occupied by a pawn (the mover sits on the marker's
  // own cell right now, which is what forces the marker to a NEW cell).
  for (const p of pieces) {
    if (p.relPos < 0 || p.relPos >= TRACK_SIZE) continue;
    const cell = getGridPos(p.player, p.relPos);
    if (cell) blocked.add(cellKey(cell));
  }
  // The destination cell of the forced move (null when it leaves the track).
  if (destRel !== null && destRel >= 0 && destRel < TRACK_SIZE) {
    const dest = getGridPos(mover, destRel);
    if (dest) blocked.add(cellKey(dest));
  }

  const candidates = magicDieEligibleCells().filter(c => !blocked.has(cellKey(c)));
  const face = rollMagicDieValue();
  if (candidates.length === 0) {
    return placements.map(d => (d.kind === 'normal' ? { ...d, face } : d));
  }
  const cell = candidates[Math.floor(Math.random() * candidates.length)];
  return placements.map(d =>
    d.kind === 'normal'
      ? { ...d, cell: [cell[0], cell[1]] as [number, number], face }
      : d,
  );
}

/**
 * Resolve the magic-forced move itself (step 4A, rule 3): the engine moved the
 * pawn N steps already — this only decides the turn. The mover keeps the roll
 * ONLY when (a) the landing move had already earned one, or (b) the forced
 * move captured. A magic value of 6 never earns one, never grows the six
 * streak and never trips the three-sixes forfeit. The pending effect is
 * cleared here, inside the move's single commit — which is what guarantees the
 * forced move executes exactly once per landing.
 */
export function resolveMagicForcedMove(
  prevState: GameState,
  nextState: GameState,
  earnedExtra?: boolean,
): GameState {
  const pending = prevState.magicForced;
  if (!pending) return nextState;

  // The engine's normal win flow always wins (rule 3, last clause).
  if (nextState.winner !== null) return withoutMagicForced(nextState);

  // (b) — did the forced move capture at least one opponent?
  const before = new Map(prevState.pieces.map(p => [`${p.player}:${p.index}`, p.relPos]));
  let captured = false;
  for (const p of nextState.pieces) {
    if (p.player === pending.mover) continue;
    const rel = before.get(`${p.player}:${p.index}`);
    if (rel !== undefined && rel >= 1 && rel < TRACK_SIZE && p.relPos === -1) {
      captured = true;
      break;
    }
  }

  // (a) — the landing move had kept the turn for the mover.
  const earned = (earnedExtra ?? prevState.activePlayer === pending.mover) || captured;

  if (earned) {
    // Restore the extra roll (doMove may have passed the turn because N is not
    // 6); the streak is carried, never incremented.
    return {
      ...withoutMagicForced(nextState),
      activePlayer: pending.mover,
      consecutiveSixes: prevState.consecutiveSixes,
    };
  }
  // The engine granted an extra turn only because N was 6 — rule 3 voids it.
  // Pass the turn exactly as the engine would pass it.
  if (nextState.activePlayer === pending.mover) {
    return withoutMagicForced(autoPassTurn(nextState));
  }
  return withoutMagicForced(nextState);
}

function withoutMagicForced(state: GameState): GameState {
  if (state.magicForced === undefined) return state;
  const { magicForced: _pending, ...rest } = state;
  return rest;
}

/**
 * The single landing-outcome seam. See MagicPostMoveResult.state for the
 * contract every consumer relies on. No-op conditions (same object reference
 * out, magicValue null): Magic Mode off, the move did not END on the NORMAL
 * marker (main track only, real movement), the move won the match, or the move
 * was a forfeited third six.
 */
export function applyMagicPostMove(
  prevState: GameState,
  nextState: GameState,
  ctx: MagicPostMoveContext,
): MagicPostMoveResult {
  if (!ctx.magicMode) return { state: nextState, magicValue: null };
  if (nextState.winner !== null) return { state: nextState, magicValue: null };
  if (ctx.pFrom === ctx.pTo) return { state: nextState, magicValue: null };
  if (prevState.dice === 6 && prevState.consecutiveSixes >= 3) {
    return { state: nextState, magicValue: null };
  }
  const [mover] = ctx.pid.split(':').map(Number);
  if (magicKindAtRelPos(nextState.magicDice, mover, ctx.pTo) !== 'normal') {
    return { state: nextState, magicValue: null };
  }

  // Mint N exactly once — the SAME value drives the reveal face and the
  // forced move below, so the number shown always equals the number applied.
  const value = rollMagicDieValue();
  const destRel = ctx.pTo + value;
  const placements = nextState.magicDice ?? prevState.magicDice;
  const magicDice = relocateNormalDie(
    placements ?? [],
    nextState.pieces,
    mover,
    ctx.pFrom,
    destRel <= FINISHED_POS && destRel < TRACK_SIZE ? destRel : null,
  );
  const magicForced: MagicForcedMove = {
    pawnId: ctx.pid,
    kind: 'normal',
    value,
    mover,
  };
  return {
    // The landing state is exactly what E.doMove returned — turn decisions
    // untouched (voice lines like extra_turn stay correct) — plus the pending
    // forced move and the relocated markers.
    state: { ...nextState, magicDice, magicForced },
    magicValue: value,
  };
}
