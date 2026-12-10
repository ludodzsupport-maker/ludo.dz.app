export interface MagicGateProps {
  x: number;
  y: number;
}

/** Static, isolated gate artwork in cell-local coordinates centered at (0, 0). */
export function MagicGate({ x, y }: MagicGateProps) {
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none" aria-hidden="true">
      <radialGradient id="magic-gate-disc" cx="34%" cy="30%" r="76%">
        <stop offset="0%" stopColor="#09091f" />
        <stop offset="100%" stopColor="#281248" />
      </radialGradient>
      <radialGradient id="magic-gate-spiral" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="0.42">
        <stop offset="0%" stopColor="#fff8ff" stopOpacity="0.98" />
        <stop offset="18%" stopColor="#8b3dff" stopOpacity="1" />
        <stop offset="100%" stopColor="#2b6cff" stopOpacity="0.72" />
      </radialGradient>

      <g className="magic-gate__base">
        <circle r="0.42" fill="url(#magic-gate-disc)" stroke="#bd9aff" strokeOpacity="0.78" strokeWidth="0.014" />
        <path
          d="M -0.285 -0.08 m -0.009 0 a 0.009 0.009 0 1 0 0.018 0 a 0.009 0.009 0 1 0 -0.018 0 M 0.02 -0.32 m -0.007 0 a 0.007 0.007 0 1 0 0.014 0 a 0.007 0.007 0 1 0 -0.014 0 M 0.29 -0.17 m -0.01 0 a 0.01 0.01 0 1 0 0.02 0 a 0.01 0.01 0 1 0 -0.02 0 M 0.31 0.12 m -0.006 0 a 0.006 0.006 0 1 0 0.012 0 a 0.006 0.006 0 1 0 -0.012 0 M -0.18 0.27 m -0.008 0 a 0.008 0.008 0 1 0 0.016 0 a 0.008 0.008 0 1 0 -0.016 0"
          fill="url(#magic-gate-spiral)"
        />
      </g>

      <g className="magic-gate__arms">
        <path
          d="M -0.105 0.018 C -0.060 0.138 0.083 0.226 0.218 0.126 C 0.295 0.068 0.346 -0.045 0.390 -0.100 C 0.360 -0.070 0.290 -0.005 0.215 0.061 C 0.103 0.158 -0.008 0.140 -0.082 0.082 C -0.115 0.056 -0.127 0.033 -0.105 0.018 Z M 0.037 -0.100 C -0.090 -0.121 -0.237 -0.041 -0.218 0.126 C -0.206 0.221 -0.134 0.322 -0.108 0.388 C -0.119 0.347 -0.141 0.254 -0.160 0.156 C -0.188 0.010 -0.117 -0.077 -0.030 -0.112 C 0.009 -0.128 0.035 -0.126 0.037 -0.100 Z M 0.068 0.082 C 0.150 -0.017 0.154 -0.185 0.000 -0.252 C -0.089 -0.289 -0.212 -0.277 -0.282 -0.288 C -0.241 -0.277 -0.149 -0.249 -0.055 -0.217 C 0.085 -0.168 0.125 -0.063 0.112 0.030 C 0.106 0.072 0.092 0.093 0.068 0.082 Z"
          fill="url(#magic-gate-spiral)"
        />
        <circle r="0.076" fill="url(#magic-gate-spiral)" stroke="#281548" strokeWidth="0.027" />
      </g>
    </g>
  );
}
