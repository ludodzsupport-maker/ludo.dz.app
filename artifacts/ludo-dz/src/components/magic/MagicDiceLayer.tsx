import { memo } from 'react';
import type { MagicDieKind, MagicDiePlacement } from '../../lib/magic/magic-dice';
import { PIP_COORDINATES } from '../../lib/magic/magic-die-faces';

interface MagicDiceLayerProps {
  placements: readonly MagicDiePlacement[];
  /**
   * Marker kinds currently hidden (rendered at opacity 0, not removed) while a
   * magic-die reveal animates above the board. Restored to opacity 1 as soon
   * as the kind leaves this set — the marker itself is never unmounted or
   * mutated in game state.
   */
  hiddenKinds?: readonly MagicDieKind[];
}

/** Static, non-interactive SVG markers between the board surface and its pawns. */
export const MagicDiceLayer = memo(function MagicDiceLayer({ placements, hiddenKinds }: MagicDiceLayerProps) {
  return (
    <g aria-hidden="true" pointerEvents="none">
      <defs>
        <linearGradient id="magic-die-ivory" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffef5" />
          <stop offset="0.58" stopColor="#f4efd9" />
          <stop offset="1" stopColor="#d8d0b6" />
        </linearGradient>
        <linearGradient id="magic-die-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff7078" />
          <stop offset="0.52" stopColor="#e5293d" />
          <stop offset="1" stopColor="#a90e28" />
        </linearGradient>
      </defs>
      {placements.map(({ kind, cell: [row, column], face: faceValue = 5 }) => {
        const x = column + 0.5;
        const y = row + 0.5;
        const isRed = kind === 'red';
        const face = isRed ? 'url(#magic-die-red)' : 'url(#magic-die-ivory)';
        const pip = isRed ? '#fff0e8' : '#334254';
        // Opacity (not mount/unmount) keeps the board's static layer stable:
        // the marker is still drawn while a reveal hides it, then simply comes
        // back — game state never changes.
        const hidden = hiddenKinds?.includes(kind) ?? false;
        return (
          <g key={kind} transform={`translate(${x} ${y})`} opacity={hidden ? 0 : 1}>
            {/* A simple contact shadow keeps the marker grounded without filters. */}
            <ellipse cx="0.015" cy="0.275" rx="0.245" ry="0.060" fill="#020814" opacity="0.58" />
            <rect x="-0.325" y="-0.345" width="0.65" height="0.65" rx="0.145"
              fill={isRed ? '#791126' : '#b7ad93'} opacity="0.78" />
            <rect x="-0.325" y="-0.365" width="0.65" height="0.65" rx="0.145"
              fill={face} stroke={isRed ? '#8f1027' : '#fffdf3'} strokeWidth="0.035" />
            <path d="M-0.20 -0.31 Q0 -0.38 0.20 -0.31" fill="none"
              stroke={isRed ? '#ffd0c9' : '#ffffff'} strokeWidth="0.025" strokeLinecap="round" opacity="0.82" />
            <g fill={pip}>
              {PIP_COORDINATES[faceValue].map(([cx, cy]) => (
                <circle key={`${cx},${cy}`} cx={cx} cy={cy} r="0.043" />
              ))}
            </g>
            <rect x="-0.285" y="-0.325" width="0.57" height="0.57" rx="0.115"
              fill="none" stroke={isRed ? '#ff9a91' : '#fffdf3'} strokeWidth="0.012" opacity="0.58" />
          </g>
        );
      })}
    </g>
  );
});
