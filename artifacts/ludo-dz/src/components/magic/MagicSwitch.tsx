import type { CSSProperties } from 'react';

export interface MagicSwitchProps {
  x: number;
  y: number;
  paused?: boolean;
}

// Keep this emergency switch beside the component: false removes the CSS
// animation while preserving the same static SVG artwork and mounted node.
const SWITCH_ANIMATE = true;

const SWITCH_CSS = `
@keyframes magic-switch-float {
  0%, 100% { transform: translate(var(--magic-switch-x), var(--magic-switch-y)) translateY(0px); }
  50% { transform: translate(var(--magic-switch-x), var(--magic-switch-y)) translateY(-1.5px); }
}
@keyframes magic-switch-shadow {
  0%, 100% { opacity: 0.9; transform: translate(var(--magic-switch-x), var(--magic-switch-y)) scale(1); }
  50% { opacity: 0.63; transform: translate(var(--magic-switch-x), var(--magic-switch-y)) scale(0.85); }
}
.magic-switch__floater,
.magic-switch__shadow {
  transform-box: view-box;
  transform-origin: 0px 0px;
  animation-duration: 3.8s;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
.magic-switch__static { animation: none !important; will-change: auto !important; }
.magic-switch__floater { animation-name: magic-switch-float; will-change: transform; }
.magic-switch__shadow { animation-name: magic-switch-shadow; will-change: transform, opacity; }
.magic-switch__still { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) {
  .magic-switch__floater,
  .magic-switch__shadow { animation: none !important; }
  .magic-switch__floater,
  .magic-switch__shadow { will-change: auto !important; }
}
`;

/** Floating exchange tile in board-cell-local coordinates. */
export function MagicSwitch({ x, y, paused }: MagicSwitchProps) {
  const xy = { '--magic-switch-x': `${x}px`, '--magic-switch-y': `${y}px` } as CSSProperties;
  const enabledClass = SWITCH_ANIMATE ? '' : ' magic-switch__static';
  const stillClass = paused ? ' magic-switch__still' : '';
  return (
    <g pointerEvents="none" aria-hidden="true">
      <style>{SWITCH_CSS}</style>
      <defs>
        <radialGradient id="magic-switch-well" cx="50%" cy="44%" r="54%">
          <stop offset="0%" stopColor="#062a47" stopOpacity="0.92" />
          <stop offset="50%" stopColor="#27b7e0" stopOpacity="0.66" />
          <stop offset="100%" stopColor="#27b7e0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="magic-switch-white" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e8fbff" />
          <stop offset="100%" stopColor="#a9dbea" />
        </linearGradient>
        <linearGradient id="magic-switch-black" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#10303f" />
          <stop offset="100%" stopColor="#05121c" />
        </linearGradient>
      </defs>

      {/* Static electric gravity well; the gradient dissolves to transparency. */}
      <g className="magic-switch__well" transform={`translate(${x} ${y})`}>
        <ellipse cy="0.015" rx="0.49" ry="0.37" fill="url(#magic-switch-well)" />
        <ellipse cy="0.015" rx="0.36" ry="0.275" fill="none" stroke="#57c9ed" strokeOpacity="0.30" strokeWidth="0.012" />
        <ellipse cy="0.015" rx="0.27" ry="0.205" fill="none" stroke="#57c9ed" strokeOpacity="0.24" strokeWidth="0.012" />
        <ellipse cy="0.015" rx="0.18" ry="0.137" fill="none" stroke="#57c9ed" strokeOpacity="0.17" strokeWidth="0.012" />
        <path d="M-.39-.035l.035-.018m.11-.235l.026-.015m.355.015l.03.019m.205.19l.032.013m-.57.305l.027.012" fill="none" stroke="#6fd6f2" strokeOpacity="0.32" strokeWidth="0.009" />
      </g>

      {/* Only this contact shadow and the arrow group animate. */}
      <g className={`magic-switch__shadow${enabledClass}${stillClass}`} style={xy}>
        <ellipse cy="0.33" rx="0.22" ry="0.04" fill="url(#magic-switch-well)" fillOpacity="0.62" />
      </g>
      <g className={`magic-switch__floater${enabledClass}${stillClass}`} style={xy}>
        {/* Dark arrow runs upper-left to lower-right; cyan hairline retains contrast. */}
        <path d="M-.37-.16 C-.25-.30-.06-.29.08-.16 L.17-.075 L.235-.145 L.385.005 L.19.045 L.19-.035 L.105-.11 C.025-.18-.08-.17-.16-.09 L-.23-.02 Z" fill="url(#magic-switch-black)" stroke="#6fd6f2" strokeOpacity="0.60" strokeWidth="0.015" strokeLinejoin="round" />
        {/* White return arrow crosses over the dark body with a fine dark edge. */}
        <path d="M.37.16 C.25.30.06.29-.08.16 L-.17.075 L-.235.145 L-.385-.005 L-.19-.045 L-.19.035 L-.105.11 C-.025.18.08.17.16.09 L.23.02 Z" fill="url(#magic-switch-white)" stroke="#05121c" strokeOpacity="0.72" strokeWidth="0.012" strokeLinejoin="round" />
      </g>
    </g>
  );
}
