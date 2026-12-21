// ─── Spider silk shot — controller (cadence, guard, cancel) ──────────────────
//
// Visual-only. Owns WHEN the Spider shoots, never WHAT the game does:
//   • cadence — after every MAGIC_SILK_CYCLES completed player cycles (one
//     cycle = every player in play has finished one turn, so a full round).
//     A turn counts when the COMMITTED active player changes: an extra roll on
//     a 6 keeps the same player and is not a new turn, while a move end, an
//     auto-pass and a three-six forfeit all advance the turn and all count.
//     The counter is driven by the committed GameState, never by a timer.
//   • target — the deterministic choice supplied by the screen (nearest pawn
//     on the shared main track, never RNG), built from the LIVE committed
//     board at the moment the shot starts; when there is none the shot is
//     skipped silently and the cadence restarts.
//   • guard — one live run at a time, identified by an incrementing id; a
//     late `onDone` from an older run can never clear a newer one.
//   • cancel — a live shot yields immediately (overlay unmounts, resting
//     marker returns) when a new move takes over the board or on
//     exit-confirm / app hidden / winner / restart / back (unmount) / tool
//     disabled. A DUE shot waits through rolls and moves until the board is
//     idle again, and is only dropped by those hard cancels.
//
// The hook itself is inert when `enabled` is false: it never schedules, never
// reads the clock and never renders anything.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameState } from '../../lib/ludo-engine';
import type { MagicSpiderSilkRun } from './MagicSpiderSilkOverlay';

/** Completed full player cycles between two shots. */
export const MAGIC_SILK_CYCLES = 3;

export interface UseMagicSpiderSilkOptions {
  /** Magic Mode's Spider tool is on and the board is allowed to animate. */
  enabled: boolean;
  spiderCell: readonly [number, number] | null;
  /** Number of players in play (playerSlots.length) — one cycle = this many turns. */
  playerCount: number;
  /**
   * Build the run for a committed state, or null when no valid target exists
   * (the shot is then skipped silently).
   */
  buildRun: (
    state: GameState,
    spiderCell: readonly [number, number],
  ) => Omit<MagicSpiderSilkRun, 'id'> | null;
  /** Any change cancels the live shot and drops the pending one. */
  cancelKey: unknown;
}

export interface MagicSpiderSilkController {
  /** The run currently mounted, or null between shots. */
  active: MagicSpiderSilkRun | null;
  /** A shot is due once the board is idle. */
  pending: boolean;
  /** Count a committed turn handover (the committed state, player before it). */
  noteTurnHandover: (nextState: GameState, prevActivePlayer: number) => void;
  /** Start the due shot now against the live board, if free (no-op otherwise). */
  flushShot: (state: GameState) => void;
  /** Cancel the live shot and drop any pending one (hard cancel). */
  cancel: () => void;
  /** A new move owns the visual layer: yield a live shot, keep a due one. */
  yieldToMove: () => void;
  /** Cancel and restart the cadence from zero (new match / restart). */
  reset: () => void;
  /** Overlay completion callback; ignores stale ids. */
  onDone: (id: number) => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useMagicSpiderSilk({
  enabled,
  spiderCell,
  playerCount,
  buildRun,
  cancelKey,
}: UseMagicSpiderSilkOptions): MagicSpiderSilkController {
  const [active, setActive] = useState<MagicSpiderSilkRun | null>(null);
  const [pending, setPending] = useState(false);

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const spiderCellRef = useRef(spiderCell);
  spiderCellRef.current = spiderCell;
  const buildRunRef = useRef(buildRun);
  buildRunRef.current = buildRun;

  const activeRef = useRef<MagicSpiderSilkRun | null>(null);
  const runIdRef = useRef(0);
  const completedTurnsRef = useRef(0);
  const pendingRef = useRef(false);
  const cycleLength = Math.max(1, playerCount) * MAGIC_SILK_CYCLES;

  const clearActive = useCallback(() => {
    activeRef.current = null;
    setActive(null);
  }, []);

  const cancel = useCallback(() => {
    pendingRef.current = false;
    setPending(false);
    if (activeRef.current !== null) clearActive();
  }, [clearActive]);

  // A launched shot is committed to its selected pawn identity. Ordinary pawn
  // movement no longer cancels it: impact resolves against that identity's live
  // position in GameBoardScreen. Hard interruptions still use cancel().
  const yieldToMove = useCallback(() => {}, []);

  const reset = useCallback(() => {
    completedTurnsRef.current = 0;
    cancel();
  }, [cancel]);

  const onDone = useCallback((id: number) => {
    if (activeRef.current?.id !== id) return;
    clearActive();
  }, [clearActive]);

  const noteTurnHandover = useCallback((nextState: GameState, prevActivePlayer: number) => {
    if (!enabledRef.current) return;
    // An extra roll on a 6 keeps the same active player: not a new turn.
    if (nextState.activePlayer === prevActivePlayer) return;
    completedTurnsRef.current += 1;
    if (completedTurnsRef.current < cycleLength) return;
    // The cadence fires once; whatever happens next (a skip, a cancel or a
    // shot) restarts the count.
    completedTurnsRef.current = 0;
    pendingRef.current = true;
    setPending(true);
  }, [cycleLength]);

  /**
   * Build + mount the run from the live committed board. `state` is read by
   * the caller through a ref so no stale snapshot is ever captured.
   */
  const flushShot = useCallback((state: GameState) => {
    if (!pendingRef.current) return;
    pendingRef.current = false;
    setPending(false);
    if (!enabledRef.current) return;
    if (state.winner !== null) return;
    const cell = spiderCellRef.current;
    if (!cell) return;
    // One shot at a time: a live run is never replaced.
    if (activeRef.current !== null) return;
    const run = buildRunRef.current(state, cell);
    // No valid target → skip silently (the cadence already restarted).
    if (!run) return;
    const id = ++runIdRef.current;
    const next: MagicSpiderSilkRun = { ...run, id };
    activeRef.current = next;
    setActive(next);
  }, []);

  // Hard cancels: any change of the key (restart, winner, exit-confirm, hidden
  // app) tears the shot down at once; a disabled tool never keeps one alive.
  useEffect(() => {
    cancel();
  }, [cancelKey, enabled, cancel]);

  // The shot never outlives the screen.
  useEffect(() => () => {
    activeRef.current = null;
    pendingRef.current = false;
  }, []);

  return { active, pending, noteTurnHandover, flushShot, cancel, yieldToMove, reset, onDone };
}

export { prefersReducedMotion as magicSilkPrefersReducedMotion };
