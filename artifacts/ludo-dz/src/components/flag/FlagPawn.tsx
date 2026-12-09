import { memo } from 'react';
import { motion } from 'framer-motion';
import * as FLAG from '../../lib/board-theme-flag';

// ─── Flag pawn — premium Algerian-flag badge pawn ────────────────────────────
// Same coordinate space / footprint / anchor as the existing pawns (centered at
// 0,0 inside PawnToken's cell transform). Visual-only: no hit area or animation
// hooks here — PawnToken owns position, click, lift/arc wrappers.
interface FlagPawnProps {
  player: number;
  isMovable: boolean;
  isPaused: boolean;
  reducedMotion: boolean;
}

// 5-pointed star polygon points (SVG).
function starPoints(cx: number, cy: number, rOuter: number, rInner: number, points: number): string {
  const out: string[] = [];
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = -Math.PI / 2 + i * step;
    out.push(`${(cx + r * Math.cos(a)).toFixed(3)},${(cy + r * Math.sin(a)).toFixed(3)}`);
  }
  return out.join(' ');
}

// Crescent as two arcs (evenodd fill). Outer circle centered at (cx,cy) radius ro,
// inner "cut" circle centered at (cx+dx,cy+dy) radius ri.
function crescentD(cx: number, cy: number, ro: number, ri: number, dx: number, dy: number): string {
  const ox = cx + dx;
  const oy = cy + dy;
  // outer circle (clockwise)
  const o1 = `${(cx).toFixed(3)},${(cy - ro).toFixed(3)}`;
  const o2 = `${(cx).toFixed(3)},${(cy + ro).toFixed(3)}`;
  // inner circle (counter-clockwise) to cut
  const i1 = `${(ox).toFixed(3)},${(oy + ri).toFixed(3)}`;
  const i2 = `${(ox).toFixed(3)},${(oy - ri).toFixed(3)}`;
  return `M ${o1} A ${ro} ${ro} 0 1 1 ${o2} A ${ro} ${ro} 0 1 1 ${o1} M ${i1} A ${ri} ${ri} 0 1 0 ${i2} A ${ri} ${ri} 0 1 0 ${i1} Z`;
}

export const FlagPawn = memo(function FlagPawn({ player, isMovable, isPaused, reducedMotion }: FlagPawnProps) {
  const color = FLAG.HOME_COLORS[player as 0 | 1 | 2 | 3];
  const border = FLAG.HOME_BASE_BORDER[player as 0 | 1 | 2 | 3];
  const ink = FLAG.MARKER_INKS[player as 0 | 1 | 2 | 3];

  // Map-pin silhouette (same envelope as Normal pawn): head centered at (0,-0.12) r=0.28, tip at 0.34.
  const headR = 0.28;
  const headCY = -0.12;
  const tipY = 0.34;
  const topY = headCY - headR;
  const d = tipY - headCY;
  const k = headR / d;
  const dx = headR * Math.sqrt(Math.max(0, 1 - k * k));
  const dy = headR * k;
  const lx = (-dx).toFixed(3);
  const rx = (dx).toFixed(3);
  const ay = (headCY + dy).toFixed(3);
  const bodyD = `M 0,${tipY.toFixed(3)} L ${lx},${ay} A ${headR} ${headR} 0 1 1 ${rx},${ay} Z`;

  // Emblem placement (crescent + star) inside the head, slightly above center.
  const ex = 0;
  const ey = headCY - 0.01;
  const crescent = crescentD(ex - 0.025, ey, 0.125, 0.100, 0.045, 0);
  const star = starPoints(ex + 0.085, ey - 0.01, 0.052, 0.021, 5);

  // Player marker shape at bottom of head (color-blind aid), small.
  const markerY = headCY + 0.145;
  const marker = (() => {
    const s = 0.038;
    switch (player) {
      case 0: // circle
        return <circle cx={0} cy={markerY} r={s} fill={ink} opacity={0.9} />;
      case 1: // diamond
        return <polygon points={`0,${(markerY - s).toFixed(3)} ${(s).toFixed(3)},${markerY.toFixed(3)} 0,${(markerY + s).toFixed(3)} ${(-s).toFixed(3)},${markerY.toFixed(3)}`} fill={ink} opacity={0.9} />;
      case 2: // triangle
        return <polygon points={`0,${(markerY - s).toFixed(3)} ${(s * 1.05).toFixed(3)},${(markerY + s * 0.75).toFixed(3)} ${(-s * 1.05).toFixed(3)},${(markerY + s * 0.75).toFixed(3)}`} fill={ink} opacity={0.9} />;
      default: // square
        return <rect x={-s} y={markerY - s} width={s * 2} height={s * 2} rx={0.008} fill={ink} opacity={0.9} />;
    }
  })();

  return (
    <>
      {/* Movable indicator — static ring (respects reduced motion; no blur). */}
      {isMovable && !isPaused && (
        <motion.circle
          cx={0}
          cy={headCY}
          r={headR + 0.10}
          fill="none"
          stroke={FLAG.BORDER_ACCENT}
          strokeWidth="0.030"
          animate={reducedMotion ? { opacity: 0.55 } : { opacity: [0.25, 0.80, 0.25] }}
          transition={reducedMotion ? { duration: 0 } : { duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      {isMovable && isPaused && (
        <circle cx={0} cy={headCY} r={headR + 0.10} fill="none" stroke={FLAG.BORDER_ACCENT} strokeWidth="0.030" opacity={0.55} />
      )}

      {/* Body — player-colour map-pin badge */}
      <path d={bodyD} fill={color} stroke={border} strokeWidth="0.024" strokeLinejoin="round" />

      {/* White inner disc (flag white field) */}
      <circle cx={0} cy={headCY} r={0.165} fill={FLAG.FLAG_WHITE} stroke="rgba(0,77,38,0.18)" strokeWidth="0.012" />

      {/* Algerian crescent + star (red) */}
      <path d={crescent} fill={FLAG.FLAG_RED} fillRule="evenodd" />
      <polygon points={star} fill={FLAG.FLAG_RED} />

      {/* Small player-shape marker (color-blind aid) */}
      {marker}
    </>
  );
});
