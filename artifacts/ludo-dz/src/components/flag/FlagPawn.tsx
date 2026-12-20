import { memo } from 'react';
import { motion } from 'framer-motion';
import * as FLAG from '../../lib/board-theme-flag';
import { FlagEmblemMicro } from './FlagEmblem';

// ─── Flag pawn — premium Algerian-flag badge pawn ────────────────────────────
// Same coordinate space / footprint / anchor as the existing pawns (centered at
// 0,0 inside PawnToken's cell transform). Visual-only: no hit area or animation
// hooks here — PawnToken owns position, click, lift/arc wrappers.
interface FlagPawnProps {
  player: number;
  isMovable: boolean;
  isPaused: boolean;
  reducedMotion: boolean;
  spiderWebEnabled?: boolean;
}

export const FlagPawn = memo(function FlagPawn({ player, isMovable, isPaused, reducedMotion, spiderWebEnabled = false }: FlagPawnProps) {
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

  // Emblem placement inside the head, slightly above centre. Same outer radius as
  // before (0.125); the emblem is centred on its own extent (-1..+0.92 Rc) so the
  // crescent and the star inside its mouth sit symmetrically in the white disc.
  const emblemR = 0.125;
  const emblemCX = (1 - 0.92) * emblemR / 2;
  const emblemCY = headCY - 0.01;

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
      <path d={bodyD}
        data-spider-web-head-shape={spiderWebEnabled ? 'true' : undefined}
        fill={color} stroke={border} strokeWidth="0.024" strokeLinejoin="round" />

      {/* White inner disc (flag white field) */}
      <circle cx={0} cy={headCY} r={0.165} fill={FLAG.FLAG_WHITE} stroke="rgba(0,77,38,0.18)" strokeWidth="0.012" />

      {/* Algerian crescent + star (red) — shared emblem, micro silhouette */}
      <FlagEmblemMicro cx={emblemCX} cy={emblemCY} scale={emblemR} fill={FLAG.FLAG_RED} />

    </>
  );
});
