import { memo } from 'react';
import { motion } from 'framer-motion';
import * as E from '../../lib/ludo-engine';
import * as FLAG from '../../lib/board-theme-flag';
import { FlagEmblem, FlagEmblemMicro } from './FlagEmblem';

// Static, flat SVG helpers for the Flag board theme (no filters/blur/gradients).
// Every crescent-and-star in the theme comes from FlagEmblem / FlagEmblemMicro.

// Small per-player marker shape (color-blind aid) drawn at (cx,cy).
function PlayerMarker({ player, cx, cy, size = 0.11, opacity = 0.55 }: { player: number; cx: number; cy: number; size?: number; opacity?: number }) {
  const ink = FLAG.MARKER_INKS[player as 0 | 1 | 2 | 3];
  const s = size;
  switch (player) {
    case 0: // circle
      return <circle cx={cx} cy={cy} r={s} fill="none" stroke={ink} strokeWidth="0.032" opacity={opacity} />;
    case 1: // diamond
      return <polygon points={`${cx.toFixed(3)},${(cy - s).toFixed(3)} ${(cx + s).toFixed(3)},${cy.toFixed(3)} ${cx.toFixed(3)},${(cy + s).toFixed(3)} ${(cx - s).toFixed(3)},${cy.toFixed(3)}`} fill="none" stroke={ink} strokeWidth="0.032" opacity={opacity} />;
    case 2: // triangle
      return <polygon points={`${cx.toFixed(3)},${(cy - s).toFixed(3)} ${(cx + s * 1.05).toFixed(3)},${(cy + s * 0.75).toFixed(3)} ${(cx - s * 1.05).toFixed(3)},${(cy + s * 0.75).toFixed(3)}`} fill="none" stroke={ink} strokeWidth="0.032" opacity={opacity} />;
    default: // square
      return <rect x={cx - s * 0.85} y={cy - s * 0.85} width={s * 1.7} height={s * 1.7} rx={0.02} fill="none" stroke={ink} strokeWidth="0.032" opacity={opacity} />;
  }
}

interface FlagHomeBaseProps {
  player: number;
  zc: number; // zone col origin
  zr: number; // zone row origin
  isCurrent: boolean;
  exists: boolean;
  homeImpact: { id: number; player: number; index: number } | null;
}

export const FlagHomeBase = memo(function FlagHomeBase({ player, zc, zr, isCurrent, exists, homeImpact }: FlagHomeBaseProps) {
  const solid = FLAG.HOME_COLORS[player as 0 | 1 | 2 | 3];
  const border = FLAG.HOME_BASE_BORDER[player as 0 | 1 | 2 | 3];
  // Marker position: near outer corner of the quadrant.
  const markerPos = (
    player === 0 ? [zc + 0.72, zr + 0.72]
    : player === 1 ? [zc + 5.28, zr + 0.72]
    : player === 2 ? [zc + 5.28, zr + 5.28]
    : [zc + 0.72, zr + 5.28]
  ) as [number, number];

  return (
    <g>
      {/* Solid player quadrant */}
      <rect x={zc} y={zr} width="6" height="6" fill={solid} fillOpacity={exists ? 1 : 0.30} />
      {/* White base inset */}
      <rect x={zc + 0.55} y={zr + 0.55} width="4.90" height="4.90" rx="0.45" fill={FLAG.FLAG_WHITE} fillOpacity={exists ? 1 : 0.55} />
      {/* Coloured border */}
      <rect x={zc + 0.55} y={zr + 0.55} width="4.90" height="4.90" rx="0.45" fill="none" stroke={border} strokeWidth="0.08" strokeOpacity={exists ? 1 : 0.55} />
      {/* Inner hairline */}
      <rect x={zc + 0.72} y={zr + 0.72} width="4.56" height="4.56" rx="0.30" fill="none" stroke="rgba(0,77,38,0.10)" strokeWidth="0.018" />

      {/* Distinct per-player marker (color-blind aid) */}
      <PlayerMarker player={player} cx={markerPos[0]} cy={markerPos[1]} size={0.14} opacity={exists ? 0.75 : 0.35} />

      {/* Four pawn slots */}
      {E.HOME_BASES[player].map(([br, bc], si) => (
        <circle key={si} cx={bc + 0.5} cy={br + 0.5} r="0.40" fill="none" stroke="rgba(3,69,37,0.30)" strokeWidth="0.034" />
      ))}

      {/* Home-impact flash on defeat arrival — flat, colour-only */}
      {homeImpact?.player === player && (() => {
        const base = E.HOME_BASES[player][homeImpact.index] ?? [zr + 3, zc + 3];
        return (
          <motion.circle
            key={homeImpact.id}
            cx={base[1] + 0.5} cy={base[0] + 0.5} r={0.46}
            fill={solid}
            initial={{ scale: 1.5, fillOpacity: 0.80 }}
            animate={{ scale: 1, fillOpacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          />
        );
      })()}

      {/* Outer hairline */}
      <rect x={zc} y={zr} width="6" height="6" fill="none"
        stroke={FLAG.BORDER_DEEP}
        strokeWidth={isCurrent ? 0.08 : 0.04}
        strokeOpacity={isCurrent ? 0.9 : exists ? 0.5 : 0.2} />
    </g>
  );
});

// Safe-star marker: crescent + star in flag red/green (signature motif).
export function FlagSafeStar({ cx, cy, occupied }: { cx: number; cy: number; occupied: boolean }) {
  const mx = cx + 0.5;
  const my = cy + 0.5;
  return (
    <g>
      <circle cx={mx - 0.06} cy={my} r={0.22} fill="none" stroke={FLAG.STAR_GREEN} strokeWidth="0.030" opacity={0.75} />
      <FlagEmblemMicro cx={mx - 0.06} cy={my} scale={0.18} fill={FLAG.STAR_RED} opacity={0.9} />
      {occupied && (
        <rect x={cx + 0.045} y={cy + 0.045} width="0.91" height="0.91" rx="0.09"
          fill="none" stroke="rgba(0,77,38,0.35)" strokeWidth="0.045" />
      )}
    </g>
  );
}

// Start cell marker: player-color fill + direction arrow + small crescent+star (flag motif).
export function FlagStartCell({ cx, cy, player, exitRotDeg }: { cx: number; cy: number; player: number; exitRotDeg: number }) {
  const color = FLAG.HOME_COLORS[player as 0 | 1 | 2 | 3];
  const arrow = FLAG.ARROW_INKS[player as 0 | 1 | 2 | 3];
  const p = player as 0 | 1 | 2 | 3;
  const accent = p === 2 ? FLAG.FLAG_RED : FLAG.FLAG_WHITE;
  return (
    <g>
      <rect x={cx} y={cy} width="1" height="1" fill={color} fillOpacity={0.92} />
      <g transform={`rotate(${exitRotDeg}, ${cx + 0.5}, ${cy + 0.5})`}>
        <path
          d={`M ${cx + 0.32},${cy + 0.28} L ${cx + 0.56},${cy + 0.50} L ${cx + 0.32},${cy + 0.72}`}
          fill="none" stroke={arrow} strokeWidth="0.078" strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.95}
        />
        <FlagEmblemMicro cx={cx + 0.7704} cy={cy + 0.72} scale={0.075} fill={accent} opacity={0.85} />
      </g>
    </g>
  );
}

// Center medallion only (triangles/border are handled by board code for consistency).
export function FlagCenterMedallion() {
  return (
    <g>
      <circle cx="7.5" cy="7.5" r="0.95" fill="none" stroke={FLAG.BORDER_ACCENT} strokeWidth="0.035" opacity={0.55} />
      <circle cx="7.5" cy="7.5" r="0.78" fill={FLAG.FLAG_WHITE} stroke={FLAG.BORDER_DEEP} strokeWidth="0.030" opacity="0.95" />
      <FlagEmblem cx={7.42} cy={7.5} scale={0.34} fill={FLAG.FLAG_RED} />
    </g>
  );
}
