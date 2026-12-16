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
import { applyMagicSpiderEat } from './magic-spider-eat';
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
  MAX_MAGIC_CHAIN,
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
  /**
   * Present only when this move is the execution of a pending magic forced move
   * (4A normal / 4B red). Carries the rule-3/4 (a) flag: the landing move had
   * already earned the mover an extra roll before the forced move was queued.
   * When present, the gate (and turn resolution) must use forced-move turn rules
   * (earnedExtra || capture-at-destination; the magic value of 6 never grants an
   * extra turn and never grows/trips the six-streak) instead of normal dice
   * rules. When absent, this is an ordinary dice move.
   */
  forcedMoveEarnedExtra?: boolean;
  spiderEnabled?: boolean;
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
 * Relocate a magic marker after it was used. The new cell must never hold a
 * pawn, the gate, or the other magic marker (the rule that applies to every
 * placement/relocation). Soft preferences (also avoid the vacated cell and the
 * forced-move destination) are applied first, then relaxed only when needed.
 * The marker keeps a new face either way. Shared by NORMAL (4A) and RED (4B).
 */
function relocateMagicDie(
  placements: readonly MagicDiePlacement[],
  kind: MagicDieKind,
  pieces: readonly Piece[],
  mover: number,
  vacatedRel: number,
  destRel: number | null,
  gateCell?: readonly [number, number],
  switchCell?: readonly [number, number],
): readonly MagicDiePlacement[] {
  const target = placements.find(d => d.kind === kind);
  if (!target) return placements;

  // Hard rule: never on a pawn, never on the gate, never on the other marker.
  const hardBlocked = new Set<string>();
  for (const d of placements) {
    if (d.kind !== kind) hardBlocked.add(cellKey(d.cell));
  }
  if (gateCell) hardBlocked.add(cellKey(gateCell));
  if (switchCell) hardBlocked.add(cellKey(switchCell));
  for (const p of pieces) {
    if (p.relPos < 0 || p.relPos >= TRACK_SIZE) continue;
    const cell = getGridPos(p.player, p.relPos);
    if (cell) hardBlocked.add(cellKey(cell));
  }

  // Soft preferences: avoid the vacated cell and the forced-move destination so
  // the marker doesn't sit where the pawn just came from or is about to land.
  const softBlocked = new Set<string>();
  if (vacatedRel >= 0 && vacatedRel < TRACK_SIZE) {
    const vacated = getGridPos(mover, vacatedRel);
    if (vacated) softBlocked.add(cellKey(vacated));
  }
  if (destRel !== null && destRel >= 0 && destRel < TRACK_SIZE) {
    const dest = getGridPos(mover, destRel);
    if (dest) softBlocked.add(cellKey(dest));
  }

  const eligible = magicDieEligibleCells();
  const preferred = eligible.filter((c) => {
    const k = cellKey(c);
    return !hardBlocked.has(k) && !softBlocked.has(k);
  });
  const safe = eligible.filter((c) => !hardBlocked.has(cellKey(c)));
  const candidates = preferred.length > 0 ? preferred : safe;

  const face = rollMagicDieValue();
  if (candidates.length === 0) {
    // Pathologically full board (practically impossible). Keep the marker in
    // place but refresh its face rather than overlapping a pawn/gate/marker.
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
  // A stale/defensive call that carries a pending forced-move record but is NOT
  // the explicit forced-move execution must not trigger the gate. An actual
  // forced-move execution (earnedExtra provided) is allowed to land on the gate
  // and teleport, exactly like a normal move.
  const isForcedMoveExecution = ctx.forcedMoveEarnedExtra !== undefined;
  if (prevState.magicForced && !isForcedMoveExecution) return noTeleport();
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
    [
      ...(nextState.magicDice ?? []),
      ...(nextState.magicSwitch ? [nextState.magicSwitch] : []),
      ...(nextState.magicSpider ? [nextState.magicSpider] : []),
    ],
  );

  // Reapply turn rules for the actual landing cell. The gate itself never
  // grants a turn and a capture on the gate was already discarded above.
  //
  // Forced-move execution (4A/4B): the magic value (even a 6) never earns an
  // extra turn and never grows/trips the six-streak. The mover keeps the roll
  // only if (a) the landing move had already earned one, or (b) this move
  // captured at the teleport destination. On "not earned", a normal-forward
  // forced move must also void an engine-granted extra turn caused by a magic 6
  // (same rule as resolveMagicForcedMove), while a red-backward forced move must
  // keep the landing move's already-decided turn.
  //
  // Ordinary move: only a real rolled 6 or a destination capture keeps the turn,
  // and a third consecutive six still forfeits it exactly as E.doMove does.
  let extraTurn: boolean;
  let nextActivePlayer: number;
  let forfeit = false;
  // Always drop a consumed forced-move record; a fresh one (if the teleport
  // destination lands on a magic die) is added later by applyMagicPostMove.
  const { magicForced: _consumedForced, ...nextBase } = nextState;
  if (isForcedMoveExecution) {
    const mover = Number(ctx.pid.split(':')[0]);
    extraTurn = (ctx.forcedMoveEarnedExtra ?? false) || captured;
    if (extraTurn) {
      nextActivePlayer = mover;
    } else if (prevState.activePlayer === mover) {
      // Normal-forward forced move: undo an engine extra turn that came only
      // from the magic value being 6; otherwise keep the engine's passed turn.
      nextActivePlayer = nextState.activePlayer === mover
        ? autoPassTurn({ ...nextBase, pieces, activePlayer: mover, magicGate }).activePlayer
        : nextState.activePlayer;
    } else {
      // Red-backward forced move: the landing move already passed the turn.
      nextActivePlayer = prevState.activePlayer;
    }
  } else {
    forfeit = prevState.dice === 6 && prevState.consecutiveSixes >= 3;
    extraTurn = (prevState.dice === 6 || captured) && !forfeit;
    nextActivePlayer = extraTurn
      ? prevState.activePlayer
      : autoPassTurn({
          ...nextBase,
          pieces,
          activePlayer: prevState.activePlayer,
          magicGate,
        }).activePlayer;
  }

  return {
    state: {
      ...nextBase,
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
function applyMagicDicePostMove(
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

  // Finite-chain guarantee (gate <-> die). A normal move starts at 1; a
  // forced-move execution that continued the chain (gate teleported the pawn
  // onto a die) increments it. When the cap is reached we stop: no new forced
  // move is minted and no reveal is shown. The marker is relocated so it does
  // not remain under the pawn, and the pawn simply stays on that cell — a safe,
  // finite outcome that cannot loop.
  const prevChain = prevState.magicForced ? (prevState.magicForced.chain ?? 1) : 0;
  const nextChain = prevChain + 1;
  if (nextChain > MAX_MAGIC_CHAIN) {
    const placements = nextState.magicDice ?? prevState.magicDice;
    const magicDice = relocateMagicDie(
      placements ?? [], kind, nextState.pieces, mover, ctx.pFrom, null, nextState.magicGate?.cell, nextState.magicSwitch?.cell,
    );
    return { state: { ...nextState, magicDice }, magicValue: null };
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
    nextState.magicSwitch?.cell,
  );
  const magicForced: MagicForcedMove = {
    pawnId: ctx.pid,
    kind,
    value,
    mover,
    chain: nextChain,
  };
  return {
    // The landing state is exactly what E.doMove returned — turn decisions
    // untouched (voice lines like extra_turn stay correct) — plus the pending
    // forced move and the relocated markers.
    state: { ...nextState, magicDice, magicForced },
    magicValue: value,
  };
}

/** Apply the independent Spider effect after existing post-move tool resolution. */
export function applyMagicPostMove(
  prevState: GameState,
  nextState: GameState,
  ctx: MagicPostMoveContext,
): MagicPostMoveResult {
  const result = applyMagicDicePostMove(prevState, nextState, ctx);
  if (!ctx.spiderEnabled) return result;
  return { ...result, state: applyMagicSpiderEat(result.state, ctx.pid, true) };
}
