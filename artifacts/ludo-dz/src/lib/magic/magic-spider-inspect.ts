import {
  SPIDER_INSPECT_CONFIG,
  SPIDER_LEG_RIG,
  SPIDER_PATH_SPAN,
  SPIDER_SPAN_CELLS,
  type SpiderLegGroup,
} from './magic-spider-config';

const { PI, abs, acos, atan2, ceil, cos, exp, hypot, max, min, round, sin } = Math;
const TAU = 2 * PI;
const DEG = PI / 180;
const RAD = 180 / PI;

export const SPIDER_UNITS_PER_CELL = SPIDER_PATH_SPAN / SPIDER_SPAN_CELLS;

const {
  stepMs: BASE_STEP_MS,
  maxStepMs: MAX_STEP_MS,
  holdMs: HOLD_MS,
  settleMs: SETTLE_MS,
  minDurationMs: MIN_DURATION_MS,
  maxStepDeg: MAX_STEP_DEG,
  minSteps: MIN_STEPS,
  stepPhases: STEP_PHASES,
  settleSamples: SETTLE_SAMPLES,
  liftScale: LIFT_SCALE,
  liftTuck: LIFT_TUCK,
  pressScale: PRESS_SCALE,
  pressFrac: PRESS_FRAC,
  yawEase: YAW_EASE,
  swingEase: SWING_EASE,
  swayCells: SWAY_CELLS,
  sinkScale: SINK_SCALE,
  overshootDeg: OVERSHOOT_DEG,
  overshootRampDeg: OVERSHOOT_RAMP,
  overshootDecay: OVERSHOOT_DECAY,
  overshootNorm: OVERSHOOT_NORM,
  settleSink: SETTLE_SINK,
  frontFlareDeg: FRONT_FLARE_DEG,
  flareStartDeg: FLARE_START,
  flareSpanDeg: FLARE_SPAN,
  maxReach: MAX_REACH,
} = SPIDER_INSPECT_CONFIG;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a: number): number => {
  const r = (a + PI) % TAU;
  return (r < 0 ? r + TAU : r) - PI;
};
const ease = (u: number, p: number): number =>
  u < 0.5 ? (2 * u) ** p * 0.5 : 1 - (2 - 2 * u) ** p * 0.5;
const rn = (v: number, s: number): number => round(v * s) / s;

/** `[group, rx, ry, l1, l2, a1, b0, bendSign, restX, restY, restR, restAng, flareSign]` */
type LegEntry = readonly [
  SpiderLegGroup, number, number, number, number, number, number,
  number, number, number, number, number, number,
];
/** `[u, yawU, load, moveU, swingScale, tuck]` */
type StepSample = readonly [number, number, number, number, number, number];
/** `[u, yawEnv, sink]` */
type SettleSample = readonly [number, number, number];

// ─── Precomputed gait table (built once from SPIDER_LEG_RIG + config) ───────
const groupSums: [[number, number], [number, number]] = [[0, 0], [0, 0]];

const LEG_TABLE: readonly LegEntry[] = SPIDER_LEG_RIG.map(([name, group, [rx, ry], [kx, ky], [tx, ty]]) => {
  const l1 = hypot(kx, ky);
  const l2 = hypot(tx, ty);
  const a1 = atan2(ky, kx);
  const b0 = wrap(atan2(ty, tx) - a1);
  const wx = rx + kx + tx;
  const wy = ry + ky + ty;
  groupSums[group][0] += wx;
  groupSums[group][1] += wy;
  return [
    group, rx, ry, l1, l2, a1, b0, b0 >= 0 ? 1 : -1,
    wx, wy, hypot(wx, wy), atan2(wy, wx), name === 'L1' ? -1 : name === 'R1' ? 1 : 0,
  ];
});

const SWAY_DIR = groupSums.map(([sx, sy]) => {
  const len = hypot(sx, sy) || 1;
  return [sx / len, sy / len] as const;
});

const STEP_CURVE: readonly StepSample[] = STEP_PHASES.map((u) => {
  const yawU = ease(u, YAW_EASE);
  if (u <= PRESS_FRAC) {
    const v = u / PRESS_FRAC;
    const arc = sin(PI * v);
    return [u, yawU, arc * arc, ease(v, SWING_EASE), 1 + (LIFT_SCALE - 1) * arc, LIFT_TUCK * arc];
  }
  const v = (u - PRESS_FRAC) / (1 - PRESS_FRAC);
  return [u, yawU, 0, 1, 1 - (1 - PRESS_SCALE) * sin(PI * v), 0];
});

const SETTLE_CURVE: readonly SettleSample[] = Array.from({ length: SETTLE_SAMPLES }, (_, i) => {
  const u = (i + 1) / SETTLE_SAMPLES;
  return [u, (sin(TAU * u) * exp(-OVERSHOOT_DECAY * u)) / OVERSHOOT_NORM, SETTLE_SINK * sin(PI * u) * exp(-2 * u)];
});

const bodyTf = (bx: number, by: number, yaw: number, bs: number): string =>
  `translate(${rn(bx, 100)}px,${rn(by, 100)}px) rotate(${rn(yaw, 100)}deg) scale(${rn(bs, 1000)})`;
const proxTf = (p: number, s: number): string => `rotate(${rn(p, 100)}deg) scale(${rn(s, 1000)})`;
const distTf = (d: number): string => `rotate(${rn(d, 100)}deg)`;

export interface SpiderInspectionPlan {
  readonly durationMs: number;
  readonly body: Keyframe[];
  readonly prox: Keyframe[][];
  readonly dist: Keyframe[][];
}

/**
 * Build synchronized WAAPI keyframes for an in-place turn of `degrees`
 * (0 < degrees <= 360) in `dir` (+1 CW, -1 CCW) with an alternating tetrapod
 * gait, 2-link IK for planted feet, lift/press arcs, load-transfer sway/sink,
 * holds between groups, and a damped-overshoot settle.
 */
export function buildSpiderInspection(degrees: number, dir: 1 | -1): SpiderInspectionPlan {
  const steps = max(MIN_STEPS, ceil(degrees / MAX_STEP_DEG) + 1);
  const delta = degrees / (steps - 1);
  const stepMs = clamp(ceil((MIN_DURATION_MS - (steps - 1) * HOLD_MS - SETTLE_MS) / steps), BASE_STEP_MS, MAX_STEP_MS);
  const durationMs = steps * stepMs + (steps - 1) * HOLD_MS + SETTLE_MS;
  const firstSwing: SpiderLegGroup = dir > 0 ? 1 : 0;
  const flareDeg = FRONT_FLARE_DEG * clamp((delta - FLARE_START) / FLARE_SPAN, 0, 1);
  const swayMax = SWAY_CELLS * SPIDER_UNITS_PER_CELL;
  const overshoot = OVERSHOOT_DEG * min(1, degrees / OVERSHOOT_RAMP);
  const finalYaw = dir * degrees;

  const body: Keyframe[] = [{ offset: 0, transform: bodyTf(0, 0, 0, 1) }];
  const prox: Keyframe[][] = LEG_TABLE.map(() => [{ offset: 0, transform: proxTf(0, 1) }]);
  const dist: Keyframe[][] = LEG_TABLE.map(() => [{ offset: 0, transform: distTf(0) }]);

  const footX = LEG_TABLE.map((l) => l[8]);
  const footY = LEG_TABLE.map((l) => l[9]);
  const sx: number[] = [];
  const sy: number[] = [];
  const sa: number[] = [];
  const da: number[] = [];
  const sr: number[] = [];
  const ex: number[] = [];
  const ey: number[] = [];

  const push = (t: number, bx: number, by: number, yaw: number, bs: number, swing: number, swScale: number) => {
    const offset = rn(t / durationMs, 1e5);
    const cy = cos(yaw * DEG);
    const syw = sin(yaw * DEG);
    body.push({ offset, transform: bodyTf(bx, by, yaw, bs) });
    for (let i = 0; i < 8; i++) {
      const [grp, rx, ry, l1, l2, a1, b0, sign] = LEG_TABLE[i];
      const dx0 = (sx[i] - bx) / bs;
      const dy0 = (sy[i] - by) / bs;
      const vx = dx0 * cy + dy0 * syw - rx;
      const vy = -dx0 * syw + dy0 * cy - ry;
      const d = hypot(vx, vy);
      const mr = (l1 + l2) * MAX_REACH;
      const str = d > mr ? d / mr : 1;
      const de = max(abs(l1 - l2) + 0.5, d / str);
      const l12 = l1 * l1;
      const l22 = l2 * l2;
      const de2 = de * de;
      const q1 = acos(clamp((l12 + de2 - l22) / (2 * l1 * de), -1, 1));
      const bend = sign * (PI - acos(clamp((l12 + l22 - de2) / (2 * l1 * l2), -1, 1)));
      prox[i].push({ offset, transform: proxTf(wrap(atan2(vy, vx) - sign * q1 - a1) * RAD, grp === swing ? str * swScale : str) });
      dist[i].push({ offset, transform: distTf(wrap(bend - b0) * RAD) });
    }
  };

  let curYaw = 0;
  let tCur = 0;
  const lastSample = STEP_CURVE.length - 1;

  for (let s = 0; s < steps; s++) {
    const isLast = s === steps - 1;
    const swing = firstSwing ^ (s & 1);
    const [sdx, sdy] = SWAY_DIR[swing ^ 1];
    const yawInc = (!s || isLast ? delta * 0.5 : delta) * dir;
    const yawEnd = curYaw + yawInc;
    const targetYaw = isLast ? finalYaw : min(degrees, abs(yawEnd) + delta * 0.5) * dir;
    const flare = s >= steps - 2 ? 0 : flareDeg;

    for (let i = 0; i < 8; i++) {
      const l = LEG_TABLE[i];
      if (l[0] === swing) {
        const a0 = atan2(footY[i], footX[i]);
        const a1 = l[11] + (targetYaw + l[12] * flare) * DEG;
        sa[i] = a0;
        da[i] = wrap(a1 - a0);
        sr[i] = hypot(footX[i], footY[i]);
        ex[i] = cos(a1) * l[10];
        ey[i] = sin(a1) * l[10];
      } else {
        sx[i] = footX[i];
        sy[i] = footY[i];
      }
    }

    for (let k = 0; k <= lastSample; k++) {
      const [u, yawU, load, moveU, swScale, tuck] = STEP_CURVE[k];
      const yaw = curYaw + yawInc * yawU;
      const cy = cos(yaw * DEG);
      const syw = sin(yaw * DEG);
      const mag = swayMax * load;
      for (let i = 0; i < 8; i++) {
        const l = LEG_TABLE[i];
        if (l[0] === swing) {
          if (moveU < 1) {
            const a = sa[i] + da[i] * moveU;
            const r = (sr[i] + (l[10] - sr[i]) * moveU) * (1 - tuck);
            sx[i] = cos(a) * r;
            sy[i] = sin(a) * r;
          } else {
            sx[i] = ex[i];
            sy[i] = ey[i];
          }
        }
      }
      push(tCur + u * stepMs, (sdx * cy - sdy * syw) * mag, (sdx * syw + sdy * cy) * mag, yaw, 1 - (1 - SINK_SCALE) * load, k < lastSample ? swing : -1, swScale);
    }

    for (let i = 0; i < 8; i++) {
      if (LEG_TABLE[i][0] === swing) {
        footX[i] = ex[i];
        footY[i] = ey[i];
      }
      sx[i] = footX[i];
      sy[i] = footY[i];
    }
    curYaw = yawEnd;
    tCur += stepMs;
    if (!isLast) push((tCur += HOLD_MS), 0, 0, curYaw, 1, -1, 1);
  }

  for (let k = 0; k < SETTLE_CURVE.length - 1; k++) {
    const [u, env, sink] = SETTLE_CURVE[k];
    push(tCur + u * SETTLE_MS, 0, 0, finalYaw + dir * overshoot * env, 1 - sink, -1, 1);
  }
  body.push({ offset: 1, transform: bodyTf(0, 0, finalYaw, 1) });
  for (let i = 0; i < 8; i++) {
    prox[i].push({ offset: 1, transform: proxTf(0, 1) });
    dist[i].push({ offset: 1, transform: distTf(0) });
  }

  return { durationMs, body, prox, dist };
}
