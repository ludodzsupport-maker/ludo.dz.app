// ─── Magic gate teleport FX — the swallow and the arrival ────────────────────
//
// Two one-shot, self-unmounting SVG effects that dress the gate teleport:
//   • `GateSwallowFX` — the light at the gate while the pawn implodes into the
//     spiral (converging rings, shards pulled inward, a violet core blooming
//     and collapsing).
//   • `GateArrivalFX` — the flash where the pawn materialises (white-hot core,
//     two expanding violet→space-blue rings, a short ray burst, a star glint
//     and a flattened ground ripple for the landing).
//
// Both live in the gate's own palette (violet #8b3dff → space blue #2b6cff →
// white), so they read as the same magic on every board theme: the white cores
// carry the light on the dark themes and the saturated rings carry it on the
// light ones (DZ cream, Classic felt, Normal/Flag).
//
// Performance contract — enforced structurally here:
//   • only `transform` and `opacity` are ever animated: no filters, no blur,
//     no box-shadow, no geometry animation;
//   • every keyframe is a CSS @keyframes rule, so the browser runs the whole
//     effect on the compositor thread — zero per-frame JS, zero React renders,
//     zero timers beyond the single self-removal timeout;
//   • the effect is a dozen tiny vector shapes at most, for ~300 ms;
//   • the components are mounted ONLY for that lifetime (the parent drops them
//     from the tree via onDone) — nothing is left behind to cost anything;
//   • prefers-reduced-motion: no scaling, no rotation, no travelling — a single
//     soft fade marks the moment instead.
import { memo, useEffect, type CSSProperties } from 'react';

const SWALLOW_TOTAL_MS = 300;
const ARRIVAL_TOTAL_MS = 460;

const TP_CSS = `
.tp-ev {
  transform-box: view-box;
  transform-origin: var(--tp-x) var(--tp-y);
  will-change: transform, opacity;
}

/* ── Swallow: everything converges into the gate ─────────────────────────── */
@keyframes tp-sw-glow {
  0%   { transform: scale(0.6);  opacity: 0; }
  30%  { transform: scale(1.15); opacity: 0.72; }
  100% { transform: scale(1.5);  opacity: 0; }
}
@keyframes tp-sw-implode {
  0%   { transform: scale(2.4);  opacity: 0; }
  18%  { opacity: 1; }
  100% { transform: scale(0.05); opacity: 0; }
}
@keyframes tp-sw-shards {
  0%   { transform: scale(2.6) rotate(0deg);    opacity: 0; }
  24%  { opacity: 1; }
  100% { transform: scale(0.04) rotate(140deg); opacity: 0; }
}
@keyframes tp-sw-core {
  0%   { transform: scale(0.25); opacity: 0; }
  42%  { transform: scale(1.25); opacity: 1; }
  100% { transform: scale(0.1);  opacity: 0; }
}

/* ── Arrival: a flash that opens up from the landing cell ────────────────── */
@keyframes tp-ar-core {
  0%   { transform: scale(0.25); opacity: 1; }
  100% { transform: scale(3.4);  opacity: 0; }
}
@keyframes tp-ar-ring {
  0%   { transform: scale(0.32); opacity: 0; }
  10%  { opacity: 1; }
  55%  { opacity: 0.62; }
  100% { transform: scale(3.5); opacity: 0; }
}
@keyframes tp-ar-ring-inner {
  0%   { transform: scale(0.28); opacity: 0; }
  14%  { opacity: 0.8; }
  100% { transform: scale(2.4);  opacity: 0; }
}
@keyframes tp-ar-rays {
  0%   { transform: scale(0.16) rotate(0deg);  opacity: 0; }
  30%  { opacity: 1; }
  100% { transform: scale(1.18) rotate(20deg);  opacity: 0; }
}
@keyframes tp-ar-star {
  0%   { transform: scale(0.2)  rotate(-24deg); opacity: 0; }
  26%  { transform: scale(1.55) rotate(0deg);   opacity: 1; }
  58%  { transform: scale(1.15) rotate(7deg);   opacity: 0.95; }
  82%  { transform: scale(1.02) rotate(12deg);  opacity: 0.55; }
  100% { transform: scale(0.92) rotate(16deg);  opacity: 0; }
}
@keyframes tp-ar-ripple {
  0%   { transform: scale(0.4);  opacity: 0; }
  16%  { opacity: 0.62; }
  100% { transform: scale(2.0);  opacity: 0; }
}

.tp-sw-glow    { animation: tp-sw-glow     260ms ease-out forwards; }
.tp-sw-ring1   { animation: tp-sw-implode  240ms cubic-bezier(0.3, 0.7, 0.4, 1) forwards; }
.tp-sw-ring2   { animation: tp-sw-implode  230ms cubic-bezier(0.3, 0.7, 0.4, 1) 40ms forwards; }
.tp-sw-shards  { animation: tp-sw-shards   250ms cubic-bezier(0.35, 0.7, 0.35, 1) forwards; }
.tp-sw-core    { animation: tp-sw-core     240ms ease-out forwards; }

.tp-ar-core    { animation: tp-ar-core       240ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
.tp-ar-ring    { animation: tp-ar-ring       400ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
.tp-ar-ring2   { animation: tp-ar-ring-inner 390ms cubic-bezier(0.16, 1, 0.3, 1) 30ms forwards; }
.tp-ar-rays    { animation: tp-ar-rays       290ms cubic-bezier(0.2, 0.9, 0.3, 1) forwards; }
.tp-ar-star    { animation: tp-ar-star       400ms cubic-bezier(0.2, 0.9, 0.25, 1) forwards; }
.tp-ar-ripple  { animation: tp-ar-ripple     380ms cubic-bezier(0.16, 1, 0.3, 1) 20ms forwards; }

/* Reduced motion: no movement at all — one soft, motionless fade. */
@media (prefers-reduced-motion: reduce) {
  .tp-ev { animation: none !important; opacity: 0 !important; }
  .tp-fade { animation: tp-soft-fade 190ms ease-out forwards !important; }
  @keyframes tp-soft-fade {
    0%   { opacity: 0; }
    35%  { opacity: 0.62; }
    100% { opacity: 0; }
  }
}
`;

interface TeleportFXProps {
  /** Cell centre in board units (the board is a 15 × 15 square). */
  x: number;
  y: number;
  onDone: () => void;
}

/** The gate's palette gradients — one tiny set per mounted effect. */
function GateFxDefs({ idPrefix, coreOnly }: { idPrefix: string; coreOnly?: boolean }) {
  return (
    <defs>
      <radialGradient id={`${idPrefix}-core`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="38%" stopColor="#dcb6ff" />
        <stop offset="72%" stopColor="#8b3dff" stopOpacity="0.72" />
        <stop offset="100%" stopColor="#2b6cff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${idPrefix}-glow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#8b3dff" stopOpacity="0.55" />
        <stop offset="58%" stopColor="#4a2d9e" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#2b6cff" stopOpacity="0" />
      </radialGradient>
      {!coreOnly && (
        <linearGradient id={`${idPrefix}-ring`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e8d2ff" />
          <stop offset="45%" stopColor="#9b52ff" />
          <stop offset="100%" stopColor="#2b6cff" />
        </linearGradient>
      )}
    </defs>
  );
}

/**
 * Points of a small 8-point sparkle star at (cx, cy) in board units. Absolute
 * coordinates (never a `transform` attribute) because the CSS animation owns
 * the element's transform — a presentation transform would be overridden.
 */
function miniStar(cx: number, cy: number, rOuter: number, rInner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    pts.push(
      `${(cx + Math.cos(a) * r).toFixed(3)},${(cy + Math.sin(a) * r).toFixed(3)}`,
    );
  }
  return pts.join(' ');
}

// Eighth-turn shard layout: eight small motes pulled into the spiral.
const SHARDS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2 + 0.26;
  return {
    cx: Math.cos(angle) * 0.5,
    cy: Math.sin(angle) * 0.5,
    r: 0.022 + (i % 3) * 0.007,
  };
});

const RAYS = Array.from({ length: 6 }, (_, i) => {
  const angle = (i / 6) * Math.PI * 2 + Math.PI / 12;
  return {
    x: Math.cos(angle) * 0.40,
    y: Math.sin(angle) * 0.40,
    x0: Math.cos(angle) * 0.16,
    y0: Math.sin(angle) * 0.16,
  };
});

/**
 * The gate swallowing a pawn: light converges into the spiral, the shards spin
 * inward and a violet core blooms and collapses.
 */
export const GateSwallowFX = memo(function GateSwallowFX({
  x,
  y,
  onDone,
}: TeleportFXProps) {
  useEffect(() => {
    const t = setTimeout(onDone, SWALLOW_TOTAL_MS);
    return () => clearTimeout(t);
  }, [onDone]);

  const vars = { '--tp-x': `${x}px`, '--tp-y': `${y}px` } as CSSProperties;

  return (
    <g pointerEvents="none" aria-hidden="true" style={vars}>
      <style>{TP_CSS}</style>
      <GateFxDefs idPrefix="tp-swallow" />
      <circle className="tp-ev tp-sw-glow tp-fade" cx={x} cy={y} r="0.40" fill="url(#tp-swallow-glow)" />
      <circle className="tp-ev tp-sw-ring1" cx={x} cy={y} r="0.30" fill="none"
        stroke="url(#tp-swallow-ring)" strokeWidth="0.060" strokeLinecap="round" />
      <circle className="tp-ev tp-sw-ring2" cx={x} cy={y} r="0.30" fill="none"
        stroke="#d9bcff" strokeWidth="0.034" strokeLinecap="round" />
      <g className="tp-ev tp-sw-shards" fill="#d0b0ff">
        {SHARDS.map((s, i) => (
          <circle key={i} cx={x + s.cx} cy={y + s.cy} r={s.r} />
        ))}
      </g>
      <circle className="tp-ev tp-sw-core" cx={x} cy={y} r="0.19" fill="url(#tp-swallow-core)" />
    </g>
  );
});

/**
 * The pawn arriving at its destination: a white-hot core flash, two expanding
 * rings, a short ray burst, a star glint and a flattened landing ripple.
 */
export const GateArrivalFX = memo(function GateArrivalFX({
  x,
  y,
  onDone,
}: TeleportFXProps) {
  useEffect(() => {
    const t = setTimeout(onDone, ARRIVAL_TOTAL_MS);
    return () => clearTimeout(t);
  }, [onDone]);

  const vars = { '--tp-x': `${x}px`, '--tp-y': `${y}px` } as CSSProperties;

  return (
    <g pointerEvents="none" aria-hidden="true" style={vars}>
      <style>{TP_CSS}</style>
      <GateFxDefs idPrefix="tp-arrive" />
      {/* Ground ripple — a flattened ring, the landing's weight. */}
      <ellipse className="tp-ev tp-ar-ripple" cx={x} cy={y + 0.12} rx="0.34" ry="0.12"
        fill="none" stroke="#8fb2ff" strokeWidth="0.026" />
      {/* Star glint behind the core. */}
      <polygon className="tp-ev tp-ar-star" points={miniStar(x, y, 0.26, 0.078)}
        fill="#fff8ff" opacity="0.95" />
      {/* Expanding rings. */}
      <circle className="tp-ev tp-ar-ring" cx={x} cy={y} r="0.30" fill="none"
        stroke="url(#tp-arrive-ring)" strokeWidth="0.060" strokeLinecap="round" />
      <circle className="tp-ev tp-ar-ring2" cx={x} cy={y} r="0.30" fill="none"
        stroke="#efdcff" strokeWidth="0.030" strokeLinecap="round" />
      {/* Short outward rays. */}
      <g className="tp-ev tp-ar-rays" stroke="#c79cff" strokeWidth="0.034" strokeLinecap="round">
        {RAYS.map((r, i) => (
          <line key={i} x1={x + r.x0} y1={y + r.y0} x2={x + r.x} y2={y + r.y} />
        ))}
      </g>
      {/* Hot core. */}
      <circle className="tp-ev tp-ar-core" cx={x} cy={y} r="0.19" fill="url(#tp-arrive-core)" />
    </g>
  );
});
