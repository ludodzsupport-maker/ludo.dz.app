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

/**
 * Create a gate placement for a game that already has pieces (e.g. resume
 * repair of an old save missing the gate). Prefers the canonical initial cell
 * when it is free; otherwise picks any eligible cell that is not occupied by a
 * pawn or another magic item. Never places on a pawn or another magic marker.
 */
export function createMagicGatePlacementSafe(
  pieces: readonly Piece[],
  magicItems: readonly { cell: readonly [number, number] }[] = [],
  reservedCell?: readonly [number, number],
): MagicGatePlacement {
  const initial = createMagicGatePlacement();
  const blocked = new Set<string>();
  for (const piece of pieces) {
    if (piece.relPos < 0 || piece.relPos >= FINISHED_POS) continue;
    const grid = getGridPos(piece.player, piece.relPos);
    if (grid) blocked.add(magicGateCellKey(grid));
  }
  for (const item of magicItems) blocked.add(magicGateCellKey(item.cell));
  if (reservedCell) blocked.add(magicGateCellKey(reservedCell));
  if (!blocked.has(magicGateCellKey(initial.cell))) return initial;
  const free = magicGateEligibleCells().filter(c => !blocked.has(magicGateCellKey(c)));
  const pick = free.length > 0 ? free[Math.floor(Math.random() * free.length)]
    : reservedCell && magicGateCellKey(initial.cell) === magicGateCellKey(reservedCell)
      ? magicGateEligibleCells().find(cell => magicGateCellKey(cell) !== magicGateCellKey(reservedCell))!
      : initial.cell;
  return { cell: [pick[0], pick[1]] as [number, number] };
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
 * Move the gate after it swallows a pawn. The new cell must never hold a pawn,
 * the gate's current cell, the teleported pawn's destination, or another magic
 * die marker. If the board is pathologically full (practically impossible: 44
 * eligible cells vs at most 16 pawns + 2 dice + 1 gate) the gate stays on its
 * current, now-empty cell rather than overlapping a pawn or a magic item.
 */
export function relocateMagicGate(
  current: MagicGatePlacement,
  pieces: readonly Piece[],
  pawnDestination: readonly [number, number] | null,
  magicItems: readonly { cell: readonly [number, number] }[] = [],
  reservedCell?: readonly [number, number],
): MagicGatePlacement {
  const currentKey = magicGateCellKey(current.cell);
  const destinationKey = pawnDestination ? magicGateCellKey(pawnDestination) : null;

  const occupiedPawnCells = new Set<string>();
  for (const piece of pieces) {
    if (piece.relPos < 0 || piece.relPos >= FINISHED_POS) continue;
    const grid = getGridPos(piece.player, piece.relPos);
    if (grid) occupiedPawnCells.add(magicGateCellKey(grid));
  }
  const occupiedItemCells = new Set<string>();
  for (const item of magicItems) occupiedItemCells.add(magicGateCellKey(item.cell));

  const eligible = reservedCell
    ? magicGateEligibleCells().filter(cell => magicGateCellKey(cell) !== magicGateCellKey(reservedCell))
    : magicGateEligibleCells();
  const isFreeOfPawnsAndItems = (key: string) =>
    !occupiedPawnCells.has(key) && !occupiedItemCells.has(key);

  // Hard rule: no pawn, no other magic item, not the pawn destination, not the
  // gate's own current cell.
  const preferred = eligible.filter((cell) => {
    const key = magicGateCellKey(cell);
    return key !== currentKey && key !== destinationKey && isFreeOfPawnsAndItems(key);
  });

  // Safe fallback: keep "no pawn / no magic item / no destination" and only
  // relax "must move away from the current cell" (the current cell is empty
  // once the pawn has been teleported away).
  const stayPutSafe = eligible.filter((cell) => {
    const key = magicGateCellKey(cell);
    return key !== destinationKey && isFreeOfPawnsAndItems(key);
  });

  // Absolute last resort (should be unreachable in real play): never overlap the
  // teleported pawn's destination.
  const notDestination = eligible.filter(
    (cell) => magicGateCellKey(cell) !== destinationKey,
  );

  const candidates =
    preferred.length > 0
      ? preferred
      : stayPutSafe.length > 0
        ? stayPutSafe
        : notDestination.length > 0
          ? notDestination
          : eligible;

  const cell = candidates[Math.floor(Math.random() * candidates.length)] ?? current.cell;
  return { cell: [cell[0], cell[1]] as [number, number] };
}
