import { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type CurtainPhase = "covering" | "swapped" | "revealing";

interface ScreenCurtainProps {
  phase: CurtainPhase;
  onCovered: () => void;
  onRevealed: () => void;
}

const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

/**
 * Lightweight full-screen cover for the welcome <-> mode-select pair ONLY.
 * It is a single plain div: the only animated value is its own opacity. The
 * screens underneath are never promoted, faded, translated or scaled.
 * Mounted while covering / swapped / revealing, unmounted while idle.
 */
export function ScreenCurtain({ phase, onCovered, onRevealed }: ScreenCurtainProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const completed = useRef<"covering" | "revealing" | null>(null);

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
      animate={{ opacity: phase === "revealing" ? 0 : 1 }}
      transition={{
        duration: reduceMotion ? 0.08 : phase === "revealing" ? 0.16 : 0.14,
        ease: EASE,
      }}
      onAnimationComplete={() => {
        if (phase === "covering" && completed.current !== "covering") {
          completed.current = "covering";
          onCovered();
        } else if (phase === "revealing" && completed.current !== "revealing") {
          completed.current = "revealing";
          onRevealed();
        }
      }}
    />
  );
}
