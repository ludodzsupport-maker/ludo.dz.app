// ─── Magic Switch — Step 3 target selection (pure, no React, no timers) ──────
//
// This module answers exactly one question, pawn by pawn: "which opponent
// pawns may the Switch swap with right now?". It is deliberately additive:
//   • it never mutates game state and never performs a swap (that is Step 4);
//   • it returns PAWN-level targets, because the future applySwitchSwap takes
//     a (targetPlayer, targetIndex) pair, and because a mixed-colour stack
//     must stay choosable even though chooseComputerSwitchTarget() skips it.
//
// Eligibility is the complete rule, and it is decided ONLY by the Step 2 groups
// in magic-switch.ts (getEligibleSwitchTargets) — every consumer (swap, human
// highlight, bot, parity audit) reads that one list, so they can never drift:
//   • the pawn is an opponent of the mover (never the same colour);
//   • it is on the main track (it has left the yard), and it has NOT entered
//     its own coloured home lane or finished;
//   • safe cells, start cells and other players' behind-start cells are all
//     swappable like any other track cell. The single exception is the mover's
//     OWN behind-start cell, which the mover can never occupy on its track.
import {
  MAIN_PATH_SIZE,
  PLAYER_STARTS,
  TRACK_SIZE,
  type Piece,
} from "../ludo-engine";
import {
  getEligibleSwitchTargets,
  magicSwitchRelPosAtCell,
  type MagicSwitchCell,
} from "./magic-switch";

/** One choosable Switch target, addressed at the pawn level. */
export interface MagicSwitchEligiblePawn {
  /** Stable pawn id, identical to E.pieceId(player, index). */
  pid: string;
  player: number;
  index: number;
  /** The pawn's own relative position on its main path (0 .. TRACK_SIZE-1). */
  relPos: number;
  /** The shared main-path cell that pawn occupies (row, column). */
  cell: MagicSwitchCell;
}

export type MagicSwitchRandomSource = () => number;

function pawnId(player: number, index: number): string {
  return `${player}:${index}`;
}

/** Absolute MAIN_PATH index of a pawn, or null when it is not on the track. */
export function magicSwitchPawnTrackIndex(piece: Piece): number | null {
  if (piece.relPos < 0 || piece.relPos >= TRACK_SIZE) return null;
  return (PLAYER_STARTS[piece.player] + piece.relPos) % MAIN_PATH_SIZE;
}

/**
 * Every pawn the Switch may legally swap with, ordered deterministically:
 * groups in main-path order, then player index, then pawn index.
 *
 * A pawn is eligible when it is an opponent of the mover and stands on the
 * shared main track (so not in base, not in a home lane, not finished). Safe
 * and start cells are eligible; the only track cell excluded is the mover's own
 * behind-start cell (see magic-switch.ts).
 */
export function getEligibleSwitchPawns(
  pieces: readonly Piece[],
  moverPlayer: number,
  restrictedPawnId?: string,
): MagicSwitchEligiblePawn[] {
  const eligible: MagicSwitchEligiblePawn[] = [];
  for (const group of getEligibleSwitchTargets(pieces, moverPlayer)) {
    for (const pawn of group.pawns) {
      if (restrictedPawnId === pawnId(pawn.player, pawn.index)) continue;
      if (magicSwitchPawnTrackIndex(pawn) === null) continue;
      eligible.push({
        pid: pawnId(pawn.player, pawn.index),
        player: pawn.player,
        index: pawn.index,
        relPos: pawn.relPos,
        cell: [group.cell[0], group.cell[1]],
      });
    }
  }
  return eligible;
}

/** Look one pawn up inside an eligible list. */
export function findEligibleSwitchPawn(
  eligible: readonly MagicSwitchEligiblePawn[],
  pid: string,
): MagicSwitchEligiblePawn | null {
  return eligible.find((pawn) => pawn.pid === pid) ?? null;
}

function betterComputerTarget(
  gain: number,
  pawn: MagicSwitchEligiblePawn,
  best: { gain: number; pawn: MagicSwitchEligiblePawn },
): boolean {
  if (gain !== best.gain) return gain > best.gain;
  if (pawn.index !== best.pawn.index) return pawn.index < best.pawn.index;
  return pawn.player < best.pawn.player;
}

/**
 * The computer's target, at pawn level. Mirrors chooseComputerSwitchTarget's
 * "greatest forward gain for the mover" heuristic (large gain = the mover
 * jumps furthest ahead), but WITHOUT that function's rule that silently skips
 * mixed-colour cells: every eligible pawn is a candidate here, so this can
 * never return null while at least one eligible pawn exists.
 *
 * If the mover's own path cannot express a target cell (defensive; cannot
 * happen for a mover that is on the track) the deterministic first eligible
 * pawn is chosen instead, so the switch is always mandatory.
 */
export function chooseComputerSwitchPawn(
  mover: Piece | null,
  eligible: readonly MagicSwitchEligiblePawn[],
): MagicSwitchEligiblePawn | null {
  if (eligible.length === 0) return null;
  if (mover && mover.relPos >= 0 && mover.relPos < TRACK_SIZE) {
    let best: { gain: number; pawn: MagicSwitchEligiblePawn } | null = null;
    for (const pawn of eligible) {
      if (pawn.player === mover.player) continue;
      const moverProgressAtTarget = magicSwitchRelPosAtCell(mover.player, pawn.cell);
      if (moverProgressAtTarget === null) continue;
      const gain = moverProgressAtTarget - mover.relPos;
      if (best === null || betterComputerTarget(gain, pawn, best)) {
        best = { gain, pawn };
      }
    }
    if (best) return best.pawn;
  }
  return eligible[0];
}

/**
 * Failsafe pick: a uniformly random eligible pawn (bounded, never NaN). Used
 * only when the long idle timer expires so a match can never be stuck.
 */
export function pickRandomSwitchPawn(
  eligible: readonly MagicSwitchEligiblePawn[],
  random: MagicSwitchRandomSource = Math.random,
): MagicSwitchEligiblePawn | null {
  if (eligible.length === 0) return null;
  const value = random();
  const bounded = Number.isFinite(value)
    ? Math.min(Math.max(value, 0), 1 - Number.EPSILON)
    : 0;
  return eligible[Math.floor(bounded * eligible.length)];
}

/**
 * Fixture/regression audit: the highlighted pawn set must equal the Step 2
 * groups flattened, minus pawns that are off the main track. Returns both
 * sorted id lists plus a boolean so a scenario can show PASS/FAIL if a future
 * edit makes the two drift apart.
 */
export function auditSwitchSelectionParity(
  pieces: readonly Piece[],
  moverPlayer: number,
): { ok: boolean; expected: string[]; actual: string[] } {
  const expected: string[] = [];
  for (const group of getEligibleSwitchTargets(pieces, moverPlayer)) {
    for (const pawn of group.pawns) {
      if (magicSwitchPawnTrackIndex(pawn) === null) continue;
      const id = pawnId(pawn.player, pawn.index);
      if (!expected.includes(id)) expected.push(id);
    }
  }
  const actual = getEligibleSwitchPawns(pieces, moverPlayer).map((pawn) => pawn.pid);
  const expectedSorted = [...expected].sort();
  const actualSorted = [...actual].sort();
  const ok =
    expectedSorted.length === actualSorted.length &&
    expectedSorted.every((id, position) => id === actualSorted[position]);
  return { ok, expected: expectedSorted, actual: actualSorted };
}
