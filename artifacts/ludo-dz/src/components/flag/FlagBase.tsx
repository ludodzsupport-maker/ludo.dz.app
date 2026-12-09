// ─── Flag theme — Part A: the play surface sits ON the Algerian flag ────────
// The board is a square and the flag is 2:3, so the board shows the flag's
// central square. Everything here is painted BEFORE the home trays and the path
// cells, so the flag is the board's ground and the cells sit on top of it.
//
//   layer 1  the flag            15x15 square, left/green + right/white,
//                                seam exactly on the vertical centre (x = 7.5)
//   layer 2  ivory shield disc   straddles the seam, behind the emblem
//   layer 3  the full emblem     FlagEmblem at Rc = H/4 = 3.75, centred (7.5,7.5)
//
// Why the shield: the emblem is red (#D21034) and red on the flag's own green
// (#006233) measures 1.38:1 — it would be unreadable on that half. On the ivory
// shield the same red measures 4.99:1 (left) to 5.43:1 (right), so the emblem
// reads at full strength across the whole seam.
//
// Static, flat SVG only: no filters, no blur, no gradients, no animation.

import { memo } from 'react';
import * as FLAG from '../../lib/board-theme-flag';
import { FlagEmblem } from './FlagEmblem';

/** The board is 15 user units square; the seam sits on its vertical centre. */
const BOARD = 15;
const SEAM = BOARD / 2;              // 7.5
/**
 * Emblem radius. The official proportion is R = H/4 (3.75 on a 15-unit board),
 * but at that size the emblem covers 43 path cells, swallows the four cells
 * adjacent to the hub that pawns stand on, and runs into the home trays. The
 * board is only 15 units across, so the flag artwork is scaled down until it is
 * clear of everything playable:
 *   nearest home-tray corner is 1.838 from the centre -> shield must be <= 1.838
 *   R = 1.62 -> shield 1.72, emblem 22% of the board width, centred on the seam.
 * The emblem's PROPORTIONS stay the official ones (Law 63-145); only its scale is
 * adapted to the play surface, which is the normal treatment for a flag artwork
 * set behind a game board.
 */
export const FLAG_BASE_EMBLEM_RC = 1.62;
/** Shield radius — a hair larger than the emblem so it frames it cleanly, and
 *  clear of every home tray (the nearest tray corner is 1.838 from the centre). */
const SHIELD_R = 1.72;

/** Layer 1 — the flag itself. Sits under everything on the board. */
export const FlagBaseGround = memo(function FlagBaseGround() {
  return (
    <g pointerEvents="none">
      {/* Central square of a 2:3 flag. Hoist (green) left, fly (white) right,
          seam exactly on the vertical centre. */}
      <rect x="0" y="0" width={SEAM} height={BOARD} fill={FLAG.FLAG_BASE_GREEN} />
      <rect x={SEAM} y="0" width={SEAM} height={BOARD} fill={FLAG.FLAG_BASE_WHITE} />
    </g>
  );
});

/**
 * Layer 3 — the emblem plate. Drawn ABOVE the path cells (so the cell grid and
 * its hairlines never cut across the crescent) but BELOW the pawns, so a pawn
 * standing on the cross still sits on top of the flag artwork. The ivory shield
 * keeps the emblem at 4.99:1 on both halves of the flag.
 */
export const FlagEmblemPlate = memo(function FlagEmblemPlate() {
  return (
    <g pointerEvents="none">
      <rect x="6" y="6" width="1" height="1" fill="#9ABDA7" pointerEvents="none" />
      <rect x="8" y="6" width="1" height="1" fill="#F8F5EE" pointerEvents="none" />
      <rect x="6" y="8" width="1" height="1" fill="#9ABDA7" pointerEvents="none" />
      <rect x="8" y="8" width="1" height="1" fill="#F8F5EE" pointerEvents="none" />
      <rect x="6.014" y="5.97" width="0.646" height="0.06" fill="#9ABDA7" pointerEvents="none" />
      <rect x="5.97" y="6.014" width="0.06" height="0.646" fill="#9ABDA7" pointerEvents="none" />
      <rect x="8.34" y="5.97" width="0.646" height="0.06" fill="#F8F5EE" pointerEvents="none" />
      <rect x="8.97" y="6.014" width="0.06" height="0.646" fill="#F8F5EE" pointerEvents="none" />
      <rect x="6.014" y="8.97" width="0.646" height="0.06" fill="#9ABDA7" pointerEvents="none" />
      <rect x="5.97" y="8.34" width="0.06" height="0.646" fill="#9ABDA7" pointerEvents="none" />
      <rect x="8.34" y="8.97" width="0.646" height="0.06" fill="#F8F5EE" pointerEvents="none" />
      <rect x="8.97" y="8.34" width="0.06" height="0.646" fill="#F8F5EE" pointerEvents="none" />
      {/* Ivory shield disc + hairline rim */}
      <circle cx={SEAM} cy={SEAM} r={SHIELD_R} fill={FLAG.EMBLEM_SHIELD_FILL} />
      {/* Full official emblem, centred on the seam */}
      <FlagEmblem cx={SEAM} cy={SEAM} scale={FLAG_BASE_EMBLEM_RC} fill={FLAG.FLAG_RED} />
    </g>
  );
});
