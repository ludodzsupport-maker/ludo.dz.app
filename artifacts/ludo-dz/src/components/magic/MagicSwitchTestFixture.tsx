import { useEffect, useMemo, useState } from 'react';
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

type Scenario = 'landing' | 'capture-repeat' | 'gate' | 'forced' | 'restore' | 'magic-off' | 'ordinary' | 'ordinary-off';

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

interface FixtureSeed {
  snapshot: SavedGameSnapshot;
  forcedRandom?: number;
}

function makeFixtureSeed(scenario: Scenario): FixtureSeed {
  const baseGame = E.createGame(TEST_CONFIG.players, 2, TEST_PLAYER_SLOTS);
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

  const pieces = baseGame.pieces.map((piece) => {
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
];

export function MagicSwitchTestFixture() {
  const [scenario, setScenario] = useState<Scenario>('landing');
  const [resetCount, setResetCount] = useState(0);
  const [timeScale, setTimeScale] = useState(1);
  const [freezeAngle, setFreezeAngle] = useState<MagicSwitchFreezeAngle | null>(null);
  const [debugGeometry, setDebugGeometry] = useState(false);
  const seed = useMemo(() => makeFixtureSeed(scenario), [scenario, resetCount]);
  const activeScenario = SCENARIOS.find((entry) => entry.id === scenario)!;
  const boardConfig = scenario === 'magic-off' || scenario === 'ordinary-off'
    ? { ...TEST_CONFIG, magicMode: false }
    : TEST_CONFIG;

  useEffect(() => {
    if (seed.forcedRandom === undefined) return;
    const originalRandom = Math.random;
    Math.random = () => seed.forcedRandom!;
    return () => {
      Math.random = originalRandom;
    };
  }, [seed]);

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
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
          <strong style={{ fontSize: 13, letterSpacing: '0.08em', color: '#65F5EA' }}>
            MAGIC SWITCH CHECK
          </strong>
          <span style={{ fontSize: 11, color: '#F5FFFD' }}>
            Memory only. Saved games disabled.
          </span>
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
      </section>

    </div>
  );
}
