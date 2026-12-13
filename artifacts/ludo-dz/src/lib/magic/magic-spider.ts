import { TRACK_SIZE, getGridPos } from "../ludo-engine";
import { magicGateCellKey } from "./magic-gate";
import { magicSwitchEligibleCells } from "./magic-switch";

/** A board coordinate stored as [row, column]. */
export type MagicSpiderCell = readonly [number, number];

/**
 * Current board location for the Spider. Step 1 only: the field is placed at
 * game start and never moves. In a later step the Spider will appear only
 * once a pawn of every colour has left base — the optional field already
 * models that ("absent until the condition is met"), so no shape change will
 * be needed then.
 */
export interface MagicSpiderPlacement {
  cell: MagicSpiderCell;
}

/** Caller-supplied random source; called once only when a cell can be picked. */
export type MagicSpiderRandomSource = () => number;

/**
 * Legal Spider cells: the main 52-cell track minus safe cells, player starts
 * and behind-start cells. That is exactly the Switch eligibility set (the
 * gate set minus behind-start), so the Spider reuses it rather than growing
 * a second copy of the rule.
 */
export function magicSpiderEligibleCells(): readonly MagicSpiderCell[] {
  return magicSwitchEligibleCells();
}

/** Validate the optional saved placement without mutating it. */
export function isValidMagicSpiderPlacement(value: unknown): value is MagicSpiderPlacement {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const cell = (value as Record<string, unknown>).cell;
  if (!Array.isArray(cell) || cell.length !== 2 || !cell.every(Number.isInteger)) return false;
  return magicSpiderEligibleCells().some(([row, column]) => row === cell[0] && column === cell[1]);
}

/** Inverse of getGridPos for a player's representable shared-track cells. */
export function magicSpiderRelPosAtCell(
  player: number,
  cell: MagicSpiderCell,
): number | null {
  for (let relPos = 0; relPos < TRACK_SIZE; relPos++) {
    const candidate = getGridPos(player, relPos);
    if (candidate && candidate[0] === cell[0] && candidate[1] === cell[1])
      return relPos;
  }
  return null;
}

/**
 * Pick a legal cell for initial placement. Pass null as previousCell (the
 * only call this step makes). The previous cell is never a fallback; if no
 * legal cell remains, return null without calling the random source.
 * Mirrors pickMagicSwitchPlacement so every tool picks the same way.
 */
export function pickMagicSpiderPlacement(
  random: MagicSpiderRandomSource,
  blockedCells: readonly MagicSpiderCell[],
  previousCell: MagicSpiderCell | null = null,
): MagicSpiderPlacement | null {
  const blocked = new Set(blockedCells.map(magicGateCellKey));
  const previousKey = previousCell ? magicGateCellKey(previousCell) : null;
  const candidates = magicSpiderEligibleCells().filter((cell) => {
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
