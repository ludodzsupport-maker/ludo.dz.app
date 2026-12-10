export interface MagicGateProps {
  x: number;
  y: number;
}

/** Static, isolated gate artwork in cell-local coordinates centered at (0, 0). */
export function MagicGate({ x, y }: MagicGateProps) {
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none" aria-hidden="true">
      <radialGradient id="magic-gate-disc" cx="50%" cy="50%" fx="63%" fy="63%" r="46%">
        <stop offset="70%" stopColor="#0b091f" stopOpacity="1" />
        <stop offset="100%" stopColor="#4a2d72" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="magic-gate-spiral" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="0.46">
        <stop offset="0%" stopColor="#fff8ff" stopOpacity="0.98" />
        <stop offset="18%" stopColor="#8b3dff" stopOpacity="1" />
        <stop offset="82%" stopColor="#2b6cff" stopOpacity="0.78" />
        <stop offset="98%" stopColor="#2b6cff" stopOpacity="0" />
      </radialGradient>

      <g className="magic-gate__base">
        <circle r="0.42" fill="url(#magic-gate-disc)" />
        <path
          d="M 0.34 0 A 0.34 0.34 0 1 0 -0.34 0 A 0.34 0.34 0 1 0 0.34 0 Z M 0.334 0 A 0.334 0.334 0 1 1 -0.334 0 A 0.334 0.334 0 1 1 0.334 0 Z M -0.285 -0.08 m -0.009 0 a 0.009 0.009 0 1 0 0.018 0 a 0.009 0.009 0 1 0 -0.018 0 M 0.02 -0.32 m -0.007 0 a 0.007 0.007 0 1 0 0.014 0 a 0.007 0.007 0 1 0 -0.014 0 M 0.29 -0.17 m -0.01 0 a 0.01 0.01 0 1 0 0.02 0 a 0.01 0.01 0 1 0 -0.02 0 M 0.31 0.12 m -0.006 0 a 0.006 0.006 0 1 0 0.012 0 a 0.006 0.006 0 1 0 -0.012 0 M -0.18 0.27 m -0.008 0 a 0.008 0.008 0 1 0 0.016 0 a 0.008 0.008 0 1 0 -0.016 0"
          fill="url(#magic-gate-spiral)"
          fillOpacity="0.18"
          fillRule="evenodd"
          stroke="#281548"
          strokeOpacity="0.16"
          strokeWidth="0.005"
        />
      </g>

      <g className="magic-gate__arms">
        <path
          d="M -0.105 0.018 C -0.060 0.138 0.083 0.226 0.218 0.126 C 0.295 0.068 0.392 -0.075 0.441 -0.114 C 0.412 -0.087 0.290 -0.005 0.215 0.061 C 0.103 0.158 -0.008 0.140 -0.082 0.082 C -0.115 0.056 -0.127 0.033 -0.105 0.018 Z M 0.037 -0.100 C -0.090 -0.121 -0.237 -0.041 -0.218 0.126 C -0.206 0.221 -0.131 0.377 -0.122 0.439 C -0.131 0.400 -0.141 0.254 -0.160 0.156 C -0.188 0.010 -0.117 -0.077 -0.030 -0.112 C 0.009 -0.128 0.035 -0.126 0.037 -0.100 Z M 0.068 0.082 C 0.150 -0.017 0.154 -0.185 0.000 -0.252 C -0.089 -0.289 -0.261 -0.302 -0.319 -0.325 C -0.281 -0.313 -0.149 -0.249 -0.055 -0.217 C 0.085 -0.168 0.125 -0.063 0.112 0.030 C 0.106 0.072 0.092 0.093 0.068 0.082 Z M 0 -0.076 A 0.076 0.076 0 1 0 0 0.076 A 0.076 0.076 0 1 0 0 -0.076 Z"
          fill="url(#magic-gate-spiral)"
        />
      </g>
    </g>
  );
}
