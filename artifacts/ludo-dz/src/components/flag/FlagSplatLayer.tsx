import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import * as FLAG from '../../lib/board-theme-flag';
import { playFlagPaintSplat, preloadFlagPaintSplat } from '../../lib/sound-manager';

// ─── FlagSplatLayer — Flag-theme-only transient paint-splat trail ────────────
// Renders a quick pop-in / fade-out paint mark in the moving pawn's player
// color on each cell the pawn physically lands on while moving or hopping.
// • Purely visual, ephemeral (~700ms), never stored in game state or saves.
// • Pre-defined organic SVG <path> variants (3 total), picked deterministically
//   from cell coordinates — zero Math.random, zero filters, zero blur.
// • Fixed 6-slot ring-buffer pool: hard cap of 6 simultaneous splats.
// • CSS @keyframes animating ONLY transform (scale) and opacity.
// • Observes the active pawn's SVG transform directly via MutationObserver —
//   zero per-frame timers, zero JS loops, frame-accurate at any refresh rate.
// • Respects prefers-reduced-motion (renders nothing, runs no animations).
// • Each spawned splat also plays the Flag theme's paint-splat cue
//   (`playFlagPaintSplat` in sound-manager.ts) at the exact moment it appears,
//   once per splat — never on lift-off. The audio is gated by the game's
//   existing "Sound Effects" setting inside sound-manager, and by the
//   `soundMuted` prop here (set while the game is paused or already won).

const MAX_SPLATS = 6;
const LAND_EPSILON = 0.06;
const SPLAT_DURATION_MS = 700;
const SPLAT_CLEANUP_MS = 760;

const TX_RE = /translateX\(([-\d.]+)px\)/;
const TY_RE = /translateY\(([-\d.]+)px\)/;

// Three plump, rounded gouache paint-splat silhouettes + satellite droplets,
// each encoded as ONE compound SVG <path> centered around (0, 0) in 1x1 cell space.
const SPLAT_PATHS = [
  'M 0.052,-0.18 C 0.091,-0.189 0.154,-0.186 0.172,-0.159 C 0.19,-0.131 0.125,-0.065 0.15,-0.032 C 0.175,0.001 0.279,-0.009 0.309,0.021 C 0.339,0.051 0.345,0.107 0.314,0.132 C 0.283,0.156 0.182,0.135 0.141,0.154 C 0.1,0.174 0.121,0.227 0.09,0.24 C 0.059,0.254 0.022,0.221 -0.029,0.227 C -0.08,0.233 -0.147,0.281 -0.188,0.273 C -0.229,0.265 -0.256,0.223 -0.254,0.183 C -0.253,0.143 -0.175,0.103 -0.179,0.054 C -0.184,0.005 -0.277,-0.045 -0.279,-0.082 C -0.28,-0.119 -0.231,-0.142 -0.187,-0.147 C -0.144,-0.152 -0.085,-0.102 -0.041,-0.108 C 0.003,-0.114 0.013,-0.171 0.052,-0.18 Z M 0.292,-0.19 a 0.048,0.048 0 1,0 0.096,0 a 0.048,0.048 0 1,0 -0.096,0 Z M -0.376,-0.18 a 0.036,0.036 0 1,0 0.072,0 a 0.036,0.036 0 1,0 -0.072,0 Z M 0.22,0.29 a 0.04,0.04 0 1,0 0.08,0 a 0.04,0.04 0 1,0 -0.08,0 Z',
  'M 0.013,-0.122 C 0.072,-0.123 0.124,-0.198 0.164,-0.197 C 0.205,-0.195 0.232,-0.152 0.235,-0.113 C 0.237,-0.075 0.173,-0.029 0.177,0.012 C 0.182,0.052 0.256,0.076 0.26,0.107 C 0.263,0.138 0.232,0.167 0.197,0.179 C 0.162,0.19 0.108,0.142 0.07,0.169 C 0.032,0.197 0.024,0.306 -0.011,0.328 C -0.046,0.349 -0.098,0.321 -0.122,0.287 C -0.146,0.252 -0.118,0.176 -0.142,0.14 C -0.166,0.103 -0.239,0.115 -0.254,0.089 C -0.27,0.062 -0.223,0.038 -0.225,-0.003 C -0.227,-0.044 -0.279,-0.1 -0.267,-0.135 C -0.255,-0.169 -0.21,-0.191 -0.159,-0.189 C -0.108,-0.187 -0.047,-0.12 0.013,-0.122 Z M -0.376,0.17 a 0.046,0.046 0 1,0 0.092,0 a 0.046,0.046 0 1,0 -0.092,0 Z M 0.292,-0.17 a 0.038,0.038 0 1,0 0.076,0 a 0.038,0.038 0 1,0 -0.076,0 Z M -0.115,-0.31 a 0.035,0.035 0 1,0 0.07,0 a 0.035,0.035 0 1,0 -0.07,0 Z',
  'M 0.09,-0.208 C 0.123,-0.209 0.159,-0.181 0.174,-0.146 C 0.188,-0.112 0.139,-0.062 0.167,-0.021 C 0.195,0.021 0.308,0.045 0.327,0.081 C 0.345,0.118 0.312,0.163 0.268,0.179 C 0.225,0.196 0.136,0.153 0.09,0.17 C 0.044,0.187 0.053,0.256 0.018,0.273 C -0.017,0.291 -0.075,0.289 -0.101,0.265 C -0.128,0.241 -0.088,0.171 -0.126,0.142 C -0.165,0.114 -0.274,0.138 -0.31,0.11 C -0.347,0.081 -0.356,0.019 -0.325,-0.012 C -0.294,-0.043 -0.185,-0.032 -0.142,-0.06 C -0.099,-0.087 -0.115,-0.146 -0.09,-0.16 C -0.065,-0.175 -0.04,-0.131 -0.007,-0.14 C 0.026,-0.149 0.057,-0.207 0.09,-0.208 Z M -0.345,-0.24 a 0.045,0.045 0 1,0 0.09,0 a 0.045,0.045 0 1,0 -0.09,0 Z M 0.268,0.24 a 0.042,0.042 0 1,0 0.084,0 a 0.042,0.042 0 1,0 -0.084,0 Z',
] as const;

const SPLAT_CSS = `
@keyframes flag-splat-pop {
  0% {
    transform: scale(0.24);
    opacity: 0;
    animation-timing-function: cubic-bezier(0.2, 1.15, 0.35, 1);
  }
  16% {
    transform: scale(1.05);
    opacity: 0.94;
    animation-timing-function: ease-out;
  }
  28% {
    transform: scale(0.98);
    opacity: 0.92;
    animation-timing-function: linear;
  }
  62% {
    transform: scale(0.97);
    opacity: 0.84;
    animation-timing-function: ease-in;
  }
  100% {
    transform: scale(0.90);
    opacity: 0;
  }
}
.flag-splat-mark {
  transform-origin: 0px 0px;
  pointer-events: none;
  will-change: transform, opacity;
  animation: flag-splat-pop ${SPLAT_DURATION_MS}ms forwards;
}
@media (prefers-reduced-motion: reduce) {
  .flag-splat-mark {
    animation: none !important;
    opacity: 0 !important;
  }
}
`;

interface SplatStep {
  x: number;
  y: number;
}

interface SplatPieceAnim {
  steps: SplatStep[] | 'defeat' | null;
}

interface SplatSlot {
  seq: number;
  x: number;
  y: number;
  color: string;
  variant: 0 | 1 | 2;
}

export interface FlagSplatLayerProps {
  pieceAnims: Record<string, SplatPieceAnim>;
  /**
   * Suppresses the paint-splat sound only — the visuals are untouched. Set by
   * GameBoardScreen while the game is paused (exit-confirmation sheet open, app
   * backgrounded) or already won. Read through a ref, so flipping it never
   * re-creates the landing observer.
   */
  soundMuted?: boolean;
}

export const FlagSplatLayer = memo(function FlagSplatLayer({
  pieceAnims,
  soundMuted = false,
}: FlagSplatLayerProps) {
  const reducedMotion = useReducedMotion();
  const [pool, setPool] = useState<Array<SplatSlot | null>>(
    () => [null, null, null, null, null, null],
  );

  const layerRef = useRef<SVGGElement | null>(null);
  const cursorRef = useRef(0);
  const seqRef = useRef(0);
  const lastStepsRef = useRef<SplatStep[] | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);
  const cleanupTimersRef = useRef<Set<number>>(new Set());
  // Latest mute flag, read at spawn time. A ref keeps `spawnSplat` (and the
  // landing observer it is passed to) stable across mute changes, so pausing
  // can never reset the in-flight hop tracking.
  const soundMutedRef = useRef(soundMuted);
  soundMutedRef.current = soundMuted;

  const clearSlot = useCallback((slotIdx: number, seq: number) => {
    setPool((prev) => {
      const cur = prev[slotIdx];
      if (!cur || cur.seq !== seq) return prev;
      const next = prev.slice();
      next[slotIdx] = null;
      return next;
    });
  }, []);

  const spawnSplat = useCallback(
    (x: number, y: number, color: string) => {
      const slotIdx = cursorRef.current;
      cursorRef.current = (slotIdx + 1) % MAX_SPLATS;
      const seq = ++seqRef.current;
      const col = Math.floor(x);
      const row = Math.floor(y);
      const variant = ((((row * 2 + col) % 3) + 3) % 3) as 0 | 1 | 2;

      setPool((prev) => {
        const next = prev.slice();
        next[slotIdx] = { seq, x, y, color, variant };
        return next;
      });

      // One splat ⇒ one splash of sound, at the instant the mark appears.
      if (!soundMutedRef.current) playFlagPaintSplat();

      const cleanupId = window.setTimeout(() => {
        cleanupTimersRef.current.delete(cleanupId);
        clearSlot(slotIdx, seq);
      }, SPLAT_CLEANUP_MS);
      cleanupTimersRef.current.add(cleanupId);
    },
    [clearSlot],
  );

  useEffect(() => {
    if (reducedMotion) return;

    const entries = Object.entries(pieceAnims);
    const activeIdx = entries.findIndex(
      ([, anim]) => Array.isArray(anim?.steps) && anim.steps.length > 0,
    );

    if (activeIdx === -1) {
      lastStepsRef.current = null;
      return;
    }

    const [pid, anim] = entries[activeIdx];
    const steps = anim.steps as SplatStep[];
    if (steps === lastStepsRef.current) return;
    lastStepsRef.current = steps;

    observerRef.current?.disconnect();
    observerRef.current = null;

    const layerEl = layerRef.current;
    const parentSvg = layerEl?.parentElement;
    if (!layerEl || !parentSvg) return;

    const svgChildren = Array.from(parentSvg.children);
    const layerOrderIdx = svgChildren.indexOf(layerEl);
    const pawnEl =
      layerOrderIdx !== -1
        ? (svgChildren[layerOrderIdx + 1 + activeIdx] as HTMLElement | undefined)
        : undefined;
    if (!pawnEl) return;

    const playerIdx = (Number(pid.split(':')[0]) & 3) as 0 | 1 | 2 | 3;
    const color = FLAG.HOME_COLORS[playerIdx];
    let nextStepIdx = 0;

    const checkLanding = () => {
      const target = steps[nextStepIdx];
      if (!target) {
        observerRef.current?.disconnect();
        observerRef.current = null;
        return;
      }
      const tf = pawnEl.style?.transform || pawnEl.getAttribute('style') || '';
      const mx = TX_RE.exec(tf);
      const my = TY_RE.exec(tf);
      if (!mx && !my) return;
      const px = mx ? Number(mx[1]) : 0;
      const py = my ? Number(my[1]) : 0;

      if (
        Math.abs(px - target.x) <= LAND_EPSILON &&
        Math.abs(py - target.y) <= LAND_EPSILON
      ) {
        nextStepIdx += 1;
        spawnSplat(target.x, target.y, color);
        if (nextStepIdx >= steps.length) {
          observerRef.current?.disconnect();
          observerRef.current = null;
        }
      }
    };

    const obs = new MutationObserver(checkLanding);
    obs.observe(pawnEl, { attributes: true, attributeFilter: ['style'] });
    observerRef.current = obs;
  }, [pieceAnims, reducedMotion, spawnSplat]);

  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      cleanupTimersRef.current.forEach((id) => window.clearTimeout(id));
      cleanupTimersRef.current.clear();
    },
    [],
  );

  // Flag theme only (this layer mounts only for `boardStyle === 'flag'`):
  // fetch + decode the splat cue once, on board entry, so the first splat of
  // the game starts instantly instead of waiting on I/O. Skipped under reduced
  // motion — no splat is ever drawn there, so no splat sound is ever due.
  useEffect(() => {
    if (!reducedMotion) preloadFlagPaintSplat();
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <g
      ref={layerRef}
      pointerEvents="none"
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <style>{SPLAT_CSS}</style>
      {pool.map((slot, slotIdx) =>
        slot ? (
          <g key={slot.seq} transform={`translate(${slot.x},${slot.y})`}>
            <path
              className="flag-splat-mark"
              d={SPLAT_PATHS[slot.variant]}
              fill={slot.color}
              stroke={FLAG.FLAG_WHITE}
              strokeOpacity="0.34"
              strokeWidth="0.020"
              strokeLinejoin="round"
              paintOrder="stroke fill"
              onAnimationEnd={() => clearSlot(slotIdx, slot.seq)}
            />
          </g>
        ) : null,
      )}
    </g>
  );
});
