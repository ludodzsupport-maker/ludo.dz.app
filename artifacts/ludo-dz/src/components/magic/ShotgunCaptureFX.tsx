// ─── Double-canon / البارود surface — lazy capture overlay (Stage 2+3) ───────
// Self-contained, one-shot visual only. Mounted by GameBoardScreen inside the
// board SVG (15×15 board units — the same coordinate system the Spider and
// Switch overlays use) for exactly one capture sequence, under React.lazy +
// Suspense fallback={null}: with the Original capture effect selected this
// module is never even fetched, and nothing here mounts on a resting board.
//
// Motion contract: transform + opacity ONLY (one-shot CSS keyframes on a
// fixed 840 ms beat — see lib/capture-shotgun.ts). No SVG filters, no blur,
// no animated gradients, no box-shadow animation, no rAF / JS frame loops,
// no per-frame React state. The gun is drawn pointing +X and rotated to the
// real aim angle; when the aim points leftward (|angle| > 90°) it is mirrored
// with scaleY(-1) so the walnut stock never ends up upside-down. Strictly no
// hands/arms/gloves: the gun is a floating prop beside the attacker pawn.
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
  SHOTGUN_APPEAR_MS,
  SHOTGUN_COCK_AT_MS,
  SHOTGUN_FIRE_AT_MS,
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

// One-shot CSS for the whole 840 ms beat. Percentages are derived from the
// named constants so the visual beat and the pipeline timers cannot drift.
const SHOTGUN_CSS = `
.sg-appear { transform-box: fill-box; transform-origin: 35% 50%; animation: sg-appear ${SHOTGUN_APPEAR_MS}ms cubic-bezier(0.22, 1, 0.36, 1) both; will-change: transform, opacity; }
@keyframes sg-appear {
  0% { transform: translateX(-0.14px) scale(0.62); opacity: 0; }
  100% { transform: translateX(0px) scale(1); opacity: 1; }
}
.sg-gun { animation: sg-gun ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-gun {
  0%, ${pct(SHOTGUN_COCK_AT_MS)} { transform: translateX(0px); opacity: 1; }
  ${pct(SHOTGUN_COCK_AT_MS + 92)} { transform: translateX(-0.050px); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: translateX(0px); }
  ${pct(SHOTGUN_FIRE_AT_MS + 52)} { transform: translateX(-0.175px); }
  ${pct(SHOTGUN_FIRE_AT_MS + 168)} { transform: translateX(-0.110px); }
  ${pct(SHOTGUN_SHATTER_AT_MS)} { transform: translateX(-0.145px); opacity: 1; }
  ${pct(SHOTGUN_SHATTER_AT_MS + 140)} { transform: translateX(-0.230px); opacity: 1; }
  ${pct(SHOTGUN_TOTAL_MS - 105)} { transform: translateX(-0.320px); opacity: 0; }
  100% { transform: translateX(-0.320px); opacity: 0; }
}
.sg-barrels { transform-box: fill-box; transform-origin: 3% 86%; animation: sg-barrels ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform; }
@keyframes sg-barrels {
  0%, ${pct(SHOTGUN_COCK_AT_MS)} { transform: rotate(0deg); }
  ${pct(SHOTGUN_COCK_AT_MS + 92)} { transform: rotate(16deg); }
  ${pct(SHOTGUN_FIRE_AT_MS - 18)} { transform: rotate(16deg); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: rotate(0deg); }
  ${pct(SHOTGUN_FIRE_AT_MS + 52)} { transform: rotate(-2.5deg); }
  ${pct(SHOTGUN_FIRE_AT_MS + 140)}, 100% { transform: rotate(0deg); }
}
.sg-hammer { transform-box: fill-box; transform-origin: 50% 100%; animation: sg-hammer ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform; }
@keyframes sg-hammer {
  0%, ${pct(SHOTGUN_COCK_AT_MS)} { transform: rotate(0deg); }
  ${pct(SHOTGUN_COCK_AT_MS + 92)} { transform: rotate(-42deg); }
  ${pct(SHOTGUN_FIRE_AT_MS - 18)} { transform: rotate(-42deg); }
  ${pct(SHOTGUN_FIRE_AT_MS)} { transform: rotate(0deg); }
  100% { transform: rotate(0deg); }
}
.sg-muzzle { transform-box: fill-box; transform-origin: 0% 50%; animation: sg-muzzle ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-muzzle {
  0%, ${pct(SHOTGUN_FIRE_AT_MS)} { transform: scale(0.30); opacity: 0; }
  ${pct(SHOTGUN_FIRE_AT_MS + 26)} { transform: scale(1.18); opacity: 1; }
  ${pct(SHOTGUN_FIRE_AT_MS + 92)} { transform: scale(1.38); opacity: 0.92; }
  ${pct(SHOTGUN_FIRE_AT_MS + 185)} { transform: scale(1.55); opacity: 0; }
  100% { transform: scale(1.55); opacity: 0; }
}
.sg-tracer { transform-box: fill-box; transform-origin: 0% 50%; animation: sg-tracer ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-tracer {
  0%, ${pct(SHOTGUN_FIRE_AT_MS)} { transform: scaleX(0); opacity: 0; }
  ${pct(SHOTGUN_FIRE_AT_MS + 34)} { transform: scaleX(1); opacity: 1; }
  ${pct(SHOTGUN_FIRE_AT_MS + 66)} { transform: scaleX(1); opacity: 0.90; }
  ${pct(SHOTGUN_FIRE_AT_MS + 190)} { transform: scaleX(1); opacity: 0; }
  100% { transform: scaleX(1); opacity: 0; }
}
.sg-shard { transform-box: fill-box; transform-origin: 50% 50%; animation: sg-shard ${SHOTGUN_TOTAL_MS}ms linear both; will-change: transform, opacity; }
@keyframes sg-shard {
  0%, ${pct(SHOTGUN_SHATTER_AT_MS)} { transform: translate(0px, 0px) rotate(0deg); opacity: 0; }
  ${pct(SHOTGUN_SHATTER_AT_MS + 24)} { transform: translate(0px, 0px) rotate(0deg); opacity: 1; }
  ${pct(SHOTGUN_SHATTER_AT_MS + 150)} { transform: translate(calc(var(--sg-dx) * 0.72), calc(var(--sg-dy) * 0.72)) rotate(calc(var(--sg-rot) * 0.7)); opacity: 0.85; }
  100% { transform: translate(var(--sg-dx), var(--sg-dy)) rotate(var(--sg-rot)); opacity: 0; }
}
`;

// ─── The cartoon double-barrel coach gun (pointing +X, stock below) ──────────
function ShotgunArtwork({ neonRim }: { neonRim: string | null }) {
  const ink = '#0A0C11';
  return (
    <g stroke={ink} strokeLinejoin="round" strokeLinecap="round">
      {/* Walnut stock — comb, butt, empty pistol grip (no hands, ever) */}
      <path
        d="M -0.80,-0.05 C -0.63,-0.015 -0.40,0.005 -0.22,0.03 L -0.17,0.15 C -0.20,0.27 -0.29,0.34 -0.42,0.35 C -0.35,0.25 -0.37,0.19 -0.46,0.17 L -0.67,0.29 C -0.75,0.30 -0.80,0.23 -0.81,0.13 L -0.815,0.01 Z"
        fill="url(#sg-wood)" strokeWidth="0.042"
      />
      {/* Butt plate */}
      <path d="M -0.795,0.015 L -0.805,0.13 C -0.81,0.21 -0.76,0.275 -0.685,0.275 L -0.675,0.245 C -0.73,0.235 -0.755,0.19 -0.75,0.12 L -0.74,0.02 Z"
        fill="#1C2028" strokeWidth="0.020" />
      {/* Exposed hammers (the cocking read) */}
      <g className="sg-hammer">
        <rect x="-0.345" y="-0.245" width="0.065" height="0.10" rx="0.022" fill="url(#sg-steel)" strokeWidth="0.026" transform="rotate(14 -0.31 -0.16)" />
        <rect x="-0.225" y="-0.235" width="0.065" height="0.10" rx="0.022" fill="url(#sg-steel)" strokeWidth="0.026" transform="rotate(14 -0.19 -0.16)" />
      </g>
      {/* Trigger guard + trigger (parts of the gun only) */}
      <path d="M -0.26,0.15 C -0.24,0.27 -0.09,0.29 -0.03,0.18" fill="none" strokeWidth="0.028" />
      <path d="M -0.16,0.17 C -0.15,0.21 -0.13,0.24 -0.10,0.26" fill="none" strokeWidth="0.024" />
      {/* Receiver — break-action block */}
      <rect x="-0.36" y="-0.165" width="0.34" height="0.325" rx="0.055" fill="url(#sg-steel)" strokeWidth="0.042" />
      <path d="M -0.33,-0.09 L -0.06,-0.09" stroke="#39414F" strokeWidth="0.016" opacity="0.7" />
      {/* Hinge pin */}
      <circle cx="-0.055" cy="0.055" r="0.038" fill="#2C3342" strokeWidth="0.020" />
      <circle cx="-0.055" cy="0.055" r="0.014" fill="#C9D2E2" stroke="none" />
      {/* Barrel pair + fore-end — pivots on the hinge during the cock beat */}
      <g className="sg-barrels">
        <rect x="-0.03" y="-0.150" width="0.90" height="0.098" rx="0.032" fill="url(#sg-steel)" strokeWidth="0.038" />
        <rect x="-0.03" y="-0.028" width="0.90" height="0.098" rx="0.032" fill="url(#sg-steel)" strokeWidth="0.038" />
        <path d="M -0.01,-0.031 L 0.78,-0.031" stroke="#39414F" strokeWidth="0.014" />
        <rect x="0.00" y="-0.128" width="0.72" height="0.026" rx="0.013" fill="#EEF3FA" stroke="none" opacity="0.9" />
        <rect x="0.00" y="-0.006" width="0.72" height="0.026" rx="0.013" fill="#B9C4D6" stroke="none" opacity="0.8" />
        {/* Muzzle face + twin bores */}
        <ellipse cx="0.865" cy="-0.040" rx="0.036" ry="0.112" fill="#39414F" strokeWidth="0.024" />
        <circle cx="0.798" cy="-0.096" r="0.026" fill={ink} strokeWidth="0.014" />
        <circle cx="0.798" cy="0.021" r="0.026" fill={ink} strokeWidth="0.014" />
        {/* Brass bead sight */}
        <circle cx="0.72" cy="-0.185" r="0.024" fill="#E8C168" strokeWidth="0.018" />
        {/* Walnut fore-end clamping the barrels from below */}
        <rect x="0.05" y="0.068" width="0.37" height="0.098" rx="0.042" fill="url(#sg-wood)" strokeWidth="0.036" />
        <path d="M 0.10,0.098 L 0.38,0.098" stroke="#3A2110" strokeWidth="0.014" opacity="0.55" />
      </g>
      {/* Neon theme only: one flat faint rim stroke, no glow/filter. */}
      {neonRim && (
        <g fill="none" stroke={neonRim} strokeWidth="0.022" opacity="0.55" pointerEvents="none">
          <path d="M -0.02,-0.152 L 0.78,-0.152" />
          <path d="M -0.80,-0.05 C -0.63,-0.015 -0.40,0.005 -0.22,0.03" />
        </g>
      )}
    </g>
  );
}

// ─── Action overlay: appear → cock → fire → shatter (840 ms, then unmount) ──
export const ShotgunCaptureFX = memo(function ShotgunCaptureFX({ run }: { run: ShotgunRun }) {
  const dx = run.victimX - run.attackerX;
  const dy = run.victimY - run.attackerY;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const mirror = Math.abs(angleDeg) > 90;
  const px = -uy;
  const py = ux;

  // Beside/behind the attacker: centre sits behind the attacker along the aim
  // axis and well off to one side, so the whole gun reads next to the attacker
  // pawn and covers neither pawn (its muzzle still stops short of the victim).
  // Prefer the side that keeps the whole gun inside the board; clamp at edges.
  const GUN_SCALE = 1.35;
  const extX = Math.abs(ux) * 1.14 + Math.abs(px) * 0.52;
  const extY = Math.abs(uy) * 1.14 + Math.abs(py) * 0.52;
  const bx = run.attackerX - ux * 0.52;
  const by = run.attackerY - uy * 0.52;
  let cx = bx + px * 0.88;
  let cy = by + py * 0.88;
  const inside = (x: number, y: number) => x - extX >= 0.04 && x + extX <= 14.96 && y - extY >= 0.04 && y + extY <= 14.96;
  if (!inside(cx, cy)) {
    const altX = bx - px * 0.88;
    const altY = by - py * 0.88;
    if (inside(altX, altY)) { cx = altX; cy = altY; }
    else {
      cx = Math.min(14.96 - extX, Math.max(extX + 0.04, cx));
      cy = Math.min(14.96 - extY, Math.max(extY + 0.04, cy));
    }
  }

  // Muzzle tip in board space (local +X end of the scaled gun, mirror applied).
  const ms = mirror ? -1 : 1;
  const lx = 0.90 * GUN_SCALE;
  const ly = -0.040 * GUN_SCALE * ms;
  const muzzleX = cx + ux * lx - uy * ly;
  const muzzleY = cy + uy * lx + ux * ly;
  const tracerLen = Math.max(0.12, Math.hypot(run.victimX - muzzleX, run.victimY - muzzleY) - 0.14);
  const tracerAngle = (Math.atan2(run.victimY - muzzleY, run.victimX - muzzleX) * 180) / Math.PI;

  const pal = victimPalette(run.theme, run.victimPlayer);
  const neonRim = run.theme === 'neon' ? PLAYER_NEONS[(run.attackerPlayer % 4 + 4) % 4] : null;

  const shards: { pts: string; facet: string; dx: string; dy: string; rot: string }[] = [
    { pts: '-0.05,-0.30 0.11,-0.16 0.03,-0.03 -0.11,-0.12', facet: '-0.01,-0.20 0.06,-0.13 0.01,-0.06', dx: '-0.10px', dy: '-0.36px', rot: '-32deg' },
    { pts: '0.16,-0.20 0.29,-0.08 0.17,0.02 0.08,-0.08', facet: '0.18,-0.13 0.23,-0.08 0.16,-0.05', dx: '0.34px', dy: '-0.24px', rot: '38deg' },
    { pts: '0.26,0.02 0.20,0.17 0.06,0.12 0.08,0.0', facet: '0.18,0.06 0.16,0.12 0.10,0.08', dx: '0.38px', dy: '0.10px', rot: '64deg' },
    { pts: '0.10,0.24 -0.04,0.30 -0.11,0.15 0.0,0.08', facet: '0.04,0.20 -0.02,0.20 -0.04,0.13', dx: '0.06px', dy: '0.34px', rot: '-18deg' },
    { pts: '-0.14,0.20 -0.28,0.10 -0.20,-0.02 -0.08,0.04', facet: '-0.17,0.11 -0.21,0.06 -0.14,0.03', dx: '-0.34px', dy: '0.16px', rot: '-56deg' },
    { pts: '-0.24,-0.10 -0.13,-0.24 0.0,-0.18 -0.05,-0.06', facet: '-0.16,-0.14 -0.10,-0.18 -0.07,-0.11', dx: '-0.30px', dy: '-0.20px', rot: '22deg' },
  ];

  return (
    <g data-shotgun="run" pointerEvents="none" aria-hidden="true">
      <style>{SHOTGUN_CSS}</style>
      <defs>
        <linearGradient id="sg-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#DCE5F2" />
          <stop offset="1" stopColor="#76839C" />
        </linearGradient>
        <linearGradient id="sg-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C47B3F" />
          <stop offset="1" stopColor="#6B3A17" />
        </linearGradient>
      </defs>

      {/* Tracer — world space, from the muzzle toward the victim */}
      <g transform={`translate(${muzzleX.toFixed(3)} ${muzzleY.toFixed(3)}) rotate(${tracerAngle.toFixed(2)})`}>
        <g className="sg-tracer">
          <rect x="0" y="-0.048" width={tracerLen.toFixed(3)} height="0.096" rx="0.048" fill={pal.deep} opacity="0.65" />
          <rect x="0" y="-0.022" width={tracerLen.toFixed(3)} height="0.044" rx="0.022" fill="#FFFFFF" opacity="0.95" />
        </g>
      </g>

      {/* Shards — erupt from the victim's centre at the shatter beat */}
      <g transform={`translate(${run.victimX.toFixed(3)} ${run.victimY.toFixed(3)})`}>
        {shards.map((s, i) => (
          <g key={i} className="sg-shard" data-shotgun-shard={i}
            style={{ '--sg-dx': s.dx, '--sg-dy': s.dy, '--sg-rot': s.rot } as React.CSSProperties}>
            <polygon points={s.pts} fill={pal.solid} stroke={pal.deep} strokeWidth="0.022" strokeLinejoin="round" />
            <polygon points={s.facet} fill={pal.light} opacity="0.85" />
          </g>
        ))}
      </g>

      {/* The gun — placed/aimed/mirrored, then animated on nested groups so
          the placement transform is never fought by the CSS motion. */}
      <g transform={`translate(${cx.toFixed(3)} ${cy.toFixed(3)}) rotate(${angleDeg.toFixed(2)}) scale(${GUN_SCALE} ${(GUN_SCALE * ms).toFixed(3)})`}>
        <g className="sg-appear">
          <g className="sg-gun">
            <ShotgunArtwork neonRim={neonRim} />
            {/* Restrained twin muzzle cue, recoiling with the gun */}
            <g className="sg-muzzle" transform="translate(0.90 -0.04)">
              <polygon points="0,-0.20 0.045,-0.045 0.20,0 0.045,0.045 0,0.20 -0.045,0.045 -0.20,0 -0.045,-0.045"
                fill="#FFD76A" stroke="#8A5A00" strokeWidth="0.018" strokeLinejoin="round" />
              <circle cx="0" cy="0" r="0.045" fill="#FFFFFF" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
});

// ─── Broken base remnant — the victim pawn's foot, shattered at the top ──────
// ~0.5 cell wide, jagged cracked top edge, drawn in the victim theme's own
// base language (the same foot/plinth each theme's pawn stands on).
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
  );
});

export default ShotgunCaptureFX;
