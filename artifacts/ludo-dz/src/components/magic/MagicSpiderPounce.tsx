export const MAGIC_SPIDER_POUNCE_MS = 1800;

/**
 * Temporary visual-only articulated Spider attack animation (1.8s).
 *
 * Mounted only during a confirmed, eligible arrival onto the Spider cell; a
 * Teleport exit mounts it only after the pawn's existing arrival animation ends.
 * Only GPU-composited `transform` and `opacity` properties are animated — zero
 * per-frame React re-renders, zero filters, zero gradients, zero raster assets.
 *
 * Layering:
 *   - `MagicSpiderPounceActor` renders BELOW pawns (supporting legs, abdomen,
 *     head/eyes, rear front-arm segments, and mouth).
 *   - `MagicSpiderPounceFront` renders INSIDE the target pawn's outer SVG group
 *     (foreground front-leg forearms/claws that physically wrap over the pawn,
 *     the bite jaws, the impact accent, and the 6 pawn-coloured break shards).
 *
 * The resting `MagicSpider` artwork and setup-list icon are untouched.
 * The final pawn fade-back (93%–99%) is temporary until the real eat rule is
 * implemented in a future stage.
 */
export const MAGIC_SPIDER_POUNCE_CSS = `
/* ── Visibility handoffs ── */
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

/* ── Articulated body parts (under-pawn actor) ── */
.ms-body-root {
  transform-box: view-box;
  transform-origin: 250px 250px;
  animation: ms-body-root ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
.ms-rear-legs {
  transform-box: view-box;
  transform-origin: 256px 250px;
  animation: ms-rear-legs ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
.ms-abdomen {
  transform-box: view-box;
  transform-origin: 250px 250px;
  animation: ms-abdomen ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
.ms-head {
  transform-box: view-box;
  transform-origin: 248px 250px;
  animation: ms-head ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
.ms-arm-upper,
.ms-arm-lower {
  transform-box: view-box;
  will-change: transform;
}
.ms-arm-upper {
  transform-origin: 237px 244px;
  animation: ms-arm-upper ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
}
.ms-arm-lower {
  transform-origin: 237px 256px;
  animation: ms-arm-lower ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
}
.ms-forearm-upper {
  transform-box: view-box;
  transform-origin: 237px 244px;
  animation: ms-arm-upper ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
.ms-forearm-lower {
  transform-box: view-box;
  transform-origin: 237px 256px;
  animation: ms-arm-lower ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}

/* ── Target pawn reaction (captured, held, pulled down, broken, restored) ── */
.magic-spider-prey {
  transform-box: view-box;
  transform-origin: 0 0;
  animation: magic-spider-prey ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform, opacity;
}

/* ── Eaten-pawn position handoff (OUTER x/y group only) ──────────────────────
   The eating rule commits the pawn's logical state to its OWN yard (relPos -1)
   in the very tick the move lands — before any animation runs — so nothing can
   restore it onto the Spider cell. This keyframe exists purely so the VISUAL
   agrees with that truth at the right moment: it pins the pawn's outer group
   on the Spider cell through the whole grab and bite (framer-motion has long
   since settled on the yard underneath, which is what makes the release a
   no-op), then hands it to --spider-hold-to-* at 91% — the one window where
   the pawn body (69.5%–94%) and the foreground arms/shards (88%+) are both
   invisible — so the 94%–99% fade-back restores the pawn in its yard instead
   of on the cell. Only this pawn's outer group ever moves: the Spider, its
   actor, the jaws and the shards stay on the cell, and nothing here changes
   any keyframe of the accepted attack itself. */
.magic-spider-arrival-hold {
  /* Hold the logically-eaten pawn at its final exit during the existing gate
     arrival animation; no Spider attack begins until that animation ends. */
  transform: translate(var(--spider-hold-from-x), var(--spider-hold-from-y)) !important;
  will-change: transform;
}
.magic-spider-hold {
  animation: magic-spider-hold ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform;
}
@keyframes magic-spider-hold {
  0%, 91% {
    transform: translate(var(--spider-hold-from-x), var(--spider-hold-from-y));
  }
  91.01%, 100% {
    transform: translate(var(--spider-hold-to-x), var(--spider-hold-to-y));
  }
}

/* ── Bite jaws, mouth, impact & break shards (over-pawn layer) ── */
.ms-jaw-upper,
.ms-jaw-lower {
  transform-box: view-box;
  transform-origin: 236px 250px;
  will-change: transform, opacity;
}
.ms-jaw-upper { animation: ms-jaw-upper ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.ms-jaw-lower { animation: ms-jaw-lower ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }

.ms-impact {
  transform-box: view-box;
  transform-origin: 222px 250px;
  animation: ms-impact ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: transform, opacity;
}

.ms-shard {
  transform-box: view-box;
  transform-origin: 250px 250px;
  will-change: transform, opacity;
}
.ms-shard-1 { animation: ms-shard-1 ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.ms-shard-2 { animation: ms-shard-2 ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.ms-shard-3 { animation: ms-shard-3 ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.ms-shard-4 { animation: ms-shard-4 ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.ms-shard-5 { animation: ms-shard-5 ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }
.ms-shard-6 { animation: ms-shard-6 ${MAGIC_SPIDER_POUNCE_MS}ms linear both; }

/* ── Keyframes ── */
@keyframes magic-spider-action-handoff {
  0% { opacity: 0; }
  3%, 92% { opacity: 1; }
  97%, 100% { opacity: 0; }
}
@keyframes magic-spider-resting-handoff {
  0% { opacity: 1; }
  3%, 92% { opacity: 0; }
  97%, 100% { opacity: 1; }
}
@keyframes magic-spider-front-handoff {
  /* Foreground arms appear during the grab (36%), stay wrapped through pull & bite,
     then tuck back cleanly during recovery (86%). */
  0%, 30% { opacity: 0; }
  34%, 82% { opacity: 1; }
  88%, 100% { opacity: 0; }
}

/* Whole actor translation:
   0–14%:   awareness crouch back
   14–28%:  rearing up on rear legs
   28–36%:  fast decisive pounce forward toward pawn
   36–54%:  hold captured pawn, slight weight rock
   54–68%:  pull pawn down toward body center
   68–82%:  bite snap & brief recoil
   82–100%: follow-through & settle back to resting cell */
@keyframes ms-body-root {
  0% {
    transform: translate(0px, 0px) scale(1);
    animation-timing-function: cubic-bezier(0.35, 0, 0.25, 1);
  }
  10% {
    transform: translate(42px, 2px) scale(1.06, 0.94);
    animation-timing-function: cubic-bezier(0.25, 0.8, 0.3, 1);
  }
  20% {
    transform: translate(48px, -6px) scale(1.10, 1.06);
    animation-timing-function: cubic-bezier(0.2, 0.85, 0.3, 1);
  }
  28% {
    transform: translate(52px, -10px) scale(1.12, 1.08);
    animation-timing-function: cubic-bezier(0.08, 0.9, 0.14, 1);
  }
  35% {
    transform: translate(28px, -4px) scale(1.18, 0.98);
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  42% {
    transform: translate(32px, -2px) scale(1.14, 1.04);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  50% {
    transform: translate(30px, -2px) scale(1.14, 1.02);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  60% {
    transform: translate(22px, 0px) scale(1.12, 0.98);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  66% {
    transform: translate(26px, 2px) scale(1.14, 0.92);
    animation-timing-function: cubic-bezier(0.06, 0.92, 0.15, 1);
  }
  70% {
    transform: translate(16px, 0px) scale(1.20, 0.90);
    animation-timing-function: cubic-bezier(0.25, 0.85, 0.35, 1);
  }
  76% {
    transform: translate(22px, -2px) scale(1.04, 1.04);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  84% {
    transform: translate(8px, 1px) scale(1.02, 0.98);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  94%, 100% {
    transform: translate(0px, 0px) scale(1);
  }
}

/* Supporting rear & middle legs brace firmly on the ground */
@keyframes ms-rear-legs {
  0%, 6% { transform: scale(1, 1); }
  14% { transform: scale(1.08, 1.06); }
  26% { transform: scale(1.12, 1.14); }
  35% { transform: scale(0.96, 1.06); }
  52% { transform: scale(1.08, 1.10); }
  66% { transform: scale(1.04, 1.02); }
  72% { transform: scale(1.10, 0.96); }
  88%, 100% { transform: scale(1, 1); }
}

/* Abdomen anchors low when rearing so the Spider clearly stands on its rear legs */
@keyframes ms-abdomen {
  0%, 6% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
  14% { transform: translate(4px, 3px) rotate(6deg) scale(1.04, 0.96); }
  24% { transform: translate(8px, 10px) rotate(14deg) scale(1.08, 0.94); }
  35% { transform: translate(-2px, 4px) rotate(-6deg) scale(1.14, 0.90); }
  46% { transform: translate(5px, 8px) rotate(10deg) scale(1.06, 0.96); }
  60% { transform: translate(3px, 4px) rotate(6deg) scale(1.04, 0.98); }
  70% { transform: translate(1px, 0px) rotate(-8deg) scale(1.16, 0.88); }
  78% { transform: translate(3px, 2px) rotate(4deg) scale(0.98, 1.04); }
  90%, 100% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
}

/* Head lifts clearly up in Scene 2, lunges in Scene 3, bites in Scene 6 */
@keyframes ms-head {
  0%, 6% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
  14% { transform: translate(-3px, -5px) rotate(-8deg) scale(1.06); }
  26% { transform: translate(-5px, -13px) rotate(-14deg) scale(1.12); }
  35% { transform: translate(-10px, -4px) rotate(4deg) scale(1.10); }
  46% { transform: translate(-6px, -6px) rotate(-6deg) scale(1.08); }
  60% { transform: translate(-2px, -2px) rotate(-2deg) scale(1.06); }
  66% { transform: translate(5px, 0px) rotate(-10deg) scale(1.10); }
  70% { transform: translate(-10px, 1px) rotate(6deg) scale(1.18); }
  78% { transform: translate(-2px, 0px) rotate(-2deg) scale(1.02); }
  92%, 100% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
}

/* Two FRONT LEGS:
   Scene 1: tense
   Scene 2: rise and spread WIDE open like arms
   Scene 3: surge straight forward
   Scene 4: SNAP shut around the pawn from opposite sides and hold
   Scene 5: stay tightly wrapped while pulling pawn down
   Scene 6: tighten on the bite, then release after pawn breaks
   Scene 7: return seamlessly to resting leg angle */
@keyframes ms-arm-upper {
  0%, 6% { transform: rotate(0deg) scale(1); }
  14% { transform: rotate(18deg) scale(1.06); }
  26% { transform: rotate(42deg) scale(1.16); }
  33% { transform: rotate(34deg) scale(1.20); }
  37% { transform: rotate(-16deg) scale(1.16); }
  45% { transform: rotate(-20deg) scale(1.14); }
  53% { transform: rotate(-16deg) scale(1.14); }
  63% { transform: rotate(-22deg) scale(1.10); }
  70% { transform: rotate(-26deg) scale(1.08); }
  78% { transform: rotate(10deg) scale(1.04); }
  92%, 100% { transform: rotate(0deg) scale(1); }
}
@keyframes ms-arm-lower {
  0%, 6% { transform: rotate(0deg) scale(1); }
  14% { transform: rotate(-18deg) scale(1.06); }
  26% { transform: rotate(-42deg) scale(1.16); }
  33% { transform: rotate(-34deg) scale(1.20); }
  37% { transform: rotate(16deg) scale(1.16); }
  45% { transform: rotate(20deg) scale(1.14); }
  53% { transform: rotate(16deg) scale(1.14); }
  63% { transform: rotate(22deg) scale(1.10); }
  70% { transform: rotate(26deg) scale(1.08); }
  78% { transform: rotate(-10deg) scale(1.04); }
  92%, 100% { transform: rotate(0deg) scale(1); }
}

/* Captured pawn choreography (in cell units, 1 cell = 1.0 SVG unit):
   0–34%:   settles as Spider pounces
   35–54%:  physically trapped & held, small controlled struggle wiggle
   54–68%:  pulled smoothly toward Spider's mouth
   69%:     bite impact! whole pawn disappears immediately as shards burst out
   70–93%:  hidden
   94–99%:  temporary fade-back restoration (animation-only stage) */
@keyframes magic-spider-prey {
  0%, 30% {
    transform: translate(0px, 0px) rotate(0deg) scale(1);
    opacity: 1;
  }
  36% {
    transform: translate(-0.08px, -0.05px) rotate(-6deg) scale(0.92, 0.96);
    opacity: 1;
  }
  42% {
    transform: translate(-0.06px, -0.03px) rotate(7deg) scale(0.90, 0.94);
    opacity: 1;
  }
  48% {
    transform: translate(-0.07px, -0.05px) rotate(-6deg) scale(0.90, 0.94);
    opacity: 1;
  }
  54% {
    transform: translate(-0.05px, -0.04px) rotate(4deg) scale(0.92, 0.92);
    opacity: 1;
  }
  64% {
    transform: translate(-0.01px, 0.01px) rotate(-4deg) scale(0.84);
    opacity: 1;
  }
  68% {
    transform: translate(0.01px, 0.02px) rotate(0deg) scale(0.76);
    opacity: 1;
  }
  69.5%, 92% {
    transform: translate(0.01px, 0.02px) rotate(0deg) scale(0.65);
    opacity: 0;
  }
  94% {
    transform: translate(0px, 0px) rotate(0deg) scale(0.88);
    opacity: 0;
  }
  99%, 100% {
    transform: translate(0px, 0px) rotate(0deg) scale(1);
    opacity: 1;
  }
}

/* Cartoon jaws flash open right before 70% and snap shut at 70% */
@keyframes ms-jaw-upper {
  0%, 60% { transform: rotate(0deg); opacity: 0; }
  65% { transform: rotate(-28deg); opacity: 1; }
  70% { transform: rotate(10deg); opacity: 1; }
  75% { transform: rotate(-8deg); opacity: 0.85; }
  81%, 100% { transform: rotate(0deg); opacity: 0; }
}
@keyframes ms-jaw-lower {
  0%, 60% { transform: rotate(0deg); opacity: 0; }
  65% { transform: rotate(28deg); opacity: 1; }
  70% { transform: rotate(-10deg); opacity: 1; }
  75% { transform: rotate(8deg); opacity: 0.85; }
  81%, 100% { transform: rotate(0deg); opacity: 0; }
}

/* Crisp impact star rays right at the bite frame (70%) */
@keyframes ms-impact {
  0%, 68.5% { transform: scale(0.3); opacity: 0; }
  70% { transform: scale(1.15); opacity: 1; }
  74% { transform: scale(1.42); opacity: 0.85; }
  79%, 100% { transform: scale(1.6); opacity: 0; }
}

/* Six recognisable pawn-coloured break fragments exploding precisely at 70% */
@keyframes ms-shard-1 {
  0%, 69% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  70% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  82% { transform: translate(-52px, -54px) rotate(-65deg) scale(0.85); opacity: 0.9; }
  89%, 100% { transform: translate(-66px, -68px) rotate(-95deg) scale(0.5); opacity: 0; }
}
@keyframes ms-shard-2 {
  0%, 69% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  70% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  82% { transform: translate(48px, -46px) rotate(72deg) scale(0.85); opacity: 0.9; }
  89%, 100% { transform: translate(62px, -58px) rotate(105deg) scale(0.5); opacity: 0; }
}
@keyframes ms-shard-3 {
  0%, 69% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  70% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  82% { transform: translate(-60px, 6px) rotate(-110deg) scale(0.82); opacity: 0.85; }
  89%, 100% { transform: translate(-74px, 14px) rotate(-145deg) scale(0.45); opacity: 0; }
}
@keyframes ms-shard-4 {
  0%, 69% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  70% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  82% { transform: translate(56px, 12px) rotate(95deg) scale(0.82); opacity: 0.85; }
  89%, 100% { transform: translate(70px, 24px) rotate(130deg) scale(0.45); opacity: 0; }
}
@keyframes ms-shard-5 {
  0%, 69% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  70% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  82% { transform: translate(-34px, 50px) rotate(-80deg) scale(0.85); opacity: 0.85; }
  89%, 100% { transform: translate(-44px, 66px) rotate(-120deg) scale(0.5); opacity: 0; }
}
@keyframes ms-shard-6 {
  0%, 69% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  70% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  82% { transform: translate(36px, 48px) rotate(88deg) scale(0.85); opacity: 0.85; }
  89%, 100% { transform: translate(48px, 62px) rotate(125deg) scale(0.5); opacity: 0; }
}
`;

// Four supporting legs (middle + rear pairs) anchored to the body center.
const REAR_SUPPORT_LEGS = [
  'M241 243 L234 230 L228 215 L238 204',
  'M244 244 L250 231 L266 224 L295 214',
  'M241 257 L234 270 L228 285 L238 296',
  'M244 256 L250 269 L266 276 L295 286',
] as const;

export function MagicSpiderPounceActor({
  x,
  y,
  angleDeg = 0,
}: {
  x: number;
  y: number;
  /** Direction the Spider faces toward the approaching pawn (0 = facing left). */
  angleDeg?: number;
}) {
  const dirTransform = angleDeg !== 0
    ? `translate(250 250) rotate(${angleDeg}) translate(-250 -250)`
    : undefined;

  return (
    <svg x={x - 2.5} y={y - 2.5} width="5" height="5" viewBox="0 0 500 500"
      overflow="visible" pointerEvents="none" aria-hidden="true" data-spider-pounce="active">
      <g className="magic-spider-action-handoff" transform={dirTransform}>
        <g className="ms-body-root">
          {/* 4 supporting rear & middle legs */}
          <g className="ms-rear-legs" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {REAR_SUPPORT_LEGS.map(d => (
              <g key={d}>
                <path d={d} stroke="#d1d9d9" strokeWidth="9.5" />
                <path d={d} stroke="#29343b" strokeWidth="6.2" />
              </g>
            ))}
          </g>

          {/* Two front legs (under-pawn base segments — matched by foreground arms in Front layer) */}
          <g className="ms-arm-upper" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M237 244 L218 228 L198 228 L184 238" stroke="#d1d9d9" strokeWidth="10.5" />
            <path d="M237 244 L218 228 L198 228 L184 238" stroke="#29343b" strokeWidth="6.8" />
          </g>
          <g className="ms-arm-lower" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M237 256 L218 272 L198 272 L184 262" stroke="#d1d9d9" strokeWidth="10.5" />
            <path d="M237 256 L218 272 L198 272 L184 262" stroke="#29343b" strokeWidth="6.8" />
          </g>

          {/* Abdomen */}
          <g className="ms-abdomen">
            <ellipse cx="264" cy="250" rx="22" ry="17" fill="#d1d9d9" />
            <ellipse cx="264" cy="250" rx="19" ry="14.5" fill="#283239" />
            <path d="M251 245 Q264 234 281 243 Q266 241 256 250 Z" fill="#758187" opacity="0.72" />
            <path d="M254 256 Q264 262 274 255" fill="none" stroke="#151e23" strokeWidth="2.2" strokeLinecap="round" />
          </g>

          {/* Narrow waist */}
          <path d="M247 244 Q250 245 252 248 L252 252 Q250 255 247 256 L245 252 L245 248 Z" fill="#d1d9d9" />
          <path d="M247.5 245.5 Q249.5 246.5 250.5 248.5 L250.5 251.5 Q249.5 253.5 247.5 254.5 L246.5 251.5 L246.5 248.5 Z" fill="#202a30" />

          {/* Head & bright expressive eyes */}
          <g className="ms-head">
            <ellipse cx="239.5" cy="250" rx="14.5" ry="12.5" fill="#d1d9d9" />
            <ellipse cx="239.5" cy="250" rx="12.5" ry="10.5" fill="#354149" stroke="#202a30" strokeWidth="1.4" />
            <path d="M234.5 245 Q239 242.3 244 244" fill="none" stroke="#8d9a9e" strokeWidth="2" strokeLinecap="round" opacity="0.76" />
            <circle cx="231.8" cy="247.2" r="2.7" fill="#d6dedd" stroke="#1b242a" strokeWidth="1" />
            <circle cx="231.8" cy="252.8" r="2.7" fill="#d6dedd" stroke="#1b242a" strokeWidth="1" />
            <circle cx="231.5" cy="247.2" r="1.1" fill="#ffffff" />
            <circle cx="231.5" cy="252.8" r="1.1" fill="#ffffff" />
            <path d="M231 248.4 Q227.2 246.4 226.4 244.4 M231 251.6 Q227.2 253.6 226.4 255.6"
              fill="none" stroke="#d1d9d9" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M231 248.4 Q227.2 246.4 226.4 244.4 M231 251.6 Q227.2 253.6 226.4 255.6"
              fill="none" stroke="#29343b" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </svg>
  );
}

/**
 * Foreground layer rendered inside the captured pawn's outer group so the
 * Spider's front legs physically wrap AROUND the pawn, followed by the crisp
 * bite jaws, impact flash, and 6 pawn-coloured break fragments.
 */
export function MagicSpiderPounceFront({
  x = 0,
  y = 0,
  color,
  angleDeg = 0,
}: {
  x?: number;
  y?: number;
  color: string;
  angleDeg?: number;
}) {
  const dirTransform = angleDeg !== 0
    ? `translate(250 250) rotate(${angleDeg}) translate(-250 -250)`
    : undefined;

  return (
    <svg x={x - 2.5} y={y - 2.5} width="5" height="5" viewBox="0 0 500 500"
      overflow="visible" pointerEvents="none" aria-hidden="true" data-spider-pounce-front="active">
      <g transform={dirTransform}>
        <g className="ms-body-root">
          {/* Foreground front-leg forearms wrapping visually over the pawn */}
          <g className="magic-spider-front-handoff">
            <g className="ms-forearm-upper" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M214 228 L192 232 L180 246" stroke="#d1d9d9" strokeWidth="11.5" />
              <path d="M214 228 L192 232 L180 246" stroke="#29343b" strokeWidth="7.4" />
              <circle cx="180" cy="246" r="4.2" fill="#d1d9d9" />
              <circle cx="180" cy="246" r="2.4" fill="#29343b" />
            </g>
            <g className="ms-forearm-lower" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M214 272 L192 268 L180 254" stroke="#d1d9d9" strokeWidth="11.5" />
              <path d="M214 272 L192 268 L180 254" stroke="#29343b" strokeWidth="7.4" />
              <circle cx="180" cy="254" r="4.2" fill="#d1d9d9" />
              <circle cx="180" cy="254" r="2.4" fill="#29343b" />
            </g>
          </g>

          {/* Bite jaws / chelicerae */}
          <g className="ms-jaw-upper" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M236 244 L216 238 L208 249" stroke="#d1d9d9" strokeWidth="10" />
            <path d="M236 244 L216 238 L208 249" stroke="#29343b" strokeWidth="6" />
          </g>
          <g className="ms-jaw-lower" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M236 256 L216 262 L208 251" stroke="#d1d9d9" strokeWidth="10" />
            <path d="M236 256 L216 262 L208 251" stroke="#29343b" strokeWidth="6" />
          </g>

          {/* Brief cartoon bite impact accent */}
          <g className="ms-impact" fill="#fff3c4" stroke="#29343b" strokeWidth="2.2"
            strokeLinejoin="round" data-pawn-color={color}>
            <path d="M212 238 L194 226 L204 244 Z" />
            <path d="M224 224 L222 204 L232 222 Z" />
            <path d="M212 262 L194 274 L204 256 Z" />
            <path d="M224 276 L222 296 L232 278 Z" />
          </g>
        </g>

        {/* Six recognisable pawn-coloured break fragments (exact bite sync at 70%) */}
        <g data-spider-shards={color} stroke="#ffffff" strokeWidth="2.4" strokeLinejoin="round">
          {/* Upper dome cap left & right */}
          <path className="ms-shard ms-shard-1" d="M234 246 Q234 226 250 226 L250 246 Z" fill={color} />
          <path className="ms-shard ms-shard-2" d="M250 226 Q266 226 266 246 L250 246 Z" fill={color} />
          {/* Middle collar / torso pieces */}
          <path className="ms-shard ms-shard-3" d="M230 248 L248 248 L242 264 L228 260 Z" fill={color} />
          <path className="ms-shard ms-shard-4" d="M252 248 L270 248 L272 260 L258 264 Z" fill={color} />
          {/* Base rim pieces */}
          <path className="ms-shard ms-shard-5" d="M232 264 L250 264 L246 278 Q232 276 228 270 Z" fill={color} />
          <path className="ms-shard ms-shard-6" d="M250 264 L268 264 L272 270 Q268 276 254 278 Z" fill={color} />
        </g>
      </g>
    </svg>
  );
}
