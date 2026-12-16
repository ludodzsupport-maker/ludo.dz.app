/**
 * Phase A: the Spider's one-shot "eat" animation. Pure DOM + WAAPI: no React
 * state, no Framer Motion controls, no per-frame JS, no test/debug entry point.
 *
 * The live pawn paints ABOVE the spider, so the eight closing legs are cloned
 * into a temporary <g> appended at the END of the board SVG. The original legs
 * are hidden; the original body stays below the pawn and is animated through
 * its plain (non-Framer) body-yaw group. Everything is removed/restored on
 * finish or cancel.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Shared with MagicSpider's inspection scheduler. */
export const SPIDER_EAT_PAUSE_EVENT = 'magic-spider-pause';

const EAT_MS = 1120;
const REDUCED_MS = 160;
const POUNCE_CELLS = 0.30;
const CROUCH_CELLS = 0.15;
const MOUTH_CELLS = 0.22;
const CHIP_FLY_CELLS = 0.20;
const CHIP_SIZE = 0.16;
const ROOT_SCALE_FALLBACK = 1.5 / 92;

const LEG_CLOSE_DEG: Record<string, number> = {
  L1: 24, R1: -24,
  L2: 20, R2: -20,
  L3: 20, R3: -20,
  L4: 16, R4: -16,
};

export interface SpiderEatTarget {
  /** Stable id of the pawn that just landed. */
  pawnId: string;
  /** Exact rendered centre from getPieceXY(), including stack offsets. */
  pawnX: number;
  pawnY: number;
  /** Spider cell as [row, column]. */
  cell: readonly [number, number];
  lightBoard: boolean;
  pawnColor: string;
  /** Phase A keeps the pawn on the board. Phase C can pass false. */
  restorePawn?: boolean;
}

export interface SpiderEatResult {
  completed: boolean;
  /** Present only when restorePawn:false completed; call after Phase C commits. */
  restorePawn?: () => void;
}

export interface SpiderEatHandle {
  finished: Promise<SpiderEatResult>;
  cancel(): void;
  /** Release only the swallowed pawn; the Spider's settle continues. */
  releasePawn(): void;
}

interface ActiveRun {
  cancel(): void;
}

const activeRuns = new Set<ActiveRun>();
const pendingPawnRestores = new Set<() => void>();
let eatPaused = false;

function once(fn: () => void): () => void {
  let called = false;
  return () => {
    if (called) return;
    called = true;
    fn();
  };
}

function setEatPause(paused: boolean): void {
  if (typeof window === 'undefined' || eatPaused === paused) return;
  eatPaused = paused;
  window.dispatchEvent(new CustomEvent(SPIDER_EAT_PAUSE_EVENT, {
    detail: { paused, reason: 'eat' },
  }));
}

function inertResult(completed: boolean): SpiderEatResult {
  return { completed };
}

function findPawnAnchor(boardSvg: SVGSVGElement, pawnId: string): SVGGElement | null {
  const nodes = boardSvg.querySelectorAll<SVGGElement>('[data-pawn-id]');
  for (const node of nodes) {
    if (node.getAttribute('data-pawn-id') === pawnId) return node;
  }
  return null;
}

function rotateFrom(transform: string): number {
  const match = /rotate\(([-+]?\d*\.?\d+)\)/.exec(transform);
  return match ? Number(match[1]) : 0;
}

function scaleFrom(transform: string): number {
  const match = /scale\(([-+]?\d*\.?\d+)\)/.exec(transform);
  const value = match ? Number(match[1]) : ROOT_SCALE_FALLBACK;
  return Number.isFinite(value) && value > 0 ? value : ROOT_SCALE_FALLBACK;
}

function f(value: number): string {
  const rounded = Math.abs(value) < 1e-6 ? 0 : Math.round(value * 10000) / 10000;
  return String(rounded);
}

function tf(x: number, y: number, sx = 1, sy = 1): string {
  return `translate(${f(x)}px, ${f(y)}px) scale(${f(sx)}, ${f(sy)})`;
}

function captureStyle(el: SVGElement, restore: Array<() => void>): () => void {
  const original = el.getAttribute('style');
  const restoreOne = () => {
    if (original === null) el.removeAttribute('style');
    else el.setAttribute('style', original);
  };
  restore.push(restoreOne);
  return restoreOne;
}

function svg<K extends keyof SVGElementTagNameMap>(name: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG_NS, name);
}

function addAnimation(
  el: SVGElement,
  frames: Keyframe[],
  animations: Animation[],
  duration = EAT_MS,
): Animation | null {
  if (typeof el.animate !== 'function') return null;
  const animation = el.animate(frames, {
    duration,
    easing: 'cubic-bezier(.2, .8, .2, 1)',
    fill: 'none',
  });
  animations.push(animation);
  return animation;
}

function rootFrames(
  pounceX: number,
  pounceY: number,
  crouchX: number,
  crouchY: number,
): Keyframe[] {
  return [
    { offset: 0, transform: tf(0, 0) },
    { offset: 120 / EAT_MS, transform: tf(crouchX, crouchY, 0.96, 0.92) },
    { offset: 260 / EAT_MS, transform: tf(pounceX, pounceY, 1.06, 1.02) },
    { offset: 560 / EAT_MS, transform: tf(pounceX, pounceY) },
    { offset: 630 / EAT_MS, transform: tf(pounceX, pounceY, 1.10, 0.90) },
    { offset: 700 / EAT_MS, transform: tf(pounceX, pounceY, 0.96, 1.04) },
    { offset: 940 / EAT_MS, transform: tf(0, 0) },
    { offset: 1, transform: tf(0, 0) },
  ];
}

function legFrames(degrees: number): Keyframe[] {
  const held = `rotate(${f(degrees * 0.82)}deg)`;
  return [
    { offset: 0, transform: 'rotate(0deg)' },
    { offset: 220 / EAT_MS, transform: 'rotate(0deg)' },
    { offset: 520 / EAT_MS, transform: `rotate(${f(degrees)}deg)` },
    { offset: 700 / EAT_MS, transform: held },
    { offset: 940 / EAT_MS, transform: 'rotate(0deg)' },
    { offset: 1, transform: 'rotate(0deg)' },
  ];
}

function pawnFrames(
  pullX: number,
  pullY: number,
  restore: boolean,
): Keyframe[] {
  const last: Keyframe = restore
    ? { offset: 1, transform: tf(0, 0), opacity: 1 }
    : { offset: 1, transform: tf(pullX, pullY, 0.12, 0.12), opacity: 0 };
  return [
    { offset: 0, transform: tf(0, 0), opacity: 1 },
    { offset: 300 / EAT_MS, transform: tf(0, 0, 1.18, 0.82), opacity: 1 },
    { offset: 380 / EAT_MS, transform: tf(pullX * 0.35, pullY * 0.35, 1.18, 0.82), opacity: 1 },
    { offset: 650 / EAT_MS, transform: tf(pullX, pullY, 0.12, 0.12), opacity: 0 },
    { offset: 980 / EAT_MS, transform: tf(0, 0, 0.86, 0.86), opacity: 0 },
    last,
  ];
}

function chipFrames(flyX: number, flyY: number): Keyframe[] {
  return [
    { offset: 0, transform: tf(0, 0, 0.4, 0.4), opacity: 0 },
    { offset: 500 / EAT_MS, transform: tf(0, 0, 1, 1), opacity: 0 },
    { offset: 560 / EAT_MS, transform: tf(0, 0, 1, 1), opacity: 1 },
    { offset: 720 / EAT_MS, transform: tf(flyX, flyY, 0.7, 0.7), opacity: 0 },
    { offset: 1, transform: tf(flyX, flyY, 0.7, 0.7), opacity: 0 },
  ];
}

/** Stop every active eat and restore any pawn left hidden for Phase C. */
export function cancelSpiderEat(): void {
  for (const run of [...activeRuns]) run.cancel();
  for (const restore of [...pendingPawnRestores]) restore();
}

export function playSpiderEat(target: SpiderEatTarget): SpiderEatHandle {
  const inert: SpiderEatHandle = {
    finished: Promise.resolve(inertResult(false)),
    cancel() {},
    releasePawn() {},
  };
  if (typeof window === 'undefined' || typeof document === 'undefined') return inert;

  cancelSpiderEat();

  const spiderRoot = document.querySelector<SVGGElement>('.magic-spider-rig');
  const boardSvg = spiderRoot?.ownerSVGElement ?? null;
  const pawnAnchor = boardSvg ? findPawnAnchor(boardSvg, target.pawnId) : null;
  if (!spiderRoot || !boardSvg || !pawnAnchor) return inert;

  // Pause/cancel an in-flight inspection BEFORE capturing styles or cloning:
  // its WAAPI cleanup removes its transient will-change, so our snapshot of the
  // original leg styles is the true rest pose. finish() releases this gate with
  // a fresh 3–6 s inspection delay; screen lifecycle listeners cancel the run.
  setEatPause(true);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const restorePawn = target.restorePawn !== false;
  const rootTransform = spiderRoot.getAttribute('transform') ?? '';
  const radians = rotateFrom(rootTransform) * Math.PI / 180;
  const headX = Math.sin(radians);
  const headY = -Math.cos(radians);
  const perpX = -headY;
  const perpY = headX;
  const localFactor = 1 / scaleFrom(rootTransform);

  const cellX = target.cell[1] + 0.5;
  const cellY = target.cell[0] + 0.5;
  const deltaX = target.pawnX - cellX;
  const deltaY = target.pawnY - cellY;
  const mouthX = MOUTH_CELLS * headX;
  const mouthY = MOUTH_CELLS * headY;
  const pullX = mouthX - deltaX;
  const pullY = mouthY - deltaY;
  const pounceX = POUNCE_CELLS * headX;
  const pounceY = POUNCE_CELLS * headY;
  const crouchX = -CROUCH_CELLS * headX;
  const crouchY = -CROUCH_CELLS * headY;
  const flyX = CHIP_FLY_CELLS * headX;
  const flyY = CHIP_FLY_CELLS * headY;

  const animations: Animation[] = [];
  const restore: Array<() => void> = [];
  let overlay: SVGGElement | null = null;
  let restorePawnStyle: (() => void) | null = null;
  let pawnAnimation: Animation | null = null;
  let pawnReleased = false;
  let resolveFinished!: (result: SpiderEatResult) => void;
  const finished = new Promise<SpiderEatResult>((resolve) => { resolveFinished = resolve; });
  let done = false;

  const rootTransformBefore = spiderRoot.getAttribute('transform');
  restore.push(() => {
    if (rootTransformBefore === null) spiderRoot.removeAttribute('transform');
    else spiderRoot.setAttribute('transform', rootTransformBefore);
  });

  restorePawnStyle = captureStyle(pawnAnchor, restore);
  pawnAnchor.style.willChange = 'transform, opacity';
  pawnAnchor.style.transformBox = 'fill-box';
  pawnAnchor.style.transformOrigin = '50% 50%';

  if (reduced) {
    pawnAnimation = addAnimation(pawnAnchor, [
      { opacity: 1 },
      { opacity: 0.25 },
      { opacity: restorePawn ? 1 : 0 },
    ], animations, REDUCED_MS);
  } else {
    const bodyYaw = spiderRoot.querySelector<SVGGElement>('.magic-spider-body-yaw');
    const originalLegs = [...spiderRoot.querySelectorAll<SVGPathElement>('.magic-spider-leg')];

    if (bodyYaw) {
      captureStyle(bodyYaw, restore);
      bodyYaw.style.willChange = 'transform';
      // bodyYaw is INSIDE root rotate(θ): its local head is always (0,-1).
      // Feeding it the already-rotated board vector would rotate the pounce
      // twice. The overlay leg layer below uses the board-space vector.
      const local = rootFrames(
        0, -POUNCE_CELLS * localFactor,
        0, CROUCH_CELLS * localFactor,
      );
      addAnimation(bodyYaw, local, animations);
    }

    overlay = svg('g');
    overlay.setAttribute('class', 'spider-eat-overlay');
    overlay.setAttribute('pointer-events', 'none');
    overlay.setAttribute('aria-hidden', 'true');

    const legLayer = svg('g');
    captureStyle(legLayer, restore);
    legLayer.style.willChange = 'transform';
    legLayer.style.transformBox = 'fill-box';
    legLayer.style.transformOrigin = '50% 50%';

    const legRig = svg('g');
    legRig.setAttribute('transform', rootTransform);
    const rigClass = spiderRoot.getAttribute('class');
    if (rigClass) legRig.setAttribute('class', rigClass);
    legRig.setAttribute('pointer-events', 'none');
    legRig.setAttribute('aria-hidden', 'true');

    const legYaw = svg('g');
    legYaw.setAttribute('class', 'magic-spider-body-yaw');

    for (const path of originalLegs) {
      const group = path.parentElement;
      if (!group) continue;
      const clone = group.cloneNode(true) as SVGGElement;
      const clonePath = clone.querySelector<SVGPathElement>('.magic-spider-leg');
      if (clonePath) {
        const name = clonePath.dataset.leg ?? '';
        clonePath.style.visibility = 'visible';
        clonePath.style.willChange = 'transform';
        addAnimation(clonePath, legFrames(LEG_CLOSE_DEG[name] ?? 18), animations);
      }
      legYaw.appendChild(clone);
    }

    legRig.appendChild(legYaw);
    legLayer.appendChild(legRig);
    overlay.appendChild(legLayer);
    addAnimation(legLayer, rootFrames(pounceX, pounceY, crouchX, crouchY), animations);

    for (const path of originalLegs) {
      captureStyle(path, restore);
      path.style.visibility = 'hidden';
    }

    // A CSS/WAAPI transform overrides an SVG transform attribute on the SAME
    // element. Keep the cell translation on a non-animated outer <g>, and
    // animate only this inner group.
    const chipAnchor = svg('g');
    chipAnchor.setAttribute('transform', `translate(${f(cellX)} ${f(cellY)})`);
    const chipLayer = svg('g');
    captureStyle(chipLayer, restore);
    chipLayer.style.willChange = 'transform, opacity';
    chipLayer.style.transformBox = 'fill-box';
    chipLayer.style.transformOrigin = '50% 50%';
    chipLayer.style.opacity = '0';
    const chipInk = target.lightBoard ? 'rgba(0,0,0,0.60)' : 'rgba(0,0,0,0.80)';
    const chips: Array<[number, number, number]> = [
      [mouthX + perpX * 0.06, mouthY + perpY * 0.06, 18],
      [mouthX - perpX * 0.05, mouthY - perpY * 0.05, -28],
      [mouthX + headX * 0.05, mouthY + headY * 0.05, 42],
    ];
    for (const [cx, cy, angle] of chips) {
      const chip = svg('polygon');
      const r = CHIP_SIZE;
      chip.setAttribute('points',
        `${f(cx)},${f(cy - r)} ${f(cx + r * 0.86)},${f(cy + r * 0.72)} ${f(cx - r * 0.86)},${f(cy + r * 0.72)}`);
      chip.setAttribute('transform', `rotate(${angle} ${f(cx)} ${f(cy)})`);
      chip.setAttribute('fill', target.pawnColor);
      chip.setAttribute('stroke', chipInk);
      chip.setAttribute('stroke-width', '0.10');
      chip.setAttribute('stroke-linejoin', 'round');
      chip.setAttribute('paint-order', 'stroke fill');
      chipLayer.appendChild(chip);
    }
    chipAnchor.appendChild(chipLayer);
    overlay.appendChild(chipAnchor);
    addAnimation(chipLayer, chipFrames(flyX, flyY), animations);

    boardSvg.appendChild(overlay);
    pawnAnimation = addAnimation(pawnAnchor, pawnFrames(pullX, pullY, restorePawn), animations);
  }

  const cleanup = (leavePawnHidden: boolean): (() => void) | undefined => {
    for (const animation of animations) animation.cancel();
    for (const restoreOne of restore) restoreOne();
    if (overlay) overlay.remove();
    if (!leavePawnHidden || !restorePawnStyle) return undefined;

    pawnAnchor.style.opacity = '0';
    const pending = once(() => {
      restorePawnStyle?.();
      pendingPawnRestores.delete(pending);
    });
    pendingPawnRestores.add(pending);
    return pending;
  };

  const releasePawn = (): void => {
    if (pawnReleased || done) return;
    pawnReleased = true;
    pawnAnimation?.cancel();
    restorePawnStyle?.();
  };

  let finish!: (completed: boolean) => void;
  const run: ActiveRun = {
    cancel: () => finish(false),
  };

  finish = (completed: boolean): void => {
    if (done) return;
    done = true;
    const pendingRestore = cleanup(completed && !restorePawn && !pawnReleased);
    activeRuns.delete(run);
    if (activeRuns.size === 0) setEatPause(false);
    resolveFinished({
      completed,
      ...(pendingRestore ? { restorePawn: pendingRestore } : {}),
    });
  };

  // The scheduler pause was taken before cloning/capturing styles. This run is
  // now cancellable by finish(), a new move, exit, unmount or document.hidden.
  activeRuns.add(run);

  if (animations.length === 0) finish(true);
  else {
    void Promise.all(animations.map((animation) => animation.finished.catch(() => undefined)))
      .then(() => finish(true));
  }

  return { finished, cancel: run.cancel, releasePawn };
}
