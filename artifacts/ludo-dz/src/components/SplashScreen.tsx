/**
 * SplashScreen — "Destiny Die"
 *
 * Design concept: a cinematic, jewel-black stage for a single hero
 * object — a tumbling 3D die, cast from dark glass and gold, lit from
 * within by a slow-shifting glow in the four signature player colours.
 * It tumbles in with weight and drama, lands with a burst of light,
 * then settles into a slow, continuous showcase spin — alive for the
 * whole load, never static. A soft field of drifting light motes gives
 * the space depth. Loading is shown as a
 * shimmering light sweeping through a glass track — no dots, no rings.
 *
 * Content, hierarchy, the four player colours, and all title/subtitle
 * copy are unchanged — only the presentation layer is new.
 */

import { memo } from "react";
import { motion, useAnimationControls, useIsPresent, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { preloadBubblePops, playBubblePop, releaseBubblePops } from "../lib/sound-manager";

// ── Brand palette ──────────────────────────────────────────────────────
const PC = {
  red  : "#DC143C",
  green: "#00A651",
  blue : "#1E90FF",
  gold : "#FFD700",
} as const;

// ── Die geometry ────────────────────────────────────────────────────────
const CUBE = 124;              // cube edge length
const HALF = CUBE / 2;
const GLOW = CUBE + 150;       // inner core-glow / stage diameter

// ── Small style helper — perfectly centres an absolutely-positioned
//    square layer of a given size, regardless of its parent's size ──────
function centered(size: number): CSSProperties {
  return {
    position : "absolute", left: "50%", top: "50%",
    width    : size, height: size,
    transform: "translate(-50%, -50%)",
  };
}

// ─────────────────────────────────────────────────────────────────────
// Die faces — classic pip layouts on a 3×3 grid, opposite faces sum to 7
// ─────────────────────────────────────────────────────────────────────
const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

const FACES: Array<{ n: number; transform: string }> = [
  { n: 1, transform: `translateZ(${HALF}px)` },                 // front
  { n: 6, transform: `rotateY(180deg) translateZ(${HALF}px)` }, // back
  { n: 2, transform: `rotateY(90deg) translateZ(${HALF}px)` },  // right
  { n: 5, transform: `rotateY(-90deg) translateZ(${HALF}px)` }, // left
  { n: 3, transform: `rotateX(90deg) translateZ(${HALF}px)` },  // top
  { n: 4, transform: `rotateX(-90deg) translateZ(${HALF}px)` }, // bottom
];

const DieFace = memo(function DieFace({ n, transform }: { n: number; transform: string }) {
  return (
    <div
      style={{
        position: "absolute", inset: 0, transform, backfaceVisibility: "hidden",
        borderRadius: 20,
        background: "linear-gradient(155deg, rgba(74,60,106,0.95) 0%, rgba(30,22,46,0.97) 55%, rgba(9,6,15,0.98) 100%)",
        border: "1.5px solid rgba(255,213,128,0.38)",
        boxShadow: "inset 0 2px 5px rgba(255,255,255,0.22), inset 0 -9px 20px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,0,0,0.4)",
        display: "grid", gridTemplateColumns: "repeat(3,1fr)", gridTemplateRows: "repeat(3,1fr)",
        padding: 18,
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const col = idx % 3, row = Math.floor(idx / 3);
        const active = PIP_LAYOUTS[n].some(([c, r]) => c === col && r === row);
        return (
          <div key={idx} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            {active && (
              <div
                style={{
                  width: 13, height: 13, borderRadius: "50%",
                  background: "radial-gradient(circle at 32% 28%, #FFFFFF 0%, #FFFFFF 52%, #E8E8F0 100%)",
                  boxShadow: "0 0 8px 1px rgba(255,255,255,0.55), inset 0 1px 1px rgba(255,255,255,0.6)",
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────
// TumblingDie — dramatic multi-axis tumble on mount, lands, then spins
// slowly forever on the vertical axis like a showcase display piece.
// ─────────────────────────────────────────────────────────────────────
const TumblingDie = memo(function TumblingDie({ reduced }: { reduced: boolean }) {
  const controls = useAnimationControls();

  useEffect(() => {
    if (reduced) { controls.set({ rotateX: -20, rotateY: 32 }); return; }
    let alive = true;
    (async () => {
      await controls.start({
        rotateX: [-60, 250, 490, -20 + 720],
        rotateY: [-40, 320, 640, 32 + 1080],
        transition: { duration: 1.7, ease: [0.22, 1, 0.36, 1] },
      });
      if (!alive) return;
      controls.start({
        rotateY: [32 + 1080, 32 + 1080 + 360],
        transition: { duration: 11, ease: "linear", repeat: Infinity },
      });
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  return (
    <div style={{ width: CUBE, height: CUBE, position: "relative", perspective: 900 }}>
      <motion.div
        style={{ width: CUBE, height: CUBE, position: "relative", transformStyle: "preserve-3d", willChange: "transform" }}
        initial={{ rotateX: -60, rotateY: -40 }}
        animate={controls}
      >
        {FACES.map(f => <DieFace key={f.n} n={f.n} transform={f.transform} />)}
      </motion.div>
    </div>
  );
});

// A living light source behind the die — slow colour-cycling rotation
// plus a gentle breathing pulse, blurred into a soft glow.
const CoreGlow = memo(function CoreGlow({ reduced }: { reduced: boolean }) {
  return (
    <motion.div
      style={{
        ...centered(GLOW), borderRadius: "50%",
        background: `conic-gradient(from 0deg, ${PC.red}, ${PC.gold} 25%, ${PC.blue} 50%, ${PC.green} 75%, ${PC.red} 100%)`,
        filter: "blur(52px) saturate(1.4)", willChange: "transform, opacity",
      }}
      initial={{ opacity: 0 }}
      animate={reduced ? { opacity: 0.4 } : { opacity: [0.32, 0.56, 0.32], rotate: [0, 360] }}
      transition={
        reduced
          ? { duration: 1 }
          : {
              opacity: { duration: 4.2, repeat: Infinity, ease: "easeInOut" },
              rotate  : { duration: 22, repeat: Infinity, ease: "linear" },
            }
      }
    />
  );
});

// One-shot shockwave rings + a soft flash, fired the instant the die lands.
const ImpactBurst = memo(function ImpactBurst({ reduced }: { reduced: boolean }) {
  if (reduced) return null;
  return (
    <>
      <motion.div
        style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(circle at 50% 50%, rgba(255,244,214,0.4), transparent 58%)" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0] }}
        transition={{ duration: 0.5, delay: 1.62, ease: "easeOut" }}
      />
      {[0, 0.12].map((extra, i) => (
        <motion.div
          key={i}
          style={{ ...centered(CUBE), borderRadius: "50%", border: "2px solid rgba(255,222,140,0.85)", pointerEvents: "none" }}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: [0, 0.85, 0], scale: [0.5, 2.2] }}
          transition={{ duration: 0.9, delay: 1.65 + extra, ease: "easeOut" }}
        />
      ))}
    </>
  );
});

const DiceHero = memo(function DiceHero({ reduced }: { reduced: boolean }) {
  return (
    <motion.div
      style={{ position: "relative", width: GLOW, height: GLOW, display: "flex", alignItems: "center", justifyContent: "center" }}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      <CoreGlow reduced={reduced} />
      <ImpactBurst reduced={reduced} />
      <TumblingDie reduced={reduced} />
    </motion.div>
  );
});

// ─────────────────────────────────────────────────────────────────────
// BokehField — a faint scatter of drifting light motes for depth.
// ─────────────────────────────────────────────────────────────────────
const BOKEH: { x: string; y: string; size: number; dur: number; delay: number; opacity: number }[] = [
  { x: "12%", y: "78%", size: 5, dur: 9,    delay: 0,   opacity: 0.5  },
  { x: "85%", y: "70%", size: 4, dur: 11,   delay: 1.5, opacity: 0.4  },
  { x: "22%", y: "18%", size: 3, dur: 8,    delay: 0.6, opacity: 0.35 },
  { x: "78%", y: "22%", size: 6, dur: 12,   delay: 2.2, opacity: 0.45 },
  { x: "50%", y: "88%", size: 4, dur: 10,   delay: 0.9, opacity: 0.4  },
  { x: "8%",  y: "45%", size: 3, dur: 9.5,  delay: 1.8, opacity: 0.3  },
  { x: "92%", y: "48%", size: 4, dur: 10.5, delay: 0.3, opacity: 0.35 },
];

const BokehField = memo(function BokehField({ reduced }: { reduced: boolean }) {
  if (reduced) return null;
  return (
    <>
      {BOKEH.map((b, i) => (
        <motion.div
          key={i}
          style={{
            position: "absolute", left: b.x, top: b.y, width: b.size, height: b.size, borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,238,200,0.9), transparent 70%)",
            filter: "blur(1px)", pointerEvents: "none",
          }}
          animate={{ y: [0, -26, 0], opacity: [0, b.opacity, 0] }}
          transition={{ duration: b.dur, repeat: Infinity, delay: b.delay, ease: "easeInOut" }}
        />
      ))}
    </>
  );
});

// ─────────────────────────────────────────────────────────────────────
// LightSweepBar — an indeterminate loading indicator: a glass track
// with a multicolour band of light sweeping back and forth.
// ─────────────────────────────────────────────────────────────────────
const LightSweepBar = memo(function LightSweepBar({ reduced }: { reduced: boolean }) {
  return (
    <div
      style={{
        width: 172, height: 5, borderRadius: 99,
        background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)",
        boxShadow: "inset 0 1px 3px rgba(0,0,0,0.5)",
        overflow: "hidden", position: "relative",
      }}
    >
      <motion.div
        style={{
          position: "absolute", top: 0, bottom: 0, width: "36%", borderRadius: 99,
          background: `linear-gradient(90deg, transparent, ${PC.red}, ${PC.gold}, ${PC.blue}, ${PC.green}, transparent)`,
        }}
        animate={reduced ? { left: "32%" } : { left: ["-36%", "100%"] }}
        transition={reduced ? {} : { duration: 1.5, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
      />
    </div>
  );
});

// Title: "LUDO DZ" — last two chars in gold gradient
const TITLE: { ch: string; gold: boolean }[] = [
  { ch: "L", gold: false }, { ch: "U", gold: false },
  { ch: "D", gold: false }, { ch: "O", gold: false },
  { ch: "\u00A0", gold: false },                   // non-breaking space
  { ch: "D", gold: true  }, { ch: "Z", gold: true  },
];

// ─────────────────────────────────────────────────────────────────────
// SplashScreen — main export
// ─────────────────────────────────────────────────────────────────────
interface SplashScreenProps { lang: "fr" | "ar"; onDismiss?: () => void; curtainPair?: boolean; }

const splashExitVariants = {
  exit: (curtainPair: boolean) => curtainPair
    ? { transition: { duration: 0 } }
    : { opacity: 0, scale: 1.05, filter: "blur(10px)" },
};

// Delay before the "tap to skip" overlay appears — timed to just after the
// die's 1.7 s tumble-and-land choreography finishes, so the prompt never
// competes visually with the hero animation.
const TAP_PROMPT_DELAY_MS = 1900;

// The bubble inflation runs as a CSS animation (`ludoBubbleInflate`) on the two
// gold letters. Its pop cue is fired from that animation's own `animationstart`
// event (`onAnimationStart` below) rather than a free-running timer, so sound
// and animation can never drift apart; the name is matched so the other
// animations running on the same element (shimmer, breathe, deflate) never
// trigger it.
const BUBBLE_INFLATE_ANIMATION = "ludoBubbleInflate";

// Maps a gold letter to its pop cue: the "D" gets the balloon-inflate cue, the
// "Z" the bubble pop + sparkle.
const BUBBLE_POP_CUES: Record<string, "d" | "z"> = { D: "d", Z: "z" };

// `ludoBubbleInflate` keyframes: 0% scale(1) → 30% scaleX(1.30) → 55% → 75%
// → 100% scale(1.16). The largest point of the inflation is the 30 % keyframe,
// so the "Z" cue is offset by that fraction of the animation's own duration
// rather than by an independent constant. Both numbers are read off the
// keyframes in the <style> block below (650 ms inflation, as set by
// `animationDuration`) so the two can't silently disagree.
const BUBBLE_INFLATE_PEAK_KEYFRAME = 0.3;
const BUBBLE_INFLATE_MS = 650;
const BUBBLE_POP_Z_PEAK_DELAY_MS = BUBBLE_INFLATE_MS * BUBBLE_INFLATE_PEAK_KEYFRAME;

export function SplashScreen({ lang, onDismiss, curtainPair = false }: SplashScreenProps) {
  const reduced    = useReducedMotion() ?? false;
  const isPresent  = useIsPresent();
  const [inflatedLetters, setInflatedLetters] = useState<number[]>([]);
  const [exitStyles, setExitStyles] = useState<Record<number, { transform: string; shine: string; depth: string }> | null>(null);
  const letterRefs = useRef<Record<number, HTMLSpanElement | null>>({});
  const subtitle   = lang === "fr" ? "Le Ludo Algérien"    : "لودو جزائري";
  const loadingTxt = lang === "fr" ? "Chargement en cours" : "جارٍ التحميل";
  const tapTxt     = lang === "fr" ? "Appuyez pour continuer" : "انقر للمتابعة";
  const [showTapPrompt, setShowTapPrompt] = useState(false);
  // Which gold letters have already had their cue scheduled/fired — each fires
  // exactly once per splash display, from the inflate animation's own start.
  const poppedLetters = useRef<Set<number>>(new Set());
  // Pending "Z" peak cue (animationstart + the keyframe offset). Tracked so it
  // can be cleared when the splash closes before the peak arrives.
  const peakCueTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timer = setTimeout(() => setShowTapPrompt(true), TAP_PROMPT_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // Preload both pop cues on mount (same fetch/decode + AudioBuffer route as
  // the BGM bed) and release them on unmount, so nothing outlives the splash.
  useEffect(() => {
    preloadBubblePops();
    return () => {
      // The splash is closing: drop any peak cue that hasn't fired yet, then
      // release the decoded buffers and any live voice.
      for (const timer of peakCueTimers.current) clearTimeout(timer);
      peakCueTimers.current.clear();
      releaseBubblePops();
    };
  }, []);

  const handleBubbleAnimationStart = useCallback(
    (index: number, ch: string, animationName: string) => {
      if (animationName !== BUBBLE_INFLATE_ANIMATION) return;
      if (poppedLetters.current.has(index)) return;
      const cue = BUBBLE_POP_CUES[ch];
      if (!cue) return;
      poppedLetters.current.add(index);

      // The D sounds the moment its inflation begins; the Z sounds at the
      // biggest point of its own inflation — the animation's start plus that
      // keyframe's offset, measured from this animation's real duration.
      if (cue === "d") {
        playBubblePop("d");
        return;
      }
      const timer = setTimeout(() => {
        peakCueTimers.current.delete(timer);
        playBubblePop("z");
      }, BUBBLE_POP_Z_PEAK_DELAY_MS);
      peakCueTimers.current.add(timer);
    },
    [],
  );

  // Snapshot each CSS transform once at exit, so even an interrupted inflation
  // deflates smoothly without changing the existing splash exit transition.
  useLayoutEffect(() => {
    if (isPresent || reduced) return;
    const styles: Record<number, { transform: string; shine: string; depth: string }> = {};
    for (const [index, letter] of Object.entries(letterRefs.current)) {
      if (!letter) continue;
      styles[Number(index)] = {
        transform: getComputedStyle(letter).transform,
        shine: getComputedStyle(letter, "::after").opacity,
        depth: getComputedStyle(letter, "::before").opacity,
      };
    }
    setExitStyles(styles);
  }, [isPresent, reduced]);

  return (
    <motion.div
      style={{
        position: "absolute", inset: 0, zIndex: 50, overflow: "hidden",
        background: `radial-gradient(
          ellipse 130% 90% at 50% 32%,
          #201333 0%, #170d26 26%, #0d0817 50%, #060410 74%, #020103 100%
        )`,
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      variants={splashExitVariants}
      exit="exit"
      transition={{ duration: 0.55, ease: "easeInOut" }}
    >
      {/* ── Ambient depth ─────────────────────────────────────────────── */}
      <BokehField reduced={reduced} />
      <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 150px 50px rgba(0,0,0,0.65)", pointerEvents: "none" }} />

      {/* ── Centred content column ───────────────────────────────────── */}
      <div
        style={{
          position: "relative", zIndex: 10,
          display: "flex", flexDirection: "column",
          alignItems: "center", gap: 20,
        }}
      >

        {/* ① Hero: tumbling, glowing 3D die */}
        <DiceHero reduced={reduced} />

        {/* ② "LUDO DZ" — per-letter spring stagger, gold letters shimmer */}
        <motion.div
          style={{ display: "flex", alignItems: "baseline", lineHeight: 1 }}
          initial="hidden"
          animate="visible"
          variants={{
            hidden : {},
            visible: { transition: { staggerChildren: 0.07, delayChildren: 0.65 } },
          }}
        >
          {!reduced && (
            <style>{`
              @keyframes ludoSplashGoldShimmer {
                0%   { background-position: 0% 50%; }
                100% { background-position: 200% 50%; }
              }
              @keyframes ludoBubbleInflate {
                0% { transform: scale(1); }
                30% { transform: scaleX(1.30) scaleY(1.18) rotateX(8deg); }
                55% { transform: scaleX(1.12) scaleY(1.26) rotateX(-4deg); }
                75% { transform: scaleX(1.20) scaleY(1.14) rotateX(0deg); }
                100% { transform: scale(1.16); }
              }
              @keyframes ludoBubbleBreathe {
                0%, 100% { transform: scale(1.16); }
                25% { transform: scale(1.1774); }
                75% { transform: scale(1.1426); }
              }
              @keyframes ludoBubbleDeflate {
                0% { transform: var(--bubble-exit-transform); }
                70% { transform: scale(0.94); }
                100% { transform: scale(1); }
              }
              @keyframes ludoBubbleShine {
                0% { opacity: 0; background-position: 100% 0%; }
                40% { opacity: 0.5; }
                100% { opacity: 0.32; background-position: 0% 0%; }
              }
              @keyframes ludoBubbleDepth {
                from { opacity: 0; }
                to { opacity: 1; }
              }
              @keyframes ludoBubbleShineFade {
                from { opacity: var(--bubble-exit-shine); }
                to { opacity: 0; }
              }
              @keyframes ludoBubbleDepthFade {
                from { opacity: var(--bubble-exit-depth); }
                to { opacity: 0; }
              }
              .ludo-bubble-shell {
                display: inline-block;
                perspective: 600px;
              }
              .ludo-splash-dz-letter::before, .ludo-splash-dz-letter::after {
                content: attr(data-letter);
                position: absolute;
                inset: 0;
                pointer-events: none;
                color: transparent;
                opacity: 0;
              }
              .ludo-splash-dz-letter::before {
                text-shadow: 0 4px 7px var(--bubble-shadow);
              }
              .ludo-splash-dz-letter::after {
                background: radial-gradient(ellipse at 12% 12%, rgba(255,255,255,0.9), transparent 32%);
                background-size: 220% 220%;
                background-position: 0% 0%;
                -webkit-background-clip: text;
                background-clip: text;
              }
              .ludo-bubble-shell[data-inflated="true"] .ludo-splash-dz-letter::before {
                animation: ludoBubbleDepth 650ms ease-out forwards;
              }
              .ludo-bubble-shell[data-inflated="true"] .ludo-splash-dz-letter::after {
                animation: ludoBubbleShine 650ms ease-out forwards;
              }
              .ludo-bubble-shell[data-inflated="true"][data-closing="true"] .ludo-splash-dz-letter::before {
                animation: ludoBubbleDepthFade 280ms ease-out forwards;
              }
              .ludo-bubble-shell[data-inflated="true"][data-closing="true"] .ludo-splash-dz-letter::after {
                animation: ludoBubbleShineFade 280ms ease-out forwards;
              }
              @media (prefers-reduced-motion: reduce) {
                .ludo-bubble-shell, .ludo-splash-dz-letter,
                .ludo-splash-dz-letter::before, .ludo-splash-dz-letter::after {
                  animation: none !important;
                }
              }
            `}</style>
          )}
          {TITLE.map(({ ch, gold }, i) => (
            <motion.span
              key={i}
              onAnimationComplete={gold && !reduced && isPresent ? (definition) => {
                if (definition === "visible") {
                  setInflatedLetters((letters) => letters.includes(i) ? letters : [...letters, i]);
                }
              } : undefined}
              style={{
                fontFamily   : "'Rajdhani', 'Cairo', sans-serif",
                fontWeight   : 700,
                fontSize     : ch === "\u00A0" ? 20 : 72,
                display      : "inline-block",
                color        : gold ? "transparent" : "#F3EEFF",
                textShadow   : gold
                  ? undefined
                  : "0 0 34px rgba(168,130,255,0.40), 0 5px 14px rgba(0,0,0,0.65)",
                letterSpacing: "0.14em",
                willChange   : "transform, opacity",
              } as CSSProperties}
              variants={
                reduced
                  ? { hidden: {}, visible: {} }
                  : {
                      hidden : { opacity: 0, y: 38, scale: 0.6 },
                      visible: {
                        opacity: 1, y: 0, scale: 1,
                        transition: { type: "spring", stiffness: 350, damping: 16 },
                      },
                    }
              }
            >
              {gold ? (
                <span
                  className="ludo-bubble-shell"
                  data-inflated={inflatedLetters.includes(i)}
                  data-closing={exitStyles !== null}
                >
                  <span className="ludo-splash-dz-letter" data-letter={ch}
                    onAnimationStart={(event) => handleBubbleAnimationStart(i, ch, event.animationName)}
                    ref={(node) => { letterRefs.current[i] = node; }} style={{
                    display: "inline-block",
                    position: "relative",
                    transformOrigin: "center bottom",
                    "--bubble-shadow": ch === "D" ? "rgba(43,184,106,0.22)" : "rgba(227,38,63,0.22)",
                    "--bubble-exit-transform": exitStyles?.[i]?.transform === "none" ? "scale(1)" : exitStyles?.[i]?.transform,
                    "--bubble-exit-shine": exitStyles?.[i]?.shine,
                    "--bubble-exit-depth": exitStyles?.[i]?.depth,
                    background: ch === "D"
                      ? "linear-gradient(170deg, #2BB86A 0%, #26AF63 22%, #1EA258 55%, #18974F 82%, #14904B 100%)"
                      : "linear-gradient(170deg, #E3263F 0%, #DD213B 22%, #D41A36 55%, #CD1431 82%, #C8102E 100%)",
                    backgroundSize: "220% 100%",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    filter: ch === "D"
                      ? "drop-shadow(0 3px 16px rgba(43,184,106,0.95)) drop-shadow(0 0 22px rgba(43,184,106,0.5))"
                      : "drop-shadow(0 3px 16px rgba(227,38,63,0.95)) drop-shadow(0 0 22px rgba(227,38,63,0.5))",
                    animationName: !reduced ? (inflatedLetters.includes(i)
                      ? (exitStyles ? "ludoSplashGoldShimmer, ludoBubbleDeflate" : "ludoSplashGoldShimmer, ludoBubbleInflate, ludoBubbleBreathe")
                      : "ludoSplashGoldShimmer") : undefined,
                    animationDuration: !reduced ? (exitStyles ? "3.2s, 280ms" : "3.2s, 650ms, 2.4s") : undefined,
                    animationDelay: !reduced ? (exitStyles ? "0s, 0s" : "0s, 0s, 650ms") : undefined,
                    animationIterationCount: !reduced ? (exitStyles ? "infinite, 1" : "infinite, 1, infinite") : undefined,
                    animationTimingFunction: !reduced ? (exitStyles ? "ease-in-out, ease-in-out" : "ease-in-out, cubic-bezier(0.34, 1.56, 0.64, 1), ease-in-out") : undefined,
                    animationFillMode: !reduced ? "none, forwards, none" : undefined,
                  } as CSSProperties}>{ch}</span>
                </span>
              ) : ch}
            </motion.span>
          ))}
        </motion.div>

        {/* ③ Tagline */}
        <motion.p
          style={{
            fontFamily   : "'Cairo', 'Rajdhani', sans-serif",
            fontSize     : 11,
            fontWeight   : 700,
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            color        : "rgba(230,222,255,0.50)",
            margin       : "-4px 0 2px",
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.95, duration: 0.55 }}
          dir={lang === "ar" ? "rtl" : "ltr"}
        >
          {subtitle}
        </motion.p>

        {/* ④ Loading indicator — a shimmer of light sweeping a glass track */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.15, duration: 0.5 }}
        >
          <LightSweepBar reduced={reduced} />
        </motion.div>

        {/* ⑤ Loading label */}
        <motion.p
          style={{
            fontFamily   : "'Cairo', 'Rajdhani', sans-serif",
            fontSize     : 10,
            fontWeight   : 600,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color        : "rgba(230,222,255,0.30)",
            margin       : "-4px 0 0",
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.35, duration: 0.5 }}
          dir={lang === "ar" ? "rtl" : "ltr"}
        >
          {loadingTxt}
        </motion.p>

      </div>

      {/* ── Tap-to-skip overlay ─────────────────────────────────────────
           Full-screen invisible button that appears after the die animation
           settles. Tapping it dismisses the splash early and provides the
           user gesture that unlocks the AudioContext for BGM — so from the
           player's perspective, music starts the instant the app opens.
           If the player doesn't tap, the auto-dismiss timer in App.tsx
           still fires normally. */}
      {showTapPrompt && onDismiss && (
        <motion.button
          type="button"
          onClick={onDismiss}
          className="absolute inset-0 z-[60] flex flex-col items-center justify-end pb-[18%] cursor-pointer"
          style={{ background: "transparent", border: "none", outline: "none", WebkitTapHighlightColor: "transparent" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          aria-label={tapTxt}
        >
          <motion.p
            style={{
              fontFamily: "'Cairo', 'Rajdhani', sans-serif",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.22em",
              textTransform: "uppercase" as const,
              color: "rgba(230,222,255,0.38)",
              margin: 0,
              pointerEvents: "none",
            }}
            animate={reduced ? { opacity: 0.38 } : { opacity: [0.22, 0.50, 0.22] }}
            transition={reduced ? {} : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            dir={lang === "ar" ? "rtl" : "ltr"}
          >
            {tapTxt}
          </motion.p>
        </motion.button>
      )}
    </motion.div>
  );
}
