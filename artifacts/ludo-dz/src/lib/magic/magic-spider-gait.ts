/**
 * Multi-stride stepping gait for the articulated Magic Spider rig.
 *
 * Walking is physics, not a slideshow: each tetrapod group either LOCKS its
 * four feet to the board (stance — feet absolutely fixed while the body yaws
 * over them, knees visibly flexing under the load) or lifts, folds at the
 * knee, swings forward in a spatial arc and stamps down (swing — the plant
 * lands just before the stride hands off). Feet move only between their
 * planted spots; nothing ever slides while it is down.
 *
 * Pacing is deliberate and readable: one stride is 220ms of surge — 185ms of
 * push plus a 35ms weight-handoff freeze. The turn opens with a gather stride
 * (feet step while the body still faces its old heading — that first stance
 * locks the untouched rest spots with θ=0, so it is exact), then one rotation
 * stride per 28–36° band step: a 90° inspection turn is four clean distinct
 * steps. Never constant angular velocity: strides follow the surge profile,
 * and a short settle tail lets the last plant's impact fade to identity.
 * The whole plan is precomputed here as pure math before anything animates —
 * the component only hands frames to WAAPI (transform on the nested bone
 * groups), so there are no re-renders, no per-frame JS and 0% CPU at rest.
 *
 * IK model (precomputed, closed form; the yaw group is rotate(θ) about the
 * waist, so path point P renders to R_θ(P + pivot)):
 *   foot spot F (board) → path target D = R_{−θ}·F − pivot
 *   → 2-link circle-circle solve, knee on the leg's flexion side (branch
 *     nearest the previous knee so the fold never flips mid-turn)
 *   → femur rotate(β) about the hip;
 *     tibia translate(a) rotate(φ) about the knee with a = R_β(knee) − knee,
 *     keeping the tibia hinge pinned to the femur's knee end.
 *   Rest (θ=0, D=tip) solves to β=φ=a=0 — the plan's first frame is exact
 *   identity, so at rest the spider is the untouched original art.
 *   Every stance spot is reachability-searched across its whole θ window, so
 *   stance targets never hit the link limits and feet stay board-locked.
 */

import { SPIDER_LEG_BONES, type SpiderBoneName } from './magic-spider-bones';

export type SpiderTetrapod = 'A' | 'B';

/**
 * Alternating perimeter pairs (same pairing the rig always used): every other
 * leg around the body — no two adjacent legs ever swing together.
 */
export const SPIDER_TETRAPODS: Record<SpiderTetrapod, readonly SpiderBoneName[]> = {
  A: ['L1', 'R2', 'L3', 'R4'],
  B: ['L2', 'L4', 'R1', 'R3'],
};

/** Which tetrapod is planted during stride k (k=0 is the gather stride). */
export function spiderStanceGroup(stride: number): SpiderTetrapod {
  return stride % 2 === 0 ? 'A' : 'B';
}

/** Convenience excerpt of {@link spiderStanceGroup} for strides 0–4. */
export const SPIDER_STANCE_BY_STRIDE: Record<number, SpiderTetrapod> = {
  0: 'A',
  1: 'B',
  2: 'A',
  3: 'B',
  4: 'A',
};

export interface SpiderKeyframe {
  transform: string;
}

export interface SpiderTurnPlan {
  durationMs: number;
  yawFrames: SpiderKeyframe[];
  femurFrames: Record<SpiderBoneName, SpiderKeyframe[]>;
  tibiaFrames: Record<SpiderBoneName, SpiderKeyframe[]>;
  bodyFrames: SpiderKeyframe[];
}

export const SPIDER_STRIDE_MS = 220;
const STRIDE_PUSH_MS = 185;
const STRIDE_HANDOFF_MS = SPIDER_STRIDE_MS - STRIDE_PUSH_MS;
const PUSH_FRACTION = STRIDE_PUSH_MS / SPIDER_STRIDE_MS;
/** Swing foot stamps down at this fraction of the stride (before handoff). */
const PLANT_AT_PUSH_FRACTION = 0.96;
const PLANT_OFFSET_MS = PUSH_FRACTION * PLANT_AT_PUSH_FRACTION * SPIDER_STRIDE_MS;

/** Body mass lean toward the planted group (body path only — never the feet). */
const LEAN_LATERAL = 0.8;
const LEAN_AXIAL = 0.5;
const LEAN_BY_GROUP: Record<SpiderTetrapod, readonly [number, number]> = {
  A: [-LEAN_LATERAL, LEAN_AXIAL],
  B: [LEAN_LATERAL, LEAN_AXIAL],
};

/** Plant spot = mid-stance comfort pulled toward the hip, then reach-searched. */
const PLANT_MARGIN = 1.2;
/** Reach reserve every stance spot keeps below the link limits. */
const REACH_RESERVE = 0.05;
/** Swing arc: lateral bow away from the body + inward pull that folds the knee. */
const SWING_BOW = 3.0;
const SWING_PULL = 2.5;

/** Plant impact cue — body-path-only dip/lean so hips and feet stay pinned. */
const IMPACT_LATERAL = 2.4;
const IMPACT_REAR = 2.6;
const IMPACT_SCALE = 1.028;
const IMPACT_DECAY_MS = 110;
/** The last plant's decay must finish inside the plan: a short settle tail
 *  after the final stride lets the impact land and fade to exact identity. */
const TAIL_MS = IMPACT_DECAY_MS - (SPIDER_STRIDE_MS - PLANT_OFFSET_MS);

const PUSH_STEPS = 14;
const HANDOFF_STEPS = 4;
const SPOT_WINDOW_STEPS = 8;

type V2 = [number, number];

const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
const scale = (a: V2, k: number): V2 => [a[0] * k, a[1] * k];
const dot = (a: V2, b: V2): number => a[0] * b[0] + a[1] * b[1];
const len = (a: V2): number => Math.hypot(a[0], a[1]);
const dist = (a: V2, b: V2): number => len(sub(a, b));
const unit = (a: V2): V2 => {
  const l = len(a);
  return l < 1e-12 ? [0, 0] : scale(a, 1 / l);
};
const rot = (a: V2, deg: number): V2 => {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [a[0] * c - a[1] * s, a[0] * s + a[1] * c];
};
const lerp2 = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const surge = (progress: number, pushFraction: number): number => {
  const t = progress < pushFraction ? progress / pushFraction : 1;
  return 0.5 * (1 - Math.cos(Math.PI * t));
};
const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const smoothstep = (t: number): number => t * t * (3 - 2 * t);

const r3 = (v: number): number => {
  const x = Math.round(v * 1000) / 1000;
  return Object.is(x, -0) ? 0 : x;
};

const LEG_NAMES = Object.keys(SPIDER_LEG_BONES) as SpiderBoneName[];

/**
 * Rotation-stride count so every stride lands inside the 28–36° band (spec),
 * picking the candidate closest to the band and the smallest stride on a tie.
 * Verified: 35–36→1, 45→2, 65→2, 90→3, 100→3, 130→4, 180→5, 181→6, 315→9,
 * 360→10; negatives symmetric; 0 → 1. The plan adds one gather stride.
 */
export function spiderStrideCount(totalDegrees: number): number {
  const m = Math.abs(totalDegrees);
  if (m < 30) return 1;
  const base = Math.max(1, Math.ceil(m / 36));
  const candidates = [base];
  if (base > 1) candidates.push(base - 1);
  if (m >= 45) candidates.push(2);
  let best = 1;
  let bestErr = Number.POSITIVE_INFINITY;
  for (const n of new Set(candidates)) {
    const stride = m / n;
    const err = stride < 28 ? 28 - stride : stride > 36 ? stride - 36 : 0;
    if (err < bestErr || (err === bestErr && n < best)) {
      bestErr = err;
      best = n;
    }
  }
  return Math.min(12, best);
}

interface LegState {
  leg: SpiderBoneName;
  pivot: V2;
  tipOffset: V2;
  l1: number;
  l2: number;
  knee0: V2;
  prevKnee: V2;
  prevBeta: number | null;
  prevPhi: number | null;
  rest: V2;
  /** [stride] plant spots; index 0 = rest, 1..T-1 = stance, T = last plant. */
  spots: V2[];
}

/**
 * Foot spots: stride 0 stance keeps the untouched rest spots (θ frozen at 0
 * there, so they are reachable exactly); every later spot is mid-stance
 * comfort pulled toward the hip and then reachability-searched across its
 * whole θ window so |D| never touches the link limits.
 */
function buildFootSpots(strideCount: number, deltaDeg: number): V2[][] {
  const rest: V2[] = [];
  const spots: V2[][] = [];
  LEG_NAMES.forEach((name) => {
    const bone = SPIDER_LEG_BONES[name];
    const pivot = bone.pivot as V2;
    const tipOffset = add(bone.tip as V2, pivot);
    rest.push(tipOffset);
    const list: V2[] = [tipOffset];
    const dMax = bone.femurLength + bone.tibiaLength - REACH_RESERVE;
    for (let s = 1; s <= strideCount; s += 1) {
      // Stance window for stride s: θ from (s−1)·Δ to s·Δ (stride 0 never
      // rotates); the last index (the final swing's plant) only ever meets
      // θ = total, a single-point window.
      const thetaLo = deltaDeg * (s - 1);
      const thetaHi = s < strideCount ? deltaDeg * s : thetaLo;
      const thetaMid = (thetaLo + thetaHi) / 2;
      const contactMid = rot(tipOffset, thetaMid);
      const hipMid = rot(pivot, thetaMid);
      const reach = sub(contactMid, hipMid);
      let comfortable = Math.max(4, len(reach) - PLANT_MARGIN);
      const candidate = (comfort: number): V2 =>
        add(hipMid, scale(unit(reach), comfort));
      // Reach search: shrink until every window sample clears the links.
      for (let guard = 0; guard < 64; guard += 1) {
        const F = candidate(comfortable);
        let worst = 0;
        const steps = thetaHi > thetaLo ? SPOT_WINDOW_STEPS : 1;
        for (let k = 0; k <= steps; k += 1) {
          const theta = thetaLo + ((thetaHi - thetaLo) * k) / steps;
          const D = sub(rot(F, -theta), pivot);
          worst = Math.max(worst, len(D));
        }
        if (worst <= dMax) break;
        comfortable = Math.max(4, comfortable - (worst - dMax) - 0.01);
      }
      list.push(candidate(comfortable));
    }
    spots.push(list);
  });
  return spots;
}

interface Sample {
  t: number;
  thetaDeg: number;
}

function strideStateAt(t: number, strideCount: number): { s: number; frac: number } {
  const s = Math.min(Math.floor(t / SPIDER_STRIDE_MS), strideCount - 1);
  return { s, frac: (t - s * SPIDER_STRIDE_MS) / SPIDER_STRIDE_MS };
}

function thetaAt(t: number, strideCount: number, deltaDeg: number): number {
  const { s, frac } = strideStateAt(t, strideCount);
  if (s === 0) return 0; // gather stride: the body still faces its old heading
  return deltaDeg * ((s - 1) + surge(frac, PUSH_FRACTION));
}

function leanAt(t: number, strideCount: number): V2 {
  const { s, frac } = strideStateAt(t, strideCount);
  const prev: V2 = s === 0 ? [0, 0] : (LEAN_BY_GROUP[spiderStanceGroup(s - 1)] as V2);
  const current = lerp2(prev, LEAN_BY_GROUP[spiderStanceGroup(s)] as V2, surge(frac, PUSH_FRACTION));
  if (s === strideCount - 1 && frac > PUSH_FRACTION) {
    // Final handoff: ease the lean back to centre so the plan's last frame
    // is translate(0 0).
    const settle = smoothstep(Math.min(1, (frac - PUSH_FRACTION) / (1 - PUSH_FRACTION)));
    return lerp2(current, [0, 0], settle);
  }
  return current;
}

/** Builds the complete precomputed turn plan (pure math, no side effects). */
export function buildSpiderTurnPlan(totalDegrees: number): SpiderTurnPlan {
  const rotationStrides = spiderStrideCount(totalDegrees);
  const strideCount = rotationStrides + 1; // +1 gather stride
  const deltaDeg = totalDegrees / rotationStrides;
  const durationMs = strideCount * SPIDER_STRIDE_MS + TAIL_MS;

  // ── Timeline: surge samples per stride + exact plant instants + tail ──────
  const samples: Sample[] = [];
  const plantTimes: number[] = [];
  for (let s = 0; s < strideCount; s += 1) {
    const base = s * SPIDER_STRIDE_MS;
    for (let j = s === 0 ? 0 : 1; j <= PUSH_STEPS; j += 1) {
      samples.push({ t: base + (j / PUSH_STEPS) * STRIDE_PUSH_MS, thetaDeg: 0 });
    }
    const last = s === strideCount - 1;
    for (let j = 1; j <= (last ? HANDOFF_STEPS : HANDOFF_STEPS - 1); j += 1) {
      samples.push({
        t: base + STRIDE_PUSH_MS + (j / HANDOFF_STEPS) * STRIDE_HANDOFF_MS,
        thetaDeg: 0,
      });
    }
    // Swing feet stamp down just before the handoff — sample the exact plant
    // instant so the impact cue peaks on a keyframe.
    const plantT = s * SPIDER_STRIDE_MS + PLANT_OFFSET_MS;
    plantTimes.push(plantT);
    samples.push({ t: plantT, thetaDeg: 0 });
  }
  // Settle tail: the final plant's impact decays to exact identity here.
  const turnEnd = strideCount * SPIDER_STRIDE_MS;
  for (let j = 1; j <= 3; j += 1) {
    samples.push({ t: turnEnd + (TAIL_MS * j) / 3, thetaDeg: 0 });
  }
  samples.sort((a, b) => a.t - b.t);
  for (const sample of samples) {
    sample.thetaDeg = thetaAt(sample.t, strideCount, deltaDeg);
  }

  const spotsAll = buildFootSpots(strideCount, deltaDeg);
  const legs: LegState[] = LEG_NAMES.map((name, i) => {
    const bone = SPIDER_LEG_BONES[name];
    return {
      leg: name,
      pivot: bone.pivot as V2,
      tipOffset: add(bone.tip as V2, bone.pivot as V2),
      l1: bone.femurLength,
      l2: bone.tibiaLength,
      knee0: bone.knee as V2,
      prevKnee: [...(bone.knee as V2)] as V2,
      prevBeta: null,
      prevPhi: null,
      rest: spotsAll[i][0],
      spots: spotsAll[i],
    };
  });

  const inGroup = (group: SpiderTetrapod, leg: SpiderBoneName): boolean =>
    SPIDER_TETRAPODS[group].includes(leg);

  const footAt = (leg: LegState, t: number, thetaDeg: number): V2 => {
    const { s, frac } = strideStateAt(t, strideCount);
    const group = spiderStanceGroup(s);
    if (inGroup(group, leg.leg)) return s === 0 ? leg.rest : leg.spots[s];

    // Swing: board lerp + outward lateral bow + inward pull (knee folds), then
    // the foot stamps into its plant spot and holds through the handoff.
    const e = easeOutCubic(Math.min(1, frac / (PUSH_FRACTION * PLANT_AT_PUSH_FRACTION)));
    const a = s === 0 ? leg.rest : leg.spots[s - 1];
    const b = leg.spots[s + 1];
    const base = lerp2(a, b, e);
    const bow = Math.sin(Math.PI * e);
    if (bow < 1e-9) return base;
    const chord = sub(b, a);
    let perp = unit([-chord[1], chord[0]]) as V2;
    const midF = lerp2(a, b, 0.5);
    const midTheta = deltaDeg * (s - 0.5);
    const hipMid = rot(leg.pivot, s === 0 ? 0 : midTheta);
    if (dot(perp, sub(midF, hipMid)) < 0) perp = scale(perp, -1);
    const hipNow = rot(leg.pivot, thetaDeg);
    const pull = scale(unit(sub(hipNow, base)), SWING_PULL * bow);
    return add(add(base, scale(perp, SWING_BOW * bow)), pull);
  };

  // ── Bake frames ───────────────────────────────────────────────────────────
  const yawFrames: SpiderKeyframe[] = [];
  const bodyFrames: SpiderKeyframe[] = [];
  const femurFrames = {} as Record<SpiderBoneName, SpiderKeyframe[]>;
  const tibiaFrames = {} as Record<SpiderBoneName, SpiderKeyframe[]>;
  for (const name of LEG_NAMES) {
    femurFrames[name] = [];
    tibiaFrames[name] = [];
  }

  for (const sample of samples) {
    yawFrames.push({ transform: `rotate(${r3(sample.thetaDeg)}deg)` });

    // Body path only: sustained mass lean onto the planted group + the plant
    // impact cue (hips stay put, so the IK targets and feet stay pinned).
    const lean = leanAt(sample.t, strideCount);
    let lat = lean[0];
    let rear = lean[1];
    let bump = 0;
    for (let s = 0; s < plantTimes.length; s += 1) {
      const u = (sample.t - plantTimes[s]) / IMPACT_DECAY_MS;
      if (u < 0 || u > 1) continue;
      const env = (1 - u) ** 2;
      const landed = spiderStanceGroup(s + 1);
      lat += (landed === 'A' ? -IMPACT_LATERAL : IMPACT_LATERAL) * env;
      rear += IMPACT_REAR * env;
      bump += (IMPACT_SCALE - 1) * env;
    }
    bodyFrames.push({
      transform: `translate(${r3(lat)}px ${r3(rear)}px) scale(${r3(1 + bump)})`,
    });

    for (const leg of legs) {
      const F = footAt(leg, sample.t, sample.thetaDeg);
      const D = sub(rot(F, -sample.thetaDeg), leg.pivot);

      // 2-link IK with reach clamping: stance spots are reach-searched so the
      // clamp never engages there; only transient swing arcs may graze it.
      let d = len(D);
      const dMax = leg.l1 + leg.l2;
      const dMin = Math.abs(leg.l1 - leg.l2) + 0.5;
      let target = D;
      if (d > dMax) {
        target = scale(D, dMax / d);
        d = dMax;
      } else if (d < dMin) {
        target = scale(D, dMin / Math.max(d, 1e-9));
        d = dMin;
      }

      const a1 = (leg.l1 * leg.l1 - leg.l2 * leg.l2 + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, leg.l1 * leg.l1 - a1 * a1));
      const ux = target[0] / d;
      const uy = target[1] / d;
      const bx = a1 * ux;
      const by = a1 * uy;
      const n1: V2 = [bx - h * uy, by + h * ux];
      const n2: V2 = [bx + h * uy, by - h * ux];
      const knee = dist(n1, leg.prevKnee) <= dist(n2, leg.prevKnee) ? n1 : n2;
      leg.prevKnee = knee;

      const kneeAngle0 = Math.atan2(leg.knee0[1], leg.knee0[0]);
      let beta = (Math.atan2(knee[1], knee[0]) - kneeAngle0) * (180 / Math.PI);
      const a = sub(knee, leg.knee0);
      const distal = sub(target, knee);
      const restDistal = sub(leg.tipOffset, add(leg.pivot, leg.knee0));
      let phi =
        (Math.atan2(distal[1], distal[0]) - Math.atan2(restDistal[1], restDistal[0])) *
        (180 / Math.PI);

      // Unwrap across ±180° so WAAPI interpolates the short way (never a
      // windmill spin), and snap float-noise rest solutions to exact identity.
      if (leg.prevBeta !== null) {
        const db = (((beta - leg.prevBeta + 180) % 360) + 360) % 360 - 180;
        const dp = (((phi - leg.prevPhi! + 180) % 360) + 360) % 360 - 180;
        beta = leg.prevBeta + db;
        phi = leg.prevPhi! + dp;
      }
      if (Math.abs(beta) < 0.02 && Math.abs(phi) < 0.02 && len(a) < 0.02) {
        beta = 0;
        phi = 0;
        a[0] = 0;
        a[1] = 0;
      }
      leg.prevBeta = beta;
      leg.prevPhi = phi;

      femurFrames[leg.leg].push({ transform: `rotate(${r3(beta)}deg)` });
      tibiaFrames[leg.leg].push({
        transform: `translate(${r3(a[0])}px ${r3(a[1])}px) rotate(${r3(phi)}deg)`,
      });
    }
  }

  return {
    durationMs,
    yawFrames,
    femurFrames,
    tibiaFrames,
    bodyFrames,
  };
}
