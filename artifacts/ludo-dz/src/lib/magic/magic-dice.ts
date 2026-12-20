import { MAIN_PATH, PLAYER_STARTS, SAFE_SET, TRACK_SIZE, getGridPos } from '../ludo-engine';
import { magicGateCellKey, magicGateEligibleCells } from './magic-gate';

export type MagicDieKind = 'normal' | 'red';
export type MagicDieFace = 1 | 2 | 3 | 4 | 5 | 6;

/** A magic marker's board location, stored as the board's [row, column]. */
export interface MagicDiePlacement {
  kind: MagicDieKind;
  cell: readonly [number, number];
  face?: MagicDieFace;
}

/**
 * A pending magic forced move (Magic Mode step 4A normal / 4B red). Lives inside
 * `GameState` so it is saved/resumed automatically and carried by every
 * pause/re-commit path; cleared in the very commit that resolves the move,
 * which is also what makes the forced execution fire exactly once.
 */
export interface MagicForcedMove {
  /** The pawn that must make the forced move, as "player:index". */
  pawnId: string;
  kind: 'normal' | 'red';
  /** The value N the reveal showed — the exact number of forced steps. */
  value: number;
  /** The owning player number (the mover). */
  mover: number;
  /**
   * How many magic-die triggers have occurred in this continuous chain
   * (1 = the first trigger, from an ordinary move). Used only to guarantee
   * the chain is finite: once the cap is reached no further die trigger is
   * minted. Absent in old saves (treated as 1 when a pending move exists).
   */
  chain?: number;
}

/**
 * Hard cap on consecutive magic-die triggers in one turn's active chain. The
 * pending forced move carries the count so a resumed chain keeps the same cap.
 */
export const MAX_MAGIC_CHAIN = 4;

/**
 * The shared eligibility rule for a magic marker's board cell: every regular
 * track cell that is neither a safe square nor a player start. It is shared
 * with the teleport gate so all board magic items use one placement rule.
 */
export function magicDieEligibleCells(): readonly (readonly [number, number])[] {
  return magicGateEligibleCells();
}

/**
 * Which marker kind (if any) a pawn's resolved position sits on.
 * Pure geometry: the pawn's committed relPos is mapped to a grid cell by the
 * engine, then matched against the markers' cells. Home base (-1), home column,
 * and finished pieces can never sit on a marker, so they simply miss.
 */
export function magicKindAtRelPos(
  placements: readonly MagicDiePlacement[] | undefined,
  player: number,
  relPos: number,
): MagicDieKind | null {
  if (!placements || placements.length === 0) return null;
  if (relPos < 0 || relPos >= TRACK_SIZE) return null; // base / column / finish
  const grid = getGridPos(player, relPos);
  if (!grid) return null;
  const key = `${grid[0]},${grid[1]}`;
  for (const placement of placements) {
    if (`${placement.cell[0]},${placement.cell[1]}` === key) return placement.kind;
  }
  return null;
}

/** The result is picked ONCE per trigger; always a real die value. */
export function rollMagicDieValue(): MagicDieFace {
  return (Math.floor(Math.random() * 6) + 1) as MagicDieFace;
}

/**
 * Pick two distinct regular track cells for a new Magic Mode game (or to repair
 * a missing-dice save). `blockedCells` must include the gate cell and any
 * pawn-occupied cells so a marker never starts on a pawn, the gate, or the
 * other marker.
 */
export function createMagicDicePlacements(
  blockedCells: readonly (readonly [number, number])[] = [],
  reservedCell?: readonly [number, number],
): readonly MagicDiePlacement[] {
  const blocked = new Set(blockedCells.map(magicGateCellKey));
  const eligible = reservedCell
    ? magicDieEligibleCells().filter(cell => magicGateCellKey(cell) !== magicGateCellKey(reservedCell))
    : magicDieEligibleCells();
  const free = eligible.filter(cell => !blocked.has(magicGateCellKey(cell)));
  // Hard rule: never place on a blocked cell (gate / pawn / item).
  // Defensive fallback (should never happen on a real board): relax only when
  // there are literally not two free cells left, keeping the gate out first.
  const source = free.length >= 2
    ? [...free]
    : (() => {
        const gateKey = blockedCells.length > 0 ? magicGateCellKey(blockedCells[0]) : null;
        const withoutGate = gateKey
          ? eligible.filter(c => magicGateCellKey(c) !== gateKey)
          : [...eligible];
        return withoutGate.length >= 2 ? withoutGate : [...eligible];
      })();
  const normalIndex = Math.floor(Math.random() * source.length);
  const [normalCell] = source.splice(normalIndex, 1);
  const redIndex = Math.floor(Math.random() * source.length);
  const [redCell] = source.splice(redIndex, 1);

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
