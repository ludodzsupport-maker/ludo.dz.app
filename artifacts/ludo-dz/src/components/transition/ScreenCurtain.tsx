import { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type CurtainPhase = "covering" | "swapped" | "revealing";

interface ScreenCurtainProps {
  phase: CurtainPhase;
  onCovered: () => void;
  onRevealed: () => void;
  pair?: CurtainPair;
}

// ── Pair timing: the ONE place to tune the Home <-> Mode curtain feel. ──────
// Cover eases in gently and settles smoothly; HOLD_MS keeps the curtain fully
// opaque while the screen swap paints and its images decode; the reveal
// decelerates softly with a long smooth tail. 220 + 40 + 340 = 600 ms total,
// still under the original ~660 ms card transition. App.tsx reads HOLD_MS to
// gate the reveal start and owns the decode / global safeties, which must stay
// longer than this sequence (DECODE_SAFETY_MS / CURTAIN_SAFETY_MS).
export const COVER_MS = 220;
export const HOLD_MS = 40;
export const REVEAL_MS = 340;
export const CURTAIN_PAIR_TIMINGS = {
  splashToWelcome: { coverMs: 140, holdMs: 0, revealMs: 300, readinessSafetyMs: 600 },
} as const;
type CurtainPair = keyof typeof CURTAIN_PAIR_TIMINGS;
/** The depth glow lags the curtain slightly so it reads as depth, not a flat fade. */
export const GLOW_DELAY_MS = 60;

const EASE_COVER = [0.4, 0, 0.2, 1] as [number, number, number, number];
const EASE_REVEAL = [0.32, 0.72, 0, 1] as [number, number, number, number];

// Reduced motion keeps the original fast pair: 80 ms cover, 80 ms reveal,
// no hold (App.tsx skips it), no glow layer.
const REDUCED_COVER_MS = 80;
const REDUCED_REVEAL_MS = 80;

/**
 * Lightweight full-screen cover for the welcome <-> mode-select and
 * welcome <-> settings pairs ONLY.
 * It is one plain div plus one static radial glow: the only animated values
 * are their opacities. The screens underneath are never promoted, faded,
 * translated or scaled. Mounted while covering / swapped / revealing,
 * unmounted while idle.
 */
export function ScreenCurtain({ phase, onCovered, onRevealed, pair }: ScreenCurtainProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const completed = useRef<"covering" | "revealing" | null>(null);
  const pairTiming = pair ? CURTAIN_PAIR_TIMINGS[pair] : undefined;

  const revealing = phase === "revealing";
  const duration =
    (reduceMotion
      ? revealing ? REDUCED_REVEAL_MS : REDUCED_COVER_MS
      : revealing ? pairTiming?.revealMs ?? REVEAL_MS : pairTiming?.coverMs ?? COVER_MS) / 1000;
  const ease = revealing ? EASE_REVEAL : EASE_COVER;

  return (
    <motion.div
      aria-hidden
      className="fixed inset-0 z-[100]"
      style={{
        background: "linear-gradient(175deg, #1a1040 0%, #0d2a5e 42%, #003a1c 100%)",
        pointerEvents: "auto",
        willChange: "opacity",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: revealing ? 0 : 1 }}
      transition={{ duration, ease }}
      onAnimationComplete={() => {
        if (phase === "covering" && completed.current !== "covering") {
          completed.current = "covering";
          onCovered();
        } else if (phase === "revealing" && completed.current !== "revealing") {
          completed.current = "revealing";
          onRevealed();
        }
      }}
    >
      {/* Depth layer: one static violet-blue radial glow, opacity only. Same
          curves as the curtain, delayed GLOW_DELAY_MS, so it rises with the
          cover, peaks while the curtain is opaque and fades with the reveal.
          Peak alpha 0.35 comes from the gradient itself (element peaks at 1). */}
      {!reduceMotion && (
        <motion.div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 50%, rgba(120,100,255,0.35) 0%, rgba(120,100,255,0) 70%)",
            pointerEvents: "none",
            willChange: "opacity",
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: revealing ? 0 : 1 }}
          transition={{ duration, ease, delay: GLOW_DELAY_MS / 1000 }}
        />
      )}
    </motion.div>
  );
}
