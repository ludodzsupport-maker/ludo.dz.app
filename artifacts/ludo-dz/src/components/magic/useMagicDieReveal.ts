// ─── useMagicDieReveal — the ONLY Magic Mode hook-in surface ─────────────────
//
// Trigger + lifecycle for the magic die reveal. Game code calls
// `triggerMagicReveal(pawnId, landedRelPos, guardId)` at the two points where
// a pawn's move resolves (the immediate zero-step commit and the final hop),
// with the move's own sequence as the guard id. This hook decides whether that
// moment deserves a reveal, plays it once, and nothing else.
//
// TRIGGER RULES
//   • magicMode OFF  → the guard exits on its first line; no refs are touched,
//                      no state is set, no DOM is added. Byte-for-byte inert.
//   • only a move that ENDS on a magic marker cell triggers (the pawn's final
//     relPos is resolved through the engine's own getGridPos and compared with
//     the marker cells) — passing through a marker mid-move never does.
//   • zero-step moves still resolve through the same check: nothing hops, so
//     the only zero-step outcome is a pawn appearing on its own start cell,
//     never a marker.
//   • both die kinds trigger identically.
//   • one guard id per move (the caller's move sequence): the same move can
//     never reveal twice, which also makes React StrictMode's double-invoked
//     effects harmless.
//   • one reveal at a time: a second trigger is ignored while one is alive.
//
// LIFECYCLE
//   • mounted only for the reveal's lifetime — the overlay is dropped from the
//     tree the moment the exit finishes.
//   • non-blocking: play() returns a Promise the next step can await, but the
//     trigger itself is fire-and-forget, so game flow never waits on it.
import { useCallback, useEffect, useRef, useState } from "react";
import * as E from "../../lib/ludo-engine";
import type {
  MagicDieKind,
  MagicDiePlacement,
} from "../../lib/magic/magic-dice";
import { rollMagicDieValue } from "./MagicDieRevealOverlay";

export interface MagicDieRevealState {
  /** Unique per reveal — keys the overlay so each run mounts fresh. */
  id: number;
  /** Guard id of the move that owns this reveal. */
  guardId: string;
  kind: MagicDieKind;
  value: 1 | 2 | 3 | 4 | 5 | 6;
  cell: readonly [number, number];
  pawnId: string;
}

export type MagicDieResolvedHandler = (
  kind: MagicDieKind,
  value: number,
  pawnId: string,
) => void;

export interface UseMagicDieRevealOptions {
  /** Magic Mode flag from the game config. OFF → this hook is completely inert. */
  magicMode: boolean;
  /**
   * The magic markers of the CURRENT match. Read at trigger time through a
   * ref, so a reveal that fires between a marker placement and its committed
   * state still sees the right cells.
   */
  placements: readonly MagicDiePlacement[] | undefined;
  /**
   * Stub for the next step. Called once per reveal as soon as the value is
   * picked (the trigger moment). It does NOTHING today by design — the reveal
   * is visual-only, and no game rule may read the result yet.
   */
  onMagicDieResolved?: MagicDieResolvedHandler;
}

export interface MagicDieRevealController {
  /** Latest reveal, or null while none is mounted. Only one at a time. */
  active: MagicDieRevealState | null;
  /**
   * Open the reveal for a pawn whose move just ended on `landedRelPos`,
   * owned by move `guardId`. Fire-and-forget: the game never awaits it.
   */
  triggerMagicReveal: (
    pawnId: string,
    landedRelPos: number,
    guardId: string,
  ) => void;
  /** The overlay reached EXIT start — resolves the current play() Promise. */
  onSettled: () => void;
  /** The overlay finished exiting — it is dropped from the tree here. */
  onDone: () => void;
  /** The latest play() Promise, exposed so the next step can await a reveal. */
  playPromiseRef: React.MutableRefObject<Promise<void> | null>;
}

/** Grid key for a cell, in the board's [row, col] form. */
function cellKey(row: number, col: number): string {
  return `${row},${col}`;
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
  if (relPos < 0 || relPos >= E.TRACK_SIZE) return null; // base / column / finish
  const grid = E.getGridPos(player, relPos);
  if (!grid) return null;
  const key = cellKey(grid[0], grid[1]);
  for (const placement of placements) {
    if (cellKey(placement.cell[0], placement.cell[1]) === key)
      return placement.kind;
  }
  return null;
}

export function useMagicDieReveal({
  magicMode,
  placements,
  onMagicDieResolved,
}: UseMagicDieRevealOptions): MagicDieRevealController {
  const [active, setActive] = useState<MagicDieRevealState | null>(null);

  // Refs keep the trigger callback stable AND current, so the single hook-in
  // line in game code never becomes stale and never re-creates a closure mid-move.
  const placementsRef = useRef(placements);
  placementsRef.current = placements;
  const resolvedHandlerRef = useRef(onMagicDieResolved);
  resolvedHandlerRef.current = onMagicDieResolved;

  /**
   * Guard id of the move whose reveal is currently mounted (null between
   * reveals). One id per move: re-triggering while it is set is ignored — by
   * the loser of a StrictMode double-invoke, a re-render, a resume or a
   * duplicate callback alike — and a triggered move can never reveal twice.
   */
  const liveGuardRef = useRef<string | null>(null);
  /** The reveal currently mounted; a second trigger is ignored while set. */
  const liveRef = useRef<MagicDieRevealState | null>(null);
  const revealIdRef = useRef(0);
  const playPromiseRef = useRef<Promise<void> | null>(null);
  const settleRef = useRef<(() => void) | null>(null);
  /** Unmount guard — timers/promises must not touch state after unmount. */
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const triggerMagicReveal = useCallback(
    (pawnId: string, landedRelPos: number, guardId: string) => {
      // ── Magic Mode OFF: nothing below this line can ever run. ───────────────
      if (!magicMode) return;

      // One reveal at a time (a second trigger is simply ignored), and one
      // reveal per move: the live guard id is this move's, so a duplicate call
      // for the same move is dropped by the same check. StrictMode-safe: the
      // guard clears only when the reveal unmounts, so the surviving instance's
      // replay is never blocked by the discarded one.
      if (liveRef.current || liveGuardRef.current === guardId) return;

      // Did the move END on a marker? (Passing through one never reaches here —
      // callers only invoke this at move resolution, with the final relPos.)
      const [playerRaw, indexRaw] = pawnId.split(":").map(Number);
      if (!Number.isInteger(playerRaw) || !Number.isInteger(indexRaw)) return;
      const kind = magicKindAtRelPos(
        placementsRef.current,
        playerRaw,
        landedRelPos,
      );
      if (!kind) return;

      const grid = E.getGridPos(playerRaw, landedRelPos)!;
      const placement = placementsRef.current!.find(
        (p) =>
          p.kind === kind && p.cell[0] === grid[0] && p.cell[1] === grid[1],
      );
      if (!placement) return;

      // The random result is picked exactly once, here, and handed to the visual.
      const value = rollMagicDieValue();
      const state: MagicDieRevealState = {
        id: ++revealIdRef.current,
        guardId,
        kind,
        value,
        cell: [placement.cell[0], placement.cell[1]],
        pawnId,
      };

      liveRef.current = state;
      liveGuardRef.current = guardId;
      playPromiseRef.current = new Promise<void>((resolve) => {
        settleRef.current = resolve;
      });
      // Stub hook for the next step: value in, nothing out. Visual-only today.
      resolvedHandlerRef.current?.(kind, value, pawnId);
      setActive(state);
    },
    [magicMode],
  );

  /** The overlay reports EXIT start — resolve play() for future callers. */
  const onSettled = useCallback(() => {
    settleRef.current?.();
    settleRef.current = null;
  }, []);

  /** The overlay finished its exit — drop it from the tree entirely. */
  const onDone = useCallback(() => {
    liveRef.current = null;
    liveGuardRef.current = null;
    settleRef.current?.();
    settleRef.current = null;
    if (aliveRef.current) setActive(null);
  }, []);

  return { active, triggerMagicReveal, onSettled, onDone, playPromiseRef };
}
