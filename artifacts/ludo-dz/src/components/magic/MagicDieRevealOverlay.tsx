// ─── Magic die reveal — premium overlay (Magic Mode step 3) ──────────────────
//
// Plays ONE die reveal above the board when a pawn's move *ends* on a magic
// marker cell. Animation + trigger only: this module never reads or writes game
// rules, movement, turns, audio, themes or marker placement. It is mounted only
// for the life of the sequence and unmounts itself completely afterwards.
//
// Choreography:
//   LIFT    300 ms  the die rises off the marker, scaling to 1.7× the cell,
//                   ease-out, while its separate board shadow spreads.
//   SPIN    600 ms  a two-axis 3D tumble on one deceleration curve, landing
//                   exactly on the face for the pre-picked value (end angles
//                   come from the DiceSpinEnds lookup table).
//   SETTLE  250 ms  1.7 → 1.8 → 1.7 micro-overshoot.
//   HOLD    400 ms  the landed face stays readable.
//   EXIT    200 ms  fade out and shrink back toward the pawn.
// Motion (LIFT+SPIN+SETTLE+EXIT) is ≈1.35 s, the brief's "about 1.3 s"; the
// readable hold is folded in between SETTLE and EXIT.
//
// Performance contract — enforced structurally here:
//   • only `transform` and `opacity` are ever animated (no filter, blur,
//     backdrop-filter, box-shadow, width/height, top/left transitions);
//   • everything runs on the Web Animations API, started once before the first
//     paint — no requestAnimationFrame loop, no React state per frame;
//   • `will-change: transform, opacity` lives in the overlay's own CSS, so it
//     exists only while this component is mounted;
//   • the six faces are lightweight divs with `backface-visibility: hidden`
//     and `transform-style: preserve-3d` — plain circles, no images/assets;
//   • the board shadow is a SEPARATE plain ellipse element whose keyframes
//     touch nothing but opacity and transform (scale);
//   • prefers-reduced-motion: no spin — the landed face fades in, holds, then
//     fades out with the rest.
import { memo, useLayoutEffect, useRef } from "react";
import type { MagicDieKind } from "../../lib/magic/magic-dice";
import {
  MAGIC_DIE_FACE_PALETTE,
  PIP_COORDINATES,
  magicDieFaceTransform,
  type MagicDieFacePalette,
} from "../../lib/magic/magic-die-faces";
import "./magic-die-reveal.css";

// ─── Timeline (ms) ───────────────────────────────────────────────────────────
const LIFT_MS = 300;
const SPIN_MS = 600;
const SETTLE_MS = 250;
const HOLD_MS = 400;
const EXIT_MS = 200;
const SETTLE_DONE_MS = LIFT_MS + SPIN_MS + SETTLE_MS; // 1150
/**
 * play() resolves here — the end of the readable hold, as the exit starts.
 * The next step can await this Promise; today nothing blocks on it.
 */
export const MAGIC_REVEAL_MS = SETTLE_DONE_MS + HOLD_MS; // 1550
/** The overlay's whole mounted lifetime; it is unmounted right after EXIT. */
export const MAGIC_REVEAL_TOTAL_MS = MAGIC_REVEAL_MS + EXIT_MS; // 1750

// ─── Geometry (board units: the board is a 15×15 cell square) ────────────────
/** The lifted die reads at 1.7× a board cell; the settle peaks at 1.8×. */
const LIFTED_CELLS = 1.7;
const SETTLE_PEAK_CELLS = LIFTED_CELLS + 0.1;
/** The die's resting footprint on the marker — 0.6 of a cell. */
const DIE_REST_CELLS = 0.6;
const DIE_SCALE_LIFTED = LIFTED_CELLS / DIE_REST_CELLS; // ≈2.83
const DIE_SCALE_PEAK = SETTLE_PEAK_CELLS / DIE_REST_CELLS; // ≈3.0
/**
 * Clamp margin, in cells, kept between the lifted die and every board edge.
 * At peak scale the cube's circumradius is 1.8 × √3 / 2 ≈ 1.56 cells (the
 * perspective bulge on the near corner stays under 1%), so 1.7 keeps even a
 * corner marker's whole reveal inside the board — nothing is ever clipped.
 */
const EDGE_AIR_CELLS = 1.7;

/**
 * Landing angles per face value: die value → final [rotateX, rotateY], both
 * carrying one to two full turns for the spin. Each pair is the inverse of the
 * face's own placement (magicDieFaceTransform), so the cube finishes with
 * exactly that face towards the camera. Face 3 sits on the cube's BOTTOM and
 * face 4 on its TOP (see magicDieFaceTransform), so 3 lands on a net +90° X
 * turn and 4 on a net −90° — the same pairing as the corner die's FACE_SHOW.
 */
export const DiceSpinEnds = {
  1: [720, 720], // net (  0°,   0°) → 1 front
  2: [720, 630], // net (  0°, 270°) → 2 right
  3: [450, 720], // net ( 90°,   0°) → 3 bottom
  4: [630, 720], // net (270°,   0°) → 4 top
  5: [720, 450], // net (  0°,  90°) → 5 left
  6: [900, 720], // net (180°,   0°) → 6 back
} as const satisfies Record<1 | 2 | 3 | 4 | 5 | 6, readonly [number, number]>;

const EASE_LIFT = "cubic-bezier(0.16, 1, 0.3, 1)"; // ease-out, soft arrival
const EASE_SPIN = "cubic-bezier(0.12, 0.74, 0.18, 1)"; // one decelerating curve
const EASE_EXIT = "cubic-bezier(0.4, 0, 1, 1)";

// ─── Pure helpers ────────────────────────────────────────────────────────────

// Re-exported for API stability — the mint now lives with the marker rules in
// lib/magic/magic-dice so the pure post-move module shares the exact function.
export { rollMagicDieValue } from "../../lib/magic/magic-dice";

/**
 * Where the reveal happens, in board units.
 *   cellX/Y   — centre of the marker cell (the die's mounting point);
 *   anchorX/Y — centre of the lifted die, clamped so the 1.7-cell cube (plus
 *               its rotated corners) can never cross a board edge.
 */
export function computeMagicRevealAnchor(cell: readonly [number, number]): {
  cellX: number;
  cellY: number;
  anchorX: number;
  anchorY: number;
} {
  const cellX = cell[1] + 0.5;
  const cellY = cell[0] + 0.5;
  return {
    cellX,
    cellY,
    anchorX: Math.min(15 - EDGE_AIR_CELLS, Math.max(EDGE_AIR_CELLS, cellX)),
    anchorY: Math.min(15 - EDGE_AIR_CELLS, Math.max(EDGE_AIR_CELLS, cellY)),
  };
}

function translateScale(xPx: number, yPx: number, scale: number): string {
  return `translate3d(${xPx.toFixed(2)}px, ${yPx.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

export interface MagicDieRevealOverlayProps {
  readonly kind: MagicDieKind;
  readonly value: 1 | 2 | 3 | 4 | 5 | 6;
  /** Marker cell, in the board's own [row, column] form. */
  readonly cell: readonly [number, number];
  /** Fired as EXIT starts (~1.55 s): the moment play() resolves for callers. */
  readonly onSettled: () => void;
  /** Fired when the exit has played out: unmount the overlay completely. */
  readonly onDone: () => void;
}

export const MagicDieRevealOverlay = memo(function MagicDieRevealOverlay({
  kind,
  value,
  cell,
  onSettled,
  onDone,
}: MagicDieRevealOverlayProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const dieRef = useRef<HTMLDivElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);

  // Latest callbacks, reachable from the one-shot sequence without re-running
  // it (a re-run would restart the animation).
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const palette = MAGIC_DIE_FACE_PALETTE[kind];
  const { cellX, cellY, anchorX, anchorY } = computeMagicRevealAnchor(cell);
  const [endX, endY] = DiceSpinEnds[value];

  // One layout pass: size the die from the real board, then start the whole
  // sequence BEFORE the first paint (no flash of a resting die). All callbacks
  // are one-shot, so a StrictMode remount only cancels the first pass's
  // animations and replays the sequence exactly once.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const shadow = shadowRef.current;
    const die = dieRef.current;
    const cube = cubeRef.current;
    if (!root || !shadow || !die || !cube) return;

    const boardPx = root.getBoundingClientRect().width || 15;
    const cellPx = boardPx / 15;

    // The die's resting size: one fixed px value, written once as a CSS custom
    // property (all faces derive size and depth from it). Never animated —
    // motion stays on transform/opacity only.
    root.style.setProperty(
      "--magic-die-px",
      `${(cellPx * DIE_REST_CELLS).toFixed(2)}px`,
    );

    // Travel from the marker cell to the clamped lift anchor, in device px.
    const liftX = (anchorX - cellX) * cellPx;
    const liftY = (anchorY - cellY) * cellPx;
    const reduced = prefersReducedMotion();

    const animations: Animation[] = [];
    const timers: number[] = [];
    let finished = false;

    const play = (
      el: Element,
      frames: Keyframe[],
      options: KeyframeAnimationOptions,
    ) => {
      animations.push(el.animate(frames, options));
    };

    // ── LIFT (300 ms): rise from the marker to the anchor, ease-out. The die
    //    fades in over the first 30 % — it stands in for the marker it hides.
    play(
      die,
      [
        { transform: translateScale(0, 0, 1), opacity: 0, offset: 0 },
        {
          transform: translateScale(liftX * 0.12, liftY * 0.12, 1.06),
          opacity: 1,
          offset: 0.3,
        },
        {
          transform: translateScale(liftX, liftY, DIE_SCALE_LIFTED),
          opacity: 1,
          offset: 1,
        },
      ],
      { duration: LIFT_MS, easing: EASE_LIFT, fill: "forwards" },
    );

    // Board shadow — its own ellipse, opacity + scale only.
    play(
      shadow,
      [
        { transform: "scale(1)", opacity: 0.5, offset: 0 },
        { transform: "scale(1.55)", opacity: 0.26, offset: 1 },
      ],
      { duration: LIFT_MS, easing: "ease-out", fill: "forwards" },
    );

    if (reduced) {
      // Reduced motion: no spin, no tumble — the landed face just fades in.
      play(
        cube,
        [
          {
            transform: `rotateX(${endX}deg) rotateY(${endY}deg)`,
            opacity: 0,
            offset: 0,
          },
          {
            transform: `rotateX(${endX}deg) rotateY(${endY}deg)`,
            opacity: 1,
            offset: 1,
          },
        ],
        { duration: LIFT_MS, fill: "forwards" },
      );
    } else {
      // ── SPIN (600 ms): two-axis tumble on one deceleration curve, landing
      //    on the value's face. Intermediate angles tighten toward the
      //    endpoint so the last quarter turn reads as a settle, not a stop.
      play(
        cube,
        [
          { transform: "rotateX(0deg) rotateY(0deg)", offset: 0 },
          {
            transform: `rotateX(${Math.round(endX * 0.36)}deg) rotateY(${Math.round(endY * 0.62)}deg)`,
            offset: 0.34,
          },
          {
            transform: `rotateX(${Math.round(endX * 0.78)}deg) rotateY(${Math.round(endY * 0.93)}deg)`,
            offset: 0.7,
          },
          { transform: `rotateX(${endX}deg) rotateY(${endY}deg)`, offset: 1 },
        ],
        {
          duration: SPIN_MS,
          delay: LIFT_MS,
          easing: EASE_SPIN,
          fill: "forwards",
        },
      );
    }

    // ── SETTLE (250 ms): 1.7 → 1.8 → 1.7. A micro-overshoot, nothing more.
    play(
      die,
      [
        {
          transform: translateScale(liftX, liftY, DIE_SCALE_LIFTED),
          offset: 0,
        },
        {
          transform: translateScale(liftX, liftY, DIE_SCALE_PEAK),
          offset: 0.45,
        },
        {
          transform: translateScale(liftX, liftY, DIE_SCALE_LIFTED),
          offset: 1,
        },
      ],
      {
        duration: SETTLE_MS,
        delay: LIFT_MS + SPIN_MS,
        easing: "ease-in-out",
        fill: "forwards",
      },
    );
    // …then HOLD (400 ms): the landed face simply stays put — no keyframes.

    // play() resolves at EXIT start, once the number has been readable for the
    // full hold. Non-blocking: the game flow never waits on it today.
    timers.push(
      window.setTimeout(() => {
        if (finished) return;
        settledRef.current();
      }, MAGIC_REVEAL_MS),
    );

    // ── EXIT (200 ms): fade out and shrink back toward the pawn.
    play(
      die,
      [
        {
          transform: translateScale(liftX, liftY, DIE_SCALE_LIFTED),
          opacity: 1,
          offset: 0,
        },
        {
          transform: translateScale(liftX * 0.35, liftY * 0.35, 1.15),
          opacity: 0,
          offset: 1,
        },
      ],
      {
        duration: EXIT_MS,
        delay: MAGIC_REVEAL_MS,
        easing: EASE_EXIT,
        fill: "forwards",
      },
    );
    play(
      shadow,
      [
        { transform: "scale(1.55)", opacity: 0.26, offset: 0 },
        { transform: "scale(0.85)", opacity: 0, offset: 1 },
      ],
      {
        duration: EXIT_MS,
        delay: MAGIC_REVEAL_MS,
        easing: "ease-in",
        fill: "forwards",
      },
    );

    // Unmount completely once the exit has played out.
    timers.push(
      window.setTimeout(() => {
        if (finished) return;
        finished = true;
        doneRef.current();
      }, MAGIC_REVEAL_TOTAL_MS),
    );

    return () => {
      finished = true;
      animations.forEach((a) => {
        try {
          a.cancel();
        } catch {
          /* already gone */
        }
      });
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [anchorX, anchorY, cellX, cellY, endX, endY]);

  return (
    <div
      ref={rootRef}
      className="magic-reveal"
      aria-hidden="true"
      data-magic-reveal={kind}
    >
      {/* Soft board shadow — a plain ellipse under the floating die. */}
      <div
        ref={shadowRef}
        className="magic-reveal__shadow"
        style={{
          left: `${(anchorX / 15) * 100}%`,
          top: `${(anchorY / 15) * 100}%`,
        }}
      />

      {/* The lifted die. `left/top` place it statically on the marker cell;
          everything that moves is a transform. */}
      <div
        ref={dieRef}
        className="magic-reveal__die"
        style={{
          left: `${(cellX / 15) * 100}%`,
          top: `${(cellY / 15) * 100}%`,
        }}
      >
        <div ref={cubeRef} className="magic-reveal__cube">
          {([1, 2, 3, 4, 5, 6] as const).map((faceValue) => (
            <MagicRevealFace
              key={faceValue}
              value={faceValue}
              palette={palette}
            />
          ))}
        </div>
      </div>
    </div>
  );
});

/**
 * One cube face: the marker's gradient fill, a static specular sheen, and the
 * shared pip layout drawn as plain circles (same table as the board marker).
 */
const MagicRevealFace = memo(function MagicRevealFace({
  value,
  palette,
}: {
  value: 1 | 2 | 3 | 4 | 5 | 6;
  palette: MagicDieFacePalette;
}) {
  return (
    <div
      className="magic-reveal__face"
      data-magic-face={value}
      style={{
        transform: magicDieFaceTransform(
          value,
          "calc(var(--magic-die-px) / 2)",
        ),
        background: palette.face,
        borderColor: palette.rim,
      }}
    >
      <div
        className="magic-reveal__sheen"
        style={{ background: palette.sheen }}
      />
      <svg
        viewBox="-0.325 -0.325 0.65 0.65"
        className="magic-reveal__pips"
        aria-hidden="true"
      >
        {PIP_COORDINATES[value].map(([cx, cy]) => (
          <circle
            key={`${cx},${cy}`}
            cx={cx}
            cy={cy}
            r="0.043"
            fill={palette.pip}
          />
        ))}
      </svg>
    </div>
  );
});
