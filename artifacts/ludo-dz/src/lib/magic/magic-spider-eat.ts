import { getGridPos, TRACK_SIZE, type GameState } from '../ludo-engine';

/** Purely return the moved pawn to its yard if its final track cell is the Spider. */
export function applyMagicSpiderEat(state: GameState, pid: string, enabled: boolean): GameState {
  if (!enabled || !state.magicSpider) return state;
  const [player, index] = pid.split(':').map(Number);
  const piece = state.pieces.find(p => p.player === player && p.index === index);
  if (!piece || piece.relPos < 0 || piece.relPos >= TRACK_SIZE) return state;
  const cell = getGridPos(player, piece.relPos);
  if (!cell || cell[0] !== state.magicSpider.cell[0] || cell[1] !== state.magicSpider.cell[1]) return state;
  return { ...state, pieces: state.pieces.map(p => p === piece ? { ...p, relPos: -1 } : p) };
}
