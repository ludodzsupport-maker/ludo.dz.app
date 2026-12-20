import {
  FINISHED_POS,
  MAIN_PATH,
  MAIN_PATH_SIZE,
  PLAYER_STARTS,
  TRACK_SIZE,
  getGridPos,
  type GameState,
  type Piece,
} from "../ludo-engine";
import { magicGateCellKey, magicGateEligibleCells } from "./magic-gate";

/** A board coordinate stored as [row, column]. */
export type MagicSwitchCell = readonly [number, number];

/** Current board location for the Switch tile. */
export interface MagicSwitchPlacement {
  cell: MagicSwitchCell;
}

/** Eligible pawns sharing a main-track cell. */
export interface MagicSwitchTargetGroup {
  cell: MagicSwitchCell;
  pawns: readonly Piece[];
  /** True when the cell contains eligible pawns of more than one player. */
  needsChoice: boolean;
}

/** Caller-supplied random source; called once only when a cell can be picked. */
export type MagicSwitchRandomSource = () => number;

/** Each player's one main-path cell immediately behind their start. */
export function magicSwitchBehindStartCells(): readonly MagicSwitchCell[] {
  return PLAYER_STARTS.map((start) => {
    const index = (start + MAIN_PATH_SIZE - 1) % MAIN_PATH_SIZE;
    const [row, column] = MAIN_PATH[index];
    return [row, column] as const;
  });
}

/**
 * The single main-track cell a Switch swap can never reach for `moverPlayer`:
 * that player's OWN behind-start cell. It is the square the mover would have to
 * stand on at relPos TRACK_SIZE (its home-lane entry), so it is not on the
 * mover's track. Returns its cell key, or null for an out-of-range player.
 * Other players' behind-start cells are ordinary main-track cells and stay
 * swappable.
 */
export function magicSwitchMoverBlockedKey(moverPlayer: number): string | null {
  const cell = magicSwitchBehindStartCells()[moverPlayer];
  return cell ? magicGateCellKey(cell) : null;
}

/** Legal Switch cells: gate-eligible cells minus every player's behind-start cell. */
export function magicSwitchEligibleCells(): readonly MagicSwitchCell[] {
  const behind = new Set(magicSwitchBehindStartCells().map(magicGateCellKey));
  return magicGateEligibleCells().filter(
    (cell) => !behind.has(magicGateCellKey(cell)),
  );
}

/** Validate the optional saved placement without mutating it. */
export function isValidMagicSwitchPlacement(value: unknown): value is MagicSwitchPlacement {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const cell = (value as Record<string, unknown>).cell;
  if (!Array.isArray(cell) || cell.length !== 2 || !cell.every(Number.isInteger)) return false;
  return magicSwitchEligibleCells().some(([row, column]) => row === cell[0] && column === cell[1]);
}

/** Inverse of getGridPos for a player's representable shared-track cells. */
export function magicSwitchRelPosAtCell(
  player: number,
  cell: MagicSwitchCell,
): number | null {
  for (let relPos = 0; relPos < TRACK_SIZE; relPos++) {
    const candidate = getGridPos(player, relPos);
    if (candidate && candidate[0] === cell[0] && candidate[1] === cell[1])
      return relPos;
  }
  return null;
}

/** True only when the completed move's landing cell is the Switch cell. */
export function didMoveEndOnSwitchCell(
  landingCell: MagicSwitchCell | null | undefined,
  placement: MagicSwitchPlacement,
): boolean {
  return (
    landingCell !== null &&
    landingCell !== undefined &&
    magicGateCellKey(landingCell) === magicGateCellKey(placement.cell)
  );
}

/**
 * Group eligible other-player pawns by occupied shared-track cell. Home,
 * coloured-lane, finished, and mover-behind-start pawns are excluded. Group
 * and pawn ordering are deterministic.
 */
export function getEligibleSwitchTargets(
  pieces: readonly Piece[],
  moverPlayer: number,
): MagicSwitchTargetGroup[] {
  const moverBlockedKey = magicSwitchMoverBlockedKey(moverPlayer);
  const byCell = new Map<
    string,
    { cell: MagicSwitchCell; pathIndex: number; pawns: Piece[] }
  >();

  for (const piece of pieces) {
    if (
      piece.player === moverPlayer ||
      piece.relPos < 0 ||
      piece.relPos >= TRACK_SIZE
    )
      continue;
    const cell = getGridPos(piece.player, piece.relPos);
    if (!cell) continue;

    const key = magicGateCellKey(cell);
    if (key === moverBlockedKey) continue;
    const pathIndex = MAIN_PATH.findIndex(
      ([row, column]) => row === cell[0] && column === cell[1],
    );
    if (pathIndex < 0) continue;

    let group = byCell.get(key);
    if (!group) {
      group = { cell, pathIndex, pawns: [] };
      byCell.set(key, group);
    }
    group.pawns.push(piece);
  }

  return [...byCell.values()]
    .sort((a, b) => a.pathIndex - b.pathIndex)
    .map(({ cell, pawns }) => {
      const orderedPawns = [...pawns].sort(
        (a, b) => a.player - b.player || a.index - b.index,
      );
      return {
        cell: [cell[0], cell[1]],
        pawns: orderedPawns,
        needsChoice: new Set(orderedPawns.map((pawn) => pawn.player)).size > 1,
      };
    });
}

/**
 * Automatically choose the lowest-index pawn when the group has one colour.
 * Returns null for a mixed-colour group that requires a later chooser UI.
 */
export function autoPickSwitchTarget(
  group: MagicSwitchTargetGroup,
): Piece | null {
  if (group.needsChoice || group.pawns.length === 0) return null;
  return group.pawns.reduce((lowest, pawn) =>
    pawn.index < lowest.index ? pawn : lowest,
  );
}

/**
 * Swap two pawns' board locations without changing any other piece fields.
 * Each destination is converted to the recipient pawn's own relative path.
 * Returns null if either pawn is absent, ineligible, or not representable.
 * Inputs and their Piece objects are never mutated.
 */
export function applySwitchSwap(
  pieces: readonly Piece[],
  moverPlayer: number,
  moverIndex: number,
  targetPlayer: number,
  targetIndex: number,
): Piece[] | null {
  if (moverPlayer === targetPlayer) return null;

  const mover = pieces.find(
    (piece) => piece.player === moverPlayer && piece.index === moverIndex,
  );
  const target = pieces.find(
    (piece) => piece.player === targetPlayer && piece.index === targetIndex,
  );
  if (!mover || !target) return null;
  if (mover.relPos < 0 || mover.relPos >= TRACK_SIZE) return null;
  if (target.relPos < 0 || target.relPos >= TRACK_SIZE) return null;

  const moverCell = getGridPos(mover.player, mover.relPos);
  const targetCell = getGridPos(target.player, target.relPos);
  if (!moverCell || !targetCell) return null;

  if (magicGateCellKey(targetCell) === magicSwitchMoverBlockedKey(moverPlayer)) return null;

  const moverDestination = magicSwitchRelPosAtCell(mover.player, targetCell);
  const targetDestination = magicSwitchRelPosAtCell(target.player, moverCell);
  if (moverDestination === null || targetDestination === null) return null;

  return pieces.map((piece) => {
    if (piece.player === moverPlayer && piece.index === moverIndex) {
      return { ...piece, relPos: moverDestination };
    }
    if (piece.player === targetPlayer && piece.index === targetIndex) {
      return { ...piece, relPos: targetDestination };
    }
    return { ...piece };
  });
}

/**
 * Pick a legal tile cell for initial placement or relocation. Pass null as
 * previousCell for initial placement. The previous cell is never a fallback;
 * if no legal cell remains, return null without calling the random source.
 */
export function pickMagicSwitchPlacement(
  random: MagicSwitchRandomSource,
  blockedCells: readonly MagicSwitchCell[],
  previousCell: MagicSwitchCell | null = null,
): MagicSwitchPlacement | null {
  const blocked = new Set(blockedCells.map(magicGateCellKey));
  const previousKey = previousCell ? magicGateCellKey(previousCell) : null;
  const candidates = magicSwitchEligibleCells().filter((cell) => {
    const key = magicGateCellKey(cell);
    return key !== previousKey && !blocked.has(key);
  });
  if (candidates.length === 0) return null;

  const value = random();
  const bounded = Number.isFinite(value)
    ? Math.min(Math.max(value, 0), 1 - Number.EPSILON)
    : 0;
  const cell = candidates[Math.floor(bounded * candidates.length)];
  return { cell: [cell[0], cell[1]] };
}

/**
 * Pick the Switch tile's new cell once a swap has exchanged the two pawns.
 * `state` must be the post-swap state, so every pawn cell it lists already
 * covers BOTH swapping pawns' old and new cells. The cell is drawn by
 * `pickMagicSwitchPlacement` (eligible main-track cells only, never the tile's
 * previous cell) and must also avoid the teleport gate and every magic die.
 * Returns null when no legal cell exists; the caller then keeps the tile as is.
 */
export function relocateMagicSwitchAfterSwap(
  state: Pick<GameState, "pieces" | "magicGate" | "magicDice">,
  previousCell: MagicSwitchCell,
  random: MagicSwitchRandomSource = Math.random,
  spiderCell?: MagicSwitchCell,
): MagicSwitchPlacement | null {
  const blocked: MagicSwitchCell[] = [];
  for (const piece of state.pieces) {
    if (piece.relPos < 0 || piece.relPos >= FINISHED_POS) continue;
    const cell = getGridPos(piece.player, piece.relPos);
    if (cell) blocked.push(cell);
  }
  if (spiderCell) blocked.push(spiderCell);
  if (state.magicGate) blocked.push(state.magicGate.cell);
  for (const die of state.magicDice ?? []) blocked.push(die.cell);
  return pickMagicSwitchPlacement(random, blocked, previousCell);
}

/**
 * Choose the mandatory target that yields the greatest forward progress for
 * the mover. Negative gain remains mandatory. Ties resolve by pawn index, then
 * player index for deterministic output.
 */
export function chooseComputerSwitchTarget(
  mover: Piece,
  groups: readonly MagicSwitchTargetGroup[],
): Piece | null {
  if (mover.relPos < 0 || mover.relPos >= TRACK_SIZE) return null;

  const moverBlockedKey = magicSwitchMoverBlockedKey(mover.player);
  let best: { pawn: Piece; gain: number } | null = null;
  for (const group of groups) {
    if (magicGateCellKey(group.cell) === moverBlockedKey) continue;
    const moverProgressAtTarget = magicSwitchRelPosAtCell(
      mover.player,
      group.cell,
    );
    if (moverProgressAtTarget === null) continue;
    for (const pawn of group.pawns) {
      if (
        pawn.player === mover.player ||
        pawn.relPos < 0 ||
        pawn.relPos >= TRACK_SIZE
      )
        continue;
      const candidate = {
        pawn,
        gain: moverProgressAtTarget - mover.relPos,
      };
      if (
        best === null ||
        candidate.gain > best.gain ||
        (candidate.gain === best.gain &&
          candidate.pawn.index < best.pawn.index) ||
        (candidate.gain === best.gain &&
          candidate.pawn.index === best.pawn.index &&
          candidate.pawn.player < best.pawn.player)
      ) {
        best = candidate;
      }
    }
  }
  return best?.pawn ?? null;
}
