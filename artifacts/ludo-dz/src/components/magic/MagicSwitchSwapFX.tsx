import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";
import "./magic-switch-swap.css";
import {
  MAGIC_SWITCH_SWAP_CONFIG,
  scaleSwapMs,
} from "../../lib/magic/magic-switch-swap-config";

/** The cyan family shared by the Switch marker and the Teleport Gate. */
const SWAP_CYAN = "#65F5EA";
const SWAP_INNER = "#EAFFFD";

/** One swap run. Motion only — it never carries or produces game state. */
export interface MagicSwitchSwapRun {
  id: number;
  moverPid: string;
  targetPid: string;
  /** Where the flash is centred, board units: the midpoint of the exchange. */
  centre: readonly [number, number];
  timeScale: number;
}

export interface MagicSwitchSwapFXHandle {
  start: (run: Omit<MagicSwitchSwapRun, "timeScale">, timeScale: number) => void;
  cancel: () => void;
}

interface Props {
  /**
   * The board's per-pawn lift channel (the same control Step 2/3 hover uses).
   * Writing to it moves a pawn without any React render.
   */
  liftPawn: (
    pid: string,
    y: number,
    scale: number,
    durationMs: number,
    ease?: readonly [number, number, number, number],
  ) => void;
  /** Fires ONCE, at the flash peak — the single state-commit instant. */
  onExchange: (id: number) => void;
  /** Fires once the lower completes and both pawns rest on the board. */
  onDone: (id: number) => void;
  /** Exit-confirm modal: freeze the choreography where it is. */
  paused?: boolean;
}

/**
 * The swap effect layer.
 *
 * Owns no game state and commits nothing: it animates the two pawns and a cyan
 * flash, reports `onExchange` at the exact frame the exchange becomes visible,
 * and `onDone` when the choreography is over. Everything it touches is an SVG
 * transform/opacity on two nodes plus the pawns' own lift controls, so a
 * running swap costs zero GameBoardScreen renders.
 */
const MagicSwitchSwapFX = forwardRef<MagicSwitchSwapFXHandle, Props>(
  function MagicSwitchSwapFX({ liftPawn, onExchange, onDone, paused = false }, ref) {
    const reduced = useReducedMotion();
    const overlayRef = useRef<SVGGElement | null>(null);
    const coreRef = useRef<SVGCircleElement | null>(null);
    const shockRef = useRef<SVGCircleElement | null>(null);
    const runRef = useRef<MagicSwitchSwapRun | null>(null);
    const timersRef = useRef<number[]>([]);
    const cancelledRef = useRef(false);

    // Latest-value refs: a run is a pure imperative call, so no prop change is
    // needed to start one and no closure can go stale.
    const liftRef = useRef(liftPawn);
    const exchangeRef = useRef(onExchange);
    const doneRef = useRef(onDone);
    const pausedRef = useRef(paused);
    liftRef.current = liftPawn;
    exchangeRef.current = onExchange;
    doneRef.current = onDone;
    pausedRef.current = paused;
    /** Work that was due while paused, replayed when the pause lifts. */
    const heldRef = useRef<null | (() => void)>(null);
    const reducedRef = useRef(!!reduced);
    reducedRef.current = !!reduced;

    const clearTimers = () => {
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    };
    const after = (ms: number, fn: () => void) => {
      timersRef.current.push(window.setTimeout(() => {
        if (!cancelledRef.current) fn();
      }, ms));
    };
    const resetOverlay = () => {
      const overlay = overlayRef.current;
      const core = coreRef.current;
      const shock = shockRef.current;
      if (overlay) {
        overlay.style.opacity = "0";
        overlay.style.transition = "none";
      }
      if (core) {
        core.setAttribute("r", "0");
        core.style.opacity = "0";
      }
      if (shock) {
        shock.setAttribute("r", "0");
        shock.style.opacity = "0";
      }
    };

    useImperativeHandle(ref, () => ({
      cancel: () => {
        const run = runRef.current;
        if (!run) return;
        cancelledRef.current = true;
        clearTimers();
        // Put both pawns wherever their committed state says they are.
        liftRef.current(run.moverPid, 0, 1, 0);
        liftRef.current(run.targetPid, 0, 1, 0);
        resetOverlay();
        runRef.current = null;
      },
      start: (incoming, timeScale) => {
        // A new run owns the layer: stop the previous one first.
        const previous = runRef.current;
        if (previous) {
          clearTimers();
          liftRef.current(previous.moverPid, 0, 1, 0);
          liftRef.current(previous.targetPid, 0, 1, 0);
        }
        cancelledRef.current = false;
        clearTimers();
        resetOverlay();

        const run: MagicSwitchSwapRun = { ...incoming, timeScale };
        runRef.current = run;
        // The overlay lives in board units (the 15×15 viewBox), so the flash is
        // positioned with one transform write instead of a render.
        if (overlayRef.current) {
          overlayRef.current.style.transform =
            `translate(${run.centre[0]}px, ${run.centre[1]}px)`;
        }
        const profile = MAGIC_SWITCH_SWAP_CONFIG;
        const speed = Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1;
        const ms = (value: number) => scaleSwapMs(value, speed);

        // ── Reduced motion: a short cross-fade, no lifts, no burst. ────────
        if (reducedRef.current) {
          const overlay = overlayRef.current;
          if (overlay) {
            overlay.style.opacity = "1";
            overlay.style.transition = `opacity ${ms(profile.reducedFadeMs)}ms ease-out`;
          }
          after(ms(profile.reducedMs), () => {
            exchangeRef.current(run.id);
            if (overlay) overlay.style.opacity = "0";
          });
          after(ms(profile.reducedMs) + ms(profile.reducedFadeMs), () => {
            resetOverlay();
            runRef.current = null;
            doneRef.current(run.id);
          });
          return;
        }

        // ── Rise: both pawns lift on the mover's hover language, slower. ───
        const riseMs = ms(profile.riseMs);
        liftRef.current(run.moverPid, -profile.riseCells, profile.riseScale, riseMs, profile.riseEase);
        liftRef.current(run.targetPid, -profile.riseCells, profile.riseScale, riseMs, profile.riseEase);

        const beginExchange = () => {
          // ── Flash, with the exchange in the same frame as its peak. ─────
          const flashMs = ms(profile.flashMs);
          const core = coreRef.current;
          const shock = shockRef.current;
          const overlay = overlayRef.current;
          if (overlay) {
            overlay.style.opacity = "1";
            overlay.style.transition = "none";
          }
          if (core) {
            animate(0, 1, {
              duration: flashMs / 1000,
              ease: profile.flashEase as unknown as [number, number, number, number],
              onUpdate: (t) => {
                core.setAttribute("r", String(t * profile.flashRadiusCells));
                core.style.opacity = String(Math.max(0, 1 - t) * profile.flashOpacity);
              },
            });
          }
          if (shock) {
            animate(0, 1, {
              duration: ms(profile.shockMs) / 1000,
              ease: profile.flashEase as unknown as [number, number, number, number],
              onUpdate: (t) => {
                shock.setAttribute("r", String(t * profile.shockRadiusCells));
                shock.style.opacity = String(Math.max(0, 1 - t) * profile.shockOpacity);
              },
            });
          }
          exchangeRef.current(run.id);

          // ── Lower: both descend into their new cells, softly. ───────────
          after(flashMs, () => {
            const lowerMs = ms(profile.lowerMs);
            liftRef.current(run.moverPid, 0, 1, lowerMs, profile.lowerEase);
            liftRef.current(run.targetPid, 0, 1, lowerMs, profile.lowerEase);
            const overlayNow = overlayRef.current;
            if (overlayNow) {
              overlayNow.style.transition = `opacity ${lowerMs}ms ease-out`;
              overlayNow.style.opacity = "0";
            }
            after(lowerMs, () => {
              resetOverlay();
              runRef.current = null;
              doneRef.current(run.id);
            });
          });
        };

        after(riseMs, () => {
          // A paused tab must never exchange invisibly. The rise has landed on
          // the hover pose; hold the whole exchange until the pause lifts (the
          // run keeps the lock, exactly like Step 3's paused selection).
          if (pausedRef.current) {
            heldRef.current = beginExchange;
            return;
          }
          beginExchange();
        });
      },
    }), []);

    useEffect(() => () => {
      cancelledRef.current = true;
      clearTimers();
    }, []);

    // Resume a held exchange the moment the pause lifts.
    useEffect(() => {
      if (paused) return;
      const held = heldRef.current;
      if (!held) return;
      heldRef.current = null;
      held();
    }, [paused]);

    return (
      <g
        ref={overlayRef}
        aria-hidden="true"
        pointerEvents="none"
        style={{ opacity: 0 }}
      >
        {/* Expanding shockwave — the outer echo of the exchange. */}
        <circle
          ref={shockRef}
          cx={0}
          cy={0}
          r={0}
          fill="none"
          stroke={SWAP_CYAN}
          strokeWidth={0.05}
          style={{ opacity: 0 }}
        />
        {/* Flash core — a bright cyan disc at the exchange midpoint. */}
        <circle
          ref={coreRef}
          cx={0}
          cy={0}
          r={0}
          fill={SWAP_CYAN}
          style={{ opacity: 0 }}
        />
        <circle
          cx={0}
          cy={0}
          r={0.18}
          fill={SWAP_INNER}
          style={{ opacity: 0 }}
          className="magic-switch-swap__spark"
        />
      </g>
    );
  },
);

export default memo(MagicSwitchSwapFX);
