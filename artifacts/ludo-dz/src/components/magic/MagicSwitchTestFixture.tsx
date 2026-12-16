import { useEffect, useMemo, useRef, useState } from 'react';
import { GameBoardScreen } from '../GameBoardScreen';
import type { GameConfig } from '../GameConfigOverlay';
import {
  SAVED_GAME_VERSION,
  type SavedGameSnapshot,
} from '../../lib/saved-game';
import * as E from '../../lib/ludo-engine';
import {
  magicGateEligibleCells,
  magicGateRelPos,
  magicGateTeleportTargets,
} from '../../lib/magic/magic-gate';
import {
  magicSwitchEligibleCells,
  magicSwitchRelPosAtCell,
} from '../../lib/magic/magic-switch';
import type { MagicSwitchFreezeAngle } from './MagicSwitchLandingFX';
import {
  SPIDER_IDLE_MOTION,
  SPIDER_SPAN_SCENARIOS,
  currentSpiderHidden,
  currentSpiderLegsEnabled,
  currentSpiderMotionAmplitude,
  currentSpiderMotionEnabled,
  currentSpiderMotionSpeed,
  currentSpiderSpan,
  currentSpiderTilt,
  readTestSpanOverride,
  readTestTiltOverride,
  setTestSpiderHidden,
  setTestSpiderLegsEnabled,
  setTestSpiderMotionAmplitude,
  setTestSpiderMotionEnabled,
  setTestSpiderMotionSpeed,
  setTestSpiderSpan,
  setTestSpiderTilt,
} from '../../lib/magic/magic-spider-config';
import type { MagicTools } from '../../lib/magic/magic-tools';
import {
  auditSwitchSelectionParity,
  getEligibleSwitchPawns,
} from '../../lib/magic/magic-switch-selection';
import {
  getMagicSwitchSelectionStoreSnapshot,
  subscribeMagicSwitchSelectionStore,
} from '../../lib/magic/magic-switch-selection-store';

type Scenario =
  | 'landing'
  | 'capture-repeat'
  | 'gate'
  | 'forced'
  | 'restore'
  | 'magic-off'
  | 'ordinary'
  | 'ordinary-off'
  // Step 3 additions: selection target layouts, human and computer.
  | 'select-many-human'
  | 'select-one-human'
  | 'select-none-human'
  | 'select-many-computer'
  | 'select-one-computer'
  | 'select-none-computer'
  // Step 4 additions: the swap itself, its capture, and the extra turn.
  | 'swap-human'
  | 'swap-computer'
  | 'swap-capture'
  | 'swap-extra-turn'
  | 'swap-reduced'
  // Per-tool Magic Mode subsets: one scenario per required combination.
  | 'tools-switch'
  | 'tools-dice'
  | 'tools-gate'
  | 'tools-dice-switch'
  // Spider (tool #4, Step 1): its own subset, and every tool at once.
  | 'tools-spider'
  | 'tools-all';

/**
 * The required per-tool subsets. Each scenario plays with ONLY those tools:
 * the seeded game carries just those placements (a disabled tool has no field
 * at all) and the board config passes the same subset, so the render gates,
 * the setup seam and the post-move seams are all exercised together.
 */
const TOOL_SUBSETS: Partial<Record<Scenario, MagicTools>> = {
  'tools-switch': { dice: false, gate: false, switch: false, spider: false },
  'tools-dice': { dice: true, gate: false, switch: false, spider: false },
  'tools-gate': { dice: false, gate: true, switch: false, spider: false },
  'tools-dice-switch': { dice: true, gate: false, switch: true, spider: false },
  // Spider only: one picker among the subset seeds for the Switch cell.
  'tools-spider': { dice: false, gate: false, switch: false, spider: true },
  // All four: exercises every blocked-cell input at once.
  'tools-all': { dice: true, gate: true, switch: true, spider: true },
};

/**
 * Step 4 swap scenarios. Each one lands the mover on Switch, makes a choice,
 * and therefore performs a real swap:
 *   swap-human      → the player taps a target, both pawns exchange;
 *   swap-computer   → the AI picks a target itself;
 *   swap-capture    → the chosen destination is occupied by an opponent, so the
 *                     swap must capture through the engine's own rule;
 *   swap-extra-turn → the mover rolls a pinned 6, so after the swap the turn
 *                     must stay with the mover (identical to an ordinary 6);
 *   swap-reduced    → the same human swap with reduced motion requested, so the
 *                     fade-only choreography is exercised.
 */
const SWAP_SCENARIOS: readonly Scenario[] = [
  'swap-human',
  'swap-computer',
  'swap-capture',
  'swap-extra-turn',
  'swap-reduced',
];

/** The six Step 3 scenarios all land the mover on Switch, then choose. */
const SELECTION_SCENARIOS: readonly Scenario[] = [
  'select-many-human',
  'select-one-human',
  'select-none-human',
  'select-many-computer',
  'select-one-computer',
  'select-none-computer',
  ...SWAP_SCENARIOS,
];

const isSelectionScenario = (scenario: Scenario) => SELECTION_SCENARIOS.includes(scenario);
const selectionMode = (scenario: Scenario): 'human' | 'computer' =>
  scenario.endsWith('-computer') ? 'computer' : 'human';
const selectionCount = (scenario: Scenario): 'many' | 'one' | 'none' =>
  scenario.includes('-one-') ? 'one' : scenario.includes('-none-') ? 'none' : 'many';
/** Step 4: does this scenario perform an actual swap after the choice? */
const isSwapScenario = (scenario: Scenario): boolean => SWAP_SCENARIOS.includes(scenario);
const swapMode = (scenario: Scenario): 'human' | 'computer' =>
  scenario === 'swap-computer' ? 'computer' : 'human';

/** The pinned die face for a scenario, or null to leave the roll alone. */
const scenarioForcedDice = (scenario: Scenario): number | null =>
  scenario === 'swap-extra-turn' ? 6 : null;

const MAGIC_SWITCH_TEST_FIXTURE_MARKER = 'magic-switch-test-fixture-only';
const TEST_CONFIG: GameConfig = {
  rule: 'classic',
  players: 2,
  modeId: 'passnplay',
  humanColor: 0,
  excludedColor: 1,
  magicMode: true,
};
const TEST_PLAYER_SLOTS = E.resolvePlayerSlots(
  TEST_CONFIG.players,
  TEST_CONFIG.humanColor,
  TEST_CONFIG.excludedColor,
);
const keyOf = (cell: readonly [number, number]) => `${cell[0]},${cell[1]}`;
const MAGIC_SWITCH_TIMING_ENABLED = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
const SPIDER_AUTOPLAY_TEST_ENABLED = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
const SPIDER_MOTION_STARTED = 'magic-spider-motion-start';
const SPIDER_MOTION_ENDED = 'magic-spider-motion-end';
const SPIDER_MOTION_CANCELLED = 'magic-spider-motion-cancel';
const SPIDER_PAUSE_EVENT = 'magic-spider-pause';

function shouldStartSpiderDemo(): boolean {
  if (!SPIDER_AUTOPLAY_TEST_ENABLED) return false;
  if (typeof window === 'undefined') return true;
  const query = new URLSearchParams(window.location.search).get('spiderDemo');
  return query !== '0';
}

/*
 * Test-only removal list before launch: App.tsx's VITE_MAGIC_SWITCH_TEST
 * fixture branch and glob, this entire fixture file, the test setters and
 * direct CSS-variable controls in magic-spider-config.ts, plus the
 * motion-rig class used only by this fixture's live controls. Production
 * motion defaults and the board's existing Magic Mode gates remain.
 */
const SPIDER_MOTION_WRAPPER_SELECTOR = '.magic-spider-rig';

type SpiderMotionControlGroup = 'speed' | 'amplitude' | 'enabled' | 'legs' | 'hidden';

function eachSpiderMotionWrapper(callback: (wrapper: SVGElement) => void): void {
  if (typeof document === 'undefined') return;
  document.querySelectorAll<SVGElement>(SPIDER_MOTION_WRAPPER_SELECTOR).forEach(callback);
}

function markSpiderMotionControl(group: SpiderMotionControlGroup, value: string): void {
  if (typeof document === 'undefined') return;
  document.querySelectorAll<HTMLButtonElement>(`[data-spider-motion-group="${group}"]`).forEach((button) => {
    const active = button.dataset.value === value;
    button.setAttribute('aria-pressed', String(active));
    button.style.background = active ? '#65F5EA' : '#12232D';
    button.style.color = active ? '#05131C' : '#F5FFFD';
    button.style.borderColor = active ? '#65F5EA' : 'rgba(245,255,253,0.26)';
  });
}

function applySpiderMotionSpeed(speed: number): void {
  setTestSpiderMotionSpeed(speed);
  eachSpiderMotionWrapper((wrapper) => {
    wrapper.classList.remove('magic-spider-motion-off');
    wrapper.style.setProperty('--spider-motion-speed', String(speed));
    wrapper.style.setProperty('--spider-motion-animation', SPIDER_IDLE_MOTION.name);
    wrapper.style.setProperty('--spider-motion-will-change', 'transform');
  });
  setTestSpiderMotionEnabled(true);
  markSpiderMotionControl('speed', String(speed));
  markSpiderMotionControl('enabled', 'on');
}

function applySpiderMotionAmplitude(amplitude: number): void {
  setTestSpiderMotionAmplitude(amplitude);
  eachSpiderMotionWrapper((wrapper) => {
    wrapper.classList.remove('magic-spider-motion-off');
    wrapper.style.setProperty('--spider-motion-amplitude', String(amplitude));
    for (const { at, angleDeg } of SPIDER_IDLE_MOTION.bodyYaw) {
      wrapper.style.setProperty(`--spider-motion-angle-${at}`, `${angleDeg * amplitude}deg`);
    }
    wrapper.style.setProperty('--spider-motion-animation', SPIDER_IDLE_MOTION.name);
    wrapper.style.setProperty('--spider-motion-will-change', 'transform');
  });
  setTestSpiderMotionEnabled(true);
  markSpiderMotionControl('amplitude', String(amplitude));
  markSpiderMotionControl('enabled', 'on');
}

function turnSpiderMotionOff(): void {
  setTestSpiderMotionEnabled(false);
  eachSpiderMotionWrapper((wrapper) => {
    wrapper.classList.add('magic-spider-motion-off');
    wrapper.style.setProperty('--spider-motion-animation', 'none');
    wrapper.style.setProperty('--spider-motion-will-change', 'auto');
  });
  markSpiderMotionControl('enabled', 'off');
}

function toggleSpiderLegs(): void {
  const enabled = !currentSpiderLegsEnabled();
  setTestSpiderLegsEnabled(enabled);
  eachSpiderMotionWrapper((wrapper) => {
    wrapper.classList.toggle('magic-spider-rigid-legs', !enabled);
  });
  markSpiderMotionControl('legs', enabled ? 'on' : 'off');
}

function toggleSpiderHidden(): void {
  const hidden = !currentSpiderHidden();
  setTestSpiderHidden(hidden);
  eachSpiderMotionWrapper((wrapper) => {
    wrapper.classList.toggle('magic-spider-suppressed', hidden);
  });
  markSpiderMotionControl('hidden', hidden ? 'off' : 'on');
}

function markSpiderMeasureRequest(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('magic-spider-measure-10s'));
}

function triggerSpiderTurn(degrees: number): void {
  if (!MAGIC_SWITCH_TIMING_ENABLED || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('magic-spider-turn', { detail: { degrees } }));
}

function pickRandomSpiderTurn(): number {
  const roll = Math.random();
  const magnitude = roll < 0.4
    ? 35 + Math.random() * 55
    : roll < 0.78
      ? 90 + Math.random() * 90
      : 180 + Math.random() * 180;
  return Math.round(magnitude) * (Math.random() < 0.5 ? -1 : 1);
}

interface FixtureSeed {
  snapshot: SavedGameSnapshot;
  forcedRandom?: number;
}

/**
 * Step 3 target layouts. The mover always ends up on the Switch; what changes
 * is who else is standing on the shared main track and where:
 *   many  → three opponents, two of them stacked on one cell (stacks covered);
 *   one   → a single opponent, isolated;
 *   none  → no opponent anywhere on the track (base only).
 * Cells are picked only from SAFE_SET-free main-path indices at least two steps
 * away from the Switch, so every seeded pawn is genuinely eligible.
 */
function seedSelectionTargets(
  scenario: Scenario,
  moverPlayer: number,
  switchRelPos: number,
  pieces: E.Piece[],
): E.Piece[] {
  if (!isSelectionScenario(scenario)) return pieces;
  const opponents = TEST_PLAYER_SLOTS.filter((player) => player !== moverPlayer);
  const layout = selectionCount(scenario);
  const next = pieces.map((piece) => ({ ...piece }));
  if (layout === 'none') return next;
  const mover = next.find((piece) => piece.player === moverPlayer);
  const moverRel = mover ? mover.relPos : switchRelPos;

  // Candidate SHARED cells: non-safe, not behind a start, not on the mover's
  // own landing, and reachable by the mover's own path model (so Step 4 will
  // accept them). Ordered deterministically, furthest-forward first.
  const sharedCells: number[] = [];
  for (let abs = 0; abs < E.MAIN_PATH_SIZE; abs += 1) {
    if (E.SAFE_SET.has(abs)) continue;
    const behindStart = E.PLAYER_STARTS.some(
      (start) => (start + E.MAIN_PATH_SIZE - 1) % E.MAIN_PATH_SIZE === abs,
    );
    if (behindStart) continue;
    const [row, column] = E.MAIN_PATH[abs];
    const moverHere = magicSwitchRelPosAtCell(moverPlayer, [row, column]);
    if (moverHere === null || moverHere === moverRel) continue;
    sharedCells.push(abs);
  }
  if (sharedCells.length < 3) throw new Error('Magic Switch fixture has too few free cells.');
  // Space the picks out so two different cells are never adjacent on screen.
  const picks = [sharedCells[2], sharedCells[9] ?? sharedCells[3], sharedCells[17] ?? sharedCells[4]];

  /** Put `player`'s pawn `index` on the SHARED cell `abs`. */
  const place = (player: number, index: number, abs: number): boolean => {
    const piece = next.find((candidate) => candidate.player === player && candidate.index === index);
    if (!piece) return false;
    for (let rel = 3; rel < E.TRACK_SIZE - 1; rel += 1) {
      if ((E.PLAYER_STARTS[player] + rel) % E.MAIN_PATH_SIZE !== abs) continue;
      piece.relPos = rel;
      return true;
    }
    return false;
  };

  const [first, second] = opponents;
  if (layout === 'one') {
    place(first, 0, picks[0]);
    return next;
  }
  // ── Step 4 swap scenarios ────────────────────────────────────────────────
  // A plain swap must be observed WITHOUT a capture side-effect, so the two
  // neutral swap scenarios seed exactly one isolated target. (A same-colour
  // stack on the destination is legitimate — the engine sends every opponent
  // pawn on that cell home, exactly as an ordinary move would — but it would
  // make "did the swap work?" impossible to read on its own.)
  if (scenario === 'swap-human' || scenario === 'swap-computer'
    || scenario === 'swap-extra-turn' || scenario === 'swap-reduced') {
    place(first, 0, picks[1]);
    return next;
  }
  // swap-capture: TWO separate targets, so the flow needs a real tap. Choosing
  // the occupied one makes the swap resolve a genuine capture through the
  // engine's own rule — the victim is simply a pawn the rules already see
  // standing on the mover's destination. The other, free target is there so a
  // player can equally choose a capture-free swap.
  if (scenario === 'swap-capture' && second !== undefined) {
    // Victim + target on ONE cell (so choosing it captures), plus a second,
    // free target on a DIFFERENT cell so the flow genuinely needs a tap.
    place(first, 0, picks[0]);
    place(second, 0, picks[0]);
    place(second, 1, picks[1]);
    return next;
  }
  // many: a stacked pair on ONE cell (same colour, two buttons) plus two
  // separate cells, so the same scenario covers "several" and "stacking".
  place(first, 0, picks[0]);
  place(first, 1, picks[0]);
  place(first, 2, picks[1]);
  if (second !== undefined) place(second, 0, picks[2]);
  return next;
}

/**
 * Verification hook: lets a headless run pin the next die face, so paths that
 * depend on luck (a 6 → extra turn) can be proven instead of sampled. The
 * setter is a no-op outside VITE_MAGIC_SWITCH_TEST builds, and this component
 * only exists when that flag is on.
 */
function useForcedDiceBridge(): void {
  useEffect(() => {
    const w = window as unknown as { __magicForceDice?: (face: number | null) => void };
    w.__magicForceDice = (face) => E.setForcedDiceFace(face);
    return () => { delete w.__magicForceDice; };
  }, []);
}

/**
 * Seed for the four per-tool subset scenarios. Same shape as the legacy
 * seeds (one pawn one step from its target, dice: 1, human turn), but the
 * game carries ONLY the enabled tools' placements and the landing itself is
 * chosen for the subset: onto the Switch (switch subsets), onto the gate
 * (gate subset) or one cell before the normal die (dice subset).
 */
function makeSubsetSeed(scenario: Scenario, tools: MagicTools): FixtureSeed {
  const baseGame = E.createGame(TEST_CONFIG.players, 4, TEST_PLAYER_SLOTS);
  const eligible = magicGateEligibleCells();

  let switchCell: readonly [number, number] | null = null;
  let switchRel: number | null = null;
  if (tools.switch) {
    const candidate = eligible
      .map(cell => ({ cell, moverRel: magicSwitchRelPosAtCell(0, cell), opponentRel: magicSwitchRelPosAtCell(2, cell) }))
      .find(({ moverRel, opponentRel }) => (
        moverRel !== null && moverRel >= 3 && moverRel < E.TRACK_SIZE - 1 && opponentRel !== null
      ));
    if (!candidate || candidate.moverRel === null) {
      throw new Error('Magic Switch fixture could not select a legal test cell.');
    }
    switchCell = candidate.cell;
    switchRel = candidate.moverRel;
  }

  let gateCell: readonly [number, number] | null = null;
  let gateRel: number | null = null;
  if (tools.gate) {
    const candidate = eligible
      .map(cell => ({ cell, rel: magicGateRelPos(0, cell) }))
      .find(({ rel }) => rel !== null && rel >= 2 && rel < E.TRACK_SIZE);
    if (!candidate || candidate.rel === null) {
      throw new Error('Magic Switch fixture could not seed the gate arrival case.');
    }
    gateCell = candidate.cell;
    gateRel = candidate.rel;
  }

  // Dice subset: the normal die IS the landing target (pawn one cell behind
  // it, roll 1); the red die sits on another eligible cell. Dice+Switch:
  // both dice live away from the switch landing.
  let dieCells: readonly (readonly [number, number])[] = [];
  let dieLandingRel: number | null = null;
  if (tools.dice) {
    if (scenario === 'tools-dice') {
      const withRel = eligible
        .map(cell => ({ cell, rel: magicSwitchRelPosAtCell(0, cell) }))
        .filter(({ rel }) => rel !== null && rel >= 1 && rel < E.TRACK_SIZE);
      const normal = withRel[0];
      if (!normal || normal.rel === null) {
        throw new Error('Magic Switch fixture could not seed the dice landing case.');
      }
      dieLandingRel = normal.rel;
      const startCell = E.getGridPos(0, normal.rel - 1);
      const red = eligible.find(cell => (
        keyOf(cell) !== keyOf(normal.cell) && (!startCell || keyOf(cell) !== keyOf(startCell))
      ));
      if (!red) throw new Error('Magic Switch fixture could not place both dice.');
      dieCells = [normal.cell, red];
    } else {
      const blocked = new Set([
        ...(switchCell ? [keyOf(switchCell)] : []),
        ...(gateCell ? [keyOf(gateCell)] : []),
        ...(switchRel !== null && switchRel >= 1 ? [keyOf(E.getGridPos(0, switchRel - 1)!)] : []),
        ...(switchRel !== null ? [keyOf(E.getGridPos(0, switchRel)!)] : []),
      ]);
      dieCells = eligible.filter(cell => !blocked.has(keyOf(cell))).slice(0, 2);
      if (dieCells.length !== 2) throw new Error('Magic Switch fixture could not place both dice.');
    }
  }

  // Spider (Step 1): placed on an eligible cell that clears every other
  // placement and the seeded pawn, exactly like the setup seam's own picker
  // (but deterministic, so the fixture runs are reproducible).
  let spiderCell: readonly [number, number] | null = null;
  if (tools.spider) {
    const blocked = new Set<string>([
      ...(switchCell ? [keyOf(switchCell)] : []),
      ...(gateCell ? [keyOf(gateCell)] : []),
      ...dieCells.map(keyOf),
    ]);
    spiderCell = eligible.find(cell => !blocked.has(keyOf(cell))) ?? null;
    if (!spiderCell) throw new Error('Magic Switch fixture could not place the spider.');
  }

  // Spider-only subset: the piece that plays is a PAWN OF ANOTHER COLOUR, so
  // the human seat (player 0) has no legal move and the fixture starts on an
  // ordinary turn rather than inside the Switch selection the board would
  // otherwise open for the seeded landing. It walks onto the spider, which
  // must do nothing at all. The colour is the first OTHER mounted seat, so the
  // seed works for every player configuration (2P pass-and-play mounts 0 + 2).
  const spiderMoveColor = spiderCell !== null
    ? (TEST_PLAYER_SLOTS.find(player => player !== 0) ?? 0)
    : 0;

  const startRel = spiderCell !== null
    ? (magicSwitchRelPosAtCell(spiderMoveColor, spiderCell) as number) - 1
    : gateRel !== null
      ? gateRel - 1
      : dieLandingRel !== null
        ? dieLandingRel - 1
        : (switchRel as number) - 1;
  const startCell = E.getGridPos(spiderMoveColor, startRel);
  if (!startCell) throw new Error('Magic Switch fixture has an invalid pawn start.');

  const pieces = baseGame.pieces.map(piece =>
    piece.player === spiderMoveColor && piece.index === 0 ? { ...piece, relPos: startRel } : { ...piece });

  const game: E.GameState = {
    ...baseGame,
    pieces,
    activePlayer: spiderMoveColor,
    phase: 'selecting',
    dice: 1,
    diceRolled: true,
    movable: [`${spiderMoveColor}:0`],
    consecutiveSixes: 0,
    lastCapture: false,
    message: '',
    ...(tools.gate && gateCell ? { magicGate: { cell: gateCell } } : {}),
    ...(tools.dice ? {
      magicDice: [
        { kind: 'normal', cell: dieCells[0], face: 2 },
        { kind: 'red', cell: dieCells[1], face: 5 },
      ],
    } : {}),
    ...(tools.switch && switchCell ? { magicSwitch: { cell: switchCell } } : {}),
    ...(tools.spider && spiderCell ? { magicSpider: { cell: spiderCell } } : {}),
  };

  const config: GameConfig = { ...TEST_CONFIG, magicTools: tools };
  const snapshot: SavedGameSnapshot = {
    version: SAVED_GAME_VERSION,
    savedAt: '2026-12-13T00:00:00.000Z',
    config,
    boardStyle: 'neon',
    game,
    lastDice: [0, 0, 0, 0],
    speedDice: 50,
    speedPawns: 50,
    stats: { moveCount: 0, captureCounts: [0, 0, 0, 0], matchDurationMs: 0 },
  };

  // Gate subset: pin the teleport to a deterministic mid-track target so the
  // arrival is reproducible without a switch on the board.
  let forcedRandom: number | undefined;
  if (tools.gate && gateCell) {
    const targets = magicGateTeleportTargets(0, gateCell);
    if (targets.length === 0) throw new Error('Magic Switch fixture lost its gate target.');
    forcedRandom = (Math.floor(targets.length / 2) + 0.25) / targets.length;
  }

  return { snapshot, forcedRandom };
}

function makeFixtureSeed(scenario: Scenario): FixtureSeed {
  const subset = TOOL_SUBSETS[scenario];
  if (subset) return makeSubsetSeed(scenario, subset);
  // 4 pawns per player: the selection scenarios need real stacks and several
  // distinct targets, and a full board is what production always has.
  const baseGame = E.createGame(TEST_CONFIG.players, 4, TEST_PLAYER_SLOTS);
  const switchCellCandidate = magicSwitchEligibleCells()
    .map((cell) => ({
      cell,
      moverRel: magicSwitchRelPosAtCell(0, cell),
      opponentRel: magicSwitchRelPosAtCell(2, cell),
    }))
    .find(({ moverRel, opponentRel }) => (
      moverRel !== null && moverRel >= 3 && moverRel < E.TRACK_SIZE - 1
      && opponentRel !== null
    ));

  if (!switchCellCandidate || switchCellCandidate.moverRel === null || switchCellCandidate.opponentRel === null) {
    throw new Error('Magic Switch fixture could not select a legal test cell.');
  }

  const switchCell = switchCellCandidate.cell;
  const switchRel = switchCellCandidate.moverRel;
  const ordinaryStartRel = switchRel - 1;
  const gateScenario = scenario === 'gate'
    ? magicGateEligibleCells()
        .map((cell) => ({ cell, gateRel: magicGateRelPos(0, cell) }))
        .find(({ cell, gateRel }) => {
          if (gateRel === null || gateRel < 2 || gateRel >= E.TRACK_SIZE) return false;
          if (keyOf(cell) === keyOf(switchCell) || gateRel - 1 === switchRel) return false;
          return magicGateTeleportTargets(0, cell).includes(switchRel);
        })
    : null;

  if (scenario === 'gate' && (!gateScenario || gateScenario.gateRel === null)) {
    throw new Error('Magic Switch fixture could not seed the gate arrival case.');
  }

  const isOrdinaryLanding = scenario === 'ordinary' || scenario === 'ordinary-off';
  const startRel = scenario === 'gate'
    ? (gateScenario!.gateRel as number) - 1
    : scenario === 'restore'
      ? switchRel
      : isOrdinaryLanding
        ? ordinaryStartRel - 1
        : ordinaryStartRel;
  const startCell = E.getGridPos(0, startRel);
  if (!startCell) throw new Error('Magic Switch fixture has an invalid pawn start.');
  const ordinaryLandingCell = isOrdinaryLanding ? E.getGridPos(0, startRel + 1) : null;
  if (isOrdinaryLanding && !ordinaryLandingCell) {
    throw new Error('Magic Switch fixture has an invalid ordinary landing cell.');
  }

  const gateCell = scenario === 'gate'
    ? gateScenario!.cell
    : magicGateEligibleCells().find((cell) => (
        keyOf(cell) !== keyOf(switchCell)
        && keyOf(cell) !== keyOf(startCell)
        && (!ordinaryLandingCell || keyOf(cell) !== keyOf(ordinaryLandingCell))
      ));
  if (!gateCell) throw new Error('Magic Switch fixture could not place a legal gate.');

  const blocked = new Set([
    keyOf(switchCell),
    keyOf(gateCell),
    keyOf(startCell),
    ...(ordinaryLandingCell ? [keyOf(ordinaryLandingCell)] : []),
  ]);
  const dieCells = magicGateEligibleCells().filter((cell) => !blocked.has(keyOf(cell))).slice(0, 2);
  if (dieCells.length !== 2) throw new Error('Magic Switch fixture could not place both dice.');

  let pieces = baseGame.pieces.map((piece) => {
    if (piece.player === 0 && piece.index === 0) return { ...piece, relPos: startRel };
    if (scenario === 'capture-repeat' && piece.player === 0 && piece.index === 1) {
      return { ...piece, relPos: ordinaryStartRel };
    }
    if (scenario === 'capture-repeat' && piece.player === 2 && piece.index === 0) {
      return { ...piece, relPos: switchCellCandidate.opponentRel! };
    }
    if (scenario === 'restore' && piece.player === 0 && piece.index === 0) {
      return { ...piece, relPos: switchRel };
    }
    return piece;
  });
  // Step 3 layouts: place (or remove) the opponents that the choice will see.
  pieces = seedSelectionTargets(scenario, 0, switchRel, pieces);

  const isRestored = scenario === 'restore';
  const isForced = scenario === 'forced';
  const movable = isRestored || isForced
    ? []
    : scenario === 'capture-repeat'
      ? ['0:0', '0:1']
      : ['0:0'];
  const game: E.GameState = {
    ...baseGame,
    pieces,
    activePlayer: 0,
    phase: isRestored || isForced ? 'rolling' : 'selecting',
    dice: isRestored || isForced ? 0 : 1,
    diceRolled: !isRestored && !isForced,
    movable,
    consecutiveSixes: 0,
    lastCapture: false,
    message: '',
    magicGate: { cell: gateCell },
    magicDice: [
      { kind: 'normal', cell: dieCells[0], face: 2 },
      { kind: 'red', cell: dieCells[1], face: 5 },
    ],
    magicSwitch: { cell: switchCell },
    ...(isForced
      ? { magicForced: { pawnId: '0:0', kind: 'normal' as const, value: 1, mover: 0, chain: 1 } }
      : {}),
  };

  const snapshot: SavedGameSnapshot = {
    version: SAVED_GAME_VERSION,
    savedAt: '2026-12-12T00:00:00.000Z',
    config: TEST_CONFIG,
    boardStyle: 'neon',
    game,
    lastDice: [0, 0, 0, 0],
    speedDice: 50,
    speedPawns: 50,
    stats: {
      moveCount: 0,
      captureCounts: [0, 0, 0, 0],
      matchDurationMs: 0,
    },
  };

  let forcedRandom: number | undefined;
  if (scenario === 'gate') {
    const gateRel = gateScenario!.gateRel as number;
    const targets = magicGateTeleportTargets(0, gateCell);
    const targetIndex = targets.indexOf(switchRel);
    if (targetIndex < 0) throw new Error('Magic Switch fixture lost its gate target.');
    forcedRandom = (targetIndex + 0.25) / targets.length;
  } else if (scenario === 'capture-repeat') {
    // The next legal roll after the capture is a deterministic one, so the
    // second pawn can make another real landing on the same Switch cell.
    forcedRandom = 0.005;
  }

  return { snapshot, forcedRandom };
}

const SCENARIOS: ReadonlyArray<{ id: Scenario; title: string; hint: string }> = [
  {
    id: 'landing',
    title: 'Landing',
    hint: 'A one-step legal move resolves onto Switch. Confirm the pawn stays there after the effect.',
  },
  {
    id: 'capture-repeat',
    title: 'Capture + repeat',
    hint: 'First move captures. After the capture finishes, roll 1 and move the second red pawn onto Switch.',
  },
  {
    id: 'gate',
    title: 'Gate arrival',
    hint: 'The legal move reaches the gate; its seeded destination is Switch. The effect waits for arrival.',
  },
  {
    id: 'forced',
    title: 'Forced move',
    hint: 'A memory-seeded Magic Mode forced move resolves onto Switch through the normal post-move path.',
  },
  {
    id: 'restore',
    title: 'Restore',
    hint: 'The in-memory snapshot starts with a pawn on Switch and no animation state. No effect should replay.',
  },
  {
    id: 'magic-off',
    title: 'Switch, Magic off',
    hint: 'The same Switch landing is seeded, but Magic Mode is off. No Switch marker or landing effect should load or run.',
  },
  {
    id: 'ordinary',
    title: 'Ordinary landing',
    hint: 'Player 0 rolls 1 and lands one cell before the seeded Switch. Magic Mode remains on.',
  },
  {
    id: 'ordinary-off',
    title: 'Ordinary, Magic off',
    hint: 'Same player, one-step roll, and ordinary destination with Magic Mode off.',
  },
  {
    id: 'select-many-human',
    title: 'Sel·many·H',
    hint: 'Human choice with three targets (two stacked on one cell). Tap any ring: confirm, fade, no swap, turn continues.',
  },
  {
    id: 'select-one-human',
    title: 'Sel·one·H',
    hint: 'Human choice with exactly one target: highlight, ~700 ms beat, automatic confirm, no tap needed.',
  },
  {
    id: 'select-none-human',
    title: 'Sel·none·H',
    hint: 'Human landing with no eligible target: no highlight, no tap layer, immediate exit, zero extra commits.',
  },
  {
    id: 'select-many-computer',
    title: 'Sel·many·C',
    hint: 'Computer landing: ring orbits ~550 ms, the AI picks a target by pawn, confirm, no swap.',
  },
  {
    id: 'select-one-computer',
    title: 'Sel·one·C',
    hint: 'Computer landing with one target: single-target beat, then automatic confirm.',
  },
  {
    id: 'select-none-computer',
    title: 'Sel·none·C',
    hint: 'Computer landing with no target: immediate exit, no swap, the AI turn proceeds normally.',
  },
  {
    id: 'swap-human',
    title: 'Swap·H',
    hint: 'Human choice with several targets: tap one, both pawns rise, flash, exchange and lower. Turn then proceeds.',
  },
  {
    id: 'swap-computer',
    title: 'Swap·C',
    hint: 'Computer landing: the AI picks a target, the same swap plays. Human and computer take the same path.',
  },
  {
    id: 'swap-capture',
    title: 'Swap·capture',
    hint: 'The chosen destination is occupied: the swap resolves the capture through the engine rule and the victim flies home.',
  },
  {
    id: 'swap-extra-turn',
    title: 'Swap·turn-6',
    hint: 'The landing rolled a 6: after the swap the mover must keep the turn, exactly like an ordinary 6.',
  },
  {
    id: 'swap-reduced',
    title: 'Swap·reduced',
    hint: 'Reduced motion: the swap is a short cross-fade with no lifts and no burst.',
  },
  // ── Per-tool subsets ──────────────────────────────────────────────────────
  {
    id: 'tools-switch',
    title: 'Tools·Sw',
    hint: 'Switch ONLY: the seeded landing resolves onto Switch. No gate and no dice may render, load or trigger anywhere.',
  },
  {
    id: 'tools-dice',
    title: 'Tools·Dice',
    hint: 'Dice ONLY: the seeded landing hits the normal die (reveal + forced move). No gate and no Switch may render, load or trigger.',
  },
  {
    id: 'tools-gate',
    title: 'Tools·Gate',
    hint: 'Gate ONLY: the seeded move reaches the gate and teleports to its pinned target. No dice and no Switch may render, load or trigger.',
  },
  {
    id: 'tools-dice-switch',
    title: 'Tools·D+S',
    hint: 'Dice + Switch (no gate): the seeded landing resolves onto Switch with both dice on the board. The gate must never render or trigger.',
  },
  {
    id: 'tools-spider',
    title: 'Tools·Spider',
    hint: 'Spider ONLY (Step 1): the silhouette sits on one eligible cell and nothing else may render. Player 1 walks onto it — landing must do nothing: no capture, no extra turn, no effect.',
  },
  {
    id: 'tools-all',
    title: 'Tools·All 4',
    hint: 'All four tools: gate, both dice, Switch and Spider on the board at once. No placement may overlap, and the Spider must sit above the markers but below the pawns.',
  },
];

export function MagicSwitchTestFixture() {
  useForcedDiceBridge();
  const [scenario, setScenario] = useState<Scenario>(() => shouldStartSpiderDemo() ? 'tools-spider' : 'landing');
  const [demoPaused, setDemoPaused] = useState(false);
  const [demoAction, setDemoAction] = useState('Starting spider demo…');
  const [reducedMotionOn, setReducedMotionOn] = useState(false);
  const demoRef = useRef({ timer: null as number | null, running: false, paused: false, hidden: false, schedule: null as (() => void) | null });
  const [resetCount, setResetCount] = useState(0);
  const [timeScale, setTimeScale] = useState(1);

  useEffect(() => {
    if (!SPIDER_AUTOPLAY_TEST_ENABLED || scenario !== 'tools-spider') return;
    const run = demoRef.current;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let mounted = true;
    const clearTimer = () => {
      if (run.timer !== null) window.clearTimeout(run.timer);
      run.timer = null;
    };
    const schedule = () => {
      if (!mounted || run.timer !== null || run.running || run.paused || run.hidden || media.matches) return;
      const waitMs = 2000 + Math.random() * 3000;
      setDemoAction(`Idle ${(waitMs / 1000).toFixed(1)}s`);
      run.timer = window.setTimeout(() => {
        run.timer = null;
        if (!mounted || run.paused || run.hidden || media.matches) return;
        triggerSpiderTurn(pickRandomSpiderTurn());
      }, waitMs);
    };
    run.schedule = schedule;
    run.hidden = document.hidden;
    setReducedMotionOn(media.matches);
    const onStart = (event: Event) => {
      const detail = (event as CustomEvent<{ degrees?: number; animationCount?: number }>).detail;
      clearTimer();
      run.running = true;
      const degrees = Number(detail?.degrees ?? 0);
      const direction = degrees < 0 ? 'CCW' : 'CW';
      setDemoAction(`Turn ${Math.round(Math.abs(degrees))}° ${direction} · ${detail?.animationCount ?? 0} WAAPI`);
      console.info('[Spider demo] WAAPI animation count:', detail?.animationCount ?? 0);
    };
    const onEnd = (event: Event) => {
      run.running = false;
      const detail = (event as CustomEvent<{ animationCount?: number }>).detail;
      const root = document.querySelector<SVGGElement>('.magic-spider-rig');
      const leftovers = root
        ? [...root.querySelectorAll<SVGElement>('*')].filter((element) => element.style.transform || element.style.willChange || element.dataset.spiderAnimated).length
        : 0;
      // yaw + 8 femurs + 8 tibias + body pulse = 18 transform tracks.
      console.assert(detail?.animationCount === 18, '[Spider demo] Expected 18 simultaneous WAAPI animations.', detail?.animationCount);
      console.assert(leftovers === 0, '[Spider demo] Temporary transform/will-change state remains after completion.', leftovers);
      console.info('[Spider demo] finished; temporary inline animation state:', leftovers);
      if (!run.paused && !run.hidden && !media.matches) schedule();
    };
    const onCancel = (event: Event) => {
      const reason = (event as CustomEvent<{ reason?: string }>).detail?.reason;
      run.running = false;
      if (reason !== 'replaced' && reason !== 'hidden' && reason !== 'reduced-motion' && !run.paused && !run.hidden && !media.matches) schedule();
    };
    const onVisibility = () => {
      run.hidden = document.hidden;
      if (run.hidden) {
        clearTimer();
        setDemoAction('Paused while document is hidden');
      } else if (!media.matches && !run.paused) schedule();
    };
    const onMotionPreference = () => {
      setReducedMotionOn(media.matches);
      if (media.matches) {
        clearTimer();
        setDemoAction('Reduced motion is ON – motion disabled');
      } else if (!run.hidden && !run.paused) schedule();
    };
    window.addEventListener(SPIDER_MOTION_STARTED, onStart);
    window.addEventListener(SPIDER_MOTION_ENDED, onEnd);
    window.addEventListener(SPIDER_MOTION_CANCELLED, onCancel);
    document.addEventListener('visibilitychange', onVisibility);
    media.addEventListener('change', onMotionPreference);
    if (media.matches) setDemoAction('Reduced motion is ON – motion disabled');
    else if (run.hidden) setDemoAction('Paused while document is hidden');
    else schedule();
    return () => {
      mounted = false;
      clearTimer();
      run.schedule = null;
      run.running = false;
      window.removeEventListener(SPIDER_MOTION_STARTED, onStart);
      window.removeEventListener(SPIDER_MOTION_ENDED, onEnd);
      window.removeEventListener(SPIDER_MOTION_CANCELLED, onCancel);
      document.removeEventListener('visibilitychange', onVisibility);
      media.removeEventListener('change', onMotionPreference);
    };
  }, [scenario]);

  // swap-extra-turn: pin the landing roll to a 6 so the extra-turn path is
  // deterministic instead of waiting for luck. Every other scenario clears the
  // pin, so no other flow is affected. Test build only (see setForcedDiceFace).
  useEffect(() => {
    E.setForcedDiceFace(scenarioForcedDice(scenario));
    return () => E.setForcedDiceFace(null);
  }, [scenario, resetCount]);
  // swap-extra-turn also pins the roll the TURN RULE evaluates for the seeded
  // one-step landing, so the "a 6 keeps the turn after a swap" path is
  // deterministic. Test build only; every other scenario clears it.
  useEffect(() => {
    const w = window as unknown as { __magicTurnDice?: number };
    const pinned = scenarioForcedDice(scenario);
    if (pinned === null) delete w.__magicTurnDice;
    else w.__magicTurnDice = pinned;
    return () => { delete w.__magicTurnDice; };
  }, [scenario, resetCount]);
  // ── Spider size scenarios (fixture only) ──────────────────────────────────
  // The Spider is a static silhouette, so the only thing worth comparing on a
  // real phone is how big it reads. `?spiderSpan=1|1.25|1.5|2` picks a size;
  // the button row below switches it live, and every change remounts the board
  // (resetCount) so the memoized silhouette is measured from scratch.
  const [spiderSpan, setSpiderSpan] = useState<number>(
    () => readTestSpanOverride() ?? currentSpiderSpan(),
  );
  // Extra tilt, in degrees, on top of the shipped base rotation. Seeded from
  // ?spiderTilt= and driven by the panel below; nothing is persisted and the
  // production constant is untouched, so the board always draws the shipped pose
  // until a number is reported back.
  const [spiderTilt, setSpiderTilt] = useState<number>(
    () => readTestTiltOverride() ?? currentSpiderTilt(),
  );
  // The value the board reads lives in a module variable and BoardSVG samples it
  // during render, so it must be written BEFORE the board re-renders. The click
  // handler writes it synchronously (an effect would run after the remounted
  // board had already drawn the previous size); the effect only covers the
  // first mount and cleanup.
  useEffect(() => {
    setTestSpiderSpan(spiderSpan);
    return () => setTestSpiderSpan(null);
  }, [spiderSpan]);
  useEffect(() => {
    setTestSpiderTilt(spiderTilt);
    return () => setTestSpiderTilt(0);
  }, [spiderTilt]);
  const [freezeAngle, setFreezeAngle] = useState<MagicSwitchFreezeAngle | null>(null);
  const [debugGeometry, setDebugGeometry] = useState(false);
  // The panel must never cover the board while a choice is pending: collapsed
  // by default, and the header stays tappable to bring it back.
  const [panelOpen, setPanelOpen] = useState(false);
  const seed = useMemo(() => makeFixtureSeed(scenario), [scenario, resetCount]);
  const activeScenario = SCENARIOS.find((entry) => entry.id === scenario)!;
  // Step 3 computer scenarios run a REAL vs-computer match, so the mover on
  // Switch is genuinely the human seat and the next decision is the AI's.
  const computerScenario = isSwapScenario(scenario)
    ? swapMode(scenario) === 'computer'
    : selectionMode(scenario) === 'computer';
  const boardConfig: GameConfig = isSelectionScenario(scenario) && computerScenario
    ? { ...TEST_CONFIG, modeId: 'computer', humanColor: 0 }
    : scenario === 'magic-off' || scenario === 'ordinary-off'
      ? { ...TEST_CONFIG, magicMode: false }
      : TOOL_SUBSETS[scenario]
        ? { ...TEST_CONFIG, magicTools: TOOL_SUBSETS[scenario] }
        : TEST_CONFIG;

  useEffect(() => {
    if (seed.forcedRandom === undefined) return;
    const originalRandom = Math.random;
    Math.random = () => seed.forcedRandom!;
    return () => {
      Math.random = originalRandom;
    };
  }, [seed]);

  // ── Selection audit (fixture only) ────────────────────────────────────────
  // Two independent checks, both read-only:
  //  1. PARITY — the highlighted pawn set must equal the Step 2 groups
  //     flattened and filtered by SAFE_SET (requirement D). Evaluated against
  //     the exact seed pieces, so a drift shows up before the effect even runs.
  //  2. LOCK — the selection store must be idle once the effect is done, i.e.
  //     the mover lock can never stick.
  const [selectionSnapshot, setSelectionSnapshot] = useState(
    () => getMagicSwitchSelectionStoreSnapshot(),
  );
  useEffect(
    () => subscribeMagicSwitchSelectionStore(() => {
      setSelectionSnapshot(getMagicSwitchSelectionStoreSnapshot());
    }),
    [],
  );
  const [landingSeen, setLandingSeen] = useState(0);
  useEffect(() => {
    if (!MAGIC_SWITCH_TIMING_ENABLED) return;
    const onTiming = (event: Event) => {
      const detail = (event as CustomEvent<{ event?: string }>).detail;
      if (detail?.event === 'landing-complete') setLandingSeen((count) => count + 1);
    };
    window.addEventListener('magic-switch-selection-timing', onTiming);
    return () => window.removeEventListener('magic-switch-selection-timing', onTiming);
  }, []);

  const parity = useMemo(
    () => auditSwitchSelectionParity(seed.snapshot.game.pieces, 0),
    [seed],
  );
  const eligiblePreview = useMemo(
    () => getEligibleSwitchPawns(seed.snapshot.game.pieces, 0),
    [seed],
  );

  const toggleSpiderDemoPause = () => {
    const run = demoRef.current;
    const paused = !run.paused;
    run.paused = paused;
    setDemoPaused(paused);
    window.dispatchEvent(new CustomEvent(SPIDER_PAUSE_EVENT, { detail: { paused } }));
    if (paused) {
      if (run.timer !== null) window.clearTimeout(run.timer);
      run.timer = null;
      setDemoAction('Paused');
    } else if (!run.running && !run.hidden && !reducedMotionOn) {
      run.schedule?.();
    }
  };
  const spiderDemoTurnNow = () => {
    const run = demoRef.current;
    if (run.hidden || reducedMotionOn) return;
    if (run.timer !== null) window.clearTimeout(run.timer);
    run.timer = null;
    triggerSpiderTurn(pickRandomSpiderTurn());
  };
  const restart = () => setResetCount((count) => count + 1);
  const returnToFixture = () => {
    setScenario('landing');
    restart();
  };

  return (
    <div
      data-fixture={MAGIC_SWITCH_TEST_FIXTURE_MARKER}
      className="fixed inset-0"
      style={{ background: '#050b12', isolation: 'isolate' }}
    >
      <GameBoardScreen
        key={`${scenario}-${resetCount}`}
        config={boardConfig}
        lang="fr"
        boardStyle="neon"
        initialSnapshot={seed.snapshot}
        disableSavedGamePersistence
        magicSwitchTimeScale={timeScale}
        magicSwitchFreezeAngle={freezeAngle}
        magicSwitchDebugGeometry={debugGeometry}
        onBack={returnToFixture}
      />

      {scenario === 'tools-spider' && (
        <section
          aria-label="Spider autoplay demo"
          data-testid="spider-autoplay-demo"
          style={{
            position: 'fixed', top: 'max(env(safe-area-inset-top, 0px), 58px)', left: '50%',
            transform: 'translateX(-50%)', zIndex: 10003, width: 'min(94vw, 390px)',
            display: 'flex', flexDirection: 'column', gap: 8, padding: 10, boxSizing: 'border-box',
            border: '1px solid rgba(101,245,234,0.55)', borderRadius: 12,
            background: 'rgba(5,16,25,0.94)', color: '#F5FFFD', fontFamily: 'Rajdhani, Cairo, sans-serif',
          }}
        >
          <div aria-live="polite" data-testid="spider-demo-action" style={{ minHeight: 22, textAlign: 'center', fontSize: 15, fontWeight: 700, color: reducedMotionOn ? '#FFD166' : '#65F5EA' }}>
            {reducedMotionOn ? 'Reduced motion is ON – motion disabled' : demoAction}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" data-testid="spider-demo-pause" onClick={toggleSpiderDemoPause} style={{ flex: 1, minHeight: 48, border: '1px solid #65F5EA', borderRadius: 9, background: '#65F5EA', color: '#05131C', font: '700 15px Rajdhani, Cairo, sans-serif', cursor: 'pointer' }}>
              {demoPaused ? 'Resume' : 'Pause'}
            </button>
            <button type="button" data-testid="spider-demo-turn-now" onClick={spiderDemoTurnNow} disabled={reducedMotionOn || demoPaused} style={{ flex: 1, minHeight: 48, border: '1px solid rgba(245,255,253,0.35)', borderRadius: 9, background: '#12232D', color: '#F5FFFD', opacity: reducedMotionOn || demoPaused ? 0.55 : 1, font: '700 15px Rajdhani, Cairo, sans-serif', cursor: 'pointer' }}>
              Turn now
            </button>
          </div>
        </section>
      )}

      {/* ── Spider tilt (test only) ─────────────────────────────────────────
          Fixed to the bottom of the screen, clear of the board: the pose is
          asymmetric, so the only trustworthy judge is the eye on a real phone.
          Buttons nudge the extra tilt on top of the shipped base rotation; the
          readout always shows the total extra tilt, and 0 is exactly what the
          board draws in production. Nothing is persisted. */}
      <section
        aria-label="Spider tilt test control"
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 10001,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          padding: '6px 8px max(env(safe-area-inset-bottom, 0px), 6px)',
          background: 'rgba(5,16,25,0.97)',
          borderTop: '1px solid rgba(101,245,234,0.55)',
          color: '#F5FFFD',
          fontFamily: 'Rajdhani, Cairo, sans-serif',
          pointerEvents: 'auto',
        }}
      >
        <span style={{ fontSize: 11, letterSpacing: '0.06em', color: '#65F5EA' }}>TILT</span>
        {[-5, -1, 1, 5].map((step) => (
          <button
            key={step}
            type="button"
            data-testid={`spider-tilt-${step > 0 ? 'plus' : 'minus'}${Math.abs(step)}`}
            onClick={() => {
              // Write the module store synchronously, then remount the board —
              // the spider subscribes to nothing, so the next render is what
              // picks the value up (same pattern as the span row below).
              const next = Math.round((spiderTilt + step) * 100) / 100;
              setTestSpiderTilt(next);
              setSpiderTilt(next);
              setResetCount((n) => n + 1);
            }}
            style={{
              minWidth: 46, minHeight: 38, padding: '0 8px',
              border: '1px solid rgba(101,245,234,0.55)', borderRadius: 8,
              background: '#12232D', color: '#F5FFFD',
              font: '700 13px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
            }}
          >
            {step > 0 ? `+${step}` : step}
          </button>
        ))}
        <span
          data-testid="spider-tilt-readout"
          style={{ minWidth: 74, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
        >
          <strong style={{ fontSize: 15 }}>{spiderTilt > 0 ? `+${spiderTilt}` : spiderTilt}</strong>
          <span style={{ fontSize: 10, opacity: 0.7 }}>°</span>
        </span>
        <button
          type="button"
          onClick={() => { setTestSpiderTilt(0); setSpiderTilt(0); setResetCount((n) => n + 1); }}
          style={{
            minWidth: 46, minHeight: 38, padding: '0 8px',
            border: '1px solid rgba(245,255,253,0.26)', borderRadius: 8,
            background: '#12232D', color: '#F5FFFD',
            font: '700 12px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
          }}
        >
          RESET
        </button>
      </section>

      <section
        aria-label="Magic Switch phone test controls"
        style={{
          position: 'fixed',
          zIndex: 10000,
          top: 'max(env(safe-area-inset-top, 0px), 8px)',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(96vw, 430px)',
          boxSizing: 'border-box',
          padding: 9,
          border: '1px solid rgba(101,245,234,0.58)',
          borderRadius: 12,
          background: 'rgba(5,16,25,0.97)',
          color: '#F5FFFD',
          fontFamily: 'Rajdhani, Cairo, sans-serif',
          // Let taps pass through the test panel so it cannot mask the board;
          // interactive fixture controls opt back in below.
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: panelOpen ? 7 : 0 }}>
          <strong style={{ fontSize: 13, letterSpacing: '0.08em', color: '#65F5EA' }}>
            MAGIC SWITCH CHECK
          </strong>
          <span style={{ fontSize: 11, color: '#F5FFFD' }}>
            {panelOpen ? 'Memory only. Saved games disabled.' : activeScenario.title}
          </span>
          <button
            type="button"
            data-testid="magic-switch-panel-toggle"
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((open) => !open)}
            style={{
              marginLeft: 'auto', minWidth: 74, minHeight: 34, padding: '0 9px',
              border: '1px solid rgba(101,245,234,0.55)', borderRadius: 8,
              background: '#12232D', color: '#65F5EA',
              font: '700 11px Rajdhani, Cairo, sans-serif',
              whiteSpace: 'nowrap', cursor: 'pointer', pointerEvents: 'auto',
            }}
          >
            {panelOpen ? 'Hide' : 'Controls'}
          </button>
        </div>
        {panelOpen && (<>
        <div
          role="group"
          aria-label="Choose the Spider size"
          style={{ display: 'flex', gap: 5, marginBottom: 6 }}
        >
          {SPIDER_SPAN_SCENARIOS.map((span) => {
            const active = span === spiderSpan;
            return (
              <button
                key={span}
                type="button"
                aria-pressed={active}
                data-testid={`spider-span-${span}`}
                onClick={() => { setTestSpiderSpan(span); setSpiderSpan(span); setResetCount((n) => n + 1); }}
                style={{
                  flex: '1 1 0', minHeight: 40, padding: '0 6px',
                  border: `1px solid ${active ? '#65F5EA' : 'rgba(245,255,253,0.26)'}`,
                  borderRadius: 8,
                  background: active ? '#65F5EA' : '#12232D',
                  color: active ? '#05131C' : '#F5FFFD',
                  font: '700 12px Rajdhani, Cairo, sans-serif',
                  cursor: 'pointer', pointerEvents: 'auto',
                }}
              >
                {span}×
              </button>
            );
          })}
        </div>
        <div role="group" aria-label="Trigger Spider turn" style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
          <span style={{ flex: '0 0 auto', width: 52, fontSize: 10, fontWeight: 700, color: '#65F5EA' }}>TURN</span>
          {([90, 180, 360, 'random'] as const).map((turn) => (
            <span key={turn} style={{ display: 'flex', flex: '1 1 0', gap: 2 }}>
              {([-1, 1] as const).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  data-testid={`spider-turn-${turn}-${direction < 0 ? 'ccw' : 'cw'}`}
                  onClick={() => triggerSpiderTurn((turn === 'random' ? 35 + Math.random() * 325 : turn) * direction)}
                  style={{ flex: '1 1 0', minHeight: 32, padding: '0 3px', border: '1px solid rgba(245,255,253,0.26)', borderRadius: 6, background: '#12232D', color: '#F5FFFD', font: '700 9px Rajdhani, Cairo, sans-serif', cursor: 'pointer', pointerEvents: 'auto' }}
                >
                  {turn === 'random' ? 'Rnd' : `${turn}°`}{direction < 0 ? '↶' : '↷'}
                </button>
              ))}
            </span>
          ))}
        </div>
        <div
          role="group"
          aria-label="Choose Spider motion speed"
          style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}
        >
          <span style={{ flex: '0 0 auto', width: 52, fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: '#65F5EA' }}>
            SPEED
          </span>
          {[0.5, 1, 1.5, 2].map((speed) => {
            const active = currentSpiderMotionSpeed() === speed;
            return (
              <button
                key={speed}
                type="button"
                data-spider-motion-group="speed"
                data-value={speed}
                aria-pressed={active}
                onClick={() => applySpiderMotionSpeed(speed)}
                style={{
                  flex: '1 1 0', minHeight: 34, padding: '0 5px',
                  border: `1px solid ${active ? '#65F5EA' : 'rgba(245,255,253,0.26)'}`,
                  borderRadius: 7,
                  background: active ? '#65F5EA' : '#12232D',
                  color: active ? '#05131C' : '#F5FFFD',
                  font: '700 11px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
                  pointerEvents: 'auto',
                }}
              >
                ×{speed}
              </button>
            );
          })}
        </div>
        <div
          role="group"
          aria-label="Choose Spider motion amplitude"
          style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}
        >
          <span style={{ flex: '0 0 auto', width: 52, fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: '#65F5EA' }}>
            AMPLITUDE
          </span>
          {[0.6, 1, 1.5].map((amplitude) => {
            const active = currentSpiderMotionAmplitude() === amplitude;
            return (
              <button
                key={amplitude}
                type="button"
                data-spider-motion-group="amplitude"
                data-value={amplitude}
                aria-pressed={active}
                onClick={() => applySpiderMotionAmplitude(amplitude)}
                style={{
                  flex: '1 1 0', minHeight: 34, padding: '0 5px',
                  border: `1px solid ${active ? '#65F5EA' : 'rgba(245,255,253,0.26)'}`,
                  borderRadius: 7,
                  background: active ? '#65F5EA' : '#12232D',
                  color: active ? '#05131C' : '#F5FFFD',
                  font: '700 11px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
                  pointerEvents: 'auto',
                }}
              >
                ×{amplitude}
              </button>
            );
          })}
          <button
            type="button"
            data-spider-motion-group="enabled"
            data-value="off"
            aria-pressed={!currentSpiderMotionEnabled()}
            onClick={turnSpiderMotionOff}
            style={{
              flex: '0 0 auto', minHeight: 34, padding: '0 8px',
              border: `1px solid ${currentSpiderMotionEnabled() ? 'rgba(245,255,253,0.26)' : '#F08A8A'}`,
              borderRadius: 7,
              background: currentSpiderMotionEnabled() ? '#12232D' : '#4A2028',
              color: currentSpiderMotionEnabled() ? '#F5FFFD' : '#FFD9D9',
              font: '700 11px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
              pointerEvents: 'auto',
            }}
          >
            Motion off
          </button>
        </div>
        <div
          role="group"
          aria-label="Spider motion test switches"
          style={{ display: 'flex', gap: 5, marginBottom: 6 }}
        >
          <button
            type="button"
            data-testid="spider-legs-off"
            data-spider-motion-group="legs"
            data-value="off"
            aria-pressed={!currentSpiderLegsEnabled()}
            onClick={toggleSpiderLegs}
            style={{
              flex: '1 1 0', minHeight: 34, padding: '0 7px',
              border: `1px solid ${currentSpiderLegsEnabled() ? 'rgba(245,255,253,0.26)' : '#FFD166'}`,
              borderRadius: 7,
              background: currentSpiderLegsEnabled() ? '#12232D' : '#46351A',
              color: currentSpiderLegsEnabled() ? '#F5FFFD' : '#FFD166',
              font: '700 11px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
              pointerEvents: 'auto',
            }}
          >
            Legs off
          </button>
          <button
            type="button"
            data-testid="spider-hide"
            data-spider-motion-group="hidden"
            data-value="off"
            aria-pressed={currentSpiderHidden()}
            onClick={toggleSpiderHidden}
            style={{
              flex: '1 1 0', minHeight: 34, padding: '0 7px',
              border: `1px solid ${currentSpiderHidden() ? '#F08A8A' : 'rgba(245,255,253,0.26)'}`,
              borderRadius: 7,
              background: currentSpiderHidden() ? '#4A2028' : '#12232D',
              color: currentSpiderHidden() ? '#FFD9D9' : '#F5FFFD',
              font: '700 11px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
              pointerEvents: 'auto',
            }}
          >
            Hide spider
          </button>
          <button
            type="button"
            data-testid="spider-measure-10s"
            data-spider-measure="10s"
            onClick={markSpiderMeasureRequest}
            style={{
              flex: '1 1 0', minHeight: 34, padding: '0 7px',
              border: '1px solid rgba(101,245,234,0.55)', borderRadius: 7,
              background: '#12232D', color: '#65F5EA',
              font: '700 11px Rajdhani, Cairo, sans-serif', cursor: 'pointer',
              pointerEvents: 'auto',
            }}
          >
            Measure 10s
          </button>
        </div>
        <div
          role="group"
          aria-label="Choose a test case"
          style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }}
        >
          {SCENARIOS.map((entry) => {
            const active = entry.id === scenario;
            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={active}
                onClick={() => setScenario(entry.id)}
                style={{
                  flex: '0 0 auto',
                  minWidth: 76,
                  minHeight: 42,
                  padding: '0 9px',
                  border: `1px solid ${active ? '#65F5EA' : 'rgba(245,255,253,0.26)'}`,
                  borderRadius: 8,
                  background: active ? '#65F5EA' : '#12232D',
                  color: active ? '#052126' : '#F5FFFD',
                  font: '700 11px Rajdhani, Cairo, sans-serif',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  pointerEvents: 'auto',
                }}
              >
                {entry.title}
              </button>
            );
          })}
          <button
            type="button"
            onClick={restart}
            style={{
              flex: '0 0 auto',
              minWidth: 76,
              minHeight: 42,
              padding: '0 9px',
              border: '1px solid rgba(245,255,253,0.26)',
              borderRadius: 8,
              background: '#12232D',
              color: '#F5FFFD',
              font: '700 11px Rajdhani, Cairo, sans-serif',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              pointerEvents: 'auto',
            }}
          >
            Restart case
          </button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 5 }}>
          <button
            type="button"
            data-testid="magic-switch-debug-toggle"
            aria-label="Toggle Magic Switch geometry debug"
            aria-pressed={debugGeometry}
            onClick={() => setDebugGeometry(value => !value)}
            style={{
              minWidth: 116,
              minHeight: 38,
              padding: '0 10px',
              border: `1px solid ${debugGeometry ? '#FFD166' : 'rgba(245,255,253,0.26)'}`,
              borderRadius: 8,
              background: debugGeometry ? '#46351A' : '#12232D',
              color: debugGeometry ? '#FFD166' : '#F5FFFD',
              font: '700 11px Rajdhani, Cairo, sans-serif',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              pointerEvents: 'auto',
            }}
          >
            {debugGeometry ? 'Geometry ON' : 'Geometry debug'}
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '6px 2px 0' }}>
          <label htmlFor="magic-switch-time-scale" style={{ flex: '0 0 auto', fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: '#65F5EA' }}>
            TIME SCALE
          </label>
          <input
            id="magic-switch-time-scale"
            aria-label="Magic Switch effect timeScale"
            type="range"
            min="0.1"
            max="1"
            step="0.1"
            value={timeScale}
            onChange={event => setTimeScale(Number(event.currentTarget.value))}
            style={{ flex: '1 1 auto', minWidth: 56, accentColor: '#65F5EA', pointerEvents: 'auto' }}
          />
          <output htmlFor="magic-switch-time-scale" style={{ flex: '0 0 auto', minWidth: 32, textAlign: 'right', fontSize: 11, fontWeight: 700 }}>
            {timeScale.toFixed(1)}×
          </output>
          <span style={{ flex: '0 0 auto', fontSize: 9, color: '#E7F2F0' }}>
            0.1× = 10× slower
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '6px 2px 0' }}>
          <label htmlFor="magic-switch-freeze-angle" style={{ flex: '0 0 auto', fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: '#65F5EA' }}>
            HOLD ANGLE
          </label>
          <select
            id="magic-switch-freeze-angle"
            aria-label="Freeze Magic Switch ring angle during hold"
            value={freezeAngle ?? 'live'}
            onChange={event => {
              const value = event.currentTarget.value;
              setFreezeAngle(value === 'live' ? null : Number(value) as MagicSwitchFreezeAngle);
            }}
            style={{
              flex: '1 1 auto',
              minWidth: 92,
              minHeight: 34,
              border: '1px solid rgba(245,255,253,0.26)',
              borderRadius: 7,
              padding: '0 8px',
              background: '#12232D',
              color: '#F5FFFD',
              font: '700 11px Rajdhani, Cairo, sans-serif',
              pointerEvents: 'auto',
            }}
          >
            <option value="live">Live spin</option>
            <option value="0">0°</option>
            <option value="90">90°</option>
            <option value="180">180°</option>
            <option value="270">270°</option>
          </select>
          <span style={{ flex: '0 0 auto', fontSize: 9, color: '#E7F2F0' }}>
            frozen only during hold
          </span>
        </div>
        <p style={{ margin: '6px 2px 0', fontSize: 11, lineHeight: 1.2, color: '#E7F2F0' }}>
          {activeScenario.hint}
        </p>
        </>)}
        {isSelectionScenario(scenario) && (
          <div
            data-testid="magic-switch-selection-audit"
            data-parity-ok={parity.ok ? 'true' : 'false'}
            data-lock-active={selectionSnapshot.active ? 'true' : 'false'}
            data-landings={landingSeen}
            style={{
              display: 'flex', flexWrap: 'wrap', gap: '4px 10px', alignItems: 'center',
              margin: '6px 2px 0', padding: '5px 7px', borderRadius: 8,
              border: `1px solid ${parity.ok ? 'rgba(101,245,234,0.5)' : '#FF6B6B'}`,
              background: 'rgba(8,26,36,0.85)',
              font: '700 10px Rajdhani, Cairo, sans-serif', color: '#F5FFFD',
            }}
          >
            <span style={{ color: parity.ok ? '#65F5EA' : '#FF6B6B' }}>
              PARITY {parity.ok ? 'PASS' : 'FAIL'}
            </span>
            <span>expected [{parity.expected.join(' ') || '—'}]</span>
            <span>actual [{parity.actual.join(' ') || '—'}]</span>
            <span>eligible {eligiblePreview.length}</span>
            <span style={{ color: selectionSnapshot.active ? '#FFD166' : '#7FE8C0' }}>
              {selectionSnapshot.active
                ? `SELECTING${selectionSnapshot.paused ? ' (paused)' : ''}`
                : 'IDLE'}
            </span>
            <span>landings {landingSeen}</span>
          </div>
        )}
      </section>

    </div>
  );
}
