import {
  FINISHED_POS,
  MAIN_PATH,
  PLAYER_STARTS,
  SAFE_SET,
  TRACK_SIZE,
  getGridPos,
  type Piece,
} from '../ludo-engine';

/** The teleport gate's board location, stored as the board's [row, column]. */
export interface MagicGatePlacement {
  cell: readonly [number, number];
}

// The visual-only gate was originally mounted at the centre of MAIN_PATH[2]
// ([row 6, column 3]). Keep that exact starting location when a Magic Mode
// match is created, and use the same regular-track eligibility rule for every
// later relocation.
export const MAGIC_GATE_INITIAL_CELL = [6, 3] as const;

/**
 * Valid gate cells: regular main-track cells, excluding protected starts and
 * stars. This is the placement rule used by Magic Mode's board markers and
 * keeps the gate away from home bases, home lanes and the finish area.
 */
export function magicGateEligibleCells(): readonly (readonly [
  number,
  number,
])[] {
  return MAIN_PATH.filter(
    (_, index) =>
      !SAFE_SET.has(index) &&
      !(PLAYER_STARTS as readonly number[]).includes(index),
  );
}

export function createMagicGatePlacement(): MagicGatePlacement {
  return { cell: [MAGIC_GATE_INITIAL_CELL[0], MAGIC_GATE_INITIAL_CELL[1]] };
}

export function magicGateCellKey(cell: readonly [number, number]): string {
  return `${cell[0]},${cell[1]}`;
}

/** Find the mover's relative position for a gate cell on the shared main path. */
export function magicGateRelPos(
  player: number,
  cell: readonly [number, number],
): number | null {
  for (let relPos = 0; relPos < TRACK_SIZE; relPos++) {
    const grid = getGridPos(player, relPos);
    if (grid && grid[0] === cell[0] && grid[1] === cell[1]) return relPos;
  }
  return null;
}

/**
 * All legal positions a pawn may occupy after being swallowed. Main-track
 * positions cover both directions around the gate; the mover's five-square
 * home lane is appended by the normal relative-position model. FINISHED_POS
 * is deliberately excluded because the centre/finishing cell is not a legal
 * teleport destination.
 */
export function magicGateTeleportTargets(
  player: number,
  gateCell: readonly [number, number],
): number[] {
  if (magicGateRelPos(player, gateCell) === null) return [];

  const gateKey = magicGateCellKey(gateCell);
  const targets: number[] = [];
  for (let relPos = 0; relPos < FINISHED_POS; relPos++) {
    const grid = getGridPos(player, relPos);
    if (!grid || magicGateCellKey(grid) === gateKey) continue;
    targets.push(relPos);
  }
  return targets;
}

export function pickMagicGateTeleportTarget(
  player: number,
  gateCell: readonly [number, number],
): number | null {
  const targets = magicGateTeleportTargets(player, gateCell);
  if (targets.length === 0) return null;
  const index = Math.min(targets.length - 1, Math.floor(Math.random() * targets.length));
  return targets[index];
}

/** Validate a saved/current gate placement without mutating or repairing it. */
export function isValidMagicGatePlacement(
  value: unknown,
): value is MagicGatePlacement {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const candidate = value as Record<string, unknown>;
  if (!Array.isArray(candidate.cell) || candidate.cell.length !== 2)
    return false;
  const [row, column] = candidate.cell;
  if (!Number.isInteger(row) || !Number.isInteger(column)) return false;
  return magicGateEligibleCells().some(([r, c]) => r === row && c === column);
}

/**
 * Move the gate after it swallows a pawn. The current cell and the pawn's new
 * cell are hard exclusions. Occupied cells and existing magic markers are
 * preferred exclusions so the gate remains easy to read, then relaxed only as
 * a defensive fallback; every returned cell is still a valid gate cell and is
 * never the pawn's destination.
 */
export function relocateMagicGate(
  current: MagicGatePlacement,
  pieces: readonly Piece[],
  pawnDestination: readonly [number, number] | null,
  magicItems: readonly { cell: readonly [number, number] }[] = [],
): MagicGatePlacement {
  const hardBlocked = new Set<string>([magicGateCellKey(current.cell)]);
  if (pawnDestination) hardBlocked.add(magicGateCellKey(pawnDestination));

  const softlyBlocked = new Set<string>();
  for (const piece of pieces) {
    if (piece.relPos < 0 || piece.relPos >= FINISHED_POS) continue;
    const grid = getGridPos(piece.player, piece.relPos);
    if (grid) softlyBlocked.add(magicGateCellKey(grid));
  }
  for (const item of magicItems) softlyBlocked.add(magicGateCellKey(item.cell));

  const eligible = magicGateEligibleCells();
  const preferred = eligible.filter((cell) => {
    const key = magicGateCellKey(cell);
    return !hardBlocked.has(key) && !softlyBlocked.has(key);
  });
  const fallback = eligible.filter(
    (cell) => !hardBlocked.has(magicGateCellKey(cell)),
  );
  const candidates = preferred.length > 0 ? preferred : fallback;

  // The board has substantially more eligible gate cells than it can hold
  // pawns/items, but retain a valid defensive fallback for malformed/extended
  // future states rather than ever returning an invalid or occupied destination.
  const cell =
    candidates[Math.floor(Math.random() * candidates.length)] ??
    eligible.find(
      (candidate) => !hardBlocked.has(magicGateCellKey(candidate)),
    ) ??
    eligible[0] ??
    MAGIC_GATE_INITIAL_CELL;

  return { cell: [cell[0], cell[1]] as [number, number] };
}
