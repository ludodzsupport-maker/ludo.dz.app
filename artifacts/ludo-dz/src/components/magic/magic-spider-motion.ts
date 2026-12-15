/**
 * On-demand inspection motion for the Magic Spider.
 *
 * No ticker, requestAnimationFrame loop, interval, or React updates exist in
 * the production path. A call builds a compact set of analytic IK keyframes
 * and hands interpolation to WAAPI; all state is scoped to the animated SVG.
 */
export type SpiderTurnDirection = 'clockwise' | 'counterclockwise';

interface Point { x: number; y: number }
export interface SpiderLegDefinition {
  id: string;
  group: 0 | 1;
  hip: Point;
  knee: Point;
  foot: Point;
  bend: -1 | 1;
}
interface Pose { angle: number; time: number; feet: Point[]; lifts: number[] }
interface ActiveTurn { animations: Animation[] }

const DEG = Math.PI / 180;
const STRIDE_RESERVE = 1.06;
export const SPIDER_LEG_ARTICULATION: readonly SpiderLegDefinition[] = [
  { id: 'L1', group: 0, hip: { x: -5, y: -10 }, knee: { x: -8, y: -23 }, foot: { x: -9, y: -37 }, bend: -1 },
  { id: 'L2', group: 1, hip: { x: -7, y: -4 }, knee: { x: -20, y: -12 }, foot: { x: -36, y: -22 }, bend: -1 },
  { id: 'L3', group: 0, hip: { x: -7, y: 5 }, knee: { x: -20, y: 12 }, foot: { x: -34, y: 17 }, bend: -1 },
  { id: 'L4', group: 1, hip: { x: -7, y: 11 }, knee: { x: -12, y: 24 }, foot: { x: -16, y: 37 }, bend: 1 },
  { id: 'R1', group: 1, hip: { x: 5, y: -10 }, knee: { x: 8, y: -23 }, foot: { x: 9, y: -37 }, bend: 1 },
  { id: 'R2', group: 0, hip: { x: 7, y: -4 }, knee: { x: 20, y: -12 }, foot: { x: 36, y: -22 }, bend: 1 },
  { id: 'R3', group: 1, hip: { x: 7, y: 5 }, knee: { x: 20, y: 12 }, foot: { x: 34, y: 17 }, bend: 1 },
  { id: 'R4', group: 0, hip: { x: 7, y: 11 }, knee: { x: 12, y: 24 }, foot: { x: 16, y: 37 }, bend: -1 },
];
const LEG_DEFINITIONS = SPIDER_LEG_ARTICULATION;
const ROOT_SELECTOR = '.magic-spider-rig';
const activeTurns = new WeakMap<SVGElement, ActiveTurn>();

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const rotatePoint = (p: Point, deg: number): Point => {
  const r = deg * DEG;
  return { x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r) };
};
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const translate = (p: Point) => `translate(${p.x.toFixed(3)}px, ${p.y.toFixed(3)}px)`;
const rotate = (deg: number) => `rotate(${deg.toFixed(3)}deg)`;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Analytic two-link IK; the knee selects the natural outward bend per leg. */
function solveIK(hip: Point, foot: Point, l1: number, l2: number, bend: -1 | 1) {
  let dx = foot.x - hip.x;
  let dy = foot.y - hip.y;
  let d = Math.hypot(dx, dy);
  const minReach = Math.abs(l1 - l2) + 0.001;
  const maxReach = l1 + l2 - 0.001;
  if (d < 0.001) { dx = 0.001; dy = 0; d = 0.001; }
  const reach = clamp(d, minReach, maxReach);
  const ux = dx / d;
  const uy = dy / d;
  const along = (l1 * l1 + reach * reach - l2 * l2) / (2 * reach);
  const across = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  const knee = { x: hip.x + ux * along - uy * across, y: hip.y + uy * along + ux * across };
  return {
    hipDeg: Math.atan2(knee.y - hip.y, knee.x - hip.x) / DEG,
    kneeDeg: Math.atan2(foot.y - knee.y, foot.x - knee.x) / DEG,
  };
}

export function getSpiderLegSegmentLengths(leg: SpiderLegDefinition) {
  return {
    femur: distance(leg.hip, leg.knee) * STRIDE_RESERVE,
    tibia: distance(leg.knee, leg.foot) * STRIDE_RESERVE,
  };
}

export function getSpiderLegRestAngles(leg: SpiderLegDefinition) {
  const lengths = getSpiderLegSegmentLengths(leg);
  return solveIK(leg.hip, leg.foot, lengths.femur, lengths.tibia, leg.bend);
}

function makeTurnPoses(amount: number, sign: 1 | -1): Pose[] {
  const frames: Pose[] = [{ angle: 0, time: 0, feet: LEG_DEFINITIONS.map(l => l.foot), lifts: Array(8).fill(0) }];
  const feet = LEG_DEFINITIONS.map(l => ({ ...l.foot }));
  let elapsed = 0;
  let current = 0;
  // Each tetrapod gets a 15° opportunity; alternating every phase caps the
  // planted-foot drift to 30° even during a full-body inspection turn.
  const phaseSize = 15;
  while (current < amount - 1e-6) {
    const end = Math.min(amount, current + phaseSize);
    const activeGroup = (Math.round(current / phaseSize) % 2) as 0 | 1;
    const steps = Math.max(1, Math.ceil((end - current) / 3));
    const startingFeet = feet.map(p => ({ ...p }));
    const landingFeet = LEG_DEFINITIONS.map(l => rotatePoint(l.foot, sign * end));
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const eased = smooth(clamp((t - 0.12) / 0.76, 0, 1));
      const angle = current + (end - current) * t;
      const nextFeet = feet.map((p, legIndex) => {
        const leg = LEG_DEFINITIONS[legIndex];
        return leg.group === activeGroup
          ? {
              x: startingFeet[legIndex].x + (landingFeet[legIndex].x - startingFeet[legIndex].x) * eased,
              y: startingFeet[legIndex].y + (landingFeet[legIndex].y - startingFeet[legIndex].y) * eased,
            }
          : p;
      });
      const lifts = LEG_DEFINITIONS.map(l => l.group === activeGroup ? Math.sin(Math.PI * t) : 0);
      elapsed += (end - current) / steps * 9.2;
      frames.push({ angle: sign * angle, time: elapsed, feet: nextFeet, lifts });
    }
    LEG_DEFINITIONS.forEach((leg, index) => {
      if (leg.group === activeGroup) feet[index] = landingFeet[index];
    });
    current = end;
    // Natural scanning pauses only on longer turns, not for a small glance.
    if (amount > 110 && current < amount - 1e-6 && Math.abs(current % 90) < 1e-6) {
      elapsed += 210;
      frames.push({ angle: sign * current, time: elapsed, feet: feet.map(p => ({ ...p })), lifts: Array(8).fill(0) });
    }
  }
  return frames;
}

function keyframesFor<T>(poses: readonly Pose[], sample: (pose: Pose) => T) {
  const duration = poses[poses.length - 1]?.time || 1;
  return poses.map(pose => ({ ...sample(pose), offset: pose.time / duration }));
}

function findLegParts(root: SVGElement, id: string) {
  const leg = root.querySelector<SVGGElement>(`[data-spider-leg="${id}"]`);
  if (!leg) return null;
  return {
    root: leg.querySelector<SVGGElement>('[data-spider-hip]'),
    femur: leg.querySelector<SVGGElement>('[data-spider-femur]'),
    knee: leg.querySelector<SVGGElement>('[data-spider-knee]'),
    tibia: leg.querySelector<SVGGElement>('[data-spider-tibia]'),
    toe: leg.querySelector<SVGGElement>('[data-spider-toe]'),
    contact: root.querySelector<SVGGElement>(`[data-spider-contact="${id}"]`),
  };
}

/**
 * Run a single inspection turn (0–360°). Feet remain fixed in board-space
 * throughout stance; only the alternating tetrapod currently taking a step
 * interpolates its planted target. Returns false if the root is unavailable.
 */
export function inspectMagicSpider(
  root: SVGElement | null,
  degrees: number,
  direction: SpiderTurnDirection = 'clockwise',
): boolean {
  if (!root || !root.isConnected || typeof root.animate !== 'function') return false;
  cancelMagicSpider(root);
  const amount = clamp(Number.isFinite(degrees) ? Math.abs(degrees) : 0, 0, 360);
  if (amount < 0.5 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  const sign: 1 | -1 = direction === 'clockwise' ? 1 : -1;
  const poses = makeTurnPoses(amount, sign);
  const duration = poses[poses.length - 1].time;
  const animations: Animation[] = [];
  const body = root.querySelector<SVGGElement>('[data-spider-body]');
  if (body) {
    const frames = keyframesFor(poses, pose => {
      const load = pose.lifts.reduce((sum, lift) => sum + lift, 0) / pose.lifts.length;
      const compress = load * 0.01;
      const settle = load * 0.8;
      return { transform: `translate(0px, ${settle.toFixed(3)}px) ${rotate(pose.angle)} scale(${(1 + compress).toFixed(4)}, ${(1 - compress * 1.2).toFixed(4)})` };
    });
    animations.push(body.animate(frames, { duration, easing: 'linear', fill: 'forwards' }));
  }
  const bodyContact = root.querySelector<SVGEllipseElement>('[data-spider-body-contact]');
  if (bodyContact) {
    const contactFrames = poses.map(pose => {
      const load = pose.lifts.reduce((sum, lift) => sum + lift, 0) / pose.lifts.length;
      return { transform: `scale(${(1 + load * 0.055).toFixed(4)})`, opacity: String(0.2 + load * 0.07), offset: pose.time / duration };
    });
    animations.push(bodyContact.animate(contactFrames, { duration, easing: 'linear', fill: 'forwards' }));
  }

  LEG_DEFINITIONS.forEach((leg, index) => {
    const parts = findLegParts(root, leg.id);
    if (!parts?.root || !parts.femur || !parts.knee || !parts.tibia || !parts.toe) return;
    const { femur: l1, tibia: l2 } = getSpiderLegSegmentLengths(leg);
    const legFrames = poses.map(pose => {
      const hip = rotatePoint(leg.hip, pose.angle);
      const { hipDeg, kneeDeg } = solveIK(hip, pose.feet[index], l1, l2, leg.bend);
      const toeScale = 1 - 0.24 * pose.lifts[index];
      return {
        hipTransform: translate(hip),
        femurTransform: rotate(hipDeg),
        kneeTransform: translate({ x: l1, y: 0 }),
        tibiaTransform: rotate(kneeDeg - hipDeg),
        toeTransform: `translate(${l2.toFixed(3)}px, 0px) scale(${toeScale.toFixed(3)})`,
        offset: pose.time / duration,
        shadowTransform: translate(pose.feet[index]),
        shadowOpacity: String(0.16 - 0.1 * pose.lifts[index]),
      };
    });
    const anim = (element: Element, property: string, read: (f: typeof legFrames[number]) => string) =>
      animations.push((element as SVGElement).animate(legFrames.map(f => ({ [property]: read(f), offset: f.offset })), {
        duration, easing: 'linear', fill: 'forwards',
      }));
    anim(parts.root, 'transform', f => f.hipTransform);
    anim(parts.femur, 'transform', f => f.femurTransform);
    anim(parts.knee, 'transform', f => f.kneeTransform);
    anim(parts.tibia, 'transform', f => f.tibiaTransform);
    anim(parts.toe, 'transform', f => f.toeTransform);
    if (parts.contact) {
      anim(parts.contact, 'transform', f => f.shadowTransform);
      anim(parts.contact, 'opacity', f => f.shadowOpacity);
    }
  });
  const turn = { animations };
  activeTurns.set(root, turn);
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (activeTurns.get(root) !== turn) return;
    // Persist the final pose as SVG attributes before releasing WAAPI effects.
    animations.forEach(animation => animation.cancel());
    root.querySelector<SVGGElement>('[data-spider-body]')?.setAttribute('transform', rotate(sign * amount));
    LEG_DEFINITIONS.forEach((leg, index) => {
      const parts = findLegParts(root, leg.id);
      const pose = poses[poses.length - 1];
      if (!parts?.root || !parts.femur || !parts.knee || !parts.tibia || !parts.toe) return;
      const hip = rotatePoint(leg.hip, pose.angle);
      const { femur, tibia } = getSpiderLegSegmentLengths(leg);
      const solution = solveIK(hip, pose.feet[index], femur, tibia, leg.bend);
      parts.root.setAttribute('transform', translate(hip));
      parts.femur.setAttribute('transform', rotate(solution.hipDeg));
      parts.knee.setAttribute('transform', translate({ x: getSpiderLegSegmentLengths(leg).femur, y: 0 }));
      parts.tibia.setAttribute('transform', rotate(solution.kneeDeg - solution.hipDeg));
      parts.toe.setAttribute('transform', `translate(${getSpiderLegSegmentLengths(leg).tibia.toFixed(3)} 0)`);
      parts.contact?.setAttribute('transform', translate(pose.feet[index]));
      parts.contact?.setAttribute('opacity', '0.16');
    });
    activeTurns.delete(root);
  });
  return true;
}

/** Cancel an in-flight inspection and return the fixture/game piece to rest. */
export function cancelMagicSpider(root: SVGElement | null): void {
  if (!root) return;
  const turn = activeTurns.get(root);
  if (turn) {
    turn.animations.forEach(animation => animation.cancel());
    activeTurns.delete(root);
  }
  root.querySelector<SVGGElement>('[data-spider-body]')?.setAttribute('transform', 'rotate(0deg)');
  LEG_DEFINITIONS.forEach(leg => {
    const parts = findLegParts(root, leg.id);
    if (!parts) return;
    parts.root?.setAttribute('transform', translate(leg.hip));
    parts.femur?.setAttribute('transform', 'rotate(0deg)');
    parts.knee?.setAttribute('transform', `translate(${getSpiderLegSegmentLengths(leg).femur.toFixed(3)}px, 0px)`);
    parts.tibia?.setAttribute('transform', 'rotate(0deg)');
    parts.toe?.setAttribute('transform', `translate(${getSpiderLegSegmentLengths(leg).tibia.toFixed(3)}px, 0px) scale(1)`);
    parts.contact?.setAttribute('transform', translate(leg.foot));
    parts.contact?.setAttribute('opacity', '0.16');
  });
}

/** Fixture helper: locate the live spider without introducing a React ref API. */
export function getMagicSpiderRoot(from: ParentNode = document): SVGElement | null {
  return from.querySelector<SVGElement>(ROOT_SELECTOR);
}
