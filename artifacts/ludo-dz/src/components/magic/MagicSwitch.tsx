import { memo } from 'react';

const COMET = 'M -0.24 0.04 C -0.24 -0.124 -0.1 -0.237 0.086 -0.25 A 0.13 0.13 0 1 1 0.118 -0.118 C 0.024 -0.17 -0.155 -0.125 -0.24 0.04 Z';

export const MagicSwitch = memo(function MagicSwitch({ x, y }: { x: number; y: number }) {
  return (
    <g pointerEvents="none" aria-hidden="true">
      <g transform={`translate(${x} ${y})`}>
        <radialGradient id="magic-switch-disc" cx="50%" cy="50%" fx="58%" fy="58%" r="50%">
          <stop offset="65%" stopColor="#051425" />
          <stop offset="100%" stopColor="#045664" stopOpacity="0" />
        </radialGradient>
        <circle r="0.48" fill="url(#magic-switch-disc)" />
        <linearGradient id="magic-switch-ring" x1="15%" y1="15%" x2="85%" y2="85%">
          <stop offset="0%" stopColor="#85fff5" />
          <stop offset="100%" stopColor="#d8992d" />
        </linearGradient>
        <radialGradient id="magic-switch-teal" gradientUnits="userSpaceOnUse" cx="0.21" cy="-0.21" fx="0.19" fy="-0.23" r="0.13">
          <stop offset="28%" stopColor="#b8fff6" />
          <stop offset="100%" stopColor="#19d3c5" />
        </radialGradient>
        <radialGradient id="magic-switch-gold" gradientUnits="userSpaceOnUse" cx="0.21" cy="-0.21" fx="0.23" fy="-0.19" r="0.13">
          <stop offset="28%" stopColor="#fff1b8" />
          <stop offset="100%" stopColor="#f5c242" />
        </radialGradient>
        {/* The orbit shares the tile origin; the disc and core stay independent. */}
        <g strokeWidth="0.04" strokeLinejoin="round">
          <circle r="0.297" fill="none" stroke="url(#magic-switch-ring)" />
          <path d={COMET} fill="url(#magic-switch-teal)" stroke="#19d3c5" strokeOpacity="0.26" />
          <path d={COMET} transform="rotate(180)" fill="url(#magic-switch-gold)" stroke="#f5c242" strokeOpacity="0.26" />
        </g>
        <path d="M 0 -0.088 L 0.066 0 0 0.088 -0.066 0 Z" fill="#f1ffff" stroke="#96faff" strokeOpacity="0.18" strokeWidth="0.04" strokeLinejoin="round" />
      </g>
    </g>
  );
});
