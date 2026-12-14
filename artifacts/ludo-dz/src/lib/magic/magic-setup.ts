import { FINISHED_POS, getGridPos, type GameState } from '../ludo-engine';
import { createMagicDicePlacements, type MagicDiePlacement } from './magic-dice';
import { createMagicGatePlacementSafe, type MagicGatePlacement } from './magic-gate';
import { pickMagicSpiderPlacement, type MagicSpiderPlacement } from './magic-spider';
import { pickMagicSwitchPlacement, type MagicSwitchPlacement } from './magic-switch';
import type { MagicTools } from './magic-tools';

/**
 * Apply the enabled Magic Tool set to a game state. This is the ONE place a
 * match's tool placements are created or repaired, used both for a brand-new
 * match and for a restored snapshot (and again on restart), so the three
 * call sites can never drift apart:
 *
 *   • Disabled tools leave NO trace: their state field is dropped, and a
 *     pending magic forced move goes with the dice (only the dice can mint
 *     one). Nothing downstream — rendering, relocation, landing effects,
 *     blocked-cell sets — can ever see a disabled tool.
 *   • Enabled tools keep a valid saved placement (a restored game never
 *     re-randomizes) and are repaired or randomly placed only when missing or
 *     overlapping, under exactly the same rules as before: placements never
 *     sit on a pawn, on another tool, or on an ineligible cell (a pawn may
 *     legitimately stand on a saved Switch — Step 1 has no landing effect — so
 *     a saved Switch is only moved when it overlaps another ITEM).
 *
 * Order is gate → dice → switch → spider, so with the Spider OFF the output
 * is byte-for-byte what the previous implementation produced (same blocked-
 * cell inputs, same Math.random call sequence). The Spider is placed last
 * and its saved cell is fed into the earlier tools' blocked inputs, so no
 * tool ever lands on it and it never lands on them.
 */
export function applyMagicToolSetup(state: GameState, tools: MagicTools): GameState {
  // 1) Strip disabled tools first, so nothing below (or anywhere else) can
  //    read them. Keys are genuinely deleted, not set to undefined.
  let base = state;
  if (!tools.gate || !tools.dice || !tools.switch || !tools.spider) {
    const stripped: Record<string, unknown> = { ...state };
    if (!tools.gate) delete stripped.magicGate;
    if (!tools.dice) {
      delete stripped.magicDice;
      delete stripped.magicForced;
    }
    if (!tools.switch) delete stripped.magicSwitch;
    if (!tools.spider) delete stripped.magicSpider;
    base = stripped as unknown as GameState;
  }
  if (!tools.gate && !tools.dice && !tools.switch && !tools.spider) return base;

  const cellKey = (c: readonly [number, number]) => `${c[0]},${c[1]}`;

  // Occupied track cells (pawns). Placement/repair must never overlap them.
  const occupiedPawnCells: [number, number][] = [];
  for (const p of base.pieces) {
    if (p.relPos < 0 || p.relPos >= FINISHED_POS) continue;
    const g = getGridPos(p.player, p.relPos);
    if (g) occupiedPawnCells.push([g[0], g[1]]);
  }
  const pawnKeys = new Set(occupiedPawnCells.map(cellKey));

  // The saved Spider cell (if any) is a blocked input for every earlier tool,
  // exactly like the other items: a repaired gate/dice/switch must never
  // move onto it. Undefined on a fresh game, so nothing changes there.
  const savedSpiderCell = tools.spider && base.magicSpider ? base.magicSpider.cell : undefined;
  const spiderKey = savedSpiderCell ? cellKey(savedSpiderCell) : null;

  // 2) The gate. Older Magic Mode saves may lack it (or carry a legacy
  //    overlap); repair it to a safe, free cell.
  let magicGate: MagicGatePlacement | undefined;
  if (tools.gate) {
    const gateBlockedItems = [
      ...(base.magicDice ?? []),
      ...(savedSpiderCell ? [{ cell: savedSpiderCell }] : []),
    ];
    magicGate = base.magicGate ?? createMagicGatePlacementSafe(base.pieces, gateBlockedItems);
    const gateKey = cellKey(magicGate.cell);
    const onPawn = pawnKeys.has(gateKey);
    const onDie = (base.magicDice ?? []).some(d => cellKey(d.cell) === gateKey);
    const onSpider = spiderKey !== null && gateKey === spiderKey;
    if (onPawn || onDie || onSpider) {
      magicGate = createMagicGatePlacementSafe(base.pieces, gateBlockedItems);
    }
  }

  // 3) Magic dice: keep saved valid dice when they don't overlap pawns / gate
  //    / spider / each other; otherwise (missing or overlapping) recreate
  //    them safely.
  let magicDice: readonly MagicDiePlacement[] | undefined;
  if (tools.dice) {
    magicDice = base.magicDice;
    if (magicDice) {
      const gateKey = magicGate ? cellKey(magicGate.cell) : null;
      const seen = new Set<string>();
      let bad = false;
      for (const d of magicDice) {
        const k = cellKey(d.cell);
        if (seen.has(k) || (gateKey !== null && k === gateKey) || (spiderKey !== null && k === spiderKey) || pawnKeys.has(k)) { bad = true; break; }
        seen.add(k);
      }
      if (bad) magicDice = undefined;
    }
    if (!magicDice) {
      magicDice = createMagicDicePlacements([
        ...(magicGate ? [magicGate.cell] : []),
        ...(savedSpiderCell ? [savedSpiderCell] : []),
        ...occupiedPawnCells,
      ]);
    }
  }

  // 4) Existing tools take priority on restore. A pawn can legitimately stand
  //    on an existing Switch (Step 1 has no landing effect), so do not move it
  //    then; only an overlap with another ITEM forces a re-pick.
  let magicSwitch: MagicSwitchPlacement | null | undefined;
  if (tools.switch) {
    const blockedItems: (readonly [number, number])[] = [
      ...(magicGate ? [magicGate.cell] : []),
      ...(magicDice ?? []).map(d => d.cell),
      ...(savedSpiderCell ? [savedSpiderCell] : []),
    ];
    const switchOverlapsItem = base.magicSwitch && blockedItems.some(
      cell => cellKey(cell) === cellKey(base.magicSwitch!.cell),
    );
    magicSwitch = !switchOverlapsItem && base.magicSwitch
      ? base.magicSwitch
      : pickMagicSwitchPlacement(Math.random, [...blockedItems, ...occupiedPawnCells]);
  }

  // 5) The Spider, last. Same restore rule as the Switch: a pawn may stand
  //    on a saved Spider (landing does nothing in Step 1), so only an
  //    overlap with another ITEM forces a re-pick; a missing Spider is
  //    placed now (Step 1: at game start; a later step gates this on the
  //    every-colour-out condition, which the absent field already models).
  let magicSpider: MagicSpiderPlacement | null | undefined;
  if (tools.spider) {
    const blockedItems: (readonly [number, number])[] = [
      ...(magicGate ? [magicGate.cell] : []),
      ...(magicDice ?? []).map(d => d.cell),
      ...(magicSwitch ? [magicSwitch.cell] : []),
    ];
    const spiderOverlapsItem = base.magicSpider && blockedItems.some(
      cell => cellKey(cell) === cellKey(base.magicSpider!.cell),
    );
    magicSpider = !spiderOverlapsItem && base.magicSpider
      ? base.magicSpider
      : pickMagicSpiderPlacement(Math.random, [...blockedItems, ...occupiedPawnCells]);
  }

  return {
    ...base,
    ...(magicGate ? { magicGate } : {}),
    ...(magicDice ? { magicDice } : {}),
    ...(magicSwitch ? { magicSwitch } : {}),
    ...(magicSpider ? { magicSpider } : {}),
  };
}
