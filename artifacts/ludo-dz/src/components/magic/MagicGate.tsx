import { useEffect, useState, type CSSProperties } from 'react';

export interface MagicGateProps {
  x: number;
  y: number;
  /**
   * Game-paused stillness (the Neon exit-modal pause): freezes the spin in
   * place — no phase jump on resume. Same contract as the board's `paused`.
   */
  paused?: boolean;
  /**
   * Relocation cascade, driven by GameBoardScreen's teleport state machine:
   *   'out'  — the gate twists and dims away at its current cell;
   *   'in'   — the gate it just moved to washes back in on a back-eased scale;
   *   'idle' — resting (the default; also what every mount/restore uses).
   * Purely visual: the cell itself is always game state.
   */
  phase?: 'idle' | 'out' | 'in';
}

// ─── Magic gate spin (Magic Mode) ─────────────────────────────────────────────
// Pure CSS @keyframes animating `transform` only, so the browser runs the spin
// on the compositor thread: zero per-frame JS, zero React re-renders, zero
// main-thread layout/paint. The gate's own promoted layer rotates without ever
// touching the board, the pawns, the dice or the turn flow.
//
// Why this shape (and not a nested group with an attribute translate): the
// animated <g> below is a DIRECT child of the board <svg> — no ancestor
// transform — so `transform-origin: 0px 0px` resolves to the same point under
// every `transform-box` reading (viewBox origin == the element's local origin
// at root level). The keyframes carry the gate's translate BEFORE the
// rotation, so the spiral turns exactly around its own center at (x, y), and
// its userSpaceOnUse gradient (cx=0, cy=0) turns with it.
//
// Motion budget: one slow, constant, clockwise revolution of the spiral arms
// only — the glow disc and star-dusted ring stay still, so the gate reads as a
// calm living vortex, never a distraction.
//
// Resource gating: Magic Mode OFF mounts none of this; `--still` pauses the
// animation in place while the game is paused or the document is hidden (the
// compositor then has nothing to do); prefers-reduced-motion never runs it.
const GATE_CSS = `
@keyframes magic-gate-spin {
  from { transform: translate(var(--magic-gate-x), var(--magic-gate-y)) rotate(0deg); }
  to   { transform: translate(var(--magic-gate-x), var(--magic-gate-y)) rotate(360deg); }
}
.magic-gate__spin {
  transform-box: view-box;
  transform-origin: 0px 0px;
  will-change: transform;
  animation: magic-gate-spin 12s linear infinite;
}
.magic-gate__spin--still {
  animation-play-state: paused;
}
@media (prefers-reduced-motion: reduce) {
  .magic-gate__spin {
    animation: none !important;
  }
}
`;

// ─── Magic gate relocation (after it swallowed a pawn) ───────────────────────
// The gate's cell is game state; the move itself is dressed by two one-shot
// CSS transitions on the outermost groups (see RELOCATE_CSS):
//   OUT     ~90 ms   the gate twists and dims away at its old cell;
//   IN      ~300 ms  it washes back in at the new cell on a smooth
//                    back-eased scale, so the arrival reads as a settle,
//                    never a jump.
// Transform + opacity only, so both halves stay on the compositor thread.
// Nothing loops: after the fade-in the element's resting state is plain
// opacity 1 / transform none, i.e. exactly the gate as it always looked — the
// cascade costs nothing for the rest of the match.
const RELOCATE_OUT_MS = 90;
const RELOCATE_CSS = `
@keyframes magic-gate-relocate-out {
  from { opacity: 1;   transform: scale(1) rotate(0deg); }
  to   { opacity: 0.1; transform: scale(0.62) rotate(-26deg); }
}
@keyframes magic-gate-relocate-in {
  from { opacity: 0;   transform: scale(0.58); }
  60%  { opacity: 1; }
  to   { opacity: 1;   transform: scale(1); }
}
@keyframes magic-gate-relocate-fade-out {
  from { opacity: 1; }
  to   { opacity: 0; }
}
@keyframes magic-gate-relocate-fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}
.magic-gate__reloc-out,
.magic-gate__reloc-in {
  transform-box: view-box;
  transform-origin: var(--magic-gate-x) var(--magic-gate-y);
  will-change: transform, opacity;
}
.magic-gate__reloc-out {
  animation: magic-gate-relocate-out ${RELOCATE_OUT_MS}ms cubic-bezier(0.4, 0, 1, 1) forwards;
}
.magic-gate__reloc-in {
  animation: magic-gate-relocate-in 300ms cubic-bezier(0.2, 0.9, 0.3, 1.12) forwards;
}
.magic-gate__reloc-fade-out {
  will-change: opacity;
  animation: magic-gate-relocate-fade-out ${RELOCATE_OUT_MS}ms linear forwards;
}
.magic-gate__reloc-fade-in {
  will-change: opacity;
  animation: magic-gate-relocate-fade-in 260ms ease-out forwards;
}
@media (prefers-reduced-motion: reduce) {
  .magic-gate__reloc-out {
    animation: magic-gate-relocate-fade-out ${RELOCATE_OUT_MS}ms linear forwards;
  }
  .magic-gate__reloc-in,
  .magic-gate__reloc-fade-in {
    animation-duration: 170ms;
    animation-timing-function: linear;
  }
}
`;

/** True while the document is hidden (app minimised / switched away). */
function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  );
  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === 'hidden');
    const onHide = () => setHidden(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);
  return hidden;
}

/**
 * The teleport gate: a static glow disc + star-dusted ring holding a slowly
 * spinning spiral vortex, in cell-local coordinates centered at (0, 0).
 */
export function MagicGate({ x, y, paused, phase = 'idle' }: MagicGateProps) {
  const hidden = useDocumentHidden();
  const still = hidden || paused === true;
  // Relocation cascade classes (see RELOCATE_CSS). 'idle' — the normal case,
  // including the very first mount and any restore from a save — carries NO
  // animation class, so the gate is byte-for-byte what it always was.
  const relocClass =
    phase === 'out' ? ' magic-gate__reloc-out'
    : phase === 'in' ? ' magic-gate__reloc-in'
    : '';
  // The spinning arm group already owns its own `transform` animation, so the
  // relocation cascade only fades it (never scales it) — two animations on the
  // same property would fight, and one of them would snap.
  const relocFadeClass =
    phase === 'out' ? ' magic-gate__reloc-fade-out'
    : phase === 'in' ? ' magic-gate__reloc-fade-in'
    : '';
  const gateXY = { '--magic-gate-x': `${x}px`, '--magic-gate-y': `${y}px` } as CSSProperties;
  return (
    <>
      {/* Static half — glow disc, star-dusted ring, and the spin stylesheet. */}
      <g className={relocClass} style={gateXY} pointerEvents="none" aria-hidden="true">
        <style>{RELOCATE_CSS}</style>
        {/* Class-less, translate-only group: the relocation animation above
            owns `transform`, so the gate's own position must stay an
            attribute on an inner element, never a CSS transform. */}
        <g transform={`translate(${x} ${y})`}>
        <style>{GATE_CSS}</style>
        <radialGradient id="magic-gate-disc" cx="50%" cy="50%" fx="63%" fy="63%" r="46%">
          <stop offset="70%" stopColor="#0b091f" stopOpacity="1" />
          <stop offset="100%" stopColor="#4a2d72" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="magic-gate-spiral" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="0.46">
          <stop offset="0%" stopColor="#fff8ff" stopOpacity="0.98" />
          <stop offset="18%" stopColor="#8b3dff" stopOpacity="1" />
          <stop offset="82%" stopColor="#2b6cff" stopOpacity="0.78" />
          <stop offset="98%" stopColor="#2b6cff" stopOpacity="0" />
        </radialGradient>

        <g className="magic-gate__base">
          <circle r="0.42" fill="url(#magic-gate-disc)" />
          <path
            d="M 0.34 0 A 0.34 0.34 0 1 0 -0.34 0 A 0.34 0.34 0 1 0 0.34 0 Z M 0.334 0 A 0.334 0.334 0 1 1 -0.334 0 A 0.334 0.334 0 1 1 0.334 0 Z M -0.285 -0.08 m -0.009 0 a 0.009 0.009 0 1 0 0.018 0 a 0.009 0.009 0 1 0 -0.018 0 M 0.02 -0.32 m -0.007 0 a 0.007 0.007 0 1 0 0.014 0 a 0.007 0.007 0 1 0 -0.014 0 M 0.29 -0.17 m -0.01 0 a 0.01 0.01 0 1 0 0.02 0 a 0.01 0.01 0 1 0 -0.02 0 M 0.31 0.12 m -0.006 0 a 0.006 0.006 0 1 0 0.012 0 a 0.006 0.006 0 1 0 -0.012 0 M -0.18 0.27 m -0.008 0 a 0.008 0.008 0 1 0 0.016 0 a 0.008 0.008 0 1 0 -0.016 0"
            fill="url(#magic-gate-spiral)"
            fillOpacity="0.18"
            fillRule="evenodd"
            stroke="#281548"
            strokeOpacity="0.16"
            strokeWidth="0.005"
          />
        </g>
        </g>
      </g>

      {/* Animated half — the spiral arms. A direct child of the board <svg>
          (see GATE_CSS): position is baked into the keyframes' translate.
          The relocation cascade fades this WRAPPER only: the inner group's
          `animation` is the spin itself, and a second animation on the same
          property/element would replace it (the arms would snap to the
          origin). Opacity on an ancestor simply multiplies. */}
      <g className={relocFadeClass} pointerEvents="none" aria-hidden="true">
      <g
        className={still ? 'magic-gate__spin magic-gate__spin--still' : 'magic-gate__spin'}
        style={gateXY}
        pointerEvents="none"
        aria-hidden="true"
      >
        <g className="magic-gate__arms">
          <path
            d="M -0.105 0.018 C -0.060 0.138 0.083 0.226 0.218 0.126 C 0.295 0.068 0.392 -0.075 0.441 -0.114 C 0.412 -0.087 0.290 -0.005 0.215 0.061 C 0.103 0.158 -0.008 0.140 -0.082 0.082 C -0.115 0.056 -0.127 0.033 -0.105 0.018 Z M 0.037 -0.100 C -0.090 -0.121 -0.237 -0.041 -0.218 0.126 C -0.206 0.221 -0.131 0.377 -0.122 0.439 C -0.131 0.400 -0.141 0.254 -0.160 0.156 C -0.188 0.010 -0.117 -0.077 -0.030 -0.112 C 0.009 -0.128 0.035 -0.126 0.037 -0.100 Z M 0.068 0.082 C 0.150 -0.017 0.154 -0.185 0.000 -0.252 C -0.089 -0.289 -0.261 -0.302 -0.319 -0.325 C -0.281 -0.313 -0.149 -0.249 -0.055 -0.217 C 0.085 -0.168 0.125 -0.063 0.112 0.030 C 0.106 0.072 0.092 0.093 0.068 0.082 Z M 0 -0.076 A 0.076 0.076 0 1 0 0 0.076 A 0.076 0.076 0 1 0 0 -0.076 Z"
            fill="url(#magic-gate-spiral)"
          />
        </g>
      </g>
      </g>
    </>
  );
}
