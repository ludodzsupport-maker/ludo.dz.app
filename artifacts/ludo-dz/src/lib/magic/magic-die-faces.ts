// ─── Magic die faces — shared visual vocabulary ──────────────────────────────
// One source of truth for what a magic die looks like, shared by the two
// surfaces that draw one:
//   • the static board markers (components/magic/MagicDiceLayer.tsx), and
//   • the premium reveal cube (components/magic/MagicDieRevealOverlay.tsx).
// Pips are plain circles laid out on a unit square centred on (0, 0); the
// marker draws them inside its 0.65-unit cell rect and the reveal cube inside
// a unit face, so both read as the very same die. No SVG filters, no images,
// no external assets.
import type { MagicDieKind } from "./magic-dice";

/** Pip layout per face value, in the marker's 0.65-unit cell space. */
export const PIP_COORDINATES = {
  1: [[0, -0.025]],
  2: [
    [-0.17, -0.21],
    [0.17, 0.16],
  ],
  3: [
    [-0.17, -0.21],
    [0, -0.025],
    [0.17, 0.16],
  ],
  4: [
    [-0.17, -0.21],
    [0.17, -0.21],
    [-0.17, 0.16],
    [0.17, 0.16],
  ],
  5: [
    [-0.17, -0.21],
    [0.17, -0.21],
    [0, -0.025],
    [-0.17, 0.16],
    [0.17, 0.16],
  ],
  6: [
    [-0.17, -0.21],
    [0.17, -0.21],
    [-0.17, -0.025],
    [0.17, -0.025],
    [-0.17, 0.16],
    [0.17, 0.16],
  ],
} as const;

/** Pip radius in the same unit space (0.043 on the marker's 0.65-unit face). */
export const MAGIC_DIE_PIP_RADIUS = 0.043 / 0.65;

export interface MagicDieFacePalette {
  /** Cube-face background — the marker's face gradient, restated for CSS. */
  readonly face: string;
  /** A soft specular sheen layered over the gradient (static, no animation). */
  readonly sheen: string;
  readonly pip: string;
  /** Rim colour that keeps each face crisp against the board. */
  readonly rim: string;
  /** Flat colour of the marker face, for callers that need one value. */
  readonly flat: string;
}

/**
 * Ivory for the normal marker, rich red for the red one — exactly the marker
 * palette (see MagicDiceLayer's SVG gradients).
 */
export const MAGIC_DIE_FACE_PALETTE: Record<MagicDieKind, MagicDieFacePalette> =
  {
    normal: {
      face: "linear-gradient(135deg, #fffef5 0%, #f4efd9 58%, #d8d0b6 100%)",
      sheen:
        "radial-gradient(ellipse 72% 56% at 30% 20%, rgba(255,255,255,0.9), rgba(255,255,255,0) 72%)",
      pip: "#334254",
      rim: "#b7ad93",
      flat: "#f4efd9",
    },
    red: {
      face: "linear-gradient(135deg, #ff7078 0%, #e5293d 52%, #a90e28 100%)",
      sheen:
        "radial-gradient(ellipse 72% 56% at 30% 20%, rgba(255,214,208,0.55), rgba(255,214,208,0) 72%)",
      pip: "#fff0e8",
      rim: "#8f1027",
      flat: "#e5293d",
    },
  };

/**
 * Static placement of one cube face, in the cube's own space.
 * Layout: 1-front, 6-back, 2-right, 5-left, 3-bottom, 4-top — the same layout
 * the corner dice cube uses. CSS's y axis points DOWN, so rotateX(-90deg)
 * turns face 3 to the bottom and rotateX(90deg) turns face 4 to the top; any
 * value → landing-angle table (DiceSpinEnds) must follow this layout.
 *
 * `half` is the face-to-centre depth as a CSS length (e.g. '12px' or
 * 'calc(var(--magic-die-px) / 2)'), so the same table serves any cube size.
 */
export function magicDieFaceTransform(value: number, half: string): string {
  switch (value) {
    case 1:
      return `translateZ(${half})`;
    case 6:
      return `rotateY(180deg) translateZ(${half})`;
    case 2:
      return `rotateY(90deg) translateZ(${half})`;
    case 5:
      return `rotateY(-90deg) translateZ(${half})`;
    case 3:
      return `rotateX(-90deg) translateZ(${half})`;
    case 4:
      return `rotateX(90deg) translateZ(${half})`;
    default:
      return "";
  }
}
