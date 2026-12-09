// ─── Flag board theme — premium Algerian-flag look (static, flat, SVG-only) ──
// Algerian flag identity: deep green felt, warm white path, red crescent/star.
// Calm and refined: no gradients, no filters, no blur, no animations.
// Player index → corner mapping matches the engine (classifyCell in
// GameBoardScreen.tsx): 0=TL, 1=TR, 2=BR, 3=BL. Engine order/corners unchanged.

export const FLAG_GREEN = '#006233';
export const FLAG_RED = '#D21034';
export const FLAG_WHITE = '#F8F5EE';
export const FLAG_GOLD = '#C9A227';

// Board felt / frame
export const BOARD_BG = '#075C34'; // deep flag green felt
export const PATH_BG = '#F8F5EE'; // warm off-white path cells
export const PATH_HAIRLINE = 'rgba(0, 77, 38, 0.20)'; // subtle green hairline
export const BORDER_DEEP = '#034525'; // deep green outer frame
export const BORDER_ACCENT = '#C9A227'; // thin muted gold accent line

// Four player colors (distinct hue + luminance; corners also carry distinct
// marker shapes in the home base for color-blind clarity). Chosen from the
// flag palette + harmonious accents.
export const HOME_COLORS = [
  '#D21034', // P0 (TL) — flag red        (marker: circle)
  '#1F7FA2', // P1 (TR) — deep teal blue  (marker: diamond)
  '#D79A1A', // P2 (BR) — amber gold      (marker: triangle)
  '#6D5AA6', // P3 (BL) — violet accent   (marker: square)
] as const;

// One shade deeper than each home colour — white home-base inset border.
export const HOME_BASE_BORDER = [
  '#A80D29', // red
  '#16627E', // teal
  '#B07A10', // amber
  '#53427F', // violet
] as const;

// Per-player home-column lane (homecol cells) — same 4 flat colours.
export const STRIP_COLORS = HOME_COLORS;

// Directional-arrow ink per player on the start cell.
export const ARROW_INKS = [
  '#FFFFFF', // on red
  '#FFFFFF', // on teal
  '#5A3E00', // on amber (dark for contrast)
  '#FFFFFF', // on violet
] as const;

// Per-player marker shape id (rendered in home base for color-blind clarity).
// 0=circle, 1=diamond, 2=triangle, 3=square.
export const PLAYER_MARKER_SHAPES = [0, 1, 2, 3] as const;

// Distinct marker fill on the home-base white inset (reads against white).
export const MARKER_INKS = [
  '#D21034',
  '#1F7FA2',
  '#B07A10',
  '#6D5AA6',
] as const;

// ─── Dice-card tokens (same structure as Normal) ────────────────────────────
// Two-tone flat card: deep green outer frame, warm white inner panel.
export const DICE_FRAME = '#0A5A32'; // deep green frame
export const DICE_PANEL = '#F8F5EE'; // warm white panel
export const DICE_INK = '#1F4A2E';   // deep green pips / label ink

// Safe-star / center motif colors
export const STAR_RED = '#D21034';
export const STAR_GREEN = '#006233';
export const CENTER_BG = '#F8F5EE'; // white center field
export const CENTER_RING = '#034525'; // deep green ring

// Tile highlight (movable piece) — flat, no blur.
export const HIGHLIGHT_COLORS = [
  'rgba(210, 16, 52, 0.22)',
  'rgba(31, 127, 162, 0.22)',
  'rgba(215, 154, 26, 0.24)',
  'rgba(109, 90, 166, 0.24)',
] as const;
