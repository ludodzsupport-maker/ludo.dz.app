import { MAIN_PATH, PLAYER_STARTS, SAFE_SET } from '../ludo-engine';

export type MagicDieKind = 'normal' | 'red';
export type MagicDieFace = 1 | 2 | 3 | 4 | 5 | 6;

/** A magic marker's board location, stored as the board's [row, column]. */
export interface MagicDiePlacement {
  kind: MagicDieKind;
  cell: readonly [number, number];
  face?: MagicDieFace;
}

/** Pick two distinct regular track cells; invoked only for a new Magic Mode game. */
export function createMagicDicePlacements(): readonly MagicDiePlacement[] {
  const remaining = MAIN_PATH.filter((_, index) =>
    !SAFE_SET.has(index) && !(PLAYER_STARTS as readonly number[]).includes(index),
  );
  const normalIndex = Math.floor(Math.random() * remaining.length);
  const [normalCell] = remaining.splice(normalIndex, 1);
  const redIndex = Math.floor(Math.random() * remaining.length);
  const [redCell] = remaining.splice(redIndex, 1);

  return [
    { kind: 'normal', cell: [normalCell[0], normalCell[1]], face: (Math.floor(Math.random() * 6) + 1) as MagicDieFace },
    { kind: 'red', cell: [redCell[0], redCell[1]], face: (Math.floor(Math.random() * 6) + 1) as MagicDieFace },
  ];
}

/** Optional saved-state field: validate only when it exists, preserving old saves. */
export function isValidMagicDicePlacements(value: unknown): value is readonly MagicDiePlacement[] {
  if (value === undefined) return true;
  if (!Array.isArray(value) || value.length !== 2) return false;

  const seen = new Set<string>();
  const kinds = new Set<string>();
  for (const placement of value) {
    if (typeof placement !== 'object' || placement === null || Array.isArray(placement)) return false;
    const candidate = placement as Record<string, unknown>;
    if (candidate.kind !== 'normal' && candidate.kind !== 'red') return false;
    if (candidate.face !== undefined && (typeof candidate.face !== 'number' || !Number.isInteger(candidate.face) || candidate.face < 1 || candidate.face > 6)) return false;
    if (!Array.isArray(candidate.cell) || candidate.cell.length !== 2) return false;
    const [row, column] = candidate.cell;
    if (!Number.isInteger(row) || !Number.isInteger(column)) return false;

    const pathIndex = MAIN_PATH.findIndex(([r, c]) => r === row && c === column);
    if (pathIndex < 0 || SAFE_SET.has(pathIndex) || (PLAYER_STARTS as readonly number[]).includes(pathIndex)) return false;

    const key = `${row},${column}`;
    if (seen.has(key) || kinds.has(candidate.kind)) return false;
    seen.add(key);
    kinds.add(candidate.kind);
  }
  return kinds.has('normal') && kinds.has('red');
}
