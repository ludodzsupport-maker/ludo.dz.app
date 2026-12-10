export interface MagicGateProps {
  x: number;
  y: number;
}

/** Static, isolated gate artwork in cell-local coordinates centered at (0, 0). */
export function MagicGate({ x, y }: MagicGateProps) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      pointerEvents="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="magic-gate-aura" cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#b86aff" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#268dff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="magic-gate-spiral" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e6c8ff" />
          <stop offset="100%" stopColor="#54caff" />
        </linearGradient>
      </defs>
      <circle r="0.47" fill="url(#magic-gate-aura)" />
      <g className="magic-gate__arms">
        <circle r="0.32" fill="#111025" stroke="#f0e8ff" strokeOpacity="0.92" strokeWidth="0.045" />
        <path
          d="M 0.02 0.02 C 0.09 -0.02 0.14 0.05 0.11 0.12 C 0.07 0.22 -0.08 0.21 -0.17 0.12 C -0.29 -0.01 -0.20 -0.22 -0.04 -0.27 C 0.12 -0.33 0.29 -0.20 0.28 -0.04"
          fill="none"
          stroke="url(#magic-gate-spiral)"
          strokeWidth="0.048"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}
