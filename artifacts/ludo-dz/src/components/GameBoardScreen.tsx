// GameBoardScreen — major overhaul
// • Correct path/corner alignment (Red=TL, Blue=TR, Yellow=BR, Green=BL)
// • Side-column per-player dice panels; only active player interactive
// • Middle lane only colored; outer strips neutral
// • Continuous animation-speed sliders (dice roll + pawn movement)

import { memo, lazy, Suspense, useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, useSyncExternalStore, forwardRef, useImperativeHandle } from 'react';
import { motion, AnimatePresence, useAnimationControls, useReducedMotion, type Transition } from 'framer-motion';
import { ArrowLeft, Bot, Save, Settings, Trash2, X } from 'lucide-react';
import { GamePiece } from './GamePiece';
import { VictoryScreen } from './VictoryScreen';
import * as E from '../lib/ludo-engine';
import * as DZ from '../lib/board-theme-dz';
import * as NM from '../lib/board-theme-normal';
import * as FLAG from '../lib/board-theme-flag';
import { FlagPawn } from './flag/FlagPawn';
import { FlagHomeBase, FlagSafeStar, FlagStartCell, FlagCenterMedallion } from './flag/FlagBoardDecor';
import { FlagBaseGround, FlagEmblemPlate } from './flag/FlagBase';
import { FlagSplatLayer } from './flag/FlagSplatLayer';
import { MagicDiceLayer } from './magic/MagicDiceLayer';
import { MagicGate } from './magic/MagicGate';
import { MagicSpiderMarker, spiderAlertSideOfCell, type SpiderAlertSide } from './magic/MagicSpider';
import { chooseMagicSpiderPlacement, isValidMagicSpiderPlacement, spiderTrackNeighbors, type MagicSpiderPlacement } from '../lib/magic/magic-spider';
import { MAGIC_SPIDER_POUNCE_CSS, MAGIC_SPIDER_POUNCE_MS, MagicSpiderPounceActor, MagicSpiderPounceFront } from './magic/MagicSpiderPounce';
import { GateArrivalFX, GateSwallowFX } from './magic/MagicTeleportFX';
import { MagicDieRevealOverlay } from './magic/MagicDieRevealOverlay';
import { useMagicDieReveal } from './magic/useMagicDieReveal';
import { MagicSpiderSilkOverlay, type MagicSpiderSilkRun } from './magic/MagicSpiderSilkOverlay';
import { MagicSilkNetLayer, type SilkWrapState } from './magic/MagicSilkNet';
import { silkNetPawnDipFrames, type SilkNetTheme } from '../lib/magic/magic-spider-silk-net';
import { useMagicSpiderSilk, magicSilkPrefersReducedMotion } from './magic/useMagicSpiderSilk';
import { chooseMagicSpiderSilkTarget, magicSpiderPawnHeadTop } from '../lib/magic/magic-spider-silk-target';
import MagicSwitchTargetLayer from './magic/MagicSwitchTargetLayer';
import MagicSwitchSwapFX from './magic/MagicSwitchSwapFX';
import type { MagicSwitchSwapFXHandle } from './magic/MagicSwitchSwapFX';
import { resolveMagicSwitchSwap } from '../lib/magic/magic-switch-swap';
import type { MagicSwitchTargetLayerHandle } from './magic/MagicSwitchTargetLayer';
import { MagicSwitchTargetRings } from './magic/MagicSwitchTargetRings';
import {
  abortMagicSwitchSelection,
  awaitMagicSwitchChoice,
  beginMagicSwitchSelection,
  completeMagicSwitchSelectionAsNone,
  decideMagicSwitchSelection,
  endMagicSwitchSelection,
  emitSelectionTiming,
  getMagicSwitchSelectionStoreSnapshot,
  MAGIC_SWITCH_SELECTION_TIMING_ENABLED,
  pauseMagicSwitchSelection,
  resumeMagicSwitchSelection,
  scheduleSelectionTimer,
  subscribeMagicSwitchSelectionStore,
} from '../lib/magic/magic-switch-selection-store';
import {
  auditSwitchSelectionParity,
  chooseComputerSwitchPawn,
  getEligibleSwitchPawns,
  pickRandomSwitchPawn,
} from '../lib/magic/magic-switch-selection';
import { createMagicDicePlacements } from '../lib/magic/magic-dice';
import { didMoveEndOnSwitchCell, pickMagicSwitchPlacement, relocateMagicSwitchAfterSwap } from '../lib/magic/magic-switch';
import { createMagicGatePlacementSafe, MAGIC_GATE_INITIAL_CELL, relocateMagicGate } from '../lib/magic/magic-gate';
import { resolveMagicTools, type MagicToolFlags } from '../lib/magic/magic-tools';
import { applyMagicGatePostMove, applyMagicPostMove, applyRedBackwardMove, computeRedBackwardTarget, resolveMagicForcedMove } from '../lib/magic/magic-post-move';
import type { GameConfig } from './GameConfigOverlay';
import type {
  MagicSwitchFreezeAngle,
  MagicSwitchLandingFXHandle,
  MagicSwitchLandingPhase,
  MagicSwitchLandingProfile,
} from './magic/MagicSwitchLandingFX';
import type { MagicSwitchMarkerHandoffHandle } from './magic/magic-switch-geometry';
import type { MagicSwitchSelectionTarget } from '../lib/magic/magic-switch-selection-store';
import { supportsDvh } from '../lib/utils';
import {
  SHOTGUN_AIM_PULSE_AT_MS,
  SHOTGUN_COCK1_AT_MS,
  SHOTGUN_COCK2_AT_MS,
  SHOTGUN_DEBRIS_FADE_MS,
  SHOTGUN_DEBRIS_SETTLE_MS,
  SHOTGUN_FINAL_HOP_AT_MS,
  SHOTGUN_FIRE_AT_MS,
  SHOTGUN_FRAGMENT_MS,
  SHOTGUN_IMPACT_AT_MS,
  SHOTGUN_ONE_STEP_SETTLE_MS,
  SHOTGUN_SHATTER_AT_MS,
  SHOTGUN_TOTAL_MS,
  SHOTGUN_VICTIM_REVEAL_MS,
  type ShotgunRun,
} from '../lib/capture-shotgun';
import {
  SPEED_MAX,
  SPEED_MIN,
  SPEED_STEP,
  diceTimingFor,
  pawnTimingFor,
  resolveSpeedSlider,
} from '../lib/anim-speed';
import {
  pauseBgmForGameplay,
  playClassicCapture,
  playClassicClick,
  playClassicDiceRoll,
  playClassicPawnMove,
  playClassicWelcomeJingle,
  playDzClick,
  playDzDiceRoll,
  playDzPawnMove,
  playDzWelcomeJingle,
  playIconTap,
  playMagicGateSwallow,
  playMagicGateTeleport,
  preloadMagicSpiderSfx,
  preloadMagicSpiderSilkSfx,
  cancelMagicSilkSfx,
  playMagicSpiderAlert,
  playMagicSpiderPounce,
  playMagicSpiderBite,
  cancelMagicSpiderAttackSfx,
  playNeonClick,
  playNavBack,
  playNeonDiceRoll,
  playNeonPawnMove,
  playNeonWelcomeJingle,
  playNormalCapture,
  playNormalDiceRoll,
  playNormalPawnMove,
  playPrimaryAction,
  preloadMagicGateSfx,
  preloadMagicSwitchSfx,
  startMagicSwitchFloat,
  stopMagicSwitchFloat,
  playMagicSwitchExchange,
  preloadCaptureShotgunSfx,
  playCaptureShotgunSequence,
  playCaptureShotgunLanding,
  cancelCaptureShotgunSfx,
  resumeBgmForMenu,
} from '../lib/sound-manager';
import { playVoiceLine, stopVoiceLines, subscribeSpeaking } from '../lib/voice-line-manager';
import type { SpeakingKind, SpeakingState } from '../lib/voice-line-manager';
import { vibrateDiceRoll, vibratePawnStep, vibrateCaptureOrWin } from '../lib/haptics-manager';

// The Switch artwork and its CSS are fetched only for Magic Mode matches.
const MagicSwitchMarker = lazy(() => import('./magic/MagicSwitchMarker'));
// Preload the controller as soon as a Magic Mode match is selected; the one
// cached promise is also used by React.lazy for each hidden, pre-mounted pawn layer.
let magicSwitchLandingFXModule: Promise<typeof import('./magic/MagicSwitchLandingFX')> | null = null;
const preloadMagicSwitchLandingFX = () => {
  if (!magicSwitchLandingFXModule) {
    magicSwitchLandingFXModule = import('./magic/MagicSwitchLandingFX').catch(error => {
      magicSwitchLandingFXModule = null;
      throw error;
    });
  }
  return magicSwitchLandingFXModule;
};
const MagicSwitchLandingFX = lazy(preloadMagicSwitchLandingFX);
// Double-canon capture overlay: fetched only when the match selected the
// shotgun capture effect (preloaded then, at match start); never requested
// for Original matches and never mounted on a resting board.
let shotgunFxModule: Promise<typeof import('./magic/ShotgunCaptureFX')> | null = null;
const preloadShotgunFX = () => {
  if (!shotgunFxModule) {
    shotgunFxModule = import('./magic/ShotgunCaptureFX').catch(error => {
      shotgunFxModule = null;
      throw error;
    });
  }
  return shotgunFxModule;
};
const ShotgunCaptureFX = lazy(() => preloadShotgunFX().then(m => ({ default: m.ShotgunCaptureFX })));
// Double-canon pawn poses (mounted by BoardSVG only while a shotgun beat
// carries one of these flags — never at rest):
//   • victim impact freeze (IMPACT→SHATTER): hard hit-kick jolt away from
//     the shooter + squash, held through the freeze frame;
//   • attacker aim tremble (AIM_PULSE→FIRE): tiny tension pulse;
//   • attacker recoil (FIRE): quick lean/squash backward along the aim axis
//     with overshoot and settle. Kick vectors arrive as --sg-kx/--sg-ky.
const SHOTGUN_POSE_CSS = `
.sg-victim-freeze { transform-box: fill-box; transform-origin: 50% 62%; animation: sg-victim-freeze 170ms cubic-bezier(0.3, 0.7, 0.4, 1) both; }
@keyframes sg-victim-freeze {
  0% { transform: translate(0px, 0px) scale(1, 1); }
  30% { transform: translate(calc(var(--sg-kx, 0px) * 0.6), calc(var(--sg-ky, 0px) * 0.6)) scale(0.92, 1.08); }
  55% { transform: translate(var(--sg-kx, 0px), var(--sg-ky, 0px)) scale(1.05, 0.95); }
  75% { transform: translate(var(--sg-kx, 0px), var(--sg-ky, 0px)) scale(1, 1); }
  100% { transform: translate(var(--sg-kx, 0px), var(--sg-ky, 0px)) scale(1, 1); }
}
.sg-aim-pulse { transform-box: fill-box; transform-origin: 50% 55%; animation: sg-aim-pulse 280ms linear both; }
@keyframes sg-aim-pulse {
  0% { transform: translate(0px, 0px) scale(1, 1); }
  22% { transform: translate(0.008px, -0.006px) scale(1.012, 0.995); }
  45% { transform: translate(-0.007px, 0.004px) scale(0.998, 1.008); }
  68% { transform: translate(0.006px, 0.002px) scale(1.01, 1); }
  100% { transform: translate(0px, 0px) scale(1, 1); }
}
.sg-recoil { transform-box: fill-box; transform-origin: 50% 60%; animation: sg-recoil 320ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes sg-recoil {
  0% { transform: translate(0px, 0px) scale(1, 1); }
  16% { transform: translate(var(--sg-kx, 0px), var(--sg-ky, 0px)) scale(0.93, 1.06); }
  42% { transform: translate(calc(var(--sg-kx, 0px) * 0.45), calc(var(--sg-ky, 0px) * 0.45)) scale(1.03, 0.98); }
  70% { transform: translate(calc(var(--sg-kx, 0px) * 0.12), calc(var(--sg-ky, 0px) * 0.12)) scale(1, 1); }
  100% { transform: translate(0px, 0px) scale(1, 1); }
}`;
const MAGIC_SWITCH_TIMING_ENABLED = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
// Move ids are local to a board mount; label test traces so fixture swaps do
// not make distinct screens look like a repeated move sequence.
let magicSwitchTestScreenSequence = 0;
function emitMagicSwitchTiming(event: string, id: number, extra: Record<string, unknown> = {}) {
  if (!MAGIC_SWITCH_TIMING_ENABLED || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('magic-switch-test-timing', {
    detail: { event, id, at: performance.now(), ...extra },
  }));
}

// ─── Types ────────────────────────────────────────────────────────────────────
import type { BoardStyle } from '../App';
import { SAVED_GAME_VERSION, clearSavedGame, writeSavedGame, type SavedGameSnapshot } from '../lib/saved-game';
interface Props { config: GameConfig; lang: 'fr' | 'ar'; boardStyle?: BoardStyle; initialSnapshot?: SavedGameSnapshot | null; onBack: () => void; curtainPair?: boolean; disableSavedGamePersistence?: boolean; magicSwitchTimeScale?: number; magicSwitchFreezeAngle?: MagicSwitchFreezeAngle | null; magicSwitchDebugGeometry?: boolean; }

// ─── Animation speed (continuous sliders) ─────────────────────────────────────
// The former three-mode preset table (ANIM: fast / normal / slow) is retired.
// Dice-roll and pawn-movement speeds are now two independent 0–100 sliders
// (see lib/anim-speed); the timing values below are interpolated live, with
// slider 0 / 100 reproducing the old Slow / Fast presets exactly.

// The shared interpolation serves all three board themes. Classic and DZ use
// this local timing only for their dice tumble at the slow end of the slider
// (≤ CLASSIC_SLOW_DICE_MAX_SPEED, the old "Lent" seat) so their shared
// recorded cue stays natural while filling the whole roll-animation window.
// Pawn-hop physics and Neon's dice timing always use the slider values.
const CLASSIC_SLOW_DICE_TIMING = { cycles: 16, baseMs: 38, stepMs: 20 } as const;
const CLASSIC_SLOW_DICE_MAX_SPEED = 10;

const TURN_REMINDER_IDLE_MS = 10000;
const LAUGH_MOCK_STREAK_THRESHOLD = 2;

type DangerSet = Set<string>;
type CaptureStreak = { kind: 'captor' | 'victim'; player: number; count: number } | null;

function getDangerSet(pieces: E.Piece[], playerSlots: readonly number[]): DangerSet {
  const danger = new Set<string>();
  pieces.forEach(piece => {
    if (piece.relPos < 0 || piece.relPos >= E.TRACK_SIZE) return;
    const pieceAbs = (E.PLAYER_STARTS[piece.player] + piece.relPos) % E.MAIN_PATH_SIZE;
    if (E.SAFE_SET.has(pieceAbs)) return;
    const threatened = pieces.some(opponent => {
      if (opponent.player === piece.player || !playerSlots.includes(opponent.player) || opponent.relPos < 0 || opponent.relPos >= E.TRACK_SIZE) return false;
      for (let dice = 1; dice <= 6; dice++) {
        const nextRel = opponent.relPos + dice;
        if (nextRel >= E.TRACK_SIZE) continue;
        const nextAbs = (E.PLAYER_STARTS[opponent.player] + nextRel) % E.MAIN_PATH_SIZE;
        if (!E.SAFE_SET.has(nextAbs) && nextAbs === pieceAbs) return true;
      }
      return false;
    });
    if (threatened) danger.add(E.pieceId(piece.player, piece.index));
  });
  return danger;
}

// ─── Spider awareness scan (visual-only) ─────────────────────────────────────
// Which pawns currently sit on the Spider's two detection cells — the track
// cells immediately before and after the Spider on the main track. Read-only: it
// never touches engine state, and it only runs when the committed `pieces`
// array changes (one small scan per committed move — never per frame, never
// while resting, never while watching). A pawn merely hopping THROUGH one of
// these cells as an intermediate step never commits, so it can never be seen
// here — only a pawn that actually stops counts.
function scanSpiderAlertCells(pieces: readonly E.Piece[], neighbors: ReturnType<typeof spiderTrackNeighbors>): { left: string[]; right: string[] } {
  const left: string[] = [];
  const right: string[] = [];
  for (const piece of pieces) {
    // Home base, home column and finished pawns can never sit on a track cell.
    if (piece.relPos < 0 || piece.relPos >= E.TRACK_SIZE) continue;
    const side = spiderAlertSideOfCell(E.getGridPos(piece.player, piece.relPos), neighbors);
    if (side === 'left') left.push(E.pieceId(piece.player, piece.index));
    else if (side === 'right') right.push(E.pieceId(piece.player, piece.index));
  }
  return { left, right };
}

function hasMixedColorSafeGathering(pieces: E.Piece[]): boolean {
  const occupantsBySafeCell = new Map<number, Set<number>>();
  pieces.forEach(piece => {
    if (piece.relPos < 0 || piece.relPos >= E.TRACK_SIZE) return;
    const abs = (E.PLAYER_STARTS[piece.player] + piece.relPos) % E.MAIN_PATH_SIZE;
    if (!E.SAFE_SET.has(abs)) return;
    const players = occupantsBySafeCell.get(abs) ?? new Set<number>();
    players.add(piece.player);
    occupantsBySafeCell.set(abs, players);
  });
  return Array.from(occupantsBySafeCell.values()).some(players => players.size >= 2);
}

// Mirrors the cycle() scheduling math in handleRoll below to compute the
// exact total time (ms) from the first tick to the roll resolving, for a
// given dice timing. Purely a read of the caller's values — it does not
// change the timing or the cycle() timer logic in any way. Used only so the
// Classic dice audio sample can be trimmed to the animation's real length.
function getRollDurationMs({ cycles, baseMs, stepMs }: { cycles: number; baseMs: number; stepMs: number }): number {
  const threshold = Math.floor(cycles * 0.4);
  let total = 0;
  for (let count = 1; count <= cycles; count++) {
    total += count < threshold ? baseMs : baseMs + (count - threshold) * stepMs;
  }
  return total;
}

// ─── Dice dot positions (SVG viewBox −3…3) ───────────────────────────────────
const DOTS: Record<number, [number,number][]> = {
  1: [[0,0]],
  2: [[-1,-1],[1,1]],
  3: [[-1,-1],[0,0],[1,1]],
  4: [[-1,-1],[1,-1],[-1,1],[1,1]],
  5: [[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],
  6: [[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]],
};

// ─── Board cell classification ────────────────────────────────────────────────
// Home zones corrected to match path start positions:
//   Red=TL, Blue=TR, Yellow=BR, Green=BL
type CellKind = 'home'|'strip'|'homecol'|'path'|'center'|'outside';
interface Cell { kind: CellKind; player?: number }

function classifyCell(r: number, c: number): Cell {
  // Corner home zones — aligned to where each player's path starts
  if (r <= 5 && c <= 5)  return { kind: 'home', player: 0 }; // Red   TL
  if (r <= 5 && c >= 9)  return { kind: 'home', player: 1 }; // Blue  TR
  if (r >= 9 && c >= 9)  return { kind: 'home', player: 2 }; // Yell  BR
  if (r >= 9 && c <= 5)  return { kind: 'home', player: 3 }; // Green BL
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return { kind: 'center' };
  const inCross = (r >= 6 && r <= 8) || (c >= 6 && c <= 8);
  if (!inCross) return { kind: 'outside' };
  // Colored approach strips (outer rows of each arm — path cells, rendered neutral)
  if (r === 6 && c >= 1 && c <= 5)  return { kind: 'strip',   player: 0 };
  if (c === 8 && r >= 1 && r <= 5)  return { kind: 'strip',   player: 1 };
  if (r === 8 && c >= 9 && c <= 13) return { kind: 'strip',   player: 2 };
  if (c === 6 && r >= 9 && r <= 13) return { kind: 'strip',   player: 3 };
  // Home columns — MIDDLE row/col of each arm, the only colored lanes
  if (r === 7 && c >= 1 && c <= 6)  return { kind: 'homecol', player: 0 };
  if (c === 7 && r >= 1 && r <= 6)  return { kind: 'homecol', player: 1 };
  if (r === 7 && c >= 8 && c <= 13) return { kind: 'homecol', player: 2 };
  if (c === 7 && r >= 8 && r <= 13) return { kind: 'homecol', player: 3 };
  return { kind: 'path' };
}

const GRID: Cell[][] = Array.from({ length: 15 }, (_, r) =>
  Array.from({ length: 15 }, (_, c) => classifyCell(r, c))
);

// DZ-only frames for the four six-cell home approaches. Each frame holds a
// zellige seal at its inner threshold, just before the central rosette.
const DZ_HOME_LANE_FRAMES = [
  { x: 1.055, y: 7.055, width: 5.89, height: 0.89, sealX: 5.66, sealY: 7.5 }, // Gold → right
  { x: 7.055, y: 1.055, width: 0.89, height: 5.89, sealX: 7.5, sealY: 5.66 }, // Blue → down
  { x: 8.055, y: 7.055, width: 5.89, height: 0.89, sealX: 9.34, sealY: 7.5 }, // Terracotta → left
  { x: 7.055, y: 8.055, width: 0.89, height: 5.89, sealX: 7.5, sealY: 9.34 }, // Cream → up
] as const;

const PATH_POS_MAP = new Map<string, number>(
  E.MAIN_PATH.map(([r, c], i) => [`${r},${c}`, i])
);

// ─── Classic theme palette — Ludo King quality ────────────────────────────────
// Richer, deeper hues: cardinal crimson / cobalt royal / burnished amber / forest deep
const CL_SOLID  = ['#C31024','#1542B0','#E8A800','#1C6B2E'] as const;
const CL_LIGHT  = ['#FAECEE','#E2ECFF','#FFF4D8','#E4F5EA'] as const;
const CL_BORDER = ['#8A0B1E','#0C3082','#9C6E00','#10481C'] as const;
const CL_ARROW  = ['#640016','#081B5A','#664600','#073010'] as const;
const CL_GOLD   = '#B8863B'; // warm brass/gilt accent for premium home-base trim

// This layer is independent of match state. Keeping it in its own memoized
// component means dice ticks and pawn-step VFX do not rebuild its three
// perpetual decorative animations.
const AMBIENT_DECORATIONS = [
  { color: '#DC143C', top: '-3%',  right: '-5%',  size: 70, delay: 0 },
  { color: '#1E90FF', top: '18%',  left: '-9%',   size: 55, delay: 5 },
  { color: '#FFD700', bottom: '4%',right: '-4%',  size: 45, delay: 9 },
];

const AmbientDecorations = memo(function AmbientDecorations() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {AMBIENT_DECORATIONS.map(({ color, size, delay, ...pos }, i) => (
        <motion.div key={i} className="absolute opacity-[0.06]"
          style={{ ...pos, width: size, height: size*1.5 }}
          animate={{ y: [0,16,0], rotate: [0,25,0] }}
          transition={{ duration: 13+i*3, repeat: Infinity, ease: 'easeInOut', delay }}>
          <GamePiece color={color}/>
        </motion.div>
      ))}
    </div>
  );
});

// Lighten (positive) or darken (negative) a hex colour by `percent` (-100..100).
// Used to build richly-graded, per-colour gradients for the Classic dome pawns
// and warm ornamental home-base details — premium 3D shading needs true tonal
// steps of each player colour, not just opacity tricks.
function shadeColor(hex: string, percent: number): string {
  const num = parseInt(hex.slice(1), 16);
  const amt = Math.round(2.55 * percent);
  let r = (num >> 16) + amt;
  let g = ((num >> 8) & 0x00ff) + amt;
  let b = (num & 0x0000ff) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `#${(0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1)}`;
}

// Evenly-spaced points walking clockwise around a rectangle's perimeter —
// used to lay a "beaded" gilt trim line around the Classic home-base panels.
function beadRect(x0: number, y0: number, x1: number, y1: number, step: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let x = x0; x <= x1 + 1e-6; x += step) pts.push([x, y0]);
  for (let y = y0 + step; y <= y1 + 1e-6; y += step) pts.push([x1, y]);
  for (let x = x1 - step; x >= x0 - 1e-6; x -= step) pts.push([x, y1]);
  for (let y = y1 - step; y >= y0 + step - 1e-6; y -= step) pts.push([x0, y]);
  return pts;
}

// Point-string for an n-pointed star polygon (alternating outer/inner radius) —
// used for the Classic home-base centre medallion / compass rosette.
function starPoints(cx: number, cy: number, rOuter: number, rInner: number, spikes: number): string {
  const pts: string[] = [];
  const step = Math.PI / spikes;
  let rot = -Math.PI / 2;
  for (let i = 0; i < spikes; i++) {
    pts.push(`${cx + Math.cos(rot) * rOuter},${cy + Math.sin(rot) * rOuter}`);
    rot += step;
    pts.push(`${cx + Math.cos(rot) * rInner},${cy + Math.sin(rot) * rInner}`);
    rot += step;
  }
  return pts.join(' ');
}

// Circular-arc path (degrees, SVG y-down: 180° = left, 270° = up). Used for the
// Classic selectable-piece catch-light — a specular arc along the upper-left of
// the dome, so a lifted piece looks like polished brass catching the lamp.
function arcPath(cx: number, cy: number, r: number, a0deg: number, a1deg: number): string {
  const a0 = (a0deg * Math.PI) / 180;
  const a1 = (a1deg * Math.PI) / 180;
  const x0 = (cx + r * Math.cos(a0)).toFixed(3);
  const y0 = (cy + r * Math.sin(a0)).toFixed(3);
  const x1 = (cx + r * Math.cos(a1)).toFixed(3);
  const y1 = (cy + r * Math.sin(a1)).toFixed(3);
  const largeArc = Math.abs(a1deg - a0deg) > 180 ? 1 : 0;
  return `M ${x0},${y0} A ${r},${r} 0 ${largeArc} 1 ${x1},${y1}`;
}

// Four HUD corner brackets around a box — the Neon selectable-piece reticle.
// One path, eight segments, drawn in the player's neon: the "target locked"
// idiom instead of a ring, so Neon reads as an instrument panel rather than a
// decorated board piece.
function bracketPath(x0: number, y0: number, x1: number, y1: number, arm: number): string {
  return [
    `M ${x0},${(y0 + arm).toFixed(3)} L ${x0},${y0} L ${(x0 + arm).toFixed(3)},${y0}`,
    `M ${(x1 - arm).toFixed(3)},${y0} L ${x1},${y0} L ${x1},${(y0 + arm).toFixed(3)}`,
    `M ${x1},${(y1 - arm).toFixed(3)} L ${x1},${y1} L ${(x1 - arm).toFixed(3)},${y1}`,
    `M ${(x0 + arm).toFixed(3)},${y1} L ${x0},${y1} L ${x0},${(y1 - arm).toFixed(3)}`,
  ].join(' ');
}

// Crescent path (evenodd two-circle subtraction) for the DZ crescent-and-star
// motif: an outer circle minus an overlapping inner "cutting" circle leaves a
// moon-sliver whose horns open toward the cutting circle — the companion star
// (via starPoints) sits in that gap. Used for both safe-square markers and the
// center medallion, at different scales.
function crescentPath(
  ocx: number, ocy: number, rOuter: number,
  icx: number, icy: number, rInner: number,
): string {
  const circle = (cx: number, cy: number, r: number) =>
    `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0 Z`;
  return `${circle(ocx, ocy, rOuter)} ${circle(icx, icy, rInner)}`;
}

// Onion-dome / lantern silhouette for the DZ pawn body — a bulbous dome that
// bulges wide just above its neck and tapers to a point, evoking a small
// minaret finial. Verified by standalone rasterization before wiring in
// (see artifact-preview-fallback memory note) so the curve reads cleanly at
// on-board pawn scale, not just in the abstract. DZ board theme only.
function dzDomePath(cx: number, cy: number, R: number): string {
  return `M ${cx - 0.62*R},${cy + 0.55*R}
    C ${cx - 1.14*R},${cy + 0.30*R} ${cx - 1.14*R},${cy - 0.26*R} ${cx - 0.66*R},${cy - 0.56*R}
    C ${cx - 0.30*R},${cy - 0.86*R} ${cx - 0.12*R},${cy - 1.05*R} ${cx},${cy - 1.15*R}
    C ${cx + 0.12*R},${cy - 1.05*R} ${cx + 0.30*R},${cy - 0.86*R} ${cx + 0.66*R},${cy - 0.56*R}
    C ${cx + 1.14*R},${cy - 0.26*R} ${cx + 1.14*R},${cy + 0.30*R} ${cx + 0.62*R},${cy + 0.55*R}
    Z`;
}

// Detached brass plinth for the DZ pawn — a flattened octagon (a zellige tile
// seen in perspective) that sits on the board *under* the onion-dome body, as
// its own ground fixture, never fused to it. Drawn as a top face over an
// extruded side wall (the same octagon shifted down by DZ_PLINTH_DEPTH). The
// octagon deliberately echoes the eight-fold zellige geometry without using an
// eight-point star — the pawn's on-board star effects were removed by design.
// Shared by PawnToken (the live piece) and the home-bay empty-perch marker so
// the two always agree on where a pawn's foot lands.
const DZ_PLINTH_RX    = 0.305; // half-width of the top face
const DZ_PLINTH_RY    = 0.105; // half-height of the top face (perspective squash)
const DZ_PLINTH_CY    = 0.140; // top-face centre, pawn-local (0,0 = cell centre); socket rim ≈ 0.100, just under the dome foot-rim (≈0.091) so the body reads seated at rest
const DZ_PLINTH_DEPTH = 0.055; // visible side-wall height beneath the top face
const DZ_SOCKET_RX    = 0.165; // recessed socket where the dome's flat underside seats
const DZ_SOCKET_RY    = 0.040;
function dzPlinthPoints(cx: number, cy: number, rx: number, ry: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = ((22.5 + 45 * i) * Math.PI) / 180;
    pts.push(`${(cx + rx * Math.cos(a)).toFixed(4)},${(cy + ry * Math.sin(a)).toFixed(4)}`);
  }
  return pts.join(' ');
}

// ─── Fixed resting slots for finished pawns inside each player's center triangle ──
// Center 3×3 spans columns/rows 6–9, apex at (7.5, 7.5). [x, y] = [col, row].
// Red=left, Blue=top, Yellow=right, Green=bottom.
// Each triangle has 4 slots keyed by piece.index (0-3), laid out as a clean,
// evenly-spaced 2×2 grid — the two columns (base/inner) and the two rows are
// each held at a consistent offset so the cluster reads as tidy rather than
// scattered. The outer pair (index 0-1) sits near the base edge, the inner pair
// (index 2-3) toward the apex, mirroring how a home base keeps its four pieces
// in a regular grid.
const HOME_FINISH_SLOTS: readonly (readonly [number, number][])[] = [
  [[6.30, 7.20], [6.75, 7.20], [6.30, 7.80], [6.75, 7.80]], // Red   — left triangle
  [[7.20, 6.30], [7.80, 6.30], [7.20, 6.75], [7.80, 6.75]], // Blue  — top triangle
  [[8.70, 7.20], [8.25, 7.20], [8.70, 7.80], [8.25, 7.80]], // Yellow — right triangle
  [[7.20, 8.70], [7.80, 8.70], [7.20, 8.25], [7.80, 8.25]], // Green — bottom triangle
];

// ─── Shared board-cell stack lookup ────────────────────────────────────────────
// Sorted-stack info for a piece's current board cell (main path / home column
// only — home-base and finished pieces always get their own fixed slot and
// never visually stack). `rank` is the piece's stable position within the
// stack (sorted by player/index so every caller agrees on order); `count`
// includes the piece itself. Shared by getPieceXY (positioning) and the Neon
// theme's premium stack-scale / safe-star-badge lookups so all three always
// agree on who's stacked with whom.
function getBoardStack(piece: E.Piece, all: E.Piece[]): { count: number; rank: number } {
  if (piece.relPos < 0 || piece.relPos === E.FINISHED_POS) return { count: 1, rank: 0 };
  const gp = E.getGridPos(piece.player, piece.relPos);
  if (!gp) return { count: 1, rank: 0 };
  const [row, col] = gp;
  const stack = all
    .filter(p => {
      if (p.relPos < 0 || p.relPos === E.FINISHED_POS) return false;
      const g2 = E.getGridPos(p.player, p.relPos);
      return g2 && g2[0] === row && g2[1] === col;
    })
    .sort((a, b) => a.player * 4 + a.index - (b.player * 4 + b.index));
  const rank = stack.findIndex(p => p === piece);
  return { count: stack.length, rank: rank < 0 ? 0 : rank };
}

// Is `piece` currently sitting on a safe-star cell (one of the 4 mid-arm
// SAFE_SET cells, excluding the 4 player-start exit gates, which already
// have their own distinct treatment)? Mirrors the isStar/isStart derivation
// used by the cross-path cell render loop, applied per-piece instead of
// per-cell, so both stay in agreement.
function isSafeStarPiece(piece: E.Piece): boolean {
  if (piece.relPos < 0 || piece.relPos === E.FINISHED_POS) return false;
  const gp = E.getGridPos(piece.player, piece.relPos);
  if (!gp) return false;
  const pathPos = PATH_POS_MAP.get(`${gp[0]},${gp[1]}`);
  if (pathPos === undefined) return false;
  return E.SAFE_SET.has(pathPos) && !(E.PLAYER_STARTS as readonly number[]).includes(pathPos);
}

// Universal multi-pawn scale (all board themes): 1 pawn reads at full size;
// 2 shrink just enough to sit side-by-side without touching; 3-4 shrink
// further to fit a clean 2×2 mini-grid without spilling past the cell edge.
function getStackScale(count: number): number {
  if (count <= 1) return 1;
  if (count === 2) return 0.70;
  return 0.55;
}

// ─── Piece display position ───────────────────────────────────────────────────
// Universal stacking layout (all board themes — Classic, DZ, Neon all share
// this): a lone pawn centers on the cell; 2 pawns sit as a tight side-by-side
// pair; 3-4 pawns arrange in a clean 2×2 mini-grid. Paired with getStackScale's
// scale-down so a full stack still reads as "inside the cell".
function getPieceXY(piece: E.Piece, all: E.Piece[]): [number, number] {
  if (piece.relPos === -1) {
    const [br, bc] = E.HOME_BASES[piece.player][piece.index];
    return [bc + 0.5, br + 0.5];
  }
  if (piece.relPos === E.FINISHED_POS) {
    const [x, y] = HOME_FINISH_SLOTS[piece.player][piece.index];
    return [x, y];
  }
  const gp = E.getGridPos(piece.player, piece.relPos);
  if (!gp) return [7.5, 7.5];
  const [row, col] = gp;
  const cx = col + 0.5, cy = row + 0.5;
  const { count, rank } = getBoardStack(piece, all);
  if (count <= 1) return [cx, cy];
  if (count === 2) {
    // Side-by-side pair, close enough to read as a matched pair rather than
    // scattered corners — but with enough of a gap that pawn bodies read as
    // distinct, not a single fused blob (verified at true on-board render density).
    return [cx + (rank === 0 ? -0.215 : 0.215), cy];
  }
  // 3-4 pawns: tight 2×2 mini-grid (rank%4 wraps for the rare 5+ case).
  const offsets: [number, number][] = [[-0.19,-0.19],[0.19,-0.19],[-0.19,0.19],[0.19,0.19]];
  const [dx, dy] = offsets[rank % 4] || [0, 0];
  return [cx + dx, cy + dy];
}

// ─── Die face — true CSS 3D cube with 6 dot-faces ────────────────────────────
// Cube rotation (rotateX, rotateY) so each face value faces the camera.
// Layout: 1-front, 6-back, 2-right, 5-left, 3-bottom, 4-top (CSS y points
// down: rotateX(-90deg) puts face 3 underneath, so +90° X brings it to view).
// The magic reveal's DiceSpinEnds follows this same layout.
const FACE_SHOW: Record<number, [number, number]> = {
  1: [0, 0], 2: [0, -90], 3: [90, 0], 4: [-90, 0], 5: [0, 90], 6: [0, 180],
};
function cubeFaceTransform(fv: number, half: number): string {
  switch (fv) {
    case 1: return `translateZ(${half}px)`;
    case 6: return `rotateY(180deg) translateZ(${half}px)`;
    case 2: return `rotateY(90deg) translateZ(${half}px)`;
    case 5: return `rotateY(-90deg) translateZ(${half}px)`;
    case 3: return `rotateX(-90deg) translateZ(${half}px)`;
    case 4: return `rotateX(90deg) translateZ(${half}px)`;
    default: return '';
  }
}

function DieFace({
  value, neon, col, size, rolling, justLanded, dim, classic, dz, normal, flag, paused,
}: {
  value: number; neon: string; col: string; size: number;
  rolling?: boolean; justLanded?: boolean; dim?: boolean; classic?: boolean; dz?: boolean; normal?: boolean; flag?: boolean;
  paused?: boolean; // Neon exit-modal pause: freeze the tumble. Always false for Classic/DZ.
}) {
  const opacity = dim ? 0.82 : 1;
  const ctrl    = useAnimationControls();
  const half    = size / 2;
  // Neon die = a small block of tinted glass. Everything that makes it read as
  // glass is *painted once* into the faces and never animated: a specular bloom
  // lit from the upper left, a coloured core that glows through the body, a
  // light-to-dark body gradient (top lit, bottom in shadow), an inner white rim
  // and a soft floor shadow. The tumble only moves/rotates that painted surface,
  // so the richer look costs no per-frame work (the rotating parent is one
  // composited layer and the six faces are rasterised once).
  const glass     = !classic && !dz && !normal && !flag;
  const glassBg   = [
    'radial-gradient(ellipse 76% 56% at 26% 16%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 40%, rgba(255,255,255,0) 68%)',
    `radial-gradient(circle at 50% 68%, ${neon}55 0%, ${neon}1a 46%, rgba(0,0,0,0) 74%)`,
    'linear-gradient(146deg, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0.02) 32%, rgba(0,0,0,0.24) 62%, rgba(0,0,0,0.42) 100%)',
    `linear-gradient(180deg, ${col}e6 0%, ${col}b8 52%, ${col}99 100%)`,
  ].join(', ');
  const glassShadow = 'inset 0 0 0 1px rgba(255,255,255,0.22), inset 0 1.5px 2px rgba(255,255,255,0.28), '
    + 'inset 0 6px 9px rgba(255,255,255,0.05), inset 0 -8px 12px rgba(0,0,0,0.50), '
    + `0 0 9px ${neon}40, 0 3px 8px rgba(0,0,0,0.45)`;
  // Mount pose = current face. framer reads `initial` only at mount, and the
  // safety-stop's first ctrl.set() creates its motion values without
  // scheduling a paint — so a die mounted on a value other than 1 (e.g. a
  // resumed game) would otherwise keep showing face 1 until its next roll.
  const [rx0, ry0] = FACE_SHOW[Math.max(1, Math.min(6, value))] ?? [0, 0];

  // ── Rolling: multi-axis 3D tumble — 9 keyframes that each cycle ends at
  //    (720°, −720°, 0°) so the cube is visually at the neutral orientation
  //    at the end of every loop, ready for a clean landing interrupt.
  // Neon exit-modal pause: while the modal is open the tumble is stopped so
  // the die does not keep spinning behind the modal's semi-transparent
  // backdrop. If the roll is still in flight when the modal closes, the
  // tumble restarts. The roll itself (ticks, final value, landing) is
  // untouched — `paused` is only ever true on the Neon board.
  useEffect(() => {
    if (!rolling) return;
    if (paused) { ctrl.stop(); return; }
    ctrl.start({
      rotateX: [0, 90, 180, 270, 360, 450, 540, 630, 720],
      rotateY: [0, -90, -180, -360, -270, -450, -360, -630, -720],
      rotateZ: [-14, 9, -7, 11, -9, 6, -3, 7, 0],
      scale:   [1.0, 1.20, 0.97, 1.18, 1.0, 1.16, 0.98, 1.15, 1.0],
      transition: { duration: 0.62, repeat: Infinity, ease: 'linear' },
    });
  }, [rolling, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // Safety stop: if a roll is cancelled or force-resolved without the normal
  // landing sequence, explicitly halt any in-flight infinite tumble so the die
  // can never visually keep spinning forever.
  useEffect(() => {
    if (rolling || justLanded) return;
    const [rx, ry] = FACE_SHOW[Math.max(1, Math.min(6, value))] ?? [0, 0];
    ctrl.stop();
    ctrl.set({ rotateX: rx, rotateY: ry, rotateZ: 0, scale: 1 });
  }, [rolling, justLanded, value]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Landing: snap cube to neutral, then spin to the correct face with
  //    a squash-and-stretch bounce so the landing feels physical.
  useEffect(() => {
    if (!justLanded) return;
    const [rx, ry] = FACE_SHOW[Math.max(1, Math.min(6, value))] ?? [0, 0];
    // Instant reset to 0,0,0 so the keyframe sequence has a known start point.
    ctrl.set({ rotateX: 0, rotateY: 0, rotateZ: 0, scale: 1 });
    ctrl.start({
      rotateX: [0, rx + 24, rx - 10, rx + 4, rx],
      rotateY: [0, ry - 22, ry + 9,  ry - 3, ry],
      rotateZ: [0, 0, 0, 0, 0],
      scale:   [1.30, 0.76, 1.14, 0.94, 1.0],
      transition: {
        duration: 0.56,
        times: [0, 0.22, 0.52, 0.78, 1.0],
        ease: 'easeOut',
      },
    });
  }, [justLanded]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ width: size, height: size, position: 'relative', opacity }}>
      {glass && (
        // Static halo so the block reads as lit glass rather than a sticker.
        // No filter, no animation: one extra gradient, painted once.
        <div aria-hidden style={{
          position: 'absolute', inset: -size * 0.22,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${neon}30 0%, ${neon}14 46%, rgba(0,0,0,0) 72%)`,
          pointerEvents: 'none',
        }}/>
      )}
      <motion.div
        animate={ctrl}
        initial={{ rotateX: rx0, rotateY: ry0, rotateZ: 0, scale: 1 }}
        style={{
          width: size, height: size,
          position: 'relative',
          transformStyle: 'preserve-3d',
          willChange: 'transform',
        }}
      >
        {([1, 2, 3, 4, 5, 6] as const).map(fv => {
          const d = DOTS[fv] ?? DOTS[1];
          return (
            <div key={fv} style={{
              position: 'absolute', top: 0, left: 0,
              width: size, height: size,
              transform: cubeFaceTransform(fv, half),
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              background: classic
                ? `radial-gradient(ellipse at 38% 32%, #fffdf8 0%, #f5e8c8 62%, #e8d4a0 100%)`
                : dz
                ? `radial-gradient(ellipse at 38% 32%, #FFFCF2 0%, ${DZ.PATH_CREAM} 58%, #E4CE9C 100%)`
                : normal
                ? '#FFFFFF'
                : flag
                ? FLAG.DICE_PANEL
                : glassBg,
              border: `${Math.max(1, Math.round(size * 0.038))}px solid ${classic ? '#a87820' : dz ? DZ.BORDER_GOLD : normal ? NM.DICE_INK : flag ? FLAG.DICE_INK : neon}`,
              borderRadius: `${size * 0.14}px`,
              overflow: 'hidden',
              ...(glass ? { boxShadow: glassShadow } : null),
            }}>
              <svg width={size} height={size} viewBox="-3 -3 6 6"
                style={{ display: 'block', position: 'absolute', top: 0, left: 0 }}>
                {/* Glass sheen — neon only. A bright streak near the top-left
                    edge plus a thin reflection along the bottom edge, which is
                    what sells the thickness of the block. */}
                {glass && (
                  <>
                    <rect x="-2.6" y="-2.7" width="2.1" height="0.76" rx="0.30"
                      fill="white" opacity="0.30"/>
                    <rect x="-2.62" y="-2.68" width="2.12" height="0.24" rx="0.12"
                      fill="white" opacity="0.42"/>
                    <rect x="-2.5" y="2.42" width="3.2" height="0.16" rx="0.08"
                      fill="white" opacity="0.16"/>
                  </>
                )}
                {/* Dots — classic: dark on cream; DZ: deep green on cream with fine gold ring (zellige tile edge) */}
                {d.map(([dx, dy], i) => (
                  <g key={i}>
                    <circle cx={dx} cy={dy} r="0.52"
                      fill={classic ? '#1e0e00' : dz ? DZ.BORDER_DEEP : normal ? NM.DICE_INK : flag ? FLAG.DICE_INK : neon}
                      stroke={dz ? DZ.BORDER_GOLD : 'none'}
                      strokeWidth={dz ? '0.14' : '0'}
                      strokeOpacity={dz ? 0.72 : 0}/>
                    {/* Pips sit *in* the glass: a specular dot and a dark lip
                        give each one a rounded, embedded look (Neon only). */}
                    {glass && (
                      <>
                        <ellipse cx={dx - 0.15} cy={dy - 0.17} rx="0.19" ry="0.13"
                          fill="white" opacity="0.5"/>
                        <path d={`M ${dx - 0.30},${dy + 0.34} A 0.52,0.52 0 0 0 ${dx + 0.30},${dy + 0.34}`}
                          fill="none" stroke="black" strokeOpacity="0.30" strokeWidth="0.10"
                          strokeLinecap="round"/>
                      </>
                    )}
                  </g>
                ))}
              </svg>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}

// ─── Layout constants for corner dice panels ──────────────────────────────────
// Each panel hovers above/below its board corner, inset to the frame's own
// left/right edge (see PANEL_INSET below), flat (no rotation), and linked to
// the frame via a small connector "tail" so it reads as anchored rather than
// floating. Container's vertical padding must be ≥ PANEL_H+GAP so panels
// never clip into the header or status bar; horizontal padding is a small
// fixed BOARD_MARGIN since panels never overhang sideways.
const PANEL_W = 54;   // px — panel width
const PANEL_H = 78;   // px — panel height
const PANEL_GAP = 6;  // px — space between panel edge and board frame edge
// Board is portrait (narrower than tall), so board SIZE is bottlenecked by
// horizontal space, not vertical. Panels therefore hover above/below the frame
// (using the vertical headroom, which is plentiful) and hug the frame's own
// left/right edge horizontally instead of overhanging sideways — this keeps
// them fully outside the board while costing almost no extra board width.
const BOARD_MARGIN = 4;    // px — minimal side margin for the board frame itself
const PANEL_INSET  = 9;    // px — how far the panel sits inward from the frame's corner
// Connector tail — a small triangle inside the untouched PANEL_GAP buffer,
// pointing from the panel toward its board corner. TAIL_H + TAIL_GAP must
// stay ≤ PANEL_GAP so it never touches the frame.
const TAIL_W   = 5;   // px — half-width of the tail triangle
const TAIL_H   = 4;   // px — tail height
const TAIL_GAP = 2;   // px — clear buffer between the tail tip and the frame edge

// ─── Panel layout type — passed from GameBoardScreen so panels scale with vw ──
type PanelLayout = {
  panelW: number; panelH: number; panelGap: number; panelInset: number;
  tailW: number; tailH: number; tailGap: number;
};

// ─── Corner dice panel ────────────────────────────────────────────────────────
// Sits outside its board corner, flat and mirror-symmetric across both axes,
// with a small tail pointing at the frame so it reads as anchored, not
// floating. Vertical layout: colour dot + name → die face → TAP label →
// progress dots.
const CornerDice = memo(function CornerDice({
  player, anchor, game, isAI, lang, boardStyle,
  rolling, animDice, justLanded, lastDice,
  onRoll, canRoll, panelLayout, paused, speaking,
}: {
  player: number;
  anchor: 'tl' | 'tr' | 'bl' | 'br';
  game: E.GameState; isAI: boolean; lang: 'fr' | 'ar';
  rolling: boolean; animDice: number; justLanded: boolean; lastDice: number[];
  onRoll: () => void; canRoll: boolean;
  boardStyle?: BoardStyle;
  panelLayout: PanelLayout;
  paused?: boolean; // Neon exit-modal pause (see SETTLE_TRANSITION). Always false for Classic/DZ.
  speaking?: SpeakingKind | null; // Which kind of voice line this player is currently speaking.
}) {
  const col         = E.PLAYER_COLORS[player];
  const neon        = E.PLAYER_NEONS[player];
  const isActive    = game.activePlayer === player && game.phase !== 'done';
  const exists      = game.playerSlots.includes(player);
  const pieces      = game.pieces.filter(p => p.player === player);
  // DZ board only: Arabic AND French corner-panel labels use the requested
  // position-based copy. Classic, Neon, and the shared/global name constants
  // (used elsewhere, e.g. the winner UI) remain intact.
  const dzArabicNames = ['أصفر', 'أزرق', 'بني', 'أبيض'] as const;
  const dzFrenchNames = ['JAUNE', 'BLEU', 'MARRON', 'BLANC'] as const;
  const name = lang === 'ar'
    ? (boardStyle === 'dz' ? dzArabicNames[player] : E.PLAYER_NAMES_AR[player])
    : (boardStyle === 'dz' ? dzFrenchNames[player] : E.PLAYER_NAMES_FR[player]);
  const isRollingMe = rolling && isActive;
  const diceVal     = isActive ? animDice : (lastDice[player] || 1);
  const canTap      = canRoll && isActive;
  const isTop       = anchor === 'tl' || anchor === 'tr';
  const isClassic   = boardStyle === 'classic';
  const isDz        = boardStyle === 'dz';
  const isNeon      = boardStyle === 'neon';
  const isNormal    = boardStyle === 'normal';
  const isFlag      = boardStyle === 'flag';
  const clSolid     = CL_SOLID[player as 0|1|2|3];
  const clLight     = CL_LIGHT[player as 0|1|2|3];
  const clBorder    = CL_BORDER[player as 0|1|2|3];
  const dzColor     = DZ.HOME_COLORS[player as 0|1|2|3];
  const nmColor     = NM.HOME_COLORS[player as 0|1|2|3];
  const flagColor   = FLAG.HOME_COLORS[player as 0|1|2|3];
  // Speaking-indicator accent — follows each theme's "active" vocabulary so the
  // cue reads as native rather than bolted on (Classic: player solid, DZ: gold,
  // Neon: neon, Normal: flat player colour). The aura pairs it with the player's
  // own colour for the halo so the corner is still identifiable in every theme.
  const speechColor = isClassic ? clSolid : isDz ? DZ.BORDER_GOLD : isNormal ? nmColor : isFlag ? flagColor : neon;
  const speechBloom = isClassic ? clSolid : isDz ? dzColor : isNormal ? nmColor : isFlag ? flagColor : col;
  // Panel geometry shared by the card itself and its speaking aura, so the two
  // scale and round identically instead of drifting apart.
  const panelScale  = isActive ? 1.08 : 0.88;
  const panelRadius = isClassic ? 10 : 12;
  const panelOrigin = { tl: 'top left', tr: 'top right', bl: 'bottom left', br: 'bottom right' }[anchor];
  // Shadow module-level px constants with viewport-scaled values so panels
  // grow/shrink proportionally with the board on all phone sizes.
  // eslint-disable-next-line @typescript-eslint/no-shadow
  const { panelW: PANEL_W, panelH: PANEL_H, panelGap: PANEL_GAP, panelInset: PANEL_INSET, tailW: TAIL_W, tailH: TAIL_H, tailGap: TAIL_GAP } = panelLayout;

  // Wrapper hovers entirely above/below the frame (outside the board vertically)
  // while hugging the frame's own left/right edge horizontally — this avoids
  // eating into board WIDTH, which is the dimension that actually bottlenecks
  // the board's size on a portrait screen. Board frame has overflow:visible
  // so these render outside its bounds without being clipped.
  const pos = {
    tl: { top:    -(PANEL_H + PANEL_GAP), left:  PANEL_INSET },
    tr: { top:    -(PANEL_H + PANEL_GAP), right: PANEL_INSET },
    bl: { bottom: -(PANEL_H + PANEL_GAP), left:  PANEL_INSET },
    br: { bottom: -(PANEL_H + PANEL_GAP), right: PANEL_INSET },
  }[anchor];
  // Tail sits in the empty PANEL_GAP strip between the panel and the frame —
  // never overlaps the board itself.
  const tailPos = isTop
    ? { top: PANEL_H + TAIL_GAP }
    : { top: -(TAIL_H + TAIL_GAP) };
  const tailBorderSide = isTop ? 'borderTop' : 'borderBottom';

  if (!exists) {
    return (
      <div style={{ position: 'absolute', ...pos, width: PANEL_W, height: PANEL_H }}>
        <div style={{
          position: 'absolute', left: '50%', transform: 'translateX(-50%)', ...tailPos,
          width: 0, height: 0,
          borderLeft: `${TAIL_W}px solid transparent`,
          borderRight: `${TAIL_W}px solid transparent`,
          [tailBorderSide]: `${TAIL_H}px solid ${isClassic ? 'rgba(160,120,32,0.28)' : isDz ? 'rgba(201,162,39,0.22)' : isNormal ? 'rgba(46,93,184,0.35)' : isFlag ? 'rgba(3,69,37,0.45)' : 'rgba(255,255,255,0.05)'}`,
        }}/>
        <div style={{
          width: '100%', height: '100%',
          borderRadius: isClassic ? 10 : 16,
          background: isClassic ? 'rgba(240,228,190,0.45)' : isDz ? 'rgba(0,58,29,0.40)' : isNormal ? 'rgba(217,167,181,0.40)' : isFlag ? 'rgba(248,245,238,0.45)' : 'rgba(3,10,22,0.40)',
          border: `1px solid ${isClassic ? 'rgba(160,120,32,0.32)' : isDz ? 'rgba(201,162,39,0.28)' : isNormal ? 'rgba(46,93,184,0.40)' : isFlag ? 'rgba(3,69,37,0.35)' : 'rgba(255,255,255,0.04)'}`,
          opacity: 0.5,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: isClassic ? 'rgba(160,120,32,0.18)' : isDz ? 'rgba(201,162,39,0.22)' : isNormal ? 'rgba(46,93,184,0.30)' : isFlag ? 'rgba(3,69,37,0.25)' : '#1a2a40' }}/>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', ...pos, width: PANEL_W, height: PANEL_H, zIndex: 12 }}>
      {/* Speaking aura — sits behind the card, mirrors its scale/origin */}
      <SpeakingAura
        active={!!speaking}
        kind={speaking ?? 'primary'}
        ringColor={speechColor}
        bloomColor={speechBloom}
        panelW={PANEL_W}
        panelRadius={panelRadius}
        panelScale={panelScale}
        panelOrigin={panelOrigin}
        paused={paused}
      />
      {/* Connector tail — visually anchors the panel to its board corner */}
      <div style={{
        position: 'absolute', left: '50%', transform: 'translateX(-50%)', ...tailPos,
        width: 0, height: 0,
        borderLeft: `${TAIL_W}px solid transparent`,
        borderRight: `${TAIL_W}px solid transparent`,
        [tailBorderSide]: `${TAIL_H}px solid ${isClassic ? (isActive ? '#a07820' : 'rgba(160,120,32,0.32)') : isDz ? (isActive ? DZ.BORDER_GOLD : 'rgba(201,162,39,0.35)') : isNormal ? (isActive ? NM.DICE_FRAME : 'rgba(46,93,184,0.45)') : isFlag ? (isActive ? FLAG.DICE_FRAME : 'rgba(3,69,37,0.45)') : (isActive ? neon : col + '55')}`,
        filter: isClassic ? 'none' : isDz ? (isActive ? `drop-shadow(0 0 3px ${DZ.BORDER_GOLD}90)` : 'none') : isNormal ? 'none' : isFlag ? 'none' : (isActive ? `drop-shadow(0 0 3px ${neon})` : 'none'),
        transition: 'border-color 0.4s',
        pointerEvents: 'none',
      }}/>
      {/* Neon — outer half of the active card's breathing glow (the inner half
          is two spans inside the card, just below the card's opening tag).
          Each span carries one FIXED box-shadow state — one endpoint of the
          old neonPanelGlow loop — and only its opacity animates, so the glow
          breathes on the compositor. The old loop animated box-shadow on the
          card itself, and because that card has a backdrop-filter, every frame
          repainted the card AND the whole root layer behind it (~120 full
          paints/s while a Neon card glows). Sum of the two crossfading states
          reproduces the loop's endpoints exactly and the halfway blend within
          a blur-radius rounding. The spans mirror the card's scale/origin,
          fade out over 1.8 s ease-in-out on deactivation (restoring the smooth
          turn-change glow handover), and settle to the resting glow over
          0.3 s ease-out under the exit modal — the same curves as before. */}
      {isNeon && (
        <>
          <span aria-hidden style={{
            position: 'absolute', inset: 0, borderRadius: panelRadius,
            display: 'block', pointerEvents: 'none',
            boxShadow: `0 0 14px ${col}40`,
            transform: `scale(${panelScale})`,
            transformOrigin: panelOrigin,
            transition: `opacity ${paused ? '0.3s ease-out' : '1.8s ease-in-out'}, transform 0.38s ease-out`,
            ...(isActive && !paused
              ? { animation: 'neonPanelGlowA 1.8s ease-in-out infinite' }
              : { opacity: isActive ? 1 : 0 }),
          }}/>
          <span aria-hidden style={{
            position: 'absolute', inset: 0, borderRadius: panelRadius,
            display: 'block', pointerEvents: 'none',
            boxShadow: `0 0 28px ${neon}65`,
            transform: `scale(${panelScale})`,
            transformOrigin: panelOrigin,
            transition: `opacity ${paused ? '0.3s ease-out' : '1.8s ease-in-out'}, transform 0.38s ease-out`,
            ...(isActive && !paused
              ? { animation: 'neonPanelGlowB 1.8s ease-in-out infinite' }
              : { opacity: 0 }),
          }}/>
        </>
      )}
    <motion.div
      onClick={canTap ? () => {
        // handleRoll supplies Neon's, Classic's, and DZ's dedicated dice
        // cues. Only a future, still-uncategorized board style would reach
        // this generic fallback.
        if (!isNeon && !isClassic && !isDz) playPrimaryAction();
        onRoll();
      } : undefined}
      whileTap={canTap ? (isClassic ? { scale: 1.02 } : { scale: 0.91 }) : {}}
      animate={isClassic ? {
        scale: panelScale,
        opacity: isActive ? 1 : 0.72,
        boxShadow: isActive
          ? [
              `0 0 0 2px ${clLight}, 0 0 0 3.5px ${clBorder}, 0 5px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.82)`,
              `0 0 0 2px ${clLight}, 0 0 0 3.5px ${clBorder}, 0 9px 26px rgba(0,0,0,0.44), inset 0 1px 0 rgba(255,255,255,0.82)`,
              `0 0 0 2px ${clLight}, 0 0 0 3.5px ${clBorder}, 0 5px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.82)`,
            ]
          : `0 2px 8px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.65)`,
      } : isDz ? {
        scale: panelScale,
        opacity: isActive ? 1 : 0.74,
        boxShadow: isActive
          ? [
              `0 0 0 1.5px ${DZ.BORDER_GOLD}, 0 0 0 3.5px ${DZ.BORDER_DEEP}, 0 0 0 5px ${DZ.BORDER_GOLD}40, 0 6px 18px rgba(0,0,0,0.50), inset 0 1px 0 rgba(255,238,190,0.36)`,
              `0 0 0 1.5px ${DZ.BORDER_GOLD}, 0 0 0 3.5px ${DZ.BORDER_DEEP}, 0 0 0 7px ${DZ.BORDER_GOLD}62, 0 10px 28px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,238,190,0.52)`,
              `0 0 0 1.5px ${DZ.BORDER_GOLD}, 0 0 0 3.5px ${DZ.BORDER_DEEP}, 0 0 0 5px ${DZ.BORDER_GOLD}40, 0 6px 18px rgba(0,0,0,0.50), inset 0 1px 0 rgba(255,238,190,0.36)`,
            ]
          : `0 0 0 1px ${DZ.BORDER_GOLD}52, 0 0 0 2px ${DZ.BORDER_DEEP}88, 0 3px 12px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,238,190,0.14)`,
      } : isNormal ? {
        scale: panelScale,
        opacity: isActive ? 1 : 0.78,
        boxShadow: isActive
          ? `0 5px 14px rgba(0,0,0,0.35)`
          : `0 2px 8px rgba(0,0,0,0.22)`,
      } : isFlag ? {
        scale: panelScale,
        opacity: isActive ? 1 : 0.78,
        boxShadow: isActive
          ? `0 5px 14px rgba(0,0,0,0.35)`
          : `0 2px 8px rgba(0,0,0,0.22)`,
      } : {
        // Neon: the breathing glow is a CSS keyframe loop (see neonPanelGlow
        // below), not framer's per-frame boxShadow writes — the card also has a
        // backdrop-filter, so every JS write to it re-recorded and re-blurred
        // the panel ~once per frame forever. framer keeps only scale/opacity.
        scale: panelScale,
        opacity: isActive ? 1 : 0.68,
      }}
      transition={paused
        ? {
            scale:     { type: 'spring', stiffness: 260, damping: 28 },
            opacity:   { duration: 0.38, ease: 'easeOut' },
            boxShadow: SETTLE_TRANSITION,
          }
        : (isNormal || isFlag)
          ? {
              scale:     { type: 'spring', stiffness: 260, damping: 28 },
              opacity:   { duration: 0.38, ease: 'easeOut' },
              boxShadow: { duration: 0.3 },
            }
          : (isClassic || isDz)
          ? {
              scale:     { type: 'spring', stiffness: 260, damping: 28 },
              opacity:   { duration: 0.38, ease: 'easeOut' },
              boxShadow: { duration: isActive ? 1.6 : 0.3, repeat: isActive ? Infinity : 0, ease: 'easeInOut' },
            }
          : {
              scale:     { type: 'spring', stiffness: 260, damping: 28 },
              opacity:   { duration: 0.38, ease: 'easeOut' },
            }}
      style={{
        width: '100%', height: '100%',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'space-evenly',
        padding: isClassic ? '10px 4px 6px' : '6px 4px',
        borderRadius: panelRadius,
        // Neon glow: while active, the card itself carries NO shadow — the
        // breathing glow is drawn by four overlay spans (two outer siblings in
        // the wrapper, two inner children; see the Neon fragments around this
        // motion.div). Each span holds one FIXED box-shadow state and only its
        // opacity animates, which composites: the old keyframe loop animated
        // box-shadow directly on this card, and because the card has a
        // backdrop-filter, every frame of that loop repainted the card AND the
        // whole root layer behind it (~120 full paints per second while any
        // Neon card glows, idle or mid-move). Inactive keeps the resting
        // shadow; deactivation fades it in over 1.8 s via the CSS transition
        // below, exactly as before.
        ...(isNeon ? {
          boxShadow: isActive
            ? 'none'
            : `0 2px 12px rgba(0,0,0,0.55), 0 0 8px ${col}28`,
        } : {}),
        // Positioned so the speaking aura (zIndex 0, same wrapper) stays behind
        // the card instead of washing over its face.
        position: 'relative', zIndex: 1,
        cursor: canTap ? 'pointer' : 'default',
        background: isClassic
          ? `linear-gradient(168deg, #fefdf6 0%, #f6e9c6 45%, #ead5a0 100%)`
          : isDz
          ? (isActive
            ? `linear-gradient(160deg, #003820 0%, #001a0e 55%, ${dzColor}22 100%)`
            : `linear-gradient(160deg, #002814 0%, #00110a 55%, ${dzColor}10 100%)`)
          : isNormal
          ? NM.DICE_FRAME
          : isFlag
          ? FLAG.DICE_FRAME
          : (isActive
            ? `linear-gradient(145deg, ${col}38 0%, ${col}12 100%)`
            : `linear-gradient(145deg, ${col}26 0%, ${col}0e 100%)`),
        border: isClassic
          ? (isActive ? `1.5px solid ${clBorder}` : `1px solid rgba(160,120,32,0.48)`)
          : isDz
          ? `2px solid ${isActive ? DZ.BORDER_GOLD : DZ.BORDER_GOLD + '65'}`
          : isNormal
          ? 'none'
          : isFlag
          ? 'none'
          : `1.5px solid ${isActive ? neon : col + '55'}`,
        backdropFilter: (isClassic || isDz || isNormal || isFlag) ? 'none' : 'blur(10px)',
        WebkitBackdropFilter: (isClassic || isDz || isNormal || isFlag) ? 'none' : 'blur(10px)',
        transition: isNeon
          // While active the glow overlays fade on their own (see the spans),
          // so no box-shadow transition is wanted — activation swaps the
          // shadow instantly, exactly like the old keyframe loop did. On
          // deactivation the resting shadow fades in over 1.8 s ease-in-out
          // (0.3 s ease-out when the exit modal settles the board) — the same
          // curves the box-shadow transition always used.
          ? (isActive
              ? 'background 0.4s, border-color 0.4s'
              : `background 0.4s, border-color 0.4s, box-shadow ${paused ? '0.3s ease-out' : '1.8s ease-in-out'}`)
          : 'background 0.4s, border-color 0.4s',
        overflow: 'hidden',
        userSelect: 'none',
        // Tell mobile browsers this control is a tap, not a gesture candidate.
        // This removes touch gesture arbitration without changing the click
        // handler, animation, or hit area.
        touchAction: 'manipulation',
        // Scale grows toward the board corner so the active card "leans in" to the game
        transformOrigin: panelOrigin,
      }}
    >
      {/* Neon — inner half of the breathing glow: the inset shadows of the old
          loop, as two fixed states crossfaded by opacity (composited, see the
          outer spans' note). Absolutely positioned against the card's padding
          box, so the inset ring sits exactly where the card's own inset
          shadow used to start; first children, so the die and texts still
          paint above the glow as before. */}
      {isNeon && (
        <>
          <span aria-hidden style={{
            position: 'absolute', inset: 0, borderRadius: panelRadius,
            display: 'block', pointerEvents: 'none',
            boxShadow: `inset 0 0 10px ${col}14`,
            transition: `opacity ${paused ? '0.3s ease-out' : '1.8s ease-in-out'}`,
            ...(isActive && !paused
              ? { animation: 'neonPanelGlowA 1.8s ease-in-out infinite' }
              : { opacity: isActive ? 1 : 0 }),
          }}/>
          <span aria-hidden style={{
            position: 'absolute', inset: 0, borderRadius: panelRadius,
            display: 'block', pointerEvents: 'none',
            boxShadow: `inset 0 0 18px ${col}28`,
            transition: `opacity ${paused ? '0.3s ease-out' : '1.8s ease-in-out'}`,
            ...(isActive && !paused
              ? { animation: 'neonPanelGlowB 1.8s ease-in-out infinite' }
              : { opacity: 0 }),
          }}/>
        </>
      )}
      {/* Neon — keyframes for the active card's breathing glow and dot glow.
          Rendered only by the active, unpaused Neon card, so exactly one copy
          exists and it carries that player's col/neon. Same values, durations
          and ease-in-out curve as the former framer loops (1.8 s card, 1.4 s
          dot). */}
      {isNeon && isActive && !paused && (
        <style>{`@keyframes neonPanelGlowA { 0%, 100% { opacity: 1 } 50% { opacity: 0 } } @keyframes neonPanelGlowB { 0%, 100% { opacity: 0 } 50% { opacity: 1 } } @keyframes neonDotGlowA { 0%, 100% { opacity: 1 } 50% { opacity: 0 } } @keyframes neonDotGlowB { 0%, 100% { opacity: 0 } 50% { opacity: 1 } }`}</style>
      )}
      {/* Normal — dusty pink/mauve inner panel. The solid blue card body shows
          through around it as the two-tone "frame". Painted behind the content
          (negative z-index inside this stacking context) so the die/name sit
          on top of it. */}
      {isNormal && (
        <div style={{
          position: 'absolute', inset: 5, borderRadius: 7,
          background: NM.DICE_PANEL, zIndex: -1, pointerEvents: 'none',
        }}/>
      )}
      {isFlag && (
        <div style={{
          position: 'absolute', inset: 5, borderRadius: 7,
          background: FLAG.DICE_PANEL, zIndex: -1, pointerEvents: 'none',
        }}/>
      )}
      {/* DZ — zellige diamond lattice texture + corner najma rivets */}
      {isDz && (
        <svg width="100%" height="100%" viewBox={`0 0 ${PANEL_W} ${PANEL_H}`}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          <defs>
            {/* Repeating zellige tile: outer diamond outline + inner diamond fill */}
            <pattern id={`dz-zel-${player}`} x="0" y="0" width="9" height="9" patternUnits="userSpaceOnUse">
              <path d="M 4.5,0.5 L 8.5,4.5 L 4.5,8.5 L 0.5,4.5 Z"
                fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.45"/>
              <path d="M 4.5,2.8 L 6.2,4.5 L 4.5,6.2 L 2.8,4.5 Z"
                fill={DZ.BORDER_GOLD} opacity="0.55"/>
            </pattern>
          </defs>
          {/* Zellige texture — starts below the top colour stripe */}
          <rect x="0" y="6" width={PANEL_W} height={PANEL_H - 6}
            fill={`url(#dz-zel-${player})`}
            opacity={isActive ? 0.14 : 0.07}/>
          {/* Corner 8-point najma rivets */}
          {([[5,5],[PANEL_W-5,5],[5,PANEL_H-5],[PANEL_W-5,PANEL_H-5]] as const).map(([sx,sy],i) => (
            <polygon key={i} points={starPoints(sx, sy, 2.6, 1.05, 8)}
              fill={DZ.BORDER_GOLD} fillOpacity={isActive ? 0.92 : 0.50}/>
          ))}
        </svg>
      )}
      {/* Active edge shimmer — neon only */}
      {isActive && !isClassic && !isDz && !isNormal && !isFlag && (
        <motion.div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, height: 1.5,
          background: `linear-gradient(90deg, transparent, ${neon}cc, transparent)`,
          pointerEvents: 'none',
        }}
          animate={paused ? { opacity: 0.4 } : { opacity: [0.4, 1, 0.4] }}
          transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}
        />
      )}
      {/* Active edge shimmer — DZ gold */}
      {isActive && isDz && (
        <motion.div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, height: 1.5,
          background: `linear-gradient(90deg, transparent, ${DZ.BORDER_GOLD}cc, transparent)`,
          pointerEvents: 'none',
        }}
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity }}
        />
      )}
      {/* Classic — player-colour top stripe (mirrors board home-zone identity) */}
      {isClassic && (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, height: 7,
          background: clSolid,
          borderRadius: '8px 8px 0 0',
          opacity: isActive ? 1 : 0.68,
          pointerEvents: 'none',
          transition: 'opacity 0.4s',
        }}/>
      )}
      {/* DZ — player-colour top stripe + gold hairline (mirrors board home-zone identity) */}
      {isDz && (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, height: 5,
          background: dzColor,
          borderRadius: '8px 8px 0 0',
          opacity: isActive ? 1 : 0.60,
          pointerEvents: 'none',
          transition: 'opacity 0.4s',
        }}/>
      )}
      {isDz && (
        <div style={{
          position: 'absolute',
          top: 5, left: 0, right: 0, height: 1,
          background: 'linear-gradient(90deg, rgba(201,162,39,0.05) 0%, rgba(201,162,39,0.75) 26%, rgba(201,162,39,0.75) 74%, rgba(201,162,39,0.05) 100%)',
          pointerEvents: 'none',
        }}/>
      )}
      {/* Classic — antique-gold hairline under stripe */}
      {isClassic && (
        <div style={{
          position: 'absolute',
          top: 7, left: 0, right: 0, height: 1,
          background: 'linear-gradient(90deg, rgba(160,120,32,0.06) 0%, rgba(160,120,32,0.62) 28%, rgba(160,120,32,0.62) 72%, rgba(160,120,32,0.06) 100%)',
          pointerEvents: 'none',
        }}/>
      )}
      {/* Classic active — warm gold breath shimmer inside body */}
      {isActive && isClassic && (
        <motion.div style={{
          position: 'absolute',
          top: 9, left: 0, right: 0, height: 1.5,
          background: 'linear-gradient(90deg, transparent, rgba(220,180,55,0.52), transparent)',
          pointerEvents: 'none',
        }}
          animate={{ opacity: [0.18, 0.82, 0.18] }}
          transition={{ duration: 1.9, repeat: Infinity }}
        />
      )}
      {/* DZ active — warm gold breath shimmer inside body */}
      {isActive && isDz && (
        <motion.div style={{
          position: 'absolute',
          top: 7, left: 0, right: 0, height: 1.5,
          background: 'linear-gradient(90deg, transparent, rgba(201,162,39,0.55), transparent)',
          pointerEvents: 'none',
        }}
          animate={{ opacity: [0.18, 0.82, 0.18] }}
          transition={{ duration: 1.9, repeat: Infinity }}
        />
      )}

      {/* Colour indicator + name row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {/* DZ: crescent-and-star replaces plain dot — colour when inactive, gold when active */}
        {isDz ? (
          <svg width="11" height="9" viewBox="0 0 10 8"
            style={{ flexShrink: 0, opacity: isActive ? 1 : 0.62 }}>
            <path d={crescentPath(3.2, 4, 3.0, 4.8, 3.2, 2.5)}
              fill={isActive ? DZ.BORDER_GOLD : dzColor} fillRule="evenodd"/>
            <polygon points={starPoints(7.6, 2.8, 1.6, 0.65, 5)}
              fill={isActive ? DZ.BORDER_GOLD : dzColor}/>
          </svg>
        ) : (
          <motion.div
            // Neon: the active dot's breathing glow is two stacked overlay
            // spans (see the Neon branch inside) whose opacity crossfades run
            // the CSS loops neonDotGlowA/neonDotGlowB declared by the active
            // card above — the sum of the two fixed box-shadows, each fading
            // in as the other fades out, reproduces the old 3 px → 10 px
            // box-shadow breathing (identical at both endpoints and the
            // halfway blend within a rounding of the interpolated shadow)
            // while animating only opacity, which composites. Classic/DZ keep
            // their exact original framer loops.
            animate={(isClassic || isNormal || isFlag || isNeon) ? {} : (isActive
              ? (paused
                  ? { boxShadow: `0 0 3px ${neon}80` }
                  : { boxShadow: [`0 0 3px ${neon}80`, `0 0 10px ${neon}`, `0 0 3px ${neon}80`] })
              : {})}
            transition={paused ? SETTLE_TRANSITION : { duration: 1.4, repeat: Infinity }}
            style={{
              width: 6, height: 6, borderRadius: '50%',
              background: isClassic ? clSolid : isNormal ? nmColor : isFlag ? flagColor : col,
              flexShrink: 0,
              // Neon glow layers need an anchor: absolute, no offsets.
              position: isNeon ? 'relative' : undefined,
              boxShadow: isClassic ? `0 0 0 1px rgba(160,120,32,0.42)` : isNormal ? `0 0 0 1px rgba(58,58,58,0.28)` : isFlag ? `0 0 0 1px rgba(3,69,37,0.30)`
                : isNeon ? 'none'
                : undefined,
              opacity: isActive ? 1 : (isClassic ? 0.60 : isNormal ? 0.70 : isFlag ? 0.70 : 0.50),
            }}
          >
            {/* Neon-only glow overlays — exactly the old breathing's two
                box-shadow states, crossfaded by opacity so the loop runs on
                the compositor instead of repainting this layer 60×/s. An
                outer box-shadow only paints outside the 6×6 box, so the
                overlays never cover the dot's own face. */}
            {isNeon && isActive && (
              <>
                <span aria-hidden style={{
                  position: 'absolute', inset: 0, borderRadius: '50%',
                  display: 'block', pointerEvents: 'none',
                  boxShadow: `0 0 3px ${neon}80`,
                  ...(paused
                    ? { opacity: 1 }
                    : { animation: 'neonDotGlowA 1.4s ease-in-out infinite' }),
                }}/>
                <span aria-hidden style={{
                  position: 'absolute', inset: 0, borderRadius: '50%',
                  display: 'block', pointerEvents: 'none',
                  boxShadow: `0 0 10px ${neon}`,
                  ...(paused
                    ? { opacity: 0 }
                    : { animation: 'neonDotGlowB 1.4s ease-in-out infinite' }),
                }}/>
              </>
            )}
          </motion.div>
        )}
        <span style={{
          fontFamily: isDz ? 'Cairo, sans-serif' : 'Rajdhani, sans-serif', fontWeight: 700, fontSize: 9,
          color: isClassic
            ? (isActive ? CL_ARROW[player as 0|1|2|3] : 'rgba(100,70,20,0.48)')
            : isDz
            ? (isActive ? DZ.BORDER_GOLD : dzColor + 'B0')
            : isNormal
            ? (isActive ? NM.DICE_INK : 'rgba(58,58,58,0.55)')
            : isFlag
            ? (isActive ? FLAG.DICE_INK : 'rgba(31,74,46,0.55)')
            : (isActive ? neon : col + '90'),
          letterSpacing: '0.06em', textTransform: 'uppercase',
          lineHeight: 1,
          textShadow: 'none',
        }}>
          {isDz && lang === 'fr' ? name : name.slice(0, 4)}
        </span>
        <SpeakingIndicator color={speechColor} active={!!speaking}/>
        {isAI && <Bot size={8} color={isClassic ? 'rgba(80,50,10,0.42)' : isDz ? 'rgba(201,162,39,0.60)' : isNormal ? 'rgba(58,58,58,0.45)' : isFlag ? 'rgba(31,74,46,0.50)' : 'rgba(255,255,255,0.30)'} style={{ flexShrink: 0 }}/>}
      </div>

      {/* Die face with pulse ring — perspective establishes the 3D rendering context */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', perspective: '300px' }}>
        {canTap && !rolling && (
          <motion.div style={{
            position: 'absolute', inset: -6, borderRadius: 10,
            border: `1.5px solid ${isClassic ? clBorder : isDz ? DZ.BORDER_GOLD : isNormal ? NM.DICE_INK : isFlag ? FLAG.DICE_INK : neon}`,
            pointerEvents: 'none',
          }}
            animate={paused ? { scale: 1, opacity: 0.80 } : { scale: [1, 1.22, 1], opacity: [0.80, 0, 0.80] }}
            transition={paused ? SETTLE_TRANSITION : { duration: 1.5, repeat: Infinity }}
          />
        )}
        <DieFace
          value={diceVal} neon={neon} col={col}
          size={36}
          rolling={isRollingMe}
          justLanded={justLanded && isActive}
          dim={!isActive}
          classic={isClassic}
          dz={isDz}
          normal={isNormal}
          flag={isFlag}
          paused={paused}
        />
      </div>

      {/* TAP / rolling label — fixed height so panel doesn't resize */}
      <div style={{ height: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <AnimatePresence mode="wait">
          {canTap && !isRollingMe ? (
            <motion.span key="tap"
              initial={{ opacity: 0, y: 2 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              style={{
                fontFamily: isDz ? 'Cairo, sans-serif' : 'Rajdhani, sans-serif', fontSize: 9, fontWeight: 700,
                color: isClassic ? CL_ARROW[player as 0|1|2|3] : isDz ? DZ.BORDER_GOLD : isNormal ? NM.DICE_INK : isFlag ? FLAG.DICE_INK : neon, letterSpacing: '0.08em',
                textShadow: isClassic || isNormal || isFlag ? 'none' : isDz ? `0 0 4px ${DZ.BORDER_GOLD}66` : `0 0 7px ${neon}`,
              }}>
              {lang === 'ar' ? 'ارمِ' : 'TAP'}
            </motion.span>
          ) : isRollingMe ? (
            <motion.span key="roll"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ fontFamily: isDz ? 'Cairo, sans-serif' : 'Rajdhani, sans-serif', fontSize: 9, color: isClassic ? 'rgba(100,70,20,0.38)' : isDz ? 'rgba(220,200,150,0.42)' : isNormal ? 'rgba(58,58,58,0.45)' : isFlag ? 'rgba(31,74,46,0.45)' : 'rgba(255,255,255,0.40)' }}>
              …
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Token progress dots */}
      <div style={{ display: 'flex', gap: 4 }}>
        {[0, 1, 2, 3].map(i => {
          const p  = pieces[i];
          const st = !p ? 'none'
                   : p.relPos === E.FINISHED_POS ? 'done'
                   : p.relPos >= 0 ? 'on'
                   : 'home';
          return (
            <div key={i} style={{
              width: 5, height: 5, borderRadius: '50%',
              background: isClassic
                ? (st === 'done' ? clSolid : st === 'on' ? `${clSolid}bb` : st === 'home' ? `${clSolid}50` : 'rgba(180,140,40,0.10)')
                : isDz
                ? (st === 'done' ? DZ.BORDER_GOLD : st === 'on' ? dzColor : st === 'home' ? `${dzColor}55` : 'rgba(201,162,39,0.12)')
                : isNormal
                ? (st === 'done' ? nmColor : st === 'on' ? nmColor : st === 'home' ? `${nmColor}50` : 'rgba(58,58,58,0.15)')
                : isFlag
                ? (st === 'done' ? flagColor : st === 'on' ? flagColor : st === 'home' ? `${flagColor}50` : 'rgba(3,69,37,0.15)')
                : (st === 'done' ? neon : st === 'on' ? col : `${col}35`),
              border: `0.5px solid ${isClassic ? (st !== 'none' ? `${clBorder}72` : 'rgba(160,120,32,0.26)') : isDz ? (st !== 'none' ? `${DZ.BORDER_GOLD}80` : 'rgba(201,162,39,0.25)') : isNormal ? (st !== 'none' ? 'rgba(58,58,58,0.40)' : 'rgba(58,58,58,0.18)') : isFlag ? (st !== 'none' ? 'rgba(3,69,37,0.35)' : 'rgba(3,69,37,0.15)') : col + '45'}`,
              boxShadow: (isClassic || isDz || isNormal || isFlag)
                ? 'none'
                : (st === 'done' ? `0 0 5px ${neon}` : 'none'),
              transition: 'all 0.3s',
            }}/>
          );
        })}
      </div>
      {/* DZ — inner deep-green hairline: gold outer border + green inner = double-frame */}
      {isDz && (
        <div style={{
          position: 'absolute', inset: 0,
          borderRadius: 11,
          border: `1px solid rgba(0,58,24,0.92)`,
          pointerEvents: 'none',
        }}/>
      )}
    </motion.div>
    </div>
  );
});

// ─── Speaking cue ─────────────────────────────────────────────────────────────
// Two layers, one hierarchy: the aura (dominant) and the equalizer (supporting).
//
// SpeakingAura is the primary "this player has the floor" signal — a glowing
// ring plus a soft halo wrapped around the whole corner panel, in that player's
// own theme colour, breathing for as long as the clip is audible. It enters
// with a quick scale pop and a one-shot expanding ring so the eye is pulled to
// the corner the instant a line starts; a reply (a player answering back) gets
// a hotter ring, a faster breath, and a second burst, which is what gives the
// exchange its "stepping up to answer" duel read.
//
// Everything is derived from the live panel geometry (`panelLayout`), never
// hard-coded px, so it scales with the board on every phone size. The aura
// mirrors the panel's own scale/transform-origin animation so ring and panel
// stay concentric while the active-player card leans in.
const SPEAK_RING_RATIO  = 0.085; // ring offset outside the panel, share of panel width
const SPEAK_BLOOM_RATIO = 0.26;  // soft halo reach, share of panel width
const SPEAK_BREATH_S    = { primary: 1.2, reply: 0.86 }; // pulse period per line kind

const SpeakingAura = memo(function SpeakingAura({
  active, kind, ringColor, bloomColor, panelW, panelRadius, panelScale, panelOrigin, paused,
}: {
  active: boolean;
  kind: SpeakingKind;
  ringColor: string;
  bloomColor: string;
  panelW: number;
  panelRadius: number;
  panelScale: number;
  panelOrigin: string;
  paused?: boolean; // Neon exit-modal stillness (see SETTLE_TRANSITION)
}) {
  // `still` covers both reasons to hold the aura at a resting frame: the user's
  // reduced-motion preference and the Neon exit-modal pause. Either way the ring
  // and halo stay fully visible — only the looping motion stops.
  const shouldReduceMotion = useReducedMotion() || !!paused;
  const isReply = kind === 'reply';
  const ring    = Math.max(3, Math.round(panelW * SPEAK_RING_RATIO));
  const bloom   = Math.max(9, Math.round(panelW * SPEAK_BLOOM_RATIO));
  const breath  = isReply ? SPEAK_BREATH_S.reply : SPEAK_BREATH_S.primary;
  const near    = isReply ? 14 : 10;
  const far     = isReply ? 30 : 22;

  return (
    <AnimatePresence>
      {active && (
        <motion.div key="speaking-aura" aria-hidden
          initial={{ opacity: 0, scale: panelScale }}
          animate={{ opacity: 1, scale: panelScale }}
          exit={{ opacity: 0, scale: panelScale }}
          transition={{
            opacity: { duration: shouldReduceMotion ? 0.16 : 0.2, ease: 'easeOut' },
            scale:   { type: 'spring', stiffness: 260, damping: 28 },
          }}
          style={{
            position: 'absolute', inset: 0, zIndex: 0,
            pointerEvents: 'none', transformOrigin: panelOrigin,
          }}>
          {/* Entrance pop — one quick overshoot, then the breathing takes over */}
          <motion.div
            initial={{ scale: shouldReduceMotion ? 1 : 0.8 }}
            animate={{ scale: shouldReduceMotion ? 1 : [0.8, 1.08, 1] }}
            transition={shouldReduceMotion
              ? { duration: 0.16 }
              : { duration: 0.38, times: [0, 0.45, 1], ease: 'easeOut' }}
            style={{ position: 'absolute', inset: 0 }}>

            {/* Halo — gives the glow mass so it reads from across the board */}
            <motion.div
              animate={shouldReduceMotion
                ? { opacity: 0.55 }
                : { opacity: [0.34, 0.72, 0.34], scale: [1, 1.05, 1] }}
              transition={shouldReduceMotion
                ? { duration: 0.16 }
                : { duration: breath, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                position: 'absolute', inset: -bloom,
                borderRadius: panelRadius + bloom,
                background: `radial-gradient(closest-side, ${bloomColor}70 0%, ${bloomColor}2e 58%, ${bloomColor}00 100%)`,
              }}/>

            {/* Ring — the dominant cue, in the player's theme accent */}
            <motion.div
              animate={shouldReduceMotion
                ? { boxShadow: `0 0 0 2px ${ringColor}99, 0 0 ${near}px ${ringColor}aa, 0 0 ${far}px ${ringColor}55` }
                : {
                    boxShadow: [
                      `0 0 0 1px ${ringColor}55, 0 0 ${near}px ${ringColor}77, 0 0 ${far}px ${ringColor}33`,
                      `0 0 0 ${isReply ? 3 : 2}px ${ringColor}aa, 0 0 ${Math.round(near * 1.7)}px ${ringColor}cc, 0 0 ${Math.round(far * 1.5)}px ${ringColor}66`,
                      `0 0 0 1px ${ringColor}55, 0 0 ${near}px ${ringColor}77, 0 0 ${far}px ${ringColor}33`,
                    ],
                  }}
              transition={shouldReduceMotion
                ? { duration: 0.16 }
                : { duration: breath, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                position: 'absolute', inset: -ring,
                borderRadius: panelRadius + ring,
                border: `${isReply ? 2 : 1.5}px solid ${ringColor}`,
              }}/>

            {/* Challenge burst — one-shot expanding ring on entry (two for a reply) */}
            {!shouldReduceMotion && [0, ...(isReply ? [0.16] : [])].map((delay, i) => (
              <motion.div key={i}
                initial={{ scale: 0.94, opacity: isReply ? 0.9 : 0.7 }}
                animate={{ scale: isReply ? 1.5 : 1.32, opacity: 0 }}
                transition={{ duration: isReply ? 0.62 : 0.5, delay, ease: 'easeOut' }}
                style={{
                  position: 'absolute', inset: -ring,
                  borderRadius: panelRadius + ring,
                  border: `${isReply ? 2 : 1.5}px solid ${ringColor}`,
                  transformOrigin: 'center',
                }}/>
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

// ─── SpeakingPawnPulse ────────────────────────────────────────────────────────
// The board-piece companion to the corner SpeakingAura: a quiet per-pawn
// "speaking echo" for capture voice lines. While the الأكل line is audible the
// captor's pawn breathes here; while its رد الأكل reply is audible the victim's
// pawn does. Rendered inside the pawn's own SVG group (under the piece body, in
// board-cell units) so it rides along with stacking scales and position
// springs, and scaled to the pawn — roughly 1.5–1.8× the piece radius, never
// panel-scale. One breathing radial glow plus a slow sonar-style echo ring (a
// second, brighter phase-offset ring for a reply, mirroring the aura's hotter
// reply treatment). Colours reuse the exact per-theme speaking tokens the aura
// uses (Classic: the player's solid; DZ: gold ring + home-colour glow; Neon:
// the player's neon), so the read stays consistent at every size.
//
// All animation is attribute-based (r/opacity only — no transforms), so the
// echo can never fight the pawn group's own transform pipeline. Under reduced
// motion (or the Neon exit-modal pause) it becomes a static hairline ring +
// steady glow: a calm highlight, never absent.
const PULSE_RING_R0  = 0.30;  // echo birth radius — just outside the pawn body
const PULSE_RING_R1  = 0.58;  // echo fade-out radius (~1.8× pawn radius)
const PULSE_GLOW_R   = 0.50;  // breathing halo radius (~1.5× pawn radius)
const PULSE_BREATH_S = { primary: 1.3, reply: 0.95 } as const; // ping period per line kind

const SpeakingPawnPulse = memo(function SpeakingPawnPulse({
  kind, ringColor, glowColor, glowId, reduced,
}: {
  kind: SpeakingKind;   // 'primary' = captor speaking, 'reply' = victim answering
  ringColor: string;
  glowColor: string;
  glowId: string;       // per-player id for the pulse's own local radial gradient
  reduced: boolean;     // prefers-reduced-motion or Neon exit-modal stillness
}) {
  const isReply = kind === 'reply';
  const period  = isReply ? PULSE_BREATH_S.reply : PULSE_BREATH_S.primary;
  const ringW   = isReply ? 0.034 : 0.026;
  const pingHi  = isReply ? 0.5  : 0.4;   // echo peak opacity

  // Root carries the whole presence lifecycle (fade in on mount, fade out on
  // the line's end — exactly SpeakingAura's structure) so the looping children
  // never have to fight their own infinite `animate` with an `exit` on the
  // same opacity value.
  return (
    <motion.g pointerEvents="none" aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: reduced ? 0.16 : 0.22, ease: 'easeOut' } }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0.16 : 0.22, ease: 'easeIn' } }}>
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%"  stopColor={glowColor} stopOpacity="0.50"/>
          <stop offset="55%" stopColor={glowColor} stopOpacity="0.20"/>
          <stop offset="100%" stopColor={glowColor} stopOpacity="0"/>
        </radialGradient>
      </defs>

      {/* Breathing halo — soft radial glow that gives the echo its mass without
          washing out the pawn (drawn under the body, peak centre alpha ≈ 0.31). */}
      <motion.circle cx={0} cy={0} r={PULSE_GLOW_R} fill={`url(#${glowId})`}
        initial={{ opacity: 0 }}
        animate={reduced
          ? { opacity: 0.55 }
          : { opacity: [0.32, 0.62, 0.32], transition: { duration: period, repeat: Infinity, ease: 'easeInOut' } }}
        transition={reduced ? { duration: 0.18, ease: 'easeOut' } : undefined}
      />

      {/* Sonar echo — one ring per breath, born at the pawn's edge and fading
          as it expands. Replies run a hotter, faster echo plus a second
          phase-offset ring (the aura's "answering back" doubling, at pawn
          scale). Attribute-only animation (r + opacity): no transform-origin
          concerns inside the translated pawn group. The mid keyframe keeps the
          ring travelling outward for the whole period so it never stalls. */}
      {!reduced && (isReply ? [0, period / 2] : [0]).map((delay, i) => (
        <motion.circle key={i} cx={0} cy={0} fill="none"
          stroke={ringColor} strokeWidth={ringW} strokeLinecap="round"
          initial={{ r: PULSE_RING_R0, opacity: 0 }}
          animate={{
            r: [PULSE_RING_R0, PULSE_RING_R0 + (PULSE_RING_R1 - PULSE_RING_R0) * 0.55, PULSE_RING_R1],
            opacity: [0, pingHi - i * 0.08, 0],
            transition: {
              duration: period,
              times: [0, 0.22, 1],
              delay,
              repeat: Infinity,
              ease: 'easeOut',
            },
          }}
        />
      ))}

      {/* Reduced-motion highlight — the echo held still: a calm hairline ring
          and the steady glow above, so the cue stays legible without motion. */}
      {reduced && (
        <motion.circle cx={0} cy={0} r={0.36} fill="none"
          stroke={ringColor} strokeWidth={0.026}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        />
      )}
    </motion.g>
  );
});

// ─── Threat markers (التهديد) ─────────────────────────────────────────────────
// Board-state warning pair, drawn beside the pawn body exactly like the
// capture speaking echo above but with its own SHAPE + MOTION signature so a
// threat is never mistaken for a capture reaction or a moveable piece:
//
//   • the *threatened* piece (target, B) — a crisp amber "!" danger beacon
//     that hovers just above the crown and thumps in a nervous double-beat.
//     Icon language (glyph, not a ring) → unmistakably "this piece is in
//     danger", and its jitter reads as *anxious*, never "tap me".
//
//   • the *threatening* piece (attacker, A) — a crimson predatory-eye glyph
//     mounted above the crown, the same icon language as the target's "!".
//     An almond lid + vertical slit pupil: hunt, not a viewfinder. A slow
//     watching pulse (opacity) is the motion signature — menacing, never
//     the beacon's nervous tremble and never a "tap me" halo.
//
// Both glyphs are deliberately hard-edged and avoid any soft radial glow,
// breathing ring, or round sonar silhouette — the three things the moveable
// halo and the capture echo share — so the threat reads at a glance. Colours
// are board-level hazard tokens shared by all four players (NOT the player
// palette the capture echo uses), tuned once per board theme so they sit
// legibly on every felt. Glyph animations keep a single motion-owner per
// element (translate x/y + opacity), rendered outside the pawn's arc/squash
// transform group, so they never fight the pawn's own transform pipeline.
const THREAT_TARGET_TOKENS = {
  classic: { badge: '#E8890C', mark: '#241300', rim: '#FFE9A6' },
  dz:      { badge: '#D98A10', mark: '#2A1700', rim: '#F6D18A' },
  neon:    { badge: '#FFB340', mark: '#1A0E00', rim: '#FFE08A' },
} as const;
const THREAT_ATTACKER_TOKENS = {
  classic: { frame: '#C3172B', rim: '#FF7A6E' },
  dz:      { frame: '#A21B22', rim: '#E06A52' },
  neon:    { frame: '#FF3B30', rim: '#FF7A6B' },
} as const;

// Danger beacon — sits just above the pawn's crown/finial, drawn OVER the
// piece so it reads as a mounted alert (the moveable halo and capture echo
// live *behind* the pawn). Filled amber triangle with a dark "!" and a warm
// rim, trembling like a startled character.
const THREAT_BEACON_X  = 0;       // beacon horizontal offset (dead-centre)
const THREAT_BEACON_Y  = -0.60;   // beacon centre height above the pawn (clears Neon's antenna + DZ finial)
const THREAT_BEACON_W  = 0.34;    // triangle width  (~0.34 board units, bold enough to read on a phone pawn)
const THREAT_BEACON_H  = 0.30;    // triangle height
const THREAT_BEACON_S  = 1.05;    // nervous panic rhythm (two thumps + rest)

// Predatory eye — sits at the same mounted-alert height as the beacon so the
// pair shares one icon language (glyph above the crown, not a frame around
// the body). Almond lid + vertical slit; slow watching pulse.
const THREAT_EYE_X  = 0;
const THREAT_EYE_Y  = -0.60;   // matches THREAT_BEACON_Y (clears Neon antenna + DZ finial)
const THREAT_EYE_W  = 0.38;    // almond width
const THREAT_EYE_H  = 0.22;    // almond height
const THREAT_EYE_S  = 1.66;    // slow "watching" rhythm (was the reticle lock beat)

/** Which half of a threat pair a pawn carries. */
type ThreatRole = 'target' | 'attacker';

const ThreatTargetBeacon = memo(function ThreatTargetBeacon({
  badge, mark, rim, reduced,
}: {
  badge: string; // amber triangle fill
  mark: string;  // the "!" ink
  rim: string;   // warm contrast rim
  reduced: boolean; // prefers-reduced-motion or Neon exit-modal stillness
}) {
  // The exclamation bar + dot are drawn so they read at the size of a phone
  // pawn: a thick rounded bar and a bold dot, inside a soft-triangle badge.
  const hw  = THREAT_BEACON_W / 2;
  const tri = `M 0,${-THREAT_BEACON_H * 0.56} L ${hw},${THREAT_BEACON_H * 0.42} L ${-hw},${THREAT_BEACON_H * 0.42} Z`;

  return (
    <motion.g pointerEvents="none" aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: reduced ? 0.16 : 0.22, ease: 'easeOut' } }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0.16 : 0.22, ease: 'easeIn' } }}>
      <motion.g
        initial={{ x: THREAT_BEACON_X, y: THREAT_BEACON_Y, opacity: 0 }}
        animate={
          reduced
            ? { x: THREAT_BEACON_X, y: THREAT_BEACON_Y, opacity: 0.96 }
            : {
                // A frightened double-thump bob with a tiny side-to-side tremble:
                // a *nervous* cue, the opposite of a calm "select me" halo. x/y
                // are motion-owned so the group never fights it via transform.
                x: [THREAT_BEACON_X, THREAT_BEACON_X + 0.018, THREAT_BEACON_X - 0.018, THREAT_BEACON_X + 0.010, THREAT_BEACON_X],
                y: [THREAT_BEACON_Y, THREAT_BEACON_Y - 0.05, THREAT_BEACON_Y, THREAT_BEACON_Y - 0.032, THREAT_BEACON_Y],
                opacity: [0.86, 1, 0.9, 1, 0.86],
                transition: { duration: THREAT_BEACON_S, times: [0, 0.22, 0.44, 0.66, 1], repeat: Infinity, ease: 'easeInOut' },
              }
        }
        transition={reduced ? { duration: 0.18, ease: 'easeOut' } : undefined}
      >
        {/* Drop shadow that floats the badge off the board so it reads as
            hovering alert above the crown — kept just under the triangle's
            base (never wider than the badge) so it stays tidy at pawn scale. */}
        <ellipse cx={0} cy={THREAT_BEACON_H * 0.46} rx={THREAT_BEACON_W * 0.50} ry={THREAT_BEACON_H * 0.11}
          fill="rgba(0,0,0,0.30)" />

        {/* Warning triangle — hard-edged, no glow, a different shape language
            from the moveable halo's soft ring and the capture echo's glow. */}
        <path d={tri} fill={badge}
          stroke={rim} strokeWidth={0.016} strokeLinejoin="round" />
        {/* Subtle top-light sheen on the badge face for a little cartoon hug. */}
        <ellipse cx={-hw * 0.34} cy={-THREAT_BEACON_H * 0.22} rx={THREAT_BEACON_W * 0.16} ry={THREAT_BEACON_H * 0.11}
          fill="white" fillOpacity="0.34" />

        {/* The "!" — bar + dot, crisp dark ink on amber, bold enough to read
            at phone scale. The bar is thick and rounded so it never thins to a
            hairline when the pawn shrinks on a crowded cell. */}
        <rect x={-0.020} y={-THREAT_BEACON_H * 0.27} width={0.040} height={THREAT_BEACON_H * 0.45}
          rx={0.020} fill={mark} />
        <circle cx={0} cy={THREAT_BEACON_H * 0.20} r={0.032} fill={mark} />
      </motion.g>
    </motion.g>
  );
});

const ThreatPredatorEye = memo(function ThreatPredatorEye({
  frame, rim, reduced,
}: {
  frame: string; // crimson almond fill
  rim: string;   // warm iris / lid highlight
  reduced: boolean;
}) {
  // Almond lid — a horizontal eye that reads at phone-pawn scale as a single
  // glyph (the "!" of the hunt side), not a cartoon face. Symmetric cubic
  // lids, pointed corners, no extra lashes or gore.
  const hw = THREAT_EYE_W / 2;
  const hh = THREAT_EYE_H / 2;
  const almond = `M ${-hw},0 C ${-hw * 0.55},${-hh} ${hw * 0.55},${-hh} ${hw},0 C ${hw * 0.55},${hh} ${-hw * 0.55},${hh} ${-hw},0 Z`;

  return (
    <motion.g pointerEvents="none" aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: reduced ? 0.16 : 0.22, ease: 'easeOut' } }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0.16 : 0.22, ease: 'easeIn' } }}>
      <motion.g
        initial={{ x: THREAT_EYE_X, y: THREAT_EYE_Y, opacity: 0 }}
        animate={
          reduced
            ? { x: THREAT_EYE_X, y: THREAT_EYE_Y, opacity: 0.96 }
            : {
                // Slow watching pulse — the predator holds still and *looks*.
                // Opacity only (no tremble, no inward snap) so it never
                // rhymes with the beacon's panic or a movable halo.
                x: THREAT_EYE_X,
                y: THREAT_EYE_Y,
                opacity: [0.78, 1, 0.78],
                transition: { duration: THREAT_EYE_S, times: [0, 0.48, 1], repeat: Infinity, ease: 'easeInOut' },
              }
        }
        transition={reduced ? { duration: 0.18, ease: 'easeOut' } : undefined}
      >
        <ellipse cx={0} cy={hh * 0.92} rx={hw * 0.72} ry={hh * 0.28}
          fill="rgba(0,0,0,0.30)" />
        <path d={almond} fill={frame} stroke={rim} strokeWidth={0.016} strokeLinejoin="round" />
        {/* Iris disc — a slightly warmer well that the slit sits in. */}
        <ellipse cx={0} cy={0} rx={hh * 0.72} ry={hh * 0.72}
          fill={rim} fillOpacity={0.42} />
        {/* Vertical slit pupil — the hunt mark, analog of the beacon's "!". */}
        <ellipse cx={0} cy={0} rx={0.018} ry={hh * 0.62}
          fill="rgba(12,2,2,0.92)" />
        <ellipse cx={-hw * 0.22} cy={-hh * 0.28} rx={hw * 0.16} ry={hh * 0.18}
          fill="white" fillOpacity="0.38" />
      </motion.g>
    </motion.g>
  );
});

// ─── Escape marker (الهروب) ────────────────────────────────────────────────────
// The closing half of the التهديد pair — and the mirror image of it in every
// respect:
//
//   • The threat markers are a *state*: they live exactly as long as the danger
//     does (an amber "!" beacon on the threatened piece, a crimson predator eye
//     on the attacker). An escape is a *moment*: the threatened piece has
//     slipped out of its attacker's 1-2 square range and the tension broke. So
//     this marker plays once, on the escaping piece, and dissolves — it is
//     never a persistent badge.
//
//   • Same icon language as the threat pair — board-level per-theme tokens, a
//     filled badge above the crown with a pale rim, a soft contact shadow, a
//     top-left sheen, dark ink inside — but every cue is inverted: merged soft
//     lobes instead of the triangle's hard warning edges, cool sea-glass mint
//     instead of amber / crimson hazard, a single drifting exhale instead of a
//     looping nervous tremble or a slow watching pulse.
//
//   • Deliberately *not* celebratory — no star, no burst, no ring, no upward
//     "win" pop: those belong to the capture VFX. This reads as released
//     tension, the board taking a breath.
//
// Placement is offset to the upper-right of the crown instead of dead-centre
// like the threat glyphs, because the same piece can escape one attacker and
// fall under another's in the same move — the two markers have to be able to
// coexist on one pawn without stacking on each other.
const ESCAPE_RELIEF_TOKENS = {
  classic: { puff: '#17917E', wisp: '#25A48E', ink: '#04241E', rim: '#D6F5ED' },
  dz:      { puff: '#4CBEA6', wisp: '#6CDCC4', ink: '#03382C', rim: '#E8FBF5' },
  neon:    { puff: '#4BDCBA', wisp: '#79FFE1', ink: '#04291F', rim: '#E5FFF8' },
} as const;

// Drawn as a union of same-fill circles over a rounded base, so the silhouette
// has no internal seams; the pale rim is the very same union grown by
// ESCAPE_RIM_W and drawn behind the fill, which keeps one clean outline without
// stroking every lobe.
const ESCAPE_RIM_W   = 0.017;
const ESCAPE_LOBES = [
  { cx: -0.092, cy:  0.004, r: 0.062 },
  { cx:  0.000, cy: -0.042, r: 0.092 },
  { cx:  0.092, cy:  0.004, r: 0.062 },
] as const;
const ESCAPE_BASE = { x: -0.150, y: 0.004, w: 0.300, h: 0.072, rx: 0.036 } as const;

// Sized to sit at the same weight as the threat glyphs (~0.32 × 0.24 board
// units) so both halves of the pair read identically on a phone pawn.
const ESCAPE_PUFF_X  =  0.32;   // off the upper-right shoulder of the crown (the threat glyphs own dead-centre)
const ESCAPE_PUFF_Y  = -0.60;   // same mounted-alert height as THREAT_BEACON_Y
const ESCAPE_DRIFT_X =  0.028;  // the breath slips sideways as it thins out…
const ESCAPE_DRIFT_Y =  0.075;  // …and rises
const ESCAPE_PUFF_HOLD_MS = 950; // one exhale: bloom → drift → dissolve
const ESCAPE_PUFF_FADE_S  = 0.30; // unmount fade (AnimatePresence exit)

const EscapeReliefMarker = memo(function EscapeReliefMarker({
  puff, wisp, ink, rim, reduced, onDone,
}: {
  puff: string;    // cloud fill — cool relief mint
  wisp: string;    // the two wisps of escaping air
  ink: string;     // the exhale curls inside the cloud
  rim: string;     // pale rim + sheen
  reduced: boolean; // prefers-reduced-motion, or the Neon exit-modal stillness
  onDone: () => void; // fires once, when the exhale has finished
}) {
  // Armed exactly once per marker: a parent re-render (the pawn is still
  // settling onto its tile) must never restart the exhale mid-flight.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => onDoneRef.current(), ESCAPE_PUFF_HOLD_MS);
    return () => clearTimeout(t);
  }, []);

  const holdS = ESCAPE_PUFF_HOLD_MS / 1000;

  return (
    <motion.g pointerEvents="none" aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: reduced ? 0.16 : 0.14, ease: 'easeOut' } }}
      exit={{ opacity: 0, transition: { duration: ESCAPE_PUFF_FADE_S, ease: 'easeIn' } }}>
      {/* Drift — one slow exhale away from the crown. x/y are motion-owned, so
          the group never fights the pawn's own transform pipeline, and the
          translation lives outside the scale group below so the two compose. */}
      <motion.g
        initial={{ x: ESCAPE_PUFF_X, y: ESCAPE_PUFF_Y }}
        animate={{
          x: reduced ? ESCAPE_PUFF_X : ESCAPE_PUFF_X + ESCAPE_DRIFT_X,
          y: reduced ? ESCAPE_PUFF_Y : ESCAPE_PUFF_Y - ESCAPE_DRIFT_Y,
        }}
        transition={reduced
          ? { duration: 0.16, ease: 'easeOut' }
          : { duration: holdS, ease: 'easeOut' }}
      >
        {/* Bloom + dissolve — the breath swells once and thins out to nothing.
            No repeat: a one-shot cue, not a state marker. The group is centred
            on (0,0), so scaling grows the puff from its own middle. */}
        <motion.g
          initial={{ scale: 0.84, opacity: 0 }}
          animate={reduced
            ? { scale: 1, opacity: 0.95 }
            : { scale: [0.84, 1, 1.03, 1.06], opacity: [0, 0.95, 0.92, 0] }}
          transition={reduced
            ? { duration: 0.20, ease: 'easeOut' }
            : { duration: holdS, times: [0, 0.18, 0.62, 1], ease: 'easeOut' }}
        >
          {/* Contact shadow — floats the puff off the board, same treatment as
              the threat glyphs' shadow (never wider than the badge). */}
          <ellipse cx={0} cy={0.098} rx={0.115} ry={0.026} fill="rgba(0,0,0,0.28)" />

          {/* Rim pass — the silhouette grown by ESCAPE_RIM_W, behind the fill. */}
          <g fill={rim}>
            {ESCAPE_LOBES.map((lobe, i) => (
              <circle key={i} cx={lobe.cx} cy={lobe.cy} r={lobe.r + ESCAPE_RIM_W} />
            ))}
            <rect
              x={ESCAPE_BASE.x - ESCAPE_RIM_W}
              y={ESCAPE_BASE.y - ESCAPE_RIM_W}
              width={ESCAPE_BASE.w + ESCAPE_RIM_W * 2}
              height={ESCAPE_BASE.h + ESCAPE_RIM_W * 2}
              rx={ESCAPE_BASE.rx + ESCAPE_RIM_W}
            />
          </g>

          {/* Cloud fill — three merged lobes over a rounded base. */}
          <g fill={puff}>
            {ESCAPE_LOBES.map((lobe, i) => (
              <circle key={i} cx={lobe.cx} cy={lobe.cy} r={lobe.r} />
            ))}
            <rect
              x={ESCAPE_BASE.x}
              y={ESCAPE_BASE.y}
              width={ESCAPE_BASE.w}
              height={ESCAPE_BASE.h}
              rx={ESCAPE_BASE.rx}
            />
          </g>

          {/* The exhale — two curls of air inside the cloud. The lower one is
              longer and flatter, the upper one shorter and steeper, and they
              step to the right as they rise, so the pair reads as breath
              leaving rather than as a face. Bold round caps keep them legible
              at phone-pawn scale. */}
          <path d="M -0.088,0.032 C -0.052,-0.006 -0.012,-0.006 0.024,0.018"
            fill="none" stroke={ink} strokeWidth={0.028} strokeLinecap="round" />
          <path d="M -0.030,-0.026 C -0.004,-0.052 0.026,-0.050 0.048,-0.022"
            fill="none" stroke={ink} strokeWidth={0.022} strokeLinecap="round" />

          {/* Top-left sheen — the same small cartoon hug the threat badge
              carries, placed to stay inside the big lobe and clear of the ink. */}
          <ellipse cx={-0.052} cy={-0.070} rx={0.032} ry={0.020} fill="white" fillOpacity="0.40" />

          {/* Two wisps of escaping air — thin, translucent, off the cloud's
              upper-right shoulder, gone by the end of the exhale. They carry
              the direction of the breath (out and away). */}
          <g fill="none" stroke={wisp} strokeLinecap="round">
            <motion.path d="M 0.070,-0.126 Q 0.116,-0.162 0.134,-0.202" strokeWidth={0.019}
              initial={{ opacity: 0 }}
              animate={reduced
                ? { opacity: 0.55 }
                : { opacity: [0, 0.60, 0.50, 0] }}
              transition={reduced
                ? { duration: 0.20, ease: 'easeOut' }
                : { duration: holdS, times: [0, 0.20, 0.55, 1], ease: 'easeOut' }}
            />
            <motion.path d="M 0.118,-0.092 Q 0.150,-0.116 0.156,-0.156" strokeWidth={0.015}
              initial={{ opacity: 0 }}
              animate={reduced
                ? { opacity: 0.45 }
                : { opacity: [0, 0.50, 0.40, 0] }}
              transition={reduced
                ? { duration: 0.20, ease: 'easeOut' }
                : { duration: holdS, times: [0, 0.24, 0.60, 1], ease: 'easeOut' }}
            />
          </g>
        </motion.g>
      </motion.g>
    </motion.g>
  );
});

// ─── Speaking cue ── (existing) the corner equalizer bars ────────────────────
// Supporting cue only: a tiny three-bar equalizer beside the player name that
// confirms *speech* specifically (the aura says "this corner", the bars say
// "talking"). Deliberately quiet so the aura stays the dominant signal, and it
// steps aside entirely under reduced motion, where the aura's static ring is
// already a clear highlight.
const SpeakingIndicator = memo(function SpeakingIndicator({ color, active }: {
  color: string; active: boolean;
}) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: active ? 0.82 : 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      aria-hidden
      style={{
        display: 'flex', alignItems: 'flex-end', gap: 1.5,
        height: 8, flexShrink: 0, pointerEvents: 'none',
      }}>
      {[0, 1, 2].map(i => (
        <motion.span
          key={i}
          animate={active
            ? (shouldReduceMotion ? { scaleY: 1 } : { scaleY: [0.55, 1, 0.55] })
            : { scaleY: shouldReduceMotion ? 1 : 0.55 }}
          transition={{
            duration: 0.72 + i * 0.17,
            repeat: (active && !shouldReduceMotion) ? Infinity : 0,
            ease: 'easeInOut',
          }}
          style={{
            width: 1.8, height: 7, borderRadius: 1,
            background: color,
            boxShadow: `0 0 3px ${color}55`,
            transformOrigin: 'bottom',
          }}
        />
      ))}
    </motion.div>
  );
});

// ─── Hop animation constants ─────────────────────────────────────────────────
interface HopStep { x: number; y: number }
/** Visual-only Spider run; never written to the engine or a saved game. */
interface SpiderPounceEvent { id: number; pid: string; angleDeg: number; cell: readonly [number, number] }
type SpiderTeleportPhase = 'arriving' | 'attacking' | 'complete';
/** Mount-only watchdog; replaced by the normal watchdog on animationstart. */
const SPIDER_POUNCE_MOUNT_FAILSAFE_MS = 2500;
// Premium cubic-bezier easing: snappy ease-out-quart for lateral movement
const STEP_EASE: [number, number, number, number] = [0.22, 1.0, 0.36, 1.0];
const ARC_H       = 0.80; // SVG units — arc peak height per hop
const INTER_MS    = 50;   // ms pause between consecutive steps ("tap" feel)
const LAND_SPRING = { type: 'spring' as const, stiffness: 680, damping: 34, mass: 0.55 };
// ── Squash & stretch on landing ──────────────────────────────────────────────
const SQUASH_X  = 1.09; // scaleX at squash peak (wider on impact)
const SQUASH_Y  = 0.91; // scaleY at squash peak (shorter on impact)
const SQUASH_MS = 46;   // ms — fits within INTER_MS, plays during the pause gap
// ── Capture: defeat arc (captured piece flies home) ──────────────────────────
const DEFEAT_ARC_H = 3.20; // SVG units — dramatic high parabolic arc

// ─── "Ready lift" — the selectable-piece indicator (Classic / DZ / Neon) ──────
// One behaviour, three visual languages.
//
// Behaviour (shared): the piece rises off the board, leaves a crisp ground
// marker behind it, and its contact shadow broadens and lightens — the way a
// real piece looks when it is picked up. Elevation is the only state channel
// nothing else on this board touches: capture echoes, threat beacons, escape
// puffs, safe-star badges and the Neon bloom are all *glows*, so a glow can
// never mean "tappable" unambiguously — and a wash on the tile cannot say which
// pawn it means when two share a cell. Nothing here pulses in brightness, and
// nothing uses an SVG filter.
//
// Language (per theme):
//   Classic — a brass double inlay around the pedestal foot plus a specular
//             catch-light on the dome: a polished wooden piece lifted into
//             the lamp light.
//   DZ      — a gold khatem (8-point zellij star), the board's own geometric
//             vocabulary, turning into its seat as it appears.
//   Neon    — HUD target-lock brackets that snap shut around the hex: an
//             instrument panel acquiring a target.
const READY_LIFT   = -0.125; // SVG units the piece rises off the board
const READY_SCALE  = 1.06;   // slight "in hand" growth that comes with the lift
const READY_FLOAT  = 0.05;   // gentle breathing amplitude while it waits
const READY_FLOAT_S = 1.9;   // seconds per breath — slow enough to read as calm
const READY_LIFT_SPRING = { type: 'spring' as const, stiffness: 540, damping: 26, mass: 0.8 };
const READY_DROP = { duration: 0.16, ease: 'easeOut' as const };
const READY_RING_IN  = { duration: 0.16, ease: 'easeOut' as const };
const READY_SHADOW_LIFT = 1.10; // contact shadow broadens as the piece rises
const READY_SHADOW_FADE = 0.72; // …and lightens, the way a lifted object's does
// Marker entrances are ONE-SHOT: the motion says "this just became
// selectable", then the marker holds still. Only the piece itself keeps a slow
// loop (the breath), so a selectable pawn costs one animated transform instead
// of three — measured on DZ/Neon, a second endless loop cost ~1ms per frame.
const READY_LOCK = { duration: 0.22, ease: 'easeOut' as const };        // Neon: reticle snaps shut

// Build a cell-by-cell SVG hop path for a piece moving from pFrom → pTo.
// Each entry in the returned array is the SVG centre of a MAIN_PATH cell —
// exactly one entry per die pip, no inserted waypoints. The 4 inner-corner
// transitions (e.g. Red relPos 4→5: [6,5]→[5,6]) move both axes in one hop;
// PawnToken's axis-diff loop handles them naturally without adding ghost cells.
function buildHopPath(
  player: number,
  index: number,
  pFrom: number,
  pTo: number,
): HopStep[] {
  const steps: HopStep[] = [];

  if (pFrom === -1) {
    // Exiting home base: single hop to track entry cell (relPos 0)
    const gp = E.getGridPos(player, 0);
    if (gp) steps.push({ x: gp[1] + 0.5, y: gp[0] + 0.5 });
  } else {
    const trackEnd = pTo === E.FINISHED_POS ? E.FINISHED_POS - 1 : pTo;
    for (let r = pFrom + 1; r <= trackEnd; r++) {
      const gp = E.getGridPos(player, r);
      if (gp) steps.push({ x: gp[1] + 0.5, y: gp[0] + 0.5 });
    }
    if (pTo === E.FINISHED_POS) {
      const [fx, fy] = HOME_FINISH_SLOTS[player][index];
      steps.push({ x: fx, y: fy });
    }
  }

  return steps;
}

// Build a cell-by-cell SVG hop path for a RED magic backward move (step 4B).
// Each entry is one die-pip hop, descending relPos by 1 per step, so the same
// PawnToken arc/squash/step-VFX pipeline drives it identically to a forward hop.
// Lap case (t = pFrom - N < 0): hop down to relPos 0, then wrap directly to
// relPos TRACK_SIZE-1 (the last track cell before the home column) and continue
// downward to pTo (= t + TRACK_SIZE). The 0 -> TRACK_SIZE-1 transition is a
// single direct hop between those two adjacent track cells (visually a small
// diagonal on the board) — no ghost cells. pFrom/pTo are main-track relPos
// values (0..TRACK_SIZE-1); a backward move never reaches home column/finish.
function buildBackwardHopPath(
  player: number,
  pFrom: number,
  pTo: number,
): HopStep[] {
  const steps: HopStep[] = [];
  let r = pFrom;
  const remaining = pTo <= pFrom
    ? pFrom - pTo
    : pFrom + (E.TRACK_SIZE - pTo); // wrapped past 0
  for (let i = 0; i < remaining; i++) {
    r -= 1;
    if (r < 0) r = E.TRACK_SIZE - 1; // lap wrap: 0 -> last track cell
    // Defensive clamp (should never trigger): keep relPos on 0..TRACK_SIZE-1.
    if (r < 0) r = 0;
    if (r >= E.TRACK_SIZE) r = E.TRACK_SIZE - 1;
    const gp = E.getGridPos(player, r);
    if (gp) steps.push({ x: gp[1] + 0.5, y: gp[0] + 0.5 });
  }
  return steps;
}

// ─── Magic gate teleport — the pawn's own body animation ─────────────────────
// Two one-shot CSS animations on a pawn, Magic Mode only:
//   swallow — the pawn spirals down into the gate (shrink + turn + fade);
//   arrive  — it pops back at its destination: squashed out of nothing, a tiny
//             overshoot, then a landing squash. The "landing weight" comes
//             entirely from these body scales.
// Both animate a transform + opacity only, so the browser keeps them on the
// compositor thread. They live on the INNER stack-scale group (the outer group
// owns the x/y of tile-to-tile movement, so it is never touched here), and the
// classes exist only while a teleport is in flight — resting pawns and every
// ordinary move stay byte-for-byte unchanged.
//
// Why nothing needs to travel: the swallow has already taken the pawn to
// opacity 0, and the arrival beat places it at its new cell with a zero-
// duration write (see Effect 2) *before* the arrival animation starts. So the
// player never sees the pawn move between the two cells — it vanishes into the
// gate and reappears, already on the destination, springing back into shape.
const PAWN_TELEPORT_CSS = `
.pawn-tp-swallow {
  animation: pawn-tp-swallow 230ms cubic-bezier(0.5, 0, 0.8, 0.4) forwards;
}
.pawn-tp-arrive {
  animation: pawn-tp-arrive 330ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
@keyframes pawn-tp-swallow {
  0%   { transform: scale(1) rotate(0deg); opacity: 1; }
  55%  { transform: scale(0.62) rotate(-26deg); opacity: 0.92; }
  100% { transform: scale(0.04) rotate(-62deg); opacity: 0; }
}
@keyframes pawn-tp-arrive {
  0%   { transform: scale(0.20) scaleX(1.26); opacity: 0; }
  22%  { transform: scaleY(1.14) scaleX(0.92); opacity: 1; }
  44%  { transform: scale(1.07); opacity: 1; }
  64%  { transform: scaleY(0.94) scaleX(1.04); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .pawn-tp-swallow {
    animation: pawn-tp-swallow-fade 110ms linear forwards;
  }
  .pawn-tp-arrive {
    animation: pawn-tp-arrive-fade 170ms linear forwards;
  }
  @keyframes pawn-tp-swallow-fade {
    from { opacity: 1; }
    to   { opacity: 0; }
  }
  @keyframes pawn-tp-arrive-fade {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
}
`;

// One <style> for every pawn that is teleporting (the CSS above is mounted by
// the teleporting pawn only, and disappears with it).
const PAWN_TELEPORT_STYLE = <style>{PAWN_TELEPORT_CSS}</style>;

// ─── PawnToken ────────────────────────────────────────────────────────────────
// Self-animating piece using two nested motion groups:
//   Outer motion.g → moves tile-to-tile in x/y (cubic-bezier STEP_EASE)
//   Inner motion.g → applies parabolic Y-arc overlay per step
// This separation lets X and Y-arc be animated independently, producing a true
// parabolic flight path: piece traverses each cell with a smooth hop, peaks at
// 45% of step duration, then descends and snaps to canonical stacking position.
const PawnToken = memo(function PawnToken({
  pid, player, finalX, finalY, startX, startY, hopSteps, hopMs, springCfg, isMovable, onPieceClick,
  onLastHopLand, onDefeatArrived, onTeleportArrivalEnd, isClassic, isDz, isNormal, isFlag, onStepLand, onDustStep, onDzSparkleStep,
  stackScale, showSafeStar, paused, speakPulse, threatRole, escapeMarkerId, onEscapeMarkerDone,
  silkWrap, onSilkReleaseDone, silkHeadTop, silkContactAnchor,
  teleport, magicSwitchPhaseEnabled, onMagicSwitchPawnPhaseController, onMagicSwitchSwapLift,
  spiderPounce, spiderArrivalHold, onSpiderPounceDone, onSpiderPounceStart,
  holdAtLastStep, captureHidden, shotgunFreeze, shotgunPose, shotgunKick,
}: {
  pid: string; player: number;
  finalX: number; finalY: number;
  startX?: number; // piece's visual X at the moment the hop sequence begins
  startY?: number; // piece's visual Y at the moment the hop sequence begins
  hopSteps: HopStep[] | null | 'defeat'; // null=spring; 'defeat'=capture arc; [...]=hops
  hopMs: number;
  springCfg: { stiffness: number; damping: number; mass: number };
  isMovable: boolean;
  onPieceClick: (pid: string) => void;
  onLastHopLand?: () => void;   // fires when captor's final hop lands → shockwave
  onDefeatArrived?: () => void; // fires when defeated piece reaches home → impact flash
  onTeleportArrivalEnd?: () => void; // runs after the teleport arrival CSS animation ends
  isClassic?: boolean; // Classic Board theme only — swaps hex/neon body for a 3D dome token
  isDz?: boolean; // DZ Board theme only — swaps hex/neon body for an onion-dome lantern token
  isNormal?: boolean; // Normal Board theme only — swaps hex/neon body for a flat white map-pin token
  isFlag?: boolean; // Flag Board theme only — swaps hex/neon body for a flat flag badge pawn
  onStepLand?: (x: number, y: number, neon: string) => void; // Neon-only: fires at every hop-step landing (see HopBurstEffect)
  onDustStep?: (x: number, y: number) => void; // Classic-only: fires at every hop-step's vacated cell (see DustPuffEffect)
  onDzSparkleStep?: (x: number, y: number) => void; // DZ-only: gold glint left at every vacated hop cell
  stackScale?: number; // Universal premium stacking (all themes): 1 = full size, <1 shrinks when sharing a cell. Defaults to 1.
  showSafeStar?: boolean; // Neon-only: this pawn is alone on a safe-star cell → renders its own glowing badge on the pawn. Classic/DZ ignore this prop — their safe-space icons are permanent cell fixtures that never attach to a pawn. Defaults to false.
  paused?: boolean; // Neon exit-modal pause: freeze the piece (see SETTLE_TRANSITION). Always false for Classic/DZ.
  speakPulse?: SpeakingKind | null; // capture voice speaking echo: 'primary' while the captor's line is audible, 'reply' while the victim's reply is audible, null otherwise. See CaptureSpeakPulseTarget.
  threatRole?: ThreatRole | null; // التهديد board-state marker: 'target' = this piece is under threat (amber "!" danger beacon), 'attacker' = this piece threatens someone (crimson predatory-eye glyph), null = no threat involvement. See ThreatTargetBeacon / ThreatPredatorEye.
  escapeMarkerId?: number | null; // الهروب one-shot marker: the id of the relief puff this pawn is currently breathing out, null when it is not escaping. See EscapeReliefMarker.
  onEscapeMarkerDone?: (id: number) => void; // fires once the puff's single exhale has finished — removes the marker from the board.
  /** Magic spider silk net: set while this pawn is wrapped (visual-only, see MagicSilkNet). */
  silkWrap?: SilkWrapState | null;
  silkHeadTop: number;
  silkContactAnchor?: boolean;
  /** Fired once the net's release animation has finished (parent then clears its state). */
  onSilkReleaseDone?: () => void;
  teleport?: true | 'arrive'; // Magic gate teleport only (see PieceAnim.teleport). Undefined for every ordinary move.
  magicSwitchPhaseEnabled: boolean;
  onMagicSwitchPawnPhaseController: (pid: string, handler: MagicSwitchPhaseHandler | null) => void;
  /** Step 4: registers this pawn's swap-lift write channel (null on unmount). */
  onMagicSwitchSwapLift: (pid: string, lift: MagicSwitchPawnLift | null) => void;
  /** Eligible Spider arrivals receive this temporary prey/attack class. */
  spiderPounce: SpiderPounceEvent | null;
  spiderArrivalHold: SpiderPounceEvent | null;
  onSpiderPounceDone: (id: number) => void;
  onSpiderPounceStart: (id: number) => void;
  /** Double-canon approach hold (see PieceAnim.holdAtLastStep). */
  holdAtLastStep?: boolean;
  /** Double-canon shattered victim: invisible until its yard jump (see PieceAnim.shotgunHidden). */
  captureHidden?: boolean;
  /** Double-canon impact freeze (see PieceAnim.shotgunFrozen): a one-shot
   *  hit-kick jolt on the arc group for the IMPACT→SHATTER frames. */
  shotgunFreeze?: boolean;
  /** Double-canon attacker pose (see PieceAnim.shotgunPose): aim tremble
   *  while lining up, recoil kick at FIRE. */
  shotgunPose?: 'aim' | 'recoil';
  /** Double-canon kick vector in board units (CSS vars --sg-kx/--sg-ky on
   *  the arc group): attacker recoils backward, victim jolts away. */
  shotgunKick?: { x: number; y: number } | null;
}) {
  const baseCtrl  = useAnimationControls();
  const arcCtrl   = useAnimationControls();
  const scaleCtrl = useAnimationControls();
  const liftCtrl  = useAnimationControls();
  // Switch landing uses separate nested controls so its lift composes with the
  // ready lift, hop arc, stack scale, and teleport baseline without overwriting them.
  const switchLiftCtrl = useAnimationControls();
  const switchSwayCtrl = useAnimationControls();
  const switchShadowCtrl = useAnimationControls();
  const [switchSwaySettled, setSwitchSwaySettled] = useState(magicSwitchPhaseEnabled);
  const stackScaleVal = stackScale ?? 1;
  // "Ready lift" — Classic / DZ / Neon only. Normal/Flag keep their own indicator.
  const ready     = !!isMovable && !isNormal && !isFlag;

  // Capture speaking echo (see SpeakingPawnPulse): holds still under reduced
  // motion exactly like the corner aura treats its own `paused`.
  const pulseReduced = useReducedMotion() || !!paused;

  // Stable refs so async closures always see latest values
  const seqKeyRef      = useRef(0);
  const finalRef       = useRef({ x: finalX, y: finalY });
  const springCfgRef   = useRef(springCfg);
  const onLastHopRef   = useRef(onLastHopLand);
  const onDefeatRef    = useRef(onDefeatArrived);
  const onTeleportArrivalEndRef = useRef(onTeleportArrivalEnd);
  const onStepLandRef  = useRef(onStepLand);
  const onDustStepRef  = useRef(onDustStep);
  const onDzSparkleStepRef = useRef(onDzSparkleStep);
  const onEscapeMarkerDoneRef = useRef(onEscapeMarkerDone);
  finalRef.current     = { x: finalX, y: finalY };
  springCfgRef.current = springCfg;
  onLastHopRef.current = onLastHopLand;
  onDefeatRef.current  = onDefeatArrived;
  onTeleportArrivalEndRef.current = onTeleportArrivalEnd;
  onStepLandRef.current = onStepLand;
  onEscapeMarkerDoneRef.current = onEscapeMarkerDone;
  // Double-canon hold/hide flags, read by the async hop loop and Effect 2
  // through refs (same pattern as every other callback above).
  const holdAtLastStepRef = useRef(holdAtLastStep);
  holdAtLastStepRef.current = holdAtLastStep;
  // Set while this pawn is a shattered shotgun victim; consumed by Effect 2
  // to make its one position change (cell → yard at the commit) an invisible
  // duration-0 jump instead of the usual spring. Cleared by that same jump.
  const captureHiddenRef = useRef(false);
  if (captureHidden) captureHiddenRef.current = true;
  onDustStepRef.current = onDustStep;
  onDzSparkleStepRef.current = onDzSparkleStep;

  // ── Spider silk net — impact dip + wrapped-state layers ────────────────────
  // The net layers live inside the pawn's own transform tree (back layer under
  // the art, front layer over it), so the settled net follows the pawn's
  // identity through every transform at zero ongoing cost. The dip is a
  // one-shot WAAPI squash at the contact instant (skipped under reduced
  // motion), cancelled on unmount like every other transient here.
  const silkDipRef = useRef<SVGGElement | null>(null);
  const onSilkReleaseDoneRef = useRef(onSilkReleaseDone);
  onSilkReleaseDoneRef.current = onSilkReleaseDone;
  const handleSilkReleaseDone = useCallback(() => { onSilkReleaseDoneRef.current?.(); }, []);
  const silkWrapSeq = silkWrap?.seq ?? null;
  const silkWrapReduced = !!silkWrap?.reduced;
  const silkWrapReleasing = !!silkWrap?.releasing;
  // The net's mesh is pre-authored around each theme's own pawn silhouette.
  const silkTheme: SilkNetTheme = isClassic ? 'classic' : isDz ? 'dz' : isNormal ? 'normal' : isFlag ? 'flag' : 'neon';
  useLayoutEffect(() => {
    if (silkWrapSeq === null || silkWrapReduced || silkWrapReleasing) return;
    const el = silkDipRef.current;
    if (!el) return;
    const anim = el.animate(silkNetPawnDipFrames(), { duration: 260, easing: 'linear', fill: 'both' });
    const t = window.setTimeout(() => anim.cancel(), 330);
    return () => { window.clearTimeout(t); anim.cancel(); };
  }, [silkWrapSeq, silkWrapReduced, silkWrapReleasing]);

  const onMagicSwitchLandingPhase = useCallback((
    phase: MagicSwitchLandingPhase,
    profile: MagicSwitchLandingProfile,
    timeScale: number,
  ) => {
    if (phase === 'enter') setSwitchSwaySettled(false);
    if (phase === 'idle') setSwitchSwaySettled(true);
    const seconds = (ms: number) => ms <= 0 ? 0 : ms / (timeScale * 1000);
    if (phase === 'enter') {
      // Reset first so repeated landings never inherit a prior phase's values.
      switchLiftCtrl.stop();
      switchSwayCtrl.stop();
      switchShadowCtrl.stop();
      switchLiftCtrl.set({ y: 0, scale: 1 });
      switchSwayCtrl.set({ x: 0, y: 0, rotate: 0 });
      switchShadowCtrl.set({ scale: 1, opacity: 1 });
      const transition = { duration: seconds(profile.enterMs), ease: profile.enterEase };
      void switchLiftCtrl.start({ y: -profile.liftCells, scale: profile.liftScale, transition });
      void switchSwayCtrl.start({
        x: profile.driftCells,
        y: 0,
        rotate: profile.swayDegrees,
        transition,
      });
      void switchShadowCtrl.start({
        scale: profile.shadowScale,
        opacity: profile.shadowOpacity,
        transition,
      });
      return;
    }

    if (phase === 'hold') {
      if (profile.swayPeriodMs > 0 && profile.driftPeriodMs > 0 && profile.bobPeriodMs > 0) {
        switchSwayCtrl.stop();
        switchShadowCtrl.stop();
        void switchSwayCtrl.start({
          x: [profile.driftCells, 0, -profile.driftCells, 0, profile.driftCells],
          y: [0, profile.bobCells, 0, -profile.bobCells, 0],
          rotate: [profile.swayDegrees, 0, -profile.swayDegrees, 0, profile.swayDegrees],
          transition: {
            x: { duration: seconds(profile.driftPeriodMs), ease: profile.swayEase, repeat: Infinity },
            y: { duration: seconds(profile.bobPeriodMs), ease: profile.swayEase, repeat: Infinity },
            rotate: { duration: seconds(profile.swayPeriodMs), ease: profile.swayEase, repeat: Infinity },
          },
        });
        const shadow = profile.shadowScale;
        const opacity = profile.shadowOpacity;
        void switchShadowCtrl.start({
          scale: [
            shadow,
            shadow + profile.shadowBreatheScale,
            shadow,
            shadow - profile.shadowBreatheScale,
            shadow,
          ],
          opacity: [
            opacity,
            Math.min(1, opacity + profile.shadowBreatheOpacity),
            opacity,
            Math.max(0, opacity - profile.shadowBreatheOpacity),
            opacity,
          ],
          transition: {
            duration: seconds(profile.bobPeriodMs),
            ease: profile.swayEase,
            repeat: Infinity,
          },
        });
      }
      return;
    }

    if (phase === 'exit') {
      switchLiftCtrl.stop();
      switchSwayCtrl.stop();
      switchShadowCtrl.stop();
      const transition = { duration: seconds(profile.exitMs), ease: profile.exitEase };
      void switchLiftCtrl.start({ y: 0, scale: 1, transition });
      void switchSwayCtrl.start({ x: 0, y: 0, rotate: 0, transition });
      void switchShadowCtrl.start({ scale: 1, opacity: 1, transition });
      return;
    }

    if (phase === 'idle') {
      switchLiftCtrl.stop();
      switchSwayCtrl.stop();
      switchShadowCtrl.stop();
      switchLiftCtrl.set({ y: 0, scale: 1 });
      switchSwayCtrl.set({ x: 0, y: 0, rotate: 0 });
      switchShadowCtrl.set({ scale: 1, opacity: 1 });
      switchLiftCtrl.stop();
      switchSwayCtrl.stop();
      switchShadowCtrl.stop();
    }
  }, [switchLiftCtrl, switchShadowCtrl, switchSwayCtrl]);

  useEffect(() => {
    if (!magicSwitchPhaseEnabled) return;
    onMagicSwitchPawnPhaseController(pid, onMagicSwitchLandingPhase);
    return () => onMagicSwitchPawnPhaseController(pid, null);
  }, [magicSwitchPhaseEnabled, onMagicSwitchPawnPhaseController, onMagicSwitchLandingPhase, pid]);

  // ── Magic Switch step 4 — the swap lift channel ───────────────────────────
  // One call moves this pawn on the same switch-lift control its own Switch
  // hover uses, so a swap lift never fights the hover, the hop arc or the
  // stack scale. Zero renders: this is a Motion control write, not state.
  useEffect(() => {
    if (!magicSwitchPhaseEnabled) return;
    onMagicSwitchSwapLift(pid, (y, scale, durationMs, ease) => {
      switchLiftCtrl.stop();
      const seconds = durationMs <= 0 ? 0 : durationMs / 1000;
      if (seconds === 0) {
        switchLiftCtrl.set({ y, scale });
        return;
      }
      void switchLiftCtrl.start({
        y,
        scale,
        transition: { duration: seconds, ease: ease ?? [0.22, 0.61, 0.24, 1] },
      });
    });
    return () => onMagicSwitchSwapLift(pid, null);
  }, [magicSwitchPhaseEnabled, onMagicSwitchSwapLift, pid]);

  // ── Effect 0: universal stack-scale transition (all themes) ────────────────
  // Independent of the position/arc/squash controls above — glides the whole
  // pawn (body + ground shadow) to its new scale whenever the occupant count
  // of its cell changes (arrival/departure).
  useEffect(() => {
    scaleCtrl.start({ scale: stackScaleVal, transition: { type: 'spring', ...springCfgRef.current } });
  }, [stackScaleVal]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Effect 0b: Neon exit-modal pause — freeze the piece in place ──────────
  // While the "save before quit?" modal is open, no pawn may keep hopping
  // behind its semi-transparent backdrop. Invalidating seqKeyRef stops the
  // in-flight hop loop at its next await, and the control stops freeze any
  // step that is currently mid-animation. The parent re-applies the move's
  // resolution when the modal closes (see resumePausedMove), after which this
  // piece springs to its resolved position via Effect 2. On unpause the arc
  // resets to its neutral offset and the stack-scale spring re-converges, so
  // a pause that catches either mid-flight cannot leave the piece frozen off-
  // position; for Classic/DZ (paused never true) both are no-ops.
  useEffect(() => {
    if (!paused) {
      arcCtrl.set({ y: 0, rotate: 0, scaleX: 1, scaleY: 1 });
      scaleCtrl.start({ scale: stackScaleVal, transition: { type: 'spring', ...springCfgRef.current } });
      return;
    }
    seqKeyRef.current += 1;
    baseCtrl.stop();
    arcCtrl.stop();
    scaleCtrl.stop();
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Effect 0c: drop in-flight teleport stages on pause/leave ──────────────
  // The exit modal can open in the middle of a teleport. The pausing parent
  // re-applies the move on close (see resumePausedMove), so the teleport's own
  // stages must not also play out underneath it: put the pawn where its
  // committed state says it is. No-op for ordinary moves.
  useEffect(() => {
    if (!paused) return;
    baseCtrl.start({ x: finalX, y: finalY, transition: { duration: 0 } });
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Effect 1: hop sequence or defeat arc ────────────────────────────────────
  useEffect(() => {
    if (hopSteps === null) return;

    const key   = ++seqKeyRef.current;
    const stale = () => seqKeyRef.current !== key;

    arcCtrl.set({ y: 0, scaleX: 1, scaleY: 1, rotate: 0 });

    // ── Defeat arc: captured piece spins and flies home on a high parabola ────
    if (hopSteps === 'defeat') {
      (async () => {
        // Brief delay so the shockwave renders first
        await new Promise<void>(r => setTimeout(r, 95));
        if (stale()) return;
        const { x, y } = finalRef.current;
        const defMs = Math.max(hopMs * 2.6, 420);
        await Promise.all([
          baseCtrl.start({
            x, y,
            transition: { duration: defMs / 1000, ease: [0.10, 0, 0.68, 1] },
          }),
          arcCtrl.start({
            y:      [0, -DEFEAT_ARC_H, 0],
            rotate: [0, 540],               // 1.5 dramatic spins
            transition: {
              duration: defMs / 1000,
              y:      { times: [0, 0.36, 1], ease: ['easeOut', 'easeIn'] },
              rotate: { ease: 'easeIn' },
            },
          }),
        ]);
        if (stale()) return;
        arcCtrl.set({ y: 0, rotate: 0, scaleX: 1, scaleY: 1 });
        onDefeatRef.current?.();   // trigger home-pad impact flash
      })();
      return;
    }

    // ── Normal hop sequence ──────────────────────────────────────────────────
    // Fix 2: strict step-by-step — each hop awaits before the next begins.
    // Fix 3: track previous position so we only animate the axis that changes,
    //        preventing Framer Motion from blending both axes diagonally at corners.
    (async () => {
      const dur = hopMs / 1000;

      // Seed previous position from the explicit start props (from triggerMove)
      // or fall back to the current finalX/Y (which is the piece's current tile).
      let prevX = startX ?? finalRef.current.x;
      let prevY = startY ?? finalRef.current.y;

      for (let i = 0; i < hopSteps.length; i++) {
        if (stale()) return;
        const step   = hopSteps[i];
        const isLast = i === hopSteps.length - 1;

        // Only animate the axis that actually changes this step.
        // When only X changes, Framer Motion never touches Y → no diagonal drift.
        const dX = Math.abs(step.x - prevX) > 0.001;
        const dY = Math.abs(step.y - prevY) > 0.001;
        const moveTarget: Record<string, unknown> = {
          transition: { duration: dur, ease: STEP_EASE },
        };
        if (dX) moveTarget.x = step.x;
        if (dY) moveTarget.y = step.y;

        // Lateral movement + parabolic arc run in parallel.
        // Skip the arc for pure downward-vertical steps: the arc animates the
        // inner group's Y upward [0, -ARC_H, 0], which directly opposes the
        // outer group's downward Y translation and causes visible stutter.
        // All other directions (horizontal, upward, diagonal corners) are unaffected.
        const isDownward = !dX && dY && (step.y - prevY) > 0.001;
        await Promise.all([
          baseCtrl.start(moveTarget as Parameters<typeof baseCtrl.start>[0]),
          isDownward
            ? Promise.resolve()
            : arcCtrl.start({
                y: [0, -ARC_H, 0],
                transition: {
                  duration: dur,
                  times: [0, 0.45, 1],
                  ease: ['easeIn', 'easeOut'],
                },
              }),
        ]);

        // Cell the pawn is leaving THIS step — captured before prevX/prevY are
        // reassigned below, so the Classic dust puff (fired further down) can
        // render behind the pawn's new position rather than under it.
        const leftX = prevX;
        const leftY = prevY;

        prevX = step.x;
        prevY = step.y;

        // ── Neon per-step light burst (Normal shares only the haptic) ────────
        // Fires the instant the pawn physically lands on THIS cell — for every
        // step of a multi-cell move, not just the last. Purely visual: does not
        // gate or delay game-state resolution (still handled by onLastHopRef
        // below on the final step only). Classic/DZ boards are untouched since
        // onStepLand is only ever wired up for this callback path; Normal
        // reaches it for the shared vibratePawnStep haptic but its flat theme
        // suppresses the burst (see handleNeonHopLand).
        if (!stale() && !isClassic && !isDz) {
          onStepLandRef.current?.(step.x, step.y, E.PLAYER_NEONS[player]);
        }

        // ── Classic-only per-step dust puff ──────────────────────────────────
        // Fires the instant the pawn physically lands on the NEW cell, placing
        // the puff at the cell it just left (leftX/leftY) so it reads as dust
        // kicked up behind the pawn. Repeats for every step of a multi-cell
        // move, mirroring the Neon burst above. Purely visual — does not gate
        // or delay game-state resolution. Neon/DZ boards are untouched: this
        // callback is only ever invoked when isClassic is true.
        if (!stale() && isClassic) {
          onDustStepRef.current?.(leftX, leftY);
        }

        // ── DZ-only per-step gold sparkle trail ──────────────────────────────
        // A restrained, board-neutral glint is left behind on every cell the
        // pawn vacates. It is deliberately separate from the player palette and
        // never affects the hop promise, inter-step delay, or game-state timing.
        if (!stale() && isDz) {
          onDzSparkleStepRef.current?.(leftX, leftY);
        }

        // ── Squash & stretch on landing ──────────────────────────────────────
        // Fired but NOT awaited — plays concurrently with the inter-step pause
        if (!stale()) {
          arcCtrl.start({
            scaleX: [1, SQUASH_X, 1],
            scaleY: [1, SQUASH_Y, 1],
            transition: {
              duration: (isLast ? SQUASH_MS * 1.6 : SQUASH_MS) / 1000,
              times:    [0, 0.28, 1],
              ease:     'easeOut',
            },
          });
        }

        if (isLast) {
          // Fix 1: fire onLastHopLand only when the pawn is physically on the
          // final tile — game state resolution (capture, turn change) happens here.
          onLastHopRef.current?.();
          await new Promise<void>(r => setTimeout(r, Math.ceil(SQUASH_MS * 1.6)));
          if (!stale()) arcCtrl.set({ scaleX: 1, scaleY: 1 });
        } else {
          if (stale()) return;
          await new Promise<void>(r => setTimeout(r, INTER_MS));
          if (!stale()) arcCtrl.set({ scaleX: 1, scaleY: 1 });
        }
      }

      if (stale()) return;
      // Double-canon approach: hold on the last approach step (the pre-victim
      // cell) for the shotgun beat instead of springing back to the start
      // anchor. The final-hop phase is a fresh steps entry afterwards.
      if (holdAtLastStepRef.current) return;
      // Final spring corrects stacking offsets (multiple pieces on same tile).
      const { x, y } = finalRef.current;
      await baseCtrl.start({ x, y, transition: LAND_SPRING });
    })();
    return () => {
      seqKeyRef.current++;
    };
  }, [hopSteps]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Effect 2: non-hop position updates ─────────────────────────────────────
  useEffect(() => {
    if (hopSteps !== null) return;
    // Double-canon victim: the commit moves this pawn from the victim cell to
    // its yard while it is still invisible (captureHidden). Jump with no tween
    // — exactly like a teleport's placement — so there is no visible flight;
    // the parent then drops the hidden flag and the pawn simply appears in
    // its yard (silk net included, untouched). One-shot: the ref clears here.
    if (captureHiddenRef.current) {
      captureHiddenRef.current = false;
      baseCtrl.start({ x: finalX, y: finalY, transition: { duration: 0 } });
      return;
    }
    // Whenever the pawn's x/y changes (a committed destination, a restored
    // save), write it directly. A teleporting pawn is placed with no tween at
    // all: it is at opacity 0 at that instant (just swallowed), so the jump is
    // invisible, and its arrival animation then plays right where it lands.
    baseCtrl.start({ x: finalX, y: finalY,
      transition: teleport ? { duration: 0 } : { type: 'spring', ...springCfgRef.current } });
  }, [finalX, finalY, hopSteps]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Effect 2b: "Ready lift" — pop the piece up when it becomes selectable ──
  // One spring lifts it off the board; only once it has settled does the slow
  // breathing float take over, so the cue lands immediately (no fade-in from a
  // dim start) and never fights the initial pop. Reduced motion keeps the lift
  // and drops the float — the raised position alone still marks the piece.
  useEffect(() => {
    if (!ready) {
      liftCtrl.start({ y: 0, scale: 1, transition: READY_DROP });
      return;
    }
    let stale = false;
    (async () => {
      await liftCtrl.start({ y: READY_LIFT, scale: READY_SCALE, transition: READY_LIFT_SPRING });
      if (stale || pulseReduced) return;
      liftCtrl.start({
        y: [READY_LIFT, READY_LIFT - READY_FLOAT, READY_LIFT],
        transition: { duration: READY_FLOAT_S, repeat: Infinity, ease: 'easeInOut' },
      });
    })();
    return () => { stale = true; };
  }, [ready, pulseReduced]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    seqKeyRef.current++;
    baseCtrl.stop();
    arcCtrl.stop();
    scaleCtrl.stop();
    liftCtrl.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Visual geometry (unchanged) ──────────────────────────────────────────────
  const neon     = E.PLAYER_NEONS[player];
  const HR       = 0.325;
  const h3       = HR * 0.866;
  const hexPts   = `0,${-HR} ${h3},${-HR*0.5} ${h3},${HR*0.5} 0,${HR} ${-h3},${HR*0.5} ${-h3},${-HR*0.5}`;
  const hr2      = HR * 0.62;
  const h32      = hr2 * 0.866;
  const innerPts = `0,${-hr2} ${h32},${-hr2*0.5} ${h32},${hr2*0.5} 0,${hr2} ${-h32},${hr2*0.5} ${-h32},${-hr2*0.5}`;

  // ── 3D dome-token geometry (shared by Classic's ball dome and DZ's onion dome) ──
  const clSolid   = CL_SOLID[player as 0|1|2|3];
  const clBorder  = CL_BORDER[player as 0|1|2|3];
  const dzColor   = DZ.HOME_COLORS[player as 0|1|2|3];
  const nmColor   = NM.HOME_COLORS[player as 0|1|2|3];
  const domeR     = 0.275;
  const domeCY    = -0.06;
  const baseRX    = 0.30;
  const baseRY    = 0.10;
  const baseCY    = 0.19;
  // Normal-only pin geometry — a larger, chunky location-pin marker so the flat
  // pawn reads as a real game piece at board scale. Sized independently of the
  // shared dome geometry above (that stays Classic/DZ-only). The tail tangent
  // points are derived from the head circle so the silhouette stays a smooth,
  // single closed shape for any size tweak.
  const nmHeadR   = 0.28;  // round head radius
  const nmHeadCY  = -0.12; // head centre Y (upper part of the cell)
  const nmTipY    = 0.34;  // pointed tail tip
  const nmCircleR = 0.19;  // solid player-colour circle in the head
  const nmTopY    = nmHeadCY - nmHeadR;
  const nmD       = nmTipY - nmHeadCY;
  const nmTy      = nmHeadCY + (nmHeadR * nmHeadR) / nmD;
  const nmTx      = nmHeadR * Math.sqrt(Math.max(0, nmD * nmD - nmHeadR * nmHeadR)) / nmD;
  // Teardrop outline: top point → arc down the right side of the head → straight
  // to the tail tip → back up the left side → arc over the crown → close. Both
  // arcs are < 180°, so large-arc=0 is unambiguous.
  const nmPath = `M 0,${nmTopY.toFixed(3)} A ${nmHeadR},${nmHeadR} 0 0 1 ${nmTx.toFixed(3)},${nmTy.toFixed(3)} L 0,${nmTipY.toFixed(3)} L ${(-nmTx).toFixed(3)},${nmTy.toFixed(3)} A ${nmHeadR},${nmHeadR} 0 0 1 0,${nmTopY.toFixed(3)} Z`;
  // DZ-only plinth geometry — see DZ_PLINTH_* / dzPlinthPoints at module level.
  // The plinth is a detached ground fixture: it is drawn outside the "Ready lift"
  // group so the dome body rises out of its socket, and it never shares an edge
  // with the dome (the dome's flat underside at domeCY + 0.55*domeR ≈ 0.091 sits
  // seated on the socket rim at DZ_PLINTH_CY - DZ_SOCKET_RY ≈ 0.100 and lifts out of it). Separate
  // from baseRX/baseRY/baseCY above so Classic's pedestal is untouched.
  const dzPlinthTop  = dzPlinthPoints(0, DZ_PLINTH_CY, DZ_PLINTH_RX, DZ_PLINTH_RY);
  const dzPlinthWall = dzPlinthPoints(0, DZ_PLINTH_CY + DZ_PLINTH_DEPTH, DZ_PLINTH_RX, DZ_PLINTH_RY);

  // Capture speaking echo colours — the exact per-theme speaking tokens the
  // corner SpeakingAura receives (CornerDice's speechColor/speechBloom), so the
  // pawn echo and the panel aura read as one system at every scale.
  const pulseRing = isClassic ? clSolid : isDz ? DZ.BORDER_GOLD : neon;
  const pulseGlow = isClassic ? clSolid : isDz ? dzColor : E.PLAYER_COLORS[player];

  // Threat marker colours — board-level hazard tokens (see the threat marker
  // section): shared by every player, tuned per board theme, never the player
  // palette the capture echo above uses.
  const threatTheme = isClassic ? 'classic' : isDz ? 'dz' : 'neon';
  const threatTargetTok   = THREAT_TARGET_TOKENS[threatTheme];
  const threatAttackerTok = THREAT_ATTACKER_TOKENS[threatTheme];
  // Escape marker colours — the same board-level, per-theme token idea, in the
  // cool relief mint that closes the threat pair (never the player palette).
  const escapeTok = ESCAPE_RELIEF_TOKENS[threatTheme];

  // Magic gate teleport (Magic Mode only): the body animation class for the
  // inner stack-scale group. Undefined for every ordinary move, so a normal
  // pawn has no teleport class at all.
  //
  // `tpSettled` drops the class as soon as the arrival has finished playing:
  // that releases the animation's `forwards` fill (and its compositor layer),
  // so a pawn standing on its destination at rest is exactly the plain pawn it
  // always was — no class, no filled animation, nothing to pay for.
  const [tpSettled, setTpSettled] = useState(false);
  useEffect(() => { setTpSettled(false); }, [teleport]);
  const teleportClass =
    tpSettled ? null
    : teleport === true ? 'pawn-tp-swallow'
    : teleport === 'arrive' ? 'pawn-tp-arrive'
    : null;
  // Shares the existing stack-scale group with teleport, but the two systems
  // never run for the same arrival. Removing the class releases the CSS fill.
  const bodyAnimationClass = [
    teleportClass,
    spiderPounce ? 'magic-spider-prey' : null,
  ].filter(Boolean).join(' ');
  // Spider-eat position handoff (see `.magic-spider-hold` in
  // MAGIC_SPIDER_POUNCE_CSS). While the attack runs, this pawn's committed
  // state is already its own yard, so the outer group would otherwise spring
  // there on the very first frame — before the grab starts. The keyframes pin
  // it on the Spider cell until the bite has hidden it, then hand it to
  // finalX/finalY, where framer-motion has settled all along, so the 94%–99%
  // fade-back restores the pawn in its yard and releasing the class changes
  // nothing. Both endpoints are supplied together with the class, so the
  // custom properties can never be missing while the animation exists.
  const spiderVisualHold = spiderPounce ?? spiderArrivalHold;
  const spiderHoldStyle = spiderVisualHold
    ? ({
        '--spider-hold-from-x': `${spiderVisualHold.cell[1] + 0.5}px`,
        '--spider-hold-from-y': `${spiderVisualHold.cell[0] + 0.5}px`,
        '--spider-hold-to-x': `${finalX}px`,
        '--spider-hold-to-y': `${finalY}px`,
      } as React.CSSProperties)
    : undefined;

  return (
    // Outer group: tile-to-tile x/y movement — GPU-composited layer
    <motion.g
      animate={baseCtrl}
      initial={{ x: finalX, y: finalY }}
      data-magic-switch-pid={MAGIC_SWITCH_TIMING_ENABLED ? pid : undefined}
      data-silk-pawn-id={pid}
      data-silk-head-top={silkHeadTop}
      onClick={() => onPieceClick(pid)}
      className={spiderPounce ? 'magic-spider-hold' : spiderArrivalHold ? 'magic-spider-arrival-hold' : undefined}
      style={{
        cursor: isMovable ? 'pointer' : 'default',
        // NOTE: no opacity here — framer-motion ignores style.opacity
        // updates on this controls-driven motion.g (measured: inline
        // opacity stays "1" while captureHidden renders true). The
        // capture-hide lives on the plain-g wrapper just below instead.
        willChange: 'transform',
        // Keep pawn taps on the fast tap path in mobile WebViews. The existing
        // click event remains the activation event, so tap/cancel semantics
        // and all game behavior stay unchanged.
        touchAction: 'manipulation',
        ...(spiderHoldStyle ?? {}),
      }}>
      {teleportClass ? PAWN_TELEPORT_STYLE : null}

      {/* Capture-hidden wrapper (see style note above): the double-canon
          shattered victim is fully invisible from the shatter instant until
          its yard jump lands (see captureHiddenRef above). Plain-g inline
          opacity always applies; 1 at rest, so no visual change outside the
          shatter beat. The spider-pounce front layer stays outside it. */}
      <g style={{ opacity: captureHidden ? 0 : 1 }}>

      {/* Stack-scale group: Neon premium multi-pawn shrink (1 → 0.70 → 0.55).
          Wraps the shadow + arc/body so the shadow shrinks in lockstep with
          the pawn. Sits outside the arc group so it never fights the
          transient landing squash/stretch — the two scales simply compose.
          Magic Mode teleports run their body animation here (see
          PAWN_TELEPORT_CSS): this group is untouched by every other system. */}
      <motion.g animate={scaleCtrl} initial={{ scale: stackScaleVal }}
        className={bodyAnimationClass || undefined}
        data-spider-prey={spiderPounce ? pid : undefined}
        // Framer Motion owns onAnimationStart for its own callbacks. Capture
        // the native CSS event instead; the prey animation lives on this node.
        onAnimationStartCapture={(e) => {
          if (spiderPounce && e.animationName === 'magic-spider-prey') {
            onSpiderPounceStart(spiderPounce.id);
          }
        }}
        onAnimationEnd={(e) => {
          // Both the normal arrival and its reduced-motion fade end with the
          // pawn fully back on the board.
          if ((e.animationName === 'pawn-tp-arrive' || e.animationName === 'pawn-tp-arrive-fade')
            && teleport === 'arrive' && !tpSettled) {
            setTpSettled(true);
            onTeleportArrivalEndRef.current?.();
          }
          // The pawn owns the normal cleanup beat; reduced motion never starts
          // a run. The id guard prevents an old run clearing a new one.
          if (spiderPounce && e.animationName === 'magic-spider-prey') {
            onSpiderPounceDone(spiderPounce.id);
          }
        }}
        style={{ willChange: 'transform' }}>

        {/* Ground shadow — anchored to base elevation, NOT lifted by arc.
            Part 3 of the "Ready lift": when the piece is selectable its contact
            shadow broadens and lightens, the way a lifted object's does, so the
            rise reads as real elevation instead of a slid-up sprite. Sits on
            its own one-shot tween (never a loop) and Normal is excluded, so
            every other theme at rest is byte-identical to before. */}
        {/* DZ: the old fused foot/shadow ellipse is gone. The plinth is a
            ground fixture in its own right, so it casts a single soft contact
            shadow seated under the plinth footprint (not under the dome). It is
            static — the plinth never lifts, so its shadow never changes. */}
        <motion.g
          animate={switchShadowCtrl}
          initial={{ scale: 1, opacity: 1 }}
          style={{ transformBox: 'fill-box', transformOrigin: 'center center' }}
        >
          {isDz ? (
            <ellipse cx={0.03} cy={DZ_PLINTH_CY + DZ_PLINTH_DEPTH + 0.02}
              rx={DZ_PLINTH_RX * 1.02} ry={DZ_PLINTH_RY * 0.95}
              fill="rgba(20,14,4,0.36)" filter="url(#dz-pawn-shadow)" pointerEvents="none"/>
          ) : (
            <motion.ellipse cx={(isNormal || isFlag) ? 0.02 : 0.04} cy={(isNormal || isFlag) ? 0.33 : HR*0.90}
              initial={false}
              animate={{
                rx: ((isNormal || isFlag) ? 0.30 : HR*0.70) * (ready ? READY_SHADOW_LIFT : 1),
                ry: ((isNormal || isFlag) ? 0.075 : HR*0.18) * (ready ? READY_SHADOW_LIFT : 1),
                opacity: ready ? READY_SHADOW_FADE : 1,
              }}
              transition={READY_RING_IN}
              fill={isClassic ? 'rgba(30,20,8,0.38)' : (isNormal || isFlag) ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.62)'}
              filter={isClassic ? 'url(#cl-pawn-shadow)' : undefined}/>
          )}
        </motion.g>

        {isClassic && (
          <g pointerEvents="none" aria-hidden>
            <ellipse cx={0} cy={baseCY} rx={baseRX} ry={baseRY}
              fill={`url(#clbase${player})`}
              stroke={clBorder} strokeWidth="0.018" strokeOpacity="0.60"/>
            <path d={`M ${baseRX},${baseCY} A ${baseRX} ${baseRY} 0 0 1 ${-baseRX},${baseCY}`}
              fill="none" stroke="#000000" strokeOpacity="0.22" strokeWidth="0.026"/>
            <ellipse cx={0} cy={baseCY - baseRY*0.55} rx={baseRX*0.70} ry={baseRY*0.32}
              fill="white" fillOpacity="0.26"/>
          </g>
        )}

        {/* Capture speaking echo — breathes under the piece while a capture
            voice line (captor) or its reply (victim) is audible. Sits behind
            the body (shadow → echo → piece) so it never obscures the pawn, is
            pointerEvents-none so tap hit-areas stay byte-identical, and rides
            inside the stack-scale group so it shrinks with the pawn. */}
        <AnimatePresence>
          {speakPulse && (
            <SpeakingPawnPulse
              key="speak-pulse"
              kind={speakPulse}
              ringColor={pulseRing}
              glowColor={pulseGlow}
              glowId={`speak-pulse-glow-${player}`}
              reduced={!!pulseReduced}
            />
          )}
        </AnimatePresence>

        {/* Inner group: parabolic Y-arc overlay — GPU-composited for buttery arcs */}
        <motion.g animate={arcCtrl} initial={{ y: 0 }}
          className={shotgunFreeze ? 'sg-victim-freeze' : shotgunPose === 'aim' ? 'sg-aim-pulse' : shotgunPose === 'recoil' ? 'sg-recoil' : undefined}
          style={{ willChange: 'transform', ...(shotgunKick ? ({ '--sg-kx': `${shotgunKick.x}px`, '--sg-ky': `${shotgunKick.y}px` } as React.CSSProperties) : {}) }}>

        {/* ── "Ready lift" part 2: the ground marker ──────────────────────────
            The socket the piece has been lifted out of, drawn in the theme's own
            idiom and left behind at ground level (outside the lift group) so the
            gap between piece and marker is what your eye reads as height.
              Classic — brass double inlay: a bright outer setting line with a
                faint inner one, like a ring set into a wooden board.
              DZ      — a gold khatem, the 8-point star the rest of the DZ board
                is built from, turning one 45° step per 6s (seamless: the star
                maps onto itself). Reduced motion holds it still.
              Neon    — HUD target-lock brackets that snap inward around the hex
                and then breathe once per 2.2s at 3.5%: acquisition, not glow.
            All three are stroke-only geometry with transform-only motion. */}
          {ready && (
            <motion.g key="ready-socket" pointerEvents="none" aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={READY_RING_IN}>
              {isClassic ? (
                <g>
                  <ellipse cx={0} cy={baseCY} rx={baseRX + 0.092} ry={baseRY + 0.060}
                    fill="none" stroke="#D9A400" strokeWidth="0.024" strokeOpacity="0.90"/>
                  <ellipse cx={0} cy={baseCY} rx={baseRX + 0.040} ry={baseRY + 0.028}
                    fill="none" stroke="#D9A400" strokeWidth="0.014" strokeOpacity="0.45"/>
                </g>
              ) : isDz ? (
                <g>
                  {/* Gold setting ring — an octagon outline following the plinth's
                      own footprint (no star: the DZ jump/lift star was removed). */}
                  <polygon points={dzPlinthPoints(0, DZ_PLINTH_CY + DZ_PLINTH_DEPTH * 0.5, DZ_PLINTH_RX + 0.085, DZ_PLINTH_RY + 0.075)}
                    fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.024" strokeOpacity="0.92"
                    strokeLinejoin="round"/>
                  <polygon points={dzPlinthPoints(0, DZ_PLINTH_CY + DZ_PLINTH_DEPTH * 0.5, DZ_PLINTH_RX + 0.040, DZ_PLINTH_RY + 0.040)}
                    fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.013" strokeOpacity="0.45"
                    strokeLinejoin="round"/>
                </g>
              ) : (
                <motion.g
                  initial={{ scale: pulseReduced ? 1 : 1.18 }}
                  animate={{ scale: 1 }}
                  transition={pulseReduced ? { duration: 0 } : READY_LOCK}>
                  <path d={bracketPath(-(HR + 0.115), -(HR + 0.075), HR + 0.115, HR + 0.095, 0.10)}
                    fill="none" stroke={neon} strokeWidth="0.030" strokeOpacity="0.95"
                    strokeLinecap="butt" strokeLinejoin="miter"/>
                </motion.g>
              )}
            </motion.g>
          )}

        {/* ── "Ready lift" part 1: the elevation ──────────────────────────────
            Wraps only the piece body, so the ground shadow and the socket ring
            stay put while the piece rises. Nested inside the arc group, so the
            lift composes with (never fights) hop arcs and landing squash. */}
        {/* DZ detached plinth — drawn here, OUTSIDE the lift group below, so it
            stays seated on the board while the dome body rises out of it. It
            rides inside the arc group so it still travels with the pawn on hops. */}
        {isDz && (
          <g pointerEvents="none" aria-hidden>
            {/* Extruded side wall — darker brass, gives the tile its thickness */}
            <polygon points={dzPlinthWall} fill="url(#dzplinth-wall)"
              stroke={DZ.BORDER_DEEP} strokeWidth="0.016" strokeOpacity="0.70" strokeLinejoin="round"/>
            <rect x={-DZ_PLINTH_RX} y={DZ_PLINTH_CY} width={DZ_PLINTH_RX * 2} height={DZ_PLINTH_DEPTH}
              fill="url(#dzplinth-wall)"/>
            {/* Top face — brushed brass, lit from the upper left */}
            <polygon points={dzPlinthTop} fill="url(#dzplinth-top)"
              stroke={DZ.BORDER_DEEP} strokeWidth="0.016" strokeOpacity="0.80" strokeLinejoin="round"/>
            {/* Inner engraved keyline — a zellige tile's own border */}
            <polygon points={dzPlinthPoints(0, DZ_PLINTH_CY, DZ_PLINTH_RX * 0.80, DZ_PLINTH_RY * 0.76)}
              fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.010" strokeOpacity="0.40" strokeLinejoin="round"/>
            {/* Player-colour inlay ring — ties the shared brass foot to its owner */}
            <ellipse cx={0} cy={DZ_PLINTH_CY} rx={DZ_SOCKET_RX + 0.040} ry={DZ_SOCKET_RY + 0.026}
              fill="none" stroke={dzColor} strokeWidth="0.022" strokeOpacity="0.88"/>
            {/* Recessed socket the dome seats into — reads as a hollow, not a weld */}
            <ellipse cx={0} cy={DZ_PLINTH_CY} rx={DZ_SOCKET_RX} ry={DZ_SOCKET_RY}
              fill="url(#dzplinth-socket)" stroke={DZ.BORDER_DEEP} strokeWidth="0.012" strokeOpacity="0.55"/>
            {/* Front-edge catch-light on the top face rim */}
            <path d={`M ${-DZ_PLINTH_RX * 0.92},${DZ_PLINTH_CY + DZ_PLINTH_RY * 0.40} Q 0,${DZ_PLINTH_CY + DZ_PLINTH_RY * 1.12} ${DZ_PLINTH_RX * 0.92},${DZ_PLINTH_CY + DZ_PLINTH_RY * 0.40}`}
              fill="none" stroke="#FFF3CF" strokeWidth="0.012" strokeOpacity="0.55" strokeLinecap="round"/>
          </g>
        )}

        <motion.g
          animate={switchLiftCtrl}
          initial={{ y: 0, scale: 1 }}
          style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
        >
          <motion.g
            animate={magicSwitchPhaseEnabled && switchSwaySettled
              ? { x: 0, y: 0, rotate: 0, transition: { duration: 0 } }
              : switchSwayCtrl}
            initial={{ x: 0, y: 0, rotate: 0 }}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
          >
            <motion.g animate={liftCtrl} initial={{ y: 0, scale: 1 }} style={{ willChange: 'transform' }}>
              {silkContactAnchor ? (
                <g
                  data-silk-contact-anchor
                  transform={`translate(0 ${silkHeadTop / stackScaleVal})`}
                  pointerEvents="none"
                />
              ) : null}

        {/* ── Spider silk net — back layer under the art, front layer over it ──
            Both layers ride inside the pawn's transform tree, so the wrapped
            state stays attached to this pawn's identity. The plain wrapper
            group carries the one-shot impact dip (fill-box, anchored at the
            pawn's base). Mounted only while this pawn is wrapped. */}
        <g ref={silkDipRef} style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
          {silkWrap ? (
            <MagicSilkNetLayer side="back" theme={silkTheme} wrap={silkWrap} onReleaseDone={handleSilkReleaseDone} />
          ) : null}

        {isFlag ? (
          <FlagPawn player={player} isMovable={isMovable} isPaused={!!paused} reducedMotion={!!pulseReduced} />
        ) : isClassic ? (
          <>
            {/* Ambient warm halo — mirrors the neon bloom's radius so tap/click
                hit-area stays identical between themes (pointer-events follow
                painted geometry on the shared outer <motion.g> onClick). */}
            <circle cx={0} cy={0} r={HR*1.55} fill={clSolid} fillOpacity="0.05"/>

            {/* Dome / helmet body — glossy 3D ball, rich per-colour radial gradient for deep saturation */}
            <circle cx={0} cy={domeCY} r={domeR}
              fill={`url(#clpawn${player})`}
              stroke={clBorder} strokeWidth="0.020" strokeOpacity="0.80"/>

            {/* Core shadow — asymmetric inner shading opposite the highlight, real 3D depth */}
            <ellipse cx={domeR*0.30} cy={domeCY + domeR*0.46} rx={domeR*0.74} ry={domeR*0.34}
              fill="#000000" fillOpacity="0.22"/>

            {/* Subtle bottom-edge rim light — light bouncing up off the board, premium plastic cue */}
            <path
              d={`M ${domeR*0.966},${domeCY + domeR*0.259} A ${domeR} ${domeR} 0 0 1 ${-domeR*0.174},${domeCY + domeR*0.985}`}
              fill="none" stroke="#FFF3D6" strokeOpacity="0.55" strokeWidth="0.018" strokeLinecap="round"/>

            {/* Crisp dome rim */}
            <circle cx={0} cy={domeCY} r={domeR}
              fill="none" stroke="white" strokeWidth="0.010" strokeOpacity="0.24"/>

            {/* Top specular highlight — bright glossy hotspot, luxury lacquered-plastic sheen */}
            <ellipse cx={-0.09} cy={domeCY - 0.10} rx={0.105} ry={0.072}
              fill="white" fillOpacity="0.62"/>
            <circle cx={-0.118} cy={domeCY - 0.132} r="0.032" fill="white" fillOpacity="0.96"/>
            {/* Secondary sheen streak along the upper rim, glass-like curvature cue */}
            <path d={`M ${-domeR*0.55},${domeCY - domeR*0.72} A ${domeR} ${domeR} 0 0 1 ${domeR*0.15},${domeCY - domeR*0.985}`}
              fill="none" stroke="white" strokeOpacity="0.30" strokeWidth="0.012" strokeLinecap="round"/>

            {/* ── "Ready lift" part 4 (Classic only): the catch-light ──────────
                A warm specular arc low on the dome's left shoulder. The piece is
                normally lit from the upper right, so lifting it into the lamp
                shows a second highlight: the material cue that this pawn is in
                hand, not merely outlined. Lives inside the lift group so it
                rises with the piece; stroke-only, so it costs nothing to draw. */}
            {ready && (
              <path d={arcPath(0, domeCY, domeR - 0.014, 152, 214)}
                fill="none" stroke="#FFF6DE" strokeOpacity="0.60" strokeWidth="0.018"
                strokeLinecap="round"/>
            )}
          </>
        ) : isDz ? (
          <>
            {/* Ambient warm halo — mirrors the neon bloom's radius so tap/click hit-area
                stays identical between themes. */}
            <circle cx={0} cy={0} r={HR*1.55} fill={dzColor} fillOpacity="0.06"/>

            {/* Body underside — a thin gold foot-rim closing the dome's flat bottom,
                so the body is a complete object of its own, seated on (not welded to)
                the detached plinth drawn outside the lift group. */}
            <ellipse cx={0} cy={domeCY + 0.55*domeR} rx={0.62*domeR} ry={0.11*domeR}
              fill={shadeColor(DZ.BORDER_GOLD, -18)} stroke={DZ.BORDER_GOLD} strokeWidth="0.014" strokeOpacity="0.90"/>

            {/* Onion-dome / lantern body — the player's Algerian home colour */}
            <path d={dzDomePath(0, domeCY, domeR)}
              fill={`url(#dzpawn${player})`} stroke={DZ.BORDER_GOLD} strokeWidth="0.022" strokeOpacity="0.95"/>

            {/* Gold belt at the dome neck */}
            <path d={`M ${-0.66*domeR},${domeCY-0.56*domeR} A ${0.66*domeR} ${0.14*domeR} 0 0 0 ${0.66*domeR},${domeCY-0.56*domeR}`}
              fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.030" strokeOpacity="0.92"/>

            {/* Facet hairline lattice on the dome face — echoes the board's star-lattice motif */}
            <path d={`M 0,${domeCY-0.95*domeR} L ${0.28*domeR},${domeCY-0.30*domeR} L 0,${domeCY+0.30*domeR} L ${-0.28*domeR},${domeCY-0.30*domeR} Z`}
              fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.012" strokeOpacity="0.40"/>

            {/* Specular highlight */}
            <ellipse cx={-0.16*domeR} cy={domeCY-0.55*domeR} rx={0.13*domeR} ry={0.20*domeR}
              fill="white" fillOpacity="0.42"/>

            {/* Eight-point star finial */}
            <polygon points={starPoints(0, domeCY - 1.15*domeR - 0.075, 0.075, 0.030, 8)} fill={DZ.BORDER_GOLD}/>
            <circle cx={0} cy={domeCY - 1.15*domeR - 0.075} r="0.022" fill="#fff" fillOpacity="0.7"/>
          </>
        ) : isNormal ? (
          <>
            {/* Flat white map-pin / location-marker pawn — Normal board only.
                A chunky white teardrop body with a solid player-colour circle in
                the head and a soft drop shadow beneath (the ground-shadow ellipse
                above). No gloss, no gradients, no neon — just a clean, legible
                game piece. */}
            {/* Movable highlight — quiet flat dark ring around the pin head */}
            {isMovable && (
              <motion.circle cx={0} cy={nmHeadCY} r={nmHeadR + 0.10}
                fill="none" stroke="rgba(58,58,58,0.55)" strokeWidth="0.030"
                animate={{ opacity: [0.25, 0.80, 0.25] }}
                transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}

            {/* White map-pin body — solid, rounded head tapering to a point */}
            <path
              d={nmPath}
              fill="#FFFFFF"
              stroke="rgba(0,0,0,0.28)"
              strokeWidth="0.024"
              strokeLinejoin="round"
            />

            {/* Solid player-colour circle centred in the pin head */}
            <circle cx={0} cy={nmHeadCY} r={nmCircleR} fill={nmColor} />
          </>
        ) : (
          <>
        {/* Ambient neon bloom */}
        <circle cx={0} cy={0} r={HR*1.55} fill={neon} fillOpacity="0.042"/>

        {/* Hex body — rim and fill no longer change when the piece is
            selectable: the "Ready lift" carries that state now, so the pawn
            keeps its own rim at rest and no Gaussian blur is attached to it. */}
        <polygon points={hexPts}
          fill={`url(#pgcp${player})`}
        />

        {/* Neon hex rim */}
        <polygon points={hexPts} fill="none"
          stroke={`url(#pgrim${player})`}
          strokeWidth={0.028}
        />

        {/* Inner hex frame */}
        <polygon points={innerPts}
          fill="none" stroke={neon} strokeWidth="0.012" strokeOpacity="0.26"
        />

        {/* 3 internal circuit trace lines */}
        <line x1={0} y1={-HR*0.86} x2={0} y2={HR*0.86}
          stroke={neon} strokeWidth="0.010" strokeOpacity="0.22"/>
        <line x1={-h3*0.86} y1={-HR*0.5*0.86} x2={h3*0.86} y2={HR*0.5*0.86}
          stroke={neon} strokeWidth="0.010" strokeOpacity="0.17"/>
        <line x1={h3*0.86} y1={-HR*0.5*0.86} x2={-h3*0.86} y2={HR*0.5*0.86}
          stroke={neon} strokeWidth="0.010" strokeOpacity="0.17"/>

        {/* Vertex tick marks (5 — skip top, reserved for antenna) */}
        {([[h3,-HR*0.5],[h3,HR*0.5],[0,HR],[-h3,HR*0.5],[-h3,-HR*0.5]] as [number,number][])
          .map(([vx,vy], vi) => (
            <line key={vi}
              x1={vx} y1={vy}
              x2={vx*(1+0.068/HR)} y2={vy*(1+0.068/HR)}
              stroke={neon} strokeWidth="0.018" strokeOpacity="0.66"
            />
          ))}

        {/* Top antenna spike + signal dot */}
        <line x1={0} y1={-HR} x2={0} y2={-HR-0.172}
          stroke={neon} strokeWidth="0.015" strokeOpacity="0.84" strokeLinecap="round"/>
        <circle cx={0} cy={-HR-0.172} r="0.026" fill={neon} opacity="0.92"/>

        {/* Central targeting crosshair */}
        <line x1={-0.118} y1={0} x2={0.118} y2={0}
          stroke="white" strokeWidth="0.013" strokeOpacity="0.60"/>
        <line x1={0} y1={-0.118} x2={0} y2={0.118}
          stroke="white" strokeWidth="0.013" strokeOpacity="0.60"/>
        <circle cx={0} cy={0} r="0.054"
          fill="none" stroke="white" strokeWidth="0.011" strokeOpacity="0.44"/>

        {/* Specular highlight along upper-left edge */}
        <line
          x1={-h3*0.48} y1={-HR*0.5*0.48}
          x2={-h3*0.04} y2={-HR*0.88}
          stroke="white" strokeWidth="0.028" strokeOpacity="0.56" strokeLinecap="round"
        />
        <circle cx={-h3*0.27} cy={-HR*0.68} r="0.019" fill="white" opacity="0.46"/>

        {/* Safe-star badge — this pawn is alone on a safe-star cell. A crisp
            glowing white star medallion frames the targeting crosshair,
            carrying the "safe" cue onto the pawn itself. The board-level star
            hides for exactly this case (see the Neon safe-star cell block
            below) so the two never double up. */}
        {showSafeStar && (
          <g filter="url(#star-glow)" pointerEvents="none">
            <circle cx={0} cy={0} r="0.145" fill="white" fillOpacity="0.16"/>
            <polygon points={starPoints(0, 0, 0.155, 0.064, 5)}
              fill="white" fillOpacity="0.96"
              stroke="white" strokeWidth="0.008" strokeOpacity="0.90"/>
          </g>
        )}
          </>
        )}

          {silkWrap ? (
            <MagicSilkNetLayer side="front" theme={silkTheme} wrap={silkWrap} onReleaseDone={handleSilkReleaseDone} />
          ) : null}
        </g>

        {/* التهديد markers — the board-state warning pair, independent of any
            voice line (they live as long as the threat persists, exactly like
            a safe-star badge). Target = amber "!" danger beacon (anxious),
            attacker = crimson predatory-eye glyph (watching). Rendered ON
            TOP of the piece body (after the body closes) so they read as a
            foreground alert mounted on the pawn — the deliberate opposite of
            the moveable halo and capture echo, which live *behind* the pawn.
            pointerEvents-none so tap hit-areas are unchanged, and inside the
            stack-scale group so they shrink with the pawn. */}
        <AnimatePresence>
          {threatRole === 'target' && (
            <ThreatTargetBeacon
              key="threat-target"
              badge={threatTargetTok.badge}
              mark={threatTargetTok.mark}
              rim={threatTargetTok.rim}
              reduced={!!pulseReduced}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {threatRole === 'attacker' && (
            <ThreatPredatorEye
              key="threat-attacker"
              frame={threatAttackerTok.frame}
              rim={threatAttackerTok.rim}
              reduced={!!pulseReduced}
            />
          )}
        </AnimatePresence>

        {/* الهروب marker — one-shot relief puff on a piece that has just
            slipped out of an attacker's 1-2 square range. A single
            breathe-and-dissolve pass, then it removes itself via
            onEscapeMarkerDone (the marker is a moment, not a state). Mounted
            exactly like the threat glyphs: on top of the body, pointer-events
            none, inside the stack-scale group so it shrinks with the pawn. */}
        <AnimatePresence>
          {escapeMarkerId !== null && escapeMarkerId !== undefined && (
            <EscapeReliefMarker
              key={`escape-${escapeMarkerId}`}
              puff={escapeTok.puff}
              wisp={escapeTok.wisp}
              ink={escapeTok.ink}
              rim={escapeTok.rim}
              reduced={!!pulseReduced}
              onDone={() => onEscapeMarkerDoneRef.current?.(escapeMarkerId)}
            />
          )}
        </AnimatePresence>
            </motion.g>
          </motion.g>
        </motion.g>
      </motion.g>
      </motion.g>
      </g>
      {spiderPounce ? <MagicSpiderPounceFront color={neon} angleDeg={spiderPounce.angleDeg} /> : null}
    </motion.g>
  );
});

// ─── Shockwave burst — neon ripple rings that emanate from the capture tile ────
const ShockwaveEffect = memo(function ShockwaveEffect({
  x, y, neon, onDone,
}: { x: number; y: number; neon: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 750);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <g pointerEvents="none">
      {/* Three expanding neon rings, staggered */}
      {[0, 1, 2].map(i => (
        <motion.circle
          key={i}
          cx={x} cy={y} r={0.10}
          fill="none"
          stroke={neon}
          strokeWidth={0.09 - i * 0.022}
          style={{ transformOrigin: `${x}px ${y}px` }}
          initial={{ scale: 1, opacity: 0.88 - i * 0.08 }}
          animate={{ scale: 12 + i * 3, opacity: 0 }}
          transition={{ duration: 0.46 + i * 0.11, delay: i * 0.07, ease: 'easeOut' }}
        />
      ))}
      {/* Hot core — bright filled disc that implodes inward */}
      <motion.circle
        cx={x} cy={y} r={0.42}
        fill={neon}
        style={{ transformOrigin: `${x}px ${y}px` }}
        initial={{ scale: 1, fillOpacity: 0.72 }}
        animate={{ scale: 0.08, fillOpacity: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      />
    </g>
  );
});

// ─── Home Finish VFX — cyberpunk neon burst when a pawn reaches center ────────
const HomeFinishVFX = memo(function HomeFinishVFX({
  x, y, neon, onDone,
}: { x: number; y: number; neon: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 950);
    return () => clearTimeout(t);
  }, [onDone]);

  const SPOKES = 8;
  const SPOKE_LEN = 2.8;

  return (
    <g pointerEvents="none">
      {/* White-hot core flash */}
      <motion.circle cx={x} cy={y} r={0.16}
        fill="white"
        style={{ transformOrigin: `${x}px ${y}px` }}
        initial={{ scale: 1, opacity: 0.95 }}
        animate={{ scale: 5, opacity: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
      />
      {/* Neon core burst */}
      <motion.circle cx={x} cy={y} r={0.22}
        fill={neon}
        style={{ transformOrigin: `${x}px ${y}px` }}
        initial={{ scale: 1, opacity: 0.88 }}
        animate={{ scale: 4, opacity: 0 }}
        transition={{ duration: 0.40, ease: 'easeOut' }}
      />
      {/* Three expanding neon rings, staggered */}
      {[0, 1, 2].map(i => (
        <motion.circle
          key={i}
          cx={x} cy={y} r={0.12}
          fill="none"
          stroke={neon}
          strokeWidth={0.11 - i * 0.026}
          style={{ transformOrigin: `${x}px ${y}px` }}
          initial={{ scale: 1, opacity: 0.90 - i * 0.14 }}
          animate={{ scale: 11 + i * 6, opacity: 0 }}
          transition={{ duration: 0.54 + i * 0.14, delay: i * 0.09, ease: 'easeOut' }}
        />
      ))}
      {/* Outer white sparkle ring */}
      <motion.circle cx={x} cy={y} r={0.09}
        fill="none" stroke="white" strokeWidth={0.065}
        style={{ transformOrigin: `${x}px ${y}px` }}
        initial={{ scale: 1, opacity: 0.88 }}
        animate={{ scale: 16, opacity: 0 }}
        transition={{ duration: 0.78, delay: 0.06, ease: 'easeOut' }}
      />
      {/* 8 radial particle sparks flying outward */}
      {Array.from({ length: SPOKES }, (_, i) => {
        const angle  = (i / SPOKES) * Math.PI * 2;
        const tx     = Math.cos(angle) * SPOKE_LEN;
        const ty     = Math.sin(angle) * SPOKE_LEN;
        return (
          <motion.g
            key={i}
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{ x: tx, y: ty, opacity: 0 }}
            transition={{ duration: 0.50, delay: 0.04, ease: 'easeOut' }}
          >
            <circle cx={x} cy={y} r={0.10} fill={neon}/>
          </motion.g>
        );
      })}
    </g>
  );
});

// ─── Hop-step light burst — Neon board only ───────────────────────────────────
// A quick radial energy flash (ring + hot core + short outward rays) fired the
// instant a pawn physically lands on a cell mid-hop. Fires once per step of a
// multi-cell move (see PawnToken's hop loop), not just on the final landing —
// unlike ShockwaveEffect/HomeFinishVFX above, this is NOT tied to captures or
// finishing; it is purely a per-step movement flourish, kept short (<=300ms)
// so back-to-back steps on a long move don't smear together.
// One-shot burst keyframes — value-for-value copies of the former framer
// one-shots (initial→animate with easeOut): ring 0.30 s, core 0.20 s, spark
// 0.15 s, spokes 0.24 s. Scale-from-origin + opacity only, colours never in the
// keyframes (neon colour stays on the elements' stroke/fill attributes), so one
// global block serves every burst instance. CSS-driven so each landed hop step
// costs zero per-frame JS — framer used to rewrite style opacity/scale on all
// nine burst nodes for the duration of every burst.
const NEON_BURST_CSS = `
@keyframes neonBurstRing  { from { transform: scale(1);   opacity: .85; } to { transform: scale(5);   opacity: 0; } }
@keyframes neonBurstCore  { from { transform: scale(1);   opacity: .9;  } to { transform: scale(2.4); opacity: 0; } }
@keyframes neonBurstSpark { from { transform: scale(1);   opacity: .85; } to { transform: scale(1.6); opacity: 0; } }
@keyframes neonBurstSpoke { from { transform: scale(.2);  opacity: .85; } to { transform: scale(1);   opacity: 0; } }
`;

const HopBurstEffect = memo(function HopBurstEffect({
  x, y, neon, onDone,
}: { x: number; y: number; neon: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 340);
    return () => clearTimeout(t);
  }, [onDone]);

  const SPOKES     = 6;
  const SPOKE_LEN  = 0.60;
  const origin = { transformOrigin: `${x}px ${y}px` } as const;

  return (
    <g pointerEvents="none">
      <style>{NEON_BURST_CSS}</style>
      {/* Crisp expanding ring — the outer edge of the burst */}
      <circle cx={x} cy={y} r={0.15}
        fill="none" stroke={neon} strokeWidth={0.075}
        style={{ ...origin, animation: 'neonBurstRing 0.30s ease-out both' }}
      />
      {/* Hot core flash — bright center that blooms and fades fast */}
      <circle cx={x} cy={y} r={0.13}
        fill={neon}
        style={{ ...origin, animation: 'neonBurstCore 0.20s ease-out both' }}
      />
      {/* White-hot inner spark — sharp punch at the very center */}
      <circle cx={x} cy={y} r={0.06}
        fill="white"
        style={{ ...origin, animation: 'neonBurstSpark 0.15s ease-out both' }}
      />
      {/* Short outward light rays — grow from the core and fade; reads as a
          beam burst rather than flying particles (no positional animation,
          only scale-from-origin + opacity). */}
      {Array.from({ length: SPOKES }, (_, i) => {
        const angle = (i / SPOKES) * Math.PI * 2;
        return (
          <line
            key={i}
            x1={x} y1={y}
            x2={x + Math.cos(angle) * SPOKE_LEN}
            y2={y + Math.sin(angle) * SPOKE_LEN}
            stroke={neon} strokeWidth={0.045} strokeLinecap="round"
            style={{ ...origin, animation: 'neonBurstSpoke 0.24s ease-out both' }}
          />
        );
      })}
    </g>
  );
}, (prev, next) => prev.x === next.x && prev.y === next.y && prev.neon === next.neon);

// ─── Neon hop-burst layer — self-contained, Neon board only ──────────────────
// The bursts used to live in GameBoardScreen state: every landed hop step
// appended an entry and every finished burst removed one, re-rendering the
// whole screen component (and re-diffing its children) up to twice per step —
// about ten extra full React commits for a five-step move, interleaved with
// the hop frames themselves. The list now lives here, where a render is just
// the burst list, so GameBoardScreen never re-renders for a burst again.
// spawn() is a ref channel (useImperativeHandle): handleNeonHopLand's call
// path, its per-step timing and its ordering are unchanged — only who
// re-renders changed. The ref is attached solely by the Neon board path in
// BoardSVG below and stays null on every other theme (spawnHopBurst is only
// ever invoked for Neon, exactly as before).
//
// Layer placement: this svg sits between the pre-marker FX layer and the
// magic-die marker layer — the exact paint position the bursts previously had
// inside the pre-marker FX svg (above the shockwave/home FX, below the magic
// markers and the pawns), so z-order is value-for-value identical.
export type NeonHopBurstLayerHandle = {
  spawn: (x: number, y: number, neon: string) => void;
  clear: () => void;
};

const NeonHopBurstLayer = forwardRef<NeonHopBurstLayerHandle, {}>(
  function NeonHopBurstLayer(_props, ref) {
  const [bursts, setBursts] = useState<HopBurstEvent[]>([]);
  const idRef = useRef(0);

  useImperativeHandle(ref, () => ({
    spawn: (x: number, y: number, neon: string) => {
      const id = ++idRef.current;
      setBursts(prev => [...prev, { x, y, neon, id }]);
    },
    // Exit-modal pause path only (see the showExitConfirm effect): same
    // "drop every live burst" the old setHopBursts([]) call performed.
    clear: () => setBursts([]),
  }), []);

  const remove = useCallback((id: number) => {
    setBursts(prev => prev.filter(b => b.id !== id));
  }, []);

  return (
    <svg viewBox="0 0 15 15" xmlns="http://www.w3.org/2000/svg"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', willChange: 'transform' }}>
      {bursts.map(b => (
        <HopBurstEffect key={b.id} x={b.x} y={b.y} neon={b.neon} onDone={() => remove(b.id)} />
      ))}
    </svg>
  );
});

// ─── Dust puff — Classic board only ───────────────────────────────────────────
// A soft, muted dust puff left behind at the cell a pawn just vacated mid-hop.
// Mirrors HopBurstEffect's per-step lifecycle (fires once per hop of a multi-
// cell move, not just the final landing) but reads as a gentle ground-kick cue
// rather than an energy burst: earthy/grayish tones only — never tinted to the
// player's color — no bright core, no rays, no expanding ring. Classic board
// (isClassic) only; Neon and DZ never spawn this effect.
const DUST_TONES = ['#B7A688', '#A6906E', '#8F7B60'] as const; // warm gray-tan, board-neutral

const DustPuffEffect = memo(function DustPuffEffect({
  x, y, onDone,
}: { x: number; y: number; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 320);
    return () => clearTimeout(t);
  }, [onDone]);

  // Three small overlapping puffs, gently staggered, so the cloud reads as a
  // soft irregular puff rather than a single perfect circle.
  const PUFFS = [
    { dx: -0.075, dy:  0.03,  r: 0.115, delay: 0 },
    { dx:  0.08,  dy:  0.015, r: 0.13,  delay: 0.025 },
    { dx:  0.0,   dy: -0.04,  r: 0.10,  delay: 0.05 },
  ];

  return (
    <g pointerEvents="none">
      {PUFFS.map((p, i) => (
        <motion.circle
          key={i}
          cx={x + p.dx} cy={y + p.dy} r={p.r}
          fill={DUST_TONES[i]}
          style={{ transformOrigin: `${x + p.dx}px ${y + p.dy}px` }}
          initial={{ scale: 0.45, opacity: 0.30 }}
          animate={{ scale: 1.6, opacity: 0 }}
          transition={{ duration: 0.26, delay: p.delay, ease: 'easeOut' }}
        />
      ))}
    </g>
  );
}, (prev, next) => prev.x === next.x && prev.y === next.y);

// ─── Neon exit-modal pause support ────────────────────────────────────────────
// While the "Save before quit?" modal is open, the Neon board must be fully
// still behind the modal's semi-transparent backdrop: its bright neon pulses
// and in-flight VFX otherwise shine through the blurred overlay as a visible
// flicker. Each pulsing animation is retargeted to its resting (first
// keyframe) value with a short ease-out settle (SETTLE_TRANSITION, replacing
// the site's original infinite-repeat transition for the duration of the
// pause). When the pause lifts, the original keyframes restart from exactly
// that resting value, so the pulse resumes with no visible phase jump. Only
// ever used while `paused` is true (Neon + exit modal) — Classic and DZ keep
// their exact original animate targets and transitions.
const SETTLE_MS = 0.3;
const SETTLE_TRANSITION: Transition = { duration: SETTLE_MS, ease: 'easeOut' };

// ─── Shared animation types (used by BoardSVG and GameBoardScreen) ────────────
/**
 * Magic Mode step 3 placeholder: the reveal's random result is purely visual
 * for now. The next step will replace this body (the value becomes gameplay);
 * keeping it a named no-op makes that single point obvious.
 */
const MAGIC_DIE_RESOLVED_STUB = (_kind: 'normal' | 'red', _value: number, _pawnId: string): void => {
  // Intentionally does nothing — no gameplay effect in this step.
};
// ── Magic Switch step 3 — selection config ──────────────────────────────────
// One tuning surface for the hold-phase choice. Durations are wall-clock at
// timeScale 1; the fixture multiplies every one of them by its own timeScale so
// slow motion stays coherent (production always runs the 1× path).
/** Stable empty array: keeps BoardSVG's props identical while idle. */
const NO_SWITCH_TARGETS: readonly MagicSwitchSelectionTarget[] = Object.freeze([]);

const MAGIC_SWITCH_SELECTION_CONFIG = {
  /** Computer turn: orbit this long before the automatic pick. */
  computerBeatMs: 550,
  /** Exactly one legal target: highlight it, hold a readable beat, take it. */
  singleTargetMs: 700,
  /** Idle failsafe: never leave a match stuck on a pending choice. */
  failsafeMs: 60000,
} as const;

function safeSelectionTimeScale(value: number): number {
  return Number.isFinite(value) ? Math.max(0.1, Math.min(1, value)) : 1;
}

/** timeScale < 1 means slow motion, i.e. longer durations. */
function scaleSelectionMs(durationMs: number, timeScale: number): number {
  return Math.max(1, Math.round(durationMs / timeScale));
}

type ShockwaveEvent = { x: number; y: number; neon: string; id: number };
type HomeImpactEvent = { player: number; index: number; id: number };
// الهروب one-shot relief puff — one per escaping pawn, self-removing when its
// single exhale finishes (see EscapeReliefMarker). A list because one move can
// resolve the threats of more than one piece at once.
type EscapeMarkerEvent = { player: number; index: number; id: number };
// Neon-only per-step hop light burst (see HopBurstEffect) — one fires at every
// cell a pawn lands on mid-move, not just the final destination.
type HopBurstEvent = { x: number; y: number; neon: string; id: number };
// Classic-only per-step dust puff (see DustPuffEffect) — one fires at every
// cell a pawn vacates mid-move, not just the final destination.
type DustPuffEvent = { x: number; y: number; id: number };
type MagicSwitchLanding = { id: number; pid: string; position: readonly [number, number] };
type MagicSwitchPhaseHandler = (
  phase: MagicSwitchLandingPhase,
  profile: MagicSwitchLandingProfile,
  timeScale: number,
) => void;
/** Step 4: moves one pawn's switch-lift control (y, scale) with no render. */
type MagicSwitchPawnLift = (
  y: number,
  scale: number,
  durationMs: number,
  ease?: readonly [number, number, number, number],
) => void;
/** Step 4: the board-level lift entry point the swap FX calls, by pid. */
type MagicSwitchSwapLift = (
  pid: string,
  y: number,
  scale: number,
  durationMs: number,
  ease?: readonly [number, number, number, number],
) => void;

/**
 * Place / repair Magic Mode tools for a match according to the active tool
 * selection (`lib/magic/magic-tools`). Only enabled tools get a placement: an
 * absent GameState field is what keeps a disabled tool inert in every rule,
 * renderer and save. Enabled tools keep their saved placement when it is valid
 * and does not overlap a pawn or another enabled item; the existing "never on
 * a pawn or another item" rules run in the same gate -> dice -> switch order.
 */
function setupMagicTools(game: E.GameState, tools: MagicToolFlags, newMatch = false, spiderCell?: readonly [number, number]): E.GameState {
  // Occupied track cells (pawns). Placement/repair must never overlap them.
  const occupiedPawnCells: [number, number][] = [];
  for (const p of game.pieces) {
    if (p.relPos < 0 || p.relPos >= E.FINISHED_POS) continue;
    const g = E.getGridPos(p.player, p.relPos);
    if (g) occupiedPawnCells.push([g[0], g[1]]);
  }
  const cellKey = (c: readonly [number, number]) => `${c[0]},${c[1]}`;
  const pawnKeys = new Set(occupiedPawnCells.map(cellKey));

  // Gate: part of the game state. Older Magic Mode saves may lack it; repair it
  // (or any overlap from a legacy fallback) to a safe, free cell.
  let magicGate: E.GameState['magicGate'];
  if (tools.gate) {
    const savedDice = tools.dice ? game.magicDice ?? [] : [];
    const blockedForGate = spiderCell ? [...savedDice, { cell: spiderCell }] : savedDice;
    // A new gate has no previous cell to exclude from relocation candidates.
    magicGate = game.magicGate ?? (newMatch
      ? relocateMagicGate({ cell: [-1, -1] }, game.pieces, null, blockedForGate, spiderCell)
      : createMagicGatePlacementSafe(game.pieces, blockedForGate, spiderCell));
    const gateKey = cellKey(magicGate.cell);
    const onPawn = pawnKeys.has(gateKey);
    const onDie = savedDice.some(d => cellKey(d.cell) === gateKey);
    if (onPawn || onDie) magicGate = createMagicGatePlacementSafe(game.pieces, blockedForGate, spiderCell);
  }

  // Magic dice: keep saved valid dice when they don't overlap pawns / gate /
  // each other; otherwise (missing or overlapping) recreate them safely.
  let magicDice: E.GameState['magicDice'];
  if (tools.dice) {
    magicDice = game.magicDice;
    if (magicDice) {
      const gateKey = magicGate ? cellKey(magicGate.cell) : null;
      const seen = new Set<string>();
      let bad = false;
      for (const d of magicDice) {
        const k = cellKey(d.cell);
        if (seen.has(k) || k === gateKey || pawnKeys.has(k)) { bad = true; break; }
        seen.add(k);
      }
      if (bad) magicDice = undefined;
    }
    if (!magicDice) {
      magicDice = createMagicDicePlacements([
        ...(magicGate ? [magicGate.cell] : []),
        ...occupiedPawnCells,
        ...(spiderCell ? [spiderCell] : []),
      ], spiderCell);
    }
  }

  // Existing tools take priority on restore. A pawn can legitimately stand on
  // an existing Switch (Step 1 has no landing effect), so do not move it then.
  let magicSwitch: E.GameState['magicSwitch'];
  if (tools.switch) {
    const blockedItems = [
      ...(magicGate ? [magicGate.cell] : []),
      ...(magicDice ?? []).map(d => d.cell),
      ...(spiderCell ? [spiderCell] : []),
    ];
    const switchOverlapsItem = game.magicSwitch && blockedItems.some(
      cell => cellKey(cell) === cellKey(game.magicSwitch!.cell),
    );
    magicSwitch = (!switchOverlapsItem && game.magicSwitch)
      ? game.magicSwitch
      : pickMagicSwitchPlacement(Math.random, [...blockedItems, ...occupiedPawnCells]) ?? undefined;
  }

  // Disabled tools leave no trace in this match: their fields are stripped.
  const result: E.GameState = { ...game };
  if (magicGate) result.magicGate = magicGate; else delete result.magicGate;
  if (magicDice) result.magicDice = magicDice; else delete result.magicDice;
  if (!tools.dice) delete result.magicForced;
  if (magicSwitch) result.magicSwitch = magicSwitch; else delete result.magicSwitch;
  return result;
}

type PieceAnim = {
  steps: HopStep[] | 'defeat' | null;
  startX?: number;   // piece's visual X before the hop starts (for axis-diff)
  startY?: number;   // piece's visual Y before the hop starts
  onLastHop?: () => void;
  onArrival?: () => void;
  /** Fires after the existing Magic Gate arrival animation finishes. */
  onTeleportArrivalEnd?: () => void;
  /**
   * Magic gate teleport only: true = the pawn is being swallowed (shrink into
   * the gate, then hide), 'arrive' = it re-materialises at its destination
   * (scale up from nothing). Absent for every ordinary move, so all other
   * animation paths are untouched.
   */
  teleport?: true | 'arrive';
  /**
   * Double-canon capture only: the hop loop stops on its last (approach) step
   * and holds there — instead of springing back to the pre-move anchor —
   * while the shotgun beat plays. Absent for Original and every other move.
   */
  holdAtLastStep?: boolean;
  /**
   * Double-canon capture only: this shattered victim is invisible from the
   * shatter instant until the commit, then its token jumps (duration 0,
   * invisibly) straight into its yard — no defeat arc, no visible flight.
   */
  shotgunHidden?: boolean;
  /**
   * Double-canon capture only: the ~80ms impact freeze between FIRE and
   * SHATTER — the victim token plays a one-shot squash jolt (see
   * SHOTGUN_POSE_CSS) while the overlay's impact star holds it in place.
   * Set at SHOTGUN_FIRE_AT_MS, replaced by shotgunHidden at the shatter.
   */
  shotgunFrozen?: boolean;
  /**
   * Double-canon capture only (attacker): 'aim' = tremble pulse while lining
   * up the shot (360ms→FIRE), 'recoil' = backward kick at FIRE. Cleared
   * ~320ms after FIRE and by the final-hop anim replacement.
   */
  shotgunPose?: 'aim' | 'recoil';
};

// ─── Magic gate teleport: board effects & gate relocation cascade ────────────
// One swallow flash at the gate, one arrival flash at the destination, and a
// two-step gate relocation (out at the old cell → in at the new one). Each
// entry is a plain id so the FX component unmounts itself completely when its
// short animation ends — nothing is left on the board afterwards.
type GateSwallowEvent = { x: number; y: number; id: number };
type GateArrivalEvent = { x: number; y: number; id: number };
/** 'out' / 'in' dress the gate's own relocation; 'idle' is the resting gate. */
type GatePhase = 'idle' | 'out' | 'in';
const RELOCATE_OUT_MS = 90;
const RELOCATE_IN_MS = 330;
/** How long the pawn takes to implode into the gate before it re-materialises. */
const SWALLOW_MS = 230;

// ─── Capture speaking pulse target ────────────────────────────────────────────
// Which board pawn carries a capture voice line right now: the captor's pawn
// while the الأكل line is audible, the victim's pawn while its رد الأكل reply
// is audible. Derived from the same subscribeSpeaking broadcast that drives
// the corner SpeakingAura (see GameBoardScreen) — never from the capture event
// itself, so the visual is tied to actual playback start/end, including
// interrupts and watchdog cutoffs.
interface CaptureSpeakPulseTarget {
  player: number;
  index: number;
  kind: SpeakingKind;
}

// ─── BoardSVG — pure game board ───────────────────────────────────────────────
interface BoardSVGProps {
  game: E.GameState;
  isAnimating: boolean;
  onPieceClick: (pid: string) => void;
  springCfg: { stiffness: number; damping: number; mass: number };
  hopMs: number;
  // Animation state — owned by GameBoardScreen, threaded down here for rendering
  pieceAnims: Record<string, PieceAnim>;
  shockwave: ShockwaveEvent | null;
  onShockwaveDone: () => void;
  homeImpact: HomeImpactEvent | null;
  homeFinishVFX: ShockwaveEvent | null;
  onHomeFinishDone: () => void;
  // Neon-only per-step hop light bursts — list (not a single slot) because a
  // multi-cell move can have several in flight at once. Owned by GameBoardScreen.
  hopBurstLayerRef: { current: NeonHopBurstLayerHandle | null };
  onHopStepLand: (x: number, y: number, neon: string) => void;
  // Classic-only per-step dust puffs — list because a multi-cell move can have
  // several puffs alive at once. Owned by GameBoardScreen.
  dustPuffs: DustPuffEvent[];
  onDustPuffDone: (id: number) => void;
  onDustStep: (x: number, y: number) => void;
  onDzSparkleStep: (x: number, y: number) => void;
  boardStyle?: BoardStyle;
  // Neon exit-modal pause (see SETTLE_TRANSITION above): while the "save before quit?"
  // modal is open, the board's bright continuous animations settle to their
  // dim resting values so nothing pulses through the modal's semi-transparent
  // backdrop. Always false for Classic and DZ.
  paused?: boolean;
  // Flag theme only: the paint-splat sound stays silent while the game is
  // paused — exit-confirmation sheet open or the app backgrounded. The splat
  // visuals and hop animation are unaffected; this gates audio only. (The
  // winner case is handled next to FlagSplatLayer, from `game.winner`.)
  splatSoundMuted?: boolean;
  // Board pawn currently carrying a capture voice line (الأكل primary or its
  // reply), or null while no capture voice is audible. See CaptureSpeakPulseTarget.
  captureSpeakPulse?: CaptureSpeakPulseTarget | null;
  // الهروب one-shot relief puffs currently breathing out on the board. Owned by
  // GameBoardScreen; each entry removes itself when its exhale finishes.
  escapeMarkers: EscapeMarkerEvent[];
  onEscapeMarkerDone: (id: number) => void;
  // Magic Mode: the marker kind hidden while a die reveal plays over it. Null
  // in normal games, so nothing about BoardSVG changes with magicMode OFF.
  hiddenMagicKind?: 'normal' | 'red' | null;
  /** Match-level visual gate for the temporary Spider decoration. */
  magicMode: boolean;
  spiderCell: readonly [number, number] | null;
  /** One eligible arrival currently playing the visual-only Spider pounce. */
  spiderPounce: SpiderPounceEvent | null;
  spiderArrivalHold: SpiderPounceEvent | null;
  /** A silk shot is live: the acting Spider replaces the resting marker 1:1. */
  spiderSilkActive?: boolean;
  /** Only the selected pawn gets a transient rendered-head sampling anchor. */
  silkTargetPid?: string | null;
  /** Spider silk net (visual-only): pid of the wrapped pawn + its wrap state. */
  silkWrapPid: string | null;
  silkNetWrap: SilkWrapState | null;
  onSilkNetReleaseDone: () => void;
  onSpiderPounceDone: (id: number) => void;
  onSpiderPounceStart: (id: number) => void;
  /**
   * Spider awareness (visual-only): which adjacent detection cell the Spider
   * is currently watching, or null while it rests. Owned by GameBoardScreen;
   * changes only when a pawn stops on or leaves one of the two cells.
   */
  spiderAlertSide: SpiderAlertSide | null;
  /** Per-tool switches (all derived from the match config; false when Magic Mode is off). */
  magicDiceOn: boolean;
  magicGateOn: boolean;
  magicSwitchOn: boolean;
  // The single active landing is moved to the end of pawn paint order only
  // while its Switch effect is alive; phase motion remains local to the pawn.
  switchLanding: MagicSwitchLanding | null;
  // Step 3 selection: the eligible pawns currently highlighted, or an empty
  // array while no selection is active (the rings then render nothing at all).
  switchTargets: readonly MagicSwitchSelectionTarget[];
  /** Step 4: rings stay for the swap and fade out with it. */
  switchTargetsFading: boolean;
  switchOrbitBackLayerRef: { current: SVGGElement | null };
  onSwitchPawnPhaseController: (pid: string, handler: MagicSwitchPhaseHandler | null) => void;
  /** Step 4: per-pawn swap-lift registry (same idea, one write channel). */
  onSwitchSwapLift: (pid: string, lift: MagicSwitchPawnLift | null) => void;
  onSwitchMarkerHandoffController: (handle: MagicSwitchMarkerHandoffHandle | null) => void;
  // Magic gate teleport FX (Magic Mode only; null/[] otherwise).
  gateSwallow: GateSwallowEvent | null;
  gateArrival: GateArrivalEvent | null;
  onGateSwallowDone: () => void;
  onGateArrivalDone: () => void;
  /** The gate's own relocation cascade: 'out' → 'in' → 'idle'. */
  gatePhase: GatePhase;
  /** Double-canon capture beat (lazy overlay; null except mid-capture). */
  shotgunRun: ShotgunRun | null;
  /** Move-seq whose settled debris is fading out (set at the final hop's
   *  real landing + settle; null at rest and during the beat itself). */
  shotgunDebrisFadeFor: number | null;
}

// ─── Neon breathing outline — its own compositor layer ───────────────────────
// The Neon board's border is one full-board rounded rect whose stroke colour,
// opacity and width breathe on a 2.4 s loop. While it lived inside the board
// SVG, every pulse frame dirtied that SVG's paint layer, so the whole board
// (tiles, gradients, filters, pawns) was re-rasterised forever — even at rest.
// It now lives here, in a dedicated overlay promoted with `will-change`, so one
// pulse frame repaints a single rounded rect instead of the board.
//
// Nothing visible changed: same geometry (x/y 0.05, 14.90 square, rx 0.20 in the
// same 0 0 15 15 viewBox), same colours, same keyframes, same 2.4 s loop, the
// same 14 px rounded clip as the felt beneath it (identical box, identical
// radius), and the same freeze — `paused` is the Neon exit-modal pause
// (GameBoardScreen's `exitPause`), the only state that ever stopped this pulse.
// The one measurable side effect is sub-pixel: the board SVG's own content is
// now rasterised on a ~0.2 device-px different grid (this rect no longer widens
// that SVG's paint bounds). No layout, colour, size or timing differs.
//
// Layering: it sits directly above the felt SVG and below every layer that was
// already above the board (the magic overlays are later siblings with z-index 2,
// the switch target buttons are painted above the felt). It paints only in the
// outermost ~0.11 board units, where no pawn, dice panel, magic item or effect
// is ever drawn, and it is pointer-events: none, so no tap can land on it.
// Breathing values: exactly the former framer keyframes
// strokeOpacity [0.40, 0.78, 0.40] + strokeWidth [0.08, 0.12, 0.08],
// duration 2.4 s, ease-in-out per segment, infinite — but CSS-driven, like the
// pulse layer below: zero JS per frame (the framer loop used to rewrite three
// SVG attributes every frame, which re-recorded and re-rasterised this layer's
// full-board surface ~once per frame at idle). The stroke colour is NOT part of
// the loop (it never was, by design): it only changes with the active player
// and tweens via a plain CSS transition. This also repairs a pre-existing
// framer quirk where `repeat: Infinity` leaked the tween progress into the
// stroke colour's alpha — the hairline used to ramp from invisible to solid and
// snap back to invisible every 2.4 s instead of resting at 0.40–0.78 opacity.
const NEON_OUTLINE_CSS = `
@keyframes neonOutlineBreath {
  0%, 100% { opacity: 0.40; stroke-width: 0.08; }
  50% { opacity: 0.78; stroke-width: 0.12; }
}
`;
// Neon-only perf note: the opacity half of the breath now animates element
// `opacity` instead of `stroke-opacity` — pixel-identical on a fill="none"
// rect, and compositor-driven (see the NEON_PULSE_CSS note). The stroke-width
// half stays a real stroke-width animation: nothing else can reproduce that
// exact look, and its layer is one hairline rect, so its remaining main-thread
// repaint is a thin ring instead of the whole board.

const NeonBoardOutline = memo(function NeonBoardOutline({ neon, paused }: {
  neon: string;   // the active player's neon — the ring's stroke
  paused: boolean; // Neon exit-modal stillness (SETTLE_TRANSITION)
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        borderRadius: 14,   // same rounded clip as the felt it sits on
        overflow: 'hidden',
        pointerEvents: 'none',
        willChange: 'transform', // own compositor layer: never dirties the board
      }}>
      <style>{NEON_OUTLINE_CSS}</style>
      <svg
        viewBox="0 0 15 15"
        style={{ width: '100%', height: '100%', display: 'block' }}>
        <rect x="0.05" y="0.05" width="14.90" height="14.90"
          fill="none" rx="0.20"
          stroke={neon}
          // Base values = the loop's from-state: what shows during the first
          // pending frame before the keyframes start ticking, and what the
          // paused branch rests at (the CSS animation overrides both attrs).
          opacity={0.40}
          strokeWidth={0.08}
          style={paused
            // Resting values — exactly what SETTLE_TRANSITION settled to.
            ? {
                opacity: 0.40,
                strokeWidth: 0.08,
                transition: 'stroke 0.3s ease-out, opacity 0.3s ease-out, stroke-width 0.3s ease-out',
              }
            : {
                animation: 'neonOutlineBreath 2.4s ease-in-out infinite',
                transition: 'stroke 2.4s ease-in-out',
              }}
        />
      </svg>
    </div>
  );
});

// ─── Neon idle pulses — own compositor layer, CSS-driven ─────────────────────
// Everything on the Neon board that breathes forever — the four exit-square
// portals (frame + double chevron), the four safe-star markers and the current
// player's home-bay reticle + scan sweep — used to be `motion.*` SVG nodes
// inside the board SVG. At 390 px the board is only 3×3 device tiles, so a
// single full-frame attribute write re-rasterised *every* tile: the whole board
// (gradients, filters, patterns) was repainted ~20 times per frame, forever,
// even at rest. Those pulses now live here, in one promoted layer whose whole
// content is a handful of tiny shapes, driven by CSS keyframes instead of
// framer's per-frame JS — zero attribute writes, zero JS per frame.
//
// Everything else is the original, value for value: same geometry, colours,
// durations (1.7 s chevrons, 1.9 s exit frame / safe ring, 1.8 s star, 2.2 s
// halo, 1.15 s reticle brackets, 2.8 s sweep + 1 s hold), same per-cell delays
// (seed = (r*15+c)*0.06 s), same ease-in-out curve, and the same `paused`
// freeze values the exit-modal settle used to hold. The glow filter is a local
// copy of `#star-glow` with identical parameters (ids must be unique, and a
// filter defined in this SVG keeps the blur inside this layer).
const NEON_PULSE_CSS = `
@keyframes neonPulseExitFrame { 0%, 100% { opacity: .45 } 50% { opacity: 1 } }
@keyframes neonPulseChevron   { 0%, 100% { opacity: .28 } 50% { opacity: .55 } }
@keyframes neonPulseChevronB  { 0%, 100% { opacity: .65 } 50% { opacity: 1 } }
@keyframes neonPulseHalo      { 0%, 100% { opacity: .08 } 50% { opacity: .22 } }
@keyframes neonPulseStar      { 0%, 100% { opacity: .78; transform: scale(.93) } 50% { opacity: 1; transform: scale(1.02) } }
@keyframes neonPulseRing      { 0%, 100% { opacity: .32 } 50% { opacity: .82 } }
@keyframes neonPulseBracket   { 0%, 100% { opacity: .70 } 50% { opacity: 1 } }
@keyframes neonPulseSweep     { 0% { transform: translateY(0px) } 73.68% { transform: translateY(5.68px) } 100% { transform: translateY(5.68px) } }
`;
// Neon-only perf note: the loops above animate element `opacity` instead of
// `stroke-opacity`. For a fill="none" shape the two are pixel-identical
// (element opacity multiplies the whole stroke render — and a Gaussian blur +
// SourceGraphic merge is linear, so a filtered stroke scales the same way),
// but Chromium can run an SVG child's CSS `opacity`/`transform` animation on
// the compositor, while `stroke-opacity` is main-thread only and repaints the
// ENTIRE pulse layer (full board, plus its blur filters) every frame. Measured
// on the trace harness: converting these five loops removes ~60 full-board
// paints per second at idle and during every hop; values, durations, delays
// and easing are unchanged.

// Safe-star cells (engine's protected squares that are not also a start square),
// with the original per-cell phase delay. Module scope: computed once.
const NEON_SAFE_CELLS: readonly { r: number; c: number; seed: number }[] = (() => {
  const out: { r: number; c: number; seed: number }[] = [];
  E.SAFE_SET.forEach((pathPos) => {
    if ((E.PLAYER_STARTS as readonly number[]).includes(pathPos)) return;
    const cell = E.MAIN_PATH[pathPos];
    if (!cell) return;
    const [r, c] = cell;
    out.push({ r, c, seed: (r * 15 + c) * 0.06 });
  });
  return out;
})();

const NeonBoardPulse = memo(function NeonBoardPulse({
  game, occupancy, paused,
}: {
  game: E.GameState;
  occupancy: ReadonlyMap<string, number>;
  paused: boolean;
}) {
  // CSS `animation` shorthand (name duration timing delay iteration) — or a flat
  // resting value while the exit modal is open, exactly what SETTLE_TRANSITION
  // used to settle to.
  const loop = (name: string, dur: string, delay?: number) =>
    paused
      ? undefined
      : { animation: `${name} ${dur} ease-in-out ${delay ? `${delay}s ` : ''}infinite` };

  const bayPlayer = game.activePlayer;
  const bayLive = game.phase !== 'done';
  const [bzr, bzc] = ([[0, 0], [0, 9], [9, 9], [9, 0]][bayPlayer] ?? [0, 0]) as [number, number];
  const bNeon = E.PLAYER_NEONS[bayPlayer] ?? E.PLAYER_NEONS[0];
  const bcx = bzc + 3, bcy = bzr + 3;
  const arm = 0.36, gap = 0.13;
  const brackets: [number, number, number, number, number, number][] = [
    [bcx - arm, bcy - gap, bcx - arm, bcy - arm, bcx - gap, bcy - arm],
    [bcx + arm, bcy - gap, bcx + arm, bcy - arm, bcx + gap, bcy - arm],
    [bcx - arm, bcy + gap, bcx - arm, bcy + arm, bcx - gap, bcy + arm],
    [bcx + arm, bcy + gap, bcx + arm, bcy + arm, bcx + gap, bcy + arm],
  ];

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute', inset: 0,
        pointerEvents: 'none',
        willChange: 'transform', // own layer: the pulse never touches the art
      }}>
      <style>{NEON_PULSE_CSS}</style>
      <svg viewBox="0 0 15 15" style={{ width: '100%', height: '100%', display: 'block' }}>
        <defs>
          <filter id="neon-pulse-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="0.11" result="b"/>
            <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>

        {/* Exit squares — house frame + double chevron pointing out of home. */}
        {E.PLAYER_STARTS.map((start, i) => {
          const cell = E.MAIN_PATH[start];
          if (!cell) return null;
          const [r, c] = cell;
          const neon = E.PLAYER_NEONS[i];
          const rot = [0, 90, 180, 270][i] ?? 0;
          const exitActive = game.playerSlots.includes(i);
          return (
            <g key={`neon-exit-${i}`}>
              {exitActive && (
                <rect x={c + 0.035} y={r + 0.035} width="0.93" height="0.93" rx="0.06"
                  fill="none" stroke={neon} strokeWidth="0.055"
                  style={paused ? { opacity: 0.45 } : loop('neonPulseExitFrame', '1.9s')}
                />
              )}
              <g transform={`rotate(${rot}, ${c + 0.5}, ${r + 0.5})`}>
                <path d={`M ${c + 0.28},${r + 0.26} L ${c + 0.48},${r + 0.50} L ${c + 0.28},${r + 0.74}`}
                  fill="none" stroke={neon} strokeWidth="0.060"
                  strokeLinecap="round" strokeLinejoin="round"
                  filter="url(#neon-pulse-glow)"
                  style={paused ? { opacity: 0.28 } : loop('neonPulseChevron', '1.7s')}
                />
                <path d={`M ${c + 0.46},${r + 0.26} L ${c + 0.66},${r + 0.50} L ${c + 0.46},${r + 0.74}`}
                  fill="none" stroke={neon} strokeWidth="0.060"
                  strokeLinecap="round" strokeLinejoin="round"
                  filter="url(#neon-pulse-glow)"
                  style={paused ? { opacity: 0.65 } : loop('neonPulseChevronB', '1.7s')}
                />
              </g>
            </g>
          );
        })}

        {/* Safe-star cells — halo + star (hidden for a lone occupant, who carries
            its own badge), plus the occupancy halo ring. */}
        {NEON_SAFE_CELLS.map(({ r, c, seed }) => {
          const occ = occupancy.get(`${r},${c}`) ?? 0;
          return (
            <g key={`neon-star-${r}-${c}`} transform={`translate(${c},${r})`} filter="url(#neon-pulse-glow)">
              {occ !== 1 && (
                <>
                  <circle cx="0.5" cy="0.5" r="0.28" fill="white" fillOpacity="0.10"
                    style={paused ? { opacity: 0.08 } : loop('neonPulseHalo', '2.2s', seed)}/>
                  <polygon
                    points="0.500,0.200 0.571,0.403 0.785,0.407 0.614,0.537 0.676,0.743 0.500,0.620 0.324,0.743 0.386,0.537 0.215,0.407 0.429,0.403"
                    fill="white" fillOpacity="0.92"
                    style={{
                      transformOrigin: '0.5px 0.5px',
                      ...(paused
                        ? { opacity: 0.78, transform: 'scale(0.93)' }
                        : loop('neonPulseStar', '1.8s', seed)),
                    }}/>
                  <circle cx="0.5" cy="0.5" r="0.055" fill="white" fillOpacity="0.95"/>
                </>
              )}
              {occ > 0 && (
                <rect x="0.045" y="0.045" width="0.91" height="0.91" rx="0.09"
                  fill="none" stroke="#ffffff" strokeWidth="0.052"
                  style={paused ? { opacity: 0.32 } : loop('neonPulseRing', '1.9s', seed)}/>
              )}
            </g>
          );
        })}

        {/* Current player's home bay — reticle brackets + scan sweep. */}
        {bayLive && (
          <>
            {brackets.map(([x1, y1, x2, y2, x3, y3], i) => (
              <polyline key={`neon-bracket-${i}`}
                points={`${x1},${y1} ${x2},${y2} ${x3},${y3}`}
                fill="none" stroke={bNeon}
                strokeWidth="0.056" strokeLinecap="square" strokeLinejoin="miter"
                style={paused ? { opacity: 0.70 } : loop('neonPulseBracket', '1.15s')}
              />
            ))}
            <rect x={bzc} y={bzr + 0.07} width="6" height="0.18"
              fill={bNeon} fillOpacity="0.10"
              style={paused
                ? undefined
                : { animation: 'neonPulseSweep 3.8s linear infinite' }}
            />
          </>
        )}
      </svg>
    </div>
  );
});

const BoardSVG = memo(function BoardSVG({
  game, isAnimating, onPieceClick, springCfg, hopMs,
  pieceAnims, shockwave, onShockwaveDone,
  homeImpact, homeFinishVFX, onHomeFinishDone,
  hopBurstLayerRef, onHopStepLand,
  dustPuffs, onDustPuffDone, onDustStep,
  onDzSparkleStep,
  boardStyle, paused, splatSoundMuted, captureSpeakPulse,
  escapeMarkers, onEscapeMarkerDone,
  hiddenMagicKind, magicMode, spiderCell, spiderPounce, spiderArrivalHold, spiderSilkActive, silkTargetPid, silkWrapPid, silkNetWrap, onSilkNetReleaseDone, onSpiderPounceDone, onSpiderPounceStart, spiderAlertSide, magicDiceOn, magicGateOn, magicSwitchOn, switchLanding, switchTargets, switchTargetsFading, switchOrbitBackLayerRef,
  onSwitchPawnPhaseController, onSwitchSwapLift, onSwitchMarkerHandoffController,
  gateSwallow, gateArrival, onGateSwallowDone, onGateArrivalDone, gatePhase,
  shotgunRun, shotgunDebrisFadeFor,
}: BoardSVGProps) {
  // Double-canon kick vectors (board units): attacker recoils backward along
  // the aim axis at FIRE; the victim jolts away from the shooter at IMPACT.
  const sgKickAttacker = shotgunRun ? (() => {
    const ddx = shotgunRun.victimX - shotgunRun.attackerX;
    const ddy = shotgunRun.victimY - shotgunRun.attackerY;
    const dl = Math.hypot(ddx, ddy) || 1;
    return { x: (-ddx / dl) * 0.085, y: (-ddy / dl) * 0.085 };
  })() : null;
  const sgKickVictim = shotgunRun ? (() => {
    const ddx = shotgunRun.victimX - shotgunRun.attackerX;
    const ddy = shotgunRun.victimY - shotgunRun.attackerY;
    const dl = Math.hypot(ddx, ddy) || 1;
    return { x: (ddx / dl) * 0.055, y: (ddy / dl) * 0.055 };
  })() : null;
  const activeNeon  = E.PLAYER_NEONS[game.activePlayer];
  const activeColor = E.PLAYER_COLORS[game.activePlayer];
  const isClassic   = boardStyle === 'classic';
  const isDz        = boardStyle === 'dz';
  const isNormal    = boardStyle === 'normal';
  const isFlag      = boardStyle === 'flag';
  // Neon is the theme that is none of the painted ones.
  const isNeon      = !isClassic && !isDz && !isNormal && !isFlag;
  // Neon exit-modal pause — always false for Classic/DZ (see BoardSVGProps).
  const isPaused = paused === true;
  // Classic palette: uses module-level CL_SOLID / CL_LIGHT / CL_BORDER / CL_ARROW
  // DZ palette: uses ../lib/board-theme-dz (Phase 1 — base colors only)
  const pieces      = game.pieces;
  const magicGateCell = game.magicGate?.cell ?? MAGIC_GATE_INITIAL_CELL;

  const piecePositions = useMemo(
    () => pieces.map(p => {
      const { count } = getBoardStack(p, pieces);
      return {
        ...p,
        xy: getPieceXY(p, pieces),
        stackScale: getStackScale(count),
        showSafeStar: count === 1 && isSafeStarPiece(p),
      };
    }),
    [pieces]
  );
  const renderedPiecePositions = useMemo(() => {
    if (!switchLanding) return piecePositions;
    const activeIndex = piecePositions.findIndex(
      piece => E.pieceId(piece.player, piece.index) === switchLanding.pid,
    );
    if (activeIndex < 0 || activeIndex === piecePositions.length - 1) return piecePositions;
    const activePiece = piecePositions[activeIndex];
    return [
      ...piecePositions.slice(0, activeIndex),
      ...piecePositions.slice(activeIndex + 1),
      activePiece,
    ];
  }, [piecePositions, switchLanding]);

  // التهديد roles per pawn, derived from the current board state (re-scanned
  // automatically every time the committed game state changes — the same
  // detectThreats the voice event diffs against). 'target' wins when a piece
  // is both threatened and threatening (a chain of pieces 2 apart): the alert
  // is the urgent half. Suppressed once a winner exists — the match is over,
  // nothing left to warn about.
  const threatRoles = useMemo(() => {
    if (game.winner !== null) return null;
    const roles = new Map<string, ThreatRole>();
    const pairs = E.detectThreats(pieces);
    for (const pair of pairs) {
      roles.set(E.pieceId(pair.target.player, pair.target.index), 'target');
    }
    for (const pair of pairs) {
      const attackerId = E.pieceId(pair.attacker.player, pair.attacker.index);
      if (!roles.has(attackerId)) roles.set(attackerId, 'attacker');
    }
    return roles;
  }, [pieces, game.winner]);

  // Per-cell occupant counts (main path / home column only) — drives every
  // theme's safe-star cell 0 / 1 / 2+ occupant states below. Keyed the same
  // way as the cross-path cell render loop ("row,col") so lookups line up.
  const safeCellOccupancy = useMemo(() => {
    const map = new Map<string, number>();
    pieces.forEach(p => {
      if (p.relPos < 0 || p.relPos === E.FINISHED_POS) return;
      const gp = E.getGridPos(p.player, p.relPos);
      if (!gp) return;
      const key = `${gp[0]},${gp[1]}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return map;
  }, [pieces]);

  // Perf (move-start jank): the huge boardStatic memo below reads pieceAnims
  // in exactly two places — the DZ empty-perch markers and the Classic pawn
  // bays — and in both, `slotAnimating` only matters when the slot's pawn is
  // logically home (relPos === -1). Deriving that tiny fact here as an
  // identity-stable Set means an ordinary track move (which replaces the
  // whole pieceAnims object on its first frame via setPieceAnims(initAnims))
  // no longer forces the entire static board JSX to be rebuilt/reconciled on
  // the exact frame the hop animation starts. Base-exit departures and defeat
  // arrivals DO change this set, so those bays still empty/fill on precisely
  // the same frame as before — rendered output is identical in every case.
  const animatingHomeSlotsRef = useRef<ReadonlySet<string>>(new Set());
  const animatingHomeSlots = useMemo(() => {
    const next = new Set<string>();
    pieces.forEach(p => {
      if (p.relPos !== -1) return;
      const pid = E.pieceId(p.player, p.index);
      // A Spider-eaten pawn is logically home the instant its move commits,
      // but it is still drawn on the Spider cell until the attack lets go of
      // it. The bay must read empty for exactly that window — the same "no
      // premature fill on arrival" rule the defeat arc already follows — and
      // fill on the very frame the pawn appears in the yard.
      if (pieceAnims[pid]?.steps != null || spiderPounce?.pid === pid) next.add(pid);
    });
    const prev = animatingHomeSlotsRef.current;
    if (prev.size === next.size) {
      let same = true;
      next.forEach(pid => { if (!prev.has(pid)) same = false; });
      if (same) return prev; // contents unchanged → keep old identity → boardStatic memo holds
    }
    animatingHomeSlotsRef.current = next;
    return next;
  }, [pieces, pieceAnims, spiderPounce]);

  // Normal/Flag only. Classic, DZ and Neon mark the *piece* instead of the cell
  // (see the "Ready lift" indicator in PawnToken), so they no longer paint the
  // per-cell wash; keeping this empty for them also keeps the blurred
  // `tile-glow` rects and their raster cost out of those three themes.
  const showMovableTiles = (isNormal || isFlag) && !isAnimating;
  const movableHighlights = useMemo(() => {
    if (!showMovableTiles) return [];
    if (game.phase !== 'selecting' || !game.movable.length) return [];
    return game.movable.flatMap(pid => {
      const [ps, is] = pid.split(':').map(Number);
      const piece = pieces.find(p => p.player === ps && p.index === is);
      if (!piece || piece.relPos < 0) return [];
      const gp = E.getGridPos(piece.player, piece.relPos);
      if (!gp) return [];
      return [{ col: gp[1], row: gp[0], neon: isFlag ? FLAG.HOME_COLORS[piece.player as 0|1|2|3] : E.PLAYER_NEONS[piece.player] }];
    });
  }, [game.movable, game.phase, pieces, isFlag, showMovableTiles]);

  const boardStatic = useMemo(() => (
    <>
      <defs>
        {/* ── Deep gem body gradient (white highlight → neon → color) ── */}
        {E.PLAYER_COLORS.map((c, i) => (
          <radialGradient key={i} id={`pg${i}`} cx="30%" cy="22%" r="80%">
            <stop offset="0%"   stopColor="white"            stopOpacity="0.98"/>
            <stop offset="15%"  stopColor={E.PLAYER_NEONS[i]} stopOpacity="0.90"/>
            <stop offset="48%"  stopColor={c}/>
            <stop offset="100%" stopColor={c}               stopOpacity="0.50"/>
          </radialGradient>
        ))}
        {/* ── Metallic rim gradient (diagonal light sweep) ── */}
        {E.PLAYER_NEONS.map((n, i) => (
          <linearGradient key={i} id={`pgrim${i}`} x1="15%" y1="15%" x2="90%" y2="90%">
            <stop offset="0%"   stopColor="white" stopOpacity="0.98"/>
            <stop offset="30%"  stopColor={n}     stopOpacity="0.80"/>
            <stop offset="65%"  stopColor="#000000" stopOpacity="0.20"/>
            <stop offset="100%" stopColor={n}     stopOpacity="0.38"/>
          </linearGradient>
        ))}
        {/* ── Inner jewel table gradient ── */}
        {E.PLAYER_NEONS.map((n, i) => (
          <radialGradient key={i} id={`jewel${i}`} cx="32%" cy="25%" r="75%">
            <stop offset="0%"   stopColor="white" stopOpacity="1.0"/>
            <stop offset="28%"  stopColor={n}/>
            <stop offset="100%" stopColor={E.PLAYER_COLORS[i]} stopOpacity="0.80"/>
          </radialGradient>
        ))}
        {/* ── Crown spike gradient (white tip → neon → color base) ── */}
        {E.PLAYER_NEONS.map((n, i) => (
          <linearGradient key={i} id={`pgcrwn${i}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%"   stopColor="white" stopOpacity="0.98"/>
            <stop offset="45%"  stopColor={n}     stopOpacity="0.92"/>
            <stop offset="100%" stopColor={E.PLAYER_COLORS[i]} stopOpacity="0.70"/>
          </linearGradient>
        ))}
        {/* ── Home base atmospheric radial gradient ── */}
        {E.PLAYER_COLORS.map((c, i) => (
          <radialGradient key={i} id={`hbg${i}`} cx="50%" cy="50%" r="75%">
            <stop offset="0%"   stopColor={c} stopOpacity="0.22"/>
            <stop offset="55%"  stopColor={c} stopOpacity="0.10"/>
            <stop offset="100%" stopColor={c} stopOpacity="0.01"/>
          </radialGradient>
        ))}
        {/* ── Exit-square (start cell) premium neon tint ── */}
        {E.PLAYER_NEONS.map((n, i) => (
          <radialGradient key={i} id={`exitcell${i}`} cx="50%" cy="32%" r="80%">
            <stop offset="0%"   stopColor="white"               stopOpacity="0.55"/>
            <stop offset="38%"  stopColor={n}                   stopOpacity="0.85"/>
            <stop offset="100%" stopColor={E.PLAYER_COLORS[i]}  stopOpacity="0.60"/>
          </radialGradient>
        ))}
        {E.PLAYER_NEONS.map((_, i) => (
          <filter key={i} id={`pglow${i}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="0.18" result="b"/>
            <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        ))}
        <filter id="star-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="0.11" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="tile-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="0.16" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="lane-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="0.12" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        {/* ── Cyberpunk pawn body gradient: dark core → player colour → neon rim ── */}
        {E.PLAYER_COLORS.map((c, i) => (
          <radialGradient key={i} id={`pgcp${i}`} cx="28%" cy="20%" r="90%">
            <stop offset="0%"   stopColor="#0b1220"/>
            <stop offset="38%"  stopColor={c} stopOpacity="0.78"/>
            <stop offset="78%"  stopColor={c}/>
            <stop offset="100%" stopColor={E.PLAYER_NEONS[i]} stopOpacity="0.90"/>
          </radialGradient>
        ))}
        {/* ── Scanline CRT texture pattern ── */}
        <pattern id="cpscan" x="0" y="0" width="15" height="0.22" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="15" y2="0" stroke="white" strokeWidth="0.017" strokeOpacity="0.024"/>
        </pattern>
        {/* ── Classic-only defs (Classic Board theme). Gated so nothing new is
              emitted at all when the Neon theme is active. ── */}
        {isClassic && (
          <>
            {/* Classic luxury dome-token gradients */}
            {CL_SOLID.map((c, i) => (
              <radialGradient key={i} id={`clpawn${i}`} cx="31%" cy="19%" r="95%">
                <stop offset="0%"   stopColor="#FFFFFF" stopOpacity="1"/>
                <stop offset="8%"   stopColor="#FFFFFF" stopOpacity="0.62"/>
                <stop offset="23%"  stopColor={shadeColor(c, 22)} stopOpacity="1"/>
                <stop offset="48%"  stopColor={c}/>
                <stop offset="76%"  stopColor={shadeColor(c, -20)}/>
                <stop offset="92%"  stopColor={shadeColor(c, -42)}/>
                <stop offset="100%" stopColor={shadeColor(c, -58)}/>
              </radialGradient>
            ))}
            {CL_SOLID.map((c, i) => (
              <linearGradient key={i} id={`clbase${i}`} x1="26%" y1="0%" x2="70%" y2="100%">
                <stop offset="0%"   stopColor={shadeColor(c, 24)}/>
                <stop offset="42%"  stopColor={c}/>
                <stop offset="78%"  stopColor={shadeColor(c, -28)}/>
                <stop offset="100%" stopColor={shadeColor(c, -52)}/>
              </linearGradient>
            ))}
            {/* Soft, realistic ground-shadow blur for the Classic pawn cast shadow */}
            <filter id="cl-pawn-shadow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="0.05"/>
            </filter>

            {/* Classic home-base warmth & inlay gradients */}
            {/* Warm ivory/parchment panel — replaces flat white for a printed-cardstock feel */}
            <radialGradient id="clivory" cx="40%" cy="28%" r="90%">
              <stop offset="0%"   stopColor="#FFFDF6"/>
              <stop offset="45%"  stopColor="#FAF0D6"/>
              <stop offset="78%"  stopColor="#F0DDA8"/>
              <stop offset="100%" stopColor="#E2C283"/>
            </radialGradient>
            {/* Beveled gilt inlay edge — bright catch-light to deep brass shadow */}
            <linearGradient id="clbevel" x1="12%" y1="8%" x2="88%" y2="92%">
              <stop offset="0%"   stopColor="#FFFAEA"/>
              <stop offset="45%"  stopColor="#E9C878"/>
              <stop offset="75%"  stopColor="#B8863B"/>
              <stop offset="100%" stopColor="#7A5423"/>
            </linearGradient>
            {/* Polished brass ring used for the pawn-socket collars and medallion rim */}
            <linearGradient id="clbrass" x1="20%" y1="10%" x2="80%" y2="95%">
              <stop offset="0%"   stopColor="#FCEBB6"/>
              <stop offset="50%"  stopColor="#C9A24B"/>
              <stop offset="100%" stopColor="#8C6423"/>
            </linearGradient>
            {/* Recessed pawn-socket gradients — jewel-like depth: bright hotspot → rich body → deep shadow */}
            {CL_SOLID.map((c, i) => (
              <radialGradient key={i} id={`clsocket${i}`} cx="40%" cy="34%" r="68%">
                <stop offset="0%"   stopColor={shadeColor(c, 42)}/>
                <stop offset="18%"  stopColor={shadeColor(c, 22)}/>
                <stop offset="52%"  stopColor={c}/>
                <stop offset="82%"  stopColor={shadeColor(c, -28)}/>
                <stop offset="100%" stopColor={shadeColor(c, -52)}/>
              </radialGradient>
            ))}

            {/* ── Safe-square star: cream-gold highlight → pure gold → amber shadow ── */}
            <radialGradient id="cl-safe-star" cx="35%" cy="28%" r="80%">
              <stop offset="0%"   stopColor="#FFFAC0"/>
              <stop offset="22%"  stopColor="#FFD700"/>
              <stop offset="62%"  stopColor="#E8A800"/>
              <stop offset="100%" stopColor="#B07818"/>
            </radialGradient>
            {/* ── Jewel dome: white highlight → cream gold → warm brass ── */}
            <radialGradient id="cl-star-jewel" cx="32%" cy="24%" r="72%">
              <stop offset="0%"   stopColor="#FFFFFF"/>
              <stop offset="30%"  stopColor="#FFF3A0"/>
              <stop offset="70%"  stopColor="#FFCC40"/>
              <stop offset="100%" stopColor="#B07818"/>
            </radialGradient>
            {/* ── Center star: ivory flash → bright gold → deep amber → rich brass ── */}
            <radialGradient id="cl-center-star" cx="36%" cy="26%" r="82%">
              <stop offset="0%"   stopColor="#FFFFE8"/>
              <stop offset="18%"  stopColor="#FFE066"/>
              <stop offset="48%"  stopColor="#FFB700"/>
              <stop offset="76%"  stopColor="#D47C00"/>
              <stop offset="100%" stopColor="#8C5200"/>
            </radialGradient>
            {/* ── Linen cross-hatch: classic board-game paper grain ── */}
            <pattern id="cl-linen" x="0" y="0" width="0.55" height="0.55" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0.55" y2="0.55" stroke="rgba(130,90,30,0.046)" strokeWidth="0.062"/>
              <line x1="0.55" y1="0" x2="0" y2="0.55" stroke="rgba(130,90,30,0.046)" strokeWidth="0.062"/>
            </pattern>
            {/* ── Soft golden glow for safe-square stars ── */}
            <filter id="cl-safe-glow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="0.13" result="b"/>
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
            {/* ── Richer two-pass glow for the center focal star ── */}
            <filter id="cl-center-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="0.22" result="b"/>
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>

            {/* ── Board frame gilt gradient — diagonal sweep for outer border accent ── */}
            <linearGradient id="cl-frame-gilt" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%"   stopColor="#FFF5B0"/>
              <stop offset="28%"  stopColor="#D4A840"/>
              <stop offset="68%"  stopColor="#9A6C20"/>
              <stop offset="100%" stopColor="#E8C860"/>
            </linearGradient>

            {/* ── Safe-star outer ring gradient — brighter than the star fill itself ── */}
            <radialGradient id="cl-star-ring" cx="35%" cy="28%" r="78%">
              <stop offset="0%"   stopColor="#FFFBE8"/>
              <stop offset="40%"  stopColor="#E8A400"/>
              <stop offset="100%" stopColor="#7A5210"/>
            </radialGradient>

            {/* ── Porcelain/marble safe-zone halo — soft pearl glow + veined ring,
                  shown when a safe-star cell is occupied (single pawn's ambient
                  wash, and the multi-pawn cell border). Deliberately cool/neutral
                  so it reads as "porcelain" rather than repeating the gold star
                  aesthetic. See the Classic safe-star cell block. ── */}
            <radialGradient id="cl-porcelain-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#FFFDF8" stopOpacity="0.85"/>
              <stop offset="55%"  stopColor="#F3ECDD" stopOpacity="0.38"/>
              <stop offset="100%" stopColor="#E8DCC0" stopOpacity="0"/>
            </radialGradient>
            <linearGradient id="cl-porcelain-ring" x1="10%" y1="0%" x2="90%" y2="100%">
              <stop offset="0%"   stopColor="#FFFFFF"/>
              <stop offset="45%"  stopColor="#E7DEC9"/>
              <stop offset="100%" stopColor="#C9BFA3"/>
            </linearGradient>

            {/* ── Center star ambient bloom — wide warm haze beneath the focal star ── */}
            <radialGradient id="cl-center-bloom" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#FFE566" stopOpacity="0.70"/>
              <stop offset="55%"  stopColor="#FFB800" stopOpacity="0.28"/>
              <stop offset="100%" stopColor="#B07818" stopOpacity="0.00"/>
            </radialGradient>

            {/* ── Center star deepened fill — extra stop for richer mid-tone ── */}
            <radialGradient id="cl-center-star2" cx="30%" cy="22%" r="88%">
              <stop offset="0%"   stopColor="#FFFFE0"/>
              <stop offset="12%"  stopColor="#FFE566"/>
              <stop offset="34%"  stopColor="#FFB700"/>
              <stop offset="58%"  stopColor="#D07C00"/>
              <stop offset="80%"  stopColor="#A05000"/>
              <stop offset="100%" stopColor="#6C3800"/>
            </radialGradient>

            {/* ── Homecol cell depth overlay — subtle top-lit sheen per lane cell ── */}
            <linearGradient id="cl-lane-sheen" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%"   stopColor="white"   stopOpacity="0.28"/>
              <stop offset="40%"  stopColor="white"   stopOpacity="0.06"/>
              <stop offset="100%" stopColor="#000000"  stopOpacity="0.10"/>
            </linearGradient>

            {/* ── Home base inner vignette — darkens panel corners for depth ── */}
            <radialGradient id="cl-panel-vignette" cx="50%" cy="50%" r="70%">
              <stop offset="0%"   stopColor="white"    stopOpacity="0.00"/>
              <stop offset="72%"  stopColor="white"    stopOpacity="0.00"/>
              <stop offset="100%" stopColor="#6B4010"  stopOpacity="0.16"/>
            </radialGradient>

            {/* ── Per-corner inner colour glow — warm coloured light rising through the ivory ── */}
            {CL_SOLID.map((c, i) => (
              <radialGradient key={i} id={`cl-corner-glow${i}`} cx="50%" cy="50%" r="68%">
                <stop offset="0%"   stopColor={c} stopOpacity="0.26"/>
                <stop offset="44%"  stopColor={c} stopOpacity="0.10"/>
                <stop offset="100%" stopColor={c} stopOpacity="0.00"/>
              </radialGradient>
            ))}

            {/* ── Warm board spotlight — very soft golden centre wash on the ivory surface ── */}
            <radialGradient id="cl-board-warm" cx="50%" cy="50%" r="52%">
              <stop offset="0%"   stopColor="#FFD878" stopOpacity="0.10"/>
              <stop offset="55%"  stopColor="#FFB800" stopOpacity="0.04"/>
              <stop offset="100%" stopColor="#FFB800" stopOpacity="0.00"/>
            </radialGradient>
          </>
        )}
        {/* ── DZ-only defs (Algerian decorative pass). Gated so nothing new is
              emitted when Classic/Neon are active. ── */}
        {isDz && (
          <>
            {/* Soft warm glow for the crescent-and-star emblems (safe squares + center) */}
            <filter id="dz-safe-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="0.14" result="b"/>
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
            {/* Warm radial glow for the safe-square emblem — a gradient reads crisply
                  at small cell scale, where a Gaussian blur would smear the fine
                  crescent/star linework into a blob. */}
            <radialGradient id="dz-safe-glow-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor={DZ.BORDER_GOLD} stopOpacity="0.55"/>
              <stop offset="55%"  stopColor={DZ.BORDER_GOLD} stopOpacity="0.20"/>
              <stop offset="100%" stopColor={DZ.BORDER_GOLD} stopOpacity="0"/>
            </radialGradient>
            {/* Emerald companion glow for the safe-star halo/border — pairs with the
                  gold radial above so the occupied safe-cell cue reads as "gold +
                  emerald" rather than gold alone. Brightened well past the board's
                  own deep-emerald field colour so it still reads as a glow against
                  it. See the DZ safe-star cell block. */}
            <radialGradient id="dz-emerald-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#00B368" stopOpacity="0.42"/>
              <stop offset="60%"  stopColor="#00B368" stopOpacity="0.16"/>
              <stop offset="100%" stopColor="#00B368" stopOpacity="0"/>
            </radialGradient>
            {/* Islamic star-lattice (najma) — 8-point stars centered on each tile reach exactly
                  to the tile edges, so neighbouring tiles' points touch and chain into a
                  continuous woven lattice; a smaller companion star at each tile corner
                  (shared by 4 tiles) fills the diamond gap left between them. Stroke-only
                  hairlines read as fine engraving rather than a filled stamp. */}
            <pattern id="dz-corner-motif" x="0" y="0" width="1" height="1" patternUnits="userSpaceOnUse">
              <polygon points={starPoints(0.5, 0.5, 0.5, 0.21, 8)}
                fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.026"/>
              <polygon points={starPoints(0, 0, 0.185, 0.078, 8)}
                fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.026"/>
            </pattern>
            {/* Same najma motif, stroked in warm ivory instead of deep green — used on the
                  blue (TR) and henna brown (BR) corners, where the deep-green stroke above
                  loses too much contrast against their darker/warmer field colour. */}
            <pattern id="dz-corner-motif-light" x="0" y="0" width="1" height="1" patternUnits="userSpaceOnUse">
              <polygon points={starPoints(0.5, 0.5, 0.5, 0.21, 8)}
                fill="none" stroke={DZ.PATH_CREAM} strokeWidth="0.026"/>
              <polygon points={starPoints(0, 0, 0.185, 0.078, 8)}
                fill="none" stroke={DZ.PATH_CREAM} strokeWidth="0.026"/>
            </pattern>
            {/* Zellige compass-star tracery — the same najma lattice as the corner motif, doubled
                  in scale and drawn in gold hairlines for a faint engraved-floor overlay across
                  the whole board. */}
            <pattern id="dz-zellige" x="0" y="0" width="2" height="2" patternUnits="userSpaceOnUse">
              <polygon points={starPoints(1, 1, 1.0, 0.42, 8)}
                fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.028"/>
              <polygon points={starPoints(0, 0, 0.37, 0.155, 8)}
                fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.028"/>
            </pattern>
            {/* Soft ground-shadow blur for the DZ pawn — a dedicated filter (rather
                  than reusing cl-pawn-shadow) so DZ never depends on a filter id that
                  only exists when Classic is active. */}
            <filter id="dz-pawn-shadow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="0.05"/>
            </filter>
            {/* Empty-perch home-slot marker — dedicated soften filter + contact-shadow
                  gradient. At the perch's tiny on-board scale its hairline stroke and
                  8-point star finial alias visibly; this filter feathers those edges by
                  a fraction of a unit without blurring the silhouette into a blob. The
                  shadow gradient stays neutral black like every other shadow on this
                  board, independent of each corner's perchInk colour. Scoped to the
                  empty-perch marker only — no other element references these ids. */}
            <filter id="dz-perch-soften" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="0.007"/>
            </filter>
            <radialGradient id="dz-perch-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#000000" stopOpacity="0.28"/>
              <stop offset="70%"  stopColor="#000000" stopOpacity="0.10"/>
              <stop offset="100%" stopColor="#000000" stopOpacity="0"/>
            </radialGradient>
            {/* DZ pawn body — onion-dome lantern gradient, one per player's home colour */}
            {DZ.HOME_COLORS.map((c, i) => (
              <radialGradient key={i} id={`dzpawn${i}`} cx="32%" cy="20%" r="92%">
                <stop offset="0%"   stopColor="#FFFFFF" stopOpacity="0.75"/>
                <stop offset="26%"  stopColor={shadeColor(c, 18)}/>
                <stop offset="55%"  stopColor={c}/>
                <stop offset="100%" stopColor={shadeColor(c, -30)}/>
              </radialGradient>
            ))}
            {/* DZ home-tray vignette — one per player's home colour. A gentle
                  tonal bowl across each home base: a fraction lighter toward the
                  middle (where the crest sits) and a fraction deeper around the
                  rim, turning the flat colour field into a recessed tray. Pure
                  tonal steps of the player's own colour, no new hues. */}
            {DZ.HOME_COLORS.map((c, i) => (
              <radialGradient key={`hv-${i}`} id={`dz-home-vign${i}`} cx="50%" cy="50%" r="72%">
                <stop offset="0%"   stopColor={shadeColor(c, 10)}  stopOpacity="0.26"/>
                <stop offset="55%"  stopColor={c}                  stopOpacity="0"/>
                <stop offset="100%" stopColor={shadeColor(c, -24)} stopOpacity="0.30"/>
              </radialGradient>
            ))}
            {/* DZ pawn plinth — detached brass tile under every pawn (see DZ_PLINTH_*) */}
            <linearGradient id="dzplinth-top" x1="10%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%"   stopColor="#FBEBB8"/>
              <stop offset="45%"  stopColor={DZ.BORDER_GOLD}/>
              <stop offset="100%" stopColor={shadeColor(DZ.BORDER_GOLD, -26)}/>
            </linearGradient>
            <linearGradient id="dzplinth-wall" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%"   stopColor={shadeColor(DZ.BORDER_GOLD, -30)}/>
              <stop offset="100%" stopColor={shadeColor(DZ.BORDER_GOLD, -58)}/>
            </linearGradient>
            <radialGradient id="dzplinth-socket" cx="50%" cy="35%" r="70%">
              <stop offset="0%"   stopColor={shadeColor(DZ.BORDER_GOLD, -62)}/>
              <stop offset="100%" stopColor={shadeColor(DZ.BORDER_GOLD, -40)}/>
            </radialGradient>
          </>
        )}
      </defs>

      {/* ── Background ── */}
      <rect width="15" height="15" fill={isClassic ? '#EEE9DF' : isDz ? DZ.BOARD_BG : isNormal ? NM.PATH_WHITE : isFlag ? FLAG.BOARD_BG : '#030b16'}/>
      {/* ── Flag theme, layer 1: the flag itself — under the trays, the path
            cells and the centre hub, so the whole play surface sits ON it. ── */}
      {isFlag && <FlagBaseGround />}
      {/* Classic: linen cross-hatch paper grain — the feel of a premium printed board */}
      {isClassic && <rect width="15" height="15" fill="url(#cl-linen)"/>}
      {/* Classic: very soft warm golden spotlight — light from above hitting the centre */}
      {isClassic && <rect width="15" height="15" fill="url(#cl-board-warm)" pointerEvents="none"/>}
      {/* DZ: the zellige overlay is drawn after every cell (see Board border section below) so
            the pattern actually reads as a texture on the felt, instead of being hidden under
            the opaque home-zone and path-cell fills painted on top of this background rect. */}

      {/* ── Home zones ── */}
      {[0,1,2,3].map(player => {
        const [zr, zc] = [[0,0],[0,9],[9,9],[9,0]][player] as [number,number];
        const neon      = E.PLAYER_NEONS[player];
        const exists    = game.playerSlots.includes(player);
        const isCurrent = player === game.activePlayer && game.phase !== 'done';
        const cx = zc + 3, cy = zr + 3;

        // Opacity helper
        const ao = (base: number) =>
          exists ? (isCurrent ? Math.min(base * 1.55, 1) : base) : base * 0.15;

        // Hex polygon points string: pointy-top, centered at (x,y), radius R
        const hexStr = (x: number, y: number, R: number): string => {
          const s = R * 0.866;
          return `${x},${y-R} ${x+s},${y-R*0.5} ${x+s},${y+R*0.5} ${x},${y+R} ${x-s},${y+R*0.5} ${x-s},${y-R*0.5}`;
        };

        if (isDz) {
          // Structural home base (Phase 1) + a very subtle star-lattice texture (Phase 2)
          // + a full ornament set (Phase 3: vignette, keyline frames, corner finials,
          // mini crescent crest) — all drawn from the theme's existing motif language.
          const solid = DZ.HOME_COLORS[player as 0|1|2|3];
          // Blue (TR, index 1) and henna brown (BR, index 2) are dark/mid-saturated enough
          // that the deep-green motif stroke (fine against gold/cream) nearly disappears —
          // swap to the ivory-stroke variant for just those two corners.
          const motifId = (player === 1 || player === 2) ? 'dz-corner-motif-light' : 'dz-corner-motif';
          // Same light/deep split reused for the empty-perch marker below — it sits on the
          // same solid field colour as the star-lattice motif, so it needs the identical
          // per-corner contrast fix (see ludo-dz-theme memory: one hardcoded ink silently
          // fails on 2 of the 4 home colours).
          const perchInk = (player === 1 || player === 2) ? DZ.PATH_CREAM : DZ.BORDER_DEEP;
          // Engraving/inlay pair for this base's ornament frames — the exact ink system
          // the home-lane keylines already use, so every base is framed in its own
          // wavelength-safe pair without introducing new hues.
          const baseKeyline   = DZ.PLAYER_LANE_KEYLINE_COLORS[player as 0|1|2|3];
          const baseHighlight = DZ.PLAYER_LANE_HIGHLIGHT_COLORS[player as 0|1|2|3];
          // Out-of-game slots dim the whole ornament set with the colour field below.
          const ornamentFade = exists ? 1 : 0.28;
          return (
            <g key={`hz-${player}`}>
              <rect x={zc} y={zr} width="6" height="6" fill={solid}
                fillOpacity={exists ? (isCurrent ? 1 : 0.94) : 0.30}/>
              {/* Islamic star-lattice — felt, not seen: a quiet engraved texture.
                  Phase 3 pulled it back from 0.08 to engraving strength so the
                  ornament set (and the pawns) sit clearly on top of the field. */}
              <rect x={zc} y={zr} width="6" height="6" fill={`url(#${motifId})`}
                fillOpacity="0.045" pointerEvents="none"/>
              {/* Tray vignette — a tonal bowl over the field: gently lighter at the
                  middle, deeper toward the rim, so the base reads as a recessed
                  tray instead of one flat stamp of colour. */}
              <rect x={zc} y={zr} width="6" height="6" fill={`url(#dz-home-vign${player})`}
                fillOpacity={ornamentFade} pointerEvents="none"/>
              {/* Inset keyline frames — the same double-keyline language that seals
                  each home lane (dark engraved edge + fine light-catching inlay),
                  now framing the base itself, with a shared gold hairline just inside
                  the zone edge mirroring the board border's own gold accent line. */}
              <rect x={zc+0.15} y={zr+0.15} width="5.70" height="5.70" rx="0.10"
                fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.018"
                strokeOpacity={0.55 * ornamentFade} pointerEvents="none"/>
              <rect x={zc+0.32} y={zr+0.32} width="5.36" height="5.36" rx="0.06"
                fill="none" stroke={baseKeyline} strokeWidth="0.022"
                strokeOpacity={0.34 * ornamentFade} pointerEvents="none"/>
              <rect x={zc+0.40} y={zr+0.40} width="5.20" height="5.20" rx="0.045"
                fill="none" stroke={baseHighlight} strokeWidth="0.011"
                strokeOpacity={0.30 * ornamentFade} pointerEvents="none"/>
              {/* Corner najma finials — small eight-point engraved stars seated
                  just inside the keyline band, with a fine gold ring and a bright
                  inlay heart: the base's "corners set with studs". Cleared of the
                  pawn slots (slot edge ~1.10 from the zone corner; finial extends
                  to 0.70). */}
              {([[0.56,0.56],[5.44,0.56],[5.44,5.44],[0.56,5.44]] as [number,number][])
                .map(([ox,oy], i) => (
                <g key={`fin-${i}`} pointerEvents="none">
                  <polygon points={starPoints(zc+ox, zr+oy, 0.135, 0.056, 8)}
                    fill={baseKeyline} fillOpacity={0.52 * ornamentFade}
                    stroke={DZ.BORDER_GOLD} strokeWidth="0.012"
                    strokeOpacity={0.55 * ornamentFade} strokeLinejoin="round"/>
                  <rect x={zc+ox-0.026} y={zr+oy-0.026} width="0.052" height="0.052"
                    fill={baseHighlight} fillOpacity={0.75 * ornamentFade}
                    transform={`rotate(45 ${zc+ox} ${zr+oy})`}/>
                </g>
              ))}
              {/* Base crest — a miniature of the board's center medallion seated in
                  the empty middle between the four pawn slots: double engraved ring,
                  nested najma star, and the theme's own crescent-and-star at its
                  heart. Kept at engraving strength so it reads as the house seal,
                  never as a piece. Star-to-crescent-horn gap computed the same way
                  as the center medallion's (verified: ~0.036 units). */}
              <g pointerEvents="none">
                <circle cx={cx} cy={cy} r="0.78" fill="none"
                  stroke={baseKeyline} strokeWidth="0.016" strokeOpacity={0.38 * ornamentFade}/>
                <circle cx={cx} cy={cy} r="0.70" fill="none"
                  stroke={baseHighlight} strokeWidth="0.010" strokeOpacity={0.34 * ornamentFade}/>
                <polygon points={starPoints(cx, cy, 0.56, 0.235, 8)}
                  fill={baseKeyline} fillOpacity={0.05 * ornamentFade}
                  stroke={baseKeyline} strokeWidth="0.013" strokeOpacity={0.40 * ornamentFade}
                  strokeLinejoin="round"/>
                <polygon points={starPoints(cx, cy, 0.385, 0.161, 8)}
                  fill="none" stroke={baseHighlight} strokeWidth="0.010"
                  strokeOpacity={0.38 * ornamentFade} strokeLinejoin="round"/>
                <path fillRule="evenodd" fill={baseKeyline} fillOpacity={0.46 * ornamentFade}
                  d={crescentPath(cx - 0.048, cy, 0.150, cx + 0.010, cy, 0.120)}/>
                <polygon points={starPoints(cx + 0.145, cy, 0.058, 0.023, 5)}
                  fill={baseKeyline} fillOpacity={0.50 * ornamentFade}/>
              </g>
              {/* Empty-perch markers — a faint echo of the onion-dome pawn silhouette
                  marks any home slot with no pawn in it, so a vacated bay still reads as
                  "this is a pawn's designated spot" instead of a blank void. Occupancy is
                  read from existing piece/animation state only (the same slotInHome +
                  slotAnimating check the Classic pawn bays already use) — zero changes to
                  movement, entry/exit, or game state. Flat, stroke-led, low-opacity by
                  design so it never competes with an actual pawn on the tile. */}
              {exists && E.HOME_BASES[player].map(([br, bc], si) => {
                const slotInHome = game.pieces.some(
                  p => p.player === player && p.index === si && p.relPos === -1
                );
                const slotAnimating = animatingHomeSlots.has(E.pieceId(player, si));
                if (slotInHome && !slotAnimating) return null; // occupied — no perch drawn

                const px = bc + 0.5, py = br + 0.5;
                // Radii mirror PawnToken's own domeR/domeCY/DZ_PLINTH_* constants so the ghost
                // silhouette is a true scale-echo of the real pawn, not an approximation.
                const perchR      = 0.275;
                const perchDomeCY = py - 0.06;
                const perchBaseCY = py + DZ_PLINTH_CY;
                return (
                  <g key={`perch-${si}`} opacity={isCurrent ? 0.34 : 0.22} pointerEvents="none"
                    filter="url(#dz-perch-soften)">
                    {/* Soft contact shadow — grounds the ghost silhouette with the same
                        neutral black-based shadow technique used under the real pawn's
                        plinth, just much fainter. Adds depth without a new base colour. */}
                    <ellipse cx={px + 0.03} cy={perchBaseCY + DZ_PLINTH_DEPTH + 0.02} rx={DZ_PLINTH_RX} ry={DZ_PLINTH_RY}
                      fill="url(#dz-perch-shadow)"/>
                    {/* Detached-plinth echo — same octagon footprint as the live pawn's foot */}
                    <polygon points={dzPlinthPoints(px, perchBaseCY, DZ_PLINTH_RX, DZ_PLINTH_RY)}
                      fill="none" stroke={perchInk} strokeWidth="0.020" strokeLinejoin="round"/>
                    <ellipse cx={px} cy={perchBaseCY} rx={DZ_SOCKET_RX} ry={DZ_SOCKET_RY}
                      fill="none" stroke={perchInk} strokeWidth="0.012" strokeLinejoin="round"/>
                    {/* Onion-dome silhouette echo — same path fn as the real pawn body */}
                    <path d={dzDomePath(px, perchDomeCY, perchR)}
                      fill={perchInk} fillOpacity="0.09" stroke={perchInk} strokeWidth="0.022" strokeLinejoin="round"/>
                    {/* Soft highlight — hints the dome's curvature/volume, mirroring the
                        real pawn's specular highlight at a much fainter strength */}
                    <ellipse cx={px - 0.16*perchR} cy={perchDomeCY - 0.55*perchR} rx={0.16*perchR} ry={0.24*perchR}
                      fill="#ffffff" fillOpacity="0.22"/>
                    {/* Tiny star-finial echo */}
                    <polygon points={starPoints(px, perchDomeCY - 1.15*perchR - 0.075, 0.062, 0.025, 8)}
                      fill={perchInk} fillOpacity="0.46"/>
                    {/* Star sparkle dot — echoes the real pawn's finial highlight */}
                    <circle cx={px} cy={perchDomeCY - 1.15*perchR - 0.075} r="0.016"
                      fill="#ffffff" fillOpacity="0.5"/>
                  </g>
                );
              })}
              <rect x={zc} y={zr} width="6" height="6" fill="none"
                stroke={DZ.BORDER_DEEP}
                strokeWidth={isCurrent ? 0.10 : 0.05}
                strokeOpacity={isCurrent ? 0.95 : exists ? 0.68 : 0.20}/>
            </g>
          );
        }

        if (isClassic) {
          const solid  = CL_SOLID[player as 0|1|2|3];
          const border = CL_BORDER[player as 0|1|2|3];
          const mainOp = exists ? (isCurrent ? 0.98 : 0.92) : 0.26;
          const fade   = exists ? 1 : 0.30;
          const beads  = beadRect(zc+0.20, zr+0.20, zc+5.80, zr+5.80, 0.62);
          return (
            <g key={`hz-${player}`}>
              {/* Solid coloured background — the bold outer "frame" of the tray */}
              <rect x={zc} y={zr} width="6" height="6" fill={solid} fillOpacity={mainOp}/>
              {/* Beaded gilt trim — a row of brass studs set into the colour band,
                  the first clearly-legible "premium hardware" cue at board scale */}
              {beads.map(([bx,by], i) => (
                <circle key={`bd-${i}`} cx={bx} cy={by} r="0.052"
                  fill="url(#clbrass)" stroke="#5C3D14" strokeWidth="0.010"
                  fillOpacity={0.85*fade} strokeOpacity={0.55*fade}/>
              ))}

              {/* Inner ivory/parchment panel — warm, rich, not flat white */}
              <rect x={zc+0.40} y={zr+0.40} width="5.20" height="5.20" rx="0.22"
                fill="url(#clivory)" fillOpacity={exists ? 0.99 : 0.68}/>
              {/* Soft drop shadow under the panel's top edge, reads as a raised tray */}
              <rect x={zc+0.40} y={zr+0.40} width="5.20" height="0.16" rx="0.06"
                fill="#000000" fillOpacity={0.10*fade}/>
              {/* Glossy sheen across the upper third */}
              <rect x={zc+0.40} y={zr+0.40} width="5.20" height="1.35" rx="0.22"
                fill="white" fillOpacity={exists ? 0.24 : 0.08}/>
              {/* Inner colour glow — player colour washing up through the ivory like candlelight */}
              <rect x={zc+0.40} y={zr+0.40} width="5.20" height="5.20" rx="0.22"
                fill={`url(#cl-corner-glow${player})`}
                fillOpacity={exists ? 1.0 : 0.18}
                pointerEvents="none"/>
              {/* Corner vignette — darkens the panel edges for enclosure and depth */}
              <rect x={zc+0.40} y={zr+0.40} width="5.20" height="5.20" rx="0.22"
                fill="url(#cl-panel-vignette)" fillOpacity={0.92*fade}
                pointerEvents="none"/>

              {/* Gilt double-line inset frame — a real bordered-cardstock/inlaid-wood edge */}
              <rect x={zc+0.68} y={zr+0.68} width="4.64" height="4.64" rx="0.14"
                fill="none" stroke="url(#clbevel)" strokeWidth="0.070"
                strokeOpacity={0.85*fade}/>
              <rect x={zc+0.68} y={zr+0.68} width="4.64" height="4.64" rx="0.14"
                fill="none" stroke={solid} strokeWidth="0.020"
                strokeOpacity={0.55*fade}/>
              <rect x={zc+0.86} y={zr+0.86} width="4.28" height="4.28" rx="0.10"
                fill="none" stroke={border} strokeWidth="0.014"
                strokeOpacity={0.30*fade}/>

              {/* Corner flourishes — fan of brass ticks + diamond tip, quietly ornate */}
              {([[zc+0.68,zr+0.68],[zc+5.32,zr+0.68],[zc+5.32,zr+5.32],[zc+0.68,zr+5.32]] as [number,number][])
                .map(([bx,by], i) => {
                  const sx2 = bx < cx ? 1 : -1;
                  const sy2 = by < cy ? 1 : -1;
                  return (
                    <g key={`ca-${i}`}>
                      <polyline
                        points={`${bx+sx2*0.34},${by} ${bx},${by} ${bx},${by+sy2*0.34}`}
                        fill="none" stroke="url(#clbrass)" strokeWidth="0.055"
                        strokeOpacity={0.80*fade} strokeLinecap="round"/>
                      <path d={`M ${bx+sx2*0.20},${by} A 0.20 0.20 0 0 ${sx2*sy2>0?1:0} ${bx},${by+sy2*0.20}`}
                        fill="none" stroke={border} strokeWidth="0.022" strokeOpacity={0.34*fade}/>
                      <rect x={bx+sx2*0.10-0.032} y={by+sy2*0.10-0.032} width="0.064" height="0.064"
                        fill={solid} fillOpacity={0.65*fade}
                        transform={`rotate(45 ${bx+sx2*0.10} ${by+sy2*0.10})`}/>
                    </g>
                  );
                })}

              {/* Lattice lines linking each pawn bay to the centre medallion —
                  bolder brass pinstripes give the panel real structure */}
              {E.HOME_BASES[player].map(([br, bc], si) => {
                const dx = bc+0.5 - cx, dy = br+0.5 - cy;
                const d = Math.sqrt(dx*dx + dy*dy);
                const ex2 = bc+0.5 - (dx/d)*0.50, ey2 = br+0.5 - (dy/d)*0.50;
                return (
                  <line key={`gl-${si}`}
                    x1={cx} y1={cy} x2={ex2} y2={ey2}
                    stroke="url(#clbrass)" strokeWidth="0.034" strokeOpacity={0.42*fade}/>
                );
              })}
              {E.HOME_BASES[player].map(([br, bc], si) => {
                const dx = bc+0.5 - cx, dy = br+0.5 - cy;
                const d = Math.sqrt(dx*dx + dy*dy);
                const ex2 = bc+0.5 - (dx/d)*0.50, ey2 = br+0.5 - (dy/d)*0.50;
                return (
                  <line key={`gl2-${si}`}
                    x1={cx} y1={cy} x2={ex2} y2={ey2}
                    stroke={border} strokeWidth="0.012" strokeOpacity={0.30*fade}/>
                );
              })}

              {/* Pawn bays — brass-collared wells with a true recessed inset-shadow read */}
              {E.HOME_BASES[player].map(([br, bc], si) => {
                // slotOccupied: true only when the pawn is logically home (relPos === -1)
                // AND not mid-animation. pieceAnims steps being non-null means the pawn is
                // either hopping away from home (steps=[...]) or flying back via defeat arc
                // (steps='defeat'). In both cases the slot must read as empty immediately —
                // no faded-placeholder flash on departure, no premature fill on arrival.
                const slotPid      = E.pieceId(player, si);
                const slotInHome   = game.pieces.some(
                  p => p.player === player && p.index === si && p.relPos === -1
                );
                const slotAnimating = animatingHomeSlots.has(slotPid);
                const slotOccupied  = slotInHome && !slotAnimating;
                return (
                <g key={si}>
                  {/* Soft two-layer recess shadow — grounds the bay like a real carved well */}
                  <circle cx={bc+0.56} cy={br+0.58} r={0.50}
                    fill="#000000" fillOpacity={slotOccupied ? 0.10 : 0.03}/>
                  <circle cx={bc+0.53} cy={br+0.54} r={0.47}
                    fill="#000000" fillOpacity={slotOccupied ? 0.15 : 0.04}/>
                  {/* Polished brass collar ring — the coin-slot "hardware" edge */}
                  <circle cx={bc+0.5} cy={br+0.5} r={0.47}
                    fill="none" stroke="url(#clbrass)" strokeWidth="0.055" strokeOpacity={0.90*fade}/>
                  {/* Dark inset rim — the recess wall, catches shadow all around */}
                  <circle cx={bc+0.5} cy={br+0.5} r={0.42}
                    fill="none" stroke="#000000" strokeWidth="0.032" strokeOpacity={slotOccupied ? 0.26 : 0.06}/>
                  <circle cx={bc+0.5} cy={br+0.5} r={0.41}
                    fill={`url(#clsocket${player})`} fillOpacity={slotOccupied ? 0.96 : 0.18}
                    stroke={border} strokeWidth="0.030" strokeOpacity={slotOccupied ? 0.85 : 0.18}/>
                  {/* Glossy highlight on pawn bay */}
                  <circle cx={bc+0.42} cy={br+0.40} r={0.15}
                    fill="white" fillOpacity={slotOccupied ? 0.44 : 0.08}/>
                  <circle cx={bc+0.36} cy={br+0.34} r={0.075}
                    fill="white" fillOpacity={slotOccupied ? 0.74 : 0.12}/>
                  {/* Lit lip along the upper-left rim — the recess "catching" light */}
                  <path d={`M ${bc+0.5-0.42*0.71},${br+0.5-0.42*0.71} A 0.42 0.42 0 0 1 ${bc+0.92},${br+0.5}`}
                    fill="none" stroke="white" strokeWidth="0.022" strokeOpacity={slotOccupied ? 0.32 : 0.06}/>
                  {homeImpact?.player === player && homeImpact?.index === si && (
                    <motion.circle
                      key={homeImpact.id}
                      cx={bc+0.5} cy={br+0.5} r={0.52}
                      fill={solid}
                      initial={{ scale: 1.5, fillOpacity: 0.80 }}
                      animate={{ scale: 1, fillOpacity: 0 }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                    />
                  )}
                </g>
                );
              })}

              {/* Centre ornament — premium jeweled compass rosette */}
              {/* Outermost halo ring — very soft ambient gold warmth */}
              <circle cx={cx} cy={cy} r="0.90" fill={solid} fillOpacity={0.06*fade}/>
              {/* Outer engraved band — double-ring compass perimeter */}
              <circle cx={cx} cy={cy} r="0.82" fill="none" stroke="url(#clbrass)"
                strokeWidth="0.018" strokeOpacity={0.35*fade}/>
              <circle cx={cx} cy={cy} r="0.78" fill="none" stroke={border}
                strokeWidth="0.008" strokeOpacity={0.22*fade}/>
              {/* Eight outer spokes — compass needles touching the outer band */}
              {Array.from({length:8},(_,i)=>{
                const ang = (i/8)*Math.PI*2;
                return <line key={`sp-${i}`}
                  x1={cx+Math.cos(ang)*0.62} y1={cy+Math.sin(ang)*0.62}
                  x2={cx+Math.cos(ang)*0.78} y2={cy+Math.sin(ang)*0.78}
                  stroke={i%2===0 ? 'url(#clbrass)' : border}
                  strokeWidth={i%2===0 ? 0.022 : 0.012}
                  strokeOpacity={(i%2===0 ? 0.58 : 0.34)*fade}/>;
              })}
              {/* Sixteen small crown dots at the compass band — engraved beadwork */}
              {Array.from({length:16},(_,i)=>{
                const ang = (i/16)*Math.PI*2 + Math.PI/16;
                return <circle key={`cr-${i}`}
                  cx={cx+Math.cos(ang)*0.73} cy={cy+Math.sin(ang)*0.73}
                  r="0.020" fill="url(#clbrass)" fillOpacity={0.60*fade}/>;
              })}
              {/* Inner ring — the compass rose circle */}
              <circle cx={cx} cy={cy} r="0.62" fill="none" stroke="url(#clbrass)"
                strokeWidth="0.024" strokeOpacity={0.45*fade}/>
              {/* 8-point star polygon — richer fill, prominent gilt stroke */}
              <polygon points={starPoints(cx, cy, 0.52, 0.230, 8)}
                fill={solid} fillOpacity={0.38*fade}
                stroke="url(#clbevel)" strokeWidth="0.032" strokeOpacity={0.85*fade}/>
              {/* Star secondary rim — separates the fill from the ivory disc */}
              <polygon points={starPoints(cx, cy, 0.52, 0.230, 8)}
                fill="none"
                stroke={border} strokeWidth="0.012" strokeOpacity={0.30*fade}/>
              {/* Ivory disc — warm parchment inset that grounds the petals */}
              <circle cx={cx} cy={cy} r="0.33" fill="url(#clivory)" fillOpacity={0.98*fade}
                stroke="url(#clbrass)" strokeWidth="0.028" strokeOpacity={0.88*fade}/>
              {/* Ivory disc inner shadow — subtle recess read */}
              <circle cx={cx+0.04} cy={cy+0.05} r="0.29"
                fill="#6B4010" fillOpacity={0.06*fade}/>
              {/* Four petals (N/E/S/W) sitting on the ivory disc */}
              <ellipse cx={cx} cy={cy-0.164} rx={0.076} ry={0.152} fill={solid} fillOpacity={0.72*fade}/>
              <ellipse cx={cx} cy={cy+0.164} rx={0.076} ry={0.152} fill={solid} fillOpacity={0.72*fade}/>
              <ellipse cx={cx-0.164} cy={cy} rx={0.152} ry={0.076} fill={solid} fillOpacity={0.72*fade}/>
              <ellipse cx={cx+0.164} cy={cy} rx={0.152} ry={0.076} fill={solid} fillOpacity={0.72*fade}/>
              {/* Petal gilt edge catch-lights */}
              <ellipse cx={cx-0.010} cy={cy-0.166} rx={0.030} ry={0.060} fill="white" fillOpacity={0.30*fade}/>
              <ellipse cx={cx-0.010} cy={cy+0.162} rx={0.030} ry={0.060} fill="white" fillOpacity={0.22*fade}/>
              <ellipse cx={cx-0.166} cy={cy-0.010} rx={0.060} ry={0.030} fill="white" fillOpacity={0.30*fade}/>
              <ellipse cx={cx+0.162} cy={cy-0.010} rx={0.060} ry={0.030} fill="white" fillOpacity={0.22*fade}/>
              {/* Four diagonal accent studs — brass rivets completing the eight-point motif */}
              {[[1,1],[1,-1],[-1,1],[-1,-1]].map(([sx3,sy3], i) => (
                <g key={`dd-${i}`}>
                  <circle cx={cx+sx3*0.172} cy={cy+sy3*0.172} r="0.038"
                    fill="url(#clbrass)" fillOpacity={0.70*fade}
                    stroke={border} strokeWidth="0.008" strokeOpacity={0.40*fade}/>
                  <circle cx={cx+sx3*0.162} cy={cy+sy3*0.162} r="0.014"
                    fill="white" fillOpacity={0.55*fade}/>
                </g>
              ))}
              {/* Centre jewel — deeper socket, larger dome, premium presence */}
              <circle cx={cx} cy={cy} r="0.134" fill={`url(#clsocket${player})`} fillOpacity={0.99*fade}
                stroke="url(#clbrass)" strokeWidth="0.026" strokeOpacity={0.92*fade}/>
              {/* Jewel facet ring — inner engraved cut */}
              <circle cx={cx} cy={cy} r="0.088"
                fill="none" stroke="rgba(255,255,255,0.40)" strokeWidth="0.009" strokeOpacity={fade}/>
              {/* Jewel primary specular */}
              <circle cx={cx-0.038} cy={cy-0.038} r="0.038" fill="white" fillOpacity={0.72*fade}/>
              {/* Hot-spot — the jewel dome peak catching direct light */}
              <circle cx={cx-0.022} cy={cy-0.022} r="0.018" fill="white" fillOpacity={0.94*fade}/>

              {/* Border */}
              <rect x={zc} y={zr} width="6" height="6" fill="none"
                stroke={border}
                strokeWidth={isCurrent ? 0.10 : 0.05}
                strokeOpacity={isCurrent ? 0.95 : exists ? 0.68 : 0.20}/>
            </g>
          );
        }

        if (isNormal) {
          // Normal home base — the standard finished-Ludo look: a solid
          // saturated quadrant with a white, bordered inset "tray" where the
          // four pieces sit. The inset frame uses a deeper shade of the home
          // colour so the base reads as a proper tray, not a flat block.
          const solid  = NM.HOME_COLORS[player as 0|1|2|3];
          const border = NM.HOME_BASE_BORDER[player as 0|1|2|3];
          return (
            <g key={`hz-${player}`}>
              {/* Solid saturated quadrant */}
              <rect x={zc} y={zr} width="6" height="6" fill={solid}
                fillOpacity={exists ? 1 : 0.30}/>
              {/* White base inset */}
              <rect x={zc+0.55} y={zr+0.55} width="4.90" height="4.90" rx="0.45"
                fill="#FFFFFF" fillOpacity={exists ? 1 : 0.55}/>
              {/* Coloured border — one shade deeper than the quadrant */}
              <rect x={zc+0.55} y={zr+0.55} width="4.90" height="4.90" rx="0.45"
                fill="none" stroke={border} strokeWidth="0.08"
                strokeOpacity={exists ? 1 : 0.55}/>
              {/* Faint inner hairline — subtle tray depth without a gradient */}
              <rect x={zc+0.72} y={zr+0.72} width="4.56" height="4.56" rx="0.30"
                fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="0.018"/>
              {/* Four pawn slots — outlined rings so an empty base still reads.
                  A hollow circle (stroke only, never filled) marks where a
                  piece sits when it is away; the darker, slightly thicker
                  outline keeps it legible against the white tray while staying
                  clearly distinct from an occupied coloured pin on top. */}
              {E.HOME_BASES[player].map(([br, bc], si) => (
                <circle key={si} cx={bc+0.5} cy={br+0.5} r="0.40"
                  fill="none" stroke="rgba(58,58,58,0.42)" strokeWidth="0.034"/>
              ))}
              {/* Home-impact flash on defeat arrival — flat, colour-only, at the
                  returning piece's own home slot */}
              {homeImpact?.player === player && (() => {
                const base = E.HOME_BASES[player][homeImpact.index] ?? [zr + 3, zc + 3];
                return (
                  <motion.circle
                    key={homeImpact.id}
                    cx={base[1] + 0.5} cy={base[0] + 0.5} r={0.46}
                    fill={solid}
                    initial={{ scale: 1.5, fillOpacity: 0.80 }}
                    animate={{ scale: 1, fillOpacity: 0 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                  />
                );
              })()}
              {/* Flat outer hairline */}
              <rect x={zc} y={zr} width="6" height="6" fill="none"
                stroke={NM.BORDER_DARK}
                strokeWidth={isCurrent ? 0.08 : 0.04}
                strokeOpacity={isCurrent ? 0.9 : exists ? 0.5 : 0.2}/>
            </g>
          );
        }

        if (isFlag) {
          return (
            <FlagHomeBase
              key={`hz-${player}`}
              player={player}
              zc={zc}
              zr={zr}
              isCurrent={isCurrent}
              exists={exists}
              homeImpact={homeImpact}
            />
          );
        }

        return (
          <g key={`hz-${player}`}>

            {/* 0 · void base + atmospheric colour tint */}
            <rect x={zc} y={zr} width="6" height="6" fill="#03070e"/>
            <rect x={zc} y={zr} width="6" height="6"
              fill={`url(#hbg${player})`}
              fillOpacity={isCurrent ? 0.88 : exists ? 0.42 : 0.09}
            />

            {/* 1 · CRT scanline texture */}
            <rect x={zc} y={zr} width="6" height="6" fill="url(#cpscan)"/>

            {/* 2 · Neon floor grid */}
            {[1,2,3,4,5].map(n => (
              <g key={n}>
                <line x1={zc} y1={zr+n} x2={zc+6} y2={zr+n}
                  stroke={neon} strokeWidth="0.014" strokeOpacity={ao(0.16)}/>
                <line x1={zc+n} y1={zr} x2={zc+n} y2={zr+6}
                  stroke={neon} strokeWidth="0.014" strokeOpacity={ao(0.16)}/>
              </g>
            ))}

            {/* 3 · LED edge strips — top/bottom/sides */}
            <rect x={zc}      y={zr}      width="6"     height="0.062"
              fill={neon} fillOpacity={isCurrent ? 0.85 : exists ? 0.46 : 0.08}/>
            <rect x={zc}      y={zr+5.938} width="6"    height="0.062"
              fill={neon} fillOpacity={isCurrent ? 0.85 : exists ? 0.46 : 0.08}/>
            <rect x={zc}      y={zr}      width="0.062" height="6"
              fill={neon} fillOpacity={isCurrent ? 0.62 : exists ? 0.32 : 0.06}/>
            <rect x={zc+5.938} y={zr}     width="0.062" height="6"
              fill={neon} fillOpacity={isCurrent ? 0.62 : exists ? 0.32 : 0.06}/>

            {/* 4 · HUD corner brackets */}
            {([[zc,zr],[zc+6,zr],[zc+6,zr+6],[zc,zr+6]] as [number,number][]).map(([bx,by], i) => {
              const arm = 0.84;
              const sx2 = bx === zc ? 1 : -1;
              const sy2 = by === zr ? 1 : -1;
              return (
                <polyline key={i}
                  points={`${bx+sx2*arm},${by} ${bx},${by} ${bx},${by+sy2*arm}`}
                  fill="none" stroke={neon}
                  strokeWidth={isCurrent ? 0.092 : 0.058}
                  strokeOpacity={isCurrent ? 0.96 : exists ? 0.58 : 0.12}
                  strokeLinecap="square" strokeLinejoin="miter"
                />
              );
            })}

            {/* 5 · Diagonal dashed conduits: center reticle → each hex bay */}
            {E.HOME_BASES[player].map(([br, bc], si) => {
              const sx = bc+0.5, sy = br+0.5;
              const dx = cx-sx, dy = cy-sy;
              const dist = Math.sqrt(dx*dx + dy*dy);
              const nx = dx/dist, ny = dy/dist;
              return (
                <line key={si}
                  x1={cx - nx*0.24} y1={cy - ny*0.24}
                  x2={sx + nx*0.44} y2={sy + ny*0.44}
                  stroke={neon} strokeWidth="0.020"
                  strokeOpacity={ao(0.52)}
                  strokeDasharray="0.088 0.058"
                />
              );
            })}

            {/* 6 · Scan sweep — the active player's sweeping bar lives in
                  NeonBoardPulse (own layer, CSS keyframes) so it stops
                  re-rasterising this SVG forever; same x/width/height/fill,
                  same 2.8 s travel + 1 s hold, same paused rest position. */}

            {/* 7 · Hexagonal pawn bays */}
            {E.HOME_BASES[player].map(([br, bc], si) => {
              const sx = bc+0.5, sy = br+0.5;
              const HR = 0.385, HR2 = HR*0.60;
              const verts = [[0,-HR],[HR*0.866,-HR*0.5],[HR*0.866,HR*0.5],
                             [0,HR],[-HR*0.866,HR*0.5],[-HR*0.866,-HR*0.5]] as [number,number][];
              return (
                <g key={si}>
                  {/* Outer neon glow */}
                  <polygon points={hexStr(sx, sy, HR+0.065)}
                    fill={neon} fillOpacity={exists ? 0.065 : 0.010}
                  />
                  {/* Main hex frame */}
                  <polygon points={hexStr(sx, sy, HR)}
                    fill="#03070e" fillOpacity="0.94"
                    stroke={neon} strokeWidth="0.050"
                    strokeOpacity={isCurrent ? 0.97 : exists ? 0.60 : 0.12}
                  />
                  {/* Inner hex ring */}
                  <polygon points={hexStr(sx, sy, HR2)}
                    fill="none" stroke={neon} strokeWidth="0.016"
                    strokeOpacity={ao(0.28)}
                  />
                  {/* Vertex tick marks */}
                  {verts.map(([vx,vy], vi) => (
                    <line key={vi}
                      x1={sx+vx} y1={sy+vy}
                      x2={sx+vx*(1+0.075/HR)} y2={sy+vy*(1+0.075/HR)}
                      stroke={neon} strokeWidth="0.022"
                      strokeOpacity={exists ? 0.65 : 0.08}
                    />
                  ))}
                  {/* Crosshair */}
                  <line x1={sx-0.17} y1={sy} x2={sx+0.17} y2={sy}
                    stroke={neon} strokeWidth="0.018" strokeOpacity={ao(0.72)}/>
                  <line x1={sx} y1={sy-0.17} x2={sx} y2={sy+0.17}
                    stroke={neon} strokeWidth="0.018" strokeOpacity={ao(0.72)}/>
                  {/* Targeting circle */}
                  <circle cx={sx} cy={sy} r="0.10"
                    fill="none" stroke={neon} strokeWidth="0.014"
                    strokeOpacity={ao(0.55)}
                  />
                  {/* Home-impact neon flash — fires when a defeated piece arrives */}
                  {homeImpact?.player === player && homeImpact?.index === si && (
                    <motion.circle
                      key={homeImpact.id}
                      cx={sx} cy={sy}
                      r={HR + 0.09}
                      fill={neon}
                      style={{ transformOrigin: `${sx}px ${sy}px` }}
                      initial={{ scale: 1.55, fillOpacity: 0.80 }}
                      animate={{ scale: 1,    fillOpacity: 0 }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                    />
                  )}
                </g>
              );
            })}

            {/* 8 · Center targeting reticle (4 L-bracket corners) */}
            {(() => {
              const arm = 0.36, gap = 0.13;
              const brackets: [number,number,number,number,number,number][] = [
                [cx-arm, cy-gap,  cx-arm, cy-arm,  cx-gap, cy-arm],
                [cx+arm, cy-gap,  cx+arm, cy-arm,  cx+gap, cy-arm],
                [cx-arm, cy+gap,  cx-arm, cy+arm,  cx-gap, cy+arm],
                [cx+arm, cy+gap,  cx+arm, cy+arm,  cx+gap, cy+arm],
              ];
              // The active player's brackets pulse — they are drawn by
              // NeonBoardPulse instead of here (same geometry, same 1.15 s beat).
              // Every other player's brackets are static and stay in this SVG.
              if (isCurrent) return null;
              return brackets.map(([x1,y1,x2,y2,x3,y3], i) => (
                <polyline key={i}
                  points={`${x1},${y1} ${x2},${y2} ${x3},${y3}`}
                  fill="none" stroke={neon}
                  strokeWidth="0.040" strokeLinecap="square" strokeLinejoin="miter"
                  strokeOpacity={exists ? 0.58 : 0.12}
                />
              ));
            })()}

            {/* 9 · Outer neon border */}
            <rect x={zc} y={zr} width="6" height="6" fill="none"
              stroke={neon} strokeWidth={isCurrent ? 0.070 : 0.038}
              strokeOpacity={isCurrent ? 0.90 : exists ? 0.38 : 0.08}
            />

            {/* 10 · Player ID chip label */}
            {exists && (
              <text
                x={zc+0.20} y={zr + (player >= 2 ? 5.72 : 0.58)}
                fontSize="0.24" fontFamily="'Courier New', Courier, monospace"
                fill={neon} fillOpacity={isCurrent ? 0.90 : 0.44}
                style={{ userSelect: 'none', pointerEvents: 'none' }}
              >
                {['PLR-1','PLR-2','PLR-3','PLR-4'][player]}
              </text>
            )}

          </g>
        );
      })}

      {/* ── Cross path cells ── */}
      {GRID.flatMap((row, r) => row.map((cell, c) => {
        if (cell.kind === 'home' || cell.kind === 'center' || cell.kind === 'outside') return null;
        const pathPos = PATH_POS_MAP.get(`${r},${c}`);
        const isStar  = pathPos !== undefined && E.SAFE_SET.has(pathPos);
        const isStart = pathPos !== undefined && (E.PLAYER_STARTS as readonly number[]).includes(pathPos);
        const player  = cell.player ?? -1;

        // Visual rule: ONLY homecol (middle lane) cells get player color.
        // Strip and path cells stay neutral/dark for clean contrast.
        // Flag: path cells are a partly translucent ivory wash (fill-opacity only,
        // no filters) so the flag base reads through them, while the hairline
        // grid still separates every square.
        let fill    = isClassic ? '#FDF8E6' : isDz ? DZ.PATH_CREAM : isNormal ? NM.PATH_WHITE : isFlag ? FLAG.PATH_CELL_TINT : '#0d1f38';
        let fillOp  = isFlag ? FLAG.PATH_CELL_TINT_OPACITY : 1;
        let stroke  = isClassic ? 'rgba(110,68,10,0.34)' : isDz ? DZ.PATH_HAIRLINE : isNormal ? NM.PATH_HAIRLINE : isFlag ? FLAG.PATH_CELL_TINT_HAIRLINE : 'rgba(255,255,255,0.06)';
        let useGlow = false;

        if (cell.kind === 'homecol') {
          // Depth gradient: brighter toward center
          const depth = r === 7
            ? (player === 0 ? c - 1 : 13 - c)   // horizontal arms
            : (player === 1 ? r - 1 : 13 - r);   // vertical arms
          const t = Math.max(0, Math.min(1, depth / 5));
          fill    = isClassic ? CL_SOLID[player as 0|1|2|3] : isDz ? DZ.STRIP_COLORS[player as 0|1|2|3] : isNormal ? NM.STRIP_COLORS[player as 0|1|2|3] : isFlag ? FLAG.STRIP_COLORS[player as 0|1|2|3] : E.PLAYER_COLORS[player];
          fillOp  = game.playerSlots.includes(player)
            ? (isClassic || isDz ? 0.88 + t * 0.10 : (isNormal || isFlag) ? 1 : 0.18 + t * 0.52)
            : (isClassic || isDz || isNormal || isFlag ? 0.18 : 0.04);
          // Flag lanes are solid player colour (never tinted by the wash).
          stroke  = game.playerSlots.includes(player)
            ? (isClassic ? CL_BORDER[player as 0|1|2|3] : isDz ? DZ.BORDER_DEEP : isNormal ? NM.BORDER_DARK : isFlag ? FLAG.BORDER_DEEP : E.PLAYER_NEONS[player])
            : 'transparent';
          useGlow = !isClassic && !isDz && !isNormal && !isFlag && game.playerSlots.includes(player) && t > 0.5;
        }
        // strip + path → remain the neutral dark fill defined above,
        // EXCEPT the 4 exit squares (below), which get their house tint.

        // Exit square (where pieces land leaving home) — premium neon tint
        // in the owning player's colour, layered on top of the base cell.
        const exitActive = isStart && player >= 0 && game.playerSlots.includes(player);

        const exitPlayerIdx = isStart ? (E.PLAYER_STARTS as readonly number[]).indexOf(pathPos as number) : -1;
        // Rotation so chevrons point in the exit direction: Red→right, Blue→down, Yellow→left, Green→up
        const exitRotDeg = [0, 90, 180, 270][exitPlayerIdx] ?? 0;

        return (
          <g key={`${r}-${c}`}>
            <rect x={c} y={r} width="1" height="1"
              fill={fill} fillOpacity={fillOp}
              stroke={stroke} strokeWidth="0.028"
              filter={useGlow ? 'url(#lane-glow)' : undefined}
            />
            {/* Classic: inner bevel — bright top/left catch-light, warm shadow bottom/right */}
            {isClassic && (
              <>
                <line x1={c+0.03} y1={r+0.03} x2={c+0.97} y2={r+0.03}
                  stroke="white" strokeWidth="0.022"
                  strokeOpacity={cell.kind === 'homecol' ? 0.28 : 0.50}/>
                <line x1={c+0.03} y1={r+0.04} x2={c+0.03} y2={r+0.97}
                  stroke="white" strokeWidth="0.022"
                  strokeOpacity={cell.kind === 'homecol' ? 0.20 : 0.36}/>
                <line x1={c+0.04} y1={r+0.97} x2={c+0.97} y2={r+0.97}
                  stroke="rgba(100,58,8,0.18)" strokeWidth="0.018"/>
                <line x1={c+0.97} y1={r+0.04} x2={c+0.97} y2={r+0.97}
                  stroke="rgba(100,58,8,0.18)" strokeWidth="0.018"/>
              </>
            )}
            {/* Classic homecol: diagonal top-light sheen — tonal depth per lane cell */}
            {isClassic && cell.kind === 'homecol' && (
              <rect x={c} y={r} width="1" height="1"
                fill="url(#cl-lane-sheen)" fillOpacity="0.85"
                pointerEvents="none"/>
            )}
            {/* Classic path cell: subtle warm vignette at bottom-right corner */}
            {isClassic && cell.kind === 'path' && (
              <rect x={c+0.50} y={r+0.50} width="0.50" height="0.50"
                fill="rgba(140,90,20,0.045)" pointerEvents="none"/>
            )}
            {/* Subtle glass sheen — neon mode only */}
            {!isClassic && !isDz && !isNormal && !isFlag && (
              <rect x={c+0.04} y={r+0.04} width="0.28" height="0.13" rx="0.05"
                fill="rgba(255,255,255,0.07)"/>
            )}

            {isStart && (
              <>
                {isClassic ? (
                  <>
                    {/* Classic: player-coloured tint + solid direction arrow */}
                    <rect x={c} y={r} width="1" height="1"
                      fill={player >= 0 ? CL_SOLID[player as 0|1|2|3] : 'transparent'}
                      fillOpacity={0.92}/>
                    <g transform={`rotate(${exitRotDeg}, ${c+0.5}, ${r+0.5})`}>
                      <path
                        d={`M ${c+0.30},${r+0.26} L ${c+0.54},${r+0.50} L ${c+0.30},${r+0.74}`}
                        fill="none"
                        stroke={player >= 0 ? CL_ARROW[player as 0|1|2|3] : 'rgba(80,50,10,0.70)'}
                        strokeWidth="0.078" strokeLinecap="round" strokeLinejoin="round"
                        strokeOpacity={0.90}
                      />
                    </g>
                  </>
                ) : isDz ? (
                  <>
                    {/* DZ gate: a clear player-coloured frame, directional arrow, and a
                        tiny Algerian crescent-star at the arrow's trailing edge. The
                        emblem is intentionally kept separate from the arrowhead, so the
                        exit direction remains instantly readable. */}
                    <rect x={c} y={r} width="1" height="1"
                      fill={player >= 0 ? DZ.HOME_COLORS[player as 0|1|2|3] : 'transparent'}
                      fillOpacity={0.68}/>
                    <rect x={c+0.052} y={r+0.052} width="0.896" height="0.896" rx="0.065"
                      fill="none"
                      stroke={player >= 0 ? DZ.PLAYER_ACCENT_COLORS[player as 0|1|2|3] : 'transparent'}
                      strokeWidth="0.064"
                      strokeOpacity="0.98"/>
                    <rect x={c+0.025} y={r+0.025} width="0.95" height="0.95" rx="0.082"
                      fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.018" strokeOpacity="0.62"/>
                    <g transform={`rotate(${exitRotDeg}, ${c+0.5}, ${r+0.5})`}>
                      <path
                        d={`M ${c+0.23},${r+0.47} H ${c+0.64} M ${c+0.48},${r+0.30} L ${c+0.66},${r+0.47} L ${c+0.48},${r+0.64}`}
                        fill="none"
                        stroke={player >= 0 ? DZ.PLAYER_GATE_INKS[player as 0|1|2|3] : DZ.BORDER_DEEP}
                        strokeWidth="0.060" strokeLinecap="round" strokeLinejoin="round"
                        strokeOpacity="0.96"/>
                      <path
                        fillRule="evenodd"
                        fill={player >= 0 ? DZ.PLAYER_GATE_INKS[player as 0|1|2|3] : DZ.BORDER_DEEP}
                        d={crescentPath(c+0.23, r+0.73, 0.105, c+0.265, r+0.73, 0.083)}/>
                      <polygon
                        points={starPoints(c+0.45, r+0.73, 0.052, 0.021, 5)}
                        fill={player >= 0 ? DZ.PLAYER_GATE_INKS[player as 0|1|2|3] : DZ.BORDER_DEEP}/>
                    </g>
                  </>
                ) : isNormal ? (
                  <>
                    {/* Normal: flat player-coloured exit square + solid direction arrow */}
                    <rect x={c} y={r} width="1" height="1"
                      fill={player >= 0 ? NM.HOME_COLORS[player as 0|1|2|3] : 'transparent'}
                      fillOpacity={0.92}/>
                    <g transform={`rotate(${exitRotDeg}, ${c+0.5}, ${r+0.5})`}>
                      <path
                        d={`M ${c+0.30},${r+0.26} L ${c+0.54},${r+0.50} L ${c+0.30},${r+0.74}`}
                        fill="none"
                        stroke={player >= 0 ? NM.ARROW_INKS[player as 0|1|2|3] : 'rgba(58,58,58,0.70)'}
                        strokeWidth="0.078" strokeLinecap="round" strokeLinejoin="round"
                        strokeOpacity={0.95}
                      />
                    </g>
                  </>
                ) : isFlag ? (
                  <FlagStartCell cx={c} cy={r} player={player >= 0 ? player : exitPlayerIdx} exitRotDeg={exitRotDeg} />
                ) : (
                  <>
                    {/* House-coloured neon fill for the exit square */}
                    <rect x={c} y={r} width="1" height="1"
                      fill={`url(#exitcell${player})`}
                      fillOpacity={exitActive ? 0.62 : 0.14}
                      filter={exitActive ? `url(#pglow${player})` : undefined}
                    />
                    {/* The pulsing house frame and the double-chevron portal are
                        not drawn here: they breathe forever, so they live in
                        NeonBoardPulse (own composited layer, CSS-driven) instead
                        of re-rasterising this SVG every frame. Geometry, colours,
                        durations and freeze values are unchanged. */}
                  </>
                )}
              </>
            )}

            {isStar && !isStart && (() => {
              const T = `translate(${c},${r})`;
              const seed = (r * 15 + c) * 0.06;
              // Safe-star occupancy states, driven by live occupant count.
              // Classic/DZ: the icon (star / crescent-and-star) is a permanent
              // fixture of this cell — drawn unconditionally, regardless of
              // whether 0, 1, or several pawns occupy the cell. It NEVER hides,
              // swaps to the pawn, or moves; only the pulsing safe-zone halo
              // border reacts to occupancy (on whenever occCount > 0).
              // Neon (unchanged): keeps the swap pattern — marker hides for a
              // lone occupant, who instead carries its own glowing badge (see
              // PawnToken showSafeStar); 2+ occupants keep the board marker.
              const occCount = safeCellOccupancy.get(`${r},${c}`) ?? 0;

              if (isClassic) {
                return (
                  <g transform={T}>
                    {/* Permanent cell fixture — always rendered regardless of
                        pawn occupancy; never hides and never attaches to a pawn. */}
                    <g filter="url(#cl-safe-glow)">
                        {/* Wide warm amber haze — warms the ivory cell before the star */}
                        <circle cx="0.5" cy="0.5" r="0.46"
                          fill="#FFB800" fillOpacity="0.14"/>
                        {/* Outer gilt ring — engraved compass band around the star */}
                        <circle cx="0.5" cy="0.5" r="0.435"
                          fill="none" stroke="url(#cl-star-ring)" strokeWidth="0.026" strokeOpacity="0.70"/>
                        {/* Stamped impression ring — the star is pressed into the ivory like a seal */}
                        <circle cx="0.5" cy="0.5" r="0.412"
                          fill="none" stroke="#8C6420" strokeWidth="0.014" strokeOpacity="0.32"/>
                        <circle cx="0.5" cy="0.5" r="0.388"
                          fill="none" stroke="rgba(184,134,59,0.22)" strokeWidth="0.008"/>
                        {/* Deep emboss — two-layer offset shadow for real pressed-metal depth */}
                        <polygon
                          points="0.500,0.185 0.574,0.395 0.800,0.400 0.624,0.535 0.690,0.750 0.500,0.618 0.310,0.750 0.376,0.535 0.200,0.400 0.426,0.395"
                          fill="#3A1E04" fillOpacity="0.20"
                          transform="translate(0.022,0.022)"/>
                        <polygon
                          points="0.500,0.185 0.574,0.395 0.800,0.400 0.624,0.535 0.690,0.750 0.500,0.618 0.310,0.750 0.376,0.535 0.200,0.400 0.426,0.395"
                          fill="#7A4C08" fillOpacity="0.28"
                          transform="translate(0.012,0.012)"/>
                        {/* Main star — rich gradient gold from cream highlight to deep amber */}
                        <polygon
                          points="0.500,0.185 0.574,0.395 0.800,0.400 0.624,0.535 0.690,0.750 0.500,0.618 0.310,0.750 0.376,0.535 0.200,0.400 0.426,0.395"
                          fill="url(#cl-safe-star)" fillOpacity="1.0"
                          stroke="#8C6010" strokeWidth="0.022" strokeOpacity="0.80"/>
                        {/* Gilt rim highlight — bright catch-light on top of the star stroke */}
                        <polygon
                          points="0.500,0.185 0.574,0.395 0.800,0.400 0.624,0.535 0.690,0.750 0.500,0.618 0.310,0.750 0.376,0.535 0.200,0.400 0.426,0.395"
                          fill="none"
                          stroke="url(#clbevel)" strokeWidth="0.010" strokeOpacity="0.60"/>
                        {/* Five tip accent dots — tiny brass studs at each outer star point */}
                        {([
                          [0.500,0.185],[0.800,0.400],[0.690,0.750],[0.310,0.750],[0.200,0.400]
                        ] as [number,number][]).map(([tx,ty],ti)=>(
                          <circle key={ti} cx={tx} cy={ty} r="0.024"
                            fill="url(#clbrass)" fillOpacity="0.92"
                            stroke="#5C3D14" strokeWidth="0.006" strokeOpacity="0.55"/>
                        ))}
                        {/* Faceted jewel dome at centre — slightly larger for presence */}
                        <circle cx="0.5" cy="0.5" r="0.092"
                          fill="url(#cl-star-jewel)"
                          stroke="#C8960C" strokeWidth="0.016" strokeOpacity="0.92"/>
                        {/* Jewel facet engraving — inner ring reads as a cut gem edge */}
                        <circle cx="0.5" cy="0.5" r="0.060"
                          fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth="0.008"/>
                        {/* Jewel primary specular */}
                        <circle cx="0.468" cy="0.464" r="0.032" fill="white" fillOpacity="0.86"/>
                        {/* Jewel hot-spot — pin-point light at the dome peak */}
                        <circle cx="0.478" cy="0.474" r="0.014" fill="white" fillOpacity="0.98"/>
                      </g>
                    {occCount > 0 && (
                      /* Marble/porcelain safe-zone halo border — soft pearl frame
                         around the whole cell, present whenever at least one pawn
                         occupies it (both the lone-pawn and stacked cases). */
                      <motion.rect x="0.045" y="0.045" width="0.91" height="0.91" rx="0.10"
                        fill="none" stroke="url(#cl-porcelain-ring)" strokeWidth="0.048"
                        animate={{ strokeOpacity: [0.34, 0.82, 0.34] }}
                        transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}
                      />
                    )}
                  </g>
                );
              }
              if (isDz) {
                // Crescent-and-star safe-square marker — bold gold linework sized to
                // hold up at 1-cell scale, sitting on a soft warm radial glow. Star is
                // pushed clear of the crescent's horn tips so the two read as distinct
                // shapes instead of fusing into one gold blob at this small scale.
                return (
                  <g transform={T}>
                    {/* Permanent cell fixture — always rendered regardless of
                        pawn occupancy; never hides and never attaches to a pawn. */}
                    <>
                        <circle cx="0.475" cy="0.5" r="0.42" fill="url(#dz-safe-glow-grad)"/>
                        <path fillRule="evenodd" fill={DZ.BORDER_GOLD}
                          d={crescentPath(0.36, 0.5, 0.28, 0.465, 0.5, 0.225)}/>
                        <polygon points={starPoints(0.80, 0.5, 0.135, 0.054, 5)} fill={DZ.BORDER_GOLD}/>
                      </>
                    {occCount > 0 && (
                      <>
                        {/* Emerald outer bloom — feathered, sits behind the crisp gold ring */}
                        <motion.rect x="0.01" y="0.01" width="0.98" height="0.98" rx="0.14"
                          fill="none" stroke="#00B368" strokeWidth="0.10" filter="url(#dz-safe-glow)"
                          animate={{ strokeOpacity: [0.20, 0.48, 0.20] }}
                          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}
                        />
                        {/* Gold safe-zone halo border — crisp frame around the whole cell */}
                        <motion.rect x="0.045" y="0.045" width="0.91" height="0.91" rx="0.10"
                          fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.048"
                          animate={{ strokeOpacity: [0.38, 0.88, 0.38] }}
                          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: seed }}
                        />
                      </>
                    )}
                  </g>
                );
              }
              if (isNormal) {
                // Normal: permanent flat star marker — always rendered, never
                // hides and never attaches to a pawn (same fixture rule as
                // Classic/DZ). Flat dark-grey fill, high contrast on the white
                // path; a crisp hairline halo appears when a pawn occupies it.
                return (
                  <g transform={T}>
                    <polygon
                      points="0.500,0.200 0.571,0.403 0.785,0.407 0.614,0.537 0.676,0.743 0.500,0.620 0.324,0.743 0.386,0.537 0.215,0.407 0.429,0.403"
                      fill={NM.STAR_INK} fillOpacity="0.85"/>
                    {occCount > 0 && (
                      <rect x="0.045" y="0.045" width="0.91" height="0.91" rx="0.09"
                        fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="0.045"/>
                    )}
                  </g>
                );
              }
              if (isFlag) {
                return (
                  <g transform={T}>
                    <FlagSafeStar cx={0} cy={0} occupied={occCount > 0} />
                  </g>
                );
              }
              // Neon: the whole safe-star marker — glowing halo, breathing star,
              // occupancy ring — pulses forever, so it is drawn by NeonBoardPulse
              // in its own composited layer (same cell, same `seed` delay, same
              // values) instead of re-rasterising this SVG on every frame.
              return null;
            })()}
          </g>
        );
      }))}

      {/* DZ victory lanes: nested keylines and a small eight-point zellige seal
          turn each home approach into a distinct ceremonial route. The seal sits
          just outside the center field, so it frames—not competes with—the rosette. */}
      {isDz && DZ_HOME_LANE_FRAMES.map((frame, player) => (
        <g key={`dz-lane-frame-${player}`} pointerEvents="none">
          {/* Outer keyline — the darker, engraved edge that cleanly separates
              every lane from both its neighbours and the cream board path. */}
          <rect
            x={frame.x} y={frame.y} width={frame.width} height={frame.height} rx="0.055"
            fill="none" stroke={DZ.PLAYER_LANE_KEYLINE_COLORS[player as 0|1|2|3]}
            strokeWidth="0.052" strokeOpacity="0.96"/>
          {/* Inner companion keyline — a fine light-catching inlay, deliberately
              inset so the pair reads like an ornamental border rather than a box. */}
          <rect
            x={frame.x + 0.080} y={frame.y + 0.080}
            width={frame.width - 0.160} height={frame.height - 0.160} rx="0.032"
            fill="none" stroke={DZ.PLAYER_LANE_HIGHLIGHT_COLORS[player as 0|1|2|3]}
            strokeWidth="0.016" strokeOpacity="0.86"/>
          {/* Nested eight-point najma: dark outer engraving, lighter inner inlay,
              and a small diamond heart. This seals the lane at its final step
              before it reaches the central Algerian rosette. */}
          <polygon
            points={starPoints(frame.sealX, frame.sealY, 0.205, 0.085, 8)}
            fill={DZ.HOME_COLORS[player as 0|1|2|3]} fillOpacity="0.16"
            stroke={DZ.PLAYER_LANE_KEYLINE_COLORS[player as 0|1|2|3]}
            strokeWidth="0.024" strokeOpacity="0.94" strokeLinejoin="round"/>
          <polygon
            points={starPoints(frame.sealX, frame.sealY, 0.137, 0.057, 8)}
            fill="none" stroke={DZ.PLAYER_LANE_HIGHLIGHT_COLORS[player as 0|1|2|3]}
            strokeWidth="0.016" strokeOpacity="0.96" strokeLinejoin="round"/>
          <rect
            x={frame.sealX - 0.040} y={frame.sealY - 0.040} width="0.080" height="0.080"
            fill={DZ.PLAYER_LANE_KEYLINE_COLORS[player as 0|1|2|3]}
            fillOpacity="0.88" transform={`rotate(45 ${frame.sealX} ${frame.sealY})`}/>
        </g>
      ))}

      {/* ── Flag theme, layer 3: the emblem plate. Above the path-cell grid so the
            hairlines never cut the crescent, below the highlights/centre/pawns. ── */}
      {isFlag && <FlagEmblemPlate />}

      {/* ── Movable-piece tile highlights — Normal/Flag board only ──
          Classic, DZ and Neon mark the selectable *piece* instead of the cell
          (see the "Ready lift" indicator in PawnToken), so this wash is left
          exactly as it was for Normal and is simply never produced elsewhere.
          Flag uses the same tile wash but without the blur filter (static). */}
      {movableHighlights.map(({ col, row, neon }, i) => (
        <motion.rect key={`hi-${i}`}
          x={col} y={row} width={1} height={1} rx={0.10}
          fill={neon} filter={isFlag ? undefined : "url(#tile-glow)"}
          animate={isFlag ? { opacity: 0.18 } : (isPaused ? { opacity: 0.06 } : { opacity: [0.06, 0.24, 0.06] })}
          transition={isFlag ? { duration: 0 } : (isPaused ? SETTLE_TRANSITION : { duration: 0.88, repeat: Infinity, ease: 'easeInOut', delay: i*0.14 })}
        />
      ))}

      {/* ── Center 3×3 — triangles point toward each player's home column.
            Flag is excluded: its hub is an open window onto the flag base (the
            emblem sits on the seam right behind it), so the triangles must not be
            painted or they would bury the emblem. Classic / Normal / Neon / DZ are
            untouched. ── */}
      {!isDz && !isFlag && (
        <>
          <polygon points="6,6 9,6 7.5,7.5"
            fill={isClassic ? CL_SOLID[1] : isNormal ? NM.HOME_COLORS[1] : E.PLAYER_COLORS[1]} opacity={game.playerSlots.includes(1) ? (isClassic || isNormal ? 0.96 : 0.58) : (isClassic || isNormal ? 0.28 : 0.14)}/>
          <polygon points="9,6 9,9 7.5,7.5"
            fill={isClassic ? CL_SOLID[2] : isNormal ? NM.HOME_COLORS[2] : E.PLAYER_COLORS[2]} opacity={game.playerSlots.includes(2) ? (isClassic || isNormal ? 0.96 : 0.58) : (isClassic || isNormal ? 0.28 : 0.14)}/>
          <polygon points="9,9 6,9 7.5,7.5"
            fill={isClassic ? CL_SOLID[3] : isNormal ? NM.HOME_COLORS[3] : E.PLAYER_COLORS[3]} opacity={game.playerSlots.includes(3) ? (isClassic || isNormal ? 0.96 : 0.58) : (isClassic || isNormal ? 0.28 : 0.14)}/>
          <polygon points="6,9 6,6 7.5,7.5"
            fill={isClassic ? CL_SOLID[0] : isNormal ? NM.HOME_COLORS[0] : E.PLAYER_COLORS[0]} opacity={game.playerSlots.includes(0) ? (isClassic || isNormal ? 0.96 : 0.58) : (isClassic || isNormal ? 0.28 : 0.14)}/>
        </>
      )}
      {/* DZ centre fields (unchanged — this block is shared with the DZ theme and
          must stay byte-identical; the flag theme simply does not use it). */}
      {isDz && (
        <>
          {/* DZ: four player-facing fields meet at the exact board centre. Their
              placement follows the adjacent approach lanes: gold enters from the
              left, blue from above, henna brown from the right, and cream below. */}
          <polygon points="6,6 7.5,7.5 6,9" fill={DZ.HOME_COLORS[0]}/>
          <polygon points="6,6 9,6 7.5,7.5" fill={DZ.HOME_COLORS[1]}/>
          <polygon points="9,6 9,9 7.5,7.5" fill={DZ.HOME_COLORS[2]}/>
          <polygon points="9,9 6,9 7.5,7.5" fill={DZ.HOME_COLORS[3]}/>
        </>
      )}
      {/* Classic: glossy top-light sheens on all four center triangles */}
      {isClassic && (
        <>
          {/* Blue — top triangle: sheen along the top edge */}
          <polygon points="6,6 9,6 7.5,7.5" fill="white" opacity="0.16"/>
          {/* Yellow — right triangle: sheen along the right edge */}
          <polygon points="9,6 9,9 7.5,7.5" fill="white" opacity="0.10"/>
          {/* Green — bottom triangle: subtle floor reflection */}
          <polygon points="9,9 6,9 7.5,7.5" fill="white" opacity="0.08"/>
          {/* Red — left triangle: left-edge catch-light */}
          <polygon points="6,9 6,6 7.5,7.5" fill="white" opacity="0.12"/>
          {/* Inner shadow lines along each seam — pressed-edge depth between triangles */}
          <line x1="6" y1="6" x2="7.5" y2="7.5" stroke="rgba(0,0,0,0.18)" strokeWidth="0.040"/>
          <line x1="9" y1="6" x2="7.5" y2="7.5" stroke="rgba(0,0,0,0.18)" strokeWidth="0.040"/>
          <line x1="9" y1="9" x2="7.5" y2="7.5" stroke="rgba(0,0,0,0.18)" strokeWidth="0.040"/>
          <line x1="6" y1="9" x2="7.5" y2="7.5" stroke="rgba(0,0,0,0.18)" strokeWidth="0.040"/>
        </>
      )}
      {/* Center area border — gilt for Classic, subtle white for Neon, deep green for DZ, flat dark for Normal, ivory/gold for Flag */}
      {!isFlag && <rect x="6" y="6" width="3" height="3" fill="none"
        stroke={isClassic ? 'url(#clbevel)' : isDz ? DZ.BORDER_DEEP : isNormal ? NM.BORDER_DARK : isFlag ? FLAG.TRAY_KEYLINE : 'rgba(255,255,255,0.12)'}
        strokeWidth={isClassic ? 0.042 : isDz ? 0.050 : (isNormal || isFlag) ? 0.050 : 0.055}
        strokeOpacity={isClassic ? 0.72 : isDz ? 0.85 : isNormal ? 0.7 : isFlag ? 0.90 : 1}/>}
      {isDz ? (
        <>
          {/* Warm ambient bloom beneath the medallion — soft vignette on the gold field */}
          <circle cx="7.5" cy="7.5" r="1.00" fill={DZ.BORDER_DEEP} fillOpacity="0.12" filter="url(#dz-safe-glow)"/>
          {/* Outer rosette — two nested 12-point star-lattice rings, engraved deep green on gold.
                Hairline strokes and shallower points read as fine filigree, not a bold stamp. */}
          <polygon points={starPoints(7.5, 7.5, 1.12, 0.90, 12)}
            fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.018" strokeOpacity="0.50"/>
          <polygon points={starPoints(7.5, 7.5, 0.86, 0.70, 12)}
            fill="none" stroke={DZ.BORDER_DEEP} strokeWidth="0.013" strokeOpacity="0.36"/>
          {/* Eight filigree spokes with star finials — compass points radiating outward */}
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
            const x1 = 7.5 + Math.cos(a) * 0.62, y1 = 7.5 + Math.sin(a) * 0.62;
            const x2 = 7.5 + Math.cos(a) * 0.95, y2 = 7.5 + Math.sin(a) * 0.95;
            return <line key={`dz-sp-${i}`} x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={DZ.BORDER_DEEP} strokeWidth="0.016" strokeOpacity="0.42"/>;
          })}
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
            const sx = 7.5 + Math.cos(a) * 0.95, sy = 7.5 + Math.sin(a) * 0.95;
            return <polygon key={`dz-fn-${i}`} points={starPoints(sx, sy, 0.058, 0.023, 4)}
              fill={DZ.BORDER_DEEP} fillOpacity="0.55"/>;
          })}
          {/* Medallion disc — deep green roundel framed in gold, the seat for the crown emblem */}
          <circle cx="7.5" cy="7.5" r="0.60" fill={DZ.BOARD_BG} stroke={DZ.BORDER_GOLD} strokeWidth="0.045" strokeOpacity="0.95"/>
          <circle cx="7.5" cy="7.5" r="0.52" fill="none" stroke={DZ.BORDER_GOLD} strokeWidth="0.016" strokeOpacity="0.55"/>
          {/* Prominent crescent-and-star — the crown of the board, gold on the green roundel.
                Star sits just clear of the crescent's horn tips (numerically verified gap) so
                the two read as distinct forms instead of fusing into one gold blob. */}
          <g filter="url(#dz-safe-glow)">
            <path fillRule="evenodd" fill={DZ.BORDER_GOLD}
              d={crescentPath(7.42, 7.5, 0.30, 7.555, 7.5, 0.235)}/>
            <polygon points={starPoints(7.80, 7.5, 0.095, 0.038, 5)} fill={DZ.BORDER_GOLD}/>
          </g>
        </>
      ) : isClassic ? (
        /* Classic: premium multi-layer focal star — the heart of the board */
        <>
          {/* Wide ambient warmth — two-layer gold corona: broad soft haze + tight bright bloom */}
          <circle cx="7.5" cy="7.5" r="2.10" fill="url(#cl-center-bloom)" fillOpacity="0.38"/>
          <circle cx="7.5" cy="7.5" r="1.30" fill="url(#cl-center-bloom)" fillOpacity="0.90"/>
          {/* Outer compass ring — engraved gilt band circling the star */}
          <circle cx="7.5" cy="7.5" r="0.84"
            fill="none" stroke="url(#clbevel)" strokeWidth="0.028" strokeOpacity="0.68"/>
          <circle cx="7.5" cy="7.5" r="0.80"
            fill="none" stroke="rgba(184,134,59,0.30)" strokeWidth="0.010"/>
          {/* Eight filigree spokes — radiate from inner ring to outer band */}
          {Array.from({length:8},(_,i)=>{
            const a = (i/8)*Math.PI*2 - Math.PI/2;
            return <line key={i}
              x1={7.5+Math.cos(a)*0.52} y1={7.5+Math.sin(a)*0.52}
              x2={7.5+Math.cos(a)*0.78} y2={7.5+Math.sin(a)*0.78}
              stroke="url(#clbrass)" strokeWidth="0.016" strokeOpacity="0.55"/>;
          })}
          {/* Eight tiny diamond finials at spoke tips */}
          {Array.from({length:8},(_,i)=>{
            const a = (i/8)*Math.PI*2 - Math.PI/2;
            const sx=7.5+Math.cos(a)*0.80, sy=7.5+Math.sin(a)*0.80;
            return <rect key={i} x={sx-0.034} y={sy-0.034} width="0.068" height="0.068"
              fill="url(#clbrass)" fillOpacity="0.80"
              transform={`rotate(45 ${sx} ${sy})`}/>;
          })}
          {/* Inner glory ring */}
          <circle cx="7.5" cy="7.5" r="0.52"
            fill="none" stroke="url(#clbrass)" strokeWidth="0.022" strokeOpacity="0.50"/>
          {/* Deep emboss — two offset shadow layers for genuine pressed-metal depth */}
          <polygon
            points="7.500,6.840 7.653,7.290 8.128,7.296 7.747,7.580 7.888,8.034 7.500,7.760 7.112,8.034 7.253,7.580 6.872,7.296 7.347,7.290"
            fill="#2E1400" fillOpacity="0.22"
            transform="translate(0.040,0.040)"/>
          <polygon
            points="7.500,6.840 7.653,7.290 8.128,7.296 7.747,7.580 7.888,8.034 7.500,7.760 7.112,8.034 7.253,7.580 6.872,7.296 7.347,7.290"
            fill="#6C3800" fillOpacity="0.30"
            transform="translate(0.022,0.022)"/>
          {/* Main star — deepened multi-stop gradient, full filter glow */}
          <polygon
            points="7.500,6.840 7.653,7.290 8.128,7.296 7.747,7.580 7.888,8.034 7.500,7.760 7.112,8.034 7.253,7.580 6.872,7.296 7.347,7.290"
            fill="url(#cl-center-star2)"
            filter="url(#cl-center-glow)"
            stroke="#8C5E10" strokeWidth="0.030" strokeOpacity="0.90"/>
          {/* Gilt rim highlight — bright top stroke over the dark edge */}
          <polygon
            points="7.500,6.840 7.653,7.290 8.128,7.296 7.747,7.580 7.888,8.034 7.500,7.760 7.112,8.034 7.253,7.580 6.872,7.296 7.347,7.290"
            fill="none"
            stroke="url(#clbevel)" strokeWidth="0.014" strokeOpacity="0.80"/>
          {/* Five outer tip accent studs — brass rivets at each star point */}
          {([
            [7.500,6.840],[8.128,7.296],[7.888,8.034],[7.112,8.034],[6.872,7.296]
          ] as [number,number][]).map(([tx,ty],ti)=>(
            <circle key={ti} cx={tx} cy={ty} r="0.034"
              fill="url(#clbrass)" fillOpacity="0.94"
              stroke="#4E2A08" strokeWidth="0.008" strokeOpacity="0.60"/>
          ))}
          {/* Center ivory mounting disc */}
          <circle cx="7.5" cy="7.5" r="0.182"
            fill="url(#clivory)" fillOpacity="0.99"
            stroke="url(#clbrass)" strokeWidth="0.030" strokeOpacity="0.95"/>
          {/* Jewel dome — faceted gem, largest and richest on the board */}
          <circle cx="7.5" cy="7.5" r="0.128"
            fill="url(#cl-star-jewel)"
            stroke="#C09020" strokeWidth="0.020" strokeOpacity="0.96"/>
          {/* Jewel facet ring — engraved inner edge, reads as a cut gem */}
          <circle cx="7.5" cy="7.5" r="0.084"
            fill="none" stroke="rgba(255,255,255,0.48)" strokeWidth="0.011"/>
          {/* Jewel primary specular */}
          <circle cx="7.458" cy="7.455" r="0.046" fill="white" fillOpacity="0.90"/>
          {/* Jewel micro hotspot — pin-point peak brilliance */}
          <circle cx="7.470" cy="7.466" r="0.020" fill="white" fillOpacity="0.99"/>
        </>
      ) : isNormal ? (
        /* Normal: flat neutral centre dot — simple, no ornament */
        <circle cx="7.5" cy="7.5" r="0.16" fill="rgba(58,58,58,0.35)"/>
      ) : isFlag ? (
        /* Flag: the hub is an open window onto the flag base (see FlagBase); only
           a gold hairline frame is drawn, so the emblem is never covered. */
        <FlagCenterMedallion />
      ) : (
        /* Neon: white glow dot */
        <circle cx="7.5" cy="7.5" r="0.52" fill="white" opacity="0.16"/>
      )}

      {/* ── DZ: zellige-tile overlay — drawn after every cell so the faint engraved-floor
            texture actually reads across path, home and center tiles, not just bare felt.
            Phase 3 pulled it back from 0.05 so the gold tracery stays a whisper on the
            felt and never competes with the pawns standing on the path. ── */}
      {isDz && (
        <rect width="15" height="15" fill="url(#dz-zellige)" fillOpacity="0.03" pointerEvents="none"/>
      )}

      {/* ── Board border ── */}
      {isDz ? (
        <>
          {/* Deep green outer frame — flat, no ornaments (Phase 1) */}
          <rect x="0.08" y="0.08" width="14.84" height="14.84"
            fill="none" rx="0.10" stroke={DZ.BORDER_DEEP} strokeWidth="0.14" strokeOpacity="1"/>
        </>
      ) : isClassic ? (
        <>
          {/* Outer dark frame — heavy border that grounds the entire board */}
          <rect x="0.08" y="0.08" width="14.84" height="14.84"
            fill="none" rx="0.10" stroke="rgba(28,32,72,0.75)" strokeWidth="0.14" strokeOpacity="1"/>
          {/* Four corner diamond ornaments — brass rivets at the frame corners */}
          {([[0.26,0.26],[14.74,0.26],[14.74,14.74],[0.26,14.74]] as [number,number][]).map(([ox,oy],i)=>(
            <g key={i}>
              <rect x={ox-0.072} y={oy-0.072} width="0.144" height="0.144"
                fill="url(#clbrass)" fillOpacity="0.85"
                transform={`rotate(45 ${ox} ${oy})`}/>
              <circle cx={ox} cy={oy} r="0.030"
                fill="white" fillOpacity="0.55"/>
            </g>
          ))}
        </>
      ) : isNormal ? (
        <>
          {/* Flat dark outer frame — simple, high contrast, no ornaments */}
          <rect x="0.08" y="0.08" width="14.84" height="14.84"
            fill="none" rx="0.10" stroke={NM.BORDER_DARK} strokeWidth="0.14" strokeOpacity="1"/>
        </>
      ) : isFlag ? (
        <>
          {/* Deep green outer frame + thin gold accent — flag, static */}
          <rect x="0.08" y="0.08" width="14.84" height="14.84"
            fill="none" rx="0.10" stroke={FLAG.BORDER_DEEP} strokeWidth="0.14" strokeOpacity="1"/>
        </>
      ) : (
        /* Neon: the breathing outline is not drawn here — it lives in its own
           compositor layer (NeonBoardOutline) so its pulse cannot invalidate
           this SVG's raster. See that component for the unchanged geometry and
           animation values. */
        null
      )}

    </>
  // Perf: narrow deps. This memo reads ONLY these four fields off `game` — `pieces`,
  // `playerSlots`, `activePlayer`, `phase`. Do NOT add `game` back and do NOT read any
  // other `game.*` field inside the block without adding it here, or the board will
  // silently go stale. `game.pieces` identity is a safe proxy for piece contents: the
  // engine never mutates a piece in place on a committed move (`doMove` copies with
  // `pieces.map(p => ({...p}))`, `ludo-engine.ts:434`) and `doRoll` keeps the array.
  // When a piece moves, `pieces` is a new array, so the memo re-runs as it must.
  ), [activeNeon, boardStyle, game.pieces, game.playerSlots, game.activePlayer, game.phase, homeImpact, isClassic, isDz, isNormal, isFlag, movableHighlights, animatingHomeSlots, safeCellOccupancy, isPaused, hiddenMagicKind, game.magicDice]);

  // ── Everything above the board art: magic markers, FX and the pawns ───────
  // Kept as three ordered fragments so both render paths draw exactly the same
  // tree in exactly the same order (z-order is unchanged, value for value):
  //
  //   preMarkerFx  → magic-switch marker, shockwave, home VFX, hop bursts, dust
  //   magicDiceMarker → the magic-die board markers (between board and pawns)
  //   postMarkerFx → gate FX, switch hosts/rings, FlagSplatLayer, the pawns
  //
  // Classic/DZ/Normal/Flag render all three inside their single board SVG —
  // byte-identical DOM order to before (FlagSplatLayer's forward sibling index
  // onto the pawns is untouched). The Neon board lifts `magicDiceMarker` into
  // its own promoted layer between the two FX groups: pawn motion re-records
  // only the pieces layer, so the static markers are never re-rastered with it
  // (they used to share that layer, which re-captured/re-rasterised them on
  // every hop frame and on every ready-lift — the residual marker flicker).
  const preMarkerFx = (
    <>

      {/* Temporary visual-only Spider: below every existing tool and pawn,
          pointer-transparent, and completely unmounted when Magic Mode is off.
          `alertSide` is the visual-only awareness pose (never engine state). */}
      {magicMode && spiderCell && (
        <g className={spiderSilkActive ? 'magic-spider-silk-handoff' : undefined}>
          <MagicSpiderMarker cell={spiderCell} pounceActive={spiderPounce !== null} alertSide={spiderAlertSide} />
        </g>
      )}
      {magicMode && spiderPounce && (
        <MagicSpiderPounceActor
          x={spiderPounce.cell[1] + 0.5}
          y={spiderPounce.cell[0] + 0.5}
          angleDeg={spiderPounce.angleDeg}
        />
      )}

      {/* Behind all tools and pawns; the nested SVG clips to its cell. */}
      {magicSwitchOn && game.magicSwitch && (
        <Suspense fallback={null}>
          <MagicSwitchMarker
            ref={onSwitchMarkerHandoffController}
            cell={game.magicSwitch.cell}
            paused={isPaused}
            lightBoard={!(!boardStyle || boardStyle === 'neon')}
          />
        </Suspense>
      )}

      {/* ── Shockwave burst — rendered above board, below pieces ── */}
      {shockwave && (
        <ShockwaveEffect
          key={shockwave.id}
          x={shockwave.x}
          y={shockwave.y}
          neon={shockwave.neon}
          onDone={onShockwaveDone}
        />
      )}

      {/* ── Home finish VFX — neon burst when a pawn reaches center ── */}
      {homeFinishVFX && (
        <HomeFinishVFX
          key={homeFinishVFX.id}
          x={homeFinishVFX.x}
          y={homeFinishVFX.y}
          neon={homeFinishVFX.neon}
          onDone={onHomeFinishDone}
        />
      )}

      {/* ── Hop-step light bursts — Neon board only, one per landed cell.
          Rendered by NeonHopBurstLayer (own layer, own state) in the Neon
          branch below; nothing to render here. ── */}

      {/* ── Dust puffs — Classic board only, one per vacated cell ── */}
      {dustPuffs.map(p => (
        <DustPuffEffect
          key={p.id}
          x={p.x}
          y={p.y}
          onDone={() => onDustPuffDone(p.id)}
        />
      ))}
    </>
  );

  // Magic Mode markers are static SVG shapes between the board and pawns.
  // While a reveal plays, its marker is hidden here (opacity 0) and restored
  // when the reveal finishes — never removed from the game.
  // ORDERING CONSTRAINT: on the non-Neon render path this element sits between
  // the FX fragment above and FlagSplatLayer below (all three fragments render
  // contiguously inside one SVG there, exactly as before). FlagSplatLayer
  // locates the moving pawn by counting that SVG's direct children FORWARD from
  // its own <g> (see FlagSplatLayer.tsx), so only what follows it matters — the
  // pawns — and the marker keeps its exact historical position before it.
  const magicDiceMarker = magicDiceOn && game.magicDice ? (
    <MagicDiceLayer
      placements={game.magicDice}
      hiddenKinds={hiddenMagicKind ? [hiddenMagicKind] : undefined}
    />
  ) : null;

  const postMarkerFx = (
    <>

      {/* ── Teleport FX — mounted only for the ~0.3 s each one plays ── */}
      {magicGateOn && gateSwallow && (
        <GateSwallowFX
          key={gateSwallow.id}
          x={gateSwallow.x}
          y={gateSwallow.y}
          onDone={onGateSwallowDone}
        />
      )}
      {magicGateOn && gateArrival && (
        <GateArrivalFX
          key={gateArrival.id}
          x={gateArrival.x}
          y={gateArrival.y}
          onDone={onGateArrivalDone}
        />
      )}

      {magicGateOn && game.magicGate && (
        <MagicGate
          x={magicGateCell[1] + 0.5}
          y={magicGateCell[0] + 0.5}
          paused={isPaused}
          phase={gatePhase}
        />
      )}
      {/*
        Rear orbit paint is portaled here so pawn tokens naturally occlude it.
        Keep this host immediately BEFORE FlagSplatLayer: FlagSplatLayer counts
        direct SVG siblings from its own node to locate the active pawn.
      */}
      {magicSwitchOn && game.magicSwitch && (
        <g
          ref={switchOrbitBackLayerRef}
          data-testid={MAGIC_SWITCH_TIMING_ENABLED ? 'magic-switch-back-layer-host' : undefined}
          pointerEvents="none"
          aria-hidden="true"
        />
      )}
      {/* Step 3: field rings under every eligible Switch target. Mounted only
          while a human choice is pending; before FlagSplatLayer so the flag
          theme's sibling indexing (it counts from its own <g> to the pawns)
          stays intact. */}
      {switchTargets.length > 0 && <MagicSwitchTargetRings targets={switchTargets} fading={switchTargetsFading} />}
      {isFlag && (
        <FlagSplatLayer
          pieceAnims={pieceAnims}
          soundMuted={!!splatSoundMuted || game.winner !== null}
        />
      )}

      {/* ── Pieces ── each PawnToken manages its own dual-control animation ── */}
      {renderedPiecePositions.map(({ player, index, xy: [fx, fy], stackScale, showSafeStar }) => {
        const pid  = E.pieceId(player, index);
        const anim = pieceAnims[pid] ?? { steps: null };
        const escapeMarker = escapeMarkers.find(m => m.player === player && m.index === index) ?? null;
        return (
          <PawnToken
            key={pid}
            pid={pid}
            player={player}
            finalX={fx}
            finalY={fy}
            startX={anim.startX}
            startY={anim.startY}
            hopSteps={anim.steps}
            hopMs={hopMs}
            springCfg={springCfg}
            isMovable={!isAnimating && game.movable.includes(pid)}
            onPieceClick={onPieceClick}
            onLastHopLand={anim.onLastHop}
            onDefeatArrived={anim.onArrival}
            onTeleportArrivalEnd={anim.onTeleportArrivalEnd}
            magicSwitchPhaseEnabled={magicSwitchOn}
            onMagicSwitchPawnPhaseController={onSwitchPawnPhaseController}
            onMagicSwitchSwapLift={onSwitchSwapLift}
            isClassic={isClassic}
            isDz={isDz}
            isNormal={isNormal}
            isFlag={isFlag}
            onStepLand={onHopStepLand}
            onDustStep={onDustStep}
            onDzSparkleStep={onDzSparkleStep}
            stackScale={stackScale}
            showSafeStar={showSafeStar}
            paused={isPaused}
            speakPulse={captureSpeakPulse && captureSpeakPulse.player === player && captureSpeakPulse.index === index
              ? captureSpeakPulse.kind
              : null}
            threatRole={threatRoles?.get(pid) ?? null}
            escapeMarkerId={escapeMarker?.id ?? null}
            onEscapeMarkerDone={onEscapeMarkerDone}
            teleport={anim.teleport}
            silkWrap={silkWrapPid === pid ? silkNetWrap : null}
            silkContactAnchor={silkTargetPid === pid}
            silkHeadTop={magicSpiderPawnHeadTop(boardStyle) * stackScale}
            onSilkReleaseDone={onSilkNetReleaseDone}
            captureHidden={anim.shotgunHidden}
            shotgunFreeze={anim.shotgunFrozen}
            shotgunPose={anim.shotgunPose}
            shotgunKick={pid === shotgunRun?.attackerPid ? sgKickAttacker : pid === shotgunRun?.victimPid ? sgKickVictim : null}
            holdAtLastStep={anim.holdAtLastStep}
            spiderPounce={spiderPounce?.pid === pid ? spiderPounce : null}
            spiderArrivalHold={spiderArrivalHold?.pid === pid ? spiderArrivalHold : null}
            onSpiderPounceDone={onSpiderPounceDone}
            onSpiderPounceStart={onSpiderPounceStart}
          />
        );
      })}

      {/* ── Double-canon gun beat — lazy overlay ABOVE the pawns (the gun is
          pawn-scaled and shouldered against the attacker's back, emerging
          from behind it). Mounted for the 1320 ms beat, then kept alive
          (settled debris only, visually static) until the attacker's real
          landing + settle triggers the coordinated debris fade. ── */}
      {shotgunRun && (
        <Suspense fallback={null}>
          <ShotgunCaptureFX run={shotgunRun} debrisFade={shotgunDebrisFadeFor === shotgunRun.id} />
        </Suspense>
      )}
    </>
  );

  // Non-Neon themes: one SVG, three contiguous fragments — the exact DOM order
  // (and therefore z-order and FlagSplatLayer's sibling index) as before.
  const piecesAndFx = (
    <>
      {preMarkerFx}
      {!isNeon && magicDiceMarker}
      {postMarkerFx}
    </>
  );
  // One shared style element covers Neon's separate SVG layers as well as the
  // single-SVG themes. It unmounts on the pawn's animationend, leaving no CSS
  // animation, fill, timer, or effect-owned node behind at rest.
  const spiderPounceStyle = spiderPounce || spiderArrivalHold ? (
    <style data-spider-pounce-style="active">{MAGIC_SPIDER_POUNCE_CSS}</style>
  ) : null;
  // Double-canon impact freeze — same one-shot pattern as the spider style
  // above: mounted only while a victim's shotgunFrozen flag is set (the
  // ~80ms between FIRE and SHATTER), gone the moment it clears.
  const shotgunFreezeStyle = Object.values(pieceAnims).some(a => a?.shotgunFrozen || a?.shotgunPose) ? (
    <style data-shotgun-freeze-style="active">{SHOTGUN_POSE_CSS}</style>
  ) : null;

  // ── Neon: promoted layers + a quiet idle pulse layer ──────────────────────
  // The Neon board is the one theme that breathes: its outline pulses, its
  // portals and safe stars pulse, and its current-bay reticle pulses. All of
  // those used to be framer-motion SVG nodes *inside the board SVG*, which meant
  // every frame rewrote attributes in that SVG and forced the software renderer
  // to re-rasterise the board — at 390 px the whole board is only 3×3 tiles, so
  // a star pulsing at one corner repainted the gradients, filters and patterns of
  // every tile, and whatever else shared those tiles (the magic-die markers)
  // came along with it. Splitting the tree into promoted layers fixes both ends
  // of that: the art is rastered once and never touched again, the idle pulses
  // live in a layer of their own (CSS keyframes, no JS), pawn motion re-records
  // only the pieces layer — and the magic-die markers sit in yet another layer
  // of their own, so no hop frame or ready-lift ever re-rasterises them (they
  // used to share the pieces layer, which was the residual marker flicker).
  // The pre-marker FX group stays below the markers and the pawns/gate group
  // stays above them, preserving the original z-order value for value.
  if (isNeon) {
    const layerSvg: React.CSSProperties = {
      position: 'absolute', inset: 0,
      width: '100%', height: '100%', display: 'block',
      willChange: 'transform', // own compositor layer — never re-rasters the art
    };
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {spiderPounceStyle}
        {shotgunFreezeStyle}
        <svg viewBox="0 0 15 15" style={layerSvg} xmlns="http://www.w3.org/2000/svg">
          {boardStatic}
        </svg>
        <NeonBoardPulse game={game} occupancy={safeCellOccupancy} paused={isPaused} />
        <svg viewBox="0 0 15 15" style={layerSvg} xmlns="http://www.w3.org/2000/svg">
          {preMarkerFx}
        </svg>
        {/* Hop-step light bursts — own layer + own state (see NeonHopBurstLayer):
            same paint position they had inside the pre-marker FX svg, above the
            shockwave/home FX and below the magic markers and the pawns. */}
        <NeonHopBurstLayer ref={hopBurstLayerRef} />
        <svg viewBox="0 0 15 15" style={layerSvg} xmlns="http://www.w3.org/2000/svg">
          {magicDiceMarker}
        </svg>
        <svg viewBox="0 0 15 15" style={layerSvg} xmlns="http://www.w3.org/2000/svg">
          {postMarkerFx}
        </svg>
      </div>
    );
  }

  return (
    <svg viewBox="0 0 15 15"
      style={{ width: '100%', height: '100%', display: 'block' }}
      xmlns="http://www.w3.org/2000/svg">
      {spiderPounceStyle}
      {shotgunFreezeStyle}
      {boardStatic}
      {piecesAndFx}
    </svg>
  );
});

// ─── Settings overlay ─────────────────────────────────────────────────────────
// Speed rows mirror the SettingsScreen volume-slider pattern (small-caps label
// / native range input / fixed-width value readout), restated in this sheet's
// own typography (Rajdhani) and accent (#4DBBFF) so they read native, not
// bolted on. The readout keeps the retired mode vocabulary (Lent / Normal /
// Rapide) as continuous zones, which also makes legacy migration legible.
function speedZoneLabel(value: number, lang: 'fr' | 'ar'): string {
  if (value <= 30) return lang === 'ar' ? 'بطيء' : 'Lent';
  if (value <= 75) return lang === 'ar' ? 'عادي' : 'Normal';
  return lang === 'ar' ? 'سريع' : 'Rapide';
}

function SpeedSliderRow({ label, value, onChange, lang }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  lang: 'fr' | 'ar';
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{
        flexShrink: 0,
        fontFamily: 'Rajdhani, sans-serif', fontSize: 10, fontWeight: 700,
        color: 'rgba(255,255,255,0.45)', letterSpacing: '0.08em', textTransform: 'uppercase',
      }}>
        {label}
      </span>
      <input
        type="range"
        min={SPEED_MIN}
        max={SPEED_MAX}
        step={SPEED_STEP}
        value={value}
        onChange={e => {
          const raw = Number(e.currentTarget.value);
          onChange(Number.isFinite(raw) ? raw : value);
        }}
        aria-label={label}
        style={{ flex: 1, minWidth: 0, accentColor: '#4DBBFF', cursor: 'pointer' }}
      />
      <span style={{
        flexShrink: 0, width: 56, textAlign: 'end',
        fontFamily: 'Rajdhani, sans-serif', fontSize: 12, fontWeight: 700,
        color: 'rgba(77,187,255,0.90)', letterSpacing: '0.04em',
      }}>
        {speedZoneLabel(value, lang)}
      </span>
    </div>
  );
}

function SettingsOverlay({ lang, diceSpeed, pawnSpeed, isNeon, isClassic, isDz, onDiceSpeed, onPawnSpeed, onClose }: {
  lang: 'fr'|'ar'; diceSpeed: number; pawnSpeed: number;
  isNeon: boolean;
  isClassic: boolean;
  isDz: boolean;
  onDiceSpeed: (v: number) => void; onPawnSpeed: (v: number) => void; onClose: () => void;
}) {

  return (
    <motion.div
      className="absolute inset-0 z-40 flex items-end justify-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ backdropFilter: 'blur(18px)', background: 'rgba(3,11,22,0.85)' }}
      onClick={() => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playNavBack(); onClose(); }}>
      <motion.div
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        onClick={e => e.stopPropagation()}
        style={{
          background: 'linear-gradient(160deg, #0d1f38 0%, #071427 100%)',
          border: '1.5px solid rgba(255,255,255,0.12)',
          borderRadius: '24px 24px 0 0',
          padding: '24px 20px 40px',
          width: '100%', maxWidth: 480,
        }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Settings size={18} color="rgba(255,255,255,0.6)"/>
            <span style={{
              fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: 16,
              color: 'rgba(255,255,255,0.85)', letterSpacing: '0.06em',
            }}>
              {lang === 'ar' ? 'الإعدادات' : 'PARAMÈTRES'}
            </span>
          </div>
          <button onClick={() => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playIconTap(); onClose(); }}
            style={{ background: 'rgba(255,255,255,0.08)', border: 'none',
              borderRadius: '50%', width: 32, height: 32, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} color="rgba(255,255,255,0.6)"/>
          </button>
        </div>

        {/* Animation speed — two continuous sliders (dice roll / pawn movement) */}
        <p style={{
          fontFamily: 'Rajdhani, sans-serif', fontSize: 11, fontWeight: 600,
          color: 'rgba(255,255,255,0.40)', letterSpacing: '0.10em',
          marginBottom: 12,
        }}>
          {lang === 'ar' ? 'سرعة الرسوم المتحركة' : 'VITESSE D\'ANIMATION'}
        </p>
        <SpeedSliderRow
          label={lang === 'ar' ? 'النرد' : 'Dé'}
          value={diceSpeed}
          onChange={onDiceSpeed}
          lang={lang}
        />
        <div style={{ height: 14 }}/>
        <SpeedSliderRow
          label={lang === 'ar' ? 'القطع' : 'Pions'}
          value={pawnSpeed}
          onChange={onPawnSpeed}
          lang={lang}
        />

        {/* Divider + tip */}
        <div style={{ marginTop: 24, padding: '14px 16px', borderRadius: 12,
          background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{
            fontFamily: 'Cairo, sans-serif', fontSize: 12, color: 'rgba(255,255,255,0.35)',
            textAlign: 'center',
          }}>
            {lang === 'ar'
              ? 'اضبط سرعة رمي النرد وسرعة تحرّك القطع كلًّا على حدة'
              : 'Réglez séparément la vitesse du lancer de dés et celle des déplacements des pions'}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}


// ─── Exit confirmation overlay ───────────────────────────────────────────────
function ExitConfirmationModal({ lang, isNeon, isClassic, isDz, onSaveExit, onDiscardExit, onCancel }: {
  lang: 'fr'|'ar';
  isNeon: boolean;
  isClassic: boolean;
  isDz: boolean;
  onSaveExit: () => void;
  onDiscardExit: () => void;
  onCancel: () => void;
}) {
  const shouldReduceMotion = useReducedMotion();
  const copy = lang === 'ar'
    ? {
        title: 'حفظ قبل الخروج؟',
        message: 'يمكنك حفظ تقدم المباراة الحالية أو مغادرة اللوحة بدون حفظ.',
        save: 'احفظ واخرج',
        discard: 'اخرج دون حفظ',
        cancel: 'إلغاء',
      }
    : {
        title: 'Sauvegarder avant de quitter ?',
        message: 'Vous pouvez conserver cette partie ou revenir au menu sans sauvegarder.',
        save: 'Sauvegarder et quitter',
        discard: 'Quitter sans sauvegarder',
        cancel: 'Annuler',
      };

  const playClick = () => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playIconTap(); };
  const isRtl = lang === 'ar';
  const entrance = shouldReduceMotion
    ? { opacity: 1, y: 0, scale: 1, rotate: 0 }
    : { opacity: 1, y: 0, scale: 1, rotate: 0 };
  const exit = shouldReduceMotion
    ? { opacity: 0 }
    : { opacity: 0, y: 22, scale: 0.9, rotate: isRtl ? 1.5 : -1.5 };

  return (
    <motion.div
      className="absolute inset-0 z-50 flex items-center justify-center px-5"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.12 : 0.22, ease: 'easeOut' }}
      style={{
        backdropFilter: 'blur(22px) saturate(1.25)',
        background: 'radial-gradient(circle at 50% 24%, rgba(255,214,64,0.18), transparent 32%), linear-gradient(180deg, rgba(1,5,18,0.72), rgba(4,7,18,0.88))',
      }}
      onClick={() => { playClick(); onCancel(); }}>
      <motion.div
        initial={shouldReduceMotion ? { opacity: 0 } : { y: 42, scale: 0.82, opacity: 0, rotate: isRtl ? -3 : 3 }}
        animate={entrance}
        exit={exit}
        transition={{ type: 'spring', stiffness: 420, damping: 24, mass: 0.72 }}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exit-confirm-title"
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{
          position: 'relative', width: '100%', maxWidth: 390, borderRadius: 34, overflow: 'hidden',
          background: 'linear-gradient(145deg, rgba(29,20,8,0.98) 0%, rgba(9,12,31,0.97) 48%, rgba(3,6,18,0.98) 100%)',
          border: '1px solid rgba(255,214,74,0.38)',
          boxShadow: '0 30px 90px rgba(0,0,0,0.68), 0 0 42px rgba(255,199,44,0.16), inset 0 1px 0 rgba(255,255,255,0.18)',
        }}>
        <motion.div
          aria-hidden="true"
          animate={shouldReduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
          style={{
            position: 'absolute', top: -48, insetInlineEnd: -36, width: 146, height: 146, borderRadius: 999,
            background: 'conic-gradient(from 30deg, rgba(255,216,62,0.0), rgba(255,216,62,0.62), rgba(255,119,0,0.22), rgba(255,216,62,0.0))',
            filter: 'blur(0.2px)', opacity: 0.82,
          }}
        />
        <motion.div
          aria-hidden="true"
          animate={shouldReduceMotion ? undefined : { y: [0, -8, 0], scale: [1, 1.08, 1], rotate: [0, -5, 5, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            position: 'absolute', top: 16, insetInlineEnd: 20, width: 58, height: 58, borderRadius: '20px 24px 18px 24px',
            display: 'grid', placeItems: 'center', color: '#231600', fontFamily: 'Rajdhani, Cairo, sans-serif', fontSize: 38, fontWeight: 900,
            background: 'linear-gradient(145deg, #fff4a8, #ffc21f 54%, #ff8a00)',
            boxShadow: '0 12px 30px rgba(255,183,0,0.42), inset 0 2px 0 rgba(255,255,255,0.68)',
            textShadow: '0 1px 0 rgba(255,255,255,0.42)',
          }}>
          ?
        </motion.div>
        {[0, 1, 2].map((dot) => (
          <motion.span
            key={dot}
            aria-hidden="true"
            animate={shouldReduceMotion ? undefined : { y: [0, -9 - dot * 2, 0], opacity: [0.56, 1, 0.56], scale: [0.9, 1.2, 0.9] }}
            transition={{ duration: 1.45, repeat: Infinity, ease: 'easeInOut', delay: dot * 0.18 }}
            style={{
              position: 'absolute', top: 86 + dot * 2, insetInlineEnd: 58 - dot * 18, width: 8, height: 8, borderRadius: 999,
              background: '#FFE76B', boxShadow: '0 0 16px rgba(255,231,107,0.85)',
            }}
          />
        ))}

        <div style={{ position: 'relative', padding: '30px 24px 22px', textAlign: isRtl ? 'right' : 'left' }}>
          <div style={{ paddingInlineEnd: 84, marginBottom: 18 }}>
            <motion.p
              aria-hidden="true"
              animate={shouldReduceMotion ? undefined : { opacity: [0.62, 1, 0.62] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                fontFamily: 'Rajdhani, Cairo, sans-serif', fontSize: 11, fontWeight: 900, letterSpacing: isRtl ? 0 : '0.16em',
                color: '#FFE76B', margin: '0 0 8px', textTransform: isRtl ? 'none' : 'uppercase',
              }}>
              LUDO DZ
            </motion.p>
            <h2 id="exit-confirm-title" style={{
              fontFamily: 'Rajdhani, Cairo, sans-serif', fontSize: 25, lineHeight: 1.02,
              fontWeight: 900, color: '#FFF8D7', letterSpacing: isRtl ? '0' : '0.01em', margin: 0,
              textShadow: '0 3px 18px rgba(255,195,31,0.20)',
            }}>{copy.title}</h2>
          </div>
          <button
            onClick={() => { playClick(); onCancel(); }}
            aria-label={copy.cancel}
            style={{
              position: 'absolute', top: 22, insetInlineStart: isRtl ? 22 : 'auto', insetInlineEnd: isRtl ? 'auto' : 22,
              width: 36, height: 36, borderRadius: 999, border: '1px solid rgba(255,231,107,0.25)',
              background: 'rgba(255,255,255,0.08)', display: 'grid', placeItems: 'center', cursor: 'pointer',
            }}>
            <X size={17} color="rgba(255,255,255,0.76)" />
          </button>
          <p style={{
            fontFamily: 'Cairo, sans-serif', fontSize: 13.5, lineHeight: 1.6,
            color: 'rgba(255,255,255,0.72)', margin: '0 0 22px', maxWidth: 310,
          }}>{copy.message}</p>

          <div style={{ display: 'grid', gap: 11 }}>
            <motion.button whileHover={shouldReduceMotion ? undefined : { scale: 1.025, y: -2 }} whileTap={shouldReduceMotion ? undefined : { scale: 0.97, y: 1 }} onClick={() => { playClick(); onSaveExit(); }} style={{
              minHeight: 50, borderRadius: 19, border: '1px solid rgba(255,239,143,0.7)',
              background: 'linear-gradient(135deg, #fff27a, #ffc41f 48%, #ff8d16)',
              color: '#201200', fontFamily: 'Rajdhani, Cairo, sans-serif', fontWeight: 900,
              fontSize: 15.5, letterSpacing: '0.02em', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
              boxShadow: '0 14px 30px rgba(255,184,0,0.32), inset 0 2px 0 rgba(255,255,255,0.58)',
            }}><Save size={17}/>{copy.save}</motion.button>

            <motion.button whileHover={shouldReduceMotion ? undefined : { scale: 1.018, x: isRtl ? -2 : 2 }} whileTap={shouldReduceMotion ? undefined : { scale: 0.975 }} onClick={() => { playClick(); onDiscardExit(); }} style={{
              minHeight: 46, borderRadius: 18, border: '1px solid rgba(255,255,255,0.16)',
              background: 'linear-gradient(135deg, rgba(255,255,255,0.10), rgba(255,255,255,0.045))', color: 'rgba(255,255,255,0.9)',
              fontFamily: 'Rajdhani, Cairo, sans-serif', fontWeight: 800, fontSize: 14.5, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
            }}><Trash2 size={16}/>{copy.discard}</motion.button>

            <motion.button whileHover={shouldReduceMotion ? undefined : { scale: 1.015 }} whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }} onClick={() => { playClick(); onCancel(); }} style={{
              minHeight: 42, borderRadius: 15, border: '1px solid transparent', background: 'transparent',
              color: 'rgba(255,244,197,0.68)', fontFamily: 'Cairo, sans-serif', fontWeight: 800, fontSize: 13, cursor: 'pointer',
            }}>{copy.cancel}</motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Pair-curtain exit ────────────────────────────────────────────────────────
// Same mechanism as the menu screens' pairAwareScreenVariants: AnimatePresence
// resolves `exit` through its `custom` — the pair flag — so under the opaque
// ScreenCurtain the board leaves instantly (duration 0) and the menu swaps in
// beneath it. A non-pair exit keeps the original fade: same values (opacity 0,
// scale 0.97) and same 0.28 s duration as the object exit it replaces.
const boardScreenVariants = {
  exit: (curtainPair: boolean) => (curtainPair
    ? { opacity: 1, scale: 1, transition: { duration: 0 } }
    : { opacity: 0, scale: 0.97, transition: { duration: 0.28 } }),
};

// ─── Main GameBoardScreen ─────────────────────────────────────────────────────
export function GameBoardScreen({ config, lang, boardStyle, initialSnapshot, onBack, curtainPair = false, disableSavedGamePersistence = false, magicSwitchTimeScale = 1, magicSwitchFreezeAngle = null, magicSwitchDebugGeometry = false }: Props) {
  const magicSwitchTestScreenIdRef = useRef<number | null>(null);
  if (MAGIC_SWITCH_TIMING_ENABLED && magicSwitchTestScreenIdRef.current === null) {
    magicSwitchTestScreenIdRef.current = ++magicSwitchTestScreenSequence;
  }
  const magicSwitchTestRenderCountRef = useRef(0);
  if (MAGIC_SWITCH_TIMING_ENABLED) magicSwitchTestRenderCountRef.current += 1;
  // Resolved once per match: Magic Mode OFF → every flag false (identical to
  // before); Magic Mode ON without a stored selection (old saves) → all three.
  const magicTools = useMemo(
    () => resolveMagicTools(config.magicMode, config.magicTools),
    [config.magicMode, config.magicTools],
  );
  const playerSlots = useMemo(
    () => E.resolvePlayerSlots(config.players, config.humanColor, config.excludedColor),
    [config.players, config.humanColor, config.excludedColor],
  );
  const [initialMatch] = useState(() => {
    const normalizedState = initialSnapshot?.game
      ? E.normalizeGameState(initialSnapshot.game, playerSlots)
      : E.createGame(config.players, config.rule === 'quick' ? 2 : 4, playerSlots);
    const normalized = config.magicMode && magicTools.spider
      ? normalizedState
      : (() => {
          if (!normalizedState.silkRestriction) return normalizedState;
          const withoutSilk = { ...normalizedState };
          delete withoutSilk.silkRestriction;
          return withoutSilk;
        })();
    if (!config.magicMode) return { game: normalized, spider: null };
    const savedSpider = magicTools.spider && isValidMagicSpiderPlacement(initialSnapshot?.magicSpider)
      ? initialSnapshot.magicSpider : undefined;
    // For a restore, preserve existing tools and reserve the chosen Spider cell
    // before missing tools are repaired. New matches choose after tool setup.
    const restoredSpider = initialSnapshot && magicTools.spider
      ? chooseMagicSpiderPlacement({
          ...normalized,
          magicDice: magicTools.dice ? normalized.magicDice : undefined,
          magicGate: magicTools.gate ? normalized.magicGate : undefined,
          magicSwitch: magicTools.switch ? normalized.magicSwitch : undefined,
        }, true, savedSpider)
      : null;
    const game = setupMagicTools(normalized, magicTools, !initialSnapshot?.game, restoredSpider?.cell);
    const spider = restoredSpider ?? (magicTools.spider ? chooseMagicSpiderPlacement(game, false) : null);
    return { game, spider };
  });
  const [game, setGame]             = useState<E.GameState>(() => initialMatch.game);
  const [spider, setSpider] = useState<MagicSpiderPlacement | null>(() => initialMatch.spider);
  const spiderCell = spider?.cell ?? null;
  const spiderNeighbors = useMemo(() => spiderCell ? spiderTrackNeighbors(spiderCell) : null, [spiderCell]);
  const [rolling, setRolling]       = useState(false);
  const [animDice, setAnimDice]     = useState(() => initialSnapshot?.game.dice || 1);
  const [justLanded, setJustLanded] = useState(false);
  const [lastDice, setLastDice]     = useState<number[]>(() => initialSnapshot?.lastDice ?? [0, 0, 0, 0]);
  // Speed sliders (0–100, continuous — see lib/anim-speed). A pre-slider save
  // carrying the retired animSpeed mode migrates it here; no save → defaults,
  // which sit slightly faster than the old Normal preset.
  const [diceSpeed, setDiceSpeed] = useState(() => resolveSpeedSlider(initialSnapshot?.speedDice, initialSnapshot?.animSpeed));
  const [pawnSpeed, setPawnSpeed] = useState(() => resolveSpeedSlider(initialSnapshot?.speedPawns, initialSnapshot?.animSpeed));
  const [showSettings, setShowSettings] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [restartKey, setRestartKey] = useState(0);
  // ── Background pause (T1-01) ────────────────────────────────────────────────
  // True while the document is hidden. The five turn-driving effects below
  // (auto-pass, AI roll, AI move, auto-move, idle reminder) early-return while
  // this is set, so a backgrounded match cannot keep resolving turns, playing
  // commentary or buzzing the phone. It gates the *scheduling of a new turn*
  // only: an animation already in flight when the app is hidden is left to
  // finish on its own (aborting one is exactly what would wedge `isAnimating`
  // / `rolling`), and on return every effect simply re-arms from current state —
  // each one re-checks phase/movable/winner before doing anything, so nothing
  // is skipped and nothing fires twice.
  const [appHidden, setAppHidden] = useState(false);
  // Which player's voice line is currently audible, and whether it is a primary
  // line or a reply — drives the speaking aura on that player's corner panel.
  // Managed by voice-line-manager.
  const [speaking, setSpeaking] = useState<SpeakingState>(null);
  // ── Capture speaking pulse (board pieces) ──────────────────────────────────
  // The corner SpeakingAura consumes `{ player, kind }` from the speaking
  // broadcast; the board pieces need the same broadcast plus *which* pawn is
  // speaking, so the capture call site passes the captor's/victim's piece
  // index through VoiceLineContext (`piece` / `replyPiece`) and the manager
  // echoes it back on `SpeakingState`. While the الأكل line is audible this
  // targets the captor's pawn (kind 'primary'); while the رد الأكل reply is
  // audible it targets the victim's pawn (kind 'reply', event 'الأكل') — the
  // event field keeps a capture reply distinct from an exit reply. Memoized on
  // the speaking state object (identity-stable between broadcasts) so it never
  // defeats BoardSVG's memo during unrelated re-renders.
  const captureSpeakPulse = useMemo<CaptureSpeakPulseTarget | null>(() => (
    speaking && speaking.event === 'الأكل' && speaking.piece !== undefined
      ? { player: speaking.player, index: speaking.piece, kind: speaking.kind }
      : null
  ), [speaking]);
  const rollTimers = useRef<NodeJS.Timeout[]>([]);
  const rollSequenceRef = useRef(0);
  const rollingRef = useRef(false);
  const moveRecoveryTimer = useRef<NodeJS.Timeout | null>(null);
  const moveSequenceRef = useRef(0);
  // Sequence token for a Switch landing that must wait for a gate arrival.
  const pendingSwitchArrivalRef = useRef<number | null>(null);
  // How the most recently started move resolves. Recorded by triggerMove so
  // the Neon exit-modal pause (below) can re-apply the exact same resolution
  // when the modal closes — the in-flight commit is invalidated while the
  // board is paused, so without this the move would never complete.
  const moveCommitRef = useRef<{
    commit: () => void;
    state: E.GameState;
    captured: { pid: string; player: number; index: number } | null;
    /** Gate teleports are already fully decided before their hop animation. */
    teleported: boolean;
    /** Double-canon capture: resume must resolve it the shotgun way (instant
     *  commit, victim hidden-jumped to its yard) instead of a defeat arc. */
    shotgun?: boolean;
    /** Magic gate teleport only: the live stage, for a recovered sequence. */
    teleport?: {
      moverPid: string;
      arrivalX: number;
      arrivalY: number;
      gateX: number;
      gateY: number;
    };
  } | null>(null);

  // ── Match stats (additive, local to this screen) — feeds VictoryScreen ────
  // Tracked here rather than in ludo-engine.ts so the pure engine stays
  // untouched. moveCount/captureCounts increment exactly once per real move,
  // at the single spot in triggerMove where a move is first resolved
  // (covers both the zero-step-commit and onLastHop-deferred-commit paths).
  const [moveCount, setMoveCount] = useState(() => initialSnapshot?.stats.moveCount ?? 0);
  const [captureCounts, setCaptureCounts] = useState<number[]>(() => initialSnapshot?.stats.captureCounts ?? [0, 0, 0, 0]);
  const [matchDurationMs, setMatchDurationMs] = useState(() => initialSnapshot?.stats.matchDurationMs ?? 0);
  const matchStartRef = useRef(Date.now() - (initialSnapshot?.stats.matchDurationMs ?? 0));
  const dangerPiecesRef = useRef<DangerSet>(new Set());
  // التهديد pairs currently on the board (attacker>target), diffed against after
  // every move resolves so only *new* threats fire the التهديد voice event and
  // only *resolved* pairs fire the الهروب one — a threat that simply persists
  // across a move never re-fires either way. Kept as pairs (not signatures) so
  // both halves of the diff know which pieces they are talking about.
  const threatPairsRef = useRef<readonly E.ThreatPair[]>([]);
  const captureStreakRef = useRef<CaptureStreak>(null);

  // ── Animation queue state (owned here, threaded down to BoardSVG) ─────────
  const [isAnimating,   setIsAnimating]   = useState(false);
  const [pieceAnims,    setPieceAnims]    = useState<Record<string, PieceAnim>>({});
  // Two visual-only commits (start/end), never a per-frame React state write.
  // This record is deliberately absent from GameState and saved snapshots.
  const [spiderPounce, setSpiderPounce] = useState<SpiderPounceEvent | null>(null);
  // A teleported Spider prey is logically in its yard immediately, but this
  // visual-only hold keeps it at the exit through the existing arrival beat.
  const [spiderArrivalHold, setSpiderArrivalHold] = useState<SpiderPounceEvent | null>(null);
  // Teleport-specific visual lifecycle. It survives the Neon pause's movement
  // sequence invalidation, but is replaced on a new move so old callbacks can
  // never resume or clear a newer Spider arrival.
  const spiderTeleportPhaseRef = useRef<{ id: number; phase: SpiderTeleportPhase } | null>(null);
  const spiderTeleportResumeIdRef = useRef<number | null>(null);
  const spiderPounceFallbackRef = useRef<number | null>(null);
  const spiderPounceRunRef = useRef<{ id: number; started: boolean } | null>(null);
  // Track the run synchronously so a late event from an older pawn cannot
  // re-arm or clear the watchdog belonging to a newer arrival.
  if (spiderPounce) {
    if (spiderPounceRunRef.current?.id !== spiderPounce.id) {
      spiderPounceRunRef.current = { id: spiderPounce.id, started: false };
    }
  } else {
    spiderPounceRunRef.current = null;
  }
  const completeSpiderPounce = useCallback((id: number) => {
    if (spiderTeleportPhaseRef.current?.id === id
      && spiderTeleportPhaseRef.current.phase === 'attacking') {
      spiderTeleportPhaseRef.current.phase = 'complete';
    }
    setSpiderPounce(current => current?.id === id ? null : current);
  }, []);
  const clearSpiderPounceFallback = useCallback(() => {
    const fallback = spiderPounceFallbackRef.current;
    if (fallback !== null) {
      window.clearTimeout(fallback);
      spiderPounceFallbackRef.current = null;
    }
  }, []);
  const armSpiderPounceFallback = useCallback((id: number, delay: number) => {
    clearSpiderPounceFallback();
    spiderPounceFallbackRef.current = window.setTimeout(() => {
      spiderPounceFallbackRef.current = null;
      completeSpiderPounce(id);
    }, delay);
  }, [clearSpiderPounceFallback, completeSpiderPounce]);
  const startSpiderPounce = useCallback((id: number) => {
    const run = spiderPounceRunRef.current;
    if (!run || run.id !== id || run.started) return;
    run.started = true;
    // The compositor can deliver the first frame late on a busy device. Start
    // the normal watchdog from the actual animationstart, not from DOM mount.
    armSpiderPounceFallback(id, MAGIC_SPIDER_POUNCE_MS + 120);
    if (!spiderSoundAllowedRef.current) return;
    // Schedule from the CSS animationstart on the shared Web Audio clock, not
    // with wall-clock timers. The pounce WAV's peak is 38.6 ms after its onset;
    // the bite peak is 8.3 ms after onset. Those offsets place both impacts on
    // the accepted 36% grip and 70% bite/break keyframes despite timer jitter.
    playMagicSpiderPounce((MAGIC_SPIDER_POUNCE_MS * 0.36 - 38.6) / 1000);
    playMagicSpiderBite((MAGIC_SPIDER_POUNCE_MS * 0.70 - 8.3) / 1000);
  }, [armSpiderPounceFallback]);
  // One in-flight Switch landing request. The overlay owns phase timing; the
  // target pawn is addressed through refs so phase changes never re-render this screen.
  const [magicSwitchLanding, setMagicSwitchLanding] = useState<MagicSwitchLanding | null>(null);
  const activeSwitchLandingRef = useRef<MagicSwitchLanding | null>(null);
  const switchEffectControllerRef = useRef<MagicSwitchLandingFXHandle | null>(null);
  const switchOrbitBackLayerRef = useRef<SVGGElement | null>(null);
  const switchPawnPhaseControllersRef = useRef(new Map<string, MagicSwitchPhaseHandler>());
  // Step 4 — one lift write-channel per pawn, for the swap choreography.
  const switchSwapLiftRef = useRef(new Map<string, MagicSwitchPawnLift>());
  const switchMarkerHandoffRef = useRef<MagicSwitchMarkerHandoffHandle | null>(null);
  const pendingSwitchEffectStartRef = useRef<{
    id: number;
    pid: string;
    timeScale: number;
    freezeAngle: MagicSwitchFreezeAngle | null;
  } | null>(null);
  const magicSwitchEffectTimeScale = MAGIC_SWITCH_TIMING_ENABLED && Number.isFinite(magicSwitchTimeScale)
    ? Math.max(0.1, Math.min(1, magicSwitchTimeScale))
    : 1;
  const magicSwitchEffectFreezeAngle: MagicSwitchFreezeAngle | null = MAGIC_SWITCH_TIMING_ENABLED
    && (magicSwitchFreezeAngle === 0 || magicSwitchFreezeAngle === 90
      || magicSwitchFreezeAngle === 180 || magicSwitchFreezeAngle === 270)
    ? magicSwitchFreezeAngle
    : null;
  const magicSwitchEffectTimeScaleRef = useRef(magicSwitchEffectTimeScale);
  const magicSwitchEffectFreezeAngleRef = useRef<MagicSwitchFreezeAngle | null>(magicSwitchEffectFreezeAngle);
  magicSwitchEffectTimeScaleRef.current = magicSwitchEffectTimeScale;
  magicSwitchEffectFreezeAngleRef.current = magicSwitchEffectFreezeAngle;
  const onSwitchPawnPhaseController = useCallback((pid: string, handler: MagicSwitchPhaseHandler | null) => {
    if (handler) switchPawnPhaseControllersRef.current.set(pid, handler);
    else switchPawnPhaseControllersRef.current.delete(pid);
  }, []);
  const onSwitchSwapLift = useCallback((pid: string, lift: MagicSwitchPawnLift | null) => {
    if (lift) switchSwapLiftRef.current.set(pid, lift);
    else switchSwapLiftRef.current.delete(pid);
  }, []);
  /** The swap FX's entry point into a pawn: one Motion write, zero renders. */
  const liftPawnForSwap = useCallback<MagicSwitchSwapLift>((pid, y, scale, durationMs, ease) => {
    switchSwapLiftRef.current.get(pid)?.(y, scale, durationMs, ease);
  }, []);
  const onSwitchMarkerHandoffController = useCallback((handle: MagicSwitchMarkerHandoffHandle | null) => {
    switchMarkerHandoffRef.current = handle;
  }, []);
  const setSwitchMarkerArrowOpacity = useCallback((opacity: number, durationMs: number, easing: string) => {
    switchMarkerHandoffRef.current?.setArrowOpacity(opacity, durationMs, easing);
  }, []);
  const onSwitchEffectController = useCallback((handle: MagicSwitchLandingFXHandle | null) => {
    switchEffectControllerRef.current = handle;
    if (!handle && activeSwitchLandingRef.current) stopMagicSwitchFloat();
    if (!handle) return;
    const pending = pendingSwitchEffectStartRef.current;
    if (pending) {
      pendingSwitchEffectStartRef.current = null;
      if (activeSwitchLandingRef.current?.id === pending.id) {
        emitMagicSwitchTiming('effect-controller-ready', pending.id, { pid: pending.pid, timeScale: pending.timeScale, screenInstance: magicSwitchTestScreenIdRef.current });
        emitMagicSwitchTiming('effect-start', pending.id, { pid: pending.pid, timeScale: pending.timeScale, source: 'pending', screenInstance: magicSwitchTestScreenIdRef.current });
        handle.start(pending.id, pending.pid, pending.timeScale, pending.freezeAngle);
      }
    }
  }, []);
  const onSwitchLandingPhase = useCallback((
    phase: MagicSwitchLandingPhase,
    profile: MagicSwitchLandingProfile,
    timeScale: number,
  ) => {
    const active = activeSwitchLandingRef.current;
    if (!active) return;
    const renderCountBeforePhase = magicSwitchTestRenderCountRef.current;
    switchPawnPhaseControllersRef.current.get(active.pid)?.(phase, profile, timeScale);
    if (phase === 'enter' && switchSoundAllowedRef.current && document.visibilityState !== 'hidden') {
      const [player, index] = active.pid.split(':').map(Number);
      const latest = gameRef.current;
      if (latest.winner === null && latest.pieces.some(p => p.player === player && p.index === index)
        && getEligibleSwitchPawns(latest.pieces, player, latest.silkRestriction?.pawnId).length > 0) {
        startMagicSwitchFloat();
      }
    }
    if (MAGIC_SWITCH_TIMING_ENABLED && phase !== 'idle') {
      // The pawn's phase handler is reached through a ref, not parent state.
      // Two-frame test-only sampling separates a child Motion/paint update from
      // any unrelated GameBoardScreen commits during the same effect window.
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        const renderCountAfterPhase = magicSwitchTestRenderCountRef.current;
        emitMagicSwitchTiming('phase-render-audit', active.id, {
          phase,
          renderCountBefore: renderCountBeforePhase,
          renderCountAfter: renderCountAfterPhase,
          renderCountDelta: renderCountAfterPhase - renderCountBeforePhase,
          screenInstance: magicSwitchTestScreenIdRef.current,
        });
      }));
    }
  }, []);
  const beginMagicSwitchLanding = useCallback((
    id: number,
    pid: string,
    position: readonly [number, number],
  ) => {
    const active = activeSwitchLandingRef.current;
    if (active?.id === id && active.pid === pid) {
      emitMagicSwitchTiming('effect-start-deduped', id, { pid, screenInstance: magicSwitchTestScreenIdRef.current });
      return;
    }
    const handle = switchEffectControllerRef.current;
    emitMagicSwitchTiming('effect-start-request', id, { pid, controllerReady: !!handle, screenInstance: magicSwitchTestScreenIdRef.current });
    const timeScale = magicSwitchEffectTimeScaleRef.current;
    const freezeAngle = magicSwitchEffectFreezeAngleRef.current;
    // Cancel the previous run while its owner is still current so that its idle
    // phase restores the correct pawn before the next landing takes ownership.
    if (active && active.id !== id) {
      stopMagicSwitchFloat();
      if (handle) handle.cancel();
      else {
        activeSwitchLandingRef.current = null;
        setMagicSwitchLanding(current => current?.id === active.id ? null : current);
      }
    }
    activeSwitchLandingRef.current = { id, pid, position };
    // The swap needs the roll that produced THIS landing; doMove has already
    // cleared state.dice by now, so it is handed over with the landing.
    switchLandingDiceRef.current = switchLandingForMoveDiceRef.current;
    // Test builds can pin the roll the TURN RULE evaluates, so the extra-turn
    // path is provable without waiting for luck. Production: always false.
    if (MAGIC_SWITCH_TIMING_ENABLED) {
      const pinned = (window as unknown as { __magicTurnDice?: unknown }).__magicTurnDice;
      if (typeof pinned === 'number' && pinned >= 1 && pinned <= 6) {
        switchLandingDiceRef.current = pinned;
      }
    }
    setMagicSwitchLanding({ id, pid, position });
    pendingSwitchEffectStartRef.current = null;
    // The board-level controller is pre-mounted in Magic Mode. Starting it in
    // this callback avoids waiting for a phase render or a lazy overlay mount.
    if (handle) {
      emitMagicSwitchTiming('effect-start', id, { pid, timeScale, source: 'imperative', screenInstance: magicSwitchTestScreenIdRef.current });
      handle.start(id, pid, timeScale, freezeAngle);
    } else {
      emitMagicSwitchTiming('effect-start-pending', id, { pid, timeScale, screenInstance: magicSwitchTestScreenIdRef.current });
      pendingSwitchEffectStartRef.current = { id, pid, timeScale, freezeAngle };
    }
  }, []);
  // ── Magic Switch step 3 — the hold-phase choice ───────────────────────────
  // Phase/timing tuning for the selection (fixture-scaled as one coherent set;
  // a production build has timeScale = 1 and takes the identical code path).
  const switchSelectionRef = useRef({
    activeId: 0,
    targets: [] as readonly { pid: string; player: number; index: number; x: number; y: number; cell: readonly [number, number] }[],
    selectedPid: null as string | null,
    lastSource: '' as string,
    moverPlayer: 0,
    moverIndex: 0,
    moverPid: '',
  });
  const selectionChosenRef = useRef<string | null>(null);
  const switchTargetLayerRef = useRef<MagicSwitchTargetLayerHandle | null>(null);
  // The inner board box: the HTML tap layer measures itself against this, so
  // hit buttons stay glued to the pawns through every resize/rotation.
  const switchBoardRef = useRef<HTMLDivElement | null>(null);
  const selectionParityRef = useRef(true);

  // ── Step 4 — the swap run ────────────────────────────────────────────────
  // One boolean of React state owns "a swap is on screen". It gates the mover
  // lock and the swap FX layer, and it is cleared on EVERY exit path (done,
  // cancel, supersede, unmount), so the board can never stay busy. The run's
  // data lives in a ref: starting/ending a swap re-renders once each, and the
  // per-frame choreography inside the FX layer never re-renders at all.
  const [switchSwapActive, setSwitchSwapActive] = useState(false);
  const switchSwapActiveRef = useRef(false);
  const switchSwapFxRef = useRef<MagicSwitchSwapFXHandle | null>(null);
  const onSwitchSwapFx = useCallback((handle: MagicSwitchSwapFXHandle | null) => {
    switchSwapFxRef.current = handle;
    if (!handle) stopMagicSwitchFloat();
  }, []);
  const switchSwapRunRef = useRef<{ id: number; moverPid: string; targetPid: string; dice: number } | null>(null);
  const pendingSwapKickRef = useRef<number | null>(null);
  /** The roll that produced the landing currently in flight (0 when unknown). */
  const switchLandingDiceRef = useRef(0);
  /** Set by the move pipeline immediately before the landing starts. */
  const switchLandingForMoveDiceRef = useRef(0);
  /** The rings of the last closed selection, kept ONLY to fade them out during
   *  the swap. Cleared the moment the swap ends, so nothing lingers. */
  const [switchFadingTargets, setSwitchFadingTargets] = useState<readonly MagicSwitchSelectionTarget[]>(NO_SWITCH_TARGETS);
  /** Where each swap run's flash is centred, in board units. */
  const switchSwapCentreRef = useRef<readonly [number, number]>([7.5, 7.5]);
  const setSwapActive = useCallback((active: boolean) => {
    if (switchSwapActiveRef.current === active) return;
    switchSwapActiveRef.current = active;
    setSwitchSwapActive(active);
  }, []);

  // The chosen target lives ONLY in `switchSelectionRef` (selectedPid) and in
  // the resolved promise — never in saved state, never in React state. That is
  // what keeps the whole selection at exactly one commit to open and one to
  // close. Step 4 reads switchSelectionRef.current at landing completion.

  const chooseSwitchTarget = useCallback((pid: string, source: string) => {
    const accepted = decideMagicSwitchSelection(pid, source);
    if (!accepted) return;
    const snapshot = switchSelectionRef.current;
    snapshot.selectedPid = pid;
    snapshot.lastSource = source;
    selectionChosenRef.current = pid;
    switchTargetLayerRef.current?.confirm(pid);
  }, []);

  const handleSwitchTargetChoose = useCallback((pid: string) => {
    emitSelectionTiming('tap', { pid });
    chooseSwitchTarget(pid, 'human');
  }, [chooseSwitchTarget]);

  const requestSwitchHoldChoice = useCallback(async (): Promise<string | null> => {
    const active = activeSwitchLandingRef.current;
    if (!active) return null;
    const latest = gameRef.current;
    const [moverPlayer, moverIndex] = active.pid.split(':').map(Number);
    const mover = latest.pieces.find(p => p.player === moverPlayer && p.index === moverIndex) ?? null;
    if (!mover) {
      // The mover is not on the committed board (defensive: a superseded or
      // restored landing). Nothing can be chosen — never block the turn.
      emitSelectionTiming('mover-missing', { activeId: active.id, pid: active.pid });
      return null;
    }
    const eligible = getEligibleSwitchPawns(latest.pieces, moverPlayer, latest.silkRestriction?.pawnId);
    const parity = auditSwitchSelectionParity(latest.pieces, moverPlayer);
    selectionParityRef.current = parity.ok;
    emitSelectionTiming('parity', { ok: parity.ok, expected: parity.expected, actual: parity.actual });

    const speed = safeSelectionTimeScale(magicSwitchEffectTimeScaleRef.current);
    const targets = eligible.map(pawn => {
      // Pass the REAL piece object, never a copy: getPieceXY derives a stack's
      // rank with an identity comparison (`stack.findIndex(p => p === piece)`),
      // so a copy always ranks 0 — which drew a same-cell pair on top of each
      // other (both at the rank-0 offset) instead of side by side.
      const live = latest.pieces.find(p => p.player === pawn.player && p.index === pawn.index);
      const rendered = getPieceXY(
        live ?? { player: pawn.player, index: pawn.index, relPos: pawn.relPos },
        latest.pieces,
      );
      return Object.freeze({
        pid: pawn.pid,
        player: pawn.player,
        index: pawn.index,
        x: rendered[0],
        y: rendered[1],
        cell: pawn.cell,
      });
    });
    switchSelectionRef.current = {
      activeId: eligible.length === 0 ? 0 : active.id,
      targets,
      selectedPid: null,
      lastSource: '',
      moverPlayer,
      moverIndex,
      moverPid: active.pid,
    };
    selectionChosenRef.current = null;
    // A landing with nothing to swap with must not commit at all: it never
    // opens a session, never mounts a highlight and never shows a tap target.
    // The FX exits through its ordinary path, exactly as before Step 3.
    if (eligible.length === 0) {
      emitSelectionTiming('no-target', { activeId: active.id });
      return null;
    }

    // Only a human may tap; a computer landing picks itself.
    const humanChoice = isHumanTurnRef.current && eligible.length > 1;
    const sessionId = beginMagicSwitchSelection({ moverPlayer, moverIndex, humanChoice, targets });
    const choice = awaitMagicSwitchChoice();
    if (eligible.length === 1) {
      // Single legal target: highlight, hold a readable beat, then take it.
      scheduleSelectionTimer(
        scaleSelectionMs(MAGIC_SWITCH_SELECTION_CONFIG.singleTargetMs, speed),
        () => chooseSwitchTarget(eligible[0].pid, 'single-target'),
        sessionId,
      );
    } else if (!isHumanTurnRef.current) {
      // Computer turn: a natural beat with the ring orbiting, then the pick.
      scheduleSelectionTimer(
        scaleSelectionMs(MAGIC_SWITCH_SELECTION_CONFIG.computerBeatMs, speed),
        () => {
          const pick = chooseComputerSwitchPawn(mover, eligible);
          if (pick) chooseSwitchTarget(pick.pid, 'computer');
          else completeMagicSwitchSelectionAsNone();
        },
        sessionId,
      );
    } else {
      emitSelectionTiming('awaiting-human', { activeId: active.id, count: eligible.length });
    }
    // Idle failsafe for every case that can wait indefinitely (a human who
    // never taps, or a paused computer beat). Random, never the fixed first.
    scheduleSelectionTimer(
      scaleSelectionMs(MAGIC_SWITCH_SELECTION_CONFIG.failsafeMs, speed),
      () => {
        const pick = pickRandomSwitchPawn(eligible);
        if (pick) chooseSwitchTarget(pick.pid, 'failsafe');
        else completeMagicSwitchSelectionAsNone();
      },
      sessionId,
    );

    const pid = await choice;
    endMagicSwitchSelection();
    emitSelectionTiming('choice-consumed', {
      activeId: active.id,
      pid,
      selected: switchSelectionRef.current.selectedPid,
      source: switchSelectionRef.current.lastSource,
    });
    return pid;
  }, [chooseSwitchTarget]);

  /**
   * Step 4 — one swap, one commit.
   *
   * The final state is resolved FIRST (swap + capture + turn, by the pure
   * resolver), then committed exactly once at the flash peak of the swap
   * choreography. Nothing else in the turn changes: this is the same "one
   * final state, visuals over it" pattern the magic post-move uses, which is
   * why a save/leave mid-animation restores straight to the final state.
   *
   * If the swap cannot be represented (a pawn vanished, an unrepresentable
   * destination) we commit nothing and the turn simply continues — no stuck
   * lock, no half-applied board.
   */
  const commitMagicSwitchSwap = useCallback((runId: number) => {
    const run = switchSwapRunRef.current;
    if (!run || run.id !== runId) return;
    stopMagicSwitchFloat();
    const resolution = resolveMagicSwitchSwap(
      gameRef.current,
      run.moverPid,
      run.targetPid,
      run.dice,
    );
    if (!resolution) {
      emitMagicSwitchTiming('swap-unresolved', runId, { mover: run.moverPid, target: run.targetPid });
      return;
    }
    // THE single commit of the swap. The Switch tile relocates in this same
    // commit (never a second one), chosen from the post-swap pieces so that
    // both swapped pawns' old and new cells are excluded. No legal cell (not
    // reachable on a real board) keeps the tile where it is.
    const previousSwitch = resolution.state.magicSwitch;
    const relocatedSwitch = previousSwitch
      ? relocateMagicSwitchAfterSwap(resolution.state, previousSwitch.cell, Math.random, spiderCell ?? undefined)
      : null;
    const committed = relocatedSwitch
      ? { ...resolution.state, magicSwitch: relocatedSwitch }
      : resolution.state;
    setGame(committed);
    gameRef.current = committed;
    if (switchSoundAllowedRef.current && committed.winner === null && document.visibilityState !== 'hidden') {
      playMagicSwitchExchange();
    }
    emitMagicSwitchTiming('swap-commit', runId, {
      mover: run.moverPid,
      target: run.targetPid,
      captured: resolution.capturedPids,
      extraTurn: resolution.extraTurn,
      forfeited: resolution.forfeited,
      landingDice: run.dice,
    });
    // The captured pawn(s) fly home with the existing defeat arc. This is the
    // ordinary capture dressing, reused — not a second capture system.
    if (resolution.capturedPids.length > 0) {
      setPieceAnims(prev => {
        const next = { ...prev };
        for (const pid of resolution.capturedPids) {
          const [player, index] = pid.split(':').map(Number);
          next[pid] = {
            steps: 'defeat',
            onArrival: () => {
              setHomeImpact({ player, index, id: Date.now() });
              setTimeout(() => setHomeImpact(null), 750);
            },
          };
        }
        return next;
      });
    }
  }, [spiderCell]);

  const finishMagicSwitchSwap = useCallback((runId: number) => {
    const run = switchSwapRunRef.current;
    if (run && run.id === runId) {
      stopMagicSwitchFloat();
      switchSwapRunRef.current = null;
    }
    // Clearing these is what releases the mover lock and drops the faded
    // rings; it runs on every exit path (natural end, cancel, supersede,
    // unmount).
    setSwapActive(false);
    setSwitchFadingTargets(NO_SWITCH_TARGETS);
    emitMagicSwitchTiming('swap-done', runId, {});
  }, [setSwapActive]);

  const startMagicSwitchSwap = useCallback((landingId: number, moverPid: string, targetPid: string, dice: number) => {
    if (pendingSwapKickRef.current !== null) {
      window.cancelAnimationFrame(pendingSwapKickRef.current);
      pendingSwapKickRef.current = null;
    }
    const latest = gameRef.current;
    const [moverPlayer, moverIndex] = moverPid.split(':').map(Number);
    const [targetPlayer, targetIndex] = targetPid.split(':').map(Number);
    const mover = latest.pieces.find(p => p.player === moverPlayer && p.index === moverIndex);
    const target = latest.pieces.find(p => p.player === targetPlayer && p.index === targetIndex);
    if (!mover || !target) {
      stopMagicSwitchFloat();
      emitMagicSwitchTiming('swap-skipped', landingId, { reason: 'pawn-missing' });
      return;
    }
    const moverXY = getPieceXY(mover, latest.pieces);
    const targetXY = getPieceXY(target, latest.pieces);
    const runId = landingId;
    switchSwapRunRef.current = { id: runId, moverPid, targetPid, dice };
    switchSwapCentreRef.current = [
      (moverXY[0] + targetXY[0]) / 2,
      (moverXY[1] + targetXY[1]) / 2,
    ];
    // Keep this landing's rings on screen for the swap, so the field fades out
    // with the exchange instead of blinking away when the choice resolved.
    setSwitchFadingTargets(switchSelectionRef.current.targets);
    setSwapActive(true);
    emitMagicSwitchTiming('swap-start', runId, {
      mover: moverPid,
      target: targetPid,
      timeScale: magicSwitchEffectTimeScaleRef.current,
      screenInstance: magicSwitchTestScreenIdRef.current,
    });
    // The FX layer mounts with `switchSwapActive`, so its ref is NOT populated
    // in this same tick (the state update has not committed yet). Starting is
    // therefore deferred by one frame: by then the layer exists and the whole
    // choreography plays. Waiting a frame costs nothing and keeps the commit
    // exactly where it belongs — at the flash peak.
    const kick = (attempt: number) => {
      const handle = switchSwapFxRef.current;
      if (handle) {
        handle.start(
          { id: runId, moverPid, targetPid, centre: switchSwapCentreRef.current },
          magicSwitchEffectTimeScaleRef.current,
        );
        return;
      }
      if (attempt >= 12) {
        // Defensive: without the FX layer the swap must still resolve exactly
        // once, or the turn would hang on a lock nobody clears.
        commitMagicSwitchSwap(runId);
        finishMagicSwitchSwap(runId);
        return;
      }
      pendingSwapKickRef.current = window.requestAnimationFrame(() => kick(attempt + 1));
    };
    kick(0);
  }, [commitMagicSwitchSwap, finishMagicSwitchSwap, setSwapActive]);
  const startMagicSwitchSwapRef = useRef(startMagicSwitchSwap);
  startMagicSwitchSwapRef.current = startMagicSwitchSwap;

  const finishMagicSwitchLanding = useCallback((id: number) => {
    emitMagicSwitchTiming('effect-parent-done', id, {
      activeId: activeSwitchLandingRef.current?.id,
      activePid: activeSwitchLandingRef.current?.pid,
      pendingPid: pendingSwitchEffectStartRef.current?.pid,
      screenInstance: magicSwitchTestScreenIdRef.current,
    });
    if (pendingSwitchEffectStartRef.current?.id === id) pendingSwitchEffectStartRef.current = null;
    if (activeSwitchLandingRef.current?.id === id) activeSwitchLandingRef.current = null;
    setMagicSwitchLanding(current => current?.id === id ? null : current);
    // Step 3 cleanup: the session must never outlive its landing. The chosen
    // target stays readable in switchSelectionRef so Step 4 can perform the
    // swap below.
    endMagicSwitchSelection();
    const selectionFor = switchSelectionRef.current;
    const chosen = selectionFor.activeId === id ? selectionFor.selectedPid : null;
    const source = selectionFor.activeId === id ? selectionFor.lastSource : null;
    emitSelectionTiming('landing-complete', { id, chosen, source });
    // Step 4 — the swap. A landing with no choice (or a session that was
    // aborted/superseded) simply ends here, exactly as before Step 4.
    if (chosen) {
      startMagicSwitchSwap(
        id,
        selectionFor.moverPid,
        chosen,
        switchLandingDiceRef.current,
      );
    } else if (!activeSwitchLandingRef.current) {
      stopMagicSwitchFloat();
    }
  }, []);

  const [shockwave,     setShockwave]     = useState<ShockwaveEvent | null>(null);
  const [homeImpact,    setHomeImpact]    = useState<HomeImpactEvent | null>(null);
  const [homeFinishVFX, setHomeFinishVFX] = useState<ShockwaveEvent | null>(null);
  // ── Double-canon capture beat (lazy overlay; null except mid-capture) ─────
  // `shotgunRun` is the 1320 ms cinematic gun beat PLUS the settled debris,
  // which stays mounted (visually static) after the attacker's final hop
  // lands until `shotgunDebrisFadeFor` — set from the hop's real landing
  // signal in finishMoveVisuals — fades it out and unmounts the overlay.
  // Pure visuals over the pre-computed move outcome: the engine commit still
  // happens at the final hop's landing, exactly as today, and never waits
  // for the debris fade. Every timer below is token/moveSeq-guarded: a
  // pause, restart, recovery or new move increments the token and clears
  // the timer list, so no stale callback can ever fire into a later sequence.
  const [shotgunRun, setShotgunRun] = useState<ShotgunRun | null>(null);
  const [shotgunDebrisFadeFor, setShotgunDebrisFadeFor] = useState<number | null>(null);
  const shotgunTokenRef = useRef(0);
  const shotgunTimersRef = useRef<number[]>([]);
  const clearShotgunTimers = useCallback(() => {
    shotgunTimersRef.current.forEach(id => window.clearTimeout(id));
    shotgunTimersRef.current = [];
  }, []);
  // Drop every shotgun visual + invalidate its callbacks. Called on pause,
  // restart, recovery, a new move and unmount.
  const clearShotgunSequence = useCallback(() => {
    shotgunTokenRef.current += 1;
    clearShotgunTimers();
    // The audio beat is owned by the same sequence: a pause, a new move, a
    // restart, an exit sheet or an unmount retires every scheduled cue with one
    // short fade, so no sound can arrive for a beat the player can no longer see.
    cancelCaptureShotgunSfx();
    setShotgunRun(null);
    setShotgunDebrisFadeFor(null);
    // A pause mid-beat must not strand the victim invisible or frozen: strip
    // both shotgun flags (the commit paths re-apply their own end state
    // afterwards — recovery calls this BEFORE finishMoveVisuals, so its
    // hidden-jump still lands; a pause during the 90ms reveal simply reveals
    // the victim in its yard a beat early, which is its end state anyway).
    setPieceAnims(prev => {
      let next = prev;
      for (const [p, a] of Object.entries(prev)) {
        if (a?.shotgunFrozen || a?.shotgunHidden || a?.shotgunPose) {
          if (next === prev) next = { ...prev };
          next[p] = { ...a, shotgunFrozen: false, shotgunHidden: false, shotgunPose: undefined };
        }
      }
      return next;
    });
  }, [clearShotgunTimers]);
  // Preload the lazy overlay chunk at match start when (and only when) this
  // match selected the shotgun effect — so the beat starts on time, while an
  // Original match never requests the chunk at all.
  useEffect(() => {
    if (config.captureFx !== 'shotgun') return;
    void preloadShotgunFX().catch(() => {});
    // The seven cues (92 KB of WAV) are fetched + decoded away from the capture
    // beat and never from inside a move: the board's own entrance choreography
    // runs while they load. An Original match returns on the first line above,
    // so it performs zero requests, zero decodes and zero audio nodes.
    // Reaching this screen always takes a tap, so the user has normally already
    // activated audio; loading on the next frame then keeps the fetch out of the
    // input handler. Only a genuinely cold start waits for a gesture (with a
    // bounded idle fallback). Decoding is what needs the unlocked context — the
    // preload never creates or resumes one beyond what the other WAV cues do.
    let armed = false;
    let raf = 0;
    let idle = 0;
    const load = () => {
      if (armed) return;
      armed = true;
      disarm();
      preloadCaptureShotgunSfx();
    };
    const onGesture = () => { raf = requestAnimationFrame(load); };
    function disarm() {
      window.clearTimeout(idle);
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    }
    const activation = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    if (activation?.hasBeenActive) {
      raf = requestAnimationFrame(load);
    } else {
      idle = window.setTimeout(load, 2000);
      window.addEventListener('pointerdown', onGesture, { passive: true });
      window.addEventListener('keydown', onGesture);
    }
    return disarm;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Audio gate for the beat: the same contract the gate/spider/switch cues use.
  // Only the Neon theme pauses the board under the exit sheet — the other four
  // keep animating — so the AUDIO owns its own stop here rather than assuming
  // the visuals were halted. Read through a ref so the move callbacks see it live.
  const shotgunSoundAllowed = config.captureFx === 'shotgun'
    && !showExitConfirm && !showSettings && !appHidden && game.winner === null;
  const shotgunSoundAllowedRef = useRef(shotgunSoundAllowed);
  shotgunSoundAllowedRef.current = shotgunSoundAllowed;
  useEffect(() => {
    if (!shotgunSoundAllowed) cancelCaptureShotgunSfx();
  }, [shotgunSoundAllowed]);
  // Neon-only per-step hop light bursts. They live inside NeonHopBurstLayer's
  // own state (spawned through this ref) so a landed hop step no longer
  // re-renders this screen component — see the component note there. The ref
  // is attached only by the Neon board path in BoardSVG and stays null on the
  // other themes, where spawnHopBurst is never called (exactly as before).
  const hopBurstLayerRef = useRef<NeonHopBurstLayerHandle | null>(null);
  const spawnHopBurst = useCallback((x: number, y: number, neon: string) => {
    hopBurstLayerRef.current?.spawn(x, y, neon);
  }, []);
  // Classic-only per-step dust puffs — a list because a multi-cell move can
  // have several puffs alive at once (each self-removes via onDone).
  const [dustPuffs,     setDustPuffs]     = useState<DustPuffEvent[]>([]);
  const dustPuffIdRef = useRef(0);
  const spawnDustPuff = useCallback((x: number, y: number) => {
    const id = ++dustPuffIdRef.current;
    setDustPuffs(prev => [...prev, { x, y, id }]);
  }, []);
  const removeDustPuff = useCallback((id: number) => {
    setDustPuffs(prev => prev.filter(p => p.id !== id));
  }, []);
  // الهروب relief puffs — one per escaping piece, each self-removing when its
  // single exhale finishes (EscapeReliefMarker). A list because one move can
  // resolve the threats of several pieces at once.
  const [escapeMarkers, setEscapeMarkers] = useState<EscapeMarkerEvent[]>([]);
  const escapeMarkerIdRef = useRef(0);
  const spawnEscapeMarker = useCallback((player: number, index: number) => {
    const id = ++escapeMarkerIdRef.current;
    setEscapeMarkers(prev => [
      // Never stack two puffs on one pawn — a newer escape re-owns the slot.
      ...prev.filter(m => !(m.player === player && m.index === index)),
      { player, index, id },
    ]);
  }, []);
  const removeEscapeMarker = useCallback((id: number) => {
    setEscapeMarkers(prev => prev.filter(m => m.id !== id));
  }, []);
  const clearShockwave = useCallback(() => setShockwave(null), []);
  const clearHomeFinishVFX = useCallback(() => setHomeFinishVFX(null), []);
  // ── Magic gate teleport FX (Magic Mode only) ──────────────────────────────
  // One swallow flash, one arrival flash and the gate's relocation phase.
  // All three are 'idle'/null for every ordinary move, so with Magic Mode OFF
  // (or on a move that never reaches the gate) nothing here is ever set.
  const [gateSwallow, setGateSwallow] = useState<GateSwallowEvent | null>(null);
  const [gateArrival, setGateArrival] = useState<GateArrivalEvent | null>(null);
  const [gatePhase, setGatePhase] = useState<GatePhase>('idle');
  const clearGateSwallow = useCallback(() => setGateSwallow(null), []);
  const clearGateArrival = useCallback(() => setGateArrival(null), []);
  // Teleport stage flags (all false for every ordinary move). `gateFxRef`
  // marks the live swallow/arrival window — it is what saveGameState tests, so
  // a save taken mid-sequence persists the teleport's already-decided final
  // state (see saveGameState). `gateAwaitingArrivalRef` marks the one beat
  // between the swallow and the arrival, during which the gate's fade-out has
  // already begun but the game state is still the pre-move one.
  const gateFxRef = useRef(false);
  const gateAwaitingArrivalRef = useRef(false);

  // ── Magic Mode: magic die reveal (animation only, step 3) ─────────────────
  // Entirely owned by the isolated magic module. With magicMode OFF the hook's
  // trigger is a first-line no-op and no overlay can ever mount. The resolved
  // stub is a deliberate no-op today: the random value is visual-only until the
  // next step gives it meaning.
  // Per-tool switches. A disabled tool is inert everywhere: its GameState field
  // is never placed or restored, it is never rendered/preloaded, and its rules
  // are skipped. With Magic Mode OFF every flag below is false, so the OFF path
  // is byte-for-byte what it was before tool selection existed.
  const magicDiceOn = magicTools.dice;
  const magicGateOn = magicTools.gate;
  const magicSpiderOn = magicTools.spider === true;
  const spiderSoundAllowed = magicSpiderOn && !showExitConfirm && !showSettings && !appHidden && game.winner === null;
  const spiderSoundAllowedRef = useRef(spiderSoundAllowed);
  spiderSoundAllowedRef.current = spiderSoundAllowed;
  // The pawn's animationend is the normal cleanup path. One active-only
  // watchdog releases the class/style if that event is interrupted. The mount
  // failsafe allows a busy compositor to deliver animationstart; that event
  // replaces it with the normal duration + 120 ms watchdog. Only one timer is
  // ever owned, and completion, pause, restart, and unmount all clear it.
  useEffect(() => {
    if (!spiderPounce) {
      clearSpiderPounceFallback();
      return;
    }
    if (!magicSpiderOn) {
      setSpiderPounce(null);
      return;
    }
    const alreadyStarted = spiderPounceRunRef.current?.id === spiderPounce.id
      && spiderPounceRunRef.current.started;
    armSpiderPounceFallback(
      spiderPounce.id,
      alreadyStarted ? MAGIC_SPIDER_POUNCE_MS + 120 : SPIDER_POUNCE_MOUNT_FAILSAFE_MS,
    );
    return clearSpiderPounceFallback;
  }, [spiderPounce, magicSpiderOn, armSpiderPounceFallback, clearSpiderPounceFallback]);

  // Delayed attack cues are run-scoped. A pause, interruption, feature toggle,
  // completed attack, or unmount cancels any not-yet-fired cue and fades any
  // attack audio that is still audible; an old callback cannot survive recovery.
  useEffect(() => {
    if (!spiderPounce) return;
    if (!spiderSoundAllowed) {
      cancelMagicSpiderAttackSfx();
      return;
    }
    return cancelMagicSpiderAttackSfx;
  }, [spiderPounce?.id, spiderSoundAllowed]);

  // ── Spider awareness — visual-only hunting instinct (States B–E) ───────────
  // Event-driven by construction: the ONLY state this feature owns is which
  // adjacent cell the Spider is watching. It changes when a pawn stops on or
  // leaves one of the two detection cells, and nothing here runs on a timer,
  // a frame, a poll or an unrelated board change. With the Spider tool off
  // (which includes every match with Magic Mode off) the effect below returns
  // on its first line, this state stays null forever, and no scan is ever run.
  const [spiderAlertSide, setSpiderAlertSide] = useState<SpiderAlertSide | null>(null);
  // In-memory most-recent-arrival clock for the two cells. Deliberately never
  // part of GameState or a saved snapshot: both counters start at 0, so a
  // loaded save with pawns on both cells resolves deterministically — left
  // (the Spider's resting facing) — until a real arrival re-orders the clock.
  const spiderAlertClockRef = useRef({ left: 0, right: 0, n: 0 });
  // The one transient: a pawn physically leaving a detection cell BEFORE the
  // move commits (state only lands on the final hop, so without this the
  // Spider would keep staring at an emptied cell for a whole hop sequence).
  // Keyed by the exact `pieces` array it was taken from, so it cannot outlive
  // the move that set it: the commit produces a new array and the mask simply
  // stops matching. No timer, no cleanup path, no stale-mask case.
  const spiderAlertMaskRef = useRef<{ side: SpiderAlertSide; pieces: readonly E.Piece[] } | null>(null);
  // Previous detection-cell occupants, for arrival detection (State E clock).
  const spiderAlertPrevRef = useRef<{ left: string[]; right: string[] } | null>(null);

  const applySpiderAlert = useCallback((
    occ: { left: string[]; right: string[] },
    pieces: readonly E.Piece[],
  ) => {
    let left = occ.left.length;
    let right = occ.right.length;
    const mask = spiderAlertMaskRef.current;
    if (mask && mask.pieces === pieces) {
      if (mask.side === 'left') left -= 1;
      else right -= 1;
    }
    // Priority: the most recently ARRIVED side wins (owner-approved rule).
    // Equal clocks can only mean "no arrival recorded yet" (fresh mount with
    // both cells occupied), which resolves to the left cell every time.
    const clock = spiderAlertClockRef.current;
    let side: SpiderAlertSide | null = null;
    if (left > 0 && right > 0) side = clock.left >= clock.right ? 'left' : 'right';
    else if (left > 0) side = 'left';
    else if (right > 0) side = 'right';
    else { clock.left = 0; clock.right = 0; clock.n = 0; }
    setSpiderAlertSide(prev => (prev === side ? prev : side));
  }, []);

  const recomputeSpiderAlert = useCallback(
    (pieces: readonly E.Piece[]) => {
      if (spiderNeighbors) applySpiderAlert(scanSpiderAlertCells(pieces, spiderNeighbors), pieces);
    },
    [applySpiderAlert, spiderNeighbors],
  );

  // Arrival side of the two detection cells. A layout effect so the reaction
  // paints on the exact frame the pawn physically lands (the commit itself
  // happens in onLastHop). Runs once per committed piece change; the body is
  // a no-op unless a pawn actually stopped on one of the two cells.
  useLayoutEffect(() => {
    if (!magicSpiderOn || !spiderNeighbors) {
      spiderAlertPrevRef.current = null;
      setSpiderAlertSide(null);
      return;
    }
    const occ = scanSpiderAlertCells(game.pieces, spiderNeighbors);
    const prev = spiderAlertPrevRef.current;
    spiderAlertPrevRef.current = occ;
    if (prev) {
      // A genuinely NEW pawn on a cell stamps that side as most recent.
      // Simultaneous swaps stamp left first, then right — deterministic.
      const clock = spiderAlertClockRef.current;
      const newLeft = occ.left.some(id => !prev.left.includes(id));
      const newRight = occ.right.some(id => !prev.right.includes(id));
      if (newLeft) clock.left = ++clock.n;
      if (newRight) clock.right = ++clock.n;
      // Only a real rest→awareness transition makes the one-shot. Existing
      // occupants merely changing the watched side do not chirp, and the null
      // initial `prev` deliberately suppresses sounds on load/mount.
      const wasResting = prev.left.length === 0 && prev.right.length === 0;
      const isAlerting = occ.left.length > 0 || occ.right.length > 0;
      if (wasResting && isAlerting && (newLeft || newRight) && spiderSoundAllowedRef.current) {
        playMagicSpiderAlert();
      }
    }
    applySpiderAlert(occ, game.pieces);
  }, [magicSpiderOn, spiderNeighbors, game.pieces, applySpiderAlert]);

  // Gate teleport cues are fetched + decoded only while the gate tool is on.
  useEffect(() => {
    if (magicGateOn) preloadMagicGateSfx();
  }, [magicGateOn]);
  useEffect(() => {
    if (magicSpiderOn) preloadMagicSpiderSfx();
    if (magicSpiderOn) preloadMagicSpiderSilkSfx();
  }, [magicSpiderOn]);
  // The gate cues stay silent while the board is paused (exit sheet, app in the
  // background) — the same contract as the Flag splat's soundMuted. Read through
  // a ref so the move callbacks always see the current value.
  const gateSoundMutedRef = useRef(false);
  gateSoundMutedRef.current = showExitConfirm || appHidden;
  const magicSwitchOn = magicTools.switch;
  const switchSoundAllowed = magicSwitchOn && !!game.magicSwitch && !showExitConfirm && !showSettings && !appHidden && game.winner === null;
  const switchSoundAllowedRef = useRef(switchSoundAllowed);
  switchSoundAllowedRef.current = switchSoundAllowed;
  useLayoutEffect(() => {
    // Pause/mute stays silent for the rest of the float; never recreate the loop
    // mid-choice when the modal closes.
    return switchSoundAllowed ? stopMagicSwitchFloat : undefined;
  }, [switchSoundAllowed]);
  const magicSwitchDebugEnabled = MAGIC_SWITCH_TIMING_ENABLED && magicSwitchDebugGeometry;
  // Fixture-only slow-motion multiplier is sanitized above and hard-coded to
  // normal speed in every non-fixture build.
  useEffect(() => {
    if (!magicSwitchOn) return;
    preloadMagicSwitchSfx();
    void preloadMagicSwitchLandingFX().catch(() => {});
  }, [magicSwitchOn]);
  const magicRevealController = useMagicDieReveal({
    magicMode: magicDiceOn,
    placements: game.magicDice,
    onMagicDieResolved: MAGIC_DIE_RESOLVED_STUB,
  });
  const { triggerMagicReveal } = magicRevealController;

  // Stable refs so triggerMove closures always see the latest values
  // without needing to be recreated on every render.
  const gameRef        = useRef(game);
  const isAnimatingRef = useRef(isAnimating);
  gameRef.current        = game;
  isAnimatingRef.current = isAnimating;
  // isHumanTurn is derived further down; this ref lets the stable selection
  // callback read it without being recreated (it must stay identity-stable for
  // the FX run it is handed to).
  const isHumanTurnRef = useRef(true);
  const isComputerModeRef = useRef(false);
  const humanPlayerRef = useRef(0);
  const getMagicSwitchPawnPosition = useCallback((pid: string): readonly [number, number] | null => {
    const active = activeSwitchLandingRef.current;
    if (active?.pid === pid) return active.position;
    const latestGame = gameRef.current;
    const piece = latestGame.pieces.find(candidate => E.pieceId(candidate.player, candidate.index) === pid);
    return piece ? getPieceXY(piece, latestGame.pieces) : null;
  }, []);
  const getMagicSwitchBackLayerHost = useCallback(() => switchOrbitBackLayerRef.current, []);

  const clearRollTimers = useCallback(() => {
    rollTimers.current.forEach(clearTimeout);
    rollTimers.current = [];
  }, []);

  const clearMoveRecoveryTimer = useCallback(() => {
    if (!moveRecoveryTimer.current) return;
    clearTimeout(moveRecoveryTimer.current);
    moveRecoveryTimer.current = null;
  }, []);

  const unlockMoveInteraction = useCallback(() => {
    clearMoveRecoveryTimer();
    isAnimatingRef.current = false;
    setIsAnimating(false);
  }, [clearMoveRecoveryTimer]);

  // ── Gate teleport timers ───────────────────────────────────────────────────
  // The one-shot "pawn has been swallowed → now apply the arrival" timer, and
  // the gate relocation cascade's own timer. Both are cleared on unmount.
  const gateArrivalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearGateArrivalTimer = useCallback(() => {
    if (gateArrivalTimer.current) clearTimeout(gateArrivalTimer.current);
    gateArrivalTimer.current = null;
  }, []);
  // The gate's relocation is dressed in two one-shot halves: 'out' is applied
  // a beat EARLIER, while the pawn is still being swallowed (the cell is still
  // the old one on screen, so it twists away exactly where it was), and 'in'
  // runs from opacity 0 at the already-committed new cell. That is what makes
  // the relocation read as a glide rather than a jump, without ever delaying
  // the state change itself. 'idle' afterwards is the plain resting gate.
  const gateRelocateTimers = useRef<number[]>([]);
  const clearGateRelocateTimers = useCallback(() => {
    gateRelocateTimers.current.forEach(clearTimeout);
    gateRelocateTimers.current = [];
  }, []);
  const runGateArrivalCascade = useCallback(() => {
    clearGateRelocateTimers();
    setGatePhase('in');
    gateRelocateTimers.current.push(
      window.setTimeout(() => setGatePhase('idle'), RELOCATE_IN_MS),
    );
  }, [clearGateRelocateTimers]);

  // ── Recovered teleport ─────────────────────────────────────────────────────
  // A teleport whose arrival half was lost (the exit modal opened on it, an
  // unmount, a resumed save) must still finish where the game state says it
  // does. This dresses the surviving stage directly: the arrival flash at the
  // recorded destination, the pawn re-materialised there, the gate arriving at
  // its already-committed cell. Runs at most once per recovery and is a no-op
  // when nothing is pending.
  const restoreTeleportStage = useCallback(() => {
    const pending = moveCommitRef.current;
    if (!pending?.teleported || !pending.teleport) return;
    const fx = pending.teleport;
    gateFxRef.current = true;
    gateAwaitingArrivalRef.current = false;
    setGateSwallow(null);
    setGateArrival({ x: fx.arrivalX, y: fx.arrivalY, id: Date.now() });
    runGateArrivalCascade();
    setPieceAnims(prev => ({
      ...prev,
      [fx.moverPid]: {
        ...(prev[fx.moverPid] ?? { steps: null }),
        steps: null,
        teleport: 'arrive',
      },
    }));
  }, [runGateArrivalCascade]);

  // Re-apply the move that was in flight when the Neon exit modal paused the
  // board: commit the pre-computed outcome now (the moving pawn springs to
  // its final square; if the move captured, the victim plays the defeat arc
  // as usual). No-op when the move already resolved or none was in flight.
  const resumePausedMove = useCallback(() => {
    const pending = moveCommitRef.current;
    if (!pending) return;
    if (!isAnimatingRef.current) {
      // The move's own callbacks were invalidated by the pause. A teleport
      // still needs its arrival dressed (the state is already final), so it is
      // recovered here instead of being dropped.
      if (pending.teleported) {
        pending.commit();
        restoreTeleportStage();
        unlockMoveInteraction();
      }
      moveCommitRef.current = null;
      return;
    }
    pending.commit();
    // A teleport's commit already re-applied its own arrival visuals (and, if
    // anything was captured at the destination, its defeat arc); a game with
    // Magic Mode off never reaches this branch with `teleported` set, so it
    // keeps its original re-apply path byte for byte.
    if (pending.teleported) {
      unlockMoveInteraction();
      moveCommitRef.current = null;
      return;
    }
    // Double-canon: the pause already dropped the overlay (see the exit-modal
    // effect); the commit itself (inside pending.commit) resolves the capture
    // the shotgun way — victim hidden-jumped to its yard, no defeat arc.
    if (pending.shotgun) {
      pending.commit();
      unlockMoveInteraction();
      moveCommitRef.current = null;
      return;
    }
    if (pending.captured) {
      const { pid, player, index } = pending.captured;
      setPieceAnims({
        [pid]: {
          steps: 'defeat',
          onArrival: () => {
            setHomeImpact({ player, index, id: Date.now() });
            setTimeout(() => setHomeImpact(null), 750);
            unlockMoveInteraction();
            setPieceAnims({});
            moveCommitRef.current = null;
          },
        },
      });
    } else {
      setPieceAnims({});
      unlockMoveInteraction();
      moveCommitRef.current = null;
    }
  }, [unlockMoveInteraction, restoreTeleportStage]);

  const isComputer  = config.modeId === 'computer';
  const humanPlayer = config.humanColor ?? playerSlots[0];
  const isClassic   = boardStyle === 'classic';
  const isDz        = boardStyle === 'dz';
  const isNeon      = boardStyle === 'neon';
  const isNormal    = boardStyle === 'normal';
  const isFlag      = boardStyle === 'flag';
  // Neon only: fully pause the board while the exit-confirmation modal is
  // open. The modal's backdrop is intentionally semi-transparent, and the
  // Neon board's bright continuous animations (plus any in-flight hop/VFX)
  // would otherwise bleed through it as a visible flicker. Classic and DZ
  // boards are static enough under the same backdrop that they need no
  // pause — this flag is therefore always false outside Neon, keeping their
  // behaviour byte-for-byte unchanged (see SETTLE_TRANSITION / the `paused` props).
  const exitPause = isNeon && showExitConfirm;
  const activeNeon  = E.PLAYER_NEONS[game.activePlayer];
  const activeColor = E.PLAYER_COLORS[game.activePlayer];
  // ── Board frame shadow — static for every theme ───────────────────────────
  // Classic and Normal already used this flat shadow; DZ and Neon used to run
  // an infinite 2.6s loop here (`0 0 28px <player>28, 0 0 60px rgba(0,0,0,.65)`
  // → `0 0 48px …55, 0 0 80px …`), i.e. two large blurs under a full-board
  // element re-rasterized on every frame. Measured on a 3s idle window: 46.3ms
  // of raster per frame on DZ and 16.2ms on Neon, against 8.7ms for Classic's
  // static shadow. Neon keeps a *static* player-tinted halo (it only changes
  // when the active player changes) so the theme keeps its identity without a
  // per-frame animation.
  const boardShadow = useMemo(
    () => (isNeon
      ? `0 10px 30px rgba(0,0,0,0.45), 0 0 26px ${activeColor}33`
      : '0 10px 30px rgba(0,0,0,0.45)'),
    [isNeon, activeColor],
  );
  const isHumanTurn = !isComputer || game.activePlayer === humanPlayer;
  isHumanTurnRef.current = isHumanTurn;
  isComputerModeRef.current = isComputer;
  humanPlayerRef.current = humanPlayer;
  // Magic Mode step 4A — derived busy flag only (no timers, no state of its
  // own, so it can never get stuck): true while a magic reveal is playing or a
  // magic-forced move is pending. With magicMode off both halves are always
  // false, so every guard below stays byte-for-byte inert.
  // ── Magic Switch step 3: target selection (Magic Mode only) ───────────────
  // The selection store is subscribed with useSyncExternalStore: one commit
  // when a selection opens and one when it closes, nothing in between. While a
  // choice is pending the whole board is "magic busy", which is what makes the
  // dice, every pawn tap, auto-pass, the AI roll/move and auto-move inert —
  // and because it is derived state, every one of those guards restores by
  // itself the instant the selection ends.
  const switchSelection = useSyncExternalStore(
    subscribeMagicSwitchSelectionStore,
    getMagicSwitchSelectionStoreSnapshot,
    getMagicSwitchSelectionStoreSnapshot,
  );
  const switchSelectionActive = switchSelection.active;
  // The whole Switch landing owns the turn: from the pawn's stop until the
  // effect completes, no roll / pass / AI move / auto-move may interleave. The
  // flag is derived from state that the effect itself clears on every exit
  // path (choice, auto-pick, no target, failsafe, abort, cancel, unmount), so
  // it can never stick.
  const switchLandingOwnsTurn = magicSwitchLanding != null;
  const magicBusy   = magicRevealController.active != null || game.magicForced != null
    || switchSelectionActive || switchLandingOwnsTurn || switchSwapActive;

  // ── Spider silk shot (visual-only) — cadence + random target ─────────────
  // Fires once every MAGIC_SILK_CYCLES completed player cycles, and only once
  // the board is completely idle (see the idle-flush effect below), so it never
  // competes with a hop, capture, reveal or pounce. Never touches rules, turns,
  // dice or RNG. The target is drawn uniformly at random among the eligible
  // main-track pawns (equal probability per individual pawn, no distance or
  // colour weighting) exactly once per genuine activation.
  const spiderAlertSideRef = useRef<SpiderAlertSide | null>(null);
  spiderAlertSideRef.current = spiderAlertSide;
  const silkBuildRun = useCallback((state: E.GameState, cell: readonly [number, number]) => {
    const target = chooseMagicSpiderSilkTarget(state, cell);
    if (!target) return null;
    const piece = state.pieces.find(p => p.player === target.player && p.index === target.index);
    if (!piece) return null;
    // Contact point: the targeted pawn's TRUE rendered head-top — its stacked
    // position offset and stack scale included — never the bare cell centre.
    const [px, py] = getPieceXY(piece, state.pieces);
    const stackScale = getStackScale(getBoardStack(piece, state.pieces).count);
    const headTop = magicSpiderPawnHeadTop(boardStyle) * stackScale;
    return {
      fromCell: cell,
      to: [px, py + headTop] as readonly [number, number],
      target: { player: target.player, index: target.index },
      // The marker's awareness pose at the hand-off (read through a ref so the
      // callback stays stable while always seeing the live side).
      alertSide: (spiderAlertSideRef.current ?? null),
      reducedMotion: magicSilkPrefersReducedMotion(),
    };
  }, [boardStyle]);
  const spiderSilkController = useMagicSpiderSilk({
    enabled: magicSpiderOn && !appHidden && !showExitConfirm && !showSettings && game.winner === null,
    spiderCell,
    playerCount: playerSlots.length || config.players,
    buildRun: silkBuildRun,
    cancelKey: `${restartKey}|${game.winner ?? ''}|${showExitConfirm}|${appHidden}|${magicSpiderOn}|${game.magicGate?.cell ? 'g' : ''}`,
  });
  // Silk cues are run-scoped like the pounce attack cues above: losing sound
  // permission mid-shot retires scheduled/sounding silk voices at once. No
  // cleanup cancel — a normally finished shot's impact tail rings out past
  // the overlay unmount (the hook itself no-ops when no shot is live).
  const spiderSilkActiveId = spiderSilkController.active?.id ?? null;
  useEffect(() => {
    if (spiderSilkActiveId === null) return;
    if (!spiderSoundAllowed) cancelMagicSilkSfx();
  }, [spiderSilkActiveId, spiderSoundAllowed]);
  // Ref-stable bridge so the big triggerMove callback below does not need a
  // new dependency (it is deliberately stable and hand-tuned).
  const spiderSilkYieldRef = useRef(spiderSilkController.yieldToMove);
  spiderSilkYieldRef.current = spiderSilkController.yieldToMove;
  // Cadence: count EVERY committed turn handover (move end, auto-pass, forfeit)
  // and never an extra roll on a 6. A restart syncs the baseline without counting.
  const silkPrevActiveRef = useRef<number | null>(null);
  const silkSeenRestartRef = useRef(restartKey);
  useEffect(() => {
    const prev = silkPrevActiveRef.current;
    silkPrevActiveRef.current = game.activePlayer;
    if (silkSeenRestartRef.current !== restartKey) {
      silkSeenRestartRef.current = restartKey;
      // A new match drops any settled net at once.
      setSilkNet(null);
      return;
    }
    if (prev === null || prev === game.activePlayer) return;
    spiderSilkController.noteTurnHandover(game, prev);
    // Authoritative restriction duration advances once per committed player
    // handover; same-player extra rolls never reach this branch.
    const restriction = game.silkRestriction;
    if (restriction) {
      const released = restriction.remainingTurns <= 1;
      setGame(current => {
        if (current.silkRestriction?.pawnId !== restriction.pawnId
          || current.silkRestriction.remainingTurns !== restriction.remainingTurns) return current;
        return E.advanceSilkRestriction(current);
      });
      if (released) setSilkNet(net => net ? { ...net, releasing: true } : null);
    }
  }, [game, restartKey, spiderSilkController.noteTurnHandover, playerSlots.length, config.players]);
  // Idle flush: a due shot waits until the board is completely free (no hop,
  // capture, reveal, switch landing, pounce or dice roll) and then starts after
  // a short settling beat. Anything that takes the board over cancels the timer.
  const spiderSilkPending = spiderSilkController.pending;
  const spiderSilkFlush = spiderSilkController.flushShot;
  const silkLiveGameRef = useRef(game);
  silkLiveGameRef.current = game;
  const spiderSilkIdle = !isAnimating && !magicBusy && !rolling
    && spiderPounce === null && spiderArrivalHold === null;
  useEffect(() => {
    if (!spiderSilkPending) return undefined;
    if (appHidden || showExitConfirm || showSettings || game.winner !== null) return undefined;
    if (!spiderSilkIdle) return undefined;
    const t = window.setTimeout(() => spiderSilkFlush(silkLiveGameRef.current), 320);
    return () => window.clearTimeout(t);
  }, [spiderSilkPending, spiderSilkFlush, appHidden, showExitConfirm, showSettings, game.winner, spiderSilkIdle]);

  // ── Spider silk net — the visual trapped state on the targeted pawn ──────
  // Mounted at the ball's impact on the pawn itself (it rides the pawn's own
  // transform tree, so it stays attached to the pawn's identity through any
  // move, hop, stack scale or lift), kept for one complete player cycle, then
  // removed with a restrained release. Purely visual: no move, selection, AI
  // or turn behaviour is touched, and ordinary rolls never remove a settled
  // net (the shot's own cancel paths do not own this state).
  const [silkNet, setSilkNet] = useState<{
    player: number; index: number; seq: number; releasing: boolean; reduced: boolean;
  } | null>(() => {
    const id = initialMatch.game.silkRestriction?.pawnId;
    if (!id) return null;
    const [player, index] = id.split(':').map(Number);
    return { player, index, seq: 0, releasing: false, reduced: false };
  });
  const silkNetSeqRef = useRef(silkNet?.seq ?? 0);
  const silkNetRef = useRef(silkNet);
  silkNetRef.current = silkNet;
  const handleSilkImpact = useCallback((run: MagicSpiderSilkRun) => {
    const pid = E.pieceId(run.target.player, run.target.index);
    const liveTarget = gameRef.current.pieces.find(p => p.player === run.target.player && p.index === run.target.index);
    if (!liveTarget || liveTarget.relPos === E.FINISHED_POS || gameRef.current.winner !== null) {
      // Target invalid at contact: the net never deploys, so retire the silk
      // voices (in practice only the just-started impact) instead of playing
      // the attachment sound to an empty head.
      cancelMagicSilkSfx();
      return;
    }
    const current = gameRef.current;
    const next: E.GameState = {
      ...current,
      silkRestriction: { pawnId: pid, remainingTurns: Math.max(1, current.playerSlots.length) },
    };
    if (current.phase === 'selecting' && current.diceRolled) {
      next.movable = E.calcLegalMovable(next, current.activePlayer, current.dice);
    }
    // Synchronous ref update closes the race with an already queued AI/auto
    // callback before React's next render publishes the new legal list.
    gameRef.current = next;
    setGame(next);
    setSilkNet({
      player: run.target.player,
      index: run.target.index,
      seq: ++silkNetSeqRef.current,
      releasing: false,
      reduced: run.reducedMotion,
    });
  }, []);
  const handleSilkNetReleaseDone = useCallback(() => setSilkNet(null), []);
  // Stable wrap object for the targeted PawnToken (null everywhere else): the
  // memo keeps every other pawn's props referentially stable across renders.
  const silkNetWrapMemo = useMemo<SilkWrapState | null>(
    () => (silkNet ? { seq: silkNet.seq, releasing: silkNet.releasing, reduced: silkNet.reduced } : null),
    [silkNet],
  );
  // Trapped-state safety: if the wrapped pawn is captured, finishes or leaves
  // the board, release the net at once (its pawn's unmount removes it anyway).
  useEffect(() => {
    const net = silkNetRef.current;
    if (!net || net.releasing) return;
    const piece = game.pieces.find(p => p.player === net.player && p.index === net.index);
    if (!piece || piece.relPos === E.FINISHED_POS) {
      setSilkNet(s => (s && !s.releasing ? { ...s, releasing: true } : s));
    }
  }, [game, silkNet]);
  // End of match: drop the net immediately — the board is going away.
  useEffect(() => {
    if (game.winner !== null) setSilkNet(null);
  }, [game.winner]);

  // Belt and braces for the mover lock: whenever the landing that opened a
  // selection disappears, the session is released unconditionally. This runs
  // after every commit, so even an aborted FX (unmount, cancel, supersede,
  // Neon exit-modal teardown) can never leave the board waiting for a choice.
  useEffect(() => {
    if (!switchSelectionActive) return;
    const active = activeSwitchLandingRef.current;
    const selectionFor = switchSelectionRef.current;
    const orphaned = !active || active.id !== selectionFor.activeId;
    if (orphaned) {
      abortMagicSwitchSelection();
      emitSelectionTiming('orphan-release', { activeId: selectionFor.activeId });
    }
  }, [switchSelectionActive, magicSwitchLanding]);

  // A pending choice is PAUSED (remaining time preserved), never cancelled,
  // while any sheet is open or the app is in the background — otherwise a
  // player could dodge the swap by opening settings or leaving the tab.
  // Leaving the match / restarting / unmounting is the only abort (below).
  useEffect(() => {
    if (!switchSelectionActive) return;
    if (showSettings || showExitConfirm || appHidden || document.visibilityState === 'hidden') {
      pauseMagicSwitchSelection();
    } else {
      resumeMagicSwitchSelection();
    }
  }, [switchSelectionActive, showSettings, showExitConfirm, appHidden]);
  const canRoll     = isHumanTurn && game.phase === 'rolling' && !rolling && !game.winner && !magicBusy;
  const diceTiming  = useMemo(() => diceTimingFor(diceSpeed), [diceSpeed]);
  const pawnTiming  = useMemo(() => pawnTimingFor(pawnSpeed), [pawnSpeed]);
  const springCfg   = useMemo(() => ({ stiffness: pawnTiming.stiffness, damping: pawnTiming.damping, mass: pawnTiming.mass }), [pawnTiming]);

  // Test-only commit stamps pair the board-level render counter with the
  // movement/speaking state. This distinguishes a React board commit from the
  // effect controller's isolated per-pawn phase updates.
  useEffect(() => {
    if (!MAGIC_SWITCH_TIMING_ENABLED) return;
    emitMagicSwitchTiming('board-render-commit', magicSwitchTestRenderCountRef.current, {
      renderCount: magicSwitchTestRenderCountRef.current,
      gamePhase: game.phase,
      isAnimating,
      landingId: magicSwitchLanding?.id ?? null,
      activePlayer: game.activePlayer,
      speaking: speaking ? `${speaking.kind}:${speaking.player}` : null,
      screenInstance: magicSwitchTestScreenIdRef.current,
    });
  });

  // Live speaking indicator: while a voice line for a specific player is audible,
  // the manager broadcasts that player so the panel can show the cue. Subscribe
  // at mount, unsubscribe at unmount so a lingering audio never leaks the state.
  useEffect(() => {
    const unsubscribe = subscribeSpeaking(setSpeaking);
    return unsubscribe;
  }, []);

  const saveGameState = useCallback(() => {
    if (disableSavedGamePersistence || typeof window === 'undefined') return;
    const elapsedMs = Date.now() - matchStartRef.current;
    const snapshot = {
      version: SAVED_GAME_VERSION,
      savedAt: new Date().toISOString(),
      config,
      boardStyle,
      // A teleport's destination and relocated gate are chosen before the
      // ordinary hop animation starts. If the player saves during that hop —
      // or during the swallow/arrival flashes that follow it (gateFxRef) —
      // persist that already-decided final state instead of rolling either
      // random choice again after resume.
      // A teleport whose gate has already begun to fade at its old cell must
      // persist its final state too — the pre-move gate cell on screen is
      // purely decorative by then.
      ...(spider ? { magicSpider: spider } : {}),
      game: moveCommitRef.current?.teleported
        && (isAnimatingRef.current || gateFxRef.current || gateAwaitingArrivalRef.current)
        ? moveCommitRef.current.state
        : gameRef.current,
      lastDice,
      speedDice: diceSpeed,
      speedPawns: pawnSpeed,
      stats: { moveCount, captureCounts, matchDurationMs: elapsedMs },
    };
    writeSavedGame(snapshot);
  }, [diceSpeed, pawnSpeed, boardStyle, captureCounts, config, lastDice, moveCount, disableSavedGamePersistence, spider]);

  const handleSaveAndExit = useCallback(() => {
    if (!disableSavedGamePersistence) {
      console.info('[saved-game] save-and-exit selected');
      saveGameState();
    }
    onBack();
  }, [disableSavedGamePersistence, onBack, saveGameState]);

  const handleDiscardAndExit = useCallback(() => {
    if (!disableSavedGamePersistence) clearSavedGame();
    onBack();
  }, [disableSavedGamePersistence, onBack]);

  // ── Panel layout — proportionally scaled to actual board width ──────────────
  // Board width ≈ 100vw − 2×BOARD_MARGIN. Reference point: 362 px board (390 px
  // phone). Clamped to ±15 % so panels never look oversized or tiny.
  const panelLayout = useMemo<PanelLayout>(() => {
    const vw    = typeof window !== 'undefined' ? window.innerWidth : 390;
    const boardW = Math.max(300, vw - 2 * BOARD_MARGIN);
    const scale  = Math.min(1.15, Math.max(0.88, boardW / 362));
    return {
      panelW:     Math.round(PANEL_W     * scale),
      panelH:     Math.round(PANEL_H     * scale),
      panelGap:   Math.round(PANEL_GAP   * scale),
      panelInset: Math.round(PANEL_INSET * scale),
      tailW:      Math.round(TAIL_W      * scale),
      tailH:      Math.round(TAIL_H      * scale),
      tailGap:    Math.round(TAIL_GAP    * scale),
    };
  }, []); // computed once at mount — viewport is stable during a game session

  // ── Roll handler ──────────────────────────────────────────────────────────
  const handleRoll = useCallback(() => {
    if (magicBusy) return;
    const currentGame = gameRef.current;
    if (rollingRef.current || currentGame.phase !== 'rolling' || currentGame.winner) return;

    const rollingPlayer = currentGame.activePlayer; // capture now — must not close over future state
    const rollSeq = ++rollSequenceRef.current;
    rollingRef.current = true;
    clearRollTimers();

    // Read timing before triggering audio so the shared Classic/DZ/Normal
    // sample and this cycle() share an exact duration. The local slow-end
    // override remains dice-roll-only; slider values and Neon timing stay
    // untouched. Normal joins the override because it now plays that same
    // recorded sample: its ordinary slow window runs up to 3590 ms at slider
    // 0, which would stretch the 1.109 s take to ~0.31x and read as a
    // slow-motion rumble instead of a dice roll. With the override, Normal's
    // computed roll duration is identical to Classic's and DZ's at every
    // slider position (1708 ms below slider 10, `diceTiming` above it).
    const { cycles, baseMs, stepMs } =
      (isClassic || isDz || isNormal || isFlag) && diceSpeed <= CLASSIC_SLOW_DICE_MAX_SPEED ? CLASSIC_SLOW_DICE_TIMING : diceTiming;
    const rollDurationMs = getRollDurationMs({ cycles, baseMs, stepMs });

    if (isNeon) playNeonDiceRoll(rollDurationMs);
    else if (isClassic) playClassicDiceRoll(rollDurationMs);
    else if (isDz) playDzDiceRoll(rollDurationMs);
    else if (isNormal) playNormalDiceRoll(rollDurationMs);
    else if (isFlag) playNormalDiceRoll(rollDurationMs);
    // Haptics are theme-independent (unlike the synthesized cues above), so
    // every roll gets a pulse regardless of which board style is active.
    vibrateDiceRoll();
    setRolling(true);
    setJustLanded(false);

    const resolveRoll = (reason: 'normal' | 'failsafe') => {
      if (rollSequenceRef.current !== rollSeq || !rollingRef.current) return;
      clearRollTimers();

      const latestGame = gameRef.current;
      let landed = false;
      if (latestGame.phase === 'rolling' && !latestGame.winner) {
        const next = E.doRoll(latestGame);
        setGame(next);
        // Test-only visibility for verification runs (no-op in production builds,
        // where emitMagicSwitchTiming is compiled out).
        emitMagicSwitchTiming('roll-resolved', rollSeq, {
          dice: next.dice, nextPlayer: next.activePlayer, movable: next.movable.length,
        });
        setAnimDice(next.dice > 0 ? next.dice : 1);
        setLastDice(ld => {
          const n = [...ld];
          n[rollingPlayer] = next.dice > 0 ? next.dice : 1;
          return n;
        });
        // Commentary observes the resolved roll only; it never participates in
        // roll generation, move availability, or turn resolution.
        if (next.dice === 6 && next.consecutiveSixes === 2) playVoiceLine('consecutive_sixes_2', { speaker: rollingPlayer });
        else if (next.dice === 6) playVoiceLine('rolled_six', { speaker: rollingPlayer });
        if (next.movable.length === 0) playVoiceLine('no_valid_moves', { speaker: rollingPlayer });
        landed = true;
      } else if (reason === 'failsafe') {
        console.warn('[dice] forced roll cleanup skipped logical resolution because game state already advanced', {
          rollSeq,
          rollingPlayer,
          phase: latestGame.phase,
          activePlayer: latestGame.activePlayer,
        });
      }

      rollingRef.current = false;
      setRolling(false);
      setJustLanded(landed);
      if (landed) {
        const clear = setTimeout(() => setJustLanded(false), 560);
        rollTimers.current.push(clear);
      }
    };

    const failsafe = setTimeout(() => {
      console.warn('[dice] roll resolution fallback fired', {
        rollSeq,
        rollingPlayer,
        phase: gameRef.current.phase,
        activePlayer: gameRef.current.activePlayer,
      });
      resolveRoll('failsafe');
    }, rollDurationMs + 1500);
    rollTimers.current.push(failsafe);

    let count = 0;
    const cycle = () => {
      if (rollSequenceRef.current !== rollSeq || !rollingRef.current) return;
      // Perf (roll stutter): this cadence tick used to push a random face into
      // `animDice`, which re-rendered GameBoardScreen + the active corner panel
      // once per tick (~9-10 full re-renders per roll). Measured: that cost
      // 34ms of script + 36ms of main-thread task time per roll, and it bought
      // nothing — DieFace renders all six cube faces, so the face you see while
      // the cube tumbles is decided by the tumble's rotation; `value` is only
      // read for the landing orientation, which resolveRoll() sets below.
      // Dropping the per-tick state write leaves the cadence (and therefore the
      // roll duration, which is deliberate) exactly as designed while removing
      // the main-thread spikes that stall the JS-driven tumble.
      count++;
      const threshold = Math.floor(cycles * 0.4);
      // Ease out: fast ticks → slow ticks for satisfying deceleration
      const delay = count < threshold
        ? baseMs
        : baseMs + (count - threshold) * stepMs;

      const t = setTimeout(() => {
        if (rollSequenceRef.current !== rollSeq || !rollingRef.current) return;
        if (count < cycles) cycle();
        else resolveRoll('normal');
      }, delay);
      rollTimers.current.push(t);
    };

    cycle();
  }, [clearRollTimers, diceSpeed, diceTiming, isNeon, isClassic, isDz, isNormal, isFlag, magicBusy]);

  // Perf (roll-start jank): keep the prop passed into the memoized corner
  // panels permanently stable while still dispatching to the latest roll
  // handler. The handler itself now reads live game/rolling state from refs,
  // so this indirection preserves the existing behaviour without coupling the
  // panel renders to transient roll-state changes. The AI-roll effect below
  // intentionally keeps using handleRoll directly.
  const handleRollRef = useRef(handleRoll);
  handleRollRef.current = handleRoll;
  const onRollStable = useCallback(() => handleRollRef.current(), []);

  // This runs at the same landing callback that already creates Neon’s visual
  // hop burst. It does not alter the hop sequence, move resolution, or VFX;
  // its explicit board-style guard keeps Classic and DZ entirely unchanged.
  const handleNeonHopLand = useCallback((x: number, y: number, neon: string) => {
    // The glowing hop-burst VFX is Neon-only; Normal/Flag reach this
    // callback purely for the shared per-step haptic (flat theme, no bursts).
    if (isNeon) spawnHopBurst(x, y, neon);
    // pawnTiming.hopMs is the active pawn-speed slider's per-hop duration
    // (continuous value, just read here) — lets the blip's envelope track
    // the slider instead of staying fixed-length. See playNeonPawnMove's
    // bounded scale in sound-manager.ts.
    if (isNeon) playNeonPawnMove(pawnTiming.hopMs);
    else if (isNormal) playNormalPawnMove(pawnTiming.hopMs);
    else if (isFlag) playNormalPawnMove(pawnTiming.hopMs);
    // Haptics are theme-independent: this callback is invoked when Neon or
    // Normal/Flag is active (see PawnToken's per-step guard), so exactly one of
    // the three handle*Step callbacks fires per physical hop regardless of theme.
    vibratePawnStep();
  }, [isNeon, isNormal, isFlag, spawnHopBurst, pawnTiming]);

  // Mirrors handleNeonHopLand above, but hooks the existing Classic-only dust
  // puff callback instead. It does not alter the hop sequence, move
  // resolution, or VFX; the callback is only ever invoked when isClassic is
  // true (see PawnToken's per-step guard), so Neon/DZ are unaffected.
  const handleClassicDustStep = useCallback((x: number, y: number) => {
    spawnDustPuff(x, y);
    if (isClassic) playClassicPawnMove(pawnTiming.hopMs);
    // Haptics are theme-independent: this callback is only ever invoked when
    // Classic is active (see PawnToken's per-step guard), so exactly one of
    // the three handle*Step callbacks fires per physical hop regardless of theme.
    vibratePawnStep();
  }, [isClassic, spawnDustPuff, pawnTiming]);

  // Mirrors handleNeonHopLand/handleClassicDustStep above, but hooks the
  // existing DZ-only sparkle callback instead. It does not alter the hop
  // sequence, move resolution, or VFX; the callback is only ever invoked
  // when isDz is true (see PawnToken's per-step guard), so Neon/Classic are
  // unaffected.
  const handleDzSparkleStep = useCallback((_x: number, _y: number) => {
    // The per-hop 8-point star glint (DzSparkleTrailEffect) was removed by
    // design — this callback now only drives the DZ hop sound + haptics.
    if (isDz) playDzPawnMove(pawnTiming.hopMs);
    // Haptics are theme-independent: this callback is only ever invoked when
    // DZ is active (see PawnToken's per-step guard), so exactly one of the
    // three handle*Step callbacks fires per physical hop regardless of theme.
    vibratePawnStep();
  }, [isDz, pawnTiming]);

  // ── triggerMove — async-safe, decoupled animation from state resolution ──
  // Uses refs for game/isAnimating so it is stable (no deps) and never stale.
  // `forcedMove` carries the magic-forced move's synthetic pre-move state and
  // rule-3/4 (a) flag (Magic Mode step 4A/4B); every ordinary caller omits it.
  // `landingState` is the real committed landing state (before preState's
  // activePlayer override) so the red backward move can keep rule 4's turn.
  const triggerMove = useCallback((pid: string, forcedMove?: { preState: E.GameState; landingState?: E.GameState; earnedExtra: boolean }) => {
    // Fix: set the ref synchronously FIRST (atomic lock) to prevent a second
    // rapid click from entering before the React state update has rendered.
    if (gameRef.current.silkRestriction?.pawnId === pid) return;
    if (isAnimatingRef.current) return;
    isAnimatingRef.current = true;
    // A new move owns the visual layer. This also cancels an older pounce if
    // a very fast player starts another move before its 1.5 s tail has ended.
    spiderTeleportPhaseRef.current = null;
    spiderTeleportResumeIdRef.current = null;
    setSpiderArrivalHold(null);
    if (magicSpiderOn) setSpiderPounce(null);
    spiderSilkYieldRef.current();

    const currentGame = forcedMove?.preState ?? gameRef.current;
    if (!currentGame.movable.includes(pid)) {
      isAnimatingRef.current = false;
      return;
    }

    const moveSeq = ++moveSequenceRef.current;
    emitMagicSwitchTiming('move-start', moveSeq, { pid, forced: !!forcedMove, screenInstance: magicSwitchTestScreenIdRef.current });
    pendingSwitchArrivalRef.current = null;
    // A later move owns the visual layer. Any prior effect is reset through
    // its unmount cleanup before this move can start another landing effect.
    setMagicSwitchLanding(null);
    // A new move also owns the shotgun layer: drop any prior beat/debris and
    // invalidate its timers (token bump) before this move computes its own.
    clearShotgunSequence();

    // Pre-compute the logical outcome WITHOUT applying it to React state yet.
    // Game state is only committed once the captor's last animation step lands.
    const [ps, is] = pid.split(':').map(Number);
    const piece    = currentGame.pieces.find(p => p.player === ps && p.index === is)!;
    const pFrom    = piece.relPos;

    // ── Magic Mode step 4A/4B — the single landing-outcome seam ─────────────
    // applyMagicPostMove runs ONCE here, right where the landing outcome is
    // computed, so every downstream consumer (capture diff, voice lines, hop
    // animation, commit closures, moveCommitRef, the recovery timer, the Neon
    // exit-modal re-commit) sees the SAME final state. With magicMode off it
    // returns rawNext itself (same object reference) and nothing else
    // changes. A pending magic-forced move resolves here instead (4A normal:
    // forward via doMove + resolveMagicForcedMove; 4B red: backward via the
    // pure applyRedBackwardMove), then the same landing rule checks for a chain.
    const magicForcedNow = currentGame.magicForced;
    let nextState: E.GameState;
    let magicValue: number | null;
    let pTo: number;
    let animationToRel: number;
    let teleported = false;
    let steps: HopStep[];

    if (magicForcedNow && magicForcedNow.pawnId === pid && magicForcedNow.kind === 'red') {
      // 4B RED: backward forced move (pure). Commits once and clears magicForced.
      // Use the real landing-committed state (not the synthetic preState, which
      // overrides activePlayer to the mover for doMove/voice-line comparisons)
      // so rule 4(a)/(turn-stays-as-decided) is evaluated against the truth.
      const redBase = forcedMove?.landingState ?? currentGame;
      if (magicGateOn || magicDiceOn) {
        // The backward landing may be the teleport gate. Detect it before
        // applying the red-move resolution so the gate never captures at the
        // gate cell and the pawn is teleported instead (same gate rules/anim).
        const fromRel = piece.relPos;
        const rawToRel = computeRedBackwardTarget(fromRel, magicForcedNow.value);
        const redRawNext: E.GameState = {
          ...redBase,
          pieces: redBase.pieces.map(p =>
            p.player === ps && p.index === is ? { ...p, relPos: rawToRel } : { ...p },
          ),
          lastCapture: false,
          message: '',
        };
        const gateResult = applyMagicGatePostMove(redBase, redRawNext, {
          pid, pFrom, pTo: rawToRel, magicMode: magicGateOn, spiderCell: spiderCell ?? undefined,
          forcedMoveEarnedExtra: forcedMove?.earnedExtra ?? false,
        });
        if (gateResult.teleported && gateResult.toRel !== null) {
          teleported = true;
          pTo = gateResult.toRel;
          animationToRel = rawToRel; // hop backward to the gate, then teleport
          ({ state: nextState, magicValue } = applyMagicPostMove(redBase, gateResult.state, {
            pid,
            pFrom: gateResult.fromRel ?? rawToRel,
            pTo,
            magicMode: magicDiceOn, spiderCell: spiderCell ?? undefined,
          }));
          steps = buildBackwardHopPath(ps, fromRel, rawToRel);
        } else {
          const redResult = applyRedBackwardMove(redBase, pid, magicForcedNow.value, forcedMove?.earnedExtra);
          ({ state: nextState, magicValue } = applyMagicPostMove(redBase, redResult.state, {
            pid,
            pFrom: redResult.fromRel,
            pTo: redResult.toRel,
            magicMode: magicDiceOn, spiderCell: spiderCell ?? undefined,
          }));
          pTo = redResult.toRel;
          animationToRel = pTo;
          steps = buildBackwardHopPath(ps, redResult.fromRel, redResult.toRel);
        }
      } else {
        const redResult = applyRedBackwardMove(redBase, pid, magicForcedNow.value, forcedMove?.earnedExtra);
        nextState = redResult.state;
        magicValue = null;
        pTo = redResult.toRel;
        animationToRel = pTo;
        steps = buildBackwardHopPath(ps, redResult.fromRel, redResult.toRel);
      }
    } else {
      const rawNext = E.doMove(currentGame, pid);
      const rawPTo = rawNext.pieces.find(p => p.player === ps && p.index === is)!.relPos;
      pTo = rawPTo;
      animationToRel = rawPTo;

      if (magicForcedNow && magicForcedNow.pawnId === pid) {
        // 4A NORMAL: forward forced move (a magic-die effect). The move is real:
        // if it lands on the teleport gate the gate must trigger (same as a normal
        // move), and the same post-move rule checks both a direct landing and the
        // gate's final destination for a magic die.
        // Turn is resolved by forced-move rules (earnedExtra || capture-at-dest;
        // a magic value of 6 never earns an extra turn and never touches the
        // six-streak), whether the gate fired or not.
        if (magicGateOn || magicDiceOn) {
          const gateResult = applyMagicGatePostMove(currentGame, rawNext, {
            pid, pFrom, pTo: rawPTo, magicMode: magicGateOn, spiderCell: spiderCell ?? undefined,
            forcedMoveEarnedExtra: forcedMove?.earnedExtra ?? false,
          });
          teleported = gateResult.teleported;
          if (teleported && gateResult.toRel !== null) {
            pTo = gateResult.toRel;
            animationToRel = rawPTo; // animate the ordinary approach to the gate; teleport is instant for now
            ({ state: nextState, magicValue } = applyMagicPostMove(currentGame, gateResult.state, {
              pid,
              pFrom: gateResult.fromRel ?? rawPTo,
              pTo,
              magicMode: magicDiceOn, spiderCell: spiderCell ?? undefined,
            }));
          } else {
            const resolved = resolveMagicForcedMove(currentGame, rawNext, forcedMove?.earnedExtra);
            ({ state: nextState, magicValue } = applyMagicPostMove(currentGame, resolved, {
              pid, pFrom, pTo: rawPTo, magicMode: magicDiceOn, spiderCell: spiderCell ?? undefined,
            }));
          }
        } else {
          nextState = resolveMagicForcedMove(currentGame, rawNext, forcedMove?.earnedExtra);
          magicValue = null;
        }
      } else {
        // Resolve the gate first. If it fires, the same post-move magic-item
        // seam is run against the pawn's NEW cell, so a die marker (and future
        // magic items) works only after teleport arrival. Keep the OFF path on
        // today's direct landing seam with no gate work at all.
        if (magicGateOn || magicDiceOn) {
          const gateResult = applyMagicGatePostMove(currentGame, rawNext, {
            pid, pFrom, pTo: rawPTo, magicMode: magicGateOn, spiderCell: spiderCell ?? undefined,
          });
          teleported = gateResult.teleported;
          if (teleported && gateResult.toRel !== null) {
            pTo = gateResult.toRel;
            animationToRel = rawPTo; // animate the ordinary approach to the gate; teleport is instant for now
            ({ state: nextState, magicValue } = applyMagicPostMove(currentGame, gateResult.state, {
              pid,
              pFrom: gateResult.fromRel ?? rawPTo,
              pTo,
              magicMode: magicDiceOn, spiderCell: spiderCell ?? undefined,
            }));
          } else {
            ({ state: nextState, magicValue } = applyMagicPostMove(currentGame, rawNext, {
              pid, pFrom, pTo: rawPTo, magicMode: magicDiceOn, spiderCell: spiderCell ?? undefined,
            }));
          }
        } else {
          ({ state: nextState, magicValue } = applyMagicPostMove(currentGame, rawNext, {
            pid, pFrom, pTo: rawPTo, magicMode: false,
          }));
        }
      }

      // Build the corner-smoothed hop path. A teleport still approaches the
      // gate through the normal move path, then snaps to the precomputed final
      // destination when the landing state commits.
      steps = buildHopPath(ps, is, pFrom, animationToRel);
    }

    // Seed startX/startY from the actual rendered position (getPieceXY) so that
    // stacking offsets are reflected — avoids off-lane axis-diff on first step.
    const [startX, startY] = getPieceXY(piece, currentGame.pieces);

    // Find which piece (if any) is captured in this move. A gate teleport never
    // captures at the gate itself (applyMagicGatePostMove rebuilds the landing
    // from the pre-move pieces); only an opponent still eaten in the FINAL
    // state — i.e. at the teleport destination — counts, and its visuals stay
    // deferred until the pawn has arrived, exactly like every other capture.
    const capturedP = currentGame.pieces.find(p => {
      if (p.player === ps || p.relPos < 1 || p.relPos >= E.TRACK_SIZE) return false;
      const np = nextState.pieces.find(q => q.player === p.player && q.index === p.index);
      return np?.relPos === -1;
    }) ?? null;
    const capturedPid = capturedP ? E.pieceId(capturedP.player, capturedP.index) : null;
    // The Switch predicate sees only the resolved final cell (after any gate
    // destination and forced-move resolution), never a hop-path intermediate.
    const switchLandingCell = magicSwitchOn && nextState.magicSwitch
      && didMoveEndOnSwitchCell(E.getGridPos(ps, pTo), nextState.magicSwitch)
      ? nextState.magicSwitch.cell
      : null;
    const switchLandingPiece = switchLandingCell
      ? nextState.pieces.find(candidate => E.pieceId(candidate.player, candidate.index) === pid)
      : null;
    const switchLandingForMove = switchLandingCell
      ? {
          id: moveSeq,
          pid,
          /** The roll that produced this landing (doMove zeroes state.dice). */
          dice: currentGame.dice,
          position: switchLandingPiece
            ? getPieceXY(switchLandingPiece, nextState.pieces)
            : [switchLandingCell[1] + 0.5, switchLandingCell[0] + 0.5] as const,
        }
      : null;

    // Spider eligibility uses the actual resolved endpoint (including a gate
    // exit). Ordinary dice keeps its established rule; the two magic-die forced
    // movement kinds and a teleport exit are the only additional paths.
    const spiderLandingCell = E.getGridPos(ps, pTo);
    // Reduced motion skips this decoration completely. The app-wide reduced
    // rule also shortens the existing hop, so attaching even a fade here could
    // start before the pawn's outer SVG group reaches its final cell.
    const spiderReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Passing over never qualifies: compare only the actual post-resolution
    // destination. Keep Switch excluded, preserve ordinary-dice eligibility,
    // and add only white/red magic forced moves plus Teleport exits.
    const arrivedOnSpiderCell = spiderLandingCell !== null
      && spiderCell !== null
      && spiderLandingCell[0] === spiderCell[0]
      && spiderLandingCell[1] === spiderCell[1];
    const ordinarySpiderArrival = !forcedMove && !magicForcedNow && !teleported
      && magicValue === null;
    const magicDieSpiderArrival = !!forcedMove && !!magicForcedNow
      && magicForcedNow.pawnId === pid
      && (magicForcedNow.kind === 'normal' || magicForcedNow.kind === 'red')
      && !teleported && magicValue === null;
    const teleportSpiderArrival = teleported;
    const spiderEligibleLanding = magicSpiderOn && !switchLandingForMove
      && steps.length > 0 && arrivedOnSpiderCell
      && (ordinarySpiderArrival || magicDieSpiderArrival || teleportSpiderArrival);
    // ── The eating rule (gameplay, not visuals) ──────────────────────────────
    // The mover's committed destination becomes its OWN yard: relPos -1, the
    // engine's existing yard representation, written as a pure state rewrite
    // in the same tick the landing resolves. Because it lands on `nextState`
    // here, everything downstream — the capture diff, voice lines, the
    // danger/threat diffs, the commit closures, moveCommitRef and any save
    // taken while the attack is still on screen — reads the eaten outcome,
    // and no animation callback, timeout or visual event ever has to "apply"
    // it later. The engine is untouched: doMove has ALREADY decided the turn,
    // the six-streak, captures and the win, so the Spider grants no capture
    // bonus, no extra turn and no change to any dice rule.
    if (spiderEligibleLanding) {
      nextState = {
        ...nextState,
        pieces: nextState.pieces.map(p =>
          p.player === ps && p.index === is ? { ...p, relPos: -1 } : p,
        ),
      };
    }
    // The attack itself is visual only. Reduced motion skips the pounce, but
    // keeps the exit-position hold until the existing reduced arrival fade ends.
    const spiderArrivalEvent: SpiderPounceEvent | null = (() => {
      if (!spiderEligibleLanding) return null;
      const last = steps[steps.length - 1];
      const prev = steps.length >= 2 ? steps[steps.length - 2] : { x: startX, y: startY };
      const dx = prev.x - last.x;
      const dy = prev.y - last.y;
      // Resting Spider artwork faces left (-X = 180° in math coords).
      const angleDeg = (dx === 0 && dy === 0)
        ? 0
        : Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) - 180);
      return { id: moveSeq, pid, angleDeg, cell: spiderCell! };
    })();
    const spiderPounceForMove = spiderReducedMotion ? null : spiderArrivalEvent;
    const spiderTeleportHoldForMove = teleported ? spiderArrivalEvent : null;
    if (spiderTeleportHoldForMove) {
      spiderTeleportPhaseRef.current = { id: moveSeq, phase: 'arriving' };
    }

    // ── Double-canon / البارود capture gate ─────────────────────────────────
    // Ordinary pawn-vs-pawn hop captures only: normal moves and both magic-die
    // forced moves (white forward / red backward — the split below reads the
    // REAL animated hop path generically, so a red move stops on the
    // second-to-last cell of the path it actually hops). Gate-exit captures,
    // Switch-landing moves, Spider-eaten landings, reduced motion and any
    // missing anchor all fall back to 100% Original visuals.
    const shotgunTheme: ShotgunRun['theme'] = boardStyle ?? 'neon';
    const victimAnchor: readonly [number, number] | null = capturedP
      ? getPieceXY(capturedP, currentGame.pieces)
      : null;
    let shotgunEnabledForMove = !!(
      config.captureFx === 'shotgun'
      && capturedPid && capturedP && victimAnchor
      && !teleported && !switchLandingForMove && !spiderEligibleLanding
      && !spiderReducedMotion
      && steps.length > 0
    );
    // The approach is every hop step except the final landing hop. The hold
    // anchor is the attacker's true rendered anchor on the pre-victim cell
    // (stack offset included), falling back to the step centre.
    let approachSteps: HopStep[] = steps;
    let finalStep: HopStep | null = null;
    let holdAnchor: HopStep = { x: startX, y: startY };
    // Rendered stack scales captured for the overlay (brows + fragments must
    // match the pawns exactly as drawn; stack offsets are in the anchors).
    let shotgunAttackerScale = 1;
    let shotgunVictimScale = 1;
    if (shotgunEnabledForMove) {
      finalStep = steps[steps.length - 1];
      approachSteps = steps.slice(0, -1);
      if (approachSteps.length > 0) {
        const isRedBackward = !!magicForcedNow && magicForcedNow.kind === 'red';
        const approachRel = isRedBackward ? (pTo + 1) % E.TRACK_SIZE : animationToRel - 1;
        if (approachRel >= 0 && approachRel < E.TRACK_SIZE) {
          const modPieces = currentGame.pieces.map(p =>
            p.player === ps && p.index === is ? { ...p, relPos: approachRel } : p);
          const modPiece = modPieces.find(p => p.player === ps && p.index === is)!;
          shotgunAttackerScale = getStackScale(getBoardStack(modPiece, modPieces).count);
          const [hx, hy] = getPieceXY(modPiece, modPieces);
          approachSteps = [...approachSteps.slice(0, -1), { x: hx, y: hy }];
          holdAnchor = { x: hx, y: hy };
        } else {
          holdAnchor = approachSteps[approachSteps.length - 1];
        }
      } else {
        // 1-step capture: the attacker is already standing on its hold cell.
        const atkPiece = currentGame.pieces.find(p => p.player === ps && p.index === is);
        if (atkPiece) shotgunAttackerScale = getStackScale(getBoardStack(atkPiece, currentGame.pieces).count);
      }
      // No usable aim direction (attacker already on the victim's rendered
      // anchor) → Original visuals.
      if (Math.hypot(victimAnchor![0] - holdAnchor.x, victimAnchor![1] - holdAnchor.y) < 0.01) {
        shotgunEnabledForMove = false;
      }
      if (shotgunEnabledForMove) {
        shotgunVictimScale = getStackScale(getBoardStack(capturedP!, currentGame.pieces).count);
      }
    }

    // ── Magic gate teleport: the two visual anchors ─────────────────────────
    // The gate's cell BEFORE it swallows (prevState) and the pawn's final
    // landing cell (nextState) — both already decided by the pure post-move
    // seam above, so the animation never has to re-roll anything.
    const gateSourceCell = teleported ? (currentGame.magicGate?.cell ?? MAGIC_GATE_INITIAL_CELL) : null;
    const gateReturnToX = teleported ? gateSourceCell![1] + 0.5 : 0;
    const gateReturnToY = teleported ? gateSourceCell![0] + 0.5 : 0;
    const teleportLanding = teleported ? E.getGridPos(ps, pTo) : null;
    const arrivalX = teleportLanding ? teleportLanding[1] + 0.5 : 0;
    const arrivalY = teleportLanding ? teleportLanding[0] + 0.5 : 0;
    // A recovered teleport (see restoreTeleportStage) never re-ran the code
    // above, so it reads its anchors from the recovered record.
    let recovered: { swallow: boolean } | null = null;

    // Per-move guards (local, so they die with this move): which halves have
    // already run. Used only by the self-heal recovery timer below, so an
    // interrupted/missed callback can never replay a stage twice.
    let resolvedCommitted = false;
    let visualsDone = false;
    // Double-canon debris fade is scheduled exactly once per move (from the
    // first finishMoveVisuals at the real landing).
    let debrisScheduled = false;
    // Token of this move's shotgun beat (assigned when the beat starts, and
    // re-assigned by finishMoveVisuals for the victim-reveal timer).
    let shotgunToken: number | null = null;
    // Gate cues: each plays at most once per teleport, however the callbacks fire.
    let swallowCuePlayed = false;
    let arrivalCuePlayed = false;

    // ── The commit, split in two halves ──────────────────────────────────────
    // `commitResolvedMove` is everything that must happen the instant the pawn
    // physically finishes its move: the landing-tile effects, the logical state
    // commit (the gate is ALREADY at its final cell in it), the voice lines and
    // the magic-die reveal hook. It runs on exactly the same tick as before.
    //
    // `finishMoveVisuals` is the tail: the captured victim's defeat arc, the
    // unlock — and, on a teleport, the arrival flash / the arriving pawn's
    // scale-up / the gate's relocation cascade. Splitting them is what lets a
    // teleport dress the ARRIVAL a beat after the gate has swallowed the pawn,
    // while every other move still runs both halves back to back (unchanged).
    const commitResolvedMove = () => {
      // Trigger shockwave / home-finish VFX at the landing tile. (A teleport
      // skips the shockwave: at the gate nothing was captured, and at the
      // destination the arrival flash below is the landing cue.)
      if (capturedPid && lastStep && !teleported) {
        // Double-canon captures suppress ONLY the Neon shockwave (the muzzle
        // cue + shatter are the impact beat); the capture SFX and haptics
        // below stay exactly as they are, at this same landing moment.
        if (!shotgunEnabledForMove) {
          setShockwave({ x: lastStep.x, y: lastStep.y, neon: captorNeon, id: Date.now() });
        }
        // An active shotgun beat replaces the generic capture pop/explosion with
        // its own cues (the shot + shatter are this capture's impact). Every other
        // capture — Original, Gate-exit, Switch, Spider-eaten, reduced motion —
        // keeps today's sound exactly, at the same moment. Voice lines below are
        // untouched in all cases.
        if (!shotgunEnabledForMove) {
          if (isClassic) playClassicCapture();
          else if (isNormal) playNormalCapture();
          else if (isFlag) playNormalCapture();
        }
        // Haptics are theme-independent: fires on every capture regardless
        // of which board style's SFX is gated above.
        vibrateCaptureOrWin();
      }
      if (isHomeFinish) {
        setHomeFinishVFX({ x: 7.5, y: 7.5, neon: captorNeon, id: Date.now() });
      }

      // NOW commit logical game state: captured piece's relPos → -1,
      // finalXY resolves to its home base, turn advances, etc. A move that had
      // genuinely started before impact completes, but its precomputed state
      // must carry the restriction added while its animation was in flight.
      const liveRestriction = gameRef.current.silkRestriction;
      const committedState = liveRestriction && !nextState.silkRestriction
        ? { ...nextState, silkRestriction: liveRestriction }
        : nextState;
      if (committedState.silkRestriction?.pawnId === pid
        && committedState.pieces.some(piece => piece.player === ps && piece.index === is && piece.relPos === E.FINISHED_POS)) {
        delete committedState.silkRestriction;
      }
      gameRef.current = committedState;
      setGame(committedState);
      playResolvedVoiceLines();
      // Magic Mode: show the reveal when this landing triggered a magic die.
      // A direct forced-move landing or a gate-teleport destination can continue
      // the chain and mint a new value; reveal it so the next forced move runs.
      if (!magicForcedNow || magicValue != null) triggerMagicReveal(pid, pTo, String(moveSeq), magicValue ?? undefined);
      resolvedCommitted = true;
    };

    const finishMoveVisuals = () => {
      visualsDone = true;
      // Visual only: no engine write, capture, turn, sound, voice, or busy lock.
      if (spiderPounceForMove && !teleported) setSpiderPounce(spiderPounceForMove);
      // Magic gate teleport — the arrival dressing. The pawn is standing on
      // its destination by now: one flash at the landing cell, the pawn
      // scaling up from nothing, the gate's relocation cascade, and only then
      // the captured victim's defeat arc (which therefore never starts before
      // the pawn has arrived).
      if (teleported) {
        const arrival = { x: arrivalX, y: arrivalY };
        const spiderPhase = spiderTeleportPhaseRef.current;
        const resumeSpiderArrival = spiderTeleportHoldForMove !== null
          && spiderPhase?.id === moveSeq
          && spiderPhase.phase === 'arriving';
        if (resumeSpiderArrival) setSpiderArrivalHold(spiderTeleportHoldForMove);
        gateFxRef.current = true;
        gateAwaitingArrivalRef.current = false;
        setGateSwallow(null);
        setGateArrival({ ...arrival, id: Date.now() });
        if (!arrivalCuePlayed) {
          arrivalCuePlayed = true;
          if (!gateSoundMutedRef.current && !nextState.winner) playMagicGateTeleport();
        }
        // Always restart the relocation cascade from the arriving end: on a
        // normal run this continues the fade-out begun at the gate, and on a
        // re-commit (exit modal closed mid-teleport) it is what brings a
        // half-faded gate back at its new cell.
        runGateArrivalCascade();
        // Re-materialise the pawn at its destination: the frame that hid it at
        // the gate gives way to the arrival scale-up (the position is already
        // final in the state committed above, so the CSS starts from exactly
        // the destination). A captured victim starts its defeat arc in this
        // SAME update — doing it in a second one is what used to wipe the
        // arrival flag (and the pawn with it).
        const defeatTarget = capturedPid && capturedP
          ? { pid: capturedPid, player: capturedP.player, index: capturedP.index }
          : null;
        if (switchLandingForMove) pendingSwitchArrivalRef.current = moveSeq;
        const spiderArrivalComplete = resumeSpiderArrival
          ? () => {
              const phase = spiderTeleportPhaseRef.current;
              if (phase?.id !== moveSeq || phase.phase !== 'arriving') return;
              // Only this Spider arrival receives a one-shot continuation token
              // when the Neon pause invalidates its ordinary movement sequence.
              const resumedSpiderArrival = spiderTeleportResumeIdRef.current === moveSeq;
              if (moveSequenceRef.current !== moveSeq && !resumedSpiderArrival) return;
              if (resumedSpiderArrival) spiderTeleportResumeIdRef.current = null;
              phase.phase = 'attacking';
              setSpiderArrivalHold(null);
              if (spiderPounceForMove) setSpiderPounce(spiderPounceForMove);
            }
          : undefined;
        // Keep the existing Switch arrival callback and its guard unchanged.
        const onTeleportArrivalEnd = switchLandingForMove
          ? () => {
              if (pendingSwitchArrivalRef.current !== moveSeq) return;
              pendingSwitchArrivalRef.current = null;
              emitMagicSwitchTiming('switch-pawn-stop', switchLandingForMove.id, { pid, moveSeq, screenInstance: magicSwitchTestScreenIdRef.current });
              beginMagicSwitchLanding(
                switchLandingForMove.id,
                switchLandingForMove.pid,
                switchLandingForMove.position,
              );
            }
          : spiderArrivalComplete;
        setPieceAnims(prev => ({
          ...prev,
          ...(defeatTarget
            ? {
                [defeatTarget.pid]: {
                  steps: 'defeat' as const,
                  onArrival: () => {
                    if (moveSequenceRef.current !== moveSeq) return;
                    setHomeImpact({ player: defeatTarget.player, index: defeatTarget.index, id: Date.now() });
                    setTimeout(() => setHomeImpact(null), 750);
                    unlockMoveInteraction();
                    setPieceAnims({});
                  },
                },
              }
            : {}),
          [pid]: {
            ...(prev[pid] ?? { steps: null }),
            steps: null,
            teleport: 'arrive' as const,
            onTeleportArrivalEnd,
          },
        }));
        // Note: the mover's `teleport: 'arrive'` flag is intentionally left in
        // place for the ~0.3 s its animation plays. It is cleared by the next
        // move's animation init (and by the swallow stage of a later
        // teleport), so it can never leak onto ordinary movement.
        if (!capturedPid || !capturedP) unlockMoveInteraction();
        return;
      }

      // Double-canon capture: no defeat arc. The victim was hidden at the
      // shatter instant and its token now jumps invisibly into its yard (see
      // PawnToken's captureHidden handling). The settled debris stays
      // visible around the landing cell until the landing-driven fade that
      // onLastHop schedules (see there) — purely cosmetic: the commit
      // already happened above and nothing (turn, AI, input, victory) waits
      // for it. A fresh token guards the short reveal timer, so a
      // pause/restart/new move cancels it.
      if (shotgunEnabledForMove && capturedPid && capturedP) {
        // NOTE: the debris fade/cleanup timers are scheduled in onLastHop
        // (the real landing), NOT here: finishMoveVisuals can also run early
        // via commitMove on the magic resolve-without-landing path, which
        // would consume the one-shot scheduling before the beat even mounts
        // and strand the settled debris. onLastHop is the single landing
        // signal every shotgun move passes through exactly once.
        const revealToken = ++shotgunTokenRef.current;
        shotgunToken = revealToken;
        setPieceAnims(prev => ({ ...prev, [capturedPid]: { steps: null, shotgunHidden: true } }));
        const revealTimer = window.setTimeout(() => {
          if (shotgunTokenRef.current !== revealToken) return;
          setPieceAnims(prev => { const next = { ...prev }; delete next[capturedPid]; return next; });
        }, SHOTGUN_VICTIM_REVEAL_MS);
        shotgunTimersRef.current.push(revealTimer);
        unlockMoveInteraction();
        return;
      }

      if (capturedPid && capturedP) {
        const cp = capturedP;
        // Start defeat arc — captured piece now knows finalXY = home base
        // because game state was just updated with relPos = -1.
        setPieceAnims(prev => ({
          ...prev,
          [capturedPid]: {
            steps: 'defeat',
            onArrival: () => {
              if (moveSequenceRef.current !== moveSeq) return;
              setHomeImpact({ player: cp.player, index: cp.index, id: Date.now() });
              setTimeout(() => setHomeImpact(null), 750);
              unlockMoveInteraction();
              setPieceAnims({});
            },
          },
        }));
      } else {
        // No capture — animation sequence is complete
        unlockMoveInteraction();
        setPieceAnims({});
      }

      // The logical move and ordinary capture/arrival visuals are already
      // committed. Start the pre-mounted landing effect now, after capture
      // visuals have been queued and without introducing a render/frame gap.
      if (switchLandingForMove) {
        switchLandingForMoveDiceRef.current = switchLandingForMove.dice;
        emitMagicSwitchTiming('switch-pawn-stop', switchLandingForMove.id, { pid, moveSeq, screenInstance: magicSwitchTestScreenIdRef.current });
        beginMagicSwitchLanding(
          switchLandingForMove.id,
          switchLandingForMove.pid,
          switchLandingForMove.position,
        );
      }
    };

    // The whole move in one call — used by every path that resolves without
    // waiting for the pawn to land (zero-step, and the exit-modal re-commit).
    const commitMove = () => {
      commitResolvedMove();
      finishMoveVisuals();
    };

    // Record this move's resolution for the Neon exit-modal pause path: when
    // the modal opens mid-move, the commit below is invalidated and re-applied
    // verbatim on close (see resumePausedMove) — on a teleport that re-applies
    // the arrival dressing too, so the pawn always ends on its destination.
    moveCommitRef.current = {
      commit: commitMove,
      state: nextState,
      captured: capturedPid && capturedP
        ? { pid: capturedPid, player: capturedP.player, index: capturedP.index }
        : null,
      teleported,
      shotgun: shotgunEnabledForMove,
      // Magic Mode teleport only. Enough to dress — or re-dress — the sequence
      // if its callbacks were lost (pause, a stale expiry, an unmount, a
      // resumed save): which stage was on screen, and both anchors in board
      // units. Ignored by every other move.
      teleport: teleported
        ? {
            moverPid: pid,
            arrivalX, arrivalY,
            gateX: gateReturnToX, gateY: gateReturnToY,
          }
        : undefined,
    };

    // ── Match stats — increments exactly once per real move (this function
    // already returned early above for non-movable pids), regardless of
    // which commit path below (zero-step vs. onLastHop) resolves it.
    setMoveCount(c => c + 1);
    if (capturedPid) {
      setCaptureCounts(prev => { const next = [...prev]; next[ps] = (next[ps] ?? 0) + 1; return next; });
    }

    const captorNeon = E.PLAYER_NEONS[ps];
    const lastStep = teleported && teleportLanding
      ? { x: teleportLanding[1] + 0.5, y: teleportLanding[0] + 0.5 }
      : (steps.length > 0 ? steps[steps.length - 1] : null);
    const isHomeFinish = pTo === E.FINISHED_POS;
    const previousDanger = dangerPiecesRef.current;
    const nextDanger = getDangerSet(nextState.pieces, nextState.playerSlots);
    // A Spider-eaten mover sits back in its yard because it was broken, not
    // because it slipped away — never voice it as an escape. Strictly
    // Spider-gated: without an eligible Spider landing this is the original
    // expression byte for byte.
    const escapedDanger = previousDanger.has(pid) && !nextDanger.has(pid) && !spiderEligibleLanding;
    const hasNewDanger = Array.from(nextDanger).some(dangerPid => !previousDanger.has(dangerPid));
    // ── التهديد / الهروب board-state diff ── re-scanned from this move's
    // committed outcome, exactly like the danger set above (pure engine helper,
    // same resolution point). One diff serves both halves of the relationship:
    //   • `created`  → التهديد (a *new* threat pair appeared with this move);
    //   • `resolved` → الهروب (a pair that existed before this move is gone:
    //     the threatened piece moved out of its attacker's 1-2 square range,
    //     the attacker moved away, or the piece reached a square that cannot be
    //     captured on).
    // One voice line fires per resolution no matter how many pairs appeared or
    // vanished; the on-board markers (BoardSVG) derive from the same
    // detectThreats over the live committed state, so they persist exactly as
    // long as a threat.
    const nextThreatPairs = E.detectThreats(nextState.pieces);
    const threatDiff = E.diffThreats(threatPairsRef.current, nextThreatPairs);
    const newThreatPairs = threatDiff.created;
    // الهروب — geometry alone is not an escape: a threatened piece that was
    // *captured* by this move also drops out of the threat set, and that moment
    // belongs to الأكل. Anything now sitting back in base (relPos === -1) was
    // eaten, not escaped, so it is filtered out here.
    const escapedPairs = threatDiff.resolved.filter(pair => {
      const escaped = nextState.pieces.find(p => p.player === pair.target.player && p.index === pair.target.index);
      return escaped !== undefined && escaped.relPos !== -1;
    });
    const safeGathering = !hasMixedColorSafeGathering(currentGame.pieces) && hasMixedColorSafeGathering(nextState.pieces);
    const capturedPlayer = capturedP?.player ?? null;
    const movedPiece = nextState.pieces.find(p => p.player === ps && p.index === is)!;
    const enteredSafeStar = !isSafeStarPiece(piece) && isSafeStarPiece(movedPiece);
    const enteredFinalStretch = pFrom < E.TRACK_SIZE && pTo >= E.TRACK_SIZE && pTo < E.FINISHED_POS;
    const exitedHome = pFrom === -1 && pTo === 0;
    const earnedExtraTurn = !nextState.winner && nextState.activePlayer === currentGame.activePlayer;
    const forfeitedThreeSixes = currentGame.dice === 6 && currentGame.consecutiveSixes >= 3;
    const movedAbs = pTo >= 0 && pTo < E.TRACK_SIZE
      ? (E.PLAYER_STARTS[ps] + pTo) % E.MAIN_PATH_SIZE
      : null;
    const nearMiss = movedAbs !== null && nextState.pieces.some(opponent => {
      if (opponent.player === ps || opponent.relPos < 0 || opponent.relPos >= E.TRACK_SIZE) return false;
      const opponentAbs = (E.PLAYER_STARTS[opponent.player] + opponent.relPos) % E.MAIN_PATH_SIZE;
      const distance = Math.abs(opponentAbs - movedAbs);
      return distance === 1 || distance === E.MAIN_PATH_SIZE - 1;
    });
    const opponentBecameNearWin = nextState.playerSlots.some(player => {
      if (isComputer && player === humanPlayer) return false;
      const before = currentGame.pieces.filter(p => p.player === player && p.relPos === E.FINISHED_POS).length;
      const after = nextState.pieces.filter(p => p.player === player && p.relPos === E.FINISHED_POS).length;
      return before < 3 && after === 3;
    });

    const playResolvedVoiceLines = () => {
      if (capturedPid) {
        // الأكل — a piece just ate another piece. Top-priority voice event:
        // the manager cuts off whatever line is playing and starts this one
        // immediately (stacked captures coalesce inside the manager). Fires on
        // every capture resolution — human or AI — at the moment the captor's
        // final hop lands (or immediately for zero-step moves).
        playVoiceLine('الأكل', {
          speaker: ps,
          // The captor's own pawn — echoed on the speaking broadcast so the
          // board-piece speaking pulse (see SpeakingPawnPulse) breathes on the
          // piece that just captured, for exactly this line's audible lifetime.
          // Purely visual: never affects audio selection or scheduling.
          piece: is,
          // رد الأكل — the captured piece's owner (the victim) answers back at
          // the captor: the capture reply is reserved on this line, spoken by
          // the victim, and guaranteed — one reply per coalesced capture-line
          // run (see voice-line-manager).
          replySpeaker: capturedPlayer ?? undefined,
          // The victim's own pawn — the reply's pulse target (it has flown
          // home by the time the reply plays, so the echo breathes on it in
          // its home bay).
          replyPiece: capturedP?.index,
          playersInGame: currentGame.playerSlots,
        });
        if (!isComputer || ps === humanPlayer) playVoiceLine('capture_by_me', { speaker: ps });
        else if (capturedPlayer === humanPlayer) playVoiceLine('captured_by_opponent', { speaker: capturedPlayer ?? ps });
        else playVoiceLine('opponent_captured', { speaker: capturedPlayer ?? ps });
        const captorStreak = captureStreakRef.current?.kind === 'captor' && captureStreakRef.current.player === ps
          ? captureStreakRef.current.count + 1
          : 1;
        const victimStreak = capturedPlayer !== null && captureStreakRef.current?.kind === 'victim' && captureStreakRef.current.player === capturedPlayer
          ? captureStreakRef.current.count + 1
          : 1;
        const nextStreak: CaptureStreak = victimStreak >= captorStreak && capturedPlayer !== null
          ? { kind: 'victim', player: capturedPlayer, count: victimStreak }
          : { kind: 'captor', player: ps, count: captorStreak };
        captureStreakRef.current = nextStreak;
        if (nextStreak.count >= LAUGH_MOCK_STREAK_THRESHOLD) playVoiceLine('laugh_mock', { speaker: ps });
      } else {
        captureStreakRef.current = null;
      }
      if (escapedDanger) playVoiceLine(enteredSafeStar ? 'perfect_escape' : 'danger_escape', { speaker: ps });
      else if (enteredSafeStar) playVoiceLine('safe_zone_entry', { speaker: ps });
      if (safeGathering) playVoiceLine('safe_gathering', { speaker: ps });
      if (exitedHome) playVoiceLine('إخراج_بيدق', { speaker: ps, playersInGame: currentGame.playerSlots });
      if (enteredFinalStretch) playVoiceLine('final_stretch', { speaker: ps });
      // ضمّ — the mover's pawn has run its full circuit: the shared loop, its
      // home column, and this hop just landed it on its final home slot.
      // Spoken by the owning player, `piece` naming the finished pawn on the
      // speaking broadcast. Suppressed for the colour-completing arrival: when
      // this pawn is the colour's last one still out, the moment is the
      // colour finishing the game and belongs to the victory event, not to
      // ضمّ — `nextState.winner` is set by exactly that arrival (including in
      // a continued match, where a later colour's completion is again a
      // finish, not a lap completion).
      if (isHomeFinish) {
        playVoiceLine('piece_home', { speaker: ps });
        if (nextState.winner === null) playVoiceLine('ضمّ', { speaker: ps, piece: is });
      }
      if (nearMiss) playVoiceLine('near_miss', { speaker: ps });
      if (opponentBecameNearWin) playVoiceLine('opponent_near_win', { speaker: ps });
      if (forfeitedThreeSixes) playVoiceLine('forfeit_three_sixes', { speaker: ps });
      else if (earnedExtraTurn) playVoiceLine('extra_turn', { speaker: ps });
      // التهديد — one or more *new* threat pairs appeared with this move.
      // Simultaneous threats are already a single event here; near-
      // simultaneous bursts (threats created by consecutive moves) coalesce
      // further inside the manager's threat run rule, so a burst always
      // yields one line. Spoken by the attacker of the first pair in
      // deterministic scan order — the piece issuing the threat, mirroring
      // how الأكل is spoken by the captor; `piece` names that pawn on the
      // speaking broadcast for future per-piece voice visuals.
      if (newThreatPairs.length > 0) {
        const firstThreat = newThreatPairs[0];
        playVoiceLine('التهديد', {
          speaker: firstThreat.attacker.player,
          piece: firstThreat.attacker.index,
        });
      }
      // الهروب — one or more threat pairs were resolved by this move: a piece
      // that was under threat is out of its attacker's range. Simultaneous
      // escapes are already a single event here (one line per resolution);
      // near-simultaneous bursts coalesce further inside the manager's escape
      // run rule. Spoken by the owner of the escaping piece — the one breathing
      // the sigh of relief — with `piece` naming that pawn on the speaking
      // broadcast. Played after the escape has resolved, never before.
      if (escapedPairs.length > 0) {
        const firstEscape = escapedPairs[0];
        playVoiceLine('الهروب', {
          speaker: firstEscape.target.player,
          piece: firstEscape.target.index,
        });
      }
      // The relief puffs are board visuals, not audio: they fire whether or not
      // voice commentary is enabled, and one puff rides each escaping pawn.
      for (const pair of escapedPairs) spawnEscapeMarker(pair.target.player, pair.target.index);
      if (hasNewDanger) playVoiceLine('danger', { speaker: ps });
      dangerPiecesRef.current = nextDanger;
      threatPairsRef.current = nextThreatPairs;
    };

    // Fix: handle zero-step edge case (piece already at destination, e.g. relPos=0
    // on a 6-roll from base). Apply state immediately and unlock — no animation needed.
    if (steps.length === 0) {
      // Nothing hops, so a gate teleport can never have fired here (every
      // teleport ends on the gate, which takes at least one hop to reach).
      gateFxRef.current = false;
      gateAwaitingArrivalRef.current = false;
      commitMove();
      return;
    }

    setIsAnimating(true);

    // Double-canon moves get exactly the shotgun beat added to their budget,
    // so a healthy sequence is never "recovered" mid-animation while a stuck
    // one still recovers. Every other move keeps its original window.
    const recoveryMs = Math.max(3500, steps.length * (pawnTiming.hopMs + INTER_MS + SQUASH_MS) + Math.max(pawnTiming.hopMs * 3, 500) + 2500)
      + (shotgunEnabledForMove ? SHOTGUN_TOTAL_MS + SHOTGUN_DEBRIS_SETTLE_MS + SHOTGUN_DEBRIS_FADE_MS + 180 : 0);
    clearMoveRecoveryTimer();
    moveRecoveryTimer.current = setTimeout(() => {
      if (moveSequenceRef.current !== moveSeq) return;
      // Safety net only (an animation callback never fired). Replay just the
      // half that is missing, so nothing is ever applied twice:
      //   • not committed  → commit the move (this also dresses a teleport's
      //                      arrival, so the pawn and the gate still end up on
      //                      their final places instead of the pawn staying
      //                      hidden at the gate);
      //   • committed, but the visuals never finished → finish them.
      clearGateArrivalTimer();
      gateAwaitingArrivalRef.current = false;
      // Invalidate any shotgun beat timers (finishMoveVisuals re-tokens its
      // own reveal timer, so the victim still reappears in its yard).
      clearShotgunSequence();
      if (!resolvedCommitted) commitResolvedMove();
      if (!visualsDone) finishMoveVisuals();
      setPieceAnims({});
      setSpiderArrivalHold(null);
      setSpiderPounce(null);
      setHomeImpact(null);
      unlockMoveInteraction();
    }, recoveryMs);

    // onLastHop fires when the captor's FINAL step physically lands on the tile.
    // This is the earliest safe moment to resolve captures and pass the turn.
    let lastHopCallCount = 0;
    const onLastHop = () => {
      if (moveSequenceRef.current !== moveSeq) return;
      lastHopCallCount += 1;
      emitMagicSwitchTiming('last-hop-end', moveSeq, { pid, call: lastHopCallCount, currentSeq: moveSequenceRef.current, screenInstance: magicSwitchTestScreenIdRef.current });
      commitResolvedMove();

      if (teleported) {
        // The pawn has landed ON the gate: it implodes into the spiral (the
        // gate's own swallow light, fired here because the pawn is only now
        // physically on the cell), and the arrival half is applied one beat
        // later — after the swallow has read. Nothing else touches the board
        // in between: the gate relocation waits for the arrival, so it can
        // never start before the pawn has left.
        // The gate starts twisting away at its OLD cell now (state has not
        // moved yet, so this paints exactly there), finishing before the
        // arrival commits the new position — hence no visible jump.
        gateFxRef.current = true;
        gateAwaitingArrivalRef.current = true;
        setGatePhase('out');
        setGateSwallow({ x: gateReturnToX, y: gateReturnToY, id: Date.now() });
        if (!swallowCuePlayed) {
          swallowCuePlayed = true;
          if (!gateSoundMutedRef.current && !nextState.winner) playMagicGateSwallow();
        }
        setPieceAnims(prev => ({
          ...prev,
          // Drop any stale arrival flag HERE (never from the normal init path,
          // which would clear it on the same tick the arrival is created).
          [pid]: { steps: null, teleport: true },
        }));
        clearGateArrivalTimer();
        gateArrivalTimer.current = setTimeout(() => {
          if (moveSequenceRef.current !== moveSeq || visualsDone) return;
          finishMoveVisuals();
        }, SWALLOW_MS);
        return;
      }

      // Double-canon debris lifecycle, event-driven from THIS real landing:
      // the settled debris (mounted since the shatter) lingers a short
      // settle, then fades out together and the overlay unmounts — purely
      // cosmetic, scheduled after the commit above and gating nothing.
      // Sequence-guarded + id-guarded so a stale timer can never clear a
      // newer beat; clearShotgunSequence (new move/pause/recovery) cancels
      // both timers and drops the run immediately instead.
      if (shotgunEnabledForMove && capturedPid && capturedP && !debrisScheduled) {
        debrisScheduled = true;
        // The landing cue rides the same run identity: quiet weight under the
        // theme's own pawn-step sound, and never a second explosion. Fired here
        // (the physical landing) rather than scheduled at the beat, because the
        // hop's length follows the pawn-speed slider.
        if (shotgunSoundAllowedRef.current) playCaptureShotgunLanding(moveSeq);
        const fadeTimer = window.setTimeout(() => {
          if (moveSequenceRef.current !== moveSeq) return;
          setShotgunDebrisFadeFor(cur => (cur === moveSeq ? cur : moveSeq));
        }, SHOTGUN_DEBRIS_SETTLE_MS);
        const cleanTimer = window.setTimeout(() => {
          if (moveSequenceRef.current !== moveSeq) return;
          setShotgunRun(cur => (cur?.id === moveSeq ? null : cur));
          setShotgunDebrisFadeFor(cur => (cur === moveSeq ? null : cur));
        }, SHOTGUN_DEBRIS_SETTLE_MS + SHOTGUN_DEBRIS_FADE_MS + 60);
        shotgunTimersRef.current.push(fadeTimer, cleanTimer);
      }
      finishMoveVisuals();
    };

    // ── Double-canon beat orchestration (shotgun moves only) ────────────────
    // Fires when the APPROACH hops land on the pre-victim cell: mount the lazy
    // overlay and schedule, on the fixed beat, the victim's hide at the
    // shatter instant and the attacker's final hop at the beat's end. The
    // final hop's landing runs the untouched onLastHop above — the engine
    // commit, voice lines and capture SFX happen at exactly today's moment.
    const beginShotgunBeat = () => {
      if (moveSequenceRef.current !== moveSeq) return;
      const tk = ++shotgunTokenRef.current;
      shotgunToken = tk;
      setShotgunDebrisFadeFor(null);
      setShotgunRun({
        id: moveSeq,
        attackerPlayer: ps,
        victimPlayer: capturedP!.player,
        attackerPid: pid,
        victimPid: capturedPid!,
        attackerX: holdAnchor.x,
        attackerY: holdAnchor.y,
        victimX: victimAnchor![0],
        victimY: victimAnchor![1],
        attackerScale: shotgunAttackerScale,
        victimScale: shotgunVictimScale,
        theme: shotgunTheme,
      });
      // Audio: one call, one clock, one run identity. Every offset is an
      // exported shotgun constant (the same numbers the overlay's CSS uses), and
      // sound-manager anchors them to the animation's real start frame. The
      // fragment settle is SHATTER + the exported flight time, so the debris
      // ticks land on the moment the pieces actually come to rest.
      if (shotgunSoundAllowedRef.current) {
        playCaptureShotgunSequence(moveSeq, {
          draw: 0,
          cock1: SHOTGUN_COCK1_AT_MS,
          cock2: SHOTGUN_COCK2_AT_MS,
          blast: SHOTGUN_FIRE_AT_MS,
          shatter: SHOTGUN_SHATTER_AT_MS,
          debris: SHOTGUN_SHATTER_AT_MS + SHOTGUN_FRAGMENT_MS,
        });
      }
      const scheduleShotgun = (ms: number, fn: () => void) => {
        const id = window.setTimeout(() => {
          if (shotgunTokenRef.current !== tk || moveSequenceRef.current !== moveSeq) return;
          fn();
        }, ms);
        shotgunTimersRef.current.push(id);
      };
      // Attacker poses (spread preserves the approach anim's steps/hold):
      // aim tremble while lining up, hard recoil kick at FIRE, cleared
      // ~320ms later (the final-hop anim replacement drops it anyway).
      scheduleShotgun(SHOTGUN_AIM_PULSE_AT_MS, () => {
        setPieceAnims(prev => prev[pid]
          ? { ...prev, [pid]: { ...prev[pid], shotgunPose: 'aim' as const } }
          : prev);
      });
      scheduleShotgun(SHOTGUN_FIRE_AT_MS, () => {
        setPieceAnims(prev => prev[pid]
          ? { ...prev, [pid]: { ...prev[pid], shotgunPose: 'recoil' as const } }
          : prev);
      });
      scheduleShotgun(SHOTGUN_FIRE_AT_MS + 320, () => {
        setPieceAnims(prev => prev[pid]?.shotgunPose
          ? { ...prev, [pid]: { ...prev[pid], shotgunPose: undefined } }
          : prev);
      });
      // Impact freeze: at IMPACT the victim token takes its hit-kick jolt
      // (CSS kick+squash along --sg-kx/--sg-ky) and holds; the shatter timer
      // below replaces this entry with the hidden yard jump, so the frozen
      // flag never outlives the beat.
      scheduleShotgun(SHOTGUN_IMPACT_AT_MS, () => {
        setPieceAnims(prev => prev[capturedPid!]
          ? { ...prev, [capturedPid!]: { ...prev[capturedPid!], shotgunFrozen: true } }
          : prev);
      });
      scheduleShotgun(SHOTGUN_SHATTER_AT_MS, () => {
        // The victim token hides; the overlay's fragments (already mounted,
        // opacity 0 until this instant) visibly ARE the pawn breaking apart.
        setPieceAnims(prev => ({ ...prev, [capturedPid!]: { steps: null, shotgunHidden: true } }));
      });
      scheduleShotgun(SHOTGUN_FINAL_HOP_AT_MS, () => {
        setPieceAnims(prev => ({
          ...prev,
          [pid]: { steps: [finalStep!], startX: holdAnchor.x, startY: holdAnchor.y, onLastHop },
        }));
      });
      // No fixed overlay tail: the overlay (settled debris) unmounts from
      // the final hop's real landing signal in finishMoveVisuals — settle,
      // coordinated fade, then a guarded cleanup. If the landing callback
      // is ever lost, the move recovery timer clears the sequence instead.
    };
    const onApproachDone = () => { beginShotgunBeat(); };

    // ── Spider awareness — visual departure from a detection cell ────────────
    // The logical commit only lands on the final hop, so the watch must drop
    // the vacated side the MOMENT the pawn physically starts leaving: otherwise
    // the Spider would keep staring at an emptied cell for the whole hop run.
    // Passing straight onto the other detection cell claims it immediately, so
    // attention glides across instead of relaxing in between (State E). A
    // teleport masks the departure only — its destination appears a beat later
    // with the arrival dressing, so it is never pre-claimed.
    if (magicSpiderOn && spiderNeighbors) {
      const spiderDepartSide = spiderAlertSideOfCell(E.getGridPos(ps, pFrom), spiderNeighbors);
      if (spiderDepartSide) {
        const spiderLandSide = teleported
          ? null
          : spiderAlertSideOfCell(E.getGridPos(ps, pTo), spiderNeighbors);
        spiderAlertMaskRef.current = { side: spiderDepartSide, pieces: currentGame.pieces };
        if (spiderLandSide && spiderLandSide !== spiderDepartSide) {
          const spiderClock = spiderAlertClockRef.current;
          spiderClock[spiderLandSide] = ++spiderClock.n;
        }
        recomputeSpiderAlert(currentGame.pieces);
      }
    }

    // Set initial animation state:
    // • Moving piece: hop sequence with actual rendered start position for axis-diff
    // • Captured piece (if any): null steps → holds at current visual tile
    //   (game state hasn't changed yet so getPieceXY returns its track position)
    // • Everyone else: null (spring-to-current, effectively a no-op)
    const initAnims: Record<string, PieceAnim> = {};
    currentGame.pieces.forEach(p => {
      initAnims[E.pieceId(p.player, p.index)] = { steps: null };
    });
    if (shotgunEnabledForMove) {
      // Approach hops only, holding on the pre-victim cell; the final hop is
      // scheduled by beginShotgunBeat at the end of the fixed beat. A 1-step
      // capture is already on that cell: it simply waits out a short settle.
      if (approachSteps.length > 0) {
        initAnims[pid] = { steps: approachSteps, startX, startY, holdAtLastStep: true, onLastHop: onApproachDone };
      } else {
        initAnims[pid] = { steps: null, startX, startY };
        const settleToken = ++shotgunTokenRef.current;
        shotgunToken = settleToken;
        const settleTimer = window.setTimeout(() => {
          if (shotgunTokenRef.current !== settleToken || moveSequenceRef.current !== moveSeq) return;
          beginShotgunBeat();
        }, SHOTGUN_ONE_STEP_SETTLE_MS);
        shotgunTimersRef.current.push(settleTimer);
      }
    } else {
      initAnims[pid] = { steps, startX, startY, onLastHop };
    }
    // Do NOT set capturedPid to 'defeat' here — it waits for onLastHop.
    // A teleport needs no special seeding: it hops to the gate like any other
    // move, and the swallow/arrival stages are applied from onLastHop and its
    // timer, so the saved snapshot already carries the final state (see
    // saveGameState) for the whole sequence.
    setPieceAnims(initAnims);
  }, [clearMoveRecoveryTimer, clearGateArrivalTimer, pawnTiming.hopMs, isClassic, unlockMoveInteraction, spawnEscapeMarker, triggerMagicReveal, magicGateOn, magicDiceOn, magicSpiderOn, spiderCell, spiderNeighbors, magicSwitchOn, runGateArrivalCascade, beginMagicSwitchLanding, recomputeSpiderAlert, clearShotgunSequence]); // stable — reads game/isAnimating via refs

  // ── Piece click ───────────────────────────────────────────────────────────
  // Non-movable pawns no longer swallow the tap — their onClick now calls here
  // too. When the tapped piece isn't movable, we look up its grid cell and
  // redirect to the first movable pawn on that same cell (current player's
  // piece stacked with opponents). If none, the tap is a no-op.
  const handlePieceClick = useCallback((pid: string) => {
    if (!isHumanTurn || isAnimatingRef.current || magicBusy) return;
    const currentGame = gameRef.current;

    // Fast path: piece is already movable — move it directly.
    if (currentGame.movable.includes(pid)) {
      triggerMove(pid);
      return;
    }

    // Redirect: find a movable pawn that shares the same board cell.
    if (currentGame.phase !== 'selecting' || !currentGame.movable.length) return;
    const [ps, is] = pid.split(':').map(Number);
    const tapped = currentGame.pieces.find(p => p.player === ps && p.index === is);
    if (!tapped || tapped.relPos < 0 || tapped.relPos === E.FINISHED_POS) return;
    const tappedGp = E.getGridPos(tapped.player, tapped.relPos);
    if (!tappedGp) return;

    const redirect = currentGame.movable.find(mpid => {
      const [mp, mi] = mpid.split(':').map(Number);
      const mpiece = currentGame.pieces.find(p => p.player === mp && p.index === mi);
      if (!mpiece || mpiece.relPos < 0) return false;
      const mgp = E.getGridPos(mpiece.player, mpiece.relPos);
      return mgp && mgp[0] === tappedGp[0] && mgp[1] === tappedGp[1];
    });
    if (redirect) {
      triggerMove(redirect);
    }
  }, [isHumanTurn, isNeon, isClassic, isDz, triggerMove, magicBusy]);

  // ── Screen-entry audio — pause menu BGM the instant gameplay starts, play
  // the active theme's welcome jingle once, and resume BGM (if still enabled
  // in Settings) the moment this screen unmounts back to a menu. Empty deps:
  // this must fire exactly once per real board entry/exit. "Play Again"
  // (handleRestart) resets game state in place without unmounting this
  // component, so it correctly does not replay the jingle or re-cycle BGM.
  useEffect(() => {
    pauseBgmForGameplay();
    if (isNeon) playNeonWelcomeJingle();
    else if (isClassic) playClassicWelcomeJingle();
    else if (isDz) playDzWelcomeJingle();
    playVoiceLine('بداية_اللعبة');
    dangerPiecesRef.current = getDangerSet(gameRef.current.pieces, gameRef.current.playerSlots);
    // Seed the threat baseline (also covers saved-game loads): pre-existing
    // threats never fire on entry, only threats created by a real move.
    threatPairsRef.current = E.detectThreats(gameRef.current.pieces);
    // A magic gate teleport has no stage to resume: the saved state already
    // holds the pawn's and the gate's final cells, so the board simply opens
    // with both in place — nothing is re-rolled, nothing is lost.
    return () => { stopVoiceLines(); resumeBgmForMenu(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Background pause listener (T1-01) ─────────────────────────────────────
  // `visibilitychange` is what every WebView fires on minimise / app-switch;
  // `pagehide` covers the app being killed outright. BGM is already stopped by
  // sound-manager on the same events — this is the game-turn half of it. Voice
  // lines are silenced immediately on hide (audio the player cannot hear
  // anyway); nothing else is torn down, so there is no resume protocol to get
  // wrong: on return, `appHidden` simply flips back and the effects re-arm.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onHide = () => {
      switchSoundAllowedRef.current = false;
      stopMagicSwitchFloat();
      setAppHidden(true);
      stopVoiceLines();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide();
      else setAppHidden(false);
    };
    // A real page unload cannot resume, so it is the one environment event
    // that aborts a pending choice (a mere hidden tab only pauses it).
    const onPageHideAbort = () => abortMagicSwitchSelection();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pagehide', onPageHideAbort);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('pagehide', onPageHideAbort);
    };
  }, []);

  // ── Win haptic — fires exactly once, the moment game.winner is first set ─
  useEffect(() => {
    if (game.winner === null) return;
    vibrateCaptureOrWin();
  }, [game.winner]);

  // ── Match duration + victory fanfare — fires exactly once, the moment
  // game.winner is first set. Kept as its own effect (separate from the
  // haptics effect above) so neither can affect the other's firing
  // conditions. Reuses each theme's existing welcome-jingle cue as the
  // victory fanfare rather than introducing new synthesized audio.
  useEffect(() => {
    if (game.winner === null) return;
    setMatchDurationMs(Date.now() - matchStartRef.current);
    if (isNeon) playNeonWelcomeJingle();
    else if (isClassic) playClassicWelcomeJingle();
    else if (isDz) playDzWelcomeJingle();
    playVoiceLine('win', { speaker: game.winner ?? undefined });
  }, [game.winner]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auto-pass when no valid moves — blocked while animation is in flight ─
  useEffect(() => {
    if (appHidden || showExitConfirm || game.phase !== 'selecting' || game.movable.length > 0 || game.winner || isAnimating || magicBusy) return;
    // All still in home + not a 6: nothing can leave, so pass through faster.
    // Every other no-move case (pawns already on the track) keeps the 1080ms beat.
    const allHome = game.pieces
      .filter(p => p.player === game.activePlayer)
      .every(p => p.relPos === -1);
    const passMs = allHome && game.dice !== 6 ? 400 : 1080;
    const t = setTimeout(() => setGame(E.autoPassTurn), passMs);
    return () => clearTimeout(t);
  }, [appHidden, showExitConfirm, game.phase, game.movable.length, game.winner, isAnimating, magicBusy]);

  // ── AI roll ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (appHidden || showExitConfirm || !isComputer || game.activePlayer === humanPlayer) return;
    if (game.phase !== 'rolling' || rolling || game.winner || magicBusy) return;
    playVoiceLine('ai_thinking', { speaker: game.activePlayer });
    const t = setTimeout(handleRoll, 620 + Math.random() * 320);
    return () => clearTimeout(t);
  }, [appHidden, showExitConfirm, isComputer, game.activePlayer, game.phase, rolling, game.winner, handleRoll, magicBusy]);

  // ── AI move — blocked while animation is in flight ────────────────────────
  useEffect(() => {
    if (appHidden || showExitConfirm || !isComputer || game.activePlayer === humanPlayer) return;
    if (game.phase !== 'selecting' || !game.movable.length || game.winner || isAnimating || magicBusy) return;
    const pid = E.aiPickMove(game);
    if (!pid) return;
    const t = setTimeout(() => triggerMove(pid), 480);
    return () => clearTimeout(t);
  }, [appHidden, showExitConfirm, isComputer, game.activePlayer, game.phase, game.movable.length, game.winner, isAnimating, triggerMove, magicBusy]);

  // ── Auto-move: single actionable choice ──────────────────────────────────
  // Human turns only. When the roll's legal moves collapse to one real option
  // (a single movable pawn, an all-home 6 roll where every exit is identical,
  // or pawns stacked on the same square — see E.getAutoMovePawn), skip the
  // manual tap and move directly, mirroring the AI-move effect above.
  // Genuinely distinct legal moves keep the tap-to-choose flow. Disjoint from
  // the no-move auto-pass effect above: that one only fires when movable is
  // empty, this one only when it is not — the two can never conflict.
  useEffect(() => {
    if (appHidden || showExitConfirm || !isHumanTurn || game.phase !== 'selecting' || game.winner || isAnimating || magicBusy) return;
    const pid = E.getAutoMovePawn(game);
    if (!pid) return;
    const t = setTimeout(() => triggerMove(pid), 480);
    return () => clearTimeout(t);
  }, [appHidden, showExitConfirm, isHumanTurn, game.activePlayer, game.phase, game.movable.length, game.winner, isAnimating, triggerMove, magicBusy]);

  // ── Magic Mode step 4A/4B: the magic-forced move ──────────────────────────
  // Fires once the reveal has finished — or directly at load/resume, where no
  // reveal is replayed — while game.magicForced is pending. Exactly once per
  // landing: the pending record is cleared inside the forced move's single
  // commit (resolveMagicForcedMove / applyRedBackwardMove at the triggerMove
  // seam), and triggerMove's synchronous isAnimatingRef lock absorbs
  // StrictMode double-invocations and every effect re-run while the hop is in
  // flight.
  useEffect(() => {
    if (!magicDiceOn) return;
    const mf = game.magicForced;
    if (!mf) return;
    if (magicRevealController.active || isAnimatingRef.current || appHidden || showExitConfirm) return;
    const piece = game.pieces.find(p => E.pieceId(p.player, p.index) === mf.pawnId);
    // Normal (4A, rule 4): pos + N overshooting the finish loses the forced
    // move. Red (4B): backward move is only defined on the main track (0..50)
    // and the formula always lands on 0..50, so only an off-track/missing piece
    // is invalid. Either way: just clear the pending effect; the turn outcome
    // stays the landing move's.
    const invalid = game.winner !== null || !piece
      || (mf.kind === 'red'
        ? (piece.relPos < 0 || piece.relPos >= E.TRACK_SIZE)
        : (piece.relPos === -1 || piece.relPos + mf.value > E.FINISHED_POS));
    if (invalid) {
      setGame(prev => (prev.magicForced ? { ...prev, magicForced: undefined } : prev));
      return;
    }
    // Rule 3/4 (a): had the landing move already earned an extra roll?
    const earnedExtra = game.activePlayer === mf.mover;
    // The mover's die DISPLAYS N for the forced move (same lastDice/animDice
    // state a resolved roll sets) — no tumble, no sound, no voice.
    if (game.activePlayer === mf.mover) setAnimDice(mf.value);
    setLastDice(prev => {
      if (prev[mf.mover] === mf.value) return prev;
      const next = [...prev];
      next[mf.mover] = mf.value;
      return next;
    });
    const preState: E.GameState = {
      ...game,
      activePlayer: mf.mover,
      dice: mf.value,
      diceRolled: true,
      phase: 'selecting',
      movable: [mf.pawnId],
      // Rule 3/4: the magic value can never grow the six streak nor trip the
      // three-sixes forfeit — the carried streak stays below the forfeit edge.
      consecutiveSixes: Math.min(game.consecutiveSixes, 2),
    };
    triggerMove(mf.pawnId, { preState, landingState: game, earnedExtra });
  }, [game, magicRevealController.active, isAnimating, appHidden, showExitConfirm, magicDiceOn, triggerMove]);

  // ── Human idle reminder: 10s without rolling or moving ──────────────────
  useEffect(() => {
    if (appHidden || showExitConfirm || !isHumanTurn || game.winner || rolling || isAnimating || magicBusy) return;
    if (game.phase !== 'rolling' && game.phase !== 'selecting') return;
    const t = setTimeout(() => playVoiceLine('turn_reminder', { speaker: humanPlayer }), TURN_REMINDER_IDLE_MS);
    return () => clearTimeout(t);
  }, [appHidden, showExitConfirm, isHumanTurn, game.activePlayer, game.phase, game.diceRolled, game.movable.length, game.winner, rolling, isAnimating, magicBusy]);

  // ── Cleanup ───────────────────────────────────────────────────────────────
  useEffect(() => () => {
    rollSequenceRef.current += 1;
    rollingRef.current = false;
    // Invalidate hop/arrival callbacks before a replacement screen takes over.
    moveSequenceRef.current += 1;
    pendingSwitchArrivalRef.current = null;
    pendingSwitchEffectStartRef.current = null;
    // Step 3: a pending choice dies with the screen — timers cleared, waiter
    // resolved null, highlights dropped, mover lock released by unmount.
    abortMagicSwitchSelection();
    switchEffectControllerRef.current?.cancel();
    switchEffectControllerRef.current = null;
    activeSwitchLandingRef.current = null;
    switchPawnPhaseControllersRef.current.clear();
    // Step 4: a swap that is mid-flight unmounts with the screen. The swap has
    // already committed its final state (or has not committed at all), so the
    // only thing to do is release the lock and drop the effect.
    switchSwapFxRef.current?.cancel();
    if (pendingSwapKickRef.current !== null) {
      window.cancelAnimationFrame(pendingSwapKickRef.current);
      pendingSwapKickRef.current = null;
    }
    switchSwapRunRef.current = null;
    switchSwapLiftRef.current.clear();
    switchMarkerHandoffRef.current = null;
    switchTargetLayerRef.current = null;
    selectionChosenRef.current = null;
    clearRollTimers();
    clearMoveRecoveryTimer();
    clearGateArrivalTimer();
    clearGateRelocateTimers();
    // Double-canon timers die with the screen (token bump + clear; the state
    // updates are no-ops on an unmounting tree but keep the refs honest). The
    // audio beat is retired explicitly too — this path does not go through
    // clearShotgunSequence, and a save-and-exit mid-beat must not leave cues
    // scheduled behind the departing screen.
    shotgunTokenRef.current += 1;
    clearShotgunTimers();
    cancelCaptureShotgunSfx();
  }, [clearMoveRecoveryTimer, clearRollTimers, clearGateArrivalTimer, clearGateRelocateTimers, clearShotgunTimers]);

  // ── Neon only: fully pause the board while the exit modal is open ─────────
  // The modal's backdrop is intentionally semi-transparent (the board shows
  // through, blurred and dimmed). On the Neon board, bright light animations
  // are perpetually running underneath — border/frame pulses, glowing exit
  // chevrons, tile glows, scan sweep, panel glows — plus any in-flight hop /
  // VFX / dice roll; they bleed through the overlay as the visible flicker.
  // The Classic and DZ boards are nearly static under the same backdrop, so
  // no pause is needed there and this whole path is gated to Neon.
  //
  // While the modal is open:
  //   • the board's continuous animations settle to their dim resting values
  //     (the `paused` props → SETTLE_TRANSITION),
  //   • in-flight VFX are cleared so no new flash can mount,
  //   • the in-flight move's commit and self-heal recovery are invalidated
  //     (the moveSequenceRef bump), so no game state changes under the modal.
  // When it closes, the pulses resume from their resting keyframes and the
  // paused move resolves exactly as it would have (resumePausedMove), so the
  // game never appears stuck — even if the modal is dismissed within a
  // second of being opened mid-move.
  useEffect(() => {
    if (!isNeon) return;
    if (showExitConfirm) {
      moveSequenceRef.current += 1;
      pendingSwitchArrivalRef.current = null;
      clearMoveRecoveryTimer();
      setShockwave(null);
      setHomeImpact(null);
      setHomeFinishVFX(null);
      const spiderTeleportPhase = spiderTeleportPhaseRef.current;
      if (spiderTeleportPhase?.phase === 'arriving') {
        spiderTeleportResumeIdRef.current = spiderTeleportPhase.id;
      } else if (spiderTeleportPhase?.phase === 'attacking') {
        // The attack has already started; resume the authoritative yard state
        // without replaying the Spider or keeping the pawn held at the exit.
        spiderTeleportPhase.phase = 'complete';
        spiderTeleportResumeIdRef.current = null;
      }
      setSpiderPounce(null);
      setSpiderArrivalHold(null);
      hopBurstLayerRef.current?.clear();
      // Teleport FX must not run behind the modal: stop the pending arrival and
      // drop the flashes. The gate is left at rest; on close the move is
      // re-applied and the sequence is recovered (see resumePausedMove).
      clearGateArrivalTimer();
      gateFxRef.current = false;
      gateAwaitingArrivalRef.current = false;
      setGateSwallow(null);
      setGateArrival(null);
      setGatePhase('idle');
      // Double-canon beat must not run behind the modal either: drop the
      // overlay and invalidate its timers; resumePausedMove re-commits the
      // move instantly on close (see its shotgun branch).
      clearShotgunSequence();
    } else {
      resumePausedMove();
    }
  }, [showExitConfirm, isNeon, clearMoveRecoveryTimer, clearGateArrivalTimer, resumePausedMove, clearShotgunSequence]);

  // ── Continue after a finish (placement play) ──────────────────────────────
  // Lifts the victory pause: the finished colour leaves the rotation (its
  // pieces are all home and nextPlayer skips it from here on), the turn
  // passes to the next colour still playing, and the ordinary rolling loop
  // takes over until the next colour finishes — where the same choice is
  // offered again while two or more colours remain. No timers to clear and no
  // animation to unlock: the pause sits on phase 'done' with no roll or move
  // in flight, so the whole handoff is one engine transition.
  const handleContinuePlay = useCallback(() => {
    setGame(prev => E.continueAfterFinish(prev));
  }, []);

  // ── Restart ───────────────────────────────────────────────────────────────
  const handleRestart = useCallback(() => {
    rollSequenceRef.current += 1;
    rollingRef.current = false;
    clearRollTimers();
    setRolling(false);
    setAnimDice(1);
    setJustLanded(false);
    setLastDice([0,0,0,0]);
    unlockMoveInteraction();
    pendingSwitchArrivalRef.current = null;
    pendingSwitchEffectStartRef.current = null;
    stopMagicSwitchFloat();
    abortMagicSwitchSelection();
    selectionChosenRef.current = null;
    switchEffectControllerRef.current?.cancel();
    activeSwitchLandingRef.current = null;
    setMagicSwitchLanding(null);
    setPieceAnims({});
    setSpiderPounce(null);
    spiderSilkController.reset();
    setShockwave(null);
    setHomeImpact(null);
    setHomeFinishVFX(null);
    clearGateArrivalTimer();
    clearGateRelocateTimers();
    gateFxRef.current = false;
    gateAwaitingArrivalRef.current = false;
    setGateSwallow(null);
    setGateArrival(null);
    setGatePhase('idle');
    // A restart owns the board: any shotgun beat in flight is dropped and its
    // timers invalidated so nothing can fire into the fresh match.
    clearShotgunSequence();
    const freshGame = E.createGame(config.players, config.rule === 'quick' ? 2 : 4, playerSlots);
    const newGame = config.magicMode ? setupMagicTools(freshGame, magicTools, true) : freshGame;
    setGame(newGame);
    setSpider(magicTools.spider ? chooseMagicSpiderPlacement(newGame, false) : null);
    dangerPiecesRef.current = getDangerSet(newGame.pieces, newGame.playerSlots);
    threatPairsRef.current = E.detectThreats(newGame.pieces);
    captureStreakRef.current = null;
    stopVoiceLines();
    playVoiceLine('بداية_اللعبة');
    setRestartKey(k => k + 1);
    // Reset match stats for the new match — this instance never unmounts on
    // restart (same key="game" in App.tsx), so these must be cleared here.
    setMoveCount(0);
    setCaptureCounts([0, 0, 0, 0]);
    setMatchDurationMs(0);
    matchStartRef.current = Date.now();
  }, [clearRollTimers, clearGateArrivalTimer, clearGateRelocateTimers, config.players, config.rule, config.magicMode, magicTools, playerSlots, unlockMoveInteraction, clearShotgunSequence]);

  // ── Placement play availability — while the victory pause is up, how many
  // colours are still on the board? Two or more → the match can be continued
  // for the remaining places; one or zero → the standings are final (a lone
  // remaining colour is last by elimination).
  const colorsStillPlaying = game.winner === null ? 0 : game.playerSlots.filter(slot =>
    !game.pieces.filter(p => p.player === slot).every(p => p.relPos === E.FINISHED_POS)).length;

  // ── Status text ───────────────────────────────────────────────────────────
  const statusMsg =
    game.message
    || (game.phase === 'selecting' && game.movable.length
        ? (lang === 'ar' ? 'انقر على قطعة' : 'Sélectionner une pièce')
        : game.phase === 'rolling' && !isHumanTurn && !rolling
        ? (lang === 'ar' ? 'انتظر الكمبيوتر…' : 'IA réfléchit…')
        : '');

  return (
    <motion.div
      key={restartKey}
      {...(MAGIC_SWITCH_TIMING_ENABLED ? {
        'data-magic-switch-render-count': magicSwitchTestRenderCountRef.current,
        'data-magic-switch-time-scale': magicSwitchEffectTimeScale,
      } : {})}
      className="absolute inset-0 z-20 flex flex-col overflow-hidden select-none"
      style={{ background: isClassic
        ? [
            // Cinematic vignette — edges fall to deep purple, centre stays warm
            'radial-gradient(ellipse 105% 105% at 50% 50%, transparent 42%, rgba(8,3,18,0.72) 100%)',
            // Gold stardust — sparse tiny glints at very low opacity
            'radial-gradient(circle at 12% 22%, rgba(255,220,100,0.10) 0px, transparent 1.5px)',
            'radial-gradient(circle at 80% 15%, rgba(255,220,100,0.08) 0px, transparent 1px)',
            'radial-gradient(circle at 44% 75%, rgba(255,220,100,0.09) 0px, transparent 1.5px)',
            'radial-gradient(circle at 90% 68%, rgba(255,220,100,0.07) 0px, transparent 1px)',
            'radial-gradient(circle at 28% 90%, rgba(255,220,100,0.08) 0px, transparent 1.5px)',
            'radial-gradient(circle at 67% 38%, rgba(255,220,100,0.06) 0px, transparent 1px)',
            'radial-gradient(circle at 55% 8%,  rgba(255,220,100,0.07) 0px, transparent 1.5px)',
            // Warm golden spotlight — soft ellipse behind the board like a light from above
            'radial-gradient(ellipse 56% 50% at 50% 52%, rgba(255,200,60,0.065) 0%, transparent 72%)',
            // Diamond grid — slightly more visible for premium texture
            'repeating-linear-gradient(45deg,  rgba(201,162,39,0.10) 0px, rgba(201,162,39,0.10) 1px, transparent 1px, transparent 32px)',
            'repeating-linear-gradient(-45deg, rgba(201,162,39,0.10) 0px, rgba(201,162,39,0.10) 1px, transparent 1px, transparent 32px)',
            // Purple base
            'radial-gradient(ellipse 90% 70% at 50% 42%, #3d2566 0%, #2d1b4e 45%, #1a0f30 100%)',
          ].join(', ')
        : isDz
        ? [
            // Velvet vignette — lets the board remain the focal point.
            'radial-gradient(ellipse 110% 105% at 50% 48%, transparent 36%, rgba(0,18,9,0.68) 100%)',
            // A diffuse ivory aurora — an artistic echo of Algeria’s white field,
            // diffused through the emerald instead of rendered as a literal flag.
            'radial-gradient(ellipse 72% 74% at 76% 46%, rgba(251,255,248,0.15) 0%, rgba(241,251,240,0.07) 34%, transparent 72%)',
            // Crescent shadow and light: the shifted emerald cutout sits over a
            // soft ivory moon, leaving an oversized, atmospheric crescent at right.
            'radial-gradient(circle at 84.5% 61%, rgba(0,57,29,0.86) 0%, rgba(0,57,29,0.86) 12.1%, transparent 12.6%)',
            'radial-gradient(circle at 80.5% 61%, rgba(247,255,247,0.16) 0%, rgba(231,249,234,0.09) 14.8%, transparent 15.4%)',
            // Five restrained red glints form a star-like constellation beside the
            // crescent, a nod to the national emblem without turning into an icon.
            'radial-gradient(circle at 92.0% 50.0%, rgba(218,50,57,0.34) 0px, rgba(218,50,57,0.22) 1.5px, transparent 3px)',
            'radial-gradient(circle at 89.4% 47.2%, rgba(218,50,57,0.30) 0px, rgba(218,50,57,0.18) 1.2px, transparent 2.8px)',
            'radial-gradient(circle at 94.7% 47.2%, rgba(218,50,57,0.30) 0px, rgba(218,50,57,0.18) 1.2px, transparent 2.8px)',
            'radial-gradient(circle at 90.4% 53.2%, rgba(218,50,57,0.27) 0px, rgba(218,50,57,0.16) 1.1px, transparent 2.6px)',
            'radial-gradient(circle at 93.6% 53.2%, rgba(218,50,57,0.27) 0px, rgba(218,50,57,0.16) 1.1px, transparent 2.6px)',
            // Fine ivory zellige lines add depth at the dice-card perimeter.
            'repeating-linear-gradient(45deg, rgba(235,251,237,0.035) 0px, rgba(235,251,237,0.035) 1px, transparent 1px, transparent 42px)',
            'repeating-linear-gradient(-45deg, rgba(235,251,237,0.035) 0px, rgba(235,251,237,0.035) 1px, transparent 1px, transparent 42px)',
            // Green-and-ivory silk sweep — #006233 remains the prominent anchor.
            'linear-gradient(112deg, #003c1f 0%, #006233 34%, #0b6e3b 47%, #174a2d 62%, #062d18 100%)',
          ].join(', ')
        : isFlag
        ? [
            'radial-gradient(ellipse 110% 100% at 50% 48%, transparent 38%, rgba(0,20,10,0.62) 100%)',
            'radial-gradient(ellipse 55% 70% at 72% 50%, rgba(248,245,238,0.10) 0%, rgba(248,245,238,0.04) 40%, transparent 72%)',
            'radial-gradient(circle at 82% 56%, rgba(210,16,52,0.10) 0%, rgba(210,16,52,0.04) 18%, transparent 38%)',
            'linear-gradient(160deg, #043D21 0%, #075C34 45%, #064A2A 100%)',
          ].join(', ')
        : isNormal
        ? '#232838'
        : 'linear-gradient(175deg, #060f1d 0%, #09152a 55%, #050d18 100%)' }}
      initial={curtainPair ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.28 }}
      variants={boardScreenVariants}
      exit="exit">

      {/* ── Ambient decorative pieces ── */}
      <AmbientDecorations />

      {/* ── Header — back far-left, settings far-right, 44 px touch targets ── */}
      <div className="relative z-10 flex-shrink-0 flex items-center gap-2 px-4"
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 12px)',
          paddingBottom: 8,
        }}>
        {/* Back — far left */}
        <motion.button onClick={() => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playNavBack(); setShowExitConfirm(true); }}
          whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.91 }}
          className="flex items-center justify-center w-11 h-11 rounded-full flex-shrink-0"
          style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }}>
          <ArrowLeft className="w-4 h-4 text-white"
            style={{ transform: lang === 'ar' ? 'scaleX(-1)' : undefined }}/>
        </motion.button>

        {/* Spacer — turn communicated via card elevation at the corners */}
        <div style={{ flex: 1 }}/>

        {/* Settings — far right */}
        <motion.button onClick={() => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playIconTap(); setShowSettings(true); }}
          whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.91 }}
          className="flex items-center justify-center w-11 h-11 rounded-full flex-shrink-0"
          style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }}>
          <Settings className="w-4 h-4 text-white/50"/>
        </motion.button>
      </div>

      {/* ── Board + corner dice panels ── */}
      {/* Vertical padding reserves room for the panels hovering above/below the
          frame (never clips into header/status bar). Horizontal padding is a
          minimal fixed margin since panels hug the frame's own edge rather
          than overhanging sideways — on this portrait screen, board size is
          bottlenecked by WIDTH, so keeping side margins small is what lets the
          board grow to fill the available space. */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center"
        style={{
          paddingTop:    panelLayout.panelH + panelLayout.panelGap + 4,
          paddingBottom: panelLayout.panelH + panelLayout.panelGap + 4,
          paddingLeft:   BOARD_MARGIN,
          paddingRight:  BOARD_MARGIN,
        }}>
        <motion.div
          style={{
            position: 'relative',
            // min() ensures the board is always square and never overflows:
            // width-constrained on portrait phones, height-constrained on short screens.
            width: `min(calc(100vw - ${2 * BOARD_MARGIN}px), calc(${supportsDvh ? '100dvh' : '100vh'} - 270px))`,
            aspectRatio: '1',
            boxSizing: 'border-box',
            borderRadius: 22,
            overflow: 'visible',
            padding: '6px',
            background: (isClassic || isDz || isNormal || isFlag)
              ? 'transparent'
              : 'radial-gradient(ellipse 120% 100% at 50% 50%, #0e2647 0%, #030b16 70%)',
            border: (isClassic || isDz || isNormal || isFlag) ? 'none' : '1px solid rgba(255,255,255,0.07)',
          }}
          animate={{ boxShadow: boardShadow }}
          transition={{ duration: 0.3 }}>

          <div
            ref={switchBoardRef}
            style={{ position: 'relative', width: '100%', height: '100%', overflow: 'visible' }}>
          {/* Inner felt — live SVG board, clipped to the rounded frame */}
          <div style={{
            width: '100%',
            height: '100%',
            borderRadius: 14,
            overflow: 'hidden',
            boxShadow: (isClassic || isDz)
              ? 'inset 0 6px 32px rgba(0,0,0,0.78), inset 0 0 80px rgba(0,0,0,0.48)'
              : (isNormal || isFlag)
              ? 'inset 0 0 0 1px rgba(0,0,0,0.10)'
              : 'inset 0 4px 20px rgba(0,0,0,0.60), inset 0 0 0 1px rgba(255,255,255,0.05)',
          }}>
            <BoardSVG
              game={game}
              isAnimating={isAnimating}
              onPieceClick={handlePieceClick}
              springCfg={springCfg}
              hopMs={pawnTiming.hopMs}
              pieceAnims={pieceAnims}
              shockwave={shockwave}
              onShockwaveDone={clearShockwave}
              homeImpact={homeImpact}
              homeFinishVFX={homeFinishVFX}
              onHomeFinishDone={clearHomeFinishVFX}
              hopBurstLayerRef={hopBurstLayerRef}
              onHopStepLand={handleNeonHopLand}
              dustPuffs={dustPuffs}
              onDustPuffDone={removeDustPuff}
              onDustStep={handleClassicDustStep}
              onDzSparkleStep={handleDzSparkleStep}
              boardStyle={boardStyle}
              paused={exitPause}
              splatSoundMuted={appHidden || showExitConfirm}
              captureSpeakPulse={captureSpeakPulse}
              escapeMarkers={escapeMarkers}
              onEscapeMarkerDone={removeEscapeMarker}
              hiddenMagicKind={magicRevealController.active?.kind ?? null}
              magicMode={magicSpiderOn}
              spiderCell={spiderCell}
              spiderPounce={spiderPounce}
              spiderArrivalHold={spiderArrivalHold}
              spiderSilkActive={spiderSilkController.active !== null && !spiderSilkController.active.reducedMotion}
              silkTargetPid={spiderSilkController.active && !spiderSilkController.active.reducedMotion
                ? E.pieceId(spiderSilkController.active.target.player, spiderSilkController.active.target.index)
                : null}
              silkWrapPid={silkNet ? E.pieceId(silkNet.player, silkNet.index) : null}
              silkNetWrap={silkNetWrapMemo}
              onSilkNetReleaseDone={handleSilkNetReleaseDone}
              onSpiderPounceDone={completeSpiderPounce}
              onSpiderPounceStart={startSpiderPounce}
              spiderAlertSide={spiderAlertSide}
              magicDiceOn={magicDiceOn}
              magicGateOn={magicGateOn}
              magicSwitchOn={magicSwitchOn}
              switchLanding={magicSwitchLanding}
              switchTargets={switchSelectionActive ? switchSelection.targets : switchFadingTargets}
              switchTargetsFading={switchSwapActive && !switchSelectionActive}
              onSwitchSwapLift={onSwitchSwapLift}
              switchOrbitBackLayerRef={switchOrbitBackLayerRef}
              onSwitchPawnPhaseController={onSwitchPawnPhaseController}
              onSwitchMarkerHandoffController={onSwitchMarkerHandoffController}
              gateSwallow={gateSwallow}
              gateArrival={gateArrival}
              onGateSwallowDone={clearGateSwallow}
              onGateArrivalDone={clearGateArrival}
              gatePhase={gatePhase}
              shotgunRun={shotgunRun}
              shotgunDebrisFadeFor={shotgunDebrisFadeFor}
            />

            {/* Neon breathing outline — drawn in its own compositor layer above
                the board SVG (see NeonBoardOutline) so the pulse stops
                re-rasterising the board. Other themes keep their static border
                inside the SVG, so nothing is mounted for them. */}
            {isNeon && <NeonBoardOutline neon={activeNeon} paused={exitPause} />}

            {/* Step 3 tap layer: one generous, non-overlapping HTML button per
                eligible pawn, for a HUMAN choice only (a computer landing picks
                itself and must not accept a player tap). Mounted only while the
                selection is active and unmounted completely on exit, so nothing
                can ever intercept a tap afterwards. */}
            {switchSelectionActive && switchSelection.targets.length > 0
              && switchSelection.humanChoice && (
              <MagicSwitchTargetLayer
                ref={switchTargetLayerRef}
                targets={switchSelection.targets}
                boardRef={switchBoardRef}
                onChoose={handleSwitchTargetChoose}
              />
            )}
          </div>

          {magicSwitchOn && game.magicSwitch && (
            <svg
              viewBox="0 0 15 15"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-testid="magic-switch-overlay-layer"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'block',
                width: '100%',
                height: '100%',
                overflow: 'visible',
                pointerEvents: 'none',
                zIndex: 2,
              }}
            >
              <Suspense fallback={null}>
                <MagicSwitchLandingFX
                  ref={onSwitchEffectController}
                  requestHoldChoice={requestSwitchHoldChoice}
                  cell={game.magicSwitch.cell}
                  lightBoard={!!(isClassic || isDz || isNormal || isFlag)}
                  paused={appHidden || showExitConfirm}
                  timeScale={magicSwitchEffectTimeScale}
                  debugGeometry={magicSwitchDebugEnabled}
                  getPawnPosition={getMagicSwitchPawnPosition}
                  getBackLayerHost={getMagicSwitchBackLayerHost}
                  setMarkerArrowOpacity={setSwitchMarkerArrowOpacity}
                  onPhase={onSwitchLandingPhase}
                  onDone={finishMagicSwitchLanding}
                />
              </Suspense>
              {/* Step 4 — the swap flash. Lives in the same board-unit space as
                  the market/rings, above the pawns, and unmounts with the run
                  so a resting board has no animated node at all. */}
              {switchSwapActive && (
                <Suspense fallback={null}>
                  <MagicSwitchSwapFX
                    ref={onSwitchSwapFx}
                    liftPawn={liftPawnForSwap}
                    onExchange={commitMagicSwitchSwap}
                    onDone={finishMagicSwitchSwap}
                    paused={appHidden || showExitConfirm}
                  />
                </Suspense>
              )}
            </svg>
          )}

          {/* ── Spider silk shot — dedicated overlay layer above the pawns ──
              A sibling of the board SVG inside the board's own box, so its
              15×15 stage matches the board 1:1 exactly. Mounted only while a
              shot is alive and dropped completely afterwards; pointer-events:
              none throughout. */}
          {spiderSilkController.active && (
            <MagicSpiderSilkOverlay
              key={spiderSilkController.active.id}
              run={spiderSilkController.active}
              onImpact={handleSilkImpact}
              onDone={spiderSilkController.onDone}
            />
          )}
          </div>

          {/* ── Magic die reveal — dedicated overlay layer above the pawns ──
              An HTML sibling of the board SVG, sized to the board frame's own
              inner box, so the die is never clipped and 3D transforms get full
              browser support. Mounted only for the reveal's ~1.75 s and then
              dropped completely. pointer-events: none throughout. */}
          {magicRevealController.active && (
            <MagicDieRevealOverlay
              key={magicRevealController.active.id}
              kind={magicRevealController.active.kind}
              value={magicRevealController.active.value}
              cell={magicRevealController.active.cell}
              onSettled={magicRevealController.onSettled}
              onDone={magicRevealController.onDone}
            />
          )}

          {/* ── Corner dice panels — outside the board, adjacent to each corner ── */}
          {/* Red   → top-left    (player 0) */}
          <CornerDice
            game={game}
            lang={lang}
            rolling={rolling && game.activePlayer === 0}
            animDice={game.activePlayer === 0 ? animDice : (lastDice[0] || 1)}
            justLanded={justLanded && game.activePlayer === 0}
            lastDice={lastDice}
            onRoll={onRollStable}
            canRoll={canRoll && game.activePlayer === 0}
            player={0} anchor="tl" isAI={isComputer && 0 !== humanPlayer} boardStyle={boardStyle} panelLayout={panelLayout} paused={exitPause} speaking={speaking?.player === 0 ? speaking.kind : null}/>
          {/* Blue  → top-right   (player 1) */}
          <CornerDice
            game={game}
            lang={lang}
            rolling={rolling && game.activePlayer === 1}
            animDice={game.activePlayer === 1 ? animDice : (lastDice[1] || 1)}
            justLanded={justLanded && game.activePlayer === 1}
            lastDice={lastDice}
            onRoll={onRollStable}
            canRoll={canRoll && game.activePlayer === 1}
            player={1} anchor="tr" isAI={isComputer && humanPlayer !== 1} boardStyle={boardStyle} panelLayout={panelLayout} paused={exitPause} speaking={speaking?.player === 1 ? speaking.kind : null}/>
          {/* Yellow → bottom-right (player 2) */}
          <CornerDice
            game={game}
            lang={lang}
            rolling={rolling && game.activePlayer === 2}
            animDice={game.activePlayer === 2 ? animDice : (lastDice[2] || 1)}
            justLanded={justLanded && game.activePlayer === 2}
            lastDice={lastDice}
            onRoll={onRollStable}
            canRoll={canRoll && game.activePlayer === 2}
            player={2} anchor="br" isAI={isComputer && humanPlayer !== 2} boardStyle={boardStyle} panelLayout={panelLayout} paused={exitPause} speaking={speaking?.player === 2 ? speaking.kind : null}/>
          {/* Green  → bottom-left  (player 3) */}
          <CornerDice
            game={game}
            lang={lang}
            rolling={rolling && game.activePlayer === 3}
            animDice={game.activePlayer === 3 ? animDice : (lastDice[3] || 1)}
            justLanded={justLanded && game.activePlayer === 3}
            lastDice={lastDice}
            onRoll={onRollStable}
            canRoll={canRoll && game.activePlayer === 3}
            player={3} anchor="bl" isAI={isComputer && humanPlayer !== 3} boardStyle={boardStyle} panelLayout={panelLayout} paused={exitPause} speaking={speaking?.player === 3 ? speaking.kind : null}/>
        </motion.div>
      </div>

      {/* ── Status bar ── */}
      <div className="relative z-10 flex-shrink-0 px-4 pt-3 pb-8">
        <AnimatePresence mode="wait">
          {statusMsg ? (
            <motion.div key={statusMsg}
              initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              style={{
                textAlign: 'center',
                fontFamily: 'Cairo, sans-serif', fontSize: 13,
                color: activeNeon, fontWeight: 700,
                textShadow: `0 0 12px ${activeNeon}55`,
              }}>
              {statusMsg}
            </motion.div>
          ) : (
            <motion.div key="idle"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{
                textAlign: 'center',
                fontFamily: 'Rajdhani, sans-serif', fontSize: 11,
                color: 'rgba(255,255,255,0.22)', letterSpacing: '0.08em',
              }}>
              LUDO DZ
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Exit confirmation overlay ── */}
      <AnimatePresence>
        {showExitConfirm && (
          <ExitConfirmationModal
            lang={lang}
            isNeon={isNeon}
            isClassic={isClassic}
            isDz={isDz}
            onSaveExit={handleSaveAndExit}
            onDiscardExit={handleDiscardAndExit}
            onCancel={() => setShowExitConfirm(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Settings overlay ── */}
      <AnimatePresence>
        {showSettings && (
          <SettingsOverlay lang={lang} diceSpeed={diceSpeed} pawnSpeed={pawnSpeed} isNeon={isNeon} isClassic={isClassic} isDz={isDz}
            onDiceSpeed={setDiceSpeed} onPawnSpeed={setPawnSpeed}
            onClose={() => setShowSettings(false)}/>
        )}
      </AnimatePresence>

      {/* ── Victory overlay ── */}
      <AnimatePresence>
        {game.winner !== null && (
          <VictoryScreen
            game={game} lang={lang} boardStyle={boardStyle} isComputer={isComputer}
            moveCount={moveCount} captureCounts={captureCounts} matchDurationMs={matchDurationMs}
            onPlayAgain={() => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playPrimaryAction(); handleRestart(); }}
            onMenu={() => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playNavBack(); onBack(); }}
            // Placement play: only while a contest remains — with one colour
            // left there is no next place to play for (it is last by
            // elimination), so the screen is final and no continue is offered.
            onContinue={colorsStillPlaying >= 2
              ? () => { isNeon ? playNeonClick() : isClassic ? playClassicClick() : isDz ? playDzClick() : playPrimaryAction(); handleContinuePlay(); }
              : undefined}
            humanPlayer={humanPlayer}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
