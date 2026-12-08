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
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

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

// A small internal cube gives the rounded face corners an opaque backing.
// It rotates with the die and never changes the die's outer dimensions.
const CORE_INSET = 5;
const FACE_RADIUS = 16;

const DieFace = memo(function DieFace({ n, transform }: { n: number; transform: string }) {
  const isWhite = n % 2 === 1;
  const awayFromLight = n === 4 || n === 6;
  const background = isWhite
    ? "linear-gradient(135deg, #F3EFE6 0%, #EBE7DE 100%)"
    : awayFromLight
      ? "linear-gradient(135deg, #0B7A3E 0%, #096E38 100%)"
      : "linear-gradient(135deg, #0B7A3E 0%, #0A743B 100%)";
  const pip = isWhite ? "#C8102E" : "#F3EFE6";
  const crescent = "M 44.86 17.17 A 24 24 0 1 0 44.86 46.83 A 19 19 0 1 1 44.86 17.17 Z";
  const star = "43,23 45.02,29.22 51.56,29.22 46.27,33.06 48.29,39.28 43,35.44 37.71,39.28 39.73,33.06 34.44,29.22 40.98,29.22";
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute", inset: 0, transform, backfaceVisibility: "hidden",
        borderRadius: FACE_RADIUS, background,
        boxShadow: "inset 1px 1px 0 rgba(255,255,255,0.18)",
      }}
    >
      {n === 1 ? (
        <svg viewBox="0 0 56 64" style={{ position: "absolute", width: 66, height: 66, left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}>
          <defs>
            <clipPath id="splash-die-engraving"><path d={crescent} /><polygon points={star} /></clipPath>
          </defs>
          <g fill="#C8102E"><path d={crescent} /><polygon points={star} /></g>
          <g clipPath="url(#splash-die-engraving)" fill="none" strokeWidth="1.5">
            <g stroke="rgba(0,0,0,0.28)" transform="translate(0.6 0.6)"><path d={crescent} /><polygon points={star} /></g>
            <g stroke="rgba(255,255,255,0.24)" transform="translate(-0.6 -0.6)"><path d={crescent} /><polygon points={star} /></g>
          </g>
        </svg>
      ) : PIP_LAYOUTS[n].map(([col, row]) => (
        <div
          key={`${col}-${row}`}
          style={{
            position: "absolute", left: 33 + col * 29, top: 33 + row * 29,
            width: 16, height: 16, transform: "translate(-50%, -50%)",
            borderRadius: "50%", background: pip,
            boxShadow: "inset 1px 1px 1px rgba(0,0,0,0.28), inset -1px -1px 1px rgba(255,255,255,0.28)",
          }}
        />
      ))}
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
      <div aria-hidden="true" style={{ position: "absolute", left: 10, right: 10, bottom: 0, height: 16, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,0.25), transparent 70%)", pointerEvents: "none" }} />
      <motion.div
        style={{ width: CUBE, height: CUBE, position: "relative", transformStyle: "preserve-3d", willChange: "transform" }}
        initial={{ rotateX: -60, rotateY: -40 }}
        animate={controls}
      >
        {FACES.map(f => (
          <div
            key={`core-${f.n}`}
            aria-hidden="true"
            style={{
              position: "absolute", inset: CORE_INSET,
              transform: f.transform.replace(`translateZ(${HALF}px)`, `translateZ(${HALF - CORE_INSET}px)`),
              backfaceVisibility: "hidden",
              background: f.n % 2 === 1 ? "#EBE7DE" : "#096E38",
            }}
          />
        ))}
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
interface SplashScreenProps { lang: "fr" | "ar"; onDismiss?: () => void; }

// Delay before the "tap to skip" overlay appears — timed to just after the
// die's 1.7 s tumble-and-land choreography finishes, so the prompt never
// competes visually with the hero animation.
const TAP_PROMPT_DELAY_MS = 1900;

export function SplashScreen({ lang, onDismiss }: SplashScreenProps) {
  const reduced    = useReducedMotion() ?? false;
  const subtitle   = lang === "fr" ? "Le Ludo Algérien"    : "لودو جزائري";
  const loadingTxt = lang === "fr" ? "Chargement en cours" : "جارٍ التحميل";
  const tapTxt     = lang === "fr" ? "Appuyez pour continuer" : "انقر للمتابعة";
  const [showTapPrompt, setShowTapPrompt] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowTapPrompt(true), TAP_PROMPT_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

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
      exit={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}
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
            `}</style>
          )}
          {TITLE.map(({ ch, gold }, i) => (
            <motion.span
              key={i}
              style={{
                fontFamily   : "'Rajdhani', 'Cairo', sans-serif",
                fontWeight   : 700,
                fontSize     : ch === "\u00A0" ? 20 : 72,
                display      : "inline-block",
                color        : gold ? "transparent" : "#F3EEFF",
                background   : gold
                  ? "linear-gradient(170deg, #FFF8DC 0%, #FFE55C 22%, #FFBC00 55%, #FF9500 82%, #C9861A 100%)"
                  : undefined,
                backgroundSize      : gold ? "220% 100%" : undefined,
                WebkitBackgroundClip: gold ? "text" : undefined,
                backgroundClip      : gold ? "text" : undefined,
                textShadow   : gold
                  ? undefined
                  : "0 0 34px rgba(168,130,255,0.40), 0 5px 14px rgba(0,0,0,0.65)",
                letterSpacing: "0.14em",
                filter       : gold
                  ? "drop-shadow(0 3px 16px rgba(255,180,40,0.95)) drop-shadow(0 0 22px rgba(255,220,120,0.5))"
                  : undefined,
                animationName          : gold && !reduced ? "ludoSplashGoldShimmer" : undefined,
                animationDuration      : gold && !reduced ? "3.2s" : undefined,
                animationIterationCount: gold && !reduced ? "infinite" : undefined,
                animationTimingFunction: gold && !reduced ? "ease-in-out" : undefined,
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
              {ch}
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
