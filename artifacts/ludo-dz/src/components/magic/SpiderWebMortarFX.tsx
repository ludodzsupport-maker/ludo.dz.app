import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';

export type SpiderWebStatus = 'idle' | 'launching' | 'trapped' | 'releasing';

type PieceSnapshot = { player: number; index: number; relPos: number };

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

interface SpiderWebMortarFXProps {
  activePlayer: number;
  phase: 'rolling' | 'selecting' | 'done';
  playerSlots: readonly number[];
  pieces: readonly PieceSnapshot[];
  mainTrackLimit: number;
  finishedPosition: number;
  matchKey: number;
  busy: boolean;
  matchOver: boolean;
  spiderPounceActive: boolean;
}

interface TargetWebHost {
  host: SVGGElement;
  pawn: SVGGElement;
  impactBody: SVGGElement;
}

interface SourceMarker {
  actor: SVGGElement;
  marker: SVGSVGElement;
  board: SVGSVGElement;
}

interface Point { x: number; y: number }
interface FlightGeometry {
  boardRect: BoardRect;
  cellWidth: number;
  cellHeight: number;
  source: Point;
  target: Point;
  control: Point;
  distanceCells: number;
  height: number;
  viewport: ViewportSize;
  sourceActor: SVGGElement;
  targetImpactElement: SVGGElement;
  targetHost: SVGGElement;
  originalImpactTransform: string;
}

interface TurnSnapshot {
  activePlayer: number;
  phase: SpiderWebMortarFXProps['phase'];
  matchOver: boolean;
  matchKey: number;
}

interface TurnCycleTracker {
  completedCycles: number;
  expectedPlayers: Set<number>;
  visitedPlayers: Set<number>;
  nextLaunchCycle: number;
  releaseCycle: number | null;
  pendingLaunch: boolean;
}

interface WebGeometry {
  structure: string;
  mesh: string;
}

const BOARD_CELLS = 15;
const CYCLES_BETWEEN_LAUNCHES = 3;
const PREPARE_MS = 228;
const LAUNCH_MS = 112;
const DESCENT_MS = 116;
const IMPACT_MS = 108;
const UNFOLD_MS = 270;
const RELEASE_MS = 268;
const APEX_PROGRESS = 0.39;
const WEB_SPOKES = 8;
const WEB_RINGS = [0.27, 0.49, 0.71, 0.94] as const;
const EASE = 'cubic-bezier(0.18, 0.82, 0.22, 1)';

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const easeInCubic = (t: number) => t * t * t;
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOutBack = (t: number) => {
  const c1 = 1.28;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

function fmt(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function quadraticPoint(start: Point, control: Point, end: Point, t: number): Point {
  const inv = 1 - t;
  return {
    x: inv * inv * start.x + 2 * inv * t * control.x + t * t * end.x,
    y: inv * inv * start.y + 2 * inv * t * control.y + t * t * end.y,
  };
}

function findSpiderSource(): SourceMarker | null {
  const actor = document.querySelector<SVGGElement>('[data-spider-web-actor="true"]');
  const marker = actor?.closest<SVGSVGElement>('svg[data-spider-web-source="true"]') ?? null;
  const board = marker?.closest<SVGSVGElement>('svg[viewBox="0 0 15 15"]') ?? null;
  return actor && marker && board ? { actor, marker, board } : null;
}

function findTargetWebHost(pid: string): TargetWebHost | null {
  const host = Array.from(document.querySelectorAll<SVGGElement>('[data-spider-web-host]'))
    .find((candidate) => candidate.getAttribute('data-spider-web-host') === pid) ?? null;
  const pawn = host?.closest<SVGGElement>('[data-spider-web-pawn]') ?? null;
  const impactBody = pawn?.querySelector<SVGGElement>('[data-spider-web-impact-body]') ?? null;
  if (!host || !pawn || !impactBody) return null;
  return { host, pawn, impactBody };
}

function rectSnapshot(rect: DOMRect): BoardRect {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function livePlayers(slots: readonly number[], pieces: readonly PieceSnapshot[], finishedPosition: number): Set<number> {
  return new Set(slots.filter((player) => pieces.some(
    (piece) => piece.player === player && piece.relPos !== finishedPosition,
  )));
}

function createTurnCycleTracker(
  slots: readonly number[],
  pieces: readonly PieceSnapshot[],
  finishedPosition: number,
): TurnCycleTracker {
  return {
    completedCycles: 0,
    expectedPlayers: livePlayers(slots, pieces, finishedPosition),
    visitedPlayers: new Set(),
    nextLaunchCycle: CYCLES_BETWEEN_LAUNCHES,
    releaseCycle: null,
    pendingLaunch: false,
  };
}

function makeFlightGeometry(sourceMarker: SourceMarker, target: TargetWebHost): FlightGeometry | null {
  if (!sourceMarker.marker.isConnected || !sourceMarker.board.isConnected || !target.host.isConnected) return null;
  const boardRect = rectSnapshot(sourceMarker.board.getBoundingClientRect());
  const sourceRect = sourceMarker.marker.getBoundingClientRect();
  const targetRect = target.host.getBoundingClientRect();
  if (boardRect.width <= 0 || boardRect.height <= 0 || sourceRect.width <= 0 || targetRect.width <= 0) return null;

  const cellWidth = boardRect.width / BOARD_CELLS;
  const cellHeight = boardRect.height / BOARD_CELLS;
  // The accepted Spider faces left. Its silk visibly leaves from the back edge
  // of the rear abdomen, not from a point floating above the character.
  const source: Point = {
    x: sourceRect.left + cellWidth * 0.82,
    y: sourceRect.top + cellHeight * 0.44,
  };
  // The transparent one-cell host lives inside the PawnToken that owns this
  // identity; its centre follows Framer Motion, stacking and Spider hand-offs.
  const targetPoint: Point = {
    x: targetRect.left + targetRect.width / 2,
    y: targetRect.top + targetRect.height / 2,
  };
  const chord = distance(source, targetPoint);
  const nx = chord > 0.01 ? -(targetPoint.y - source.y) / chord : 0;
  const ny = chord > 0.01 ? (targetPoint.x - source.x) / chord : -1;
  const sourceRow = Math.round((sourceRect.top - boardRect.top) / cellHeight);
  const targetColumn = Math.round((targetRect.left - boardRect.left) / cellWidth);
  const side = ((sourceRow + targetColumn) % 2 === 0) ? 1 : -1;
  const bend = Math.min(cellWidth * 0.34, Math.max(cellWidth * 0.06, chord * 0.045)) * side;
  const safe = cellWidth * 0.12;
  const control: Point = {
    x: Math.max(boardRect.left + safe, Math.min(boardRect.left + boardRect.width - safe,
      (source.x + targetPoint.x) / 2 + nx * bend)),
    y: Math.max(boardRect.top + safe, Math.min(boardRect.top + boardRect.height - safe,
      (source.y + targetPoint.y) / 2 + ny * bend)),
  };

  return {
    boardRect,
    cellWidth,
    cellHeight,
    source,
    target: targetPoint,
    control,
    distanceCells: chord / Math.max(1, (cellWidth + cellHeight) / 2),
    // Even the one-cell shot reads as a clear lob; distance adds lift so the
    // bundle travels high above the board before gravity brings it down.
    // The viewport guard below keeps that larger arc clear of the top UI.
    height: Math.min(cellHeight * 4.2, cellHeight * (3.25 + Math.min(1, chord / (cellWidth * 12)) * 0.95)),
    viewport: { width: window.innerWidth, height: window.innerHeight },
    sourceActor: sourceMarker.actor,
    targetImpactElement: target.impactBody,
    targetHost: target.host,
    originalImpactTransform: target.impactBody.style.transform,
  };
}

function ellipsePoint(rx: number, ry: number, angle: number, scale = 1): Point {
  return { x: Math.cos(angle) * rx * scale, y: Math.sin(angle) * ry * scale };
}

function makeWebGeometry(cellWidth: number, cellHeight: number): WebGeometry {
  // The outer wrap clears the widest existing pawn silhouette by a few pixels,
  // but remains within its own cell so adjacent pawns are never netted too.
  const rx = cellWidth * 0.37;
  const ry = cellHeight * 0.43;
  const structure: string[] = [];
  const mesh: string[] = [];
  const step = (Math.PI * 2) / WEB_SPOKES;

  // Eight clean, individually readable radial cords; each has a slight natural
  // bow rather than the hard spokes of a generic UI target icon.
  for (let i = 0; i < WEB_SPOKES; i += 1) {
    const angle = i * step - Math.PI / 2;
    const end = ellipsePoint(rx, ry, angle, 0.985);
    const tangent = { x: -Math.sin(angle), y: Math.cos(angle) };
    const bow = (i % 2 === 0 ? 1 : -1) * cellWidth * 0.014;
    structure.push(
      `M 0 0 Q ${fmt(end.x * 0.52 + tangent.x * bow)} ${fmt(end.y * 0.52 + tangent.y * bow)} ${fmt(end.x)} ${fmt(end.y)}`,
    );
  }

  // The perimeter and four concentric, concave connector courses make this a
  // spider's web, not a finished web badge fading over the pawn.
  structure.push(
    `M ${fmt(-rx)} 0 C ${fmt(-rx)} ${fmt(-ry * 0.56)} ${fmt(-rx * 0.56)} ${fmt(-ry)} 0 ${fmt(-ry)}`
      + ` C ${fmt(rx * 0.56)} ${fmt(-ry)} ${fmt(rx)} ${fmt(-ry * 0.56)} ${fmt(rx)} 0`
      + ` C ${fmt(rx)} ${fmt(ry * 0.56)} ${fmt(rx * 0.56)} ${fmt(ry)} 0 ${fmt(ry)}`
      + ` C ${fmt(-rx * 0.56)} ${fmt(ry)} ${fmt(-rx)} ${fmt(ry * 0.56)} ${fmt(-rx)} 0 Z`,
  );

  for (const ring of WEB_RINGS) {
    for (let i = 0; i < WEB_SPOKES; i += 1) {
      const a0 = i * step - Math.PI / 2;
      const a1 = (i + 1) * step - Math.PI / 2;
      const am = (a0 + a1) / 2;
      const from = ellipsePoint(rx, ry, a0, ring);
      const to = ellipsePoint(rx, ry, a1, ring);
      // Pull each connector inward so the courses bow like tensioned silk.
      const control = ellipsePoint(rx, ry, am, ring * 0.80);
      mesh.push(
        `M ${fmt(from.x)} ${fmt(from.y)} Q ${fmt(control.x)} ${fmt(control.y)} ${fmt(to.x)} ${fmt(to.y)}`,
      );
    }
  }

  // Two offset corset passes cross the face and tuck around the lower edge.
  // They are deliberately sparse: the pawn's colour and theme silhouette stay
  // visible through the silver silk.
  mesh.push(
    `M ${fmt(-rx * 0.92)} ${fmt(-ry * 0.06)}`
      + ` C ${fmt(-rx * 0.42)} ${fmt(-ry * 0.84)} ${fmt(rx * 0.16)} ${fmt(-ry * 0.50)} ${fmt(rx * 0.90)} ${fmt(ry * 0.28)}`,
    `M ${fmt(-rx * 0.78)} ${fmt(ry * 0.43)}`
      + ` C ${fmt(-rx * 0.14)} ${fmt(-ry * 0.26)} ${fmt(rx * 0.31)} ${fmt(ry * 0.90)} ${fmt(rx * 0.82)} ${fmt(-ry * 0.31)}`,
    `M ${fmt(-rx * 0.48)} ${fmt(-ry * 0.67)}`
      + ` Q 0 ${fmt(ry * 0.10)} ${fmt(rx * 0.45)} ${fmt(ry * 0.70)}`,
  );

  return { structure: structure.join(' '), mesh: mesh.join(' ') };
}

function setSpiderPose(root: SVGGElement | null, pose: 'brace' | 'recoil' | 'rest'): void {
  if (!root) return;
  const front = root.querySelector<SVGGElement>('[data-spider-web-part="front"]');
  const abdomen = root.querySelector<SVGGElement>('[data-spider-web-part="abdomen"]');
  const legs = Array.from(root.querySelectorAll<SVGGElement>('[data-spider-web-leg]'));
  const duration = pose === 'brace' ? 176 : pose === 'recoil' ? 88 : 182;
  const transition = `transform ${duration}ms ${EASE}`;

  const setPart = (node: SVGGElement | null, origin: string, transform: string) => {
    if (!node) return;
    node.style.transformBox = 'view-box';
    node.style.transformOrigin = origin;
    node.style.transition = transition;
    node.style.transform = transform;
  };

  if (pose === 'brace') {
    setPart(front, '40px 50px', 'translate(0px, 2.6px) rotate(2.8deg) scale(1.035, 0.955)');
    setPart(abdomen, '64px 50px', 'translate(0px, -5px) rotate(-12deg) scale(1.08, 0.94)');
    legs.forEach((leg) => {
      const name = leg.getAttribute('data-spider-web-leg') ?? '';
      const index = Number(name.slice(name.indexOf('-') + 1));
      const angles = [-9, 5, 8];
      setPart(leg, index === 0 ? '37px 44px' : index === 1 ? '41px 43px' : '44px 44px', `rotate(${angles[index] ?? 0}deg)`);
    });
    return;
  }

  if (pose === 'recoil') {
    setPart(front, '40px 50px', 'translate(-2px, -1.6px) rotate(-3.6deg) scale(0.96, 1.06)');
    setPart(abdomen, '64px 50px', 'translate(2px, 4px) rotate(8deg) scale(0.95, 1.07)');
    legs.forEach((leg) => {
      const name = leg.getAttribute('data-spider-web-leg') ?? '';
      const index = Number(name.slice(name.indexOf('-') + 1));
      const angles = [5, -4, -7];
      setPart(leg, index === 0 ? '37px 44px' : index === 1 ? '41px 43px' : '44px 44px', `rotate(${angles[index] ?? 0}deg)`);
    });
    return;
  }

  [front, abdomen, ...legs].forEach((node) => {
    if (!node) return;
    node.style.transition = transition;
    node.style.transform = 'none';
  });
}

function clearSpiderPose(root: SVGGElement | null): void {
  if (!root) return;
  root.querySelectorAll<SVGGElement>('[data-spider-web-part], [data-spider-web-leg]').forEach((node) => {
    node.style.transform = '';
    node.style.transformBox = '';
    node.style.transformOrigin = '';
    node.style.transition = '';
  });
}

function setImpactTransform(target: SVGGElement, originalStyle: string, sx: number, sy: number): void {
  // Squash only the dedicated inner art wrapper. The identity-bearing PawnToken
  // position and every interaction/gameplay transform stay entirely untouched.
  target.style.transform = `${originalStyle ? `${originalStyle} ` : ''}scale(${fmt(sx)}, ${fmt(sy)})`;
}

function restoreImpactTransform(target: SVGGElement | null, originalStyle = ''): void {
  if (!target) return;
  if (originalStyle) target.style.transform = originalStyle;
  else target.style.removeProperty('transform');
}

function pawnImpactScale(progress: number): [number, number] {
  const keyframes: readonly [number, number, number][] = [
    [0, 1, 1],
    [0.22, 1.12, 0.82],
    [0.48, 0.93, 1.08],
    [0.76, 1.025, 0.98],
    [1, 1, 1],
  ];
  for (let i = 0; i < keyframes.length - 1; i += 1) {
    const [t0, x0, y0] = keyframes[i];
    const [t1, x1, y1] = keyframes[i + 1];
    if (progress <= t1) {
      const local = clamp01((progress - t0) / (t1 - t0));
      const eased = local * local * (3 - 2 * local);
      return [lerp(x0, x1, eased), lerp(y0, y1, eased)];
    }
  }
  return [1, 1];
}

function SilkBall() {
  return (
    <g aria-hidden="true">
      {/* Soft, hand-wound silk cocoon: layered cords, not a projectile shell. */}
      <path
        d="M -3.55,-0.50 C -3.10,-2.80 -1.15,-3.85 0.75,-3.35 C 3.40,-2.65 4.05,-0.35 3.05,1.55 C 1.75,4.05 -1.80,3.75 -3.25,1.85 C -3.82,1.10 -3.92,0.25 -3.55,-0.50 Z"
        fill="#dbe4e6"
        stroke="#38474e"
        strokeWidth="0.72"
        strokeLinejoin="round"
      />
      <path d="M -3.15,-1.00 C -1.90,-2.95 0.00,-3.35 2.65,-1.95 C 1.10,-1.75 -0.30,-1.30 -1.35,0.05 C -2.25,1.18 -1.70,2.40 0.30,3.16"
        fill="none" stroke="#7a898e" strokeWidth="0.82" strokeLinecap="round" />
      <path d="M -2.92,1.52 C -1.10,2.12 0.78,1.56 1.68,0.20 C 2.48,-0.94 2.02,-2.15 0.34,-2.83"
        fill="none" stroke="#f8fbfa" strokeWidth="0.64" strokeLinecap="round" />
      <path d="M -1.60,-2.98 C -0.05,-1.92 0.16,-0.62 -0.82,0.42 C -1.58,1.22 -1.36,2.11 -0.12,2.80"
        fill="none" stroke="#aeb9bd" strokeWidth="0.58" strokeLinecap="round" />
      <path d="M -2.70,-2.00 C -1.42,-1.26 1.12,-1.36 2.72,-0.08"
        fill="none" stroke="#ffffff" strokeWidth="0.50" strokeLinecap="round" opacity="0.88" />
      <ellipse cx="-1.84" cy="-2.18" rx="0.56" ry="0.30" transform="rotate(-28 -1.84 -2.18)"
        fill="#ffffff" opacity="0.84" />
    </g>
  );
}

export const SpiderWebMortarFX = memo(function SpiderWebMortarFX(props: SpiderWebMortarFXProps) {
  const [status, setStatus] = useState<SpiderWebStatus>('idle');
  const statusRef = useRef<SpiderWebStatus>('idle');
  const latestPropsRef = useRef(props);
  latestPropsRef.current = props;
  const geometryRef = useRef<FlightGeometry | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const runTokenRef = useRef(0);
  const prefersReducedMotion = !!useReducedMotion();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const effectGroupRef = useRef<SVGGElement | null>(null);
  const shadowRef = useRef<SVGEllipseElement | null>(null);
  const projectileRef = useRef<SVGGElement | null>(null);
  const ballSpinRef = useRef<SVGGElement | null>(null);
  const ballSqueezeRef = useRef<SVGGElement | null>(null);
  const tetherRef = useRef<SVGPathElement | null>(null);
  const webGroupRef = useRef<SVGGElement | null>(null);
  const webPathRefs = useRef<SVGPathElement[]>([]);
  const webPathLengthsRef = useRef<number[]>([]);
  const lastTurnRef = useRef<TurnSnapshot>({
    activePlayer: props.activePlayer,
    phase: props.phase,
    matchOver: props.matchOver,
    matchKey: props.matchKey,
  });
  const cycleRef = useRef<TurnCycleTracker | null>(null);
  if (cycleRef.current === null) {
    cycleRef.current = createTurnCycleTracker(props.playerSlots, props.pieces, props.finishedPosition);
  }

  const changeStatus = useCallback((next: SpiderWebStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const cancelFrame = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  const restoreTarget = useCallback(() => {
    const geometry = geometryRef.current;
    if (!geometry) return;
    restoreImpactTransform(geometry.targetImpactElement, geometry.originalImpactTransform);
  }, []);

  const resetNow = useCallback(() => {
    runTokenRef.current += 1;
    cancelFrame();
    restoreTarget();
    clearSpiderPose(geometryRef.current?.sourceActor ?? null);
    geometryRef.current = null;
    webPathLengthsRef.current = [];
    webPathRefs.current = [];
    const cycles = cycleRef.current;
    if (cycles) {
      cycles.pendingLaunch = false;
      cycles.releaseCycle = null;
    }
    changeStatus('idle');
  }, [cancelFrame, changeStatus, restoreTarget]);

  const releaseNow = useCallback((): boolean => {
    if (statusRef.current !== 'trapped' || !geometryRef.current) return false;
    runTokenRef.current += 1;
    cancelFrame();
    changeStatus('releasing');
    return true;
  }, [cancelFrame, changeStatus]);

  const startPendingLaunch = useCallback((): boolean => {
    const cycles = cycleRef.current;
    const current = latestPropsRef.current;
    if (!cycles?.pendingLaunch) return false;
    if (current.matchOver || document.visibilityState === 'hidden') {
      cycles.pendingLaunch = false;
      return false;
    }
    if (current.busy || current.spiderPounceActive || statusRef.current !== 'idle') return false;

    const targets = current.pieces.filter(
      (piece) => piece.relPos >= 0 && piece.relPos < current.mainTrackLimit,
    );
    if (targets.length === 0) {
      cycles.pendingLaunch = false;
      return false;
    }
    const targetPiece = targets[Math.floor(Math.random() * targets.length)];
    const sourceMarker = findSpiderSource();
    const targetHost = findTargetWebHost(`${targetPiece.player}:${targetPiece.index}`);
    const flight = sourceMarker && targetHost ? makeFlightGeometry(sourceMarker, targetHost) : null;
    if (!flight) {
      cycles.pendingLaunch = false;
      return false;
    }

    cycles.pendingLaunch = false;
    cycles.releaseCycle = cycles.completedCycles + 1;
    runTokenRef.current += 1;
    cancelFrame();
    restoreTarget();
    clearSpiderPose(flight.sourceActor);
    geometryRef.current = flight;
    webPathLengthsRef.current = [];
    webPathRefs.current = [];
    changeStatus('launching');
    return true;
  }, [cancelFrame, changeStatus, restoreTarget]);

  const currentGeometry = geometryRef.current;
  const webGeometry = useMemo(
    () => currentGeometry ? makeWebGeometry(1, 1) : null,
    [currentGeometry],
  );
  // Large enough to read as a wound silk bundle at phone scale, still well
  // inside its launch cell and restrained against the pawn at impact.
  const silkRadius = currentGeometry ? Math.max(2.5, currentGeometry.cellWidth * 0.135) : 0;
  const webInkWidth = 0.044;
  const webSilkWidth = 0.022;

  const applyBallPosition = (x: number, y: number, radiusScale: number, angle: number, sx = 1, sy = 1) => {
    const geometry = geometryRef.current;
    if (!geometry) return;
    projectileRef.current?.setAttribute('transform', `translate(${fmt(x)} ${fmt(y)})`);
    ballSpinRef.current?.setAttribute('transform', `rotate(${fmt(angle)})`);
    const scale = (silkRadius * radiusScale) / 4;
    ballSqueezeRef.current?.setAttribute('transform', `scale(${fmt(scale * sx)} ${fmt(scale * sy)})`);
  };

  const updateShadow = (point: Point, height: number, maxHeight: number) => {
    const geometry = geometryRef.current;
    const shadow = shadowRef.current;
    if (!geometry || !shadow) return;
    const lift = clamp01(height / Math.max(1, maxHeight));
    shadow.setAttribute('cx', fmt(point.x));
    shadow.setAttribute('cy', fmt(point.y));
    shadow.setAttribute('rx', fmt(geometry.cellWidth * (0.084 + lift * 0.021)));
    shadow.setAttribute('ry', fmt(geometry.cellHeight * (0.032 + lift * 0.008)));
    shadow.setAttribute('opacity', fmt(0.22 - lift * 0.105));
  };

  const setPhase = (phase: string) => {
    svgRef.current?.setAttribute('data-spider-web-phase', phase);
    effectGroupRef.current?.setAttribute('data-spider-web-phase', phase);
  };

  const prepareWebPaths = () => {
    const paths = webPathRefs.current.filter(Boolean);
    const lengths = paths.map((path) => {
      const length = path.getTotalLength();
      path.style.strokeDasharray = `${fmt(length)} ${fmt(length)}`;
      path.style.strokeDashoffset = fmt(length);
      return length;
    });
    webPathLengthsRef.current = lengths;
  };

  const setWebReveal = (progress: number) => {
    const reveal = easeOutCubic(clamp01(progress));
    webPathRefs.current.forEach((path, index) => {
      const length = webPathLengthsRef.current[index] ?? 0;
      path.style.strokeDashoffset = fmt(length * (1 - reveal));
    });
  };

  const layoutEffectRun = () => {
    if (status === 'idle' || status === 'trapped') return undefined;
    const geometry = geometryRef.current;
    if (!geometry) return undefined;

    const token = runTokenRef.current;
    const reduced = prefersReducedMotion;
    if (reduced) {
      cancelFrame();
      if (status === 'launching') {
        clearSpiderPose(geometry.sourceActor);
        restoreTarget();
        webPathRefs.current.forEach((path) => {
          path.style.strokeDasharray = '';
          path.style.strokeDashoffset = '';
        });
        if (webGroupRef.current) {
          webGroupRef.current.setAttribute('transform', 'scale(1)');
          webGroupRef.current.style.opacity = '1';
        }
        setPhase('settled');
        changeStatus('trapped');
      } else {
        restoreTarget();
        clearSpiderPose(geometry.sourceActor);
        geometryRef.current = null;
        webPathLengthsRef.current = [];
        webPathRefs.current = [];
        if (cycleRef.current) cycleRef.current.releaseCycle = null;
        changeStatus('idle');
      }
      return undefined;
    }

    const start = performance.now();
    const flightMs = Math.max(550, Math.min(740, 550 + geometry.distanceCells * 17));
    const fullLaunchEnd = PREPARE_MS + LAUNCH_MS;
    const flightEnd = fullLaunchEnd + flightMs;
    const descentEnd = flightEnd + DESCENT_MS;
    const impactEnd = descentEnd + IMPACT_MS;
    const totalMs = impactEnd + UNFOLD_MS;
    const baseRadius = Math.max(2.5, geometry.cellWidth * 0.135);
    let phaseName = 'preparation';
    let pawnIsSquashed = false;
    const enterPhase = (phase: string) => {
      if (phaseName === phase) return;
      phaseName = phase;
      setPhase(phase);
    };

    const applyHeightPoint = (pathProgress: number, height: number) => {
      const ground = quadraticPoint(geometry.source, geometry.control, geometry.target, pathProgress);
      // Keep the silk bundle below the top status area and inside the viewport.
      const topGuard = Math.max(20, Math.min(geometry.viewport.height * 0.14, 74));
      const y = Math.max(topGuard, ground.y - height);
      return { ground, ball: { x: ground.x, y } };
    };

    setSpiderPose(geometry.sourceActor, 'brace');
    if (projectileRef.current) projectileRef.current.setAttribute('visibility', 'visible');
    if (shadowRef.current) shadowRef.current.setAttribute('visibility', 'visible');
    if (tetherRef.current) tetherRef.current.setAttribute('visibility', 'visible');
    if (webGroupRef.current) {
      webGroupRef.current.setAttribute('visibility', 'visible');
      webGroupRef.current.style.opacity = '0';
      webGroupRef.current.setAttribute('transform', 'scale(0.12)');
    }
    prepareWebPaths();
    setPhase('preparation');

    const tick = (now: number) => {
      if (token !== runTokenRef.current) return;
      const elapsed = Math.max(0, now - start);

      if (elapsed < PREPARE_MS) {
        const p = clamp01(elapsed / PREPARE_MS);
        const size = 0.42 + 0.58 * easeOutCubic(p);
        applyBallPosition(geometry.source.x, geometry.source.y, size, p * 32);
        projectileRef.current?.setAttribute('opacity', fmt(0.52 + p * 0.48));
        tetherRef.current?.setAttribute('opacity', fmt(0.16 + p * 0.54));
        if (shadowRef.current) shadowRef.current.setAttribute('opacity', '0');
        if (ballSqueezeRef.current) ballSqueezeRef.current.setAttribute('transform', `scale(${fmt((baseRadius * size) / 4)} ${fmt((baseRadius * size) / 4)})`);
      } else if (elapsed < fullLaunchEnd) {
        const p = clamp01((elapsed - PREPARE_MS) / LAUNCH_MS);
        if (phaseName !== 'launch') {
          enterPhase('launch');
          setSpiderPose(geometry.sourceActor, 'recoil');
        }
        const eased = easeOutCubic(p);
        const progress = 0.06 * eased;
        const height = geometry.cellHeight * 0.58 * eased;
        const { ground, ball } = applyHeightPoint(progress, height);
        applyBallPosition(ball.x, ball.y, 1.02 + 0.12 * eased, 32 + 48 * eased);
        projectileRef.current?.setAttribute('opacity', '1');
        updateShadow(ground, height, geometry.height);
        tetherRef.current?.setAttribute('opacity', fmt(0.52 * (1 - eased)));
      } else if (elapsed < flightEnd) {
        const u = clamp01((elapsed - fullLaunchEnd) / flightMs);
        if (phaseName !== 'flight') {
          enterPhase('flight');
          setSpiderPose(geometry.sourceActor, 'rest');
        }
        let height: number;
        if (u <= APEX_PROGRESS) {
          const rise = u / APEX_PROGRESS;
          const startHeight = geometry.cellHeight * 0.58;
          height = startHeight + (geometry.height - startHeight) * (1 - (1 - rise) ** 2);
        } else {
          const fall = (u - APEX_PROGRESS) / (1 - APEX_PROGRESS);
          const endHeight = geometry.cellHeight * 0.66;
          height = endHeight + (geometry.height - endHeight) * (1 - fall * fall);
        }
        const groundProgress = 0.06 + 0.86 * easeInOutSine(u);
        const { ground, ball } = applyHeightPoint(groundProgress, height);
        const size = 1 + 0.42 * clamp01(height / geometry.height);
        applyBallPosition(ball.x, ball.y, size, 80 + u * 138);
        updateShadow(ground, height, geometry.height);
      } else if (elapsed < descentEnd) {
        const u = clamp01((elapsed - flightEnd) / DESCENT_MS);
        enterPhase('descent');
        const eased = easeInCubic(u);
        const height = geometry.cellHeight * 0.66 * (1 - eased);
        const groundProgress = 0.92 + 0.08 * eased;
        const { ground, ball } = applyHeightPoint(groundProgress, height);
        applyBallPosition(ball.x, ball.y, 1.10 - 0.10 * eased, 218 + u * 28);
        updateShadow(ground, height, geometry.height);
      } else if (elapsed < impactEnd) {
        const p = clamp01((elapsed - descentEnd) / IMPACT_MS);
        enterPhase('impact');
        const compression = Math.sin(Math.PI * p);
        applyBallPosition(geometry.target.x, geometry.target.y, 1.05, 246 + p * 18,
          1 + compression * 0.32, 1 - compression * 0.46);
        updateShadow(geometry.target, 0, geometry.height);
        const [sx, sy] = pawnImpactScale(p);
        setImpactTransform(geometry.targetImpactElement, geometry.originalImpactTransform, sx, sy);
        pawnIsSquashed = true;
      } else if (elapsed < totalMs) {
        const p = clamp01((elapsed - impactEnd) / UNFOLD_MS);
        enterPhase('unfolding');
        if (pawnIsSquashed) {
          restoreImpactTransform(geometry.targetImpactElement, geometry.originalImpactTransform);
          pawnIsSquashed = false;
        }
        const fan = Math.max(0.12, Math.min(1.02, 0.12 + 0.90 * easeOutBack(p)));
        webGroupRef.current?.setAttribute('transform', `scale(${fmt(fan)})`);
        if (webGroupRef.current) webGroupRef.current.style.opacity = fmt(Math.min(1, 0.22 + p * 5));
        setWebReveal(p);
        applyBallPosition(geometry.target.x, geometry.target.y, 0.98 - 0.76 * easeInCubic(p), 264 + p * 32);
        projectileRef.current?.setAttribute('opacity', fmt(1 - easeInCubic(p)));
        updateShadow(geometry.target, 0, geometry.height);
      } else {
        webPathRefs.current.forEach((path, index) => {
          path.style.strokeDashoffset = '0';
          path.style.strokeDasharray = '';
        });
        webGroupRef.current?.setAttribute('transform', 'scale(1)');
        if (webGroupRef.current) webGroupRef.current.style.opacity = '1';
        if (projectileRef.current) projectileRef.current.setAttribute('visibility', 'hidden');
        if (shadowRef.current) shadowRef.current.setAttribute('visibility', 'hidden');
        if (tetherRef.current) tetherRef.current.setAttribute('visibility', 'hidden');
        restoreImpactTransform(geometry.targetImpactElement, geometry.originalImpactTransform);
        setSpiderPose(geometry.sourceActor, 'rest');
        setPhase('settled');
        animationFrameRef.current = null;
        changeStatus('trapped');
        return;
      }

      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);
    return () => {
      cancelFrame();
    };
  };

  useEffect(() => {
    const previous = lastTurnRef.current;
    const currentProps = latestPropsRef.current;
    const current: TurnSnapshot = {
      activePlayer: currentProps.activePlayer,
      phase: currentProps.phase,
      matchOver: currentProps.matchOver,
      matchKey: currentProps.matchKey,
    };
    lastTurnRef.current = current;

    if (previous.matchKey !== current.matchKey) {
      cycleRef.current = createTurnCycleTracker(
        currentProps.playerSlots,
        currentProps.pieces,
        currentProps.finishedPosition,
      );
      resetNow();
      return;
    }

    // continueAfterFinish advances from the finished player to nextPlayer, but
    // that is the handoff of the already-counted finishing turn, not a new turn.
    if (previous.matchOver && !current.matchOver) return;

    let completedPlayer: number | null = null;
    if (!previous.matchOver && previous.phase !== 'done'
      && previous.activePlayer !== current.activePlayer) {
      completedPlayer = previous.activePlayer;
    } else if (!previous.matchOver && previous.phase !== 'done'
      && current.phase === 'done' && current.matchOver) {
      // doMove's finishing branch pauses on phase "done" without advancing the
      // active player; the completed finisher still counts exactly once here.
      completedPlayer = previous.activePlayer;
    }
    if (completedPlayer === null) return;

    const cycles = cycleRef.current;
    if (!cycles || !cycles.expectedPlayers.has(completedPlayer)) return;
    cycles.visitedPlayers.add(completedPlayer);
    if (![...cycles.expectedPlayers].every((player) => cycles.visitedPlayers.has(player))) return;

    cycles.completedCycles += 1;
    cycles.visitedPlayers.clear();
    cycles.expectedPlayers = livePlayers(
      currentProps.playerSlots,
      currentProps.pieces,
      currentProps.finishedPosition,
    );

    if (cycles.releaseCycle !== null && cycles.completedCycles >= cycles.releaseCycle) {
      releaseNow();
    }
    if (cycles.completedCycles >= cycles.nextLaunchCycle) {
      cycles.nextLaunchCycle += CYCLES_BETWEEN_LAUNCHES;
      cycles.pendingLaunch = !current.matchOver;
      startPendingLaunch();
    }
  }, [props.activePlayer, props.phase, props.matchOver, props.matchKey, releaseNow, resetNow, startPendingLaunch]);

  useEffect(() => {
    const cycles = cycleRef.current;
    if (status === 'trapped' && cycles?.releaseCycle !== null
      && cycles?.releaseCycle !== undefined
      && cycles.completedCycles >= cycles.releaseCycle) {
      releaseNow();
    }
    startPendingLaunch();
  }, [status, props.busy, props.matchOver, props.spiderPounceActive, releaseNow, startPendingLaunch]);

  useLayoutEffect(() => {
    if (status === 'launching') {
      const geometry = geometryRef.current;
      if (!geometry) return undefined;
      if (prefersReducedMotion) {
        clearSpiderPose(geometry.sourceActor);
        restoreTarget();
        webPathRefs.current.forEach((path) => {
          path.style.strokeDasharray = '';
          path.style.strokeDashoffset = '';
        });
        if (webGroupRef.current) {
          webGroupRef.current.setAttribute('transform', 'scale(1)');
          webGroupRef.current.style.opacity = '1';
        }
        setPhase('settled');
        changeStatus('trapped');
        return undefined;
      }
      return layoutEffectRun();
    }

    if (status !== 'releasing') return undefined;
    const geometry = geometryRef.current;
    if (!geometry) return undefined;
    if (prefersReducedMotion) {
      restoreTarget();
      clearSpiderPose(geometry.sourceActor);
      geometryRef.current = null;
      webPathLengthsRef.current = [];
      webPathRefs.current = [];
      if (cycleRef.current) cycleRef.current.releaseCycle = null;
      changeStatus('idle');
      return undefined;
    }

    const token = runTokenRef.current;
    setPhase('release');
    webGroupRef.current?.setAttribute('transform', 'scale(1)');
    webGroupRef.current && (webGroupRef.current.style.opacity = '1');
    const paths = webPathRefs.current.filter(Boolean);
    const lengths = paths.map((path) => {
      const length = path.getTotalLength();
      path.style.strokeDasharray = `${fmt(length)} ${fmt(length)}`;
      path.style.strokeDashoffset = '0';
      return length;
    });
    webPathLengthsRef.current = lengths;
    if (projectileRef.current) projectileRef.current.setAttribute('visibility', 'visible');
    if (projectileRef.current) projectileRef.current.setAttribute('opacity', '0');
    if (shadowRef.current) shadowRef.current.setAttribute('visibility', 'hidden');

    const started = performance.now();
    const tick = (now: number) => {
      if (token !== runTokenRef.current) return;
      const p = clamp01((now - started) / RELEASE_MS);
      const retract = easeInCubic(p);
      paths.forEach((path, index) => {
        const length = lengths[index] ?? 0;
        const stagger = (index % 4) * 0.045;
        const local = clamp01((p - stagger) / (1 - stagger));
        path.style.strokeDashoffset = fmt(length * easeInCubic(local));
      });
      if (webGroupRef.current) {
        webGroupRef.current.setAttribute('transform', `scale(${fmt(1 - 0.08 * retract)})`);
        webGroupRef.current.style.opacity = fmt(1 - easeInCubic(clamp01((p - 0.84) / 0.16)));
      }
      const knotProgress = clamp01((p - 0.18) / 0.62);
      applyBallPosition(geometry.target.x, geometry.target.y,
        0.04 + 0.52 * easeOutCubic(knotProgress), 296 - p * 40);
      projectileRef.current?.setAttribute('opacity', fmt(knotProgress));

      if (p >= 1) {
        restoreTarget();
        clearSpiderPose(geometry.sourceActor);
        geometryRef.current = null;
        webPathLengthsRef.current = [];
        webPathRefs.current = [];
        animationFrameRef.current = null;
        if (cycleRef.current) cycleRef.current.releaseCycle = null;
        changeStatus('idle');
        return;
      }
      animationFrameRef.current = requestAnimationFrame(tick);
    };
    animationFrameRef.current = requestAnimationFrame(tick);
    return () => cancelFrame();
  }, [status, prefersReducedMotion, changeStatus, cancelFrame, restoreTarget]);

  useEffect(() => {
    if (status === 'idle') return undefined;
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') resetNow();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [status, resetNow]);

  useEffect(() => {
    if (status !== 'launching' && status !== 'releasing') return undefined;
    const handleResize = () => resetNow();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, [status, resetNow]);

  useLayoutEffect(() => () => {
    runTokenRef.current += 1;
    cancelFrame();
    restoreTarget();
    clearSpiderPose(geometryRef.current?.sourceActor ?? null);
    webPathLengthsRef.current = [];
    webPathRefs.current = [];
    geometryRef.current = null;
  }, [cancelFrame, restoreTarget]);

  const isLaunching = status === 'launching';
  const isReleasing = status === 'releasing';
  const hasFlightLayer = isLaunching || isReleasing;
  const pathItems = webGeometry
    ? [webGeometry.structure, webGeometry.mesh, webGeometry.structure, webGeometry.mesh]
    : [];
  const portalRoot = typeof document !== 'undefined' ? document.body : null;

  const flightPortal = portalRoot && currentGeometry && hasFlightLayer ? createPortal(
    <svg
      ref={svgRef}
      viewBox={`0 0 ${Math.max(1, currentGeometry.viewport.width)} ${Math.max(1, currentGeometry.viewport.height)}`}
      preserveAspectRatio="none"
      data-testid="spider-web-overlay"
      data-spider-web-status={status}
      data-spider-web-animation-active="true"
      aria-hidden="true"
      style={{
        position: 'fixed', inset: 0, width: '100vw', height: '100vh',
        pointerEvents: 'none', zIndex: 41, overflow: 'visible',
      }}
    >
      <g ref={effectGroupRef} data-testid="spider-web-effect">
        <ellipse
          ref={shadowRef}
          data-spider-web-shadow="true"
          cx={currentGeometry.source.x}
          cy={currentGeometry.source.y}
          rx={currentGeometry.cellWidth * 0.085}
          ry={currentGeometry.cellHeight * 0.034}
          fill="#0b1317"
          opacity="0"
          visibility={isReleasing ? 'hidden' : 'visible'}
        />
        <path
          ref={tetherRef}
          data-spider-web-tether="true"
          d={`M ${fmt(currentGeometry.source.x - currentGeometry.cellWidth * 0.075)} ${fmt(currentGeometry.source.y + currentGeometry.cellHeight * 0.045)} Q ${fmt(currentGeometry.source.x - currentGeometry.cellWidth * 0.025)} ${fmt(currentGeometry.source.y - currentGeometry.cellHeight * 0.01)} ${fmt(currentGeometry.source.x)} ${fmt(currentGeometry.source.y)}`}
          fill="none"
          stroke="#edf3f3"
          strokeWidth={Math.max(0.55, currentGeometry.cellWidth * 0.026)}
          strokeLinecap="round"
          opacity="0"
          visibility="hidden"
        />
        <g
          ref={projectileRef}
          data-spider-web-projectile="true"
          transform={`translate(${fmt(currentGeometry.source.x)} ${fmt(currentGeometry.source.y)})`}
          visibility="hidden"
          opacity="1"
        >
          <g ref={ballSpinRef} transform="rotate(0)">
            <g ref={ballSqueezeRef} transform={`scale(${fmt(silkRadius / 4)})`}>
              <SilkBall />
            </g>
          </g>
        </g>
      </g>
    </svg>,
    portalRoot,
  ) : null;

  const webPortal = portalRoot && currentGeometry && status !== 'idle' && webGeometry
    ? createPortal(
      <g
        ref={webGroupRef}
        data-testid="spider-web-net"
        data-spider-web-net="true"
        data-spider-web-status={status}
        data-spider-web-phase={status === 'trapped' ? 'settled' : status}
        transform="scale(0.12)"
        style={{ opacity: isLaunching ? 0 : 1 }}
        visibility="visible"
        pointerEvents="none"
        aria-hidden="true"
      >
        {pathItems.map((d, index) => {
          const isInk = index < 2;
          return (
            <path
              key={`web-${index}`}
              ref={(node) => { if (node) webPathRefs.current[index] = node; }}
              data-spider-web-strand={index}
              d={d}
              fill="none"
              stroke={isInk ? '#17242b' : '#f5fbfa'}
              strokeWidth={isInk ? webInkWidth : webSilkWidth}
              strokeOpacity={isInk ? 0.56 : 0.94}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
        <circle
          cx="0" cy="0" r="0.038"
          fill="#dce5e7"
          stroke="#34434a"
          strokeWidth="0.018"
        />
        <path
          d="M -0.035 0 Q 0 -0.045 0.035 0 M 0 -0.025 Q 0.035 0 0 0.025"
          fill="none" stroke="#7d8b90" strokeWidth="0.014"
          strokeLinecap="round"
        />
      </g>,
      currentGeometry.targetHost,
    )
    : null;

  return <>{flightPortal}{webPortal}</>;
});
