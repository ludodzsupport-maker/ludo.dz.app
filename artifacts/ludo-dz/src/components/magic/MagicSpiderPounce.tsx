export const MAGIC_SPIDER_POUNCE_MS = 1800;

/**
 * Temporary visual-only articulated Spider attack animation (1.8s total).
 *
 * Mounted during a confirmed ordinary-dice arrival onto the Spider cell. The
 * run is split at the GRIP moment into two CSS phases whose durations are set
 * inline by the caller (see GameBoardScreen's Spider timing):
 *   - Phase 1 (anticipation, `preGrabMs`): awareness crouch, rear-up, front
 *     legs spread wide, lunge — ending in the snap-shut contact pose. Its
 *     duration is derived from the pawn's real hop cadence so the grip lands
 *     during the pawn's final approach hop, before the pawn settles.
 *   - Phase 2 (capture, the remainder of the 1.8s): legs close firmly and
 *     hold the squeezed pawn in a readable grip, pull it toward the mouth,
 *     then the bite and the pawn-coloured break (unchanged artwork/effect),
 *     then recovery and the temporary pawn restoration.
 * Phase 2 starts exactly where phase 1 ends (same pose values), plays with
 * `forwards` fill only, and is listed second so it takes over seamlessly.
 *
 * Only composited `transform` and `opacity` are animated — zero per-frame
 * React re-renders, zero filters, zero gradients, zero raster assets.
 *
 * Layering:
 *   - `MagicSpiderPounceActor` renders BELOW pawns at the Spider cell
 *     (supporting legs, abdomen, head/eyes, rear front-arm segments, mouth).
 *   - `MagicSpiderPounceFront` renders at board level OVER the pawns, fixed
 *     to the Spider cell (foreground front-leg forearms that wrap over the
 *     pawn as it hops in, the bite jaws, the impact accent, and the 6
 *     pawn-coloured break shards at the cell the pawn is caught in).
 *
 * The resting `MagicSpider` artwork and setup-list icon are untouched.
 * The final pawn fade-back is temporary until the real eat rule is
 * implemented in a future stage.
 */
export const MAGIC_SPIDER_POUNCE_CSS = `
/* ── Visibility handoffs (single 1.8s timeline, unchanged) ── */
.magic-spider-action-handoff {
  animation: magic-spider-action-handoff ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: opacity;
}
.magic-spider-resting-handoff {
  animation: magic-spider-resting-handoff ${MAGIC_SPIDER_POUNCE_MS}ms linear both;
  will-change: opacity;
}

/* ── Articulated body parts: geometry only — the two-phase animation
      shorthand (phase 1 + delayed phase 2) is set inline by the actor/front
      components from the move's real hop cadence. ── */
.ms-body-root {
  transform-box: view-box;
  transform-origin: 250px 250px;
  will-change: transform;
}
.ms-rear-legs {
  transform-box: view-box;
  transform-origin: 256px 250px;
  will-change: transform;
}
.ms-abdomen {
  transform-box: view-box;
  transform-origin: 250px 250px;
  will-change: transform;
}
.ms-head {
  transform-box: view-box;
  transform-origin: 248px 250px;
  will-change: transform;
}
.ms-arm-upper,
.ms-arm-lower {
  transform-box: view-box;
  will-change: transform;
}
.ms-arm-upper {
  transform-origin: 237px 244px;
}
.ms-arm-lower {
  transform-origin: 237px 256px;
}
.ms-forearm-upper {
  transform-box: view-box;
  transform-origin: 237px 244px;
  will-change: transform;
}
.ms-forearm-lower {
  transform-box: view-box;
  transform-origin: 237px 256px;
  will-change: transform;
}

/* ── Target pawn reaction: phase 2 only (grip squeeze → hold → pull → bite →
      hidden → temporary fade-back). Duration/delay arrive as custom
      properties from the pawn node (its framer-owned inline style would strip
      a direct 'animation' shorthand); forwards-only fill keeps it fully
      absent while the pawn is still hopping in, so hop transforms composed
      by ancestors are never fought before the grip. ── */
.magic-spider-prey {
  transform-box: view-box;
  transform-origin: 0 0;
  animation: magic-spider-prey var(--ms-prey-ms, 1500ms) linear var(--ms-prey-delay, 0ms) forwards;
  will-change: transform, opacity;
}

/* ── Bite jaws, impact & break shards: phase 2 only, delayed inline to the
      grip moment. Base opacity 0 (set as an attribute) keeps them invisible
      during phase 1 while the delayed animation is not yet applying. ── */
.ms-jaw-upper,
.ms-jaw-lower {
  transform-box: view-box;
  transform-origin: 236px 250px;
  will-change: transform, opacity;
}

.ms-impact {
  transform-box: view-box;
  transform-origin: 222px 250px;
  will-change: transform, opacity;
}

.ms-shard {
  transform-box: view-box;
  transform-origin: 250px 250px;
  will-change: transform, opacity;
}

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
/* Foreground forearms fade in while the legs spread wide (phase 1), stay
   wrapped through grip, hold, pull and bite (phase 2), then tuck back during
   recovery. */
@keyframes magic-spider-front-handoff-p1 {
  0%, 52% { opacity: 0; }
  74%, 100% { opacity: 1; }
}
@keyframes magic-spider-front-handoff-p2 {
  0%, 68% { opacity: 1; }
  78%, 100% { opacity: 0; }
}

/* ── Phase 1 keyframes: the accepted anticipation poses, compressed into the
      anticipation window the caller measured from the pawn's hop cadence.
      Every phase-1 timeline ends exactly on the pose its phase-2 timeline
      starts from, so the handoff is seamless at any phase-1 duration.
      0–28%: awareness crouch back · 28–58%: rearing up · 58–80%: full rear-up
      with legs spread wide · 80–100%: decisive lunge into the grip pose. */
@keyframes ms-body-root-p1 {
  0% {
    transform: translate(0px, 0px) scale(1);
    animation-timing-function: cubic-bezier(0.35, 0, 0.25, 1);
  }
  28% {
    transform: translate(42px, 2px) scale(1.06, 0.94);
    animation-timing-function: cubic-bezier(0.25, 0.8, 0.3, 1);
  }
  58% {
    transform: translate(48px, -6px) scale(1.10, 1.06);
    animation-timing-function: cubic-bezier(0.2, 0.85, 0.3, 1);
  }
  80% {
    transform: translate(52px, -10px) scale(1.12, 1.08);
    animation-timing-function: cubic-bezier(0.08, 0.9, 0.14, 1);
  }
  100% {
    transform: translate(28px, -4px) scale(1.18, 0.98);
  }
}
@keyframes ms-rear-legs-p1 {
  0%, 15% { transform: scale(1, 1); }
  40% { transform: scale(1.08, 1.06); }
  74% { transform: scale(1.12, 1.14); }
  100% { transform: scale(0.96, 1.06); }
}
@keyframes ms-abdomen-p1 {
  0%, 15% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
  40% { transform: translate(4px, 3px) rotate(6deg) scale(1.04, 0.96); }
  68% { transform: translate(8px, 10px) rotate(14deg) scale(1.08, 0.94); }
  100% { transform: translate(-2px, 4px) rotate(-6deg) scale(1.14, 0.90); }
}
@keyframes ms-head-p1 {
  0%, 15% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
  40% { transform: translate(-3px, -5px) rotate(-8deg) scale(1.06); }
  72% { transform: translate(-5px, -13px) rotate(-14deg) scale(1.12); }
  100% { transform: translate(-10px, -4px) rotate(4deg) scale(1.10); }
}
/* Front legs phase 1: spread WIDE open like arms, surge forward, snap shut
   onto the approaching pawn in the final 14% — the grip pose phase 2 firms up. */
@keyframes ms-arm-upper-p1 {
  0%, 12% { transform: rotate(0deg) scale(1); }
  38% { transform: rotate(18deg) scale(1.06); }
  70% { transform: rotate(42deg) scale(1.16); }
  86% { transform: rotate(34deg) scale(1.20); }
  100% { transform: rotate(-16deg) scale(1.16); }
}
@keyframes ms-arm-lower-p1 {
  0%, 12% { transform: rotate(0deg) scale(1); }
  38% { transform: rotate(-18deg) scale(1.06); }
  70% { transform: rotate(-42deg) scale(1.16); }
  86% { transform: rotate(-34deg) scale(1.20); }
  100% { transform: rotate(16deg) scale(1.16); }
}

/* ── Phase 2 keyframes: grip → squeeze → clearly readable HOLD → pull →
      bite at 54% → break (unchanged effect) → recovery.
      0–7%: legs snap firmly shut · 7–30%: holding pose (pawn squeezed,
      recognisable, original colour) · 30–48%: pull toward the mouth ·
      48–54%: bite windup · 54%: bite & break · 54–78%: shards & release ·
      78–100%: settle back to the resting cell. */
@keyframes ms-body-root-p2 {
  0% {
    transform: translate(28px, -4px) scale(1.18, 0.98);
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  10% {
    transform: translate(32px, -2px) scale(1.14, 1.04);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  22% {
    transform: translate(30px, -2px) scale(1.14, 1.02);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  34% {
    transform: translate(24px, 0px) scale(1.12, 0.98);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  44% {
    transform: translate(26px, 2px) scale(1.14, 0.92);
    animation-timing-function: cubic-bezier(0.06, 0.92, 0.15, 1);
  }
  54% {
    transform: translate(16px, 0px) scale(1.20, 0.90);
    animation-timing-function: cubic-bezier(0.25, 0.85, 0.35, 1);
  }
  64% {
    transform: translate(22px, -2px) scale(1.04, 1.04);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  78% {
    transform: translate(8px, 1px) scale(1.02, 0.98);
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
  92%, 100% {
    transform: translate(0px, 0px) scale(1);
  }
}
@keyframes ms-rear-legs-p2 {
  0% { transform: scale(0.96, 1.06); }
  26% { transform: scale(1.08, 1.10); }
  48% { transform: scale(1.04, 1.02); }
  56% { transform: scale(1.10, 0.96); }
  82%, 100% { transform: scale(1, 1); }
}
@keyframes ms-abdomen-p2 {
  0% { transform: translate(-2px, 4px) rotate(-6deg) scale(1.14, 0.90); }
  18% { transform: translate(5px, 8px) rotate(10deg) scale(1.06, 0.96); }
  38% { transform: translate(3px, 4px) rotate(6deg) scale(1.04, 0.98); }
  54% { transform: translate(1px, 0px) rotate(-8deg) scale(1.16, 0.88); }
  66% { transform: translate(3px, 2px) rotate(4deg) scale(0.98, 1.04); }
  85%, 100% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
}
@keyframes ms-head-p2 {
  0% { transform: translate(-10px, -4px) rotate(4deg) scale(1.10); }
  18% { transform: translate(-6px, -6px) rotate(-6deg) scale(1.08); }
  38% { transform: translate(-2px, -2px) rotate(-2deg) scale(1.06); }
  48% { transform: translate(5px, 0px) rotate(-10deg) scale(1.10); }
  54% { transform: translate(-10px, 1px) rotate(6deg) scale(1.18); }
  66% { transform: translate(-2px, 0px) rotate(-2deg) scale(1.02); }
  90%, 100% { transform: translate(0px, 0px) rotate(0deg) scale(1); }
}
/* Front legs phase 2: firm shut, steady hold with one tightening counter to a
   small struggle, wrapped through the pull, tightest on the bite, then release. */
@keyframes ms-arm-upper-p2 {
  0% { transform: rotate(-16deg) scale(1.16); }
  7% { transform: rotate(-24deg) scale(1.13); }
  16% { transform: rotate(-25deg) scale(1.13); }
  24% { transform: rotate(-23deg) scale(1.12); }
  32% { transform: rotate(-26deg) scale(1.11); }
  44% { transform: rotate(-24deg) scale(1.09); }
  54% { transform: rotate(-28deg) scale(1.07); }
  63% { transform: rotate(-12deg) scale(1.05); }
  78%, 100% { transform: rotate(0deg) scale(1); }
}
@keyframes ms-arm-lower-p2 {
  0% { transform: rotate(16deg) scale(1.16); }
  7% { transform: rotate(24deg) scale(1.13); }
  16% { transform: rotate(25deg) scale(1.13); }
  24% { transform: rotate(23deg) scale(1.12); }
  32% { transform: rotate(26deg) scale(1.11); }
  44% { transform: rotate(24deg) scale(1.09); }
  54% { transform: rotate(28deg) scale(1.07); }
  63% { transform: rotate(12deg) scale(1.05); }
  78%, 100% { transform: rotate(0deg) scale(1); }
}

/* Captured pawn choreography (phase 2; identity until the grip):
   0–7%:   squeezed by the closing legs (slight compression, weight dip)
   7–30%:  held — recognisable, original colour, two diminishing struggles
   30–48%: pulled toward the Spider's mouth, compressing a little more
   53.5%:  at the mouth as the jaws snap
   54.5%:  bite — whole pawn disappears as the shards burst out (unchanged)
   54.5–86%: hidden
   88–97%: temporary fade-back restoration (animation-only stage) */
@keyframes magic-spider-prey {
  0% {
    transform: translate(0px, 0px) rotate(0deg) scale(1);
    opacity: 1;
  }
  7% {
    transform: translate(-0.03px, -0.02px) rotate(-3deg) scale(0.90, 0.91);
    opacity: 1;
  }
  14% {
    transform: translate(-0.035px, -0.01px) rotate(2deg) scale(0.905, 0.915);
    opacity: 1;
  }
  21% {
    transform: translate(-0.03px, 0px) rotate(-1.5deg) scale(0.915, 0.92);
    opacity: 1;
  }
  30% {
    transform: translate(-0.02px, 0.01px) rotate(0deg) scale(0.92, 0.93);
    opacity: 1;
  }
  40% {
    transform: translate(-0.015px, 0.015px) rotate(-2deg) scale(0.86, 0.88);
    opacity: 1;
  }
  48% {
    transform: translate(-0.005px, 0.02px) rotate(0deg) scale(0.80, 0.83);
    opacity: 1;
  }
  53.5% {
    transform: translate(0px, 0.02px) rotate(0deg) scale(0.78, 0.80);
    opacity: 1;
  }
  54.5%, 86% {
    transform: translate(0px, 0.02px) rotate(0deg) scale(0.70, 0.73);
    opacity: 0;
  }
  88% {
    transform: translate(0px, 0px) rotate(0deg) scale(0.88, 0.90);
    opacity: 0;
  }
  97%, 100% {
    transform: translate(0px, 0px) rotate(0deg) scale(1);
    opacity: 1;
  }
}

/* Cartoon jaws flash open right before the 54% bite and snap shut on it */
@keyframes ms-jaw-upper {
  0%, 44% { transform: rotate(0deg); opacity: 0; }
  50% { transform: rotate(-28deg); opacity: 1; }
  54% { transform: rotate(10deg); opacity: 1; }
  60% { transform: rotate(-8deg); opacity: 0.85; }
  68%, 100% { transform: rotate(0deg); opacity: 0; }
}
@keyframes ms-jaw-lower {
  0%, 44% { transform: rotate(0deg); opacity: 0; }
  50% { transform: rotate(28deg); opacity: 1; }
  54% { transform: rotate(-10deg); opacity: 1; }
  60% { transform: rotate(8deg); opacity: 0.85; }
  68%, 100% { transform: rotate(0deg); opacity: 0; }
}

/* Crisp impact star rays right at the bite frame (54%) */
@keyframes ms-impact {
  0%, 53.4% { transform: scale(0.3); opacity: 0; }
  54% { transform: scale(1.15); opacity: 1; }
  58.5% { transform: scale(1.42); opacity: 0.85; }
  66%, 100% { transform: scale(1.6); opacity: 0; }
}

/* Six recognisable pawn-coloured break fragments exploding precisely at 54%
   (accepted effect: same shapes, colours, trajectories and fade as before). */
@keyframes ms-shard-1 {
  0%, 53.4% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  54% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  68% { transform: translate(-52px, -54px) rotate(-65deg) scale(0.85); opacity: 0.9; }
  78%, 100% { transform: translate(-66px, -68px) rotate(-95deg) scale(0.5); opacity: 0; }
}
@keyframes ms-shard-2 {
  0%, 53.4% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  54% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  68% { transform: translate(48px, -46px) rotate(72deg) scale(0.85); opacity: 0.9; }
  78%, 100% { transform: translate(62px, -58px) rotate(105deg) scale(0.5); opacity: 0; }
}
@keyframes ms-shard-3 {
  0%, 53.4% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  54% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  68% { transform: translate(-60px, 6px) rotate(-110deg) scale(0.82); opacity: 0.85; }
  78%, 100% { transform: translate(-74px, 14px) rotate(-145deg) scale(0.45); opacity: 0; }
}
@keyframes ms-shard-4 {
  0%, 53.4% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  54% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  68% { transform: translate(56px, 12px) rotate(95deg) scale(0.82); opacity: 0.85; }
  78%, 100% { transform: translate(70px, 24px) rotate(130deg) scale(0.45); opacity: 0; }
}
@keyframes ms-shard-5 {
  0%, 53.4% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  54% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  68% { transform: translate(-34px, 50px) rotate(-80deg) scale(0.85); opacity: 0.85; }
  78%, 100% { transform: translate(-44px, 66px) rotate(-120deg) scale(0.5); opacity: 0; }
}
@keyframes ms-shard-6 {
  0%, 53.4% { transform: translate(0px, 0px) rotate(0deg) scale(0.8); opacity: 0; }
  54% { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  68% { transform: translate(36px, 48px) rotate(88deg) scale(0.85); opacity: 0.85; }
  78%, 100% { transform: translate(48px, 62px) rotate(125deg) scale(0.5); opacity: 0; }
}
`;

// Four supporting legs (middle + rear pairs) anchored to the body center.
const REAR_SUPPORT_LEGS = [
  'M241 243 L234 230 L228 215 L238 204',
  'M244 244 L250 231 L266 224 L295 214',
  'M241 257 L234 270 L228 285 L238 296',
  'M244 256 L250 269 L266 276 L295 286',
] as const;

/** Inline two-phase animation for a part animated across the grip moment. */
function twoPhase(part: string, preGrabMs: number, captureMs: number): string {
  return `${part}-p1 ${preGrabMs}ms linear both, ${part}-p2 ${captureMs}ms linear ${preGrabMs}ms forwards`;
}

export function MagicSpiderPounceActor({
  x,
  y,
  angleDeg = 0,
  preGrabMs = 300,
}: {
  x: number;
  y: number;
  /** Direction the Spider faces toward the approaching pawn (0 = facing left). */
  angleDeg?: number;
  /** Anticipation-phase duration measured from the pawn's real hop cadence. */
  preGrabMs?: number;
}) {
  const dirTransform = angleDeg !== 0
    ? `translate(250 250) rotate(${angleDeg}) translate(-250 -250)`
    : undefined;
  const captureMs = MAGIC_SPIDER_POUNCE_MS - preGrabMs;

  return (
    <svg x={x - 2.5} y={y - 2.5} width="5" height="5" viewBox="0 0 500 500"
      overflow="visible" pointerEvents="none" aria-hidden="true" data-spider-pounce="active">
      <g className="magic-spider-action-handoff" transform={dirTransform}>
        <g className="ms-body-root" style={{ animation: twoPhase('ms-body-root', preGrabMs, captureMs) }}>
          {/* 4 supporting rear & middle legs */}
          <g className="ms-rear-legs" fill="none" strokeLinecap="round" strokeLinejoin="round"
            style={{ animation: twoPhase('ms-rear-legs', preGrabMs, captureMs) }}>
            {REAR_SUPPORT_LEGS.map(d => (
              <g key={d}>
                <path d={d} stroke="#d1d9d9" strokeWidth="9.5" />
                <path d={d} stroke="#29343b" strokeWidth="6.2" />
              </g>
            ))}
          </g>

          {/* Two front legs (under-pawn base segments — matched by foreground arms in Front layer) */}
          <g className="ms-arm-upper" fill="none" strokeLinecap="round" strokeLinejoin="round"
            style={{ animation: twoPhase('ms-arm-upper', preGrabMs, captureMs) }}>
            <path d="M237 244 L218 228 L198 228 L184 238" stroke="#d1d9d9" strokeWidth="10.5" />
            <path d="M237 244 L218 228 L198 228 L184 238" stroke="#29343b" strokeWidth="6.8" />
          </g>
          <g className="ms-arm-lower" fill="none" strokeLinecap="round" strokeLinejoin="round"
            style={{ animation: twoPhase('ms-arm-lower', preGrabMs, captureMs) }}>
            <path d="M237 256 L218 272 L198 272 L184 262" stroke="#d1d9d9" strokeWidth="10.5" />
            <path d="M237 256 L218 272 L198 272 L184 262" stroke="#29343b" strokeWidth="6.8" />
          </g>

          {/* Abdomen */}
          <g className="ms-abdomen" style={{ animation: twoPhase('ms-abdomen', preGrabMs, captureMs) }}>
            <ellipse cx="264" cy="250" rx="22" ry="17" fill="#d1d9d9" />
            <ellipse cx="264" cy="250" rx="19" ry="14.5" fill="#283239" />
            <path d="M251 245 Q264 234 281 243 Q266 241 256 250 Z" fill="#758187" opacity="0.72" />
            <path d="M254 256 Q264 262 274 255" fill="none" stroke="#151e23" strokeWidth="2.2" strokeLinecap="round" />
          </g>

          {/* Narrow waist */}
          <path d="M247 244 Q250 245 252 248 L252 252 Q250 255 247 256 L245 252 L245 248 Z" fill="#d1d9d9" />
          <path d="M247.5 245.5 Q249.5 246.5 250.5 248.5 L250.5 251.5 Q249.5 253.5 247.5 254.5 L246.5 251.5 L246.5 248.5 Z" fill="#202a30" />

          {/* Head & bright expressive eyes */}
          <g className="ms-head" style={{ animation: twoPhase('ms-head', preGrabMs, captureMs) }}>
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
 * Foreground layer fixed to the Spider cell (board level, over the pawns) so
 * the front legs can spread around the cell, intercept the pawn as it hops
 * in, close firmly around it, and carry the bite jaws, impact accent and
 * 6 pawn-coloured break fragments at the exact cell where it is caught.
 */
export function MagicSpiderPounceFront({
  x = 0,
  y = 0,
  color,
  angleDeg = 0,
  preGrabMs = 300,
}: {
  x?: number;
  y?: number;
  color: string;
  angleDeg?: number;
  /** Anticipation-phase duration measured from the pawn's real hop cadence. */
  preGrabMs?: number;
}) {
  const dirTransform = angleDeg !== 0
    ? `translate(250 250) rotate(${angleDeg}) translate(-250 -250)`
    : undefined;
  const captureMs = MAGIC_SPIDER_POUNCE_MS - preGrabMs;
  const captureOnly = (part: string) =>
    `${part} ${captureMs}ms linear ${preGrabMs}ms forwards`;

  return (
    <svg x={x - 2.5} y={y - 2.5} width="5" height="5" viewBox="0 0 500 500"
      overflow="visible" pointerEvents="none" aria-hidden="true" data-spider-pounce-front="active">
      <g transform={dirTransform}>
        <g className="ms-body-root" style={{ animation: twoPhase('ms-body-root', preGrabMs, captureMs) }}>
          {/* Foreground front-leg forearms wrapping visually over the pawn */}
          <g style={{ animation: twoPhase('magic-spider-front-handoff', preGrabMs, captureMs) }}>
            <g className="ms-forearm-upper" fill="none" strokeLinecap="round" strokeLinejoin="round"
              style={{ animation: twoPhase('ms-arm-upper', preGrabMs, captureMs) }}>
              <path d="M214 228 L192 232 L180 246" stroke="#d1d9d9" strokeWidth="11.5" />
              <path d="M214 228 L192 232 L180 246" stroke="#29343b" strokeWidth="7.4" />
              <circle cx="180" cy="246" r="4.2" fill="#d1d9d9" />
              <circle cx="180" cy="246" r="2.4" fill="#29343b" />
            </g>
            <g className="ms-forearm-lower" fill="none" strokeLinecap="round" strokeLinejoin="round"
              style={{ animation: twoPhase('ms-arm-lower', preGrabMs, captureMs) }}>
              <path d="M214 272 L192 268 L180 254" stroke="#d1d9d9" strokeWidth="11.5" />
              <path d="M214 272 L192 268 L180 254" stroke="#29343b" strokeWidth="7.4" />
              <circle cx="180" cy="254" r="4.2" fill="#d1d9d9" />
              <circle cx="180" cy="254" r="2.4" fill="#29343b" />
            </g>
          </g>

          {/* Bite jaws / chelicerae (invisible until the delayed bite phase) */}
          <g className="ms-jaw-upper" fill="none" strokeLinecap="round" strokeLinejoin="round"
            opacity={0} style={{ animation: captureOnly('ms-jaw-upper') }}>
            <path d="M236 244 L216 238 L208 249" stroke="#d1d9d9" strokeWidth="10" />
            <path d="M236 244 L216 238 L208 249" stroke="#29343b" strokeWidth="6" />
          </g>
          <g className="ms-jaw-lower" fill="none" strokeLinecap="round" strokeLinejoin="round"
            opacity={0} style={{ animation: captureOnly('ms-jaw-lower') }}>
            <path d="M236 256 L216 262 L208 251" stroke="#d1d9d9" strokeWidth="10" />
            <path d="M236 256 L216 262 L208 251" stroke="#29343b" strokeWidth="6" />
          </g>

          {/* Brief cartoon bite impact accent */}
          <g className="ms-impact" fill="#fff3c4" stroke="#29343b" strokeWidth="2.2"
            strokeLinejoin="round" opacity={0} data-pawn-color={color}
            style={{ animation: captureOnly('ms-impact') }}>
            <path d="M212 238 L194 226 L204 244 Z" />
            <path d="M224 224 L222 204 L232 222 Z" />
            <path d="M212 262 L194 274 L204 256 Z" />
            <path d="M224 276 L222 296 L232 278 Z" />
          </g>
        </g>

        {/* Six recognisable pawn-coloured break fragments (exact bite sync) */}
        <g data-spider-shards={color} stroke="#ffffff" strokeWidth="2.4" strokeLinejoin="round">
          {/* Upper dome cap left & right */}
          <path className="ms-shard ms-shard-1" opacity={0} style={{ animation: captureOnly('ms-shard-1') }} d="M234 246 Q234 226 250 226 L250 246 Z" fill={color} />
          <path className="ms-shard ms-shard-2" opacity={0} style={{ animation: captureOnly('ms-shard-2') }} d="M250 226 Q266 226 266 246 L250 246 Z" fill={color} />
          {/* Middle collar / torso pieces */}
          <path className="ms-shard ms-shard-3" opacity={0} style={{ animation: captureOnly('ms-shard-3') }} d="M230 248 L248 248 L242 264 L228 260 Z" fill={color} />
          <path className="ms-shard ms-shard-4" opacity={0} style={{ animation: captureOnly('ms-shard-4') }} d="M252 248 L270 248 L272 260 L258 264 Z" fill={color} />
          {/* Base rim pieces */}
          <path className="ms-shard ms-shard-5" opacity={0} style={{ animation: captureOnly('ms-shard-5') }} d="M232 264 L250 264 L246 278 Q232 276 228 270 Z" fill={color} />
          <path className="ms-shard ms-shard-6" opacity={0} style={{ animation: captureOnly('ms-shard-6') }} d="M250 264 L268 264 L272 270 Q268 276 254 278 Z" fill={color} />
        </g>
      </g>
    </svg>
  );
}
