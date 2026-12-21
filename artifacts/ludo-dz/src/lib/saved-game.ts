import type { BoardStyle } from '../App';
import type { GameConfig } from '../components/GameConfigOverlay';
import { FINISHED_POS, type GameState } from './ludo-engine';
import { isValidMagicDicePlacements, type MagicForcedMove } from './magic/magic-dice';
import { isValidMagicGatePlacement } from './magic/magic-gate';
import { isValidMagicSwitchPlacement } from './magic/magic-switch';
import { isValidMagicToolFlags } from './magic/magic-tools';
import { isCaptureFxId } from './capture-fx';
import { isValidMagicSpiderPlacement, type MagicSpiderPlacement } from './magic/magic-spider';
import { SPEED_MIN, SPEED_MAX, type LegacyAnimSpeed } from './anim-speed';

export const SAVED_GAME_STORAGE_KEY = 'ludo-dz:saved-game';
export const SAVED_GAME_VERSION = 1 as const;

export interface SavedGameSnapshot {
  version: typeof SAVED_GAME_VERSION;
  savedAt: string;
  config: GameConfig;
  boardStyle?: BoardStyle;
  game: GameState;
  /** Stationary Spider location; absent in older saves and when disabled. */
  magicSpider?: MagicSpiderPlacement;
  lastDice: number[];
  /**
   * Legacy three-mode animation speed from pre-slider builds. Read-only:
   * migrated to speedDice/speedPawns on load (see lib/anim-speed), never
   * written anymore. Kept optional so pre-slider saves still validate.
   */
  animSpeed?: LegacyAnimSpeed;
  /** Continuous dice-roll speed slider (0–100). Absent in pre-slider saves. */
  speedDice?: number;
  /** Continuous pawn-movement speed slider (0–100). Absent in pre-slider saves. */
  speedPawns?: number;
  stats: {
    moveCount: number;
    captureCounts: number[];
    matchDurationMs: number;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidGameConfig(value: unknown): value is GameConfig {
  if (!isRecord(value)) return false;
  return (value.rule === 'classic' || value.rule === 'quick' || value.rule === 'teamup')
    && typeof value.modeId === 'string'
    && typeof value.players === 'number'
    && Number.isInteger(value.players)
    && value.players >= 2
    && value.players <= 4
    && (value.humanColor === undefined || (typeof value.humanColor === 'number' && Number.isInteger(value.humanColor) && value.humanColor >= 0 && value.humanColor <= 3))
    && (value.excludedColor === undefined || (typeof value.excludedColor === 'number' && Number.isInteger(value.excludedColor) && value.excludedColor >= 0 && value.excludedColor <= 3))
    && (value.magicMode === undefined || typeof value.magicMode === 'boolean')
    // Per-tool Magic Mode selection: absent in older saves (accepted as all
    // tools active), rejected only when present but malformed.
    && (value.magicTools === undefined || isValidMagicToolFlags(value.magicTools))
    // Capture Effect selection: absent in older saves (accepted as
    // "original" — Original capture visuals untouched), rejected only when
    // present but not a known effect id.
    && (value.captureFx === undefined || isCaptureFxId(value.captureFx));
}

/**
 * Optional pending magic forced move (step 4A normal / 4B red): absent in old
 * saves (accepted), and rejected wholesale when present but malformed.
 */
function isValidMagicForced(value: unknown): value is MagicForcedMove {
  if (!isRecord(value)) return false;
  return typeof value.pawnId === 'string'
    && /^\d+:\d+$/.test(value.pawnId)
    && (value.kind === 'normal' || value.kind === 'red')
    && typeof value.value === 'number'
    && Number.isInteger(value.value)
    && value.value >= 1
    && value.value <= 6
    && typeof value.mover === 'number'
    && Number.isInteger(value.mover)
    && value.mover >= 0
    && value.mover <= 3
    && (value.chain === undefined
      || (typeof value.chain === 'number' && Number.isInteger(value.chain) && value.chain >= 1));
}

function isValidGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.pieces) || !Array.isArray(value.playerSlots) || !Array.isArray(value.movable)) return false;
  return Number.isInteger(value.activePlayer)
    && Number.isInteger(value.numPlayers)
    && Number.isInteger(value.dice)
    && typeof value.diceRolled === 'boolean'
    && (value.winner === null || Number.isInteger(value.winner))
    && (value.phase === 'rolling' || value.phase === 'selecting' || value.phase === 'done')
    && Number.isInteger(value.consecutiveSixes)
    && isValidMagicDicePlacements(value.magicDice)
    && (value.magicGate === undefined || isValidMagicGatePlacement(value.magicGate))
    && (value.magicSwitch === undefined || isValidMagicSwitchPlacement(value.magicSwitch))
    && (value.magicForced === undefined || isValidMagicForced(value.magicForced))
    && (value.silkRestriction === undefined || (isRecord(value.silkRestriction)
      && typeof value.silkRestriction.pawnId === 'string'
      && /^\d+:\d+$/.test(value.silkRestriction.pawnId)
      && Number.isInteger(value.silkRestriction.remainingTurns)
      && (value.silkRestriction.remainingTurns as number) >= 1
      && (value.silkRestriction.remainingTurns as number) <= 4
      && value.pieces.some(piece => isRecord(piece)
        && `${piece.player}:${piece.index}` === (value.silkRestriction as Record<string, unknown>).pawnId
        && piece.relPos !== FINISHED_POS)
      && value.playerSlots.includes(Number(value.silkRestriction.pawnId.split(':')[0]))))
    && typeof value.lastCapture === 'boolean'
    && typeof value.message === 'string'
    // Placement ladder (continue-after-finish sessions): absent in pre-ladder
    // saves — accepted as absent, rejected when present but garbage.
    && (value.finishOrder === undefined
      || (Array.isArray(value.finishOrder) && value.finishOrder.every(slot => Number.isInteger(slot))))
    && value.pieces.every(piece => isRecord(piece)
      && Number.isInteger(piece.player)
      && Number.isInteger(piece.index)
      && Number.isInteger(piece.relPos)
      // Old saves written before the home-lane length fix used a 6-square lane
      // (relPos 56/57). They are no longer migrated — they are discarded, so
      // any out-of-domain relPos marks a stale snapshot and is rejected here.
      && (piece.relPos as number) >= -1
      && (piece.relPos as number) <= FINISHED_POS)
    && value.playerSlots.every(slot => Number.isInteger(slot))
    && value.movable.every(id => typeof id === 'string');
}

export function validateSavedGameSnapshot(value: unknown): SavedGameSnapshot | null {
  if (!isRecord(value)) return null;
  if (value.version !== SAVED_GAME_VERSION) return null;
  if (typeof value.savedAt !== 'string' || Number.isNaN(Date.parse(value.savedAt))) return null;
  if (!isValidGameConfig(value.config) || !isValidGameState(value.game)) return null;
  if (value.magicSpider !== undefined && !isValidMagicSpiderPlacement(value.magicSpider)) return null;
  if (value.boardStyle !== undefined && value.boardStyle !== 'neon' && value.boardStyle !== 'classic' && value.boardStyle !== 'dz' && value.boardStyle !== 'normal' && value.boardStyle !== 'flag') return null;
  if (!Array.isArray(value.lastDice) || !value.lastDice.every(die => Number.isInteger(die))) return null;
  // Speed fields: accept the new continuous sliders (0–100), the retired
  // three-mode animSpeed (migrated on load), or neither (defaults) — but
  // never garbage. This is what lets an old Lent/Normal/Rapide save upgrade
  // in place instead of being discarded.
  const isValidSlider = (v: unknown): boolean =>
    typeof v === 'number' && Number.isFinite(v) && v >= SPEED_MIN && v <= SPEED_MAX;
  if (value.animSpeed !== undefined && value.animSpeed !== 'fast' && value.animSpeed !== 'normal' && value.animSpeed !== 'slow') return null;
  if (value.speedDice !== undefined && !isValidSlider(value.speedDice)) return null;
  if (value.speedPawns !== undefined && !isValidSlider(value.speedPawns)) return null;
  if (!isRecord(value.stats)
    || typeof value.stats.matchDurationMs !== 'number'
    || !Number.isFinite(value.stats.matchDurationMs)
    || !Number.isInteger(value.stats.moveCount)
    || !Array.isArray(value.stats.captureCounts)
    || !value.stats.captureCounts.every(count => Number.isInteger(count))) return null;
  return value as unknown as SavedGameSnapshot;
}

export function readSavedGame(): SavedGameSnapshot | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(SAVED_GAME_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    const snapshot = validateSavedGameSnapshot(parsed);
    if (!snapshot) {
      clearSavedGame();
      return null;
    }
    return snapshot;
  } catch (error) {
    clearSavedGame();
    return null;
  }
}

export function writeSavedGame(snapshot: SavedGameSnapshot): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(SAVED_GAME_STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch (error) {
    console.error('[saved-game] snapshot write failed', { key: SAVED_GAME_STORAGE_KEY, error });
    return false;
  }
}

export function clearSavedGame(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SAVED_GAME_STORAGE_KEY);
}
