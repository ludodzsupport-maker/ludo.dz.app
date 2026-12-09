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
  homeImpact: { id: number; id2?: number; player: number; index: number } | null;
}

// 8-point star rosette (Algerian geometric motif) — flat SVG, ~8 polygons worth
// of points reused twice, so node count stays low.
function rosettePoints(cx: number, cy: number, rOuter: number, rInner: number): string {
  const out: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    out.push(`${(cx + r * Math.cos(a)).toFixed(3)},${(cy + r * Math.sin(a)).toFixed(3)}`);
  }
  return out.join(' ');
}

// ─── Part B: the framed home tray ───────────────────────────────────────────
// Replaces the old flat saturated quadrant. Outer frame in the player colour,
// ivory keyline, ivory inner tray with a soft inset, corner rosettes. The flag
// base stays visible around the tray because the tray is inset from the 6x6
// quadrant it sits in.
//
// Layout is chosen so nothing that must stay put actually moves:
//   • the four pawn slots keep their exact engine centres (br+0.5, bc+0.5) and r 0.40
//   • the 6x6 quadrant boundary is respected (tray is drawn inside it)
export const FlagHomeBase = memo(function FlagHomeBase({ player, zc, zr, isCurrent, exists, homeImpact }: FlagHomeBaseProps) {
  const solid  = FLAG.HOME_COLORS[player as 0 | 1 | 2 | 3];
  const border = FLAG.HOME_BASE_BORDER[player as 0 | 1 | 2 | 3];
  const ink    = FLAG.MARKER_INKS[player as 0 | 1 | 2 | 3];

  // The green player sits on the flag's green half, where a green frame would
  // vanish (contrast 1.00:1). It gets an ivory outer keyline for separation.
  const onGreenHalf = player === 3;
  const a = exists ? 1 : 0.42;

  // Tray geometry, inset inside the 6x6 quadrant (0.20 gutter keeps flag visible).
  const G   = 0.20;                 // gutter — flag shows around the tray
  const tx  = zc + G, ty = zr + G;
  const tw  = 6 - G * 2;            // 5.60
  const R   = 0.42;                 // outer corner radius
  // Inner ivory tray, inset inside the coloured frame.
  const F   = 0.42;                 // frame thickness
  const ix  = tx + F, iy = ty + F;
  const iw  = tw - F * 2;           // 4.76
  const iR  = Math.max(0.10, R - F * 0.55);

  // Marker near the quadrant's outer corner, same place as before.
  const markerPos = (
    player === 0 ? [zc + 0.72, zr + 0.72]
    : player === 1 ? [zc + 5.28, zr + 0.72]
    : player === 2 ? [zc + 5.28, zr + 5.28]
    : [zc + 0.72, zr + 5.28]
  ) as [number, number];

  // Corner rosettes, just inside the coloured frame.
  const ro = 0.115, ri = 0.048;
  const rx0 = tx + 0.30, rx1 = tx + tw - 0.30;
  const ry0 = ty + 0.30, ry1 = ty + tw - 0.30;

  return (
    <g opacity={a}>
      {/* Flat ground shadow — seats the tray on the flag without blur */}
      <rect x={tx + 0.04} y={ty + 0.06} width={tw} height={tw} rx={R}
        fill={FLAG.TRAY_SHADOW} />

      {/* Ivory outer keyline (always present; it is the separator for the green
          tray on the green half, and a fine highlight for the other three) */}
      <rect x={tx - 0.06} y={ty - 0.06} width={tw + 0.12} height={tw + 0.12}
        rx={R + 0.06} fill="none"
        stroke={FLAG.TRAY_KEYLINE} strokeWidth={onGreenHalf ? 0.13 : 0.075}
        strokeOpacity={onGreenHalf ? 0.95 : 0.65} />

      {/* Thick rounded player-colour frame */}
      <rect x={tx} y={ty} width={tw} height={tw} rx={R} fill={solid} />
      {/* Deeper inner edge on the frame — depth without a gradient */}
      <rect x={tx} y={ty} width={tw} height={tw} rx={R} fill="none"
        stroke={border} strokeWidth="0.09" strokeOpacity="0.55" />

      {/* Thin gold keyline just inside the frame */}
      <rect x={tx + 0.15} y={ty + 0.15} width={tw - 0.30} height={tw - 0.30}
        rx={Math.max(0.1, R - 0.15)} fill="none"
        stroke={FLAG.TRAY_KEYLINE_GOLD} strokeWidth="0.028" strokeOpacity="0.80" />

      {/* Ivory inner tray */}
      <rect x={ix} y={iy} width={iw} height={iw} rx={iR} fill={FLAG.TRAY_TRAY_FILL} />
      {/* Soft inset — a hairline shadow along the top/left inner edge */}
      <rect x={ix + 0.055} y={iy + 0.055} width={iw - 0.11} height={iw - 0.11}
        rx={Math.max(0.08, iR - 0.055)} fill={FLAG.TRAY_TRAY_INSET} />
      <rect x={ix} y={iy} width={iw} height={iw} rx={iR} fill="none"
        stroke="rgba(3,69,37,0.18)" strokeWidth="0.030" />

      {/* Four corner rosettes (outer corners of the tray) */}
      {([
        [rx0, ry0], [rx1, ry0], [rx0, ry1], [rx1, ry1],
      ] as [number, number][]).map(([px, py], i) => (
        <polygon key={`ro-${i}`} points={rosettePoints(px, py, ro, ri)}
          fill={FLAG.TRAY_ROSETTE_INK} fillOpacity="0.85" />
      ))}

      {/* Distinct per-player marker (colour-blind aid) — same position as before */}
      <PlayerMarker player={player} cx={markerPos[0]} cy={markerPos[1]} size={0.14} opacity={exists ? 0.85 : 0.45} />

      {/* Four pawn slots — exact engine centres and radius, unchanged */}
      {E.HOME_BASES[player].map(([br, bc], si) => (
        <g key={si}>
          <circle cx={bc + 0.5} cy={br + 0.5} r="0.40" fill={FLAG.FLAG_WHITE} />
          <circle cx={bc + 0.5} cy={br + 0.5} r="0.40" fill="none"
            stroke={FLAG.TRAY_SLOT_RING} strokeWidth="0.034" />
          <circle cx={bc + 0.5} cy={br + 0.5} r="0.335" fill="none"
            stroke={ink} strokeOpacity="0.30" strokeWidth="0.022" />
        </g>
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

      {/* Active-player emphasis: a gold ring hugging the tray, flat */}
      {isCurrent && (
        <rect x={tx - 0.06} y={ty - 0.06} width={tw + 0.12} height={tw + 0.12}
          rx={R + 0.06} fill="none"
          stroke={FLAG.BORDER_ACCENT} strokeWidth="0.055" strokeOpacity="0.85" />
      )}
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

// Centre hub — the flag theme's centre.
// The hub is a 3x3 window onto the flag base, and the emblem sits right behind it
// on the seam, so this draws a single gold hairline frame around the window and
// nothing else. The old four triangles could not stay: they covered 100% of the
// hub and buried the emblem completely. Player colour-coding is carried by the
// home trays, lanes, start cells, pawns and dice panels instead.
export function FlagCenterMedallion() {
  return (
    <rect x="6" y="6" width="3" height="3" fill="none"
      stroke={FLAG.BORDER_ACCENT} strokeWidth="0.030" strokeOpacity="0.70" />
  );
}
