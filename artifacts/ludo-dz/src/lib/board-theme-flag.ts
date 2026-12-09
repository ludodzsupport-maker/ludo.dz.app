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

// Four player colours. Order matches the engine and the FR/AR labels
// (ROUGE, BLEU, JAUNE, VERT), so index 3 is the GREEN player — it used to carry
// a violet accent, which contradicted its own "VERT" label. Red and green are
// the flag's own colours; blue and gold are the two harmonious accents.
// Distinct hue + luminance *and* a distinct marker shape per corner (see
// PLAYER_MARKER_SHAPES) keep all four readable for colour-blind players.
export const HOME_COLORS = [
  '#D21034', // P0 (TL) — ROUGE  flag red        (marker: circle)   on ivory 4.99:1
  '#1B4C8C', // P1 (TR) — BLEU   deep navy blue  (marker: diamond)  on ivory 7.84:1
  '#D4A023', // P2 (BR) — JAUNE  warm gold       (marker: triangle) on ivory 2.18:1 (fill only)
  '#006233', // P3 (BL) — VERT   flag green      (marker: square)   on ivory 6.90:1
] as const;

// One shade deeper than each home colour — the tray's outer frame and the
// silhouette edge on pawns. Green and red stay put (they are flag colours);
// the green tray sits on the flag's green half, so it is separated from the
// base by an ivory keyline instead of a darker frame (see FlagHomeBase).
export const HOME_BASE_BORDER = [
  '#A80D29', // red    — deeper red
  '#123766', // blue   — deeper navy
  '#AE7D12', // gold   — deeper gold
  '#004D28', // green  — deeper flag green
] as const;

// Per-player home-column lane (homecol cells) — same 4 flat colours.
export const STRIP_COLORS = HOME_COLORS;

// Directional-arrow ink per player on the start cell (sits on the player fill).
export const ARROW_INKS = [
  '#FFFFFF', // on red    (5.0:1)
  '#FFFFFF', // on blue   (7.6:1)
  '#4A3200', // on gold   (dark ink — gold is a light fill)
  '#FFFFFF', // on green  (6.9:1)
] as const;

// Per-player marker shape id (rendered in home base for color-blind clarity).
// 0=circle, 1=diamond, 2=triangle, 3=square.
export const PLAYER_MARKER_SHAPES = [0, 1, 2, 3] as const;

// Distinct marker ink on the ivory tray inset. Thin strokes on ivory need a
// darker ink than the tray fill, so gold uses its deep ink here while
// HOME_COLORS[2] keeps the brighter gold for solid fills (pawns, lanes).
export const MARKER_INKS = [
  '#D21034', // red   on ivory 4.99:1
  '#1B4C8C', // blue  on ivory 7.84:1
  '#9C6B10', // gold  on ivory 4.26:1  (deep gold ink — 2.18 would be too faint)
  '#006233', // green on ivory 6.90:1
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

// ─── Part A: the flag base layer ─────────────────────────────────────────────
// The board is a square, the flag is 2:3, so the board shows the flag's central
// square. Seam exactly on the vertical centre (x = 7.5 of 15); green on the hoist
// (left) half, white/ivory on the fly (right) half.
export const FLAG_BASE_GREEN = FLAG_GREEN;   // '#006233'  left half
export const FLAG_BASE_WHITE = FLAG_WHITE;   // '#F8F5EE'  right half

// Ivory "shield" behind the full emblem. The emblem is red; red on the flag's
// green half is only 1.38:1, so the emblem sits on a solid ivory disc that
// straddles the seam — the same trick real flag artwork uses. Red on the shield
// measures 4.99:1 (left half) to 5.43:1 (right half).
export const EMBLEM_SHIELD_FILL = FLAG_WHITE;      // '#F8F5EE'
export const EMBLEM_SHIELD_RING = BORDER_ACCENT;   // '#C9A227' thin gold rim
export const EMBLEM_SHIELD_RING_SOFT = 'rgba(3,69,37,0.16)';

// Path cells are tinted with fill-opacity only (no filters), so the flag reads
// through them: #9ABDA7 over the green half, #FBF9F4 over the white half.
export const PATH_CELL_TINT = FLAG_WHITE;
export const PATH_CELL_TINT_OPACITY = 0.62;
// Hairlines must survive the tint — deep green measures 5.43:1 over the tinted
// green half and 10.61:1 over the tinted white half.
export const PATH_CELL_TINT_HAIRLINE = '#034525';

// ─── Part B: framed home trays ──────────────────────────────────────────────
// Thick rounded frame in the player colour, thin ivory/gold keyline, ivory inner
// tray with a soft inset, and an 8-point rosette in each outer corner.
export const TRAY_TRAY_FILL = FLAG_WHITE;              // '#F8F5EE' ivory tray
export const TRAY_TRAY_INSET = 'rgba(3,69,37,0.07)';   // soft inset shading
export const TRAY_KEYLINE = FLAG_WHITE;                // ivory keyline
export const TRAY_KEYLINE_GOLD = BORDER_ACCENT;        // gold accent line
export const TRAY_SLOT_RING = 'rgba(3,69,37,0.34)';    // pawn-slot ring on ivory
export const TRAY_ROSETTE_INK = FLAG_GOLD;             // rosette fill
export const TRAY_SHADOW = 'rgba(1,32,17,0.22)';       // flat ground shadow

// Tile highlight (movable piece) — flat, no blur.
export const HIGHLIGHT_COLORS = [
  'rgba(210, 16, 52, 0.22)',
  'rgba(31, 127, 162, 0.22)',
  'rgba(215, 154, 26, 0.24)',
  'rgba(109, 90, 166, 0.24)',
] as const;
