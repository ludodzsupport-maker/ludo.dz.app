import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GameBoardScreen } from '../GameBoardScreen';
import type { BoardStyle } from '../../App';
import type { GameConfig } from '../GameConfigOverlay';
import { SAVED_GAME_VERSION, type SavedGameSnapshot } from '../../lib/saved-game';
import * as E from '../../lib/ludo-engine';
import {
  SpiderWebMortarFX,
  type SpiderWebMortarHandle,
  type SpiderWebStatus,
} from './SpiderWebMortarFX';

interface BoardRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ViewportSize {
  width: number;
  height: number;
}

type ScenarioId = 'near' | 'far' | 'diagonal' | 'vertical';

const TEST_CONFIG: GameConfig = {
  rule: 'classic',
  players: 4,
  modeId: 'passnplay',
  humanColor: 0,
  magicMode: false,
};
const PLAYER_SLOTS = [0, 1, 2, 3] as const;
const THEMES: readonly { id: BoardStyle; label: string }[] = [
  { id: 'neon', label: 'Neon' },
  { id: 'classic', label: 'Classic' },
  { id: 'dz', label: 'DZ' },
  { id: 'normal', label: 'Normal' },
  { id: 'flag', label: 'Flag' },
];
const COLORS_BY_THEME: Record<BoardStyle, readonly string[]> = {
  neon: ['Red', 'Blue', 'Yellow', 'Green'],
  classic: ['Red', 'Blue', 'Yellow', 'Green'],
  dz: ['Yellow', 'Blue', 'Brown', 'White'],
  normal: ['Red', 'Blue', 'Yellow', 'Green'],
  flag: ['Red', 'Blue', 'Yellow', 'Green'],
};
const SCENARIOS: readonly { id: ScenarioId; label: string; sourceIndex: number; targetIndex: number; detail: string }[] = [
  { id: 'near', label: 'Near', sourceIndex: 20, targetIndex: 21, detail: 'One-cell lob' },
  { id: 'far', label: 'Far', sourceIndex: 20, targetIndex: 2, detail: 'Long horizontal' },
  { id: 'diagonal', label: 'Diagonal', sourceIndex: 1, targetIndex: 36, detail: 'Long diagonal' },
  { id: 'vertical', label: 'Vertical', sourceIndex: 7, targetIndex: 33, detail: 'Long vertical' },
];

function relativePositionForPathIndex(player: number, pathIndex: number): number {
  const target = E.MAIN_PATH[pathIndex];
  if (!target) throw new Error(`Invalid Spider preview target path index: ${pathIndex}`);
  for (let relPos = 0; relPos < E.TRACK_SIZE; relPos += 1) {
    const cell = E.getGridPos(player, relPos);
    if (cell && cell[0] === target[0] && cell[1] === target[1]) return relPos;
  }
  throw new Error(`Preview pawn ${player} cannot occupy path index ${pathIndex}.`);
}

function makePreviewSnapshot(theme: BoardStyle, pawnColor: number, targetIndex: number): SavedGameSnapshot {
  const base = E.createGame(4, 4, PLAYER_SLOTS);
  const relPos = relativePositionForPathIndex(pawnColor, targetIndex);
  const pieces = base.pieces.map((piece) => (
    piece.player === pawnColor && piece.index === 0
      ? { ...piece, relPos }
      : piece
  ));
  const game: E.GameState = {
    ...base,
    pieces,
    activePlayer: 0,
    phase: 'rolling',
    dice: 0,
    diceRolled: false,
    movable: [],
    winner: null,
    lastCapture: false,
    message: '',
  };

  return {
    version: SAVED_GAME_VERSION,
    savedAt: '2026-12-20T00:00:00.000Z',
    config: TEST_CONFIG,
    boardStyle: theme,
    game,
    lastDice: [0, 0, 0, 0],
    speedDice: 50,
    speedPawns: 50,
    stats: { moveCount: 0, captureCounts: [0, 0, 0, 0], matchDurationMs: 0 },
  };
}

function sameRect(a: BoardRect | null, b: BoardRect): boolean {
  return !!a
    && Math.abs(a.left - b.left) < 0.25
    && Math.abs(a.top - b.top) < 0.25
    && Math.abs(a.width - b.width) < 0.25
    && Math.abs(a.height - b.height) < 0.25;
}

function controlButtonStyle(accent = false, disabled = false): React.CSSProperties {
  return {
    minHeight: 38,
    padding: '0 11px',
    border: `1px solid ${accent ? 'rgba(137,233,220,0.78)' : 'rgba(240,250,247,0.20)'}`,
    borderRadius: 9,
    background: accent ? 'linear-gradient(135deg,#8FE8D9,#B3EEDB)' : '#17232D',
    color: accent ? '#0c2526' : '#F4F7F6',
    font: '700 12px Rajdhani, Cairo, sans-serif',
    letterSpacing: '0.02em',
    whiteSpace: 'nowrap',
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.42 : 1,
    touchAction: 'manipulation',
  };
}

function controlSelectStyle(): React.CSSProperties {
  return {
    minWidth: 0,
    minHeight: 38,
    padding: '0 8px',
    border: '1px solid rgba(240,250,247,0.20)',
    borderRadius: 9,
    background: '#17232D',
    color: '#F4F7F6',
    font: '600 12px Rajdhani, Cairo, sans-serif',
    touchAction: 'manipulation',
  };
}

export function SpiderWebPreviewFixture() {
  const gameRootRef = useRef<HTMLDivElement | null>(null);
  const fxRef = useRef<SpiderWebMortarHandle | null>(null);
  const [theme, setTheme] = useState<BoardStyle>('dz');
  const [pawnColor, setPawnColor] = useState(0);
  const [scenarioId, setScenarioId] = useState<ScenarioId>('diagonal');
  const [resetCount, setResetCount] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [status, setStatus] = useState<SpiderWebStatus>('idle');
  const [reducedMotion, setReducedMotion] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ));
  const [viewport, setViewport] = useState<ViewportSize>(() => ({
    width: typeof window === 'undefined' ? 390 : window.innerWidth,
    height: typeof window === 'undefined' ? 844 : window.innerHeight,
  }));
  const [boardRect, setBoardRect] = useState<BoardRect | null>(null);

  const scenario = SCENARIOS.find((entry) => entry.id === scenarioId) ?? SCENARIOS[2];
  const sourceCell = E.MAIN_PATH[scenario.sourceIndex];
  const targetCell = E.MAIN_PATH[scenario.targetIndex];
  const snapshot = useMemo(
    () => makePreviewSnapshot(theme, pawnColor, scenario.targetIndex),
    [theme, pawnColor, scenario.targetIndex, resetCount],
  );
  const boardKey = `${theme}-${pawnColor}-${scenarioId}-${resetCount}`;

  useLayoutEffect(() => {
    const root = gameRootRef.current;
    if (!root) return;

    const measure = () => {
      const board = Array.from(root.querySelectorAll<SVGSVGElement>('svg[viewBox="0 0 15 15"]'))
        .find((candidate) => {
          const rect = candidate.getBoundingClientRect();
          return rect.width > 120 && Math.abs(rect.width - rect.height) < 3;
        });
      if (board) {
        const rect = board.getBoundingClientRect();
        const next = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
        setBoardRect((previous) => sameRect(previous, next) ? previous : next);
      }
      const nextViewport = { width: window.innerWidth, height: window.innerHeight };
      setViewport((previous) => (
        previous.width === nextViewport.width && previous.height === nextViewport.height
          ? previous
          : nextViewport
      ));
    };

    measure();
    // If the SVG has not completed its first layout yet, one one-shot frame is
    // enough; there is no polling loop. The ResizeObserver then owns changes.
    const firstLayoutFrame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    const board = Array.from(root.querySelectorAll<SVGSVGElement>('svg[viewBox="0 0 15 15"]'))
      .find((candidate) => {
        const rect = candidate.getBoundingClientRect();
        return rect.width > 120 && Math.abs(rect.width - rect.height) < 3;
      });
    if (board) observer.observe(board);
    window.addEventListener('resize', measure, { passive: true });

    return () => {
      cancelAnimationFrame(firstLayoutFrame);
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [boardKey]);

  useLayoutEffect(() => {
    // Layout/theme/target changes invalidate the previous screen-space anchors.
    // The one-frame effect is disposable and never participates in gameplay.
    fxRef.current?.reset();
  }, [boardKey]);

  useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    setReducedMotion(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  const play = () => {
    fxRef.current?.launch();
  };
  const release = () => {
    fxRef.current?.release();
  };
  const stop = () => {
    fxRef.current?.reset();
  };
  const selectTheme = (next: BoardStyle) => {
    fxRef.current?.reset();
    setTheme(next);
  };
  const selectColor = (next: number) => {
    fxRef.current?.reset();
    setPawnColor(next);
  };
  const selectScenario = (next: ScenarioId) => {
    fxRef.current?.reset();
    setScenarioId(next);
  };

  const exitPreview = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('qa');
    window.location.assign(`${url.pathname}${url.search}${url.hash}`);
  };

  const statusLabel = status === 'launching'
    ? 'Sequence playing'
    : status === 'trapped'
      ? 'Web settled · static'
      : status === 'releasing'
        ? 'Releasing silk'
        : 'Ready';

  return (
    <div
      data-fixture="spider-web-preview-only"
      className="fixed inset-0"
      style={{ background: '#050b12', isolation: 'isolate', overflow: 'hidden' }}
    >
      <div ref={gameRootRef} style={{ position: 'absolute', inset: 0 }}>
        <GameBoardScreen
          key={boardKey}
          config={TEST_CONFIG}
          lang="fr"
          boardStyle={theme}
          initialSnapshot={snapshot}
          disableSavedGamePersistence
          onBack={() => {}}
        />
      </div>

      {/* The real board is display-only here: the blocker prevents accidental
          dice/pawn input, while the isolated QA panel remains above it. */}
      <div
        aria-hidden="true"
        data-spider-web-board-input-blocker="true"
        style={{ position: 'fixed', inset: 0, zIndex: 30, pointerEvents: 'auto', background: 'transparent' }}
      />

      {boardRect && (
        <SpiderWebMortarFX
          ref={fxRef}
          boardRootRef={gameRootRef}
          boardRect={boardRect}
          sourceCell={sourceCell}
          targetCell={targetCell}
          targetPid={`${pawnColor}:0`}
          viewport={viewport}
          reducedMotion={reducedMotion}
          onStatusChange={setStatus}
        />
      )}

      <section
        aria-label="Spider web mortar visual QA controls"
        data-testid="spider-web-qa-controls"
        style={{
          position: 'fixed',
          zIndex: 10000,
          top: 'max(env(safe-area-inset-top, 0px), 7px)',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(95vw, 430px)',
          boxSizing: 'border-box',
          padding: 8,
          border: '1px solid rgba(174,237,225,0.38)',
          borderRadius: 14,
          background: 'rgba(8,17,24,0.96)',
          boxShadow: '0 8px 28px rgba(0,0,0,0.28)',
          color: '#F4F7F6',
          fontFamily: 'Rajdhani, Cairo, sans-serif',
          pointerEvents: 'auto',
          backdropFilter: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minHeight: 36 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <strong style={{ fontSize: 12, letterSpacing: '0.08em', color: '#A5EBDD' }}>WEB MORTAR · QA</strong>
              <span style={{ fontSize: 10, color: 'rgba(244,247,246,0.53)' }}>Visual only</span>
            </div>
            <div data-testid="spider-web-state" style={{ fontSize: 10, color: 'rgba(244,247,246,0.74)', lineHeight: 1.05 }}>
              {statusLabel} · {scenario.detail}
            </div>
          </div>
          <button
            type="button"
            data-testid="spider-web-play"
            onClick={play}
            disabled={!boardRect || status === 'releasing'}
            style={controlButtonStyle(true, !boardRect || status === 'releasing')}
          >
            {status === 'launching' ? 'Playing…' : 'Replay'}
          </button>
          {status === 'launching' ? (
            <button type="button" data-testid="spider-web-stop" onClick={stop} style={controlButtonStyle()}>
              Stop
            </button>
          ) : (
            <button
              type="button"
              data-testid="spider-web-release"
              onClick={release}
              disabled={status !== 'trapped'}
              style={controlButtonStyle(false, status !== 'trapped')}
            >
              Release
            </button>
          )}
          <button
            type="button"
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((open) => !open)}
            style={{ ...controlButtonStyle(), minWidth: 40, padding: '0 9px' }}
          >
            {panelOpen ? 'Hide' : '•••'}
          </button>
        </div>

        {panelOpen && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, paddingTop: 7 }}>
            <label style={{ display: 'grid', gap: 3, fontSize: 10, color: 'rgba(244,247,246,0.68)' }}>
              Target layout
              <select
                aria-label="Target layout"
                data-testid="spider-web-layout"
                value={scenarioId}
                onChange={(event) => selectScenario(event.currentTarget.value as ScenarioId)}
                style={controlSelectStyle()}
              >
                {SCENARIOS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label} · {entry.detail}</option>)}
              </select>
            </label>
            <label style={{ display: 'grid', gap: 3, fontSize: 10, color: 'rgba(244,247,246,0.68)' }}>
              Board theme
              <select
                aria-label="Board theme"
                data-testid="spider-web-theme"
                value={theme}
                onChange={(event) => selectTheme(event.currentTarget.value as BoardStyle)}
                style={controlSelectStyle()}
              >
                {THEMES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </select>
            </label>
            <label style={{ display: 'grid', gap: 3, fontSize: 10, color: 'rgba(244,247,246,0.68)' }}>
              Pawn colour
              <select
                aria-label="Pawn colour"
                data-testid="spider-web-color"
                value={pawnColor}
                onChange={(event) => selectColor(Number(event.currentTarget.value))}
                style={controlSelectStyle()}
              >
                {COLORS_BY_THEME[theme].map((color, index) => <option key={color} value={index}>{color}</option>)}
              </select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, minHeight: 38, padding: '0 7px', border: '1px solid rgba(240,250,247,0.15)', borderRadius: 9, fontSize: 11 }}>
              <input
                type="checkbox"
                aria-label="Reduced motion"
                data-testid="spider-web-reduced-motion"
                checked={reducedMotion}
                onChange={(event) => setReducedMotion(event.currentTarget.checked)}
                style={{ accentColor: '#A5EBDD', width: 16, height: 16 }}
              />
              Reduced motion
            </label>
            <div style={{ display: 'flex', gap: 6, gridColumn: '1 / -1' }}>
              <button type="button" data-testid="spider-web-reset" onClick={() => { stop(); setResetCount((count) => count + 1); }} style={{ ...controlButtonStyle(), flex: 1 }}>
                Reset fixture
              </button>
              <button type="button" onClick={exitPreview} style={{ ...controlButtonStyle(), flex: 1 }}>
                Exit preview
              </button>
            </div>
            <div style={{ gridColumn: '1 / -1', fontSize: 10, lineHeight: 1.25, color: 'rgba(244,247,246,0.48)' }}>
              Temporary QA scene · no counters, targeting rules, immobilisation, saves or sounds.
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
