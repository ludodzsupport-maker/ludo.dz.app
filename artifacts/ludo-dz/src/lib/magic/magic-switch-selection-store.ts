// ─── Magic Switch — Step 3 selection store (isolated, tiny, no swapping) ─────
//
// One selection session at a time, owned OUTSIDE React so the hold phase keeps
// animating on MotionValues without a single React commit per frame:
//
//   begin()  → opens the session (eligibility is already computed by the pure
//              module); the caller arms deadlines through scheduleSelectionTimer.
//   awaitMagicSwitchChoice() → the awaitable choice. It settles exactly once:
//              with the chosen pawn id, or null for "no target" / abort /
//              supersession. Step 4 reads that resolved target and performs
//              the swap — nothing here has to be restructured for it.
//
// Pause model (deliberate): the brief says a hidden tab, a background app or an
// open settings sheet must NOT let a player dodge the swap, so pause() is not
// cancel(). Every timer keeps its remaining time and is re-armed on resume();
// decisions are refused while paused. Only abort() (leave / restart / unmount /
// pagehide) drops a session.
const listeners = new Set<() => void>();

interface PendingTimer {
  handle: number | null;
  dueAt: number;
  remainingMs: number;
  callback: () => void;
}

interface SelectionSession {
  id: number;
  moverPlayer: number;
  moverIndex: number;
  humanChoice: boolean;
  targets: readonly MagicSwitchSelectionTarget[];
  resolvers: Array<(pid: string | null) => void>;
  decided: boolean;
  paused: boolean;
  timers: Set<PendingTimer>;
}

const EMPTY_TARGETS: readonly MagicSwitchSelectionTarget[] = Object.freeze([]);

/**
 * One highlighted pawn, positioned in the board's own 15 × 15 unit space.
 * Frozen and shared with the render tree, so starting a selection costs one
 * commit and zero per-frame work.
 */
export interface MagicSwitchSelectionTarget {
  pid: string;
  player: number;
  index: number;
  x: number;
  y: number;
  cell: readonly [number, number];
}

export interface MagicSwitchSelectionSnapshot {
  active: boolean;
  paused: boolean;
  sessionId: number;
  targets: readonly MagicSwitchSelectionTarget[];
  /**
   * True only when the player must tap: the tap layer exists for a human
   * choice and never for a computer one. The field rings themselves show for
   * both modes — they mark WHICH pawns are targets, not who may tap them.
   */
  humanChoice: boolean;
}

let session: SelectionSession | null = null;
let sessionSequence = 0;
let snapshot: MagicSwitchSelectionSnapshot = {
  active: false,
  paused: false,
  sessionId: 0,
  targets: EMPTY_TARGETS,
  humanChoice: false,
};

function emit(): void {
  const next: MagicSwitchSelectionSnapshot = {
    active: session !== null,
    paused: session?.paused === true,
    sessionId: session?.id ?? 0,
    targets: session?.targets ?? EMPTY_TARGETS,
    humanChoice: session?.humanChoice === true,
  };
  if (
    next.active === snapshot.active &&
    next.paused === snapshot.paused &&
    next.sessionId === snapshot.sessionId &&
    next.targets === snapshot.targets &&
    next.humanChoice === snapshot.humanChoice
  ) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) listener();
}

/** Stable primitive snapshot, safe for useSyncExternalStore. */
export function getMagicSwitchSelectionStoreSnapshot(): typeof snapshot {
  return snapshot;
}

export function subscribeMagicSwitchSelectionStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ─── Timer helpers ───────────────────────────────────────────────────────────

function disarmTimer(timer: PendingTimer): void {
  if (timer.handle !== null) window.clearTimeout(timer.handle);
  timer.handle = null;
}

function armTimer(timer: PendingTimer, remainingMs: number): void {
  timer.remainingMs = Math.max(0, remainingMs);
  timer.dueAt = performance.now() + timer.remainingMs;
  timer.handle = window.setTimeout(() => {
    timer.handle = null;
    timer.callback();
  }, timer.remainingMs);
}

function clearAllTimers(target: SelectionSession): void {
  for (const timer of target.timers) disarmTimer(timer);
  target.timers.clear();
}

// ─── Test-only timing bridge (same gate as the existing Switch timing) ───────
const TEST_TIMING_ENABLED = import.meta.env.VITE_MAGIC_SWITCH_TEST === "1";
export const MAGIC_SWITCH_SELECTION_TIMING_ENABLED = TEST_TIMING_ENABLED;

export function emitSelectionTiming(event: string, extra: Record<string, unknown> = {}): void {
  if (!TEST_TIMING_ENABLED || typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("magic-switch-selection-timing", {
      detail: { event, at: performance.now(), ...extra },
    }),
  );
}

// ─── Session lifecycle ───────────────────────────────────────────────────────

/** Open a fresh session, superseding any previous one (which resolves null). */
export function beginMagicSwitchSelection(args: {
  moverPlayer: number;
  moverIndex: number;
  humanChoice: boolean;
  targets: readonly MagicSwitchSelectionTarget[];
}): number {
  abortMagicSwitchSelection();
  session = {
    id: ++sessionSequence,
    moverPlayer: args.moverPlayer,
    moverIndex: args.moverIndex,
    humanChoice: args.humanChoice,
    targets: Object.freeze(args.targets.map((target) => Object.freeze({ ...target }))),
    resolvers: [],
    decided: false,
    paused: false,
    timers: new Set(),
  };
  emit();
  emitSelectionTiming("begin", {
    sessionId: session.id,
    moverPlayer: session.moverPlayer,
    moverIndex: session.moverIndex,
    eligible: session.targets.map((target) => target.pid),
  });
  return session.id;
}

/** Session id used to reject stale callbacks; null when idle. */
export function currentMagicSwitchSelectionId(): number | null {
  return session?.id ?? null;
}

export function isMagicSwitchSelectionActive(): boolean {
  return session !== null;
}

export function isMagicSwitchSelectionPaused(): boolean {
  return session?.paused === true;
}

export function getMagicSwitchEligiblePids(): readonly string[] {
  return session?.targets.map((target) => target.pid) ?? [];
}

/**
 * The awaitable choice. Settles exactly once with the chosen pawn id or null.
 * A second waiter on the same session resolves null immediately, which keeps
 * every path deadlock-free even if a caller misuses this.
 */
export function awaitMagicSwitchChoice(): Promise<string | null> {
  const target = session;
  if (!target || target.decided) return Promise.resolve(null);
  return new Promise<string | null>((resolve) => {
    target.resolvers.push(resolve);
  });
}

/** Settle every waiter of a session exactly once. */
function settle(target: SelectionSession, pid: string | null): void {
  const waiters = target.resolvers;
  target.resolvers = [];
  for (const resolve of waiters) resolve(pid);
}

/** Arm a session deadline. Returns its cancel function. */
export function scheduleSelectionTimer(
  durationMs: number,
  callback: () => void,
  sessionId: number,
): () => void {
  const target = session;
  if (!target || target.id !== sessionId || target.decided) return () => {};
  const timer: PendingTimer = {
    handle: null,
    dueAt: 0,
    remainingMs: Math.max(0, durationMs),
    callback: () => {
      if (session !== target || target.decided || target.paused) return;
      target.timers.delete(timer);
      callback();
    },
  };
  target.timers.add(timer);
  if (!target.paused) armTimer(timer, timer.remainingMs);
  return () => {
    if (!target.timers.delete(timer)) return;
    disarmTimer(timer);
  };
}

/**
 * The single decision point. Refuses unknown pids, any second decision, and any
 * decision while paused. Returns true only when this call settled the choice.
 */
export function decideMagicSwitchSelection(pid: string, source: string): boolean {
  const target = session;
  if (!target || target.decided || target.paused) return false;
  if (!target.targets.some((candidate) => candidate.pid === pid)) return false;
  target.decided = true;
  clearAllTimers(target);
  emitSelectionTiming("decided", { sessionId: target.id, pid, source });
  settle(target, pid);
  return true;
}

/** Settle a session's waiter with "no target" (used when nothing is eligible). */
export function completeMagicSwitchSelectionAsNone(): void {
  const target = session;
  if (!target || target.decided) return;
  target.decided = true;
  clearAllTimers(target);
  settle(target, null);
}

/** Freeze every deadline and refuse decisions; remaining time is preserved. */
export function pauseMagicSwitchSelection(): void {
  const target = session;
  if (!target || target.paused) return;
  target.paused = true;
  for (const timer of target.timers) {
    if (timer.handle === null) continue;
    disarmTimer(timer);
    timer.remainingMs = Math.max(0, timer.dueAt - performance.now());
  }
  emit();
  emitSelectionTiming("pause", { sessionId: target.id });
}

/** Re-arm every paused deadline with its preserved remaining time. */
export function resumeMagicSwitchSelection(): void {
  const target = session;
  if (!target || !target.paused) return;
  target.paused = false;
  for (const timer of target.timers) {
    if (timer.handle !== null) continue;
    armTimer(timer, timer.remainingMs);
  }
  emit();
  emitSelectionTiming("resume", { sessionId: target.id });
}

/**
 * Hard end (leave / restart / unmount / pagehide). Clears timers, drops the
 * session and resolves any waiter with null. Idempotent.
 */
export function abortMagicSwitchSelection(): void {
  const target = session;
  if (!target) return;
  clearAllTimers(target);
  target.decided = true;
  session = null;
  emit();
  emitSelectionTiming("abort", { sessionId: target.id });
  settle(target, null);
}

/** Close an already-decided session (after its target was consumed). */
export function endMagicSwitchSelection(): void {
  const target = session;
  if (!target) return;
  clearAllTimers(target);
  session = null;
  emit();
}
