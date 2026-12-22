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
// bursts apart violently while the gun retreats behind the pawn.
//
// Render-quality rules (measured at DPR 1/2/3 — the previous build was
// pixelated: key strokes rendered at 0.4–0.7 CSS px and the 0.15→1.0 draw
// scale over will-change layers magnified a small raster):
//   • gun authored BIG (1.10 × 0.50 cells) with strokes ≥1 CSS px at final
//     size on a 390px board — fewer, bolder shapes, no microscopic detail;
//   • NO will-change anywhere in this overlay (it forced tiny layer rasters
//     that then magnified blurry); draw starts at 0.45 scale, not 0.15, so
//     worst-case magnification is ~2.2× and only during emergence;
//   • motion is transform + opacity ONLY, one-shot CSS keyframes keyed by
//     percentage to the named timing constants. No filters/blur, no
//     animated gradients (static gradients only), no rAF/JS loops.
//
// The gun is drawn pointing +X and rotated to the real aim angle; leftward
// aims mirror with scaleY(-1) so the stock never ends up upside-down.
// Strictly no hands/arms/gloves: the pawn appears to pull the gun from
// behind its back. Angry brows live in this same lazy chunk, above the
// attacker pawn, only during the beat.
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
  SHOTGUN_BROWS_AT_MS,
  SHOTGUN_COCK1_AT_MS,
  SHOTGUN_COCK2_AT_MS,
  SHOTGUN_FIRE_AT_MS,
  SHOTGUN_GUN_EXIT_AT_MS,
  SHOTGUN_IMPACT_AT_MS,
  SHOTGUN_SHATTER_AT_MS,
  SHOTGUN_TOTAL_MS,
  type ShotgunRemnant,
  type ShotgunRun,
} from '../../lib/capture-shotgun';

const pct = (ms: number) => `${((ms / SHOTGUN_TOTAL_MS) * 100).toFixed(2)}%`;

// Classic theme palette — mirrors GameBoardScreen CL_SOLID / CL_BORDER / CL_LIGHT.
const CL_SOLID = ['#C31024', '#1542B0', '#E8A800', '#1C6B2E'] as const;
const CL_BORDER = ['#8A0B1E', '#0C3082', '#9C6E00', '#10481C'] as const;
const CL_LIGHT = ['#FAECEE', '#E2ECFF', '#FFF4D8', '#E4F5EA'] as const;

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
.sg-radial { transform-box: fill-box; transform-origin: 0% 50%; animation: sg-radial 220ms cubic-bezier(0.2, 0.8, 0.3, 1) both; animation-delay: ${SHOTGUN_SHATTER_AT_MS}ms; }
@keyframes sg-radial {
  0% { transform: scale(0.35); opacity: 0; }
  14% { opacity: 0.95; }
  100% { transform: scale(1.25); opacity: 0; }
}
.sg-shard { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-shard var(--sg-dur, 420ms) cubic-bezier(0.16, 0.9, 0.3, 1) both; animation-delay: calc(${SHOTGUN_SHATTER_AT_MS}ms + var(--sg-delay, 0ms)); }
@keyframes sg-shard {
  0% { transform: translate(0px, 0px) rotate(0deg) scale(0.7); opacity: 0; }
  10% { transform: translate(calc(var(--sg-dx) * 0.2), calc(var(--sg-dy) * 0.2)) rotate(calc(var(--sg-rot) * 0.2)) scale(1); opacity: 1; }
  32% { transform: translate(calc(var(--sg-dx) * 0.62), calc(var(--sg-dy) * 0.62 - 0.10px)) rotate(calc(var(--sg-rot) * 0.6)) scale(1); opacity: 1; }
  58% { transform: translate(calc(var(--sg-dx) * 0.88), calc(var(--sg-dy) * 0.88 - 0.02px)) rotate(calc(var(--sg-rot) * 0.85)) scale(1); opacity: 0.95; }
  100% { transform: translate(var(--sg-dx), calc(var(--sg-dy) + 0.34px)) rotate(var(--sg-rot)) scale(1); opacity: 0; }
}
`;

// Remnant slam: drops in heavy and bounces twice before settling (330ms).
const SHOTGUN_REMNANT_CSS = `
.sg-remnant { transform-box: fill-box; transform-origin: 50% 85%; animation: sg-remnant 330ms cubic-bezier(0.3, 1.25, 0.5, 1) both; }
@keyframes sg-remnant {
  0% { transform: translateY(-0.05px) scale(1.1, 0.9); }
  28% { transform: translateY(0.012px) scale(0.95, 1.06); }
  52% { transform: translateY(-0.015px) scale(1.03, 0.98); }
  74% { transform: translateY(0px) scale(0.99, 1.01); }
  100% { transform: translateY(0px) scale(1, 1); }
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

// ─── Production beat overlay: draw → brows → تشك تشك → fire → freeze → burst ──
export const ShotgunCaptureFX = memo(function ShotgunCaptureFX({ run }: { run: ShotgunRun }) {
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

  // Angry brows anchor: on the attacker pawn's front-upper body, facing the
  // victim — offset toward the victim and toward the gun's UPPER side (local
  // −Y in the aim frame) so the bars sit above the barrel line, on the
  // pawn, never behind the gun. Group below is rotated to the aim.
  const browX = run.attackerX + ux * 0.08 - px * 0.15;
  const browY = run.attackerY + uy * 0.08 - py * 0.15;

  const pal = victimPalette(run.theme, run.victimPlayer);
  const neonRim = run.theme === 'neon' ? PLAYER_NEONS[(run.attackerPlayer % 4 + 4) % 4] : null;

  const shards: { pts: string; facet: string; dx: string; dy: string; rot: string; dur: string }[] = [
    // large chunks
    { pts: '-0.10,-0.34 0.13,-0.18 0.05,-0.02 -0.13,-0.13', facet: '-0.02,-0.23 0.07,-0.14 0.01,-0.06', dx: '-0.10px', dy: '-0.72px', rot: '-50deg', dur: '460ms' },
    { pts: '0.18,-0.22 0.33,-0.08 0.19,0.03 0.09,-0.08', facet: '0.20,-0.14 0.26,-0.08 0.18,-0.05', dx: '0.62px', dy: '-0.55px', rot: '55deg', dur: '430ms' },
    { pts: '0.30,0.03 0.22,0.20 0.07,0.14 0.09,0.0', facet: '0.20,0.07 0.18,0.14 0.11,0.09', dx: '0.78px', dy: '-0.05px', rot: '80deg', dur: '420ms' },
    { pts: '0.11,0.28 -0.05,0.34 -0.13,0.17 -0.01,0.09', facet: '0.04,0.23 -0.03,0.22 -0.05,0.15', dx: '0.40px', dy: '0.55px', rot: '35deg', dur: '440ms' },
    // small sharp fragments
    { pts: '-0.02,-0.26 0.08,-0.18 0.0,-0.10', facet: '0.01,-0.20 0.045,-0.16 0.0,-0.12', dx: '0.18px', dy: '-0.85px', rot: '15deg', dur: '380ms' },
    { pts: '-0.16,0.23 -0.31,0.11 -0.22,-0.02 -0.09,0.05', facet: '-0.19,0.12 -0.23,0.07 -0.15,0.04', dx: '-0.72px', dy: '0.35px', rot: '-75deg', dur: '430ms' },
    { pts: '-0.27,-0.11 -0.15,-0.27 0.0,-0.20 -0.06,-0.07', facet: '-0.18,-0.16 -0.11,-0.20 -0.08,-0.12', dx: '-0.66px', dy: '-0.42px', rot: '30deg', dur: '410ms' },
    { pts: '0.03,0.29 -0.11,0.18 -0.02,0.07 0.09,0.14', facet: '0.0,0.21 -0.05,0.16 0.03,0.12', dx: '-0.05px', dy: '0.78px', rot: '-30deg', dur: '400ms' },
    { pts: '0.24,-0.02 0.17,0.08 0.10,0.0', facet: '0.19,0.0 0.15,0.04 0.12,0.0', dx: '0.95px', dy: '0.25px', rot: '110deg', dur: '450ms' },
    { pts: '-0.08,0.16 -0.20,0.06 -0.12,-0.04', facet: '-0.12,0.10 -0.16,0.05 -0.11,0.02', dx: '-0.45px', dy: '0.62px', rot: '-100deg', dur: '390ms' },
  ];

  const smokes: { r: number; dx: string; dy: string; delay: string }[] = [
    { r: 0.13, dx: '0.62px', dy: '-0.34px', delay: '0ms' },
    { r: 0.10, dx: '0.85px', dy: '-0.14px', delay: '70ms' },
  ];

  const radialAngles = [18, 78, 138, 198, 258, 318];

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

      {/* Radial impact lines at the shatter instant */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)})`}>
        {radialAngles.map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <g className="sg-radial">
              <polygon points="0.14,-0.020 0.52,-0.005 0.57,0 0.52,0.005 0.14,0.020"
                fill={pal.light} stroke={pal.deep} strokeWidth="0.014" strokeLinejoin="round" />
            </g>
          </g>
        ))}
      </g>

      {/* Shards — violent burst: fast launch, strong rotation, gravity arcs */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)})`}>
        {shards.map((s, i) => (
          <g key={i} className="sg-shard" data-shotgun-shard={i}
            style={{ '--sg-dx': s.dx, '--sg-dy': s.dy, '--sg-rot': s.rot, '--sg-dur': s.dur, '--sg-delay': `${i * 14}ms` } as React.CSSProperties}>
            <polygon points={s.pts} fill={pal.solid} stroke={pal.deep} strokeWidth="0.024" strokeLinejoin="round" />
            <polygon points={s.facet} fill={pal.light} opacity="0.85" />
          </g>
        ))}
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
          bold tapered bars, inner ends jutting down toward the victim
          (classic anger V), dark with a thin light outline for every
          theme/pawn colour. Aim-relative frame on the pawn's upper body. */}
      <g transform={`translate(${browX.toFixed(3)} ${browY.toFixed(3)}) rotate(${angleDeg.toFixed(2)})`}>
        <g className="sg-brows">
          <polygon points="-0.060,-0.215 0.005,-0.205 0.080,-0.030 0.030,-0.045"
            fill="#101216" stroke="rgba(255,255,255,0.9)" strokeWidth="0.014" strokeLinejoin="round" />
          <polygon points="0.005,0.205 -0.060,0.215 0.030,0.045 0.080,0.030"
            fill="#101216" stroke="rgba(255,255,255,0.9)" strokeWidth="0.014" strokeLinejoin="round" />
        </g>
      </g>
    </g>
  );
});

// ─── Broken base remnant — the victim pawn's foot, shattered at the top ──────
// ~0.5 cell wide, jagged cracked top edge, drawn in the victim theme's own
// base language (the same foot/plinth each theme's pawn stands on). Slams
// down with a heavy two-bounce settle at the shatter instant.
export const ShotgunRemnantFX = memo(function ShotgunRemnantFX({ remnant }: { remnant: ShotgunRemnant }) {
  const p = (remnant.victimPlayer % 4 + 4) % 4 as 0 | 1 | 2 | 3;
  const pal = victimPalette(remnant.theme, p);

  // Flattened-octagon points (same formula as the DZ plinth in GameBoardScreen).
  const oct = (cx: number, cy: number, rx: number, ry: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((22.5 + 45 * i) * Math.PI) / 180;
      return `${(cx + rx * Math.cos(a)).toFixed(3)},${(cy + ry * Math.sin(a)).toFixed(3)}`;
    }).join(' ');

  const jaggedBand = '-0.26,0.22 -0.26,0.06 -0.17,0.12 -0.08,0.03 0.01,0.11 0.11,0.02 0.18,0.10 0.26,0.05 0.26,0.22';

  return (
    <g data-shotgun="remnant" transform={`translate(${remnant.x.toFixed(3)} ${remnant.y.toFixed(3)})`} pointerEvents="none" aria-hidden="true">
      <style>{SHOTGUN_REMNANT_CSS}</style>
      <defs>
        <linearGradient id="sg-rem-neon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PLAYER_NEONS[p]} />
          <stop offset="1" stopColor={PLAYER_COLORS[p]} />
        </linearGradient>
        <linearGradient id="sg-rem-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E3C766" />
          <stop offset="1" stopColor={DZ.BORDER_GOLD} />
        </linearGradient>
        <linearGradient id="sg-rem-classic" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.light} />
          <stop offset="35%" stopColor={pal.solid} />
          <stop offset="100%" stopColor={pal.deep} />
        </linearGradient>
      </defs>

      <g className="sg-remnant">
        <ellipse cx="0.02" cy="0.33" rx="0.30" ry="0.070" fill="rgba(0,0,0,0.28)" />

        {remnant.theme === 'classic' && (
          <g strokeLinejoin="round">
            {/* Foot disc */}
            <ellipse cx="0" cy="0.25" rx="0.30" ry="0.095" fill={`url(#sg-rem-classic)`} stroke={pal.deep} strokeWidth="0.020" strokeOpacity="0.75" />
            {/* Broken dome bottom rim */}
            <polygon points={jaggedBand} fill={`url(#sg-rem-classic)`} stroke={pal.deep} strokeWidth="0.020" strokeOpacity="0.80" />
            <ellipse cx="-0.08" cy="0.13" rx="0.09" ry="0.028" fill="#FFFFFF" opacity="0.35" />
          </g>
        )}

        {remnant.theme === 'dz' && (
          <g strokeLinejoin="round">
            {/* Brass plinth: extruded wall + top face */}
            <polygon points={oct(0, 0.235, 0.30, 0.10)} fill={DZ.BORDER_GOLD} fillOpacity="0.45" stroke={DZ.BORDER_DEEP} strokeWidth="0.016" strokeOpacity="0.8" />
            <rect x="-0.30" y="0.16" width="0.60" height="0.075" fill={DZ.BORDER_GOLD} fillOpacity="0.45" />
            <polygon points={oct(0, 0.16, 0.30, 0.10)} fill="url(#sg-rem-brass)" stroke={DZ.BORDER_DEEP} strokeWidth="0.016" strokeOpacity="0.85" />
            <polygon points={oct(0, 0.16, 0.24, 0.076)} fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.010" strokeOpacity="0.45" />
            {/* Broken dome foot stub with gold foot-rim + colour inlay */}
            <polygon points="-0.17,0.16 -0.17,0.05 -0.08,0.10 0,0.03 0.09,0.09 0.17,0.04 0.17,0.16"
              fill={pal.solid} stroke={DZ.BORDER_GOLD} strokeWidth="0.018" strokeOpacity="0.95" />
            <path d="M -0.17,0.115 Q 0,0.175 0.17,0.115" fill="none" stroke={pal.solid} strokeWidth="0.020" strokeLinecap="round" />
          </g>
        )}

        {remnant.theme === 'normal' && (
          <g strokeLinejoin="round">
            {/* White foot */}
            <ellipse cx="0" cy="0.27" rx="0.28" ry="0.080" fill="#FFFFFF" stroke="rgba(0,0,0,0.30)" strokeWidth="0.018" />
            {/* Pin tip stub rising from the foot */}
            <polygon points="-0.11,0.10 -0.04,0.16 0.02,0.08 0.11,0.14 0.07,0.22 0,0.27 -0.08,0.21"
              fill="#FFFFFF" stroke="rgba(0,0,0,0.30)" strokeWidth="0.018" />
            {/* Broken colour half-disc */}
            <path d="M -0.19,0.215 A 0.19,0.19 0 0 1 0.19,0.215 L 0.10,0.215 L 0.04,0.135 L -0.05,0.195 L -0.12,0.125 Z"
              fill={pal.solid} stroke={pal.deep} strokeWidth="0.016" />
          </g>
        )}

        {remnant.theme === 'flag' && (
          <g strokeLinejoin="round">
            {/* Foot */}
            <ellipse cx="0" cy="0.27" rx="0.28" ry="0.080" fill={FLAG.FLAG_WHITE} stroke={FLAG.BORDER_DEEP} strokeWidth="0.018" />
            {/* Pin tip stub in the pawn's own colour */}
            <polygon points="-0.11,0.10 -0.04,0.16 0.02,0.08 0.11,0.14 0.07,0.22 0,0.27 -0.08,0.21"
              fill={pal.solid} stroke={pal.deep} strokeWidth="0.018" />
            {/* Broken disc */}
            <path d="M -0.18,0.22 A 0.18,0.18 0 0 1 0.18,0.22 L 0.06,0.22 L 0,0.12 L -0.07,0.23 Z"
              fill={pal.solid} stroke={pal.deep} strokeWidth="0.016" />
          </g>
        )}

        {remnant.theme === 'neon' && (
          <g strokeLinejoin="round">
            {/* Short pedestal stub with jagged cracked top */}
            <polygon points={jaggedBand} fill="url(#sg-rem-neon)" stroke={PLAYER_NEONS[p]} strokeWidth="0.024" strokeOpacity="0.9" />
            {/* Hex bottom edge */}
            <path d="M -0.30,0.235 L -0.155,0.345 L 0.155,0.345 L 0.30,0.235 L 0.265,0.30 L -0.265,0.30 Z"
              fill="url(#sg-rem-neon)" stroke={PLAYER_NEONS[p]} strokeWidth="0.020" strokeOpacity="0.9" />
            <path d="M -0.24,0.10 L -0.10,0.16" stroke="#FFFFFF" strokeWidth="0.020" opacity="0.55" strokeLinecap="round" />
          </g>
        )}
      </g>
    </g>
  );
});

export default ShotgunCaptureFX;
