export const MAGIC_SPIDER_POUNCE_MS = 1500;

/**
 * Temporary visual-only attack artwork, mounted solely during an ordinary arrival.
 * Only transform and opacity are animated. The large actor sits below pawns; the
 * small front jaw layer is rendered inside the target pawn's existing outer group
 * so later pawns keep their paint order. The resting Spider and tool icon do not
 * use this component. The final pawn restore is temporary until an eat rule exists.
 */
export const MAGIC_SPIDER_POUNCE_CSS = `
.magic-spider-action-handoff {
  animation: magic-spider-action-handoff ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: opacity;
}
.magic-spider-resting-handoff {
  animation: magic-spider-resting-handoff ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: opacity;
}
.magic-spider-front-handoff {
  animation: magic-spider-front-handoff ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: opacity;
}
.magic-spider-rear-jaws {
  animation: magic-spider-rear-jaws ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: opacity;
}
.magic-spider-jaw-plate {
  animation: magic-spider-jaw-plate ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: opacity;
}
.magic-spider-action-root {
  transform-box: view-box;
  transform-origin: 250px 250px;
  animation: magic-spider-action-root ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
.magic-spider-action-abdomen {
  transform-box: view-box;
  transform-origin: 264px 250px;
  animation: magic-spider-action-abdomen ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
.magic-spider-jaw-upper,
.magic-spider-jaw-lower {
  transform-box: view-box;
  transform-origin: 238px 250px;
  will-change: transform;
}
.magic-spider-jaw-upper { animation: magic-spider-jaw-upper ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.magic-spider-jaw-lower { animation: magic-spider-jaw-lower ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.magic-spider-prey {
  transform-box: view-box;
  transform-origin: 0 0;
  animation: magic-spider-prey ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform, opacity;
}
.magic-spider-impact,
.magic-spider-mouth {
  transform-box: fill-box;
  transform-origin: center;
  will-change: transform, opacity;
}
.magic-spider-impact { animation: magic-spider-impact ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.magic-spider-mouth { animation: magic-spider-mouth ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
@keyframes magic-spider-action-handoff {
  0% { opacity: 0; }
  5%, 90% { opacity: 1; }
  94%, 100% { opacity: 0; }
}
@keyframes magic-spider-resting-handoff {
  0% { opacity: 1; }
  5%, 90% { opacity: 0; }
  94%, 100% { opacity: 1; }
}
@keyframes magic-spider-front-handoff {
  /* Rear jaws wrap below the pawn first. Only the physical swallow needs
     foreground occlusion; keeping it late preserves the player colour. */
  0%, 64% { opacity: 0; }
  68%, 72% { opacity: 1; }
  76%, 100% { opacity: 0; }
}
@keyframes magic-spider-rear-jaws {
  0%, 66% { opacity: 1; }
  72%, 100% { opacity: 0; }
}
@keyframes magic-spider-jaw-plate {
  0%, 54% { opacity: 0; }
  60%, 68% { opacity: 1; }
  74%, 100% { opacity: 0; }
}
@keyframes magic-spider-action-root {
  0% {
    transform: translate(0, 0) rotate(0deg) scale(1);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  8% {
    transform: translate(-70px, 0) rotate(140deg) scale(0.94, 1.06);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  18% {
    transform: translate(-135px, 0) rotate(180deg) scale(0.82, 1.14);
    animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1);
  }
  20% {
    transform: translate(-145px, 0) rotate(178deg) scale(0.78, 1.18);
    animation-timing-function: cubic-bezier(0.08, 0.78, 0.12, 1);
  }
  23.333% {
    transform: translate(-28px, 0) rotate(182deg) scale(1.32, 0.78);
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  26% {
    transform: translate(-18px, 0) rotate(176deg) scale(1.18, 0.88);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  30% {
    transform: translate(-42px, 0) rotate(180deg) scale(0.92, 1.10);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  38% {
    transform: translate(-34px, 0) rotate(180deg) scale(1.08, 0.94);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  52% {
    transform: translate(-40px, 0) rotate(180deg) scale(0.88, 1.12);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  64% {
    transform: translate(-32px, 0) rotate(180deg) scale(1.12, 0.90);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  70% {
    transform: translate(-38px, 0) rotate(180deg) scale(0.96, 1.04);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  78% {
    transform: translate(-65px, -10px) rotate(195deg) scale(1.06, 0.96);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  82% {
    transform: translate(-58px, 4px) rotate(185deg) scale(0.96, 1.06);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  86% {
    transform: translate(-64px, -2px) rotate(190deg) scale(1.02, 0.98);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  90% {
    transform: translate(-20px, 0) rotate(330deg) scale(0.96, 1.04);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  94% { transform: translate(0, 0) rotate(360deg) scale(1); }
  100% { transform: translate(0, 0) rotate(360deg) scale(1); }
}
@keyframes magic-spider-action-abdomen {
  0%, 8% { transform: rotate(0deg) scale(1); }
  18% { transform: rotate(-4deg) scale(0.90, 1.12); }
  23.333% { transform: rotate(6deg) scale(1.18, 0.82); }
  30% { transform: rotate(-5deg) scale(0.92, 1.08); }
  52% { transform: rotate(4deg) scale(1.10, 0.90); }
  64% { transform: rotate(-6deg) scale(0.86, 1.16); }
  70% { transform: rotate(5deg) scale(1.20, 0.86); }
  78% { transform: rotate(-3deg) scale(0.96, 1.04); }
  86%, 100% { transform: rotate(0deg) scale(1); }
}
@keyframes magic-spider-jaw-upper {
  0%, 10% { transform: rotate(0deg); }
  18% { transform: rotate(24deg); }
  23.333% { transform: rotate(6deg); }
  27% { transform: rotate(12deg); }
  34% { transform: rotate(2deg); }
  50% { transform: rotate(-2deg); }
  58% { transform: rotate(-10deg); }
  62% { transform: rotate(-30deg); }
  66% { transform: rotate(-32deg); }
  70% { transform: rotate(-30deg); }
  78% { transform: rotate(-12deg); }
  90% { transform: rotate(16deg); }
  100% { transform: rotate(0deg); }
}
@keyframes magic-spider-jaw-lower {
  0%, 10% { transform: rotate(0deg); }
  18% { transform: rotate(-18deg); }
  23.333% { transform: rotate(-12deg); }
  27% { transform: rotate(-16deg); }
  34% { transform: rotate(-6deg); }
  50% { transform: rotate(4deg); }
  58% { transform: rotate(6deg); }
  62% { transform: rotate(20deg); }
  66% { transform: rotate(32deg); }
  70% { transform: rotate(30deg); }
  78% { transform: rotate(14deg); }
  90% { transform: rotate(-20deg); }
  100% { transform: rotate(0deg); }
}
@keyframes magic-spider-prey {
  0%, 18% {
    transform: translate(0, 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  22% {
    transform: translate(0.08px, 0) rotate(8deg) scale(1.08, 0.94);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.08, 0.78, 0.12, 1);
  }
  24% {
    transform: translate(0.14px, -0.03px) rotate(10deg) scale(1.12, 0.90);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  27% {
    transform: translate(0.06px, 0.02px) rotate(-12deg) scale(0.82, 1.18);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  31% {
    transform: translate(0.02px, 0) rotate(8deg) scale(1.18, 0.78);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  40% {
    transform: translate(-0.04px, 0) rotate(-10deg) scale(0.98, 0.90);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  55% {
    transform: translate(-0.16px, 0.01px) rotate(-20deg) scale(0.90);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  64% {
    transform: translate(-0.24px, 0) rotate(-28deg) scale(0.62);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  68% {
    transform: translate(-0.27px, 0) rotate(-32deg) scale(0.34);
    opacity: 1;
  }
  70%, 93% {
    transform: translate(-0.27px, 0) rotate(-32deg) scale(0.16);
    opacity: 0;
  }
  94% {
    transform: translate(0, 0) rotate(0deg) scale(0.88);
    opacity: 0;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  98% {
    transform: translate(0, 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  100% { transform: translate(0, 0) rotate(0deg) scale(1); opacity: 1; }
}
@keyframes magic-spider-impact {
  0%, 22% { transform: scale(0.35) rotate(-8deg); opacity: 0; }
  24% { transform: scale(1.15) rotate(2deg); opacity: 1; }
  27% { transform: scale(1.35) rotate(7deg); opacity: 0.9; }
  30%, 100% { transform: scale(1.55) rotate(10deg); opacity: 0; }
}
@keyframes magic-spider-mouth {
  0%, 54% { transform: scale(0.50); opacity: 0; }
  60% { transform: scale(0.85); opacity: 1; }
  66%, 68% { transform: scale(1); opacity: 1; }
  74%, 100% { transform: scale(0.70); opacity: 0; }
}
`;

const LEG_PATHS = [
  'M237 244 L228 233 L218 231 L205 211',
  'M241 243 L234 230 L228 215 L238 204',
  'M244 244 L250 231 L266 224 L295 214',
  'M237 256 L228 267 L218 269 L205 289',
  'M241 257 L234 270 L228 285 L238 296',
  'M244 256 L250 269 L266 276 L295 286',
];

function RearJaws() {
  return (
    <>
      <g className="magic-spider-jaw-upper" fill="none" strokeLinecap="round">
        <path d="M240 236 Q205 200 172 226" stroke="#d1d9d9" strokeWidth="14" />
        <path d="M240 236 Q205 200 172 226" stroke="#29343b" strokeWidth="9" />
      </g>
      <g className="magic-spider-jaw-lower" fill="none" strokeLinecap="round">
        <path d="M240 264 Q205 300 172 274" stroke="#d1d9d9" strokeWidth="14" />
        <path d="M240 264 Q205 300 172 274" stroke="#29343b" strokeWidth="9" />
      </g>
    </>
  );
}

export function MagicSpiderPounceActor({ x, y }: { x: number; y: number }) {
  return (
    <svg x={x - 2.5} y={y - 2.5} width="5" height="5" viewBox="0 0 500 500"
      overflow="visible" pointerEvents="none" aria-hidden="true" data-spider-pounce="active">
      <g className="magic-spider-action-handoff">
        <g className="magic-spider-action-root">
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {LEG_PATHS.map(d => (
              <g key={d}>
                <path d={d} stroke="#d1d9d9" strokeWidth="9" />
                <path d={d} stroke="#29343b" strokeWidth="6" />
              </g>
            ))}
          </g>
          <g className="magic-spider-rear-jaws"><RearJaws /></g>
          <g className="magic-spider-action-abdomen">
            <ellipse cx="264" cy="250" rx="22" ry="17" fill="#d1d9d9" />
            <ellipse cx="264" cy="250" rx="19" ry="14.5" fill="#283239" />
            <path d="M251 245 Q264 234 281 243 Q266 241 256 250 Z" fill="#758187" opacity="0.72" />
            <path d="M254 256 Q264 262 274 255" fill="none" stroke="#151e23" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          <path d="M247 244 Q250 245 252 248 L252 252 Q250 255 247 256 L245 252 L245 248 Z" fill="#d1d9d9" />
          <path d="M247.5 245.5 Q249.5 246.5 250.5 248.5 L250.5 251.5 Q249.5 253.5 247.5 254.5 L246.5 251.5 L246.5 248.5 Z" fill="#202a30" />
          <g className="magic-spider-action-head">
            <ellipse cx="239.5" cy="250" rx="14.5" ry="12.5" fill="#d1d9d9" />
            <ellipse cx="239.5" cy="250" rx="12.5" ry="10.5" fill="#354149" stroke="#202a30" strokeWidth="1.4" />
            <path d="M234.5 245 Q239 242.3 244 244" fill="none" stroke="#8d9a9e" strokeWidth="2" strokeLinecap="round" opacity="0.76" />
            <circle cx="231.8" cy="247.4" r="2.4" fill="#d6dedd" stroke="#1b242a" strokeWidth="1" />
            <circle cx="231.8" cy="252.6" r="2.4" fill="#d6dedd" stroke="#1b242a" strokeWidth="1" />
            <circle cx="232" cy="247.5" r="0.9" fill="#f1f3ed" />
            <circle cx="232" cy="252.5" r="0.9" fill="#f1f3ed" />
            <path d="M231 248.4 Q227.5 246.6 226.8 244.8 M231 251.6 Q227.5 253.4 226.8 255.2"
              fill="none" stroke="#d1d9d9" strokeWidth="4" strokeLinecap="round" />
            <path d="M231 248.4 Q227.5 246.6 226.8 244.8 M231 251.6 Q227.5 253.4 226.8 255.2"
              fill="none" stroke="#29343b" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function MagicSpiderPounceFront({ x = 0, y = 0, color }: { x?: number; y?: number; color: string }) {
  return (
    <svg x={x - 2.5} y={y - 2.5} width="5" height="5" viewBox="0 0 500 500"
      overflow="visible" pointerEvents="none" aria-hidden="true" data-spider-pounce-front="active">
      <g className="magic-spider-action-root">
        <g className="magic-spider-front-handoff">
          <g className="magic-spider-jaw-upper">
            <path d="M240 236 Q205 200 172 226" fill="none" stroke="#d1d9d9" strokeWidth="16" strokeLinecap="round" />
            <path d="M240 236 Q205 200 172 226" fill="none" stroke="#29343b" strokeWidth="10" strokeLinecap="round" />
            <g className="magic-spider-jaw-plate">
              <path d="M238 238 Q210 214 178 224 Q196 246 230 252 Z" fill="#d1d9d9" />
              <path d="M236 239 Q211 220 185 227 Q201 242 228 248 Z" fill="#29343b" />
            </g>
          </g>
          <g className="magic-spider-jaw-lower">
            <path d="M240 264 Q205 300 172 274" fill="none" stroke="#d1d9d9" strokeWidth="16" strokeLinecap="round" />
            <path d="M240 264 Q205 300 172 274" fill="none" stroke="#29343b" strokeWidth="10" strokeLinecap="round" />
            <g className="magic-spider-jaw-plate">
              <path d="M238 262 Q210 286 178 276 Q196 254 230 248 Z" fill="#d1d9d9" />
              <path d="M236 261 Q211 280 185 273 Q201 258 228 252 Z" fill="#29343b" />
            </g>
          </g>
          <g transform="translate(242 250)">
            <g className="magic-spider-mouth">
              <ellipse rx="24" ry="18" fill="#d1d9d9" />
              <ellipse rx="20" ry="14.5" fill="#202a30" />
              <path d="M-11 -3 Q0 -8 11 -3" fill="none" stroke="#758187" strokeWidth="2" strokeLinecap="round" />
            </g>
          </g>
        </g>
        <g transform="translate(220 250)">
            <g className="magic-spider-impact" fill="#fff3c4" stroke="#29343b" strokeWidth="2"
              strokeLinejoin="round" data-pawn-color={color}>
              <path d="M-26 -12 L-46 -20 L-36 -3 Z" />
              <path d="M-7 -28 L-10 -50 L4 -34 Z" />
              <path d="M-26 12 L-46 20 L-36 3 Z" />
            </g>
        </g>
      </g>
    </svg>
  );
}
