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

type PawnTheme = 'neon' | 'classic' | 'dz' | 'normal' | 'flag';

interface TargetWebHost {
  host: SVGGElement;
  pawn: SVGGElement;
  impactBody: SVGGElement;
  head: SVGGraphicsElement;
  rearHost: SVGGElement;
  frontHost: SVGGElement;
  theme: PawnTheme;
}

interface SourceMarker {
  actor: SVGGElement;
  abdomen: SVGGElement;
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
  controlOffset: Point;
  headContact: Point;
  distanceCells: number;
  height: number;
  /** Head-top point expressed in the front web host's local SVG coordinates. */
  contact: Point;
  theme: PawnTheme;
  viewport: ViewportSize;
  sourceActor: SVGGElement;
  sourceAbdomen: SVGGElement;
  targetHead: SVGGraphicsElement;
  targetImpactElement: SVGGElement;
  targetHost: SVGGElement;
  rearHost: SVGGElement;
  frontHost: SVGGElement;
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

interface WebStrand {
  d: string;
  deployDelay: number;
  releaseDelay: number;
}

interface WebGeometry {
  rear: WebStrand[];
  front: WebStrand[];
  contact: Point;
}

const BOARD_CELLS = 15;
const CYCLES_BETWEEN_LAUNCHES = 3;
const PREPARE_MS = 440;
const LAUNCH_MS = 180;
const IMPACT_MS = 150;
const UNFOLD_MS = 470;
const RELEASE_MS = 460;
const APEX_PROGRESS = 0.43;
const BALL_SHELL_SAMPLES = 128;
const SPIDER_ABDOMEN_BACK = { x: 64 + 17.6, y: 50 };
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
  const abdomen = actor?.querySelector<SVGGElement>('[data-spider-web-part="abdomen"]') ?? null;
  const marker = actor?.closest<SVGSVGElement>('svg[data-spider-web-source="true"]') ?? null;
  const board = marker?.closest<SVGSVGElement>('svg[viewBox="0 0 15 15"]') ?? null;
  return actor && abdomen && marker && board ? { actor, abdomen, marker, board } : null;
}

function findTargetWebHost(pid: string): TargetWebHost | null {
  const host = Array.from(document.querySelectorAll<SVGGElement>('[data-spider-web-host]'))
    .find((candidate) => candidate.getAttribute('data-spider-web-host') === pid) ?? null;
  const pawn = host?.closest<SVGGElement>('[data-spider-web-pawn]') ?? null;
  const impactBody = pawn?.querySelector<SVGGElement>('[data-spider-web-impact-body]') ?? null;
  const head = pawn?.querySelector<SVGGraphicsElement>('[data-spider-web-head-shape="true"]') ?? null;
  const rearHost = pawn?.querySelector<SVGGElement>('[data-spider-web-rear-host]') ?? null;
  const frontHost = pawn?.querySelector<SVGGElement>('[data-spider-web-front-host]') ?? null;
  const themeValue = pawn?.getAttribute('data-spider-web-theme');
  const theme: PawnTheme | null = themeValue === 'classic' || themeValue === 'dz'
    || themeValue === 'normal' || themeValue === 'flag' || themeValue === 'neon'
    ? themeValue
    : null;
  if (!host || !pawn || !impactBody || !head || !rearHost || !frontHost || !theme) return null;
  return { host, pawn, impactBody, head, rearHost, frontHost, theme };
}

function rectSnapshot(rect: DOMRect): BoardRect {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function finitePoint(point: Point): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

function mapSvgPoint(element: SVGGraphicsElement, point: Point): Point | null {
  if (!element.isConnected) return null;
  const matrix = element.getScreenCTM();
  if (!matrix) return null;
  const mapped = new DOMPoint(point.x, point.y).matrixTransform(matrix);
  return finitePoint(mapped) ? { x: mapped.x, y: mapped.y } : null;
}

function headTopPoint(head: SVGGraphicsElement): Point | null {
  if (!head.isConnected) return null;
  try {
    const bounds = head.getBBox();
    if (bounds.width <= 0 || bounds.height <= 0) return null;
    const stroke = Number.parseFloat(getComputedStyle(head).strokeWidth) || 0;
    return { x: bounds.x + bounds.width / 2, y: bounds.y - stroke / 2 };
  } catch {
    return null;
  }
}

function readTargetAnchor(
  head: SVGGraphicsElement,
  frontHost: SVGGElement,
  headContact: Point,
): { screen: Point; local: Point } | null {
  if (!head.isConnected || !frontHost.isConnected) return null;
  const headMatrix = head.getScreenCTM();
  const hostMatrix = frontHost.getScreenCTM();
  if (!headMatrix || !hostMatrix) return null;
  try {
    const screenPoint = new DOMPoint(headContact.x, headContact.y).matrixTransform(headMatrix);
    const localPoint = screenPoint.matrixTransform(hostMatrix.inverse());
    if (!finitePoint(screenPoint) || !finitePoint(localPoint)) return null;
    return {
      screen: { x: screenPoint.x, y: screenPoint.y },
      local: { x: localPoint.x, y: localPoint.y },
    };
  } catch {
    return null;
  }
}

function controlForEndpoints(geometry: FlightGeometry): Point {
  const midpoint = {
    x: (geometry.source.x + geometry.target.x) / 2,
    y: (geometry.source.y + geometry.target.y) / 2,
  };
  const horizontalClearance = geometry.cellWidth * 0.30;
  const verticalClearance = geometry.cellHeight * 0.34;
  return {
    x: Math.max(geometry.boardRect.left + horizontalClearance,
      Math.min(geometry.boardRect.left + geometry.boardRect.width - horizontalClearance,
        midpoint.x + geometry.controlOffset.x)),
    y: Math.max(geometry.boardRect.top + verticalClearance,
      Math.min(geometry.boardRect.top + geometry.boardRect.height - verticalClearance,
        midpoint.y + geometry.controlOffset.y)),
  };
}

function refreshFlightGeometry(geometry: FlightGeometry, followSource: boolean): boolean {
  if (followSource) {
    const source = mapSvgPoint(geometry.sourceAbdomen, SPIDER_ABDOMEN_BACK);
    if (!source) return false;
    geometry.source = source;
  }
  const target = readTargetAnchor(geometry.targetHead, geometry.frontHost, geometry.headContact);
  if (!target) return false;
  geometry.target = target.screen;
  geometry.contact = target.local;
  geometry.control = controlForEndpoints(geometry);
  return true;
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

function contactForTheme(theme: PawnTheme): Point {
  // The contact point is on each real head shape, not the pawn's bounding-box
  // centre: the map-pin crowns, DZ finial dome and Classic ball all differ.
  const y = theme === 'classic' ? -0.22
    : theme === 'dz' ? -0.29
    : theme === 'normal' || theme === 'flag' ? -0.28
    : -0.20;
  return { x: 0, y };
}

function makeFlightGeometry(sourceMarker: SourceMarker, target: TargetWebHost): FlightGeometry | null {
  if (!sourceMarker.marker.isConnected || !sourceMarker.board.isConnected || !sourceMarker.abdomen.isConnected
    || !target.host.isConnected || !target.head.isConnected
    || !target.rearHost.isConnected || !target.frontHost.isConnected) return null;
  const boardRect = rectSnapshot(sourceMarker.board.getBoundingClientRect());
  if (boardRect.width <= 0 || boardRect.height <= 0) return null;

  const cellWidth = boardRect.width / BOARD_CELLS;
  const cellHeight = boardRect.height / BOARD_CELLS;
  const source = mapSvgPoint(sourceMarker.abdomen, SPIDER_ABDOMEN_BACK);
  const headContact = headTopPoint(target.head);
  if (!source || !headContact) return null;
  const anchor = readTargetAnchor(target.head, target.frontHost, headContact);
  if (!anchor) return null;
  const targetPoint = anchor.screen;
  const chord = distance(source, targetPoint);
  const nx = chord > 0.01 ? -(targetPoint.y - source.y) / chord : 0;
  const ny = chord > 0.01 ? (targetPoint.x - source.x) / chord : -1;
  const sourceRow = Math.round((source.y - boardRect.top) / cellHeight);
  const targetColumn = Math.round((targetPoint.x - boardRect.left) / cellWidth);
  const side = ((sourceRow + targetColumn) % 2 === 0) ? 1 : -1;
  const bend = Math.min(cellWidth * 0.34, Math.max(cellWidth * 0.06, chord * 0.045)) * side;
  const midpoint = { x: (source.x + targetPoint.x) / 2, y: (source.y + targetPoint.y) / 2 };
  const horizontalClearance = cellWidth * 0.30;
  const verticalClearance = cellHeight * 0.34;
  const control: Point = {
    x: Math.max(boardRect.left + horizontalClearance, Math.min(boardRect.left + boardRect.width - horizontalClearance,
      midpoint.x + nx * bend)),
    y: Math.max(boardRect.top + verticalClearance, Math.min(boardRect.top + boardRect.height - verticalClearance,
      midpoint.y + ny * bend)),
  };
  const topGuard = boardRect.top + cellHeight * 0.36;
  const availableRise = Math.max(cellHeight * 0.72, source.y - topGuard);
  const height = Math.max(cellHeight * 0.72, Math.min(boardRect.height * 0.38, availableRise));
  const geometry: FlightGeometry = {
    boardRect,
    cellWidth,
    cellHeight,
    source,
    target: targetPoint,
    control,
    controlOffset: { x: control.x - midpoint.x, y: control.y - midpoint.y },
    headContact,
    distanceCells: chord / Math.max(1, (cellWidth + cellHeight) / 2),
    height,
    contact: anchor.local,
    theme: target.theme,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    sourceActor: sourceMarker.actor,
    sourceAbdomen: sourceMarker.abdomen,
    targetHead: target.head,
    targetImpactElement: target.impactBody,
    targetHost: target.host,
    rearHost: target.rearHost,
    frontHost: target.frontHost,
    originalImpactTransform: target.impactBody.style.transform,
  };
  geometry.control = controlForEndpoints(geometry);
  return geometry;
}

function makeWebGeometry(theme: PawnTheme): WebGeometry {
  const contact = contactForTheme(theme);
  const strand = (d: string, deployDelay: number, releaseDelay: number): WebStrand => ({
    d,
    deployDelay,
    releaseDelay,
  });

  // Each pair of side cords turns behind the pawn. They are genuinely mounted
  // in a rear SVG layer, so the body itself occludes their middle sections.
  // The front lacing then follows each theme's own silhouette rather than a
  // generic circular decal.
  if (theme === 'classic') {
    return {
      contact,
      rear: [
        strand('M 0 -0.30 C -0.27 -0.39 -0.43 -0.19 -0.38 -0.01 C -0.36 0.12 -0.31 0.23 -0.16 0.29', 0.08, 0.05),
        strand('M 0 -0.30 C 0.27 -0.39 0.43 -0.19 0.38 -0.01 C 0.36 0.12 0.31 0.23 0.16 0.29', 0.12, 0.08),
        strand('M 0 -0.30 C -0.08 -0.18 -0.33 0.08 -0.30 0.21 C -0.22 0.36 0.22 0.36 0.30 0.21', 0.28, 0.32),
      ],
      front: [
        strand('M 0 -0.22 C -0.12 -0.29 -0.29 -0.23 -0.28 -0.08 C -0.28 0.03 -0.20 0.15 -0.14 0.22 C -0.09 0.27 -0.04 0.28 0 0.28', 0.00, 0.12),
        strand('M 0 -0.22 C 0.12 -0.29 0.29 -0.23 0.28 -0.08 C 0.28 0.03 0.20 0.15 0.14 0.22 C 0.09 0.27 0.04 0.28 0 0.28', 0.04, 0.16),
        strand('M 0 -0.22 C -0.02 -0.28 -0.18 -0.33 -0.25 -0.24 Q -0.08 -0.14 0 -0.15 Q 0.08 -0.14 0.25 -0.24', 0.16, 0.02),
        strand('M 0 -0.22 C -0.10 -0.16 -0.23 -0.12 -0.27 -0.06 Q 0 0.04 0.27 -0.06', 0.22, 0.24),
        strand('M 0 -0.22 C 0.06 -0.09 0.18 0.04 0.20 0.15 Q 0 0.25 -0.20 0.15', 0.34, 0.36),
        strand('M 0 -0.22 C -0.03 -0.12 -0.12 -0.04 0 0.02 C 0.12 0.10 0.08 0.20 0 0.28', 0.42, 0.44),
      ],
    };
  }

  if (theme === 'dz') {
    return {
      contact,
      rear: [
        strand('M 0 -0.37 C -0.24 -0.39 -0.39 -0.20 -0.35 -0.07 C -0.32 0.01 -0.22 0.10 -0.16 0.15', 0.08, 0.06),
        strand('M 0 -0.37 C 0.24 -0.39 0.39 -0.20 0.35 -0.07 C 0.32 0.01 0.22 0.10 0.16 0.15', 0.12, 0.10),
        strand('M 0 -0.37 C -0.06 -0.17 -0.30 0.04 -0.30 0.14 Q 0 0.33 0.30 0.14', 0.30, 0.34),
      ],
      front: [
        strand('M 0 -0.29 C -0.13 -0.34 -0.24 -0.24 -0.30 -0.10 C -0.34 -0.01 -0.23 0.06 -0.16 0.10 C -0.11 0.13 -0.07 0.14 0 0.15', 0.00, 0.12),
        strand('M 0 -0.29 C 0.13 -0.34 0.24 -0.24 0.30 -0.10 C 0.34 -0.01 0.23 0.06 0.16 0.10 C 0.11 0.13 0.07 0.14 0 0.15', 0.04, 0.16),
        strand('M 0 -0.29 C -0.02 -0.32 -0.12 -0.36 -0.18 -0.28 Q 0 -0.19 0.18 -0.28', 0.14, 0.02),
        strand('M 0 -0.29 C -0.10 -0.22 -0.26 -0.17 -0.31 -0.08 Q 0 0.00 0.31 -0.08', 0.21, 0.23),
        strand('M 0 -0.29 C -0.07 -0.15 -0.15 -0.06 -0.17 0.03 Q 0 0.11 0.17 0.03', 0.31, 0.33),
        strand('M 0 -0.29 C 0.06 -0.12 0.18 0.04 0.20 0.13 Q 0 0.20 -0.20 0.13', 0.39, 0.40),
        strand('M 0 -0.29 C -0.03 -0.14 0.10 -0.02 0 0.04 C -0.10 0.10 0.07 0.18 0 0.22', 0.47, 0.46),
      ],
    };
  }

  if (theme === 'normal' || theme === 'flag') {
    return {
      contact,
      rear: [
        strand('M 0 -0.39 C -0.26 -0.42 -0.37 -0.19 -0.33 -0.04 C -0.30 0.11 -0.19 0.25 -0.06 0.35', 0.08, 0.06),
        strand('M 0 -0.39 C 0.26 -0.42 0.37 -0.19 0.33 -0.04 C 0.30 0.11 0.19 0.25 0.06 0.35', 0.12, 0.10),
        strand('M 0 -0.39 C -0.05 -0.20 -0.27 0.08 -0.18 0.22 Q 0 0.44 0.18 0.22', 0.30, 0.34),
      ],
      front: [
        strand('M 0 -0.28 C -0.15 -0.37 -0.29 -0.23 -0.27 -0.09 C -0.25 0.02 -0.16 0.20 0 0.34', 0.00, 0.12),
        strand('M 0 -0.28 C 0.15 -0.37 0.29 -0.23 0.27 -0.09 C 0.25 0.02 0.16 0.20 0 0.34', 0.04, 0.16),
        strand('M 0 -0.28 C -0.04 -0.35 -0.16 -0.36 -0.23 -0.27 Q 0 -0.20 0.23 -0.27', 0.15, 0.02),
        strand('M 0 -0.28 C -0.09 -0.18 -0.22 -0.09 -0.25 -0.01 Q 0 0.06 0.25 -0.01', 0.23, 0.25),
        strand('M 0 -0.28 C 0.04 -0.12 0.15 0.03 0.15 0.17 Q 0 0.24 -0.15 0.17', 0.34, 0.36),
        strand('M 0 -0.28 C -0.02 -0.13 -0.10 0.03 0 0.12 C 0.09 0.21 0.05 0.29 0 0.34', 0.43, 0.44),
      ],
    };
  }

  // Neon's six-facet shell keeps its own hexagonal silhouette; the antenna stays
  // clear while a few long laces turn around the corners and tighten at the foot.
  return {
    contact,
    rear: [
      strand('M 0 -0.32 C -0.28 -0.37 -0.42 -0.15 -0.36 0.02 C -0.31 0.18 -0.17 0.30 -0.04 0.33', 0.08, 0.06),
      strand('M 0 -0.32 C 0.28 -0.37 0.42 -0.15 0.36 0.02 C 0.31 0.18 0.17 0.30 0.04 0.33', 0.12, 0.10),
      strand('M 0 -0.32 C -0.08 -0.13 -0.31 0.12 -0.24 0.24 Q 0 0.40 0.24 0.24', 0.30, 0.34),
    ],
    front: [
      strand('M 0 -0.20 C -0.15 -0.28 -0.29 -0.13 -0.28 0.02 C -0.24 0.16 -0.10 0.28 0 0.33', 0.00, 0.12),
      strand('M 0 -0.20 C 0.15 -0.28 0.29 -0.13 0.28 0.02 C 0.24 0.16 0.10 0.28 0 0.33', 0.04, 0.16),
      strand('M 0 -0.20 C -0.04 -0.26 -0.13 -0.29 -0.18 -0.20 Q 0 -0.12 0.18 -0.20', 0.15, 0.02),
      strand('M 0 -0.20 C -0.09 -0.11 -0.22 -0.06 -0.28 0.00 Q 0 0.09 0.28 0.00', 0.23, 0.25),
      strand('M 0 -0.20 C 0.05 -0.05 0.15 0.10 0.15 0.21 Q 0 0.28 -0.15 0.21', 0.34, 0.36),
      strand('M 0 -0.20 C -0.02 -0.07 -0.10 0.06 0 0.12 C 0.10 0.18 0.05 0.27 0 0.33', 0.43, 0.44),
    ],
  };
}

function setSpiderPose(root: SVGGElement | null, pose: 'brace' | 'recoil' | 'rest'): void {
  if (!root) return;
  const front = root.querySelector<SVGGElement>('[data-spider-web-part="front"]');
  const abdomen = root.querySelector<SVGGElement>('[data-spider-web-part="abdomen"]');
  const legs = Array.from(root.querySelectorAll<SVGGElement>('[data-spider-web-leg]'));
  const duration = pose === 'brace' ? 248 : pose === 'recoil' ? 112 : 220;
  const transition = `transform ${duration}ms ${EASE}`;

  const setPart = (node: SVGGElement | null, origin: string, transform: string) => {
    if (!node) return;
    node.style.transformBox = 'view-box';
    node.style.transformOrigin = origin;
    node.style.transition = transition;
    node.style.transform = transform;
  };

  if (pose === 'brace') {
    setPart(front, '40px 50px', 'translate(0px, 3px) rotate(3.6deg) scale(1.04, 0.95)');
    setPart(abdomen, '64px 50px', 'translate(0px, -5.5px) rotate(-14deg) scale(1.08, 0.93)');
    // Each of the Spider's six actual leg groups gets a shoulder-specific
    // brace angle. The lower trio is mirrored by its own SVG frame.
    legs.forEach((leg) => {
      const name = leg.getAttribute('data-spider-web-leg') ?? '';
      const index = Number(name.slice(name.indexOf('-') + 1));
      const angles = [-12, 5, 11];
      setPart(leg, index === 0 ? '37px 44px' : index === 1 ? '41px 43px' : '44px 44px', `rotate(${angles[index] ?? 0}deg)`);
    });
    return;
  }

  if (pose === 'recoil') {
    setPart(front, '40px 50px', 'translate(-2px, -1.8px) rotate(-4.2deg) scale(0.96, 1.06)');
    setPart(abdomen, '64px 50px', 'translate(2.5px, 4.5px) rotate(9deg) scale(0.94, 1.08)');
    legs.forEach((leg) => {
      const name = leg.getAttribute('data-spider-web-leg') ?? '';
      const index = Number(name.slice(name.indexOf('-') + 1));
      const angles = [7, -4, -9];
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
    [0.22, 1.04, 0.94],
    [0.48, 0.97, 1.035],
    [0.76, 1.012, 0.994],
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
      {/* A small, irregular volume of wound filament: shaded core first, then
          distinct over-under coils. At phone scale the crossing highlights keep
          it from collapsing into a plain white bead. */}
      <path
        data-spider-web-ball-shell="true"
        d="M -3.48,-0.72 C -3.30,-2.66 -1.52,-3.78 0.24,-3.50 C 2.76,-3.55 4.04,-1.74 3.72,0.20 C 3.95,2.15 2.16,3.72 0.32,3.42 C -1.55,3.88 -3.42,2.35 -3.55,0.72 C -4.00,0.12 -3.88,-0.30 -3.48,-0.72 Z"
        fill="#cbd5d7"
        stroke="#34434a"
        strokeWidth="0.68"
        strokeLinejoin="round"
      />
      <path d="M -3.26,0.38 C -2.16,-1.62 0.16,-2.46 2.44,-1.75 C 3.28,-1.48 3.56,-0.82 3.32,-0.22 C 2.24,0.86 0.72,1.58 -1.10,2.95 C -1.98,3.42 -2.92,2.50 -3.26,0.38 Z"
        fill="#8c9a9e" opacity="0.44" />
      <path d="M -3.26,-1.18 C -2.03,-2.62 0.55,-3.20 2.72,-1.84 C 1.18,-1.42 -0.42,-0.89 -1.56,0.38 C -2.40,1.32 -1.65,2.33 0.54,3.11"
        fill="none" stroke="#65757b" strokeWidth="0.78" strokeLinecap="round" />
      <path d="M -2.86,1.72 C -1.22,2.14 0.69,1.48 1.79,0.14 C 2.63,-0.88 2.18,-2.09 0.55,-2.82"
        fill="none" stroke="#f8fbfa" strokeWidth="0.62" strokeLinecap="round" />
      <path d="M -1.62,-3.04 C -0.18,-1.92 0.30,-0.68 -0.74,0.36 C -1.60,1.20 -1.32,2.08 -0.08,2.78"
        fill="none" stroke="#aab8bc" strokeWidth="0.56" strokeLinecap="round" />
      <path d="M -2.88,-0.26 C -1.18,-1.52 1.32,-1.50 3.22,-0.18"
        fill="none" stroke="#ffffff" strokeWidth="0.54" strokeLinecap="round" opacity="0.94" />
      <path d="M -2.70,2.08 C -1.30,0.42 0.96,-0.10 2.84,-1.52"
        fill="none" stroke="#e8f0f0" strokeWidth="0.52" strokeLinecap="round" opacity="0.92" />
      <path d="M -1.70,-2.66 C -0.36,-1.22 1.38,0.68 2.18,2.62"
        fill="none" stroke="#ffffff" strokeWidth="0.48" strokeLinecap="round" opacity="0.90" />
      <ellipse cx="-1.92" cy="-2.24" rx="0.58" ry="0.31" transform="rotate(-27 -1.92 -2.24)"
        fill="#ffffff" opacity="0.90" />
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
  const ballShellRef = useRef<SVGPathElement | null>(null);
  const ballShellSamplesRef = useRef<Point[] | null>(null);
  const ballCenterRef = useRef<Point | null>(null);
  const tetherRef = useRef<SVGPathElement | null>(null);
  const webGroupRef = useRef<SVGGElement | null>(null);
  const webRearGroupRef = useRef<SVGGElement | null>(null);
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
    ballShellRef.current = null;
    ballShellSamplesRef.current = null;
    webPathLengthsRef.current = [];
    webPathRefs.current = [];
    changeStatus('launching');
    return true;
  }, [cancelFrame, changeStatus, restoreTarget]);

  const currentGeometry = geometryRef.current;
  const webGeometry = useMemo(
    () => currentGeometry ? makeWebGeometry(currentGeometry.theme) : null,
    [currentGeometry],
  );
  // The bundle is deliberately about twice the rejected version's diameter:
  // a readable wound volume at phone scale, still smaller than its launch cell.
  const silkRadius = currentGeometry
    ? Math.max(4, Math.min(24, currentGeometry.cellWidth * 0.27))
    : 0;
  const webInkWidth = 0.032;
  const webSilkWidth = 0.018;

  const applyBallPosition = (x: number, y: number, radiusScale: number, angle: number, sx = 1, sy = 1) => {
    const geometry = geometryRef.current;
    if (!geometry) return;
    projectileRef.current?.setAttribute('transform', `translate(${fmt(x)} ${fmt(y)})`);
    ballCenterRef.current = { x, y };
    ballSpinRef.current?.setAttribute('transform', `rotate(${fmt(angle)})`);
    const scale = (silkRadius * radiusScale) / 4;
    ballSqueezeRef.current?.setAttribute('transform', `scale(${fmt(scale * sx)} ${fmt(scale * sy)})`);
  };

  const ballBottomOffset = (): Point | null => {
    const projectile = projectileRef.current;
    if (!projectile) return null;
    if (!ballShellRef.current?.isConnected) {
      ballShellRef.current = projectile.querySelector<SVGPathElement>('[data-spider-web-ball-shell="true"]');
    }
    const shell = ballShellRef.current;
    if (!shell) return null;
    try {
      if (!ballShellSamplesRef.current) {
        const length = shell.getTotalLength();
        if (!Number.isFinite(length) || length <= 0) return null;
        ballShellSamplesRef.current = Array.from({ length: BALL_SHELL_SAMPLES }, (_, index) => {
          const point = shell.getPointAtLength((index / BALL_SHELL_SAMPLES) * length);
          return { x: point.x, y: point.y };
        });
      }
      const shellMatrix = shell.getScreenCTM();
      const center = ballCenterRef.current;
      if (!shellMatrix || !center) return null;
      let bottom: Point | null = null;
      for (const sample of ballShellSamplesRef.current) {
        const point = {
          x: shellMatrix.a * sample.x + shellMatrix.c * sample.y + shellMatrix.e,
          y: shellMatrix.b * sample.x + shellMatrix.d * sample.y + shellMatrix.f,
        };
        if (!bottom || point.y > bottom.y) bottom = point;
      }
      if (!bottom) return null;
      const strokeWidth = Number.parseFloat(shell.getAttribute('stroke-width') ?? '0') || 0;
      bottom.y += strokeWidth * Math.hypot(shellMatrix.c, shellMatrix.d) / 2;
      const offset = { x: bottom.x - center.x, y: bottom.y - center.y };
      return finitePoint(offset) ? offset : null;
    } catch {
      return null;
    }
  };

  const alignBallBottom = (contact: Point, weight = 1) => {
    if (weight <= 0) return;
    const offset = ballBottomOffset();
    if (!offset) return;
    const center = {
      x: contact.x - offset.x * weight,
      y: contact.y - offset.y * weight,
    };
    projectileRef.current?.setAttribute('transform', `translate(${fmt(center.x)} ${fmt(center.y)})`);
    ballCenterRef.current = center;
  };

  const updateTether = (source: Point, cellWidth: number, cellHeight: number) => {
    const tether = tetherRef.current;
    if (!tether) return;
    tether.setAttribute('d',
      `M ${fmt(source.x - cellWidth * 0.075)} ${fmt(source.y + cellHeight * 0.045)}`
      + ` Q ${fmt(source.x - cellWidth * 0.025)} ${fmt(source.y - cellHeight * 0.01)}`
      + ` ${fmt(source.x)} ${fmt(source.y)}`);
  };

  const updateShadow = (point: Point, height: number, maxHeight: number) => {
    const geometry = geometryRef.current;
    const shadow = shadowRef.current;
    if (!geometry || !shadow) return;
    const lift = clamp01(height / Math.max(1, maxHeight));
    shadow.setAttribute('cx', fmt(point.x));
    shadow.setAttribute('cy', fmt(point.y));
    shadow.setAttribute('rx', fmt(geometry.cellWidth * (0.105 + lift * 0.075)));
    shadow.setAttribute('ry', fmt(geometry.cellHeight * (0.034 + lift * 0.028)));
    shadow.setAttribute('opacity', fmt(0.30 - lift * 0.19));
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
    webPathRefs.current.forEach((path, index) => {
      const length = webPathLengthsRef.current[index] ?? 0;
      const delay = Number(path.getAttribute('data-deploy-delay') ?? 0);
      const local = clamp01((progress - delay) / Math.max(0.01, 1 - delay));
      path.style.strokeDashoffset = fmt(length * (1 - easeOutCubic(local)));
    });
  };

  const setWebScale = (scale: number) => {
    const geometry = geometryRef.current;
    if (!geometry) return;
    const base = webGeometry?.contact ?? contactForTheme(geometry.theme);
    const { x, y } = geometry.contact;
    const transform = `translate(${fmt(x)} ${fmt(y)}) scale(${fmt(scale)}) translate(${fmt(-base.x)} ${fmt(-base.y)})`;
    webGroupRef.current?.setAttribute('transform', transform);
    webRearGroupRef.current?.setAttribute('transform', transform);
  };

  const restoreWebFull = () => {
    webPathRefs.current.forEach((path) => {
      path.style.strokeDasharray = '';
      path.style.strokeDashoffset = '';
    });
    setWebScale(1);
    [webGroupRef.current, webRearGroupRef.current].forEach((group) => {
      if (group) group.style.opacity = '1';
    });
  };

  const layoutEffectRun = () => {
    if (status === 'idle' || status === 'trapped') return undefined;
    const geometry = geometryRef.current;
    if (!geometry) return undefined;

    const token = runTokenRef.current;
    if (prefersReducedMotion) {
      cancelFrame();
      if (status === 'launching') {
        clearSpiderPose(geometry.sourceActor);
        restoreTarget();
        restoreWebFull();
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
    const flightMs = Math.max(960, Math.min(1200, 960 + Math.min(13, geometry.distanceCells) * 18));
    const launchEnd = PREPARE_MS + LAUNCH_MS;
    const flightEnd = launchEnd + flightMs;
    const impactEnd = flightEnd + IMPACT_MS;
    const totalMs = impactEnd + UNFOLD_MS;
    const baseRadius = silkRadius;
    let phaseName = 'preparation';
    let pawnIsSquashed = false;
    const enterPhase = (phase: string) => {
      if (phaseName === phase) return;
      phaseName = phase;
      setPhase(phase);
    };

    const applyHeightPoint = (pathProgress: number, height: number) => {
      const ground = quadraticPoint(geometry.source, geometry.control, geometry.target, pathProgress);
      return { ground, ball: { x: ground.x, y: ground.y - height } };
    };

    setSpiderPose(geometry.sourceActor, 'brace');
    if (projectileRef.current) projectileRef.current.setAttribute('visibility', 'visible');
    if (shadowRef.current) shadowRef.current.setAttribute('visibility', 'visible');
    if (tetherRef.current) tetherRef.current.setAttribute('visibility', 'visible');
    [webGroupRef.current, webRearGroupRef.current].forEach((group) => {
      if (!group) return;
      group.setAttribute('visibility', 'visible');
      group.style.opacity = '0';
    });
    setWebScale(0.055);
    prepareWebPaths();
    setPhase('preparation');

    const tick = (now: number) => {
      if (token !== runTokenRef.current) return;
      const elapsed = Math.max(0, now - start);

      if (elapsed < PREPARE_MS) {
        if (!refreshFlightGeometry(geometry, true)) {
          resetNow();
          return;
        }
        const p = clamp01(elapsed / PREPARE_MS);
        const gather = easeOutCubic(p);
        const size = 0.46 + 0.54 * gather;
        applyBallPosition(geometry.source.x, geometry.source.y, size, -12 + p * 34);
        updateTether(geometry.source, geometry.cellWidth, geometry.cellHeight);
        setWebScale(0.055);
        projectileRef.current?.setAttribute('opacity', fmt(0.74 + p * 0.26));
        tetherRef.current?.setAttribute('opacity', fmt(0.12 + gather * 0.58));
        if (shadowRef.current) shadowRef.current.setAttribute('opacity', '0');
      } else if (elapsed < launchEnd) {
        if (phaseName !== 'launch') {
          enterPhase('launch');
          setSpiderPose(geometry.sourceActor, 'recoil');
        }
        if (!refreshFlightGeometry(geometry, true)) {
          resetNow();
          return;
        }
        const p = clamp01((elapsed - PREPARE_MS) / LAUNCH_MS);
        const eased = easeOutCubic(p);
        const progress = 0.055 * eased;
        const height = geometry.cellHeight * 0.56 * eased;
        const { ground, ball } = applyHeightPoint(progress, height);
        applyBallPosition(ball.x, ball.y, 1 + 0.14 * eased, 22 + 58 * eased);
        alignBallBottom(ball, eased);
        updateTether(geometry.source, geometry.cellWidth, geometry.cellHeight);
        setWebScale(0.055);
        projectileRef.current?.setAttribute('opacity', '1');
        updateShadow(ground, height, geometry.height);
        tetherRef.current?.setAttribute('opacity', fmt(0.70 * (1 - eased)));
      } else if (elapsed < flightEnd) {
        if (phaseName !== 'flight') {
          enterPhase('flight');
          setSpiderPose(geometry.sourceActor, 'rest');
        }
        if (!refreshFlightGeometry(geometry, false)) {
          resetNow();
          return;
        }
        const u = clamp01((elapsed - launchEnd) / flightMs);
        let height: number;
        if (u <= APEX_PROGRESS) {
          const rise = u / APEX_PROGRESS;
          const startHeight = geometry.cellHeight * 0.56;
          height = startHeight + (geometry.height - startHeight) * easeInOutSine(rise);
        } else {
          const fall = (u - APEX_PROGRESS) / (1 - APEX_PROGRESS);
          height = geometry.height * (1 - easeInOutSine(fall));
        }
        const groundProgress = 0.055 + 0.945 * easeInOutSine(u);
        const { ground, ball } = applyHeightPoint(groundProgress, height);
        const depth = clamp01(height / Math.max(1, geometry.height));
        applyBallPosition(ball.x, ball.y, 0.98 + depth * 0.26, 80 + u * 76);
        alignBallBottom(ball);
        setWebScale(0.055);
        projectileRef.current?.setAttribute('opacity', '1');
        updateShadow(ground, height, geometry.height);
      } else if (elapsed < impactEnd) {
        const p = clamp01((elapsed - flightEnd) / IMPACT_MS);
        enterPhase('impact');
        const [sx, sy] = pawnImpactScale(p);
        setImpactTransform(geometry.targetImpactElement, geometry.originalImpactTransform, sx, sy);
        if (!refreshFlightGeometry(geometry, false)) {
          resetNow();
          return;
        }
        const { ground, ball } = applyHeightPoint(1, 0);
        const compression = Math.sin(Math.PI * p);
        applyBallPosition(ball.x, ball.y, 1.02, 158 + p * 16,
          1 + compression * 0.12, 1 - compression * 0.20);
        alignBallBottom(geometry.target);
        setWebScale(0.055);
        updateShadow(ground, 0, geometry.height);
        pawnIsSquashed = true;
      } else if (elapsed < totalMs) {
        const p = clamp01((elapsed - impactEnd) / UNFOLD_MS);
        enterPhase('unfolding');
        if (pawnIsSquashed) {
          restoreImpactTransform(geometry.targetImpactElement, geometry.originalImpactTransform);
          pawnIsSquashed = false;
        }
        if (!refreshFlightGeometry(geometry, false)) {
          resetNow();
          return;
        }
        const fan = Math.max(0.055, Math.min(1.035, 0.055 + 0.94 * easeOutBack(p)));
        setWebScale(fan);
        const visibility = fmt(Math.min(1, 0.18 + p * 1.18));
        [webGroupRef.current, webRearGroupRef.current].forEach((group) => {
          if (group) group.style.opacity = visibility;
        });
        setWebReveal(p);
        applyBallPosition(geometry.target.x, geometry.target.y,
          1 - 0.72 * easeInCubic(p), 174 + p * 26);
        alignBallBottom(geometry.target);
        projectileRef.current?.setAttribute('opacity', fmt(1 - easeOutCubic(clamp01(p / 0.72))));
        updateShadow(geometry.target, 0, geometry.height);
      } else {
        restoreWebFull();
        if (projectileRef.current) projectileRef.current.setAttribute('visibility', 'hidden');
        if (shadowRef.current) shadowRef.current.setAttribute('visibility', 'hidden');
        if (tetherRef.current) tetherRef.current.setAttribute('visibility', 'hidden');
        restoreImpactTransform(geometry.targetImpactElement, geometry.originalImpactTransform);
        clearSpiderPose(geometry.sourceActor);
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
        restoreWebFull();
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
    setWebScale(1);
    [webGroupRef.current, webRearGroupRef.current].forEach((group) => {
      if (group) {
        group.setAttribute('visibility', 'visible');
        group.style.opacity = '1';
      }
    });
    const paths = webPathRefs.current.filter(Boolean);
    const lengths = paths.map((path) => {
      const length = path.getTotalLength();
      path.style.strokeDasharray = `${fmt(length)} ${fmt(length)}`;
      path.style.strokeDashoffset = '0';
      return length;
    });
    webPathLengthsRef.current = lengths;
    if (projectileRef.current) {
      projectileRef.current.setAttribute('visibility', 'visible');
      projectileRef.current.setAttribute('opacity', '0');
    }
    if (shadowRef.current) shadowRef.current.setAttribute('visibility', 'hidden');
    if (tetherRef.current) tetherRef.current.setAttribute('visibility', 'hidden');

    const started = performance.now();
    const tick = (now: number) => {
      if (token !== runTokenRef.current) return;
      const p = clamp01((now - started) / RELEASE_MS);
      if (!refreshFlightGeometry(geometry, false)) {
        resetNow();
        return;
      }
      paths.forEach((path, index) => {
        const length = lengths[index] ?? 0;
        const delay = Number(path.getAttribute('data-release-delay') ?? 0);
        const local = clamp01((p - delay) / Math.max(0.01, 1 - delay));
        const broken = clamp01(local * 1.45);
        const remaining = 1 - easeInCubic(local);
        const dash = Math.max(0.001, length * remaining * (1 - broken * 0.20));
        const gap = length * (0.045 + broken * 0.18);
        path.style.strokeDasharray = `${fmt(dash)} ${fmt(gap)}`;
        path.style.strokeDashoffset = fmt(length * broken * 0.12);
      });
      // A short 3.5% cinch gathers the mesh; the strands then break and
      // withdraw individually. The web itself never fades or scales away.
      const cinch = p < 0.18
        ? 0.035 * easeOutCubic(p / 0.18)
        : p < 0.40 ? 0.035 * (1 - easeOutCubic((p - 0.18) / 0.22)) : 0;
      setWebScale(1 - cinch);
      const gather = easeOutCubic(clamp01((p - 0.16) / 0.58));
      const knotFade = 1 - easeInCubic(clamp01((p - 0.82) / 0.18));
      applyBallPosition(geometry.target.x, geometry.target.y, 0.12 + 0.52 * gather, 202 + p * 25);
      alignBallBottom(geometry.target);
      const knotOpacity = easeOutCubic(clamp01((p - 0.12) / 0.20)) * knotFade;
      projectileRef.current?.setAttribute('opacity', fmt(knotOpacity));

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
  }, [status, prefersReducedMotion, changeStatus, cancelFrame, restoreTarget, resetNow]);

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
  const portalRoot = typeof document !== 'undefined' ? document.body : null;
  const initialNetTransform = currentGeometry
    ? (() => {
        const base = webGeometry?.contact ?? contactForTheme(currentGeometry.theme);
        return `translate(${fmt(currentGeometry.contact.x)} ${fmt(currentGeometry.contact.y)})`
          + ` scale(0.055) translate(${fmt(-base.x)} ${fmt(-base.y)})`;
      })()
    : 'scale(0.055)';
  const renderStrands = (strands: readonly WebStrand[], layer: 'rear' | 'front') => strands.map((strand, index) => {
    const firstPathIndex = (layer === 'rear' ? 0 : webGeometry?.rear.length ?? 0) * 2 + index * 2;
    const common = {
      'data-deploy-delay': strand.deployDelay,
      'data-release-delay': strand.releaseDelay,
      'data-spider-web-strand': `${layer}-${index}`,
    };
    return (
      <g key={`${layer}-${index}`}>
        <path
          ref={(node) => { if (node) webPathRefs.current[firstPathIndex] = node; }}
          {...common}
          data-spider-web-thread="shadow"
          d={strand.d}
          fill="none"
          stroke="#17242b"
          strokeWidth={webInkWidth}
          strokeOpacity={layer === 'rear' ? 0.48 : 0.56}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          ref={(node) => { if (node) webPathRefs.current[firstPathIndex + 1] = node; }}
          {...common}
          data-spider-web-thread="silk"
          d={strand.d}
          fill="none"
          stroke="#f5fbfa"
          strokeWidth={webSilkWidth}
          strokeOpacity={layer === 'rear' ? 0.76 : 0.94}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  });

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
          rx={currentGeometry.cellWidth * 0.105}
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
          data-spider-web-bundle-diameter={silkRadius * 2}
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

  const webRearPortal = portalRoot && currentGeometry && status !== 'idle' && webGeometry
    ? createPortal(
      <g
        ref={webRearGroupRef}
        data-testid="spider-web-rear-net"
        data-spider-web-layer="rear"
        data-spider-web-status={status}
        data-spider-web-phase={status === 'trapped' ? 'settled' : status}
        data-spider-web-theme={currentGeometry.theme}
        transform={initialNetTransform}
        style={{ opacity: isLaunching ? 0 : 1 }}
        visibility="visible"
        pointerEvents="none"
        aria-hidden="true"
      >
        {renderStrands(webGeometry.rear, 'rear')}
      </g>,
      currentGeometry.rearHost,
    )
    : null;

  const webPortal = portalRoot && currentGeometry && status !== 'idle' && webGeometry
    ? createPortal(
      <g
        ref={webGroupRef}
        data-testid="spider-web-net"
        data-spider-web-net="true"
        data-spider-web-layer="front"
        data-spider-web-status={status}
        data-spider-web-phase={status === 'trapped' ? 'settled' : status}
        data-spider-web-theme={currentGeometry.theme}
        transform={initialNetTransform}
        style={{ opacity: isLaunching ? 0 : 1 }}
        visibility="visible"
        pointerEvents="none"
        aria-hidden="true"
      >
        {renderStrands(webGeometry.front, 'front')}
        <g transform={`translate(${fmt(webGeometry.contact.x)} ${fmt(webGeometry.contact.y)})`} data-spider-web-knot="true">
          <path d="M -0.040 0 C -0.018 -0.032 0.018 -0.032 0.040 0 M -0.036 0.012 C -0.014 -0.016 0.014 -0.016 0.036 0.012"
            fill="none" stroke="#17242b" strokeWidth="0.030" strokeOpacity="0.62" strokeLinecap="round"/>
          <path d="M -0.040 -0.002 C -0.018 -0.034 0.018 -0.034 0.040 -0.002 M -0.036 0.010 C -0.014 -0.018 0.014 -0.018 0.036 0.010"
            fill="none" stroke="#f5fbfa" strokeWidth="0.014" strokeOpacity="0.94" strokeLinecap="round"/>
        </g>
      </g>,
      currentGeometry.frontHost,
    )
    : null;

  return <>{flightPortal}{webRearPortal}{webPortal}</>;
});
