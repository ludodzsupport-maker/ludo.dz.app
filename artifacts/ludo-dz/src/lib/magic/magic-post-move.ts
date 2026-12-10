// ─── Magic Mode step 4A/4B — post-move resolution (pure) ──────────────────────
//
// One seam, one mint, one final state. `applyMagicPostMove` runs exactly once
// per move, at the single place where the landing outcome is computed
// (`E.doMove`), so every downstream consumer — capture diff, voice lines, hop
// animation, commit closures, moveCommitRef, the move-recovery timer and the
// Neon exit-modal re-commit — sees the SAME final state.
//
// NORMAL (ivory, 4A): a move that ENDS on the normal marker mints a value N
// once (the very N the reveal shows), records a pending forced move of exactly
// N forward steps for the same pawn, and relocates the marker to a new random
// eligible cell with a new random face.
//
// RED (4B): a move that ENDS on the red marker mints a value N once, records a
// pending forced BACKWARD move of exactly N steps for the same pawn, and
// relocates the red marker. The backward move itself is applied by
// `applyRedBackwardMove` (pure) at the forced-execution trigger; it never
// chains another magic effect.
import {
  FINISHED_POS,
  MAIN_PATH,
  MAIN_PATH_SIZE,
  PLAYER_STARTS,
  SAFE_SET,
  TRACK_SIZE,
  autoPassTurn,
  getGridPos,
  type GameState,
  type Piece,
} from '../ludo-engine';
import {
  magicGateRelPos,
  pickMagicGateTeleportTarget,
  relocateMagicGate,
} from './magic-gate';
import {
  magicDieEligibleCells,
  magicKindAtRelPos,
  rollMagicDieValue,
  type MagicDieKind,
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
 * Relocate a magic marker after it was used: a NEW random eligible cell (the
 * initial-placement rule minus the vacated cell, the other marker's cell, every
 * cell a pawn currently occupies, and the forced move's destination) and a NEW
 * random face. When no eligible cell exists the marker stays where it is
 * (still refreshed to a new face). Shared by NORMAL (4A) and RED (4B).
 */
function relocateMagicDie(
  placements: readonly MagicDiePlacement[],
  kind: MagicDieKind,
  pieces: readonly Piece[],
  mover: number,
  vacatedRel: number,
  destRel: number | null,
  gateCell?: readonly [number, number],
): readonly MagicDiePlacement[] {
  const target = placements.find(d => d.kind === kind);
  if (!target) return placements;

  const blocked = new Set<string>();
  // The vacated cell — the one the mover's landing move just left.
  if (vacatedRel >= 0 && vacatedRel < TRACK_SIZE) {
    const vacated = getGridPos(mover, vacatedRel);
    if (vacated) blocked.add(cellKey(vacated));
  }
  // The other marker's cell.
  for (const d of placements) {
    if (d.kind !== kind) blocked.add(cellKey(d.cell));
  }
  // The gate is another magic board item. Keeping markers apart makes every
  // item readable and leaves the gate destination unambiguous.
  if (gateCell) blocked.add(cellKey(gateCell));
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
    return placements.map(d => (d.kind === kind ? { ...d, face } : d));
  }
  const cell = candidates[Math.floor(Math.random() * candidates.length)];
  return placements.map(d =>
    d.kind === kind
      ? { ...d, cell: [cell[0], cell[1]] as [number, number], face }
      : d,
  );
}

/**
 * A pending teleport resolution. It is returned synchronously with the final
 * pawn and gate locations so the animation layer can commit one deterministic
 * state and saved games never have to roll either location again.
 */
export interface MagicGatePostMoveResult {
  state: GameState;
  teleported: boolean;
  /** The gate cell in the mover's relative path, for the visual hop endpoint. */
  fromRel: number | null;
  /** The pawn's final relative destination after teleport. */
  toRel: number | null;
}

/**
 * Resolve a pawn landing on the teleport gate. The ordinary move to the gate
 * is still animated by the caller, but its capture/turn result is rebuilt here
 * so the gate itself never grants a turn and an opponent on the gate is not
 * captured before the pawn is swallowed. The final destination then receives
 * the ordinary capture/turn rules exactly once.
 */
export function applyMagicGatePostMove(
  prevState: GameState,
  nextState: GameState,
  ctx: MagicPostMoveContext,
): MagicGatePostMoveResult {
  const noTeleport = (): MagicGatePostMoveResult => ({
    state: nextState,
    teleported: false,
    fromRel: null,
    toRel: null,
  });

  if (!ctx.magicMode || !prevState.magicGate) return noTeleport();
  // Forced effects resolve after arrival but are not a new ordinary move. This
  // guard makes the one-trigger-per-move rule hold even if another caller later
  // routes a forced effect through this seam.
  if (prevState.magicForced) return noTeleport();
  if (nextState.winner !== null || ctx.pFrom === ctx.pTo) return noTeleport();

  const [mover, index] = ctx.pid.split(':').map(Number);
  const gateRel = magicGateRelPos(mover, prevState.magicGate.cell);
  if (gateRel === null || ctx.pTo !== gateRel) return noTeleport();

  const destinationRel = pickMagicGateTeleportTarget(mover, prevState.magicGate.cell);
  if (destinationRel === null) return noTeleport();
  const destinationCell = getGridPos(mover, destinationRel);
  if (!destinationCell) return noTeleport();

  // Rebuild the landing from the pre-move pieces. This deliberately discards
  // E.doMove's temporary capture at the gate: only the teleport destination is
  // a normal landing cell for capture purposes.
  let pieces = prevState.pieces.map(piece =>
    piece.player === mover && piece.index === index
      ? { ...piece, relPos: destinationRel }
      : { ...piece },
  );

  let captured = false;
  if (destinationRel >= 1 && destinationRel < TRACK_SIZE) {
    const abs = (PLAYER_STARTS[mover] + destinationRel) % MAIN_PATH_SIZE;
    if (!SAFE_SET.has(abs)) {
      const [row, column] = MAIN_PATH[abs];
      pieces = pieces.map(opponent => {
        if (opponent.player === mover || opponent.relPos < 0 || opponent.relPos >= TRACK_SIZE) return opponent;
        const opponentAbs = (PLAYER_STARTS[opponent.player] + opponent.relPos) % MAIN_PATH_SIZE;
        const [opponentRow, opponentColumn] = MAIN_PATH[opponentAbs];
        if (opponentRow === row && opponentColumn === column) {
          captured = true;
          return { ...opponent, relPos: -1 };
        }
        return opponent;
      });
    }
  }

  // Gate relocation is a second one-time random decision. It is chosen from
  // the post-teleport board and cannot reuse the old gate cell or the pawn's
  // new cell. Existing magic items are passed as soft exclusions as well.
  const magicGate = relocateMagicGate(
    prevState.magicGate,
    pieces,
    destinationCell,
    nextState.magicDice ?? [],
  );

  // Reapply the ordinary move turn rules to the actual landing cell. The gate
  // has no independent bonus; only a six or a capture can keep the turn, and a
  // third consecutive six still forfeits it exactly as E.doMove does.
  const forfeit = prevState.dice === 6 && prevState.consecutiveSixes >= 3;
  const extraTurn = (prevState.dice === 6 || captured) && !forfeit;
  const nextActivePlayer = extraTurn
    ? prevState.activePlayer
    : autoPassTurn({
        ...nextState,
        pieces,
        activePlayer: prevState.activePlayer,
        magicGate,
      }).activePlayer;

  return {
    state: {
      ...nextState,
      pieces,
      magicGate,
      activePlayer: nextActivePlayer,
      dice: 0,
      diceRolled: false,
      movable: [],
      phase: 'rolling',
      consecutiveSixes: extraTurn ? prevState.consecutiveSixes : 0,
      lastCapture: captured,
      message: captured ? '🎯 Capturé !' : forfeit ? '3 fois 6 — tour forfait' : '',
    },
    teleported: true,
    fromRel: gateRel,
    toRel: destinationRel,
  };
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
 * Compute the RED backward-move landing relPos (step 4B, rule 2).
 *   t = relPos - N.
 *   t > 0  -> land on t.
 *   t == 0 -> land exactly on the start cell (no lap, no capture).
 *   t < 0  -> "completed a full lap" backward: land on t + TRACK_SIZE
 *             (always 46..50, the last track cells before the home column).
 * The result is defensively clamped to [0, TRACK_SIZE-1] so malformed input can
 * never produce a negative relPos or a home-column/finished relPos (either of
 * which breaks getGridPos/calcMovable and the save validator). No console.warn.
 */
export function computeRedBackwardTarget(relPos: number, value: number): number {
  const t = relPos - value;
  let dest: number;
  if (t > 0) dest = t;
  else if (t === 0) dest = 0;
  else dest = t + TRACK_SIZE; // t < 0: backward lap wrap -> 46..50 for N in 1..6
  // Defensive clamp (console.warn-free assertion path): keep on main track.
  if (!Number.isFinite(dest) || dest < 0) dest = 0;
  if (dest >= TRACK_SIZE) dest = TRACK_SIZE - 1;
  return dest;
}

export interface RedBackwardMoveResult {
  /** Final state (magicForced cleared, piece moved, capture/turn rule 4 applied). */
  state: GameState;
  /** True if at least one opponent was captured by the backward move. */
  captured: boolean;
  /** Mover's relPos before the backward move (the landing cell). */
  fromRel: number;
  /** Mover's relPos after the backward move (0..TRACK_SIZE-1, never home column). */
  toRel: number;
}

/**
 * Apply a RED magic backward forced move (step 4B). Pure, never mutates input.
 *
 * - Computes the target (rule 2) and moves the pawn backward.
 * - Capture sweep (rule 3): main-track only, non-safe squares; ALL opponent
 *   pawns on the landing cell go back to base. Own pawns never affected.
 *   Mirrors E.doMove's capture block (do not refactor doMove); uses the real
 *   SAFE_SET constant (its comment in ludo-engine.ts is misleading).
 * - Turn rule 4: extra roll ONLY if (a) the landing move already earned one
 *   (the landing state's activePlayer was already the mover) OR (b) this
 *   backward move captured. A magic value of 6 NEVER grants an extra turn and
 *   never touches consecutiveSixes. On (b) grant the same extra-turn shape as
 *   doMove. Else the turn stays exactly as the landing move decided. magicForced
 *   is cleared in the returned state (the same commit that resolves the move).
 * - A backward move cannot win the game and cannot end in the home column.
 *
 * `earnedByLanding` is rule-4 (a) as observed on the real landing-committed
 * state (before the forced-move preState override). When omitted it falls back
 * to `state.activePlayer === mover`.
 */
export function applyRedBackwardMove(
  state: GameState,
  pawnId: string,
  value: number,
  earnedByLanding?: boolean,
): RedBackwardMoveResult {
  const [mover, index] = pawnId.split(':').map(Number);
  const piece = state.pieces.find(p => p.player === mover && p.index === index);
  const fromRel = piece?.relPos ?? 0;
  // Defensive: a red backward move is only defined for a pawn on the main track.
  if (!piece || fromRel < 0 || fromRel >= TRACK_SIZE) {
    return {
      state: withoutMagicForced(state),
      captured: false,
      fromRel,
      toRel: fromRel,
    };
  }

  const toRel = computeRedBackwardTarget(fromRel, value);

  // Move the pawn (pure: new pieces array). A backward move can never finish
  // and never enter the home column (toRel is always 0..TRACK_SIZE-1).
  let captured = false;
  let pieces = state.pieces.map(p => {
    if (p.player === mover && p.index === index) return { ...p, relPos: toRel };
    return { ...p };
  });

  // Capture sweep — identical to E.doMove's block (ludo-engine.ts). Main track
  // only, non-safe squares. Uses the real SAFE_SET constant.
  if (toRel >= 1 && toRel < TRACK_SIZE) {
    const abs = (PLAYER_STARTS[mover] + toRel) % MAIN_PATH_SIZE;
    if (!SAFE_SET.has(abs)) {
      const [pr, pc] = MAIN_PATH[abs];
      pieces = pieces.map(op => {
        if (op.player === mover || op.relPos < 0 || op.relPos >= TRACK_SIZE) return op;
        const oAbs = (PLAYER_STARTS[op.player] + op.relPos) % MAIN_PATH_SIZE;
        const [or, oc] = MAIN_PATH[oAbs];
        if (or === pr && oc === pc) { captured = true; return { ...op, relPos: -1 }; }
        return op;
      });
    }
  }

  const base = withoutMagicForced(state);

  // Rule 4 (a)/(b). consecutiveSixes is never touched by a magic value.
  // (a) must come from the real landing-committed state (earnedByLanding),
  // because the forced-move preState overrides activePlayer to the mover.
  const landingEarned = earnedByLanding ?? (state.activePlayer === mover);
  const earned = landingEarned || captured;
  if (earned) {
    // (b) capture (or (a) keep) -> extra-turn shape identical to doMove's.
    return {
      state: {
        ...base,
        pieces,
        activePlayer: mover,
        phase: 'rolling',
        dice: 0,
        diceRolled: false,
        movable: [],
        lastCapture: captured,
        message: captured ? '🎯 Capturé !' : '',
      },
      captured,
      fromRel,
      toRel,
    };
  }

  // No extra turn: the landing move already passed the turn. Keep that
  // decision; reflect this move's own (non-)capture.
  return {
    state: {
      ...base,
      pieces,
      lastCapture: false,
      message: '',
    },
    captured,
    fromRel,
    toRel,
  };
}

/**
 * The single landing-outcome seam. See MagicPostMoveResult.state for the
 * contract every consumer relies on. No-op conditions (same object reference
 * out, magicValue null): Magic Mode off, the move did not END on a magic
 * marker (main track only, real movement), the move won the match, or the move
 * was a forfeited third six.
 *
 * Handles both markers (step 4A normal / step 4B red): mints N once, relocates
 * the landed-on marker (excluding the vacated cell, the other marker's cell,
 * all occupied pawn cells, and the forced-move destination cell), and records
 * a pending forced move (kind normal=forward, red=backward) carrying that N.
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
  const kind = magicKindAtRelPos(nextState.magicDice, mover, ctx.pTo);
  if (kind !== 'normal' && kind !== 'red') {
    return { state: nextState, magicValue: null };
  }

  // Mint N exactly once — the SAME value drives the reveal face and the forced
  // move, so the number shown always equals the number applied.
  const value = rollMagicDieValue();
  const destRel = kind === 'normal'
    ? ctx.pTo + value
    : computeRedBackwardTarget(ctx.pTo, value);
  const placements = nextState.magicDice ?? prevState.magicDice;
  const magicDice = relocateMagicDie(
    placements ?? [],
    kind,
    nextState.pieces,
    mover,
    ctx.pFrom,
    // Exclude the forced-move destination cell when it is on the track.
    destRel >= 0 && destRel < TRACK_SIZE ? destRel : null,
    nextState.magicGate?.cell,
  );
  const magicForced: MagicForcedMove = {
    pawnId: ctx.pid,
    kind,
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
