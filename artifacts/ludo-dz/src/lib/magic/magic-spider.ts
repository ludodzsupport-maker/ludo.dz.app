import { MAIN_PATH, MAIN_PATH_SIZE, TRACK_SIZE, getGridPos, type GameState } from '../ludo-engine';
import { magicGateCellKey, magicGateEligibleCells } from './magic-gate';

export interface MagicSpiderPlacement {
  readonly cell: readonly [number, number];
}

const LEGACY_SPIDER_CELL = [6, 11] as const;

export function isValidMagicSpiderPlacement(value: unknown): value is MagicSpiderPlacement {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const cell = (value as { cell?: unknown }).cell;
  return Array.isArray(cell) && cell.length === 2 && cell.every(Number.isInteger)
    && magicGateEligibleCells().some(([row, col]) => row === cell[0] && col === cell[1]);
}

/** Choose once, after existing tools have been placed; never move those tools. */
export function chooseMagicSpiderPlacement(
  game: GameState,
  legacy: boolean,
  saved?: MagicSpiderPlacement,
): MagicSpiderPlacement {
  const blocked = new Set([
    ...(game.magicDice ?? []).map(die => magicGateCellKey(die.cell)),
    ...(game.magicGate ? [magicGateCellKey(game.magicGate.cell)] : []),
    ...(game.magicSwitch ? [magicGateCellKey(game.magicSwitch.cell)] : []),
  ]);
  const available = magicGateEligibleCells().filter(cell => !blocked.has(magicGateCellKey(cell)));
  if (saved && isValidMagicSpiderPlacement(saved) && !blocked.has(magicGateCellKey(saved.cell))) return saved;
  if (legacy && isValidMagicSpiderPlacement({ cell: LEGACY_SPIDER_CELL })
    && !blocked.has(magicGateCellKey(LEGACY_SPIDER_CELL))) return { cell: LEGACY_SPIDER_CELL };
  // Legacy conflict repair is deterministic and avoids occupied pawn cells if
  // possible; it never changes a pawn or triggers a landing on load.
  const occupied = new Set(game.pieces.flatMap(piece => {
    if (piece.relPos < 0 || piece.relPos >= TRACK_SIZE) return [];
    const cell = getGridPos(piece.player, piece.relPos);
    return cell ? [magicGateCellKey(cell)] : [];
  }));
  const free = available.filter(cell => !occupied.has(magicGateCellKey(cell)));
  const candidates = free.length ? free : available;
  const cell = candidates[legacy ? 0 : Math.floor(Math.random() * candidates.length)];
  return { cell: [cell[0], cell[1]] };
}

/** The two connected main-track neighbors (including wrap-around). */
export function spiderTrackNeighbors(cell: readonly [number, number]): readonly [readonly [number, number], readonly [number, number]] {
  const index = MAIN_PATH.findIndex(([row, col]) => row === cell[0] && col === cell[1]);
  return [MAIN_PATH[(index + MAIN_PATH_SIZE - 1) % MAIN_PATH_SIZE], MAIN_PATH[(index + 1) % MAIN_PATH_SIZE]];
}
