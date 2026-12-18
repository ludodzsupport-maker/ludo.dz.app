import { memo } from 'react';

// Temporary visual-only decoration. This is deliberately not match state: the
// cell is a regular, non-safe, non-start track square and no placement logic
// reads or writes it.
export const MAGIC_SPIDER_TEMP_CELL = [6, 11] as const;
export const MAGIC_SPIDER_POUNCE_MS = 1200;

/**
 * This stylesheet is mounted by BoardSVG only while a pounce is active. All
 * motion is CSS-driven: there is no JavaScript frame loop, filter, particle,
 * or full-board overlay. The Spider keeps its existing below-pawn paint order,
 * so other pawns remain visible and the effect never adds a tap target.
 *
 * The last pawn keyframes are deliberately a temporary restore: without the
 * future eat rule, the real pawn must not be left invisible or removed.
 * Reduced motion never mounts this stylesheet; the move trigger skips the run.
 */
export const MAGIC_SPIDER_POUNCE_CSS = `
.magic-spider-pounce {
  transform-box: view-box;
  transform-origin: 50px 50px;
  animation: magic-spider-pounce ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
}
.magic-spider-pounce-legs {
  transform-box: view-box;
  transform-origin: 50px 50px;
}
.magic-spider-pounce-legs-upper {
  animation: magic-spider-leg-wrap-upper ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
}
.magic-spider-pounce-legs-lower {
  animation: magic-spider-leg-wrap-lower ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
}
.magic-spider-prey {
  transform-box: view-box;
  transform-origin: 0 0;
  animation: magic-spider-prey ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  pointer-events: none;
}
@keyframes magic-spider-pounce {
  0% {
    transform: translate(0, 0) rotate(0deg) scale(1);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  10% {
    transform: translate(-5px, -2px) rotate(-4deg) scale(1.03);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  22% {
    transform: translate(-20px, -6px) rotate(-9deg) scale(0.92, 0.96);
    animation-timing-function: cubic-bezier(0.16, 0.84, 0.28, 1);
  }
  32% {
    transform: translate(4px, 2px) rotate(2deg) scale(1.12, 0.96);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  40% { transform: translate(-6px, 1px) rotate(0deg) scale(1.04, 1.06); }
  58% { transform: translate(-10px, 2px) rotate(0deg) scale(1.02, 0.98); }
  72% { transform: translate(-4px, 1px) rotate(0deg) scale(1.06, 0.96); }
  86% { transform: translate(1px, 0) rotate(0deg) scale(0.99, 1.02); }
  100% { transform: translate(0, 0) rotate(0deg) scale(1); }
}
@keyframes magic-spider-leg-wrap-upper {
  0%, 28% {
    transform: rotate(0deg) scale(1);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  40%, 68% {
    transform: rotate(16deg) scale(0.82, 0.78);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  84%, 100% { transform: rotate(0deg) scale(1); }
}
@keyframes magic-spider-leg-wrap-lower {
  0%, 28% {
    transform: rotate(0deg) scale(1);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  40%, 68% {
    transform: rotate(-16deg) scale(0.82, 0.78);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  84%, 100% { transform: rotate(0deg) scale(1); }
}
@keyframes magic-spider-prey {
  0%, 22% {
    transform: translate(0, 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.16, 0.84, 0.28, 1);
  }
  32% {
    transform: translate(0, -0.10px) rotate(-6deg) scale(1.06);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  40% {
    transform: translate(0.01px, -0.06px) rotate(3deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  58% {
    transform: translate(0.025px, 0.01px) rotate(12deg) scale(0.62);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.5, 0, 0.8, 0.4);
  }
  72% { transform: translate(0.035px, 0.025px) rotate(18deg) scale(0.26); opacity: 0.82; }
  80% { transform: translate(0.04px, 0.03px) rotate(22deg) scale(0.08); opacity: 0; }
  88% {
    transform: translate(0, 0) rotate(0deg) scale(1);
    opacity: 0;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  100% { transform: translate(0, 0) rotate(0deg) scale(1); opacity: 1; }
}
`;

const UPPER_LEGS = [
  { d: 'M37 44 L28 33 L18 31 L5 11', joints: [[28, 33], [18, 31]] },
  { d: 'M41 43 L34 30 L28 15 L38 4', joints: [[34, 30], [28, 15]] },
  { d: 'M44 44 L50 31 L66 24 L95 14', joints: [[50, 31], [66, 24]] },
] as const;

function LegSet({ mirrorY = false }: { mirrorY?: boolean }) {
  return (
    <g transform={mirrorY ? 'translate(0 100) scale(1 -1)' : undefined}>
      {UPPER_LEGS.map(({ d, joints }) => (
        <g key={d} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Silver edge over a charcoal core gives the same silhouette contrast
              on both the dark Neon/DZ boards and the pale Classic/Normal boards. */}
          <path d={d} stroke="#d1d9d9" strokeWidth="4.8" />
          <path d={d} stroke="#29343b" strokeWidth="3.2" />
          {joints.map(([cx, cy]) => (
            <g key={`${cx}-${cy}`}>
              <circle cx={cx} cy={cy} r="2.65" fill="#d1d9d9" />
              <circle cx={cx} cy={cy} r="1.65" fill="#29343b" />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

/**
 * Flat top-view spider in a 100 × 100 box, based on the supplied reference:
 * two distinct graphite body sections, six long jointed legs (three per side),
 * and restrained pale carapace/eye details. No filters, gradients or idle motion.
 * The optional classes affect only the one-shot board pounce; the list icon and
 * resting marker use the exact same static artwork as before.
 */
export const MagicSpider = memo(function MagicSpider({ pounceActive = false }: { pounceActive?: boolean }) {
  return (
    <g
      aria-hidden="true"
      pointerEvents="none"
      className={pounceActive ? 'magic-spider-pounce' : undefined}
    >
      {pounceActive ? (
        <>
          <g className="magic-spider-pounce-legs magic-spider-pounce-legs-upper">
            <LegSet />
          </g>
          <g className="magic-spider-pounce-legs magic-spider-pounce-legs-lower">
            <LegSet mirrorY />
          </g>
        </>
      ) : (
        <>
          <LegSet />
          <LegSet mirrorY />
        </>
      )}

      {/* The larger oval abdomen sits behind the smaller, tapered head. */}
      <ellipse cx="64" cy="50" rx="17.6" ry="13.4" fill="#d1d9d9" />
      <ellipse cx="64" cy="50" rx="15.5" ry="11.8" fill="#283239" />
      <path d="M51 45 C57 38 69 37 77 43 C69 41 60 44 55 49 Z"
        fill="#758187" opacity="0.68" />
      <ellipse cx="57" cy="44.5" rx="4.4" ry="2.2"
        transform="rotate(-22 57 44.5)" fill="#a1adb0" opacity="0.32" />
      <path d="M54 56 Q64 62 74 55" fill="none"
        stroke="#151e23" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <path d="M63 61 Q64 63 65 61" fill="none"
        stroke="#879499" strokeWidth="1" strokeLinecap="round" opacity="0.8" />

      {/* Narrow waist and smaller cephalothorax; the pale rim stays subtle. */}
      <path d="M47 44 Q50 45 52 48 L52 52 Q50 55 47 56 L45 52 L45 48 Z"
        fill="#d1d9d9" />
      <path d="M46.5 45.5 Q49 46 50.5 48.5 L50.5 51.5 Q49 54 46.5 54.5 L46 51.5 L46 48.5 Z"
        fill="#202a30" />
      <ellipse cx="39.5" cy="50" rx="10.2" ry="9.3" fill="#d1d9d9" />
      <path d="M33 43.5 Q38 40 44.5 42.6 L48.5 47 Q50 50 48 53.5 Q45.5 59 39 59.2 Q32.5 58 30.5 52.5 Q30 47.5 33 43.5 Z"
        fill="#354149" stroke="#202a30" strokeWidth="0.9" />
      <path d="M34.5 45 Q39 42.3 44 44" fill="none"
        stroke="#8d9a9e" strokeWidth="1.35" strokeLinecap="round" opacity="0.76" />
      <path d="M36 50 Q41 51 46 49" fill="none"
        stroke="#1b242a" strokeWidth="1.1" strokeLinecap="round" opacity="0.72" />

      {/* Small pale eye glints and paired palps at the forward edge. */}
      <circle cx="31.8" cy="47.4" r="1.55" fill="#d6dedd" stroke="#1b242a" strokeWidth="0.75" />
      <circle cx="31.8" cy="52.6" r="1.55" fill="#d6dedd" stroke="#1b242a" strokeWidth="0.75" />
      <circle cx="32" cy="47.5" r="0.58" fill="#f1f3ed" />
      <circle cx="32" cy="52.5" r="0.58" fill="#f1f3ed" />
      <path d="M31 48.4 Q27.5 46.6 26.8 44.8 M31 51.6 Q27.5 53.4 26.8 55.2"
        fill="none" stroke="#d1d9d9" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M31 48.4 Q27.5 46.6 26.8 44.8 M31 51.6 Q27.5 53.4 26.8 55.2"
        fill="none" stroke="#29343b" strokeWidth="1.55" strokeLinecap="round" />
    </g>
  );
});

/** One-cell, pointer-transparent board marker; the same artwork as the list icon. */
export const MagicSpiderMarker = memo(function MagicSpiderMarker({ pounceActive = false }: { pounceActive?: boolean }) {
  const [row, column] = MAGIC_SPIDER_TEMP_CELL;
  return (
    <svg
      x={column}
      y={row}
      width="1"
      height="1"
      viewBox="0 0 100 100"
      overflow="visible"
      pointerEvents="none"
      aria-hidden="true"
      data-spider-pounce={pounceActive ? 'active' : undefined}
    >
      <MagicSpider pounceActive={pounceActive} />
    </svg>
  );
});
