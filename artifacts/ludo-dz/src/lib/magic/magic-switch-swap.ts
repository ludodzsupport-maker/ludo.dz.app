// ─── Magic Switch step 4 — the swap, resolved once ───────────────────────────
//
// The whole point of this module is the "one final state" contract: when a
// target is chosen, EVERY consequence of the swap is computed here, in one pure
// call, before a single frame is drawn. The caller commits the result exactly
// once and then plays the rise/flash/lower choreography over it, so a game that
// is saved, left, or backgrounded mid-animation restores to the final state
// with nothing to replay and nothing stuck.
//
// What "every consequence" means, and why it is not a new rule set:
//   • the two pawns exchange board locations — `applySwitchSwap` (Step 2, pure);
//   • if the mover now stands on an opponent, that is a capture, resolved by
//     the engine's single `captureAtCell` rule (the same function `doMove`
//     calls), with the same safe-cell protection;
//   • the turn outcome is re-evaluated with the same rule `doMove` applies, so a
//     capture the swap earns grants the same extra turn an ordinarily-earned
//     capture would, a roll of 6 still keeps the turn, and the 3×6 forfeit is
//     unchanged.
//
// Tools are deliberately NOT touched: only a pawn that stops on a tool by its
// own move triggers it. A swapped pawn never re-enters the post-move magic
// pipeline, which is why this module never calls `applyMagicPostMove` and never
// touches the gate, the dice or the Switch placement.
import {
  FINISHED_POS,
  captureAtCell,
  getGridPos,
  nextPlayer,
  type GameState,
  type Piece,
} from '../ludo-engine';
import { applySwitchSwap } from './magic-switch';

/** Parsed "player:index" pawn id, or null when malformed. */
export function parseSwitchPid(pid: string): { player: number; index: number } | null {
  const parts = pid.split(':');
  if (parts.length !== 2) return null;
  const player = Number(parts[0]);
  const index = Number(parts[1]);
  if (!Number.isInteger(player) || !Number.isInteger(index)) return null;
  return { player, index };
}

export interface MagicSwitchSwapResult {
  /** The ONE state to commit: swap + capture + turn, fully resolved. */
  state: GameState;
  /** The mover's destination cell, or null when the swap was impossible. */
  moverCell: readonly [number, number] | null;
  /** The target pawn's destination cell (the mover's old cell), or null. */
  targetCell: readonly [number, number] | null;
  /** Who the position swap moved. Both travel to the other's cell. */
  moverPid: string;
  targetPid: string;
  /** Pawns sent home by the capture at the mover's destination (never empty
   *  on a capture, and never populated when the destination is safe). */
  capturedPids: readonly string[];
  /** True when the resolved state keeps the turn (6, or a capture the swap
   *  earned) — identical to what an ordinary landing of the same outcome does. */
  extraTurn: boolean;
  /** True when the 3×6 forfeit consumed the extra turn. */
  forfeited: boolean;
}

/**
 * Resolve a Magic Switch swap into the single final state.
 *
 * `base` must be the state where the mover has already landed on the Switch
 * cell (i.e. the committed result of `doMove`). Returns null when the swap is
 * not representable (a pawn vanished, a destination is unrepresentable, or the
 * mover is not on the shared track) — in which case the caller must keep the
 * current state untouched and simply let the turn proceed.
 */
export function resolveMagicSwitchSwap(
  base: GameState,
  moverPid: string,
  targetPid: string,
  /**
   * The roll that produced this landing. It MUST be supplied: by the time the
   * swap resolves, `doMove` has already zeroed `base.dice`, so reading the base
   * would silently lose the roll-of-6 extra turn. The caller passes the value
   * it used for the move itself.
   */
  landingDice: number,
): MagicSwitchSwapResult | null {
  const mover = parseSwitchPid(moverPid);
  const target = parseSwitchPid(targetPid);
  if (!mover || !target) return null;

  const moverPiece = base.pieces.find(
    (piece) => piece.player === mover.player && piece.index === mover.index,
  );
  const targetPiece = base.pieces.find(
    (piece) => piece.player === target.player && piece.index === target.index,
  );
  if (!moverPiece || !targetPiece) return null;
  if (base.silkRestriction?.pawnId === targetPid) return null;

  const moverCell = getGridPos(moverPiece.player, moverPiece.relPos);
  const targetCell = getGridPos(targetPiece.player, targetPiece.relPos);
  if (!moverCell || !targetCell) return null;

  // Step 2's pure helper owns the exchange itself (and its own legality rules).
  const swapped = applySwitchSwap(
    base.pieces,
    mover.player,
    mover.index,
    target.player,
    target.index,
  );
  if (!swapped) return null;

  const moverNow = swapped.find(
    (piece) => piece.player === mover.player && piece.index === mover.index,
  );
  if (!moverNow) return null;

  // The mover has just "ended" on its new cell, so the engine's capture rule —
  // the same one doMove uses — runs at that cell. A safe star captures nobody.
  const capture = captureAtCell(swapped, mover.player, moverNow.relPos);
  // Detect captures by comparing against the pre-capture array: any pawn that
  // went to relPos -1 as a result of this rule (never the swap itself, which
  // only ever assigns shared-track positions).
  const capturedPids: string[] = [];
  capture.pieces.forEach((piece, position) => {
    const before = swapped[position];
    if (before && before.relPos !== -1 && piece.relPos === -1) {
      capturedPids.push(`${piece.player}:${piece.index}`);
    }
  });

  // Turn resolution — anchored at the MOVER, re-evaluated with the roll that
  // produced this landing (not the already-cleared base.dice).
  //
  // `base` is the COMMITTED result of doMove (or the gate / forced-move
  // equivalent): whenever the ordinary landing earned no extra turn,
  // `base.activePlayer` has ALREADY been advanced to the next player. Every
  // decision here must therefore anchor at the mover — exactly how
  // applyMagicGatePostMove anchors at prevState.activePlayer — so the swap
  // advances the turn exactly once instead of skipping that next player.
  //
  // A third consecutive six has ALREADY forfeited inside doMove (which also
  // reset the streak), so the forfeit is recognised as "the roll was a 6 and
  // the landing nevertheless passed the turn". The magic-forced move caps its
  // carried streak below the forfeit edge, so a voided magic 6 — which passes
  // the turn the same way — reaches the same outcome it always had.
  const landingPassed = base.activePlayer !== mover.player;
  const forfeit = landingDice === 6 && landingPassed;
  const extraTurn = (landingDice === 6 || capture.captured) && !forfeit;

  const pieces: Piece[] = capture.pieces;
  const moverFinished = pieces
    .filter((piece) => piece.player === mover.player)
    .every((piece) => piece.relPos === FINISHED_POS);

  const won = moverFinished && !base.winner;
  // Status text is unchanged from before the turn-anchor correction: a
  // capture says so, and a genuine third-six forfeit already carries its
  // text in base.message (doMove/the gate wrote it when the forfeit
  // happened), so the outcome text is identical in every reachable case.
  const message = capture.captured ? '🎯 Capturé !' : base.message;

  const state: GameState = won
    ? {
        ...base,
        pieces,
        finishOrder: [...(base.finishOrder ?? []), mover.player],
        winner: mover.player,
        phase: 'done',
        movable: [],
        diceRolled: false,
        lastCapture: capture.captured,
        message: '',
      }
    : {
        ...base,
        pieces,
        // Same shape as an ordinary landing: keep the turn when it was earned,
        // otherwise hand it on exactly once.
        ...(extraTurn
          ? // Earned (a 6, or the swap's own capture): the mover keeps the
            // turn explicitly — never by inheriting base.activePlayer, which
            // is already the next player whenever the landing earned nothing.
            {
              activePlayer: mover.player,
              dice: 0,
              diceRolled: false,
              movable: [],
              phase: 'rolling' as const,
            }
          : {
              activePlayer: landingPassed
                ? base.activePlayer // the landing already passed — keep its decision
                : nextPlayer(pieces, mover.player, base.playerSlots), // kept by the landing — pass it on once
              dice: 0,
              diceRolled: false,
              movable: [],
              phase: 'rolling' as const,
              consecutiveSixes: 0,
            }),
        lastCapture: capture.captured,
        message,
      };

  return {
    state,
    moverCell: [targetCell[0], targetCell[1]],
    targetCell: [moverCell[0], moverCell[1]],
    moverPid,
    targetPid,
    capturedPids,
    extraTurn,
    forfeited: forfeit,
  };
}
