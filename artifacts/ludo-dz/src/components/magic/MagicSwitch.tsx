import { memo } from 'react';

const ARC = 'M -0.13 -0.19 A 0.23 0.23 0 0 1 0.22 -0.07';
const ARROWHEAD = 'M 0.08 -0.09 H 0.345 L 0.22 0.12 Z';

export const MagicSwitch = memo(function MagicSwitch({ x, y }: { x: number; y: number }) {
  return (
    <g pointerEvents="none" aria-hidden="true">
      <g transform={`translate(${x} ${y})`}>
        <linearGradient id="magic-switch-disc" x1="0.25" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#304c70" />
          <stop offset="0.5" stopColor="#0d1d36" />
          <stop offset="1" stopColor="#040c22" />
        </linearGradient>
        <circle r="0.42" fill="url(#magic-switch-disc)" />
        <circle r="0.384" fill="none" stroke="#749db8" strokeWidth="0.023" />
        <path d={ARC} fill="none" stroke="#0fa3b1" strokeWidth="0.11" strokeLinecap="round" />
        <path d={ARROWHEAD} fill="#19d3c5" />
        <g transform="rotate(180)">
          <path d={ARC} fill="none" stroke="#e0a526" strokeWidth="0.11" strokeLinecap="round" />
          <path d={ARROWHEAD} fill="#f5c242" />
        </g>
        <circle r="0.06" fill="#efffff" />
      </g>
    </g>
  );
});
