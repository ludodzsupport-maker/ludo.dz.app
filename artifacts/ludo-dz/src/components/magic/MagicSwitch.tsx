import { memo, useEffect, useState } from 'react';

/** Master switch for the tide; false leaves the tile fully static. */
const SWITCH_ANIMATE = true;

/**
 * The Switch tile: two woven comets orbiting a deep electromagnetic well.
 * Drawn in local artwork units where one board cell is 100 units; the
 * wrapper below scales that space into the cell units used by the board.
 */
export interface MagicSwitchProps {
  x: number;
  y: number;
  /**
   * Game-paused stillness (the Neon exit-modal pause): freezes the tide in
   * place — no phase jump on resume. Same contract as the board's `paused`.
   */
  paused?: boolean;
}

// The tide is the only motion on this tile: the floater bobs, the shadow
// breathes under it, and the well stays perfectly static. Both loops share
// the same duration and easing so they stay in sync.
const SWITCH_CSS = `
@keyframes magic-switch-float {
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-7px); }
}
@keyframes magic-switch-shadow {
  0%, 100% { transform: scale(1); opacity: 1; }
  50%      { transform: scale(0.85); opacity: 0.7; }
}
.magic-switch__float {
  will-change: transform;
  animation: magic-switch-float 3.8s ease-in-out infinite;
}
.magic-switch__shadow {
  transform-box: fill-box;
  transform-origin: center;
  will-change: transform, opacity;
  animation: magic-switch-shadow 3.8s ease-in-out infinite;
}
.magic-switch__float--still,
.magic-switch__shadow--still {
  animation-play-state: paused;
}
@media (prefers-reduced-motion: reduce) {
  .magic-switch__float,
  .magic-switch__shadow {
    animation: none !important;
  }
}
`;

/** True while the document is hidden (app minimised / switched away). */
function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  );
  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === 'hidden');
    const onHide = () => setHidden(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);
  return hidden;
}

export const MagicSwitch = memo(function MagicSwitch({ x, y, paused }: MagicSwitchProps) {
  const hidden = useDocumentHidden();
  const still = hidden || paused === true;
  // SWITCH_ANIMATE=false removes the animation classes entirely, leaving the
  // tile in its resting pose; `--still` only pauses a live loop in place.
  const floatClass = SWITCH_ANIMATE
    ? (still ? 'magic-switch__float magic-switch__float--still' : 'magic-switch__float')
    : '';
  const shadowClass = SWITCH_ANIMATE
    ? (still ? 'magic-switch__shadow magic-switch__shadow--still' : 'magic-switch__shadow')
    : '';

  return (
    <g pointerEvents="none" aria-hidden="true">
      <style>{SWITCH_CSS}</style>
      <g transform={`translate(${x} ${y})`}>
        <g transform="scale(0.01)">
          <defs>
            <radialGradient id="msw-wellg" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#041c33" stopOpacity=".97" />
              <stop offset=".36" stopColor="#0a4a72" stopOpacity=".92" />
              <stop offset=".66" stopColor="#27b7e0" stopOpacity=".58" />
              <stop offset="1" stopColor="#27b7e0" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="msw-shg" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#02101c" stopOpacity=".8" />
              <stop offset="1" stopColor="#02101c" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="msw-beam" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="-8">
              <stop offset="0" stopColor="#4fd0f0" stopOpacity=".34" />
              <stop offset="1" stopColor="#4fd0f0" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="msw-white" gradientUnits="userSpaceOnUse" x1="0" y1="-28" x2="0" y2="28">
              <stop offset="0" stopColor="#f4feff" />
              <stop offset="1" stopColor="#9fd6e8" />
            </linearGradient>
            <linearGradient id="msw-black" gradientUnits="userSpaceOnUse" x1="0" y1="-28" x2="0" y2="28">
              <stop offset="0" stopColor="#0e3048" />
              <stop offset="1" stopColor="#02070d" />
            </linearGradient>
          </defs>

          <g className="msw-well">
            <ellipse cx="0" cy="6" rx="50" ry="46" fill="url(#msw-wellg)" />
            <polygon points="-14,30 14,30 24,-8 -24,-8" fill="url(#msw-beam)" />
            <ellipse cx="0" cy="8" rx="44" ry="35" fill="none" stroke="#7fe3ff" strokeWidth="1" strokeOpacity=".12" />
            <ellipse cx="0" cy="8" rx="38" ry="30" fill="none" stroke="#5fd3f0" strokeWidth="1.2" strokeOpacity=".3" />
            <ellipse cx="0" cy="8" rx="28" ry="21" fill="none" stroke="#7fe3ff" strokeWidth="1.8" strokeOpacity=".5" />
            <path d="M-28 8 A 28 21 0 0 0 28 8" fill="none" stroke="#bff3ff" strokeWidth="2.4" strokeOpacity=".6" strokeLinecap="round" />
            <path d="M-44 -2 l5 -5 l-2 -5 M44 6 l-5 5 l2 5 M-30 -30 l6 3 l-1 5 M30 36 l-6 -3 l1 -5" fill="none" stroke="#9aeaff" strokeWidth="1.4" strokeOpacity=".5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="-26" cy="-18" r="1.6" fill="#bff3ff" fillOpacity=".7" />
            <circle cx="24" cy="-24" r="1.2" fill="#bff3ff" fillOpacity=".7" />
            <circle cx="-8" cy="-31" r="1.3" fill="#bff3ff" fillOpacity=".6" />
            <circle cx="31" cy="-4" r="1.5" fill="#bff3ff" fillOpacity=".65" />
          </g>

          <g className={`msw-shadow${shadowClass ? ` ${shadowClass}` : ''}`}>
            <ellipse cx="0" cy="30" rx="24" ry="6.5" fill="url(#msw-shg)" />
          </g>

          <g transform="translate(0 -4)">
            <g className={`msw-floater${floatClass ? ` ${floatClass}` : ''}`}>
              <g transform="scale(.8) translate(-7 0)">
                <path d="M-36 -14 C-6 -14 4 14 36 14" fill="none" stroke="#6fd6f2" strokeOpacity=".7" strokeWidth="15" />
                <path d="M-36 -14 C-6 -14 4 14 36 14" fill="none" stroke="url(#msw-black)" strokeWidth="12" />
                <path d="M-36 14 C-6 14 4 -14 36 -14" fill="none" stroke="#031a2e" strokeOpacity=".85" strokeWidth="17" />
                <path d="M-36 14 C-6 14 4 -14 36 -14" fill="none" stroke="url(#msw-white)" strokeWidth="13" />
                <path d="M-36 12 C-6 12 4 -16 36 -16" fill="none" stroke="#ffffff" strokeOpacity=".5" strokeWidth="1.8" />
                <polygon points="26,26 50,14 26,2 33,14" fill="none" stroke="#6fd6f2" strokeOpacity=".8" strokeWidth="2.2" strokeLinejoin="round" />
                <polygon points="26,26 50,14 33,14" fill="#02080f" />
                <polygon points="33,14 50,14 26,2" fill="#14405a" />
                <polygon points="26,-26 50,-14 26,-2 33,-14" fill="none" stroke="#031a2e" strokeWidth="3" strokeLinejoin="round" />
                <polygon points="26,-26 50,-14 33,-14" fill="#f4feff" />
                <polygon points="33,-14 50,-14 26,-2" fill="#a3d9ea" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </g>
  );
});
