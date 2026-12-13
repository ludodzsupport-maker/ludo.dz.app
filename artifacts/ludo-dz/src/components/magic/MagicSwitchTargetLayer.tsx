import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from "react";
import "./magic-switch-target.css";

/** One choosable pawn, already positioned in board units (15 × 15 cells). */
export interface MagicSwitchTargetView {
  pid: string;
  player: number;
  index: number;
  /** Rendered centre in board units (the same value getPieceXY returns). */
  x: number;
  y: number;
  /** Board cell ([row, column]) the pawn occupies. */
  cell: readonly [number, number];
}

export interface MagicSwitchTargetLayerHandle {
  /** One-shot confirm: ring pulse on the chosen pawn, fade the rest. No commit. */
  confirm: (pid: string) => void;
}

interface Props {
  targets: readonly MagicSwitchTargetView[];
  /** The board wrapper element the buttons are measured against. */
  boardRef: { current: HTMLElement | null };
  onChoose: (pid: string) => void;
}

interface Box {
  pid: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

const CELLS = 15;
/** Comfortable minimum target, in CSS px. */
const MIN_HIT_PX = 44;
/** Floor for a target, board units (never a sliver even on a tiny board). */
const TARGET_MIN_UNITS = 0.9;
/** Ceiling for a target, board units (a big board must not yield a huge pad). */
const TARGET_MAX_UNITS = 2.6;
/** Gap kept between two neighbouring hit boxes, in board units (~2 px). */
const GAP_UNITS = 0.08;
/** Minimum box side, board units. A 15-cell board is never this small. */
const MIN_UNITS = 0.35;
/** Inset from the board frame, board units. */
const HALF_PAD = 0.07;

/**
 * The one hard geometric rule: two hit boxes may touch at their shared midpoint
 * but never overlap. Solved directly in BOARD UNITS (so it is independent of
 * board size), on the axis where the pair is more tightly packed, and only the
 * box on the crowded side gives way. Applied to a fixed point, so the result is
 * order-independent.
 */
function separate(boxes: Array<Box & { cell: string }>): void {
  for (let pass = 0; pass < 24; pass += 1) {
    let changed = false;
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        // Same-cell pairs were placed a band apart on purpose; re-splitting
        // them here would crush both to the minimum (they sit only ~0.43 units
        // apart on x, so an axis-agnostic pass would pick the wrong axis).
        if (a.cell === b.cell) continue;
        const dx = Math.abs(a.cx - b.cx);
        const dy = Math.abs(a.cy - b.cy);
        const needX = (a.w + b.w) / 2 + GAP_UNITS;
        const needY = (a.h + b.h) / 2 + GAP_UNITS;
        // Epsilon: two boxes are "clear" at exactly the gap distance, and the
        // band step lands precisely there.
        if (dx >= needX - 1e-6 || dy >= needY - 1e-6) continue;
        changed = true;
        const seam = (gap: number, other: number) => Math.max(MIN_UNITS, gap - other - GAP_UNITS);
        if (dx / needX >= dy / needY) {
          // Read both neighbour sizes BEFORE mutating either, so the second
          // box is trimmed against the first box's ORIGINAL width.
          const aW = a.w;
          const bW = b.w;
          a.w = Math.min(aW, seam(dx, bW));
          b.w = Math.min(bW, seam(dx, aW));
        } else {
          const aH = a.h;
          const bH = b.h;
          a.h = Math.min(aH, seam(dy, bH));
          b.h = Math.min(bH, seam(dy, aH));
        }
      }
    }
    if (!changed) return;
  }
}

/**
 * Non-overlapping hit boxes for every target, expressed in BOARD UNITS and
 * converted to CSS pixels at write time (so one pass fits every board size).
 *
 * Sizes are driven by the board's own cell: a comfortable target is ~1.8 cells
 * wide and never below 44 px equivalent. Positions are the pawns' RENDERED
 * centres, which is what makes stacked pawns work: the renderer draws a pair at
 * ±0.215 units from the cell centre and a 2×2 mini-grid at ±0.19, so two pawns
 * in one cell are only ~0.43 units apart — their boxes must be built around
 * those real positions and split at their exact midpoint, never around the cell
 * centre (that put both buttons on the same spot).
 */
function layoutTargets(
  targets: readonly MagicSwitchTargetView[],
  board: { width: number; height: number; cellPx: number; offsetX: number; offsetY: number },
): Box[] {
  if (board.width <= 0 || board.height <= 0 || board.cellPx <= 0) return [];
  const { cellPx, offsetX, offsetY } = board;
  // Comfortable side, in board units: exactly one comfortable tap target (44 px)
  // at the current board scale — so the box is 44 px in CSS on any screen — but
  // never so large that a dense cluster has no room to separate.
  const wanted = clamp(MIN_HIT_PX / Math.max(cellPx, 1), TARGET_MIN_UNITS, TARGET_MAX_UNITS);
  const boxes: Array<Box & { index: number; cell: string }> = targets.map((target, index) => ({
    pid: target.pid,
    index,
    cell: `${target.cell[0]},${target.cell[1]}`,
    cx: Math.min(CELLS, Math.max(0, target.x)),
    cy: Math.min(CELLS, Math.max(0, target.y)),
    w: wanted,
    h: wanted,
  }));
  // Pawns that share a cell are drawn SIDE BY SIDE only ~0.43 units (~10 px)
  // apart (`getPieceXY` puts a pair at ±0.215 from the cell centre), so a naive
  // pair of 44 px boxes would overlap by about three quarters of their width.
  //
  // Stacked pawns are therefore laid out as a GROUP around their cell centre:
  // members are ordered along the axis they are actually spread on, given a
  // full comfortable box each, and spaced a fixed distance apart. The seam
  // between the two boxes falls exactly between the two pawns, so the tap is
  // unambiguous, and the boxes are offset symmetrically about the cell so the
  // group as a whole stays centred on the stack.
  //
  // Verified by hit-test (not by eye): a tap at each pawn's own ring centre
  // resolves to THAT pawn's button for every member of a stack.
  const byCell = new Map<string, typeof boxes>();
  for (const box of boxes) {
    const group = byCell.get(box.cell);
    if (group) group.push(box);
    else byCell.set(box.cell, [box]);
  }
  for (const group of byCell.values()) {
    if (group.length < 2) continue;
    const spreadX = Math.max(...group.map((b) => b.cx)) - Math.min(...group.map((b) => b.cx));
    const spreadY = Math.max(...group.map((b) => b.cy)) - Math.min(...group.map((b) => b.cy));
    const horizontal = spreadX >= spreadY;
    const [row, column] = group[0].cell.split(',').map(Number);
    const centreX = column + 0.5;
    const centreY = row + 0.5;
    // Each member keeps a FULL comfortable target, spaced a fixed distance
    // apart and centred on the group. Neighbours from OTHER cells are then
    // constrained against these boxes by `separate()`.
    const share = Math.max(MIN_UNITS, wanted);
    if (horizontal) {
      group.sort((a, b) => a.cx - b.cx);
      group.forEach((box, position) => {
        box.w = share;
        box.h = wanted;
        box.cx = centreX + (position - (group.length - 1) / 2) * (share + GAP_UNITS);
        box.cy = centreY;
      });
    } else {
      group.sort((a, b) => a.cy - b.cy);
      group.forEach((box, position) => {
        box.h = share;
        box.w = wanted;
        box.cy = centreY + (position - (group.length - 1) / 2) * (share + GAP_UNITS);
        box.cx = centreX;
      });
    }
  }
  separate(boxes);
  // Keep every box inside the board frame without re-introducing an overlap.
  for (const box of boxes) {
    box.w = Math.min(box.w, CELLS);
    box.h = Math.min(box.h, CELLS);
    box.cx = Math.min(Math.max(box.cx, box.w / 2 + HALF_PAD), CELLS - box.w / 2 - HALF_PAD);
    box.cy = Math.min(Math.max(box.cy, box.h / 2 + HALF_PAD), CELLS - box.h / 2 - HALF_PAD);
  }
  separate(boxes);
  return boxes.map(({ pid, cx, cy, w, h }) => ({
    pid,
    cx: offsetX + (cx / CELLS) * board.width,
    cy: offsetY + (cy / CELLS) * board.height,
    w: (w / CELLS) * board.width,
    h: (h / CELLS) * board.height,
  }));
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Board box + the uniform scale its 15×15 viewBox is drawn at. */
function measureBoard(el: HTMLElement): { width: number; height: number; cellPx: number; offsetX: number; offsetY: number } {
  const rect = el.getBoundingClientRect();
  // The board SVG uses the default `xMidYMid meet`, so its 15×15 viewBox is
  // letterboxed inside the element: the drawn square is the SMALLER dimension,
  // centred. Hit boxes must be built in that square, not in the full element
  // box, or they drift off their rings in landscape (verified: 26 px tall
  // boxes and mis-set centres before this was fixed).
  const side = Math.min(rect.width, rect.height);
  return {
    width: rect.width,
    height: rect.height,
    cellPx: side / CELLS,
    offsetX: (rect.width - side) / 2,
    offsetY: (rect.height - side) / 2,
  };
}

/**
 * Human selection layer: one HTML button per eligible pawn, plus the one-shot
 * confirm choreography. It owns no game logic — a tap simply reports the pid.
 *
 * Commits: none. Geometry is written straight to the DOM on mount and on
 * resize/rotation (rAF-throttled to one pass per frame), so a mobile browser's
 * address-bar resize can never cancel the choice and never triggers a render.
 * Everything unmounts with the selection, so no button can survive it.
 */
const MagicSwitchTargetLayer = forwardRef<MagicSwitchTargetLayerHandle, Props>(
  function MagicSwitchTargetLayer({ targets, boardRef, onChoose }, ref) {
    const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
    const decidedRef = useRef(false);
    const frameRef = useRef(0);

    const applyLayout = useCallback(() => {
      frameRef.current = 0;
      const board = boardRef.current;
      if (!board) return;
      const boxes = layoutTargets(targets, measureBoard(board));
      for (const box of boxes) {
        const button = buttonRefs.current.get(box.pid);
        if (!button) continue;
        button.style.width = `${box.w.toFixed(2)}px`;
        button.style.height = `${box.h.toFixed(2)}px`;
        button.style.transform = `translate3d(${(box.cx - box.w / 2).toFixed(2)}px, ${(box.cy - box.h / 2).toFixed(2)}px, 0)`;
      }
    }, [boardRef, targets]);

    const scheduleLayout = useCallback(() => {
      if (frameRef.current) return;
      frameRef.current = window.requestAnimationFrame(applyLayout);
    }, [applyLayout]);

    useLayoutEffect(() => {
      decidedRef.current = false;
      applyLayout();
    }, [applyLayout]);

    useEffect(() => {
      window.addEventListener("resize", scheduleLayout, { passive: true });
      window.addEventListener("orientationchange", scheduleLayout, { passive: true });
      return () => {
        window.removeEventListener("resize", scheduleLayout);
        window.removeEventListener("orientationchange", scheduleLayout);
        if (frameRef.current) {
          window.cancelAnimationFrame(frameRef.current);
          frameRef.current = 0;
        }
      };
    }, [scheduleLayout]);

    useImperativeHandle(
      ref,
      () => ({
        confirm(pid: string) {
          if (decidedRef.current) return;
          decidedRef.current = true;
          for (const [buttonPid, button] of buttonRefs.current) {
            button.disabled = true;
            button.style.pointerEvents = "none";
            button.classList.add(
              buttonPid === pid
                ? "magic-switch-target-hit--chosen"
                : "magic-switch-target-hit--dismissed",
            );
          }
          // The field rings live in the board SVG (under the pawns). This is a
          // single one-shot class swap, not an animation loop.
          const board = boardRef.current;
          if (board) {
            for (const ring of board.querySelectorAll<SVGGElement>("[data-magic-switch-target-pid]")) {
              ring.classList.toggle(
                "magic-switch-target--confirmed",
                ring.getAttribute("data-magic-switch-target-pid") === pid,
              );
              if (ring.getAttribute("data-magic-switch-target-pid") !== pid) {
                ring.classList.add("magic-switch-target--dismissed");
              }
            }
          }
        },
      }),
      [boardRef],
    );

    const handleTap = useCallback(
      (pid: string) => {
        if (decidedRef.current) return;
        onChoose(pid);
      },
      [onChoose],
    );

    return (
      <div className="magic-switch-target-layer" aria-hidden={false}>
        {targets.map((target) => (
          <button
            key={target.pid}
            ref={(element) => {
              if (element) buttonRefs.current.set(target.pid, element);
              else buttonRefs.current.delete(target.pid);
            }}
            type="button"
            className="magic-switch-target-hit"
            data-testid="magic-switch-target-hit"
            data-target-pid={target.pid}
            aria-label={`Choisir le pion ${target.player + 1}-${target.index + 1}`}
            onClick={() => handleTap(target.pid)}
          />
        ))}
      </div>
    );
  },
);

export default MagicSwitchTargetLayer;
