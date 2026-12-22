// ─── Double-canon / البارود surface — lazy capture overlay (Stage 2+3) ───────
// Self-contained, one-shot visual only. Mounted by GameBoardScreen inside the
// board SVG (15×15 board units — the same coordinate system the Spider and
// Switch overlays use) for exactly one capture sequence, under React.lazy +
// Suspense fallback={null}: with the Original capture effect selected this
// module is never even fetched, and nothing here mounts on a resting board.
//
// Cinematic choreography (fixed 1500ms beat, see lib/capture-shotgun.ts):
// the gun is PAWN-SCALED (≈0.82 cell long, ≈0.39 high — real pawn footprints
// measure 0.55–0.65 cell wide) and shouldered against the attacker's back,
// overlapping its rear half so it reads as carried. It emerges from behind
// the pawn's back (small, tucked, drooped) and swings to the aim side with
// an overshoot settle, holds aim, breaks open twice ("تشك تشك" — barrel
// group cracking on its hinge pin, hammers flicking), fires with recoil +
// muzzle star + tracer + soft smoke, the victim freezes ~80ms on the impact
// frame, then shatters into arcing shards while the broken-base remnant
// settles with a tiny bounce; finally the gun slides/scales back behind the
// pawn (the draw-out mirrored) before the final hop.
//
// The gun is drawn pointing +X and rotated to the real aim angle; when the
// aim points leftward (|angle| > 90°) the placement mirrors with scaleY(-1)
// so the walnut stock never ends up upside-down. Strictly no hands/arms/
// gloves: the gun is a prop the pawn appears to pull from behind its back.
//
// Motion contract: transform + opacity ONLY (one-shot CSS keyframes; the
// gun timeline is percentage-keyed off the named constants in
// lib/capture-shotgun.ts so visuals and pipeline timers cannot drift).
// No SVG filters, no blur, no animated gradients, no box-shadow animation,
// no rAF / JS frame loops, no per-frame React state.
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
  SHOTGUN_AIM_HOLD_END_MS,
  SHOTGUN_COCK1_AT_MS,
  SHOTGUN_COCK2_AT_MS,
  SHOTGUN_COCK_END_MS,
  SHOTGUN_FIRE_AT_MS,
  SHOTGUN_GUN_EXIT_AT_MS,
  SHOTGUN_SHARD_MS,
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

// ─── One-shot CSS for the whole beat ──────────────────────────────────────────
// Percentages are derived from the named constants (1500ms timeline).
// .sg-draw runs in BOARD units (it sits outside the gun's own scale group):
// translate px = cells, origin at the stock butt (left edge, fill-box) so the
// gun grows out of the pawn's back and swings around the grip point.
const SHOTGUN_CSS = `
.sg-draw { transform-box: fill-box; transform-origin: 0% 50%; animation: sg-draw ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-draw {
  0% { transform: translate(-0.12px, 0px) rotate(15deg) scale(0.15); opacity: 0; animation-timing-function: cubic-bezier(0.45, 0.05, 0.55, 0.95); }
  6% { opacity: 1; }
  24% { transform: translate(0.02px, 0px) rotate(-3.5deg) scale(1.05); opacity: 1; animation-timing-function: cubic-bezier(0.34, 1, 0.64, 1); }
  ${pct(440)} { transform: translate(0px, 0px) rotate(0deg) scale(1); opacity: 1; }
  ${pct(SHOTGUN_AIM_HOLD_END_MS)} { transform: translate(0px, 0px) rotate(0deg) scale(1); animation-timing-function: cubic-bezier(0.3, 1.6, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS)} { transform: translate(-0.015px, 0px) rotate(-1.6deg) scale(1); }
  ${pct(SHOTGUN_COCK1_AT_MS + 60)} { transform: translate(0px, 0px) rotate(0deg) scale(1); animation-timing-function: cubic-bezier(0.3, 1.6, 0.5, 1); }
  ${pct(SHOTGUN_COCK2_AT_MS)} { transform: translate(-0.015px, 0px) rotate(-1.6deg) scale(1); }
  ${pct(SHOTGUN_COCK_END_MS + 40)} { transform: translate(0px, 0px) rotate(0deg) scale(1); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_FIRE_AT_MS - 10)} { transform: translate(0px, 0px) rotate(-0.8deg) scale(1); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: translate(-0.11px, 0px) rotate(-2.6deg) scale(1); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 90)} { transform: translate(-0.055px, 0px) rotate(-1.1deg) scale(1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 190)} { transform: translate(-0.03px, 0px) rotate(-0.4deg) scale(1); }
  ${pct(SHOTGUN_GUN_EXIT_AT_MS)} { transform: translate(-0.028px, 0px) rotate(-0.3deg) scale(1); opacity: 1; animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_GUN_EXIT_AT_MS + 130)} { transform: translate(-0.16px, 0px) rotate(7deg) scale(0.5); opacity: 1; }
  100% { transform: translate(-0.30px, 0px) rotate(15deg) scale(0.13); opacity: 0; }
}
.sg-barrels { transform-box: fill-box; transform-origin: 0% 68%; animation: sg-barrels ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform; }
@keyframes sg-barrels {
  0%, ${pct(SHOTGUN_AIM_HOLD_END_MS)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.5, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS)} { transform: rotate(15deg); }
  ${pct(SHOTGUN_COCK1_AT_MS + 40)} { transform: rotate(15deg); animation-timing-function: cubic-bezier(0.4, 0, 0.8, 0.6); }
  ${pct(SHOTGUN_COCK1_AT_MS + 70)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.5, 0.5, 1); }
  ${pct(SHOTGUN_COCK2_AT_MS)} { transform: rotate(15deg); }
  ${pct(SHOTGUN_COCK2_AT_MS + 30)} { transform: rotate(15deg); animation-timing-function: cubic-bezier(0.4, 0, 0.8, 0.6); }
  ${pct(SHOTGUN_COCK_END_MS + 40)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_FIRE_AT_MS - 10)} { transform: rotate(0deg); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: rotate(-2deg); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 60)} { transform: rotate(0.8deg); }
  ${pct(SHOTGUN_FIRE_AT_MS + 120)} { transform: rotate(0deg); }
  100% { transform: rotate(0deg); }
}
.sg-hammer { transform-box: fill-box; transform-origin: 50% 100%; animation: sg-hammer ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform; }
@keyframes sg-hammer {
  0%, ${pct(SHOTGUN_AIM_HOLD_END_MS)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS - 40)} { transform: rotate(-10deg); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK1_AT_MS)} { transform: rotate(-38deg); }
  ${pct(SHOTGUN_COCK1_AT_MS + 70)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  ${pct(SHOTGUN_COCK2_AT_MS)} { transform: rotate(-38deg); }
  ${pct(SHOTGUN_COCK_END_MS + 40)} { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  ${pct(SHOTGUN_FIRE_AT_MS - 10)} { transform: rotate(0deg); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: rotate(15deg); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 50)} { transform: rotate(0deg); }
  100% { transform: rotate(0deg); }
}
.sg-muzzle { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-muzzle ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-muzzle {
  0%, ${pct(SHOTGUN_FIRE_AT_MS)} { transform: scale(0.35); opacity: 0; animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 20)} { transform: scale(1.2); opacity: 1; }
  ${pct(SHOTGUN_FIRE_AT_MS + 60)} { transform: scale(1.4); opacity: 0.95; }
  ${pct(SHOTGUN_FIRE_AT_MS + 150)} { transform: scale(1.55); opacity: 0; }
  100% { transform: scale(1.55); opacity: 0; }
}
.sg-smoke { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-smoke 460ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: calc(${SHOTGUN_FIRE_AT_MS}ms + var(--sg-delay, 0ms)); will-change: transform, opacity; }
@keyframes sg-smoke {
  0% { transform: translate(0px, 0px) scale(0.55); opacity: 0; }
  18% { opacity: 0.5; }
  100% { transform: translate(var(--sg-sdx), var(--sg-sdy)) scale(1.8); opacity: 0; }
}
.sg-tracer { transform-box: fill-box; transform-origin: 0% 50%; animation: sg-tracer ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-tracer {
  0%, ${pct(SHOTGUN_FIRE_AT_MS)} { transform: scaleX(0); opacity: 0; animation-timing-function: cubic-bezier(0.2, 0.7, 0.3, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 30)} { transform: scaleX(1); opacity: 1; }
  ${pct(SHOTGUN_FIRE_AT_MS + 50)} { transform: scaleX(1); opacity: 0.95; }
  ${pct(SHOTGUN_SHATTER_AT_MS)} { transform: scaleX(1); opacity: 0; }
  100% { transform: scaleX(1); opacity: 0; }
}
.sg-impact { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-impact ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-impact {
  0%, ${pct(SHOTGUN_FIRE_AT_MS)} { transform: scale(0.45) rotate(0deg); opacity: 0; animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1); }
  ${pct(SHOTGUN_FIRE_AT_MS + 15)} { transform: scale(1.15) rotate(6deg); opacity: 1; }
  ${pct(SHOTGUN_SHATTER_AT_MS - 20)} { transform: scale(1.02) rotate(9deg); opacity: 1; }
  ${pct(SHOTGUN_SHATTER_AT_MS)} { transform: scale(1.25) rotate(10deg); opacity: 0; }
  100% { transform: scale(1.25) rotate(10deg); opacity: 0; }
}
.sg-shard { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-shard ${SHOTGUN_SHARD_MS}ms cubic-bezier(0.17, 0.84, 0.44, 1) both; animation-delay: calc(${SHOTGUN_SHATTER_AT_MS}ms + var(--sg-delay, 0ms)); will-change: transform, opacity; }
@keyframes sg-shard {
  0% { transform: translate(0px, 0px) rotate(0deg) scale(0.65); opacity: 0; }
  10% { transform: translate(calc(var(--sg-dx) * 0.14), calc(var(--sg-dy) * 0.14)) rotate(calc(var(--sg-rot) * 0.14)) scale(1); opacity: 1; }
  45% { transform: translate(calc(var(--sg-dx) * 0.55), calc(var(--sg-dy) * 0.55 - 0.07px)) rotate(calc(var(--sg-rot) * 0.55)) scale(1); opacity: 1; }
  75% { opacity: 0.8; }
  100% { transform: translate(var(--sg-dx), calc(var(--sg-dy) + 0.16px)) rotate(var(--sg-rot)) scale(1); opacity: 0; }
}
`;

// Remnant settle: a tiny two-frame bounce as the broken base lands (1040ms+).
const SHOTGUN_REMNANT_CSS = `
.sg-remnant { transform-box: fill-box; transform-origin: 50% 85%; animation: sg-remnant 300ms cubic-bezier(0.3, 1.3, 0.5, 1) both; will-change: transform; }
@keyframes sg-remnant {
  0% { transform: translateY(0.015px) scale(1.06, 0.94); }
  35% { transform: translateY(-0.012px) scale(0.97, 1.04); }
  65% { transform: translateY(0px) scale(1.02, 0.99); }
  100% { transform: translateY(0px) scale(1, 1); }
}
`;

// ─── The cartoon double-barrel coach gun (pointing +X, stock below) ──────────
// Local art spans x −0.815…0.901 (length ≈1.72) and y −0.26…0.35 (height
// ≈0.61). Rendered at scale(0.48, 0.64) that is ≈0.82 × 0.39 cells — pawn
// scale (real pawns measure 0.55–0.65 cell wide), slightly larger as briefed.
// Stroke widths are bumped ~1.3× from the Stage-2 pass so the outline still
// reads at the smaller scale.
function ShotgunArtwork({ neonRim }: { neonRim: string | null }) {
  const ink = '#0A0C11';
  return (
    <g stroke={ink} strokeLinejoin="round" strokeLinecap="round">
      {/* Walnut stock — comb, butt, empty pistol grip (no hands, ever) */}
      <path
        d="M -0.80,-0.05 C -0.63,-0.015 -0.40,0.005 -0.22,0.03 L -0.17,0.15 C -0.20,0.27 -0.29,0.34 -0.42,0.35 C -0.35,0.25 -0.37,0.19 -0.46,0.17 L -0.67,0.29 C -0.75,0.30 -0.80,0.23 -0.81,0.13 L -0.815,0.01 Z"
        fill="url(#sg-wood)" strokeWidth="0.056"
      />
      {/* Butt plate */}
      <path d="M -0.795,0.015 L -0.805,0.13 C -0.81,0.21 -0.76,0.275 -0.685,0.275 L -0.675,0.245 C -0.73,0.235 -0.755,0.19 -0.75,0.12 L -0.74,0.02 Z"
        fill="#1C2028" strokeWidth="0.026" />
      {/* Exposed hammers (the cocking read) */}
      <g className="sg-hammer">
        <rect x="-0.345" y="-0.245" width="0.065" height="0.10" rx="0.022" fill="url(#sg-steel)" strokeWidth="0.034" transform="rotate(14 -0.31 -0.16)" />
        <rect x="-0.225" y="-0.235" width="0.065" height="0.10" rx="0.022" fill="url(#sg-steel)" strokeWidth="0.034" transform="rotate(14 -0.19 -0.16)" />
      </g>
      {/* Trigger guard + trigger (parts of the gun only) */}
      <path d="M -0.26,0.15 C -0.24,0.27 -0.09,0.29 -0.03,0.18" fill="none" strokeWidth="0.036" />
      <path d="M -0.16,0.17 C -0.15,0.21 -0.13,0.24 -0.10,0.26" fill="none" strokeWidth="0.032" />
      {/* Receiver — break-action block */}
      <rect x="-0.36" y="-0.165" width="0.34" height="0.325" rx="0.055" fill="url(#sg-steel)" strokeWidth="0.056" />
      <path d="M -0.33,-0.09 L -0.06,-0.09" stroke="#39414F" strokeWidth="0.020" opacity="0.7" />
      {/* Hinge pin */}
      <circle cx="-0.055" cy="0.055" r="0.038" fill="#2C3342" strokeWidth="0.026" />
      <circle cx="-0.055" cy="0.055" r="0.014" fill="#C9D2E2" stroke="none" />
      {/* Barrel pair + fore-end — pivots on the hinge during the cock beats */}
      <g className="sg-barrels">
        <rect x="-0.03" y="-0.152" width="0.90" height="0.106" rx="0.036" fill="url(#sg-steel)" strokeWidth="0.050" />
        <rect x="-0.03" y="-0.030" width="0.90" height="0.106" rx="0.036" fill="url(#sg-steel)" strokeWidth="0.050" />
        <path d="M -0.01,-0.038 L 0.78,-0.038" stroke="#39414F" strokeWidth="0.018" />
        <rect x="0.00" y="-0.130" width="0.72" height="0.028" rx="0.014" fill="#EEF3FA" stroke="none" opacity="0.9" />
        <rect x="0.00" y="-0.008" width="0.72" height="0.028" rx="0.014" fill="#B9C4D6" stroke="none" opacity="0.8" />
        {/* Muzzle face + twin bores */}
        <ellipse cx="0.865" cy="-0.038" rx="0.036" ry="0.118" fill="#39414F" strokeWidth="0.030" />
        <circle cx="0.798" cy="-0.099" r="0.030" fill={ink} strokeWidth="0.018" />
        <circle cx="0.798" cy="0.023" r="0.030" fill={ink} strokeWidth="0.018" />
        {/* Brass bead sight */}
        <circle cx="0.72" cy="-0.185" r="0.030" fill="#E8C168" strokeWidth="0.024" />
        {/* Walnut fore-end clamping the barrels from below */}
        <rect x="0.05" y="0.076" width="0.37" height="0.104" rx="0.046" fill="url(#sg-wood)" strokeWidth="0.048" />
        <path d="M 0.10,0.104 L 0.38,0.104" stroke="#3A2110" strokeWidth="0.018" opacity="0.55" />
      </g>
      {/* Neon theme only: one flat faint rim stroke, no glow/filter. */}
      {neonRim && (
        <g fill="none" stroke={neonRim} strokeWidth="0.030" opacity="0.55" pointerEvents="none">
          <path d="M -0.02,-0.152 L 0.78,-0.152" />
          <path d="M -0.80,-0.05 C -0.63,-0.015 -0.40,0.005 -0.22,0.03" />
        </g>
      )}
    </g>
  );
}

// ─── Cinematic beat overlay: draw-out → aim → تشك تشك → fire → freeze → shatter ──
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

  // Shouldered carry: gun centre sits just ahead of the attacker pawn centre
  // on the aim axis, so the stock overlaps the pawn's back half and the
  // muzzle reaches halfway toward an adjacent victim — carried, not floating,
  // and never hovering over the victim. Light clamp keeps the whole gun
  // (incl. the draw-out tuck behind the pawn) inside the board at edges.
  const GUN_SX = 0.50;
  const GUN_SY = 0.67;
  const extX = Math.abs(ux) * 0.56 + Math.abs(px) * 0.22;
  const extY = Math.abs(uy) * 0.56 + Math.abs(py) * 0.22;
  let cx = run.attackerX + ux * 0.03;
  let cy = run.attackerY + uy * 0.03;
  cx = Math.min(14.97 - extX, Math.max(extX + 0.02, cx));
  cy = Math.min(14.97 - extY, Math.max(extY + 0.02, cy));

  // Muzzle tip in board space (gun-local (0.90, -0.038), mirror applied).
  const ma = 0.90 * GUN_SX;
  const mb = ms * GUN_SY * -0.038;
  const muzzleX = cx + ma * ux - mb * uy;
  const muzzleY = cy + ma * uy + mb * ux;
  const tracerLen = Math.max(0.12, Math.hypot(run.victimX - muzzleX, run.victimY - muzzleY) - 0.10);
  const tracerAngle = (Math.atan2(run.victimY - muzzleY, run.victimX - muzzleX) * 180) / Math.PI;

  const pal = victimPalette(run.theme, run.victimPlayer);
  const neonRim = run.theme === 'neon' ? PLAYER_NEONS[(run.attackerPlayer % 4 + 4) % 4] : null;

  const shards: { pts: string; facet: string; dx: string; dy: string; rot: string }[] = [
    { pts: '-0.05,-0.30 0.11,-0.16 0.03,-0.03 -0.11,-0.12', facet: '-0.01,-0.20 0.06,-0.13 0.01,-0.06', dx: '-0.12px', dy: '-0.48px', rot: '-40deg' },
    { pts: '0.16,-0.20 0.29,-0.08 0.17,0.02 0.08,-0.08', facet: '0.18,-0.13 0.23,-0.08 0.16,-0.05', dx: '0.42px', dy: '-0.34px', rot: '45deg' },
    { pts: '0.26,0.02 0.20,0.17 0.06,0.12 0.08,0.0', facet: '0.18,0.06 0.16,0.12 0.10,0.08', dx: '0.48px', dy: '0.06px', rot: '70deg' },
    { pts: '0.10,0.24 -0.04,0.30 -0.11,0.15 0.0,0.08', facet: '0.04,0.20 -0.02,0.20 -0.04,0.13', dx: '0.18px', dy: '0.42px', rot: '30deg' },
    { pts: '-0.14,0.20 -0.28,0.10 -0.20,-0.02 -0.08,0.04', facet: '-0.17,0.11 -0.21,0.06 -0.14,0.03', dx: '-0.44px', dy: '0.20px', rot: '-65deg' },
    { pts: '-0.24,-0.10 -0.13,-0.24 0.0,-0.18 -0.05,-0.06', facet: '-0.16,-0.14 -0.10,-0.18 -0.07,-0.11', dx: '-0.40px', dy: '-0.28px', rot: '25deg' },
    { pts: '0.02,0.26 -0.10,0.16 -0.02,0.06 0.08,0.12', facet: '0.0,0.19 -0.04,0.14 0.03,0.11', dx: '-0.08px', dy: '0.46px', rot: '-25deg' },
  ];

  const smokes: { r: number; dx: string; dy: string; delay: string; op: number }[] = [
    { r: 0.115, dx: '0.55px', dy: '-0.30px', delay: '0ms', op: 0.5 },
    { r: 0.085, dx: '0.78px', dy: '-0.10px', delay: '60ms', op: 0.42 },
    { r: 0.095, dx: '0.42px', dy: '-0.52px', delay: '120ms', op: 0.36 },
  ];

  return (
    <g data-shotgun="run" pointerEvents="none" aria-hidden="true">
      <style>{SHOTGUN_CSS}</style>
      <defs>
        <linearGradient id="sg-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EDF2FA" />
          <stop offset="1" stopColor="#8A97AE" />
        </linearGradient>
        <linearGradient id="sg-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D98E4C" />
          <stop offset="1" stopColor="#7A421C" />
        </linearGradient>
      </defs>

      {/* Tracer — world space, from the muzzle toward the victim */}
      <g transform={`translate(${muzzleX.toFixed(3)} ${muzzleY.toFixed(3)}) rotate(${tracerAngle.toFixed(2)})`}>
        <g className="sg-tracer">
          <rect x="0" y="-0.048" width={tracerLen.toFixed(3)} height="0.096" rx="0.048" fill={pal.deep} opacity="0.65" />
          <rect x="0" y="-0.022" width={tracerLen.toFixed(3)} height="0.044" rx="0.022" fill="#FFFFFF" opacity="0.95" />
        </g>
      </g>

      {/* Impact star — the hit instant on the victim, held through the freeze */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)})`}>
        <g className="sg-impact">
          <polygon points="0,-0.34 0.07,-0.09 0.30,-0.16 0.13,-0.02 0.26,0.14 0.04,0.08 0.10,0.32 -0.03,0.12 -0.24,0.22 -0.12,0.02 -0.30,-0.08 -0.08,-0.06"
            fill={pal.light} stroke={pal.deep} strokeWidth="0.022" strokeLinejoin="round" />
          <circle cx="0" cy="0" r="0.055" fill="#FFFFFF" />
        </g>
      </g>

      {/* Shards — erupt from the victim's centre at the shatter beat, arc out
          and DOWN with rotation, staggered, ~400ms each */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)})`}>
        {shards.map((s, i) => (
          <g key={i} className="sg-shard" data-shotgun-shard={i}
            style={{ '--sg-dx': s.dx, '--sg-dy': s.dy, '--sg-rot': s.rot, '--sg-delay': `${i * 25}ms` } as React.CSSProperties}>
            <polygon points={s.pts} fill={pal.solid} stroke={pal.deep} strokeWidth="0.022" strokeLinejoin="round" />
            <polygon points={s.facet} fill={pal.light} opacity="0.85" />
          </g>
        ))}
      </g>

      {/* The gun — shouldered on the pawn. Placement (translate/rotate/mirror)
          → draw-out timeline (board units) → pawn-scale sizing → artwork.
          Smoke lives outside the draw group so it stays at the fired muzzle
          point while the gun recoils/exits; the muzzle star rides the gun. */}
      <g transform={`translate(${cx.toFixed(3)} ${cy.toFixed(3)}) rotate(${angleDeg.toFixed(2)}) scale(1 ${ms})`}>
        <g className="sg-draw">
          <g transform={`scale(${GUN_SX} ${GUN_SY})`}>
            <ShotgunArtwork neonRim={neonRim} />
            {/* Restrained twin muzzle star, recoiling with the gun */}
            <g transform="translate(0.90 -0.038)">
              <g className="sg-muzzle">
                <polygon points="0,-0.30 0.065,-0.065 0.30,0 0.065,0.065 0,0.30 -0.065,0.065 -0.30,0 -0.065,-0.065"
                  fill="#FFD76A" stroke="#8A5A00" strokeWidth="0.024" strokeLinejoin="round" />
                <circle cx="0" cy="0" r="0.06" fill="#FFFFFF" />
              </g>
            </g>
          </g>
        </g>
        <g transform={`scale(${GUN_SX} ${GUN_SY})`}>
          {smokes.map((s, i) => (
            <g key={i} transform="translate(0.95 -0.038)">
              <circle className="sg-smoke" cx="0" cy="0" r={s.r} fill="#EDEFF2" stroke="none"
                style={{ '--sg-delay': s.delay, '--sg-sdx': s.dx, '--sg-sdy': s.dy, opacity: s.op } as React.CSSProperties} />
            </g>
          ))}
        </g>
      </g>
    </g>
  );
});

// ─── Broken base remnant — the victim pawn's foot, shattered at the top ──────
// ~0.5 cell wide, jagged cracked top edge, drawn in the victim theme's own
// base language (the same foot/plinth each theme's pawn stands on). Settles
// with a tiny two-frame bounce when it lands at the shatter instant.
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
