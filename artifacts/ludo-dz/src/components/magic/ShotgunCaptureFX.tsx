// ─── Double-canon / البارود surface — lazy capture overlay (Stage 2+3) ───────
// Self-contained, one-shot visual only. Mounted by GameBoardScreen inside the
// board SVG (15×15 board units — the same coordinate system the Spider and
// Switch overlays use) for exactly one capture sequence, under React.lazy +
// Suspense fallback={null}: with the Original capture effect selected this
// module is never even fetched, and nothing here mounts on a resting board.
//
// Production beat (fixed 1320ms, lib/capture-shotgun.ts): the pawn pulls the
// weapon from behind its back, angry brows pop on, aim locks with a tremble,
// the break-action cracks twice ("تشك تشك"), snap 2 is almost the trigger —
// FIRE with a hard recoil, the victim takes a hit-kick + freeze frame, then
// its ENTIRE pawn (head/body AND base) disintegrates into artwork-faithful
// fragments that scatter, settle as static debris, and — only after the
// attacker's final hop has really landed and settled (the `debrisFade`
// prop, event-driven from the hop's onLastHop) — fade out together.
//
// Render-quality rules (measured at DPR 1/2/3 — the previous build was
// pixelated: key strokes rendered at 0.4–0.7 CSS px and the 0.15→1.0 draw
// scale over will-change layers magnified a small raster):
//   • gun authored BIG (1.10 × 0.50 cells) with strokes ≥1 CSS px at final
//     size on a 390px board — fewer, bolder shapes, no microscopic detail;
//   • NO will-change anywhere in this overlay (it forced tiny layer rasters
//     that then magnified blurry); draw starts at 0.45 scale, not 0.15, so
//     worst-case magnification is ~2.2× and only during emergence;
//   • motion is transform + opacity ONLY, one-shot CSS keyframes. No
//     filters/blur, no animated gradients (static gradients only, anchored
//     in pawn-local user space so fragments keep the real pawn's shading),
//     no rAF/JS loops. Settled debris holds its final keyframe: visually
//     static, zero ongoing JS work, until the landing-driven fade.
//
// The gun is drawn pointing +X and rotated to the real aim angle; leftward
// aims mirror with scaleY(-1) so the stock never ends up upside-down.
// Strictly no hands/arms/gloves: the pawn appears to pull the gun from
// behind its back. Angry brows live in this same lazy chunk, above the
// attacker pawn, only during the beat — upright on the pawn (never rotated
// with the weapon) at a per-theme measured anchor, following the pawn's
// aim-tremble/recoil poses.
//
// The classic palette constants below mirror CL_SOLID / CL_BORDER / CL_LIGHT
// in GameBoardScreen.tsx by value (reusing them through an import would pull
// the main board chunk into this lazy chunk); every other theme reads its
// colours from its own board-theme lib file, exactly like the pawns do.

import { memo } from 'react';
import { PLAYER_COLORS, PLAYER_NEONS } from '../../lib/ludo-engine';
import * as DZ from '../../lib/board-theme-dz';
import * as NM from '../../lib/board-theme-normal';
import * as FLAG from '../../lib/board-theme-flag';
import {
  SHOTGUN_AIM_PULSE_AT_MS,
  SHOTGUN_BROWS_AT_MS,
  SHOTGUN_COCK1_AT_MS,
  SHOTGUN_COCK2_AT_MS,
  SHOTGUN_DEBRIS_FADE_MS,
  SHOTGUN_FIRE_AT_MS,
  SHOTGUN_GUN_EXIT_AT_MS,
  SHOTGUN_IMPACT_AT_MS,
  SHOTGUN_SHATTER_AT_MS,
  SHOTGUN_TOTAL_MS,
  type ShotgunRun,
} from '../../lib/capture-shotgun';

const pct = (ms: number) => `${((ms / SHOTGUN_TOTAL_MS) * 100).toFixed(2)}%`;

// Classic theme palette — mirrors GameBoardScreen CL_SOLID / CL_BORDER / CL_LIGHT.
const CL_SOLID = ['#C31024', '#1542B0', '#E8A800', '#1C6B2E'] as const;
const CL_BORDER = ['#8A0B1E', '#0C3082', '#9C6E00', '#10481C'] as const;
const CL_LIGHT = ['#FAECEE', '#E2ECFF', '#FFF4D8', '#E4F5EA'] as const;

// Local copy of GameBoardScreen's shadeColor (hex lighten/darken by percent) —
// used only to mirror the real pawn gradients' stop colours on fragments.
function shade(hex: string, percent: number): string {
  const num = parseInt(hex.slice(1), 16);
  const amt = Math.round(2.55 * percent);
  const r = Math.max(0, Math.min(255, (num >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00ff) + amt));
  const b = Math.max(0, Math.min(255, (num & 0x0000ff) + amt));
  return `#${(0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1)}`;
}

interface VictimPalette { solid: string; deep: string; light: string }

function victimPalette(theme: ShotgunRun['theme'], player: number): VictimPalette {
  const p = (player % 4 + 4) % 4 as 0 | 1 | 2 | 3;
  switch (theme) {
    case 'classic':
      return { solid: CL_SOLID[p], deep: CL_BORDER[p], light: CL_LIGHT[p] };
    case 'dz':
      return { solid: DZ.HOME_COLORS[p], deep: DZ.PLAYER_LANE_KEYLINE_COLORS[p], light: DZ.PLAYER_LANE_HIGHLIGHT_COLORS[p] };
    case 'normal':
      return { solid: NM.HOME_COLORS[p], deep: NM.HOME_BASE_BORDER[p], light: '#FFFFFF' };
    case 'flag':
      return { solid: FLAG.HOME_COLORS[p], deep: FLAG.HOME_BASE_BORDER[p], light: FLAG.FLAG_WHITE };
    default: // neon
      return { solid: PLAYER_NEONS[p], deep: PLAYER_COLORS[p], light: '#FFFFFF' };
  }
}

// ─── One-shot CSS for the whole beat (1320ms timeline, % from constants) ──────
// .sg-draw runs in BOARD units (outside the gun's own scale group): origin at
// the stock butt so the gun grows out of the pawn's back and swings around
// the grip point. No will-change anywhere (see header — raster sharpness).
const SHOTGUN_CSS = `
.sg-draw { transform-box: fill-box; transform-origin: 0% 50%; animation: sg-draw ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-draw {
  0% { transform: translate(-0.16px, 0px) rotate(16deg) scale(0.45); opacity: 0; animation-timing-function: cubic-bezier(0.45, 0.05, 0.55, 0.95); }
  7.6% { opacity: 1; }
  ${pct(280)} { transform: translate(0.02px, 0px) rotate(-3.5deg) scale(1.04); opacity: 1; animation-timing-function: cubic-bezier(0.34, 1, 0.64, 1); }
  ${pct(380)} { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  ${pct(SHOTGUN_COCK1_AT_MS)} { transform: translate(-0.02px, 0px) rotate(-1.8deg) scale(1); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS + 40)} { transform: translate(0px, 0px) rotate(0deg) scale(1); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK2_AT_MS)} { transform: translate(-0.02px, 0px) rotate(-1.8deg) scale(1); }
  ${pct(SHOTGUN_FIRE_AT_MS - 20)} { transform: translate(0px, 0px) rotate(-1deg) scale(1); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: translate(-0.14px, 0px) rotate(-3.2deg) scale(1); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 70)} { transform: translate(-0.07px, 0px) rotate(-1.3deg) scale(1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 150)} { transform: translate(-0.035px, 0px) rotate(-0.5deg) scale(1); }
  ${pct(SHOTGUN_GUN_EXIT_AT_MS)} { transform: translate(-0.03px, 0px) rotate(-0.3deg) scale(1); opacity: 1; animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_GUN_EXIT_AT_MS + 140)} { transform: translate(-0.20px, 0px) rotate(8deg) scale(0.55); opacity: 1; }
  100% { transform: translate(-0.36px, 0px) rotate(16deg) scale(0.4); opacity: 0; }
}
.sg-barrels { transform-box: fill-box; transform-origin: 0% 66%; animation: sg-barrels ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-barrels {
  0%, ${pct(SHOTGUN_COCK1_AT_MS - 20)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.5, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS)} { transform: rotate(16deg); }
  ${pct(SHOTGUN_COCK1_AT_MS + 20)} { transform: rotate(16deg); animation-timing-function: cubic-bezier(0.4, 0, 0.8, 0.6); }
  ${pct(SHOTGUN_COCK1_AT_MS + 60)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.5, 0.5, 1); }
  ${pct(SHOTGUN_COCK2_AT_MS)} { transform: rotate(16deg); }
  ${pct(SHOTGUN_COCK2_AT_MS + 30)} { transform: rotate(16deg); animation-timing-function: cubic-bezier(0.4, 0, 0.8, 0.6); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: rotate(-2.5deg); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 60)} { transform: rotate(0.8deg); }
  ${pct(SHOTGUN_FIRE_AT_MS + 110)} { transform: rotate(0deg); }
  100% { transform: rotate(0deg); }
}
.sg-hammer { transform-box: fill-box; transform-origin: 50% 100%; animation: sg-hammer ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-hammer {
  0%, ${pct(SHOTGUN_COCK1_AT_MS - 40)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS - 20)} { transform: rotate(-12deg); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS)} { transform: rotate(-42deg); }
  ${pct(SHOTGUN_COCK1_AT_MS + 60)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK2_AT_MS)} { transform: rotate(-42deg); }
  ${pct(SHOTGUN_FIRE_AT_MS - 10)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: rotate(16deg); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 40)} { transform: rotate(0deg); }
  100% { transform: rotate(0deg); }
}
.sg-brows { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-brows ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-brows {
  0%, ${pct(SHOTGUN_BROWS_AT_MS)} { transform: scale(0.3) rotate(-3deg); opacity: 0; animation-timing-function: cubic-bezier(0.3, 1.6, 0.5, 1); }
  ${pct(SHOTGUN_BROWS_AT_MS + 30)} { transform: scale(1.22) rotate(1.6deg); opacity: 1; }
  ${pct(SHOTGUN_BROWS_AT_MS + 60)} { transform: scale(1) rotate(0deg); opacity: 1; }
  ${pct(SHOTGUN_COCK1_AT_MS + 40)} { transform: scale(1) rotate(1deg); opacity: 1; }
  ${pct(SHOTGUN_COCK2_AT_MS)} { transform: scale(1) rotate(-1deg); opacity: 1; }
  ${pct(SHOTGUN_FIRE_AT_MS + 140)} { transform: scale(1) rotate(0deg); opacity: 1; animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_FIRE_AT_MS + 180)} { transform: scale(0.35) rotate(-2deg); opacity: 0; }
  100% { transform: scale(0.35) rotate(-2deg); opacity: 0; }
}
.sg-brow-aim { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-brow-aim 280ms linear both; animation-delay: ${SHOTGUN_AIM_PULSE_AT_MS}ms; }
@keyframes sg-brow-aim {
  0% { transform: translate(0px, 0px) scale(1, 1); }
  22% { transform: translate(0.008px, -0.006px) scale(1.012, 0.995); }
  45% { transform: translate(-0.007px, 0.004px) scale(0.998, 1.008); }
  68% { transform: translate(0.006px, 0.002px) scale(1.01, 1); }
  100% { transform: translate(0px, 0px) scale(1, 1); }
}
.sg-brow-recoil { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-brow-recoil 320ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: ${SHOTGUN_FIRE_AT_MS}ms; }
@keyframes sg-brow-recoil {
  0% { transform: translate(0px, 0px) scale(1, 1); }
  16% { transform: translate(var(--sg-kx, 0px), var(--sg-ky, 0px)) scale(0.93, 1.06); }
  42% { transform: translate(calc(var(--sg-kx, 0px) * 0.45), calc(var(--sg-ky, 0px) * 0.45)) scale(1.03, 0.98); }
  70% { transform: translate(calc(var(--sg-kx, 0px) * 0.12), calc(var(--sg-ky, 0px) * 0.12)) scale(1, 1); }
  100% { transform: translate(0px, 0px) scale(1, 1); }
}
.sg-muzzle { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-muzzle ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-muzzle {
  0%, ${pct(SHOTGUN_FIRE_AT_MS)} { transform: scale(0.35); opacity: 0; animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 20)} { transform: scale(1.45); opacity: 1; }
  ${pct(SHOTGUN_FIRE_AT_MS + 60)} { transform: scale(1.65); opacity: 0.95; }
  ${pct(SHOTGUN_FIRE_AT_MS + 150)} { transform: scale(1.8); opacity: 0; }
  100% { transform: scale(1.8); opacity: 0; }
}
.sg-smoke { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-smoke 430ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: calc(${SHOTGUN_FIRE_AT_MS}ms + var(--sg-delay, 0ms)); }
@keyframes sg-smoke {
  0% { transform: translate(0px, 0px) scale(0.55); opacity: 0; }
  18% { opacity: 0.5; }
  100% { transform: translate(var(--sg-sdx), var(--sg-sdy)) scale(1.9); opacity: 0; }
}
.sg-tracer { transform-box: fill-box; transform-origin: 0% 50%; animation: sg-tracer ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-tracer {
  0%, ${pct(SHOTGUN_FIRE_AT_MS)} { transform: scaleX(0); opacity: 0; animation-timing-function: cubic-bezier(0.2, 0.7, 0.3, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 30)} { transform: scaleX(1); opacity: 1; }
  ${pct(SHOTGUN_FIRE_AT_MS + 50)} { transform: scaleX(1); opacity: 0.95; }
  ${pct(SHOTGUN_SHATTER_AT_MS)} { transform: scaleX(1); opacity: 0; }
  100% { transform: scaleX(1); opacity: 0; }
}
.sg-impact { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-impact ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-impact {
  0%, ${pct(SHOTGUN_IMPACT_AT_MS)} { transform: scale(0.45) rotate(0deg); opacity: 0; animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1); }
  ${pct(SHOTGUN_IMPACT_AT_MS + 20)} { transform: scale(1.15) rotate(6deg); opacity: 1; }
  ${pct(SHOTGUN_SHATTER_AT_MS - 15)} { transform: scale(1.02) rotate(9deg); opacity: 1; }
  ${pct(SHOTGUN_SHATTER_AT_MS)} { transform: scale(1.3) rotate(10deg); opacity: 0; }
  100% { transform: scale(1.3) rotate(10deg); opacity: 0; }
}
.sg-crack { animation: sg-crack ${SHOTGUN_TOTAL_MS}ms linear both; }
@keyframes sg-crack {
  0%, ${pct(SHOTGUN_IMPACT_AT_MS)} { opacity: 0; }
  ${pct(SHOTGUN_SHATTER_AT_MS - 12)} { opacity: 0.95; }
  ${pct(SHOTGUN_SHATTER_AT_MS)} { opacity: 0.9; }
  ${pct(SHOTGUN_SHATTER_AT_MS + 35)} { opacity: 0; }
  100% { opacity: 0; }
}
.sg-frag { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-frag var(--sg-dur, 520ms) cubic-bezier(0.17, 0.84, 0.35, 1) both; animation-delay: ${SHOTGUN_SHATTER_AT_MS}ms; }
@keyframes sg-frag {
  0% { transform: translate(0px, 0px) rotate(0deg); opacity: 0; }
  6% { transform: translate(calc(var(--sg-dx) * 0.07), calc(var(--sg-dy) * 0.07 - var(--sg-arc, 0.12px) * 0.35)) rotate(calc(var(--sg-rot) * 0.07)); opacity: 1; }
  36% { transform: translate(calc(var(--sg-dx) * 0.68), calc(var(--sg-dy) * 0.68 - var(--sg-arc, 0.12px))) rotate(calc(var(--sg-rot) * 0.65)); opacity: 1; }
  72% { transform: translate(calc(var(--sg-dx) * 0.96), calc(var(--sg-dy) * 0.96 + var(--sg-arc, 0.12px) * 0.18)) rotate(calc(var(--sg-rot) * 0.92)); opacity: 1; }
  100% { transform: translate(var(--sg-dx), calc(var(--sg-dy) + 0.05px)) rotate(var(--sg-rot)); opacity: 1; }
}
.sg-debris-fade { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-debris-fade ${SHOTGUN_DEBRIS_FADE_MS}ms ease-out both; }
@keyframes sg-debris-fade {
  0% { transform: translate(0px, 0px) scale(1); opacity: 1; }
  100% { transform: translate(0px, 0.035px) scale(0.92); opacity: 0; }
}
`;

// ─── The cinematic double-barrel coach gun (pointing +X, stock below) ────────
// Local art spans x −0.815…0.905 (length ≈1.72) and y −0.27…0.35 (height
// ≈0.62). Rendered at scale(0.64, 0.82): ≈1.10 × 0.51 cells — bold and crisp
// at pawn-carried size. Fewer, bolder shapes; every stroke ≥ ~1 CSS px at
// final size on a 390px board. Static gradients only; nothing animated here
// except the barrel/hammer groups' transforms (see SHOTGUN_CSS).
function ShotgunArtwork({ neonRim }: { neonRim: string | null }) {
  const ink = '#0A0C11';
  return (
    <g stroke={ink} strokeLinejoin="round" strokeLinecap="round">
      {/* Walnut stock — comb, butt, empty pistol grip (no hands, ever) */}
      <path
        d="M -0.80,-0.05 C -0.63,-0.015 -0.40,0.005 -0.22,0.03 L -0.17,0.15 C -0.20,0.27 -0.29,0.34 -0.42,0.35 C -0.35,0.25 -0.37,0.19 -0.46,0.17 L -0.67,0.29 C -0.75,0.30 -0.80,0.23 -0.81,0.13 L -0.815,0.01 Z"
        fill="url(#sg-wood)" strokeWidth="0.075"
      />
      {/* Walnut grain — two clean strokes + a comb rim highlight */}
      <path d="M -0.72,0.10 C -0.60,0.16 -0.48,0.20 -0.34,0.22" fill="none" stroke="#4A2A12" strokeWidth="0.024" opacity="0.55" strokeLinecap="round" />
      <path d="M -0.70,0.20 C -0.58,0.24 -0.46,0.26 -0.36,0.27" fill="none" stroke="#4A2A12" strokeWidth="0.024" opacity="0.45" strokeLinecap="round" />
      <path d="M -0.78,-0.025 C -0.62,0.008 -0.42,0.02 -0.25,0.042" fill="none" stroke="#E8B27A" strokeWidth="0.030" opacity="0.85" strokeLinecap="round" />
      {/* Butt plate */}
      <path d="M -0.795,0.015 L -0.805,0.13 C -0.81,0.21 -0.76,0.275 -0.685,0.275 L -0.675,0.245 C -0.73,0.235 -0.755,0.19 -0.75,0.12 L -0.74,0.02 Z"
        fill="#1C2028" strokeWidth="0.040" />
      {/* Exposed hammers (the cocking read) */}
      <g className="sg-hammer">
        <rect x="-0.355" y="-0.26" width="0.085" height="0.12" rx="0.03" fill="url(#sg-steel-hi)" strokeWidth="0.045" transform="rotate(14 -0.31 -0.17)" />
        <rect x="-0.23" y="-0.25" width="0.085" height="0.12" rx="0.03" fill="url(#sg-steel-hi)" strokeWidth="0.045" transform="rotate(14 -0.19 -0.17)" />
      </g>
      {/* Trigger guard + trigger (parts of the gun only) */}
      <path d="M -0.26,0.15 C -0.24,0.27 -0.09,0.29 -0.03,0.18" fill="none" strokeWidth="0.045" />
      <path d="M -0.16,0.17 C -0.15,0.21 -0.13,0.24 -0.10,0.26" fill="none" strokeWidth="0.040" />
      {/* Polished receiver — break-action block, engraved line, hinge pin */}
      <rect x="-0.37" y="-0.175" width="0.35" height="0.34" rx="0.06" fill="url(#sg-steel-hi)" strokeWidth="0.075" />
      <path d="M -0.34,-0.085 L -0.07,-0.085" stroke="#2E3646" strokeWidth="0.028" opacity="0.8" strokeLinecap="round" />
      <path d="M -0.34,0.085 L -0.16,0.085" stroke="#2E3646" strokeWidth="0.024" opacity="0.55" strokeLinecap="round" />
      <circle cx="-0.055" cy="0.055" r="0.052" fill="#232936" strokeWidth="0.036" />
      <circle cx="-0.055" cy="0.055" r="0.020" fill="#D7DEEA" stroke="none" />
      {/* Barrel pair + fore-end — pivots on the hinge during the cock beats.
          Bright top highlight + dark under-shade are STATIC rects. */}
      <g className="sg-barrels">
        <rect x="-0.03" y="-0.158" width="0.90" height="0.112" rx="0.040" fill="url(#sg-steel)" strokeWidth="0.065" />
        <rect x="-0.03" y="-0.030" width="0.90" height="0.112" rx="0.040" fill="url(#sg-steel)" strokeWidth="0.065" />
        <path d="M -0.01,-0.044 L 0.78,-0.044" stroke="#2E3646" strokeWidth="0.026" />
        <rect x="0.02" y="-0.140" width="0.72" height="0.038" rx="0.019" fill="#FFFFFF" stroke="none" opacity="0.9" />
        <rect x="0.02" y="-0.016" width="0.72" height="0.026" rx="0.013" fill="#EDF2FA" stroke="none" opacity="0.55" />
        <rect x="0.02" y="0.058" width="0.80" height="0.028" rx="0.014" fill="#39414F" stroke="none" opacity="0.45" />
        {/* Muzzle face + twin bores */}
        <ellipse cx="0.862" cy="-0.038" rx="0.042" ry="0.126" fill="#39414F" strokeWidth="0.040" />
        <circle cx="0.792" cy="-0.102" r="0.042" fill={ink} strokeWidth="0.024" />
        <circle cx="0.792" cy="0.026" r="0.042" fill={ink} strokeWidth="0.024" />
        {/* Brass bead sight */}
        <circle cx="0.72" cy="-0.20" r="0.040" fill="#E8C168" strokeWidth="0.032" />
        {/* Walnut fore-end clamping the barrels from below */}
        <rect x="0.04" y="0.082" width="0.40" height="0.11" rx="0.05" fill="url(#sg-wood)" strokeWidth="0.065" />
        <path d="M 0.10,0.112 L 0.40,0.112" stroke="#3A2110" strokeWidth="0.024" opacity="0.6" strokeLinecap="round" />
      </g>
      {/* Neon theme only: one flat faint rim stroke, no glow/filter. */}
      {neonRim && (
        <g fill="none" stroke={neonRim} strokeWidth="0.040" opacity="0.55" pointerEvents="none">
          <path d="M -0.02,-0.158 L 0.78,-0.158" />
          <path d="M -0.80,-0.05 C -0.63,-0.015 -0.40,0.005 -0.22,0.03" />
        </g>
      )}
    </g>
  );
}

// ─── Angry brows — per-theme measured anchors ─────────────────────────────────
// Brows belong to the PAWN, not the gun: upright in board space (never
// rotated/mirrored with the aim), anchored on each theme's real head/upper
// body (pawn-local cells, stack scale 1 — multiplied by the attacker's
// rendered stack scale at render):
//   neon    — upper hex face above the crosshair (hex centre 0,0; top vertex
//             −0.325, antenna higher at −0.497 stays clear of the bars)
//   classic — upper dome (centre (0,−0.06) r0.275; chord at y=−0.15 is ±0.26)
//   dz      — onion-dome belly below the gold belt (belt y=−0.214; belly is
//             widest ±0.31 around y≈−0.10, tapering spike/finial above clear)
//   normal  — on the coloured disc inside the white pin head (disc centre
//             (0,−0.12) r0.19; bars at y=−0.19 sit inside the disc chord ±0.17)
//   flag    — on the white emblem disc (centre (0,−0.12) r0.165; bars in its
//             upper field, above the red crescent/star, chord ±0.15)
interface BrowAnchor { x: number; y: number; hw: number; th: number; gap: number; drop: number }
const BROW_ANCHORS: Record<ShotgunRun['theme'], BrowAnchor> = {
  neon:    { x: 0, y: -0.175, hw: 0.135, th: 0.048, gap: 0.018, drop: 0.036 },
  classic: { x: 0, y: -0.195, hw: 0.140, th: 0.054, gap: 0.020, drop: 0.040 },
  dz:      { x: 0, y: -0.185, hw: 0.122, th: 0.050, gap: 0.018, drop: 0.036 },
  normal:  { x: 0, y: -0.212, hw: 0.110, th: 0.047, gap: 0.017, drop: 0.034 },
  flag:    { x: 0, y: -0.215, hw: 0.098, th: 0.043, gap: 0.016, drop: 0.032 },
};

// Two tapered bars, inner ends jutting down (the anger V). Left bar points are
// authored; the right bar is the exact mirror.
function browPolygons(a: BrowAnchor): [string, string] {
  const { hw, th, gap, drop } = a;
  const f = (n: number) => n.toFixed(3);
  const left = [
    [-hw, -drop - th * 0.18],
    [-gap, drop - th * 0.10],
    [-gap, drop + th * 0.52],
    [-hw, -drop + th * 0.72],
  ];
  const right = left.map(([x, y]) => [-x, y]).reverse();
  const fmt = (pts: number[][]) => pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
  return [fmt(left), fmt(right)];
}

// ─── Victim fragmentation — artwork-faithful pieces ───────────────────────────
// Each theme's fragments are authored in pawn-local coordinates (cell centre
// origin, exactly like PawnToken's art) so that together, at offset 0, they
// re-draw the victim pawn's silhouette in its own colours/gradients — the
// pawn breaks INTO these pieces instead of vanishing. Gradients are
// userSpaceOnUse (pawn-local), so every fragment shades as part of the one
// original pawn. 9–12 fragments per theme; velocities arc outward and
// settle (+0.05px gravity sag in the keyframe) as static debris.
interface FragSpec {
  d: string;
  fill: string;
  stroke?: string; sw?: number; so?: number;
  facetD?: string; facetFill?: string; facetStroke?: string; facetSW?: number; facetOpacity?: number;
  cx: number; cy: number; // approx centroid (pawn-local) — board-edge clamp only
  dx: number; dy: number; rot: number; dur: number; arc: number; // settled offset (cells), rotation (deg)
  emblem?: boolean; // Flag only: render the red crescent+star at the disc centre
}

const f3 = (n: number) => n.toFixed(3);
const P = (pts: readonly (readonly [number, number])[]): string =>
  pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${f3(x)},${f3(y)}`).join(' ') + ' Z';
const arcPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): [number, number][] => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + (a1 - a0) * (i / n)) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
};
// Annular sector of a circle (angles in degrees, y-down): outer arc a0→a1,
// inner arc back a1→a0.
const sectorPath = (cx: number, cy: number, r: number, rIn: number, a0: number, a1: number): string => {
  const n = Math.max(3, Math.round(Math.abs(a1 - a0) / 15));
  return P([...arcPts(cx, cy, r, r, a0, a1, n), ...arcPts(cx, cy, rIn, rIn, a1, a0, n)]);
};
const star8Pts = (cx: number, cy: number, rO: number, rI: number): [number, number][] => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? rO : rI;
    const a = ((i * 22.5 - 90) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
};
const star5Pts = (cx: number, cy: number, rO: number, rI: number): [number, number][] => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rO : rI;
    const a = ((-90 + i * 36) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
};
// Algerian crescent outline in emblem units (Rc = 1): outer arc out, inner
// arc back — same construction as FlagEmblem (horns at ±30°).
function crescentD(): string {
  const t = (30 * Math.PI) / 180;
  const ax = Math.cos(-t), ay = Math.sin(-t);
  const bx = Math.cos(t), by = Math.sin(t);
  return `M ${f3(ax)},${f3(ay)} A 1 1 0 1 0 ${f3(bx)},${f3(by)} A 0.8 0.8 0 1 1 ${f3(ax)},${f3(ay)} Z`;
}

function neonFragments(pal: VictimPalette): FragSpec[] {
  const fill = 'url(#sg-frag-neon)';
  const stroke = pal.solid; // == PLAYER_NEONS[victimPlayer] for the neon theme
  const sw = 0.024;
  const base = { fill, stroke, sw, so: 0.95 };
  return [
    // centre core (drawn first; ring pieces overlap its edges with crack strokes)
    { ...base, d: P([[-0.10,-0.06],[0.10,-0.06],[0.12,0.05],[0.02,0.14],[-0.12,0.08],[-0.13,-0.02]]),
      facetD: P([[-0.045,-0.035],[0.045,-0.035],[0.045,0.035],[-0.045,0.035]]), facetFill: 'rgba(255,255,255,0.30)',
      cx: 0, cy: 0.01, dx: -0.08, dy: 0.52, rot: 22, dur: 560, arc: 0.05 },
    // top wedge
    { ...base, d: P([[0,-0.325],[0.281,-0.163],[0.10,-0.06],[-0.10,-0.06],[-0.281,-0.163]]),
      cx: 0, cy: -0.17, dx: 0.02, dy: -0.72, rot: -14, dur: 540, arc: 0.20 },
    // upper right
    { ...base, d: P([[0.281,-0.163],[0.281,0.163],[0.12,0.05],[0.10,-0.06]]),
      cx: 0.20, cy: -0.01, dx: 0.66, dy: -0.42, rot: 55, dur: 520, arc: 0.14 },
    // lower right
    { ...base, d: P([[0.281,0.163],[0,0.325],[0.02,0.14],[0.12,0.05]]),
      cx: 0.16, cy: 0.17, dx: 0.72, dy: 0.06, rot: 80, dur: 500, arc: 0.04 },
    // bottom
    { ...base, d: P([[0,0.325],[-0.281,0.163],[-0.12,0.08],[0.02,0.14]]),
      cx: -0.10, cy: 0.20, dx: 0.16, dy: 0.60, rot: 30, dur: 540, arc: 0.03 },
    // lower left
    { ...base, d: P([[-0.281,0.163],[-0.281,-0.163],[-0.13,-0.02],[-0.12,0.08]]),
      cx: -0.20, cy: 0.01, dx: -0.70, dy: 0.28, rot: -72, dur: 510, arc: 0.06 },
    // upper left (with the real pawn's white edge-light streak as facet)
    { ...base, d: P([[-0.281,-0.163],[0,-0.325],[-0.10,-0.06],[-0.13,-0.02]]),
      facetD: P([[-0.135,-0.078],[-0.011,-0.286],[-0.045,-0.285],[-0.165,-0.10]]), facetFill: 'rgba(255,255,255,0.55)',
      cx: -0.16, cy: -0.17, dx: -0.62, dy: -0.50, rot: -42, dur: 530, arc: 0.18 },
    // antenna shaft + signal dot (the hex's own crown pieces)
    { d: P([[-0.011,-0.497],[0.011,-0.497],[0.011,-0.318],[-0.011,-0.318]]), fill: stroke,
      cx: 0, cy: -0.41, dx: 0.14, dy: -0.88, rot: 68, dur: 480, arc: 0.16 },
    { d: P(star8Pts(0, -0.497, 0.030, 0.030)), fill: stroke,
      cx: 0, cy: -0.497, dx: 0.34, dy: -1.02, rot: 140, dur: 460, arc: 0.14 },
  ];
}

function classicFragments(pal: VictimPalette): FragSpec[] {
  const fill = 'url(#sg-frag-classic)';
  const base = { fill, stroke: pal.deep, sw: 0.022, so: 0.9 };
  const cx0 = 0, cy0 = -0.06, r = 0.275;
  const sectors: [number, number, number, number, number, number][] = [
    // a0, a1, dx, dy, rot, dur  (mid-angle outward velocities)
    [-120, -60, 0.00, -0.70, -8, 550],
    [-60, 0, 0.58, -0.38, 48, 520],
    [0, 60, 0.70, 0.14, 72, 500],
    [60, 90, 0.42, 0.52, 40, 515],
    [90, 120, -0.30, 0.58, -34, 525],
    [120, 180, -0.68, 0.16, -66, 505],
    [180, 240, -0.55, -0.40, -44, 530],
  ];
  const frags: FragSpec[] = [
    // centre core first (sectors overlap its rim; crack strokes read on top)
    { ...base, d: P(arcPts(cx0, cy0, 0.16, 0.16, -90, 270, 12)),
      facetD: P([[-0.07,-0.16],[-0.02,-0.13],[-0.05,-0.09]]), facetFill: 'rgba(255,255,255,0.40)',
      cx: 0, cy: -0.06, dx: -0.06, dy: 0.55, rot: 14, dur: 560, arc: 0.05 },
  ];
  for (const [a0, a1, dx, dy, rot, dur] of sectors) {
    const mid = (((a0 + a1) / 2) * Math.PI) / 180;
    frags.push({
      ...base, d: sectorPath(cx0, cy0, r, 0.12, a0, a1),
      cx: cx0 + 0.20 * Math.cos(mid), cy: cy0 + 0.20 * Math.sin(mid),
      dx, dy, rot, dur, arc: 0.10,
    });
  }
  // Foot base — two halves of the real base ellipse (cy 0.19, rx 0.30, ry 0.10)
  const baseFill = 'url(#sg-frag-clbase)';
  frags.push(
    { d: P([...arcPts(0, 0.19, 0.30, 0.10, 90, 270, 10)]), fill: baseFill, stroke: pal.deep, sw: 0.018, so: 0.7,
      cx: -0.16, cy: 0.19, dx: -0.58, dy: 0.34, rot: -16, dur: 545, arc: 0.03 },
    { d: P([...arcPts(0, 0.19, 0.30, 0.10, -90, 90, 10)]), fill: baseFill, stroke: pal.deep, sw: 0.018, so: 0.7,
      cx: 0.16, cy: 0.19, dx: 0.58, dy: 0.34, rot: 16, dur: 545, arc: 0.03 },
  );
  return frags;
}

function dzFragments(_pal: VictimPalette): FragSpec[] {
  const gold = DZ.BORDER_GOLD;
  const fill = 'url(#sg-frag-dz)';
  const base = { fill, stroke: gold, sw: 0.020, so: 0.9 };
  const T: [number, number] = [0, -0.376], TR1: [number, number] = [0.09, -0.30], TR2: [number, number] = [0.1815, -0.214],
    TR3: [number, number] = [0.30, -0.12], TR4: [number, number] = [0.313, -0.02], BR: [number, number] = [0.26, 0.05],
    BtmR: [number, number] = [0.1705, 0.0913], BtmL: [number, number] = [-0.1705, 0.0913], BL: [number, number] = [-0.26, 0.05],
    TL4: [number, number] = [-0.313, -0.02], TL3: [number, number] = [-0.30, -0.12], TL2: [number, number] = [-0.1815, -0.214],
    TL1: [number, number] = [-0.09, -0.30];
  const JT: [number, number] = [0, -0.23], JL: [number, number] = [-0.15, -0.09], JR: [number, number] = [0.15, -0.09],
    JB: [number, number] = [-0.09, 0.06], JB2: [number, number] = [0.09, 0.06];
  const oct = (cx: number, cy: number, rx: number, ry: number): [number, number][] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((22.5 + 45 * i) * Math.PI) / 180;
      return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as [number, number];
    });
  const octTop = oct(0, 0.14, 0.305, 0.105); // angles 22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5
  return [
    // dome centre (carries the real pawn's gold belt + facet diamond as facets)
    { ...base, d: P([[-0.06,-0.24],[0.06,-0.24],JR,[0.13,0.03],JB2,JB,[-0.13,0.03],JL]),
      facetD: 'M -0.15,-0.214 A 0.15 0.032 0 0 0 0.15,-0.214 M 0,-0.235 L 0.045,-0.14 L 0,-0.045 L -0.045,-0.14 Z',
      facetStroke: gold, facetSW: 0.026, facetFill: 'none',
      cx: 0, cy: -0.08, dx: 0.08, dy: 0.58, rot: 16, dur: 565, arc: 0.05 },
    // spike + bellies + lower quarters (outline points mirror dzDomePath)
    { ...base, d: P([T, TR1, [0.06,-0.24], JT, [-0.06,-0.24], TL1]),
      cx: 0, cy: -0.29, dx: 0.04, dy: -0.78, rot: -18, dur: 520, arc: 0.20 },
    { ...base, d: P([TR1, TR2, TR3, JR, [0.06,-0.24]]),
      cx: 0.17, cy: -0.19, dx: 0.62, dy: -0.50, rot: 48, dur: 515, arc: 0.17 },
    { ...base, d: P([TR3, TR4, BR, [0.13,0.03], JR]),
      cx: 0.23, cy: -0.04, dx: 0.78, dy: -0.06, rot: 72, dur: 500, arc: 0.08 },
    { ...base, d: P([BR, BtmR, JB2, [0.13,0.03]]),
      cx: 0.17, cy: 0.06, dx: 0.55, dy: 0.44, rot: 52, dur: 530, arc: 0.04 },
    { ...base, d: P([BtmL, BL, [-0.13,0.03], JB]),
      cx: -0.17, cy: 0.06, dx: -0.52, dy: 0.46, rot: -44, dur: 525, arc: 0.04 },
    { ...base, d: P([BL, TL4, TL3, JL, [-0.13,0.03]]),
      cx: -0.23, cy: -0.04, dx: -0.78, dy: -0.10, rot: -68, dur: 505, arc: 0.08 },
    { ...base, d: P([TL3, TL2, TL1, [-0.06,-0.24], JL]),
      cx: -0.17, cy: -0.19, dx: -0.62, dy: -0.48, rot: -38, dur: 515, arc: 0.17 },
    // eight-point star finial — pops off the spike
    { d: P(star8Pts(0, -0.451, 0.075, 0.030)), fill: gold, stroke: shade(gold, -18), sw: 0.010,
      cx: 0, cy: -0.451, dx: -0.28, dy: -0.88, rot: -115, dur: 475, arc: 0.18 },
    // gold foot rim under the dome
    { d: P([...arcPts(0, 0.0913, 0.1705, 0.030, 0, 180, 10), ...arcPts(0, 0.095, 0.155, 0.012, 180, 360, 10)]),
      fill: shade(gold, -18), stroke: gold, sw: 0.014,
      cx: 0, cy: 0.10, dx: 0.30, dy: 0.56, rot: 28, dur: 550, arc: 0.03 },
    // brass plinth — top face split in two; right piece carries the front wall
    { d: P([[0, octTop[1][1]], octTop[2], octTop[3], octTop[4], octTop[5], [0, octTop[5][1]]]),
      fill: 'url(#sg-frag-brass)', stroke: DZ.BORDER_DEEP, sw: 0.016, so: 0.85,
      cx: -0.16, cy: 0.15, dx: -0.62, dy: 0.30, rot: -18, dur: 555, arc: 0.03 },
    { d: P([[0, octTop[6][1]], octTop[6], octTop[7], octTop[0], octTop[1], [0, octTop[1][1]]]),
      fill: 'url(#sg-frag-brass)', stroke: DZ.BORDER_DEEP, sw: 0.016, so: 0.85,
      facetD: P([octTop[2], octTop[1], [octTop[1][0], octTop[1][1] + 0.055], [octTop[2][0], octTop[2][1] + 0.055]]),
      facetFill: 'url(#sg-frag-brasswall)',
      cx: 0.16, cy: 0.17, dx: 0.62, dy: 0.32, rot: 18, dur: 555, arc: 0.03 },
  ];
}

// Normal / Flag pin fragments: white (Normal) or player-colour (Flag) pin
// ring + tapers + tip around the head disc; the disc itself breaks into its
// own 4 sectors (player colour on Normal, white field on Flag — the Flag
// centre piece additionally carries the red crescent+star emblem).
function pinFragments(theme: 'normal' | 'flag', pal: VictimPalette): FragSpec[] {
  const HCY = -0.12, HR2 = 0.28;
  const isFlag = theme === 'flag';
  const bodyFill = isFlag ? pal.solid : '#FFFFFF';
  const bodyStroke = isFlag ? pal.deep : 'rgba(0,0,0,0.40)';
  const discR = isFlag ? 0.165 : 0.19;
  const discFill = isFlag ? FLAG.FLAG_WHITE : pal.solid;
  const tangentY = 0.050, tangentX = 0.222;
  const frags: FragSpec[] = [];
  // Pin ring sectors (outer head r0.28 → disc edge), tangent to the tip lines
  const ringSectors: [number, number, number, number, number, number][] = [
    // a0 a1 dx dy rot dur
    [-142.6, -55, -0.55, -0.55, -50, 525],
    [-55, 37.4, 0.62, -0.44, 48, 520],
    [142.6, 217.4, -0.74, 0.02, -78, 505],
  ];
  for (const [a0, a1, dx, dy, rot, dur] of ringSectors) {
    const mid = (((a0 + a1) / 2) * Math.PI) / 180;
    frags.push({
      d: sectorPath(0, HCY, HR2, discR - 0.004, a0, a1),
      fill: bodyFill, stroke: bodyStroke, sw: isFlag ? 0.020 : 0.024, so: isFlag ? 0.9 : 1,
      cx: 0.235 * Math.cos(mid), cy: HCY + 0.235 * Math.sin(mid),
      dx, dy, rot, dur, arc: 0.16,
    });
  }
  // Tapers + tip (the pin's pointed tail, in three pieces)
  frags.push(
    { d: P([[-tangentX, tangentY], [-0.07, 0.16], [0, 0.10], [-0.10, 0.06]]), fill: bodyFill, stroke: bodyStroke, sw: isFlag ? 0.020 : 0.024, so: isFlag ? 0.9 : 1,
      cx: -0.13, cy: 0.09, dx: -0.52, dy: 0.48, rot: -38, dur: 535, arc: 0.05 },
    { d: P([[tangentX, tangentY], [0.10, 0.06], [0, 0.10], [0.07, 0.16]]), fill: bodyFill, stroke: bodyStroke, sw: isFlag ? 0.020 : 0.024, so: isFlag ? 0.9 : 1,
      cx: 0.13, cy: 0.09, dx: 0.52, dy: 0.48, rot: 38, dur: 535, arc: 0.05 },
    { d: P([[-0.07, 0.16], [0.07, 0.16], [0, 0.34]]), fill: bodyFill, stroke: bodyStroke, sw: isFlag ? 0.020 : 0.024, so: isFlag ? 0.9 : 1,
      cx: 0, cy: 0.21, dx: 0.03, dy: 0.66, rot: 6, dur: 510, arc: 0.02 },
  );
  // Head disc sectors
  const discSectors: [number, number, number, number, number, number][] = [
    [-170, -60, -0.45, -0.52, -28, 530],
    [-60, 50, 0.38, -0.66, 34, 520],
    [50, 140, 0.62, 0.24, 62, 510],
    [140, 190, -0.36, 0.50, -48, 540],
  ];
  for (const [a0, a1, dx, dy, rot, dur] of discSectors) {
    const mid = (((a0 + a1) / 2) * Math.PI) / 180;
    frags.push({
      d: sectorPath(0, HCY, discR, 0.03, a0, a1),
      fill: discFill, stroke: isFlag ? 'rgba(0,77,38,0.30)' : pal.deep, sw: 0.022, so: isFlag ? 1 : 0.9,
      cx: 0.11 * Math.cos(mid), cy: HCY + 0.11 * Math.sin(mid),
      dx, dy, rot, dur, arc: 0.14,
    });
  }
  if (isFlag) {
    // Emblem fragment: crescent + star at the disc centre (0.005,-0.13), Rc 0.125
    frags.push({
      d: '', fill: 'none', emblem: true,
      cx: 0.005, cy: -0.13, dx: -0.10, dy: -0.62, rot: -30, dur: 515, arc: 0.15,
    });
  }
  return frags;
}

function buildFragments(run: ShotgunRun, pal: VictimPalette): FragSpec[] {
  let frags: FragSpec[];
  switch (run.theme) {
    case 'classic': frags = classicFragments(pal); break;
    case 'dz': frags = dzFragments(pal); break;
    case 'normal': frags = pinFragments('normal', pal); break;
    case 'flag': frags = pinFragments('flag', pal); break;
    default: frags = neonFragments(pal);
  }
  // Board-edge safety: clamp each fragment's settled CENTRE inside the board
  // (offsets are pawn-local; the group scales by victimScale).
  const s = run.victimScale ?? 1;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  for (const f of frags) {
    const wx = clamp(run.victimX + (f.cx + f.dx) * s, 0.16, 14.84);
    const wy = clamp(run.victimY + (f.cy + f.dy) * s, 0.16, 14.84);
    f.dx += (wx - (run.victimX + (f.cx + f.dx) * s)) / s;
    f.dy += (wy - (run.victimY + (f.cy + f.dy) * s)) / s;
  }
  return frags;
}

// ─── Production beat overlay: draw → brows → تشك تشك → fire → freeze → burst ──
export const ShotgunCaptureFX = memo(function ShotgunCaptureFX({ run, debrisFade }: { run: ShotgunRun; debrisFade: boolean }) {
  const dx = run.victimX - run.attackerX;
  const dy = run.victimY - run.attackerY;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const mirror = Math.abs(angleDeg) > 90;
  const ms = mirror ? -1 : 1;
  const px = -uy;
  const py = ux;

  // Shouldered carry at the new size: centre sits slightly BEHIND the pawn
  // centre on the aim axis, so the receiver/fore-end overlap the pawn's back
  // half, the stock butt ends behind the back, and the muzzle stops ~0.18
  // cell short of an adjacent victim. Clamp keeps settled pose + draw tuck
  // inside the board at edges.
  const GUN_SX = 0.64;
  const GUN_SY = 0.82;
  const extX = Math.abs(ux) * 0.70 + Math.abs(px) * 0.30;
  const extY = Math.abs(uy) * 0.70 + Math.abs(py) * 0.30;
  let cx = run.attackerX - ux * 0.08;
  let cy = run.attackerY - uy * 0.08;
  cx = Math.min(14.97 - extX, Math.max(extX + 0.02, cx));
  cy = Math.min(14.97 - extY, Math.max(extY + 0.02, cy));

  // Muzzle tip in board space (gun-local (0.90, -0.038), mirror applied).
  const ma = 0.90 * GUN_SX;
  const mb = ms * GUN_SY * -0.038;
  const muzzleX = cx + ma * ux - mb * uy;
  const muzzleY = cy + ma * uy + mb * ux;
  const tracerLen = Math.max(0.12, Math.hypot(run.victimX - muzzleX, run.victimY - muzzleY) - 0.08);
  const tracerAngle = (Math.atan2(run.victimY - muzzleY, run.victimX - muzzleX) * 180) / Math.PI;

  // Angry brows — per-theme anchor on the PAWN (upright in board space, never
  // rotated with the gun), scaled by the attacker's rendered stack scale and
  // carried through its aim/recoil poses by the follow groups below (same
  // keyframe values + kick vector as the pawn's own pose CSS; the pawn's
  // ±1–7% pose scaling about its centre moves the brow anchor by <0.5px, so
  // fill-box-origin playback tracks the rendered pawn exactly where it
  // matters — position — with no origin ambiguity).
  const atkScale = run.attackerScale ?? 1;
  const browA = BROW_ANCHORS[run.theme];
  const browCX = run.attackerX + browA.x * atkScale;
  const browCY = run.attackerY + browA.y * atkScale;
  const [browL, browR] = browPolygons(browA);
  const kickX = (-ux * 0.085).toFixed(3) + 'px';
  const kickY = (-uy * 0.085).toFixed(3) + 'px';

  const pal = victimPalette(run.theme, run.victimPlayer);
  const vp = (run.victimPlayer % 4 + 4) % 4;
  const neonRim = run.theme === 'neon' ? PLAYER_NEONS[(run.attackerPlayer % 4 + 4) % 4] : null;
  const fragments = buildFragments(run, pal);
  const victimScale = run.victimScale ?? 1;

  const smokes: { r: number; dx: string; dy: string; delay: string }[] = [
    { r: 0.13, dx: '0.62px', dy: '-0.34px', delay: '0ms' },
    { r: 0.10, dx: '0.85px', dy: '-0.14px', delay: '70ms' },
  ];

  return (
    <g data-shotgun="run" pointerEvents="none" aria-hidden="true">
      <style>{SHOTGUN_CSS}</style>
      <defs>
        <linearGradient id="sg-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F2F6FC" />
          <stop offset="0.45" stopColor="#B9C4D8" />
          <stop offset="1" stopColor="#5E6B82" />
        </linearGradient>
        <linearGradient id="sg-steel-hi" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBFDFF" />
          <stop offset="0.5" stopColor="#DCE5F2" />
          <stop offset="1" stopColor="#93A2BC" />
        </linearGradient>
        <linearGradient id="sg-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D98E4C" />
          <stop offset="1" stopColor="#7A421C" />
        </linearGradient>
        {/* Fragment gradients — userSpaceOnUse in pawn-local coords so the
            pieces shade as one pawn (stops mirror the real pawn gradients). */}
        {run.theme === 'neon' && (
          <linearGradient id="sg-frag-neon" gradientUnits="userSpaceOnUse" x1="-0.28" y1="-0.33" x2="0.28" y2="0.33">
            <stop offset="0" stopColor={PLAYER_NEONS[vp]} />
            <stop offset="0.55" stopColor={PLAYER_COLORS[vp]} />
            <stop offset="1" stopColor={shade(PLAYER_NEONS[vp], -28)} />
          </linearGradient>
        )}
        {run.theme === 'classic' && (
          <>
            <radialGradient id="sg-frag-classic" gradientUnits="userSpaceOnUse" cx="-0.02" cy="-0.16" r="0.42">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="0.23" stopColor={shade(pal.solid, 22)} stopOpacity="1" />
              <stop offset="0.48" stopColor={pal.solid} />
              <stop offset="0.92" stopColor={shade(pal.solid, -42)} />
            </radialGradient>
            <linearGradient id="sg-frag-clbase" gradientUnits="userSpaceOnUse" x1="-0.30" y1="0.09" x2="0.30" y2="0.29">
              <stop offset="0" stopColor={shade(pal.solid, 24)} />
              <stop offset="0.42" stopColor={pal.solid} />
              <stop offset="1" stopColor={shade(pal.solid, -52)} />
            </linearGradient>
          </>
        )}
        {run.theme === 'dz' && (
          <>
            <radialGradient id="sg-frag-dz" gradientUnits="userSpaceOnUse" cx="-0.04" cy="-0.20" r="0.46">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
              <stop offset="0.26" stopColor={shade(pal.solid, 18)} />
              <stop offset="0.55" stopColor={pal.solid} />
              <stop offset="1" stopColor={shade(pal.solid, -30)} />
            </radialGradient>
            <linearGradient id="sg-frag-brass" gradientUnits="userSpaceOnUse" x1="-0.30" y1="0.04" x2="0.30" y2="0.25">
              <stop offset="0" stopColor="#FBEBB8" />
              <stop offset="0.45" stopColor={DZ.BORDER_GOLD} />
              <stop offset="1" stopColor={shade(DZ.BORDER_GOLD, -26)} />
            </linearGradient>
            <linearGradient id="sg-frag-brasswall" gradientUnits="userSpaceOnUse" x1="0" y1="0.22" x2="0" y2="0.30">
              <stop offset="0" stopColor={shade(DZ.BORDER_GOLD, -30)} />
              <stop offset="1" stopColor={shade(DZ.BORDER_GOLD, -58)} />
            </linearGradient>
          </>
        )}
      </defs>

      {/* Tracer — world space, from the muzzle toward the victim */}
      <g transform={`translate(${muzzleX.toFixed(3)} ${muzzleY.toFixed(3)}) rotate(${tracerAngle.toFixed(2)})`}>
        <g className="sg-tracer">
          <rect x="0" y="-0.065" width={tracerLen.toFixed(3)} height="0.13" rx="0.065" fill={pal.deep} opacity="0.65" />
          <rect x="0" y="-0.035" width={tracerLen.toFixed(3)} height="0.07" rx="0.035" fill="#FFFFFF" opacity="0.95" />
        </g>
      </g>

      {/* Impact star — the hit instant on the victim, held through the freeze */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)})`}>
        <g className="sg-impact">
          <polygon points="0,-0.36 0.075,-0.095 0.32,-0.17 0.14,-0.02 0.28,0.15 0.045,0.085 0.11,0.34 -0.03,0.13 -0.26,0.23 -0.13,0.02 -0.32,-0.085 -0.085,-0.065"
            fill={pal.light} stroke={pal.deep} strokeWidth="0.024" strokeLinejoin="round" />
          <circle cx="0" cy="0" r="0.06" fill="#FFFFFF" />
        </g>
      </g>

      {/* Crack cue — a restrained fracture web blooms over the frozen victim
          during IMPACT→SHATTER, then the fragments take over. */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)}) scale(${victimScale})`} pointerEvents="none">
        <g className="sg-crack" fill="none" stroke={pal.deep} strokeWidth="0.020" strokeLinecap="round" strokeLinejoin="round">
          <path d="M -0.02,-0.05 L 0.06,-0.16 L 0.03,-0.25 L 0.12,-0.33" />
          <path d="M 0.03,0.02 L 0.18,-0.03 L 0.27,-0.01" />
          <path d="M -0.03,0.04 L -0.16,0.13 L -0.24,0.12" />
          <path d="M 0.0,0.08 L -0.04,0.20 L 0.02,0.29" />
        </g>
      </g>

      {/* Complete disintegration — the victim's whole pawn (head/body AND
          base) breaks into artwork-faithful fragments at the shatter
          instant: together they first re-draw the pawn, then arc outward
          and settle as static debris that remains until the attacker's
          landing-driven fade (`debrisFade`). */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)}) scale(${victimScale})`}>
        <g className={debrisFade ? 'sg-debris-fade' : undefined} data-shotgun-fragments={debrisFade ? 'fading' : 'settled'}>
          {fragments.map((f, i) => (
            <g key={i} className="sg-frag" data-shotgun-frag={i}
              style={{
                '--sg-dx': `${f.dx.toFixed(3)}px`, '--sg-dy': `${f.dy.toFixed(3)}px`,
                '--sg-rot': `${f.rot}deg`, '--sg-dur': `${f.dur}ms`, '--sg-arc': `${f.arc.toFixed(2)}px`,
              } as React.CSSProperties}>
              {f.d && (
                <path d={f.d} fill={f.fill} stroke={f.stroke} strokeWidth={f.sw} strokeOpacity={f.so} strokeLinejoin="round" />
              )}
              {f.facetD && f.facetStroke && (
                <path d={f.facetD} fill={f.facetFill ?? 'none'} stroke={f.facetStroke} strokeWidth={f.facetSW} strokeLinejoin="round" strokeLinecap="round" />
              )}
              {f.facetD && !f.facetStroke && f.facetFill && (
                <path d={f.facetD} fill={f.facetFill} opacity={f.facetOpacity ?? 1} strokeLinejoin="round" />
              )}
              {f.emblem && (
                <g transform="translate(0.005 -0.13) scale(0.125)">
                  <path d={crescentD()} fill={FLAG.FLAG_RED} strokeLinejoin="round" />
                  <path d={P(star5Pts(0.4, 0, 0.5, 0.191))} fill={FLAG.FLAG_RED} strokeLinejoin="round" />
                </g>
              )}
            </g>
          ))}
        </g>
      </g>

      {/* The gun — shouldered on the pawn. Placement (translate/rotate/mirror)
          → draw timeline (board units) → carried sizing → artwork.
          Smoke lives outside the draw group so it stays at the fired muzzle
          point while the gun recoils/exits; the muzzle star rides the gun. */}
      <g transform={`translate(${cx.toFixed(3)} ${cy.toFixed(3)}) rotate(${angleDeg.toFixed(2)}) scale(1 ${ms})`}>
        <g className="sg-draw">
          <g transform={`scale(${GUN_SX} ${GUN_SY})`}>
            <ShotgunArtwork neonRim={neonRim} />
            {/* Big sharp twin muzzle star, recoiling with the gun */}
            <g transform="translate(0.90 -0.038)">
              <g className="sg-muzzle">
                <polygon points="0,-0.36 0.08,-0.08 0.36,0 0.08,0.08 0,0.36 -0.08,0.08 -0.36,0 -0.08,-0.08"
                  fill="#FFD76A" stroke="#8A5A00" strokeWidth="0.032" strokeLinejoin="round" />
                <circle cx="0" cy="0" r="0.075" fill="#FFFFFF" />
              </g>
            </g>
          </g>
        </g>
        <g transform={`scale(${GUN_SX} ${GUN_SY})`}>
          {smokes.map((s, i) => (
            <g key={i} transform="translate(0.96 -0.038)">
              <circle className="sg-smoke" cx="0" cy="0" r={s.r} fill="#EDEFF2" stroke="none"
                style={{ '--sg-delay': s.delay, '--sg-sdx': s.dx, '--sg-sdy': s.dy } as React.CSSProperties} />
            </g>
          ))}
        </g>
      </g>

      {/* Angry brows — rendered LAST (above the gun) so they always read:
          thick tapered bars, inner ends jutting down (classic anger V),
          dark with a thin light outline for every pawn colour. Upright on
          the pawn at its per-theme anchor; the two follow groups replay the
          pawn's aim-tremble (360ms) and recoil (620ms) poses about the pawn
          centre so the brows ride every move the pawn makes. */}
      <g transform={`translate(${browCX.toFixed(3)} ${browCY.toFixed(3)}) scale(${atkScale})`}>
        <g className="sg-brow-aim">
          <g className="sg-brow-recoil" style={{ '--sg-kx': kickX, '--sg-ky': kickY } as React.CSSProperties}>
            <g className="sg-brows">
              <polygon points={browL} fill="#101216" stroke="rgba(255,255,255,0.92)" strokeWidth={browA.th * 0.28} strokeLinejoin="round" />
              <polygon points={browR} fill="#101216" stroke="rgba(255,255,255,0.92)" strokeWidth={browA.th * 0.28} strokeLinejoin="round" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
});

export default ShotgunCaptureFX;
