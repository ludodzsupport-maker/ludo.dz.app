// ─── Spider silk shot — overlay layer (Magic Mode, visual only) ──────────────
//
// One shot = one mounted overlay: the acting Spider at S = 2.8 weaves a silk
// ball at its mouth, coils, lifts, launches the ball vertically from the exact
// rendered release point, and the ball arcs to the target pawn's head-top,
// where it compresses and opens into the silk net that wraps the pawn (the net
// itself is mounted on the pawn — see MagicSilkNet). Nothing here reads or
// writes game rules, turns, dice or RNG — it is a pure presentation of the
// baked channels in lib/magic/magic-spider-silk.ts.
//
// Performance contract (enforced structurally):
//   • every moving value is a WAAPI animation started once at mount from the
//     baked channels — zero JavaScript per frame, zero React re-renders per
//     frame;
//   • only `transform` and `opacity` are animated; no filters, no raster
//     assets, no per-frame attribute writes;
//   • the overlay is mounted only while a shot is alive and is dropped
//     completely afterwards (no node, animation, timer or <style> left behind);
//   • prefers-reduced-motion: no actor, no flight — the ball simply fades in on
//     the target head and out again (≤ 600 ms in total).
//
// Geometry contract (each line verified in a real browser against the model):
//   • the stage is one board-unit SVG (viewBox 0 0 15 15), the board's own
//     coordinate space, with `overflow: visible` so the ball may leave the
//     board's top edge (D2);
//   • the actor is a nested <svg x={col} y={row} width="1" height="1"
//     viewBox="0 0 100 100"> — the same mounting the resting marker uses — so
//     every inner group's `transform-box: view-box; transform-origin: Xpx Ypx`
//     resolves in the actor's own 100-unit art space;
//   • the held ball lives in the ACTOR frame as a sibling of the body group
//     (its baked channel already folds in the head and body frames), and the
//     flight ball lives in the STAGE frame in board cells. `silkBallWorld`
//     mirrors both chains exactly, so flight frame 0 is the rendered release
//     point by construction (D6);
//   • the actor's first and last frames are the identity at S = 1 — the exact
//     resting-marker art on the marker cell — so the hand-off in (marker
//     hidden while the overlay is mounted) and out (overlay unmounted, marker
//     back) is pixel-aligned in both directions, with no fade.

import { memo, useLayoutEffect, useRef } from 'react';
import {
  SILK_ABD,
  SILK_ACTOR_MS,
  SILK_BALL,
  SILK_BODY,
  SILK_FLIGHT,
  SILK_HEAD,
  SILK_LEG_BOT,
  SILK_LEG_TOP,
  SILK_PALP,
  SILK_ROOT,
  silkSample,
  SILK_T,
  silkBallRadiusAt,
  silkBallWorld,
  silkBuildFlight,
  silkFlightPos,
  silkImpactAt,
  type SilkChannel,
} from '../../lib/magic/magic-spider-silk';
import {
  cancelMagicSilkSfx,
  playMagicSilkImpact,
  playMagicSilkLaunch,
  playMagicSilkWeave,
} from '../../lib/sound-manager';
import {
  SpiderAlertMark,
  spiderAlertFacingAngle,
  spiderAlertMarkTransform,
  SPIDER_ALERT_BODY_SCALE,
  SPIDER_ALERT_LEG_DEG,
  type SpiderAlertSide,
} from './MagicSpider';

/** Whole mounted lifetime under reduced motion (fade in, hold, fade out). */
export const MAGIC_SILK_REDUCED_MS = 600;
const REDUCED_IN_MS = 220;
const REDUCED_HOLD_MS = 160;

/**
 * Ceiling for the arc's top edge, in board-relative cells (negative = above
 * the board's top edge). D2 allows the ball to leave the board by ≈ 1 cell.
 */
export const SILK_MIN_TOP_REL = -1;

/** Flight keyframe stop count — 32 stops keep the chord error ≤ 0.043 cell. */
const FLIGHT_STOPS = 32;

/**
 * Alert-pose blend window, ms. The resting marker can be showing its alert
 * pose (body turned toward a watched detection cell, front legs raised) at the
 * instant the actor takes over, and must show that same pose again at the
 * instant the actor hands back. These windows interpolate the pose in at the
 * start and out at the end so both hand-offs are pose-exact and snap-free.
 */
const POSE_IN_MS = 90;
const POSE_OUT_START = SILK_ACTOR_MS - 90;

/** Baked ball spin at the release frame (deg) and the extra spin gained in flight. */
const FLIGHT_SPIN_START = silkSample(SILK_BALL, SILK_T.release)[2];
const FLIGHT_SPIN_EXTRA = -360;

/** How long the target-head squash-and-fade puff plays after contact (D7). */
const IMPACT_MS = SILK_FLIGHT.IMPACT_MS;

/**
 * Silk audio peak offsets inside their offline WAVs (see
 * tools/audio/magic-spider-silk): the launch release transient peaks 180 ms
 * into its file and the impact contact apex 12 ms into its file. Scheduling
 * subtracts these so both transients land on the exact animation instants
 * (SILK_T.release and flightEnd) on the shared audio clock.
 */
const SILK_SFX_LAUNCH_PEAK_MS = 180;
const SILK_SFX_IMPACT_PEAK_MS = 12;

/**
 * The overlay's entire static look. Injected as one <style> element only while
 * the overlay is mounted, so a resting board carries nothing from this feature.
 * Transform origins are art units of the actor's own 100-unit frame.
 */
export const MAGIC_SPIDER_SILK_CSS = `
.silk-overlay {
  position: absolute;
  inset: 0;
  width: auto;
  height: auto;
  margin: 0;
  padding: 0;
  flex: none;
  pointer-events: none;
  z-index: 6;
  overflow: visible;
  contain: layout style;
}
.silk-stage {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.silk-root,
.silk-body,
.silk-head,
.silk-abdomen,
.silk-palp,
.silk-hip,
.silk-knee,
.silk-ankle,
.silk-mark,
.silk-ball-hold,
.silk-fly,
.silk-shadow {
  transform-box: view-box;
}
.silk-root { transform-origin: 50px 50px; }
.silk-body { transform-origin: 48px 50px; }
.silk-head { transform-origin: 46px 50px; }
.silk-abdomen { transform-origin: 64px 50px; }
.silk-palp-upper { transform-origin: 31px 48.4px; }
.silk-palp-lower { transform-origin: 31px 51.6px; }
.silk-hip { transform-origin: 37px 44px; }
.silk-knee { transform-origin: 28px 33px; }
.silk-ankle { transform-origin: 18px 31px; }
.silk-ball-hold,
.silk-fly,
.silk-shadow { transform-origin: 0 0; }
/* The alert mark is drawn centred on its own origin and placed by a px
   translate — the same contract as the marker's .msa-mark. */
.silk-mark { transform-origin: 0 0; opacity: 0; }
.silk-fly,
.silk-shadow { opacity: 0; }
/* The resting marker handed off to the acting Spider: hidden only while this
   stylesheet exists (the overlay is mounted), restored the instant it unmounts
   at a frame where the actor is pixel-identical to the marker again. Distinct
   from the pounce's own .magic-spider-resting-handoff animation class. */
.magic-spider-silk-handoff { opacity: 0; }
`;

// ─── Art ─────────────────────────────────────────────────────────────────────

/** The static silk-ball art, drawn in a unit circle about its own origin. */
function SilkBallArt({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={id} cx="0.4" cy="0.36" r="0.72">
          <stop offset="0" stopColor="#f1f6f7" />
          <stop offset="1" stopColor="#b7c7cc" />
        </radialGradient>
      </defs>
      <circle r="1" fill={`url(#${id})`} />
      {/* 7 overlap arcs — alternating weight/colour, round caps. */}
      <g fill="none" strokeLinecap="round">
        {Array.from({ length: 7 }, (_, k) => {
          const a0 = (k * 2 * Math.PI) / 7 + 0.3;
          const a1 = a0 + 1.15;
          return (
            <path
              key={k}
              d={`M ${Math.cos(a0).toFixed(3)} ${Math.sin(a0).toFixed(3)} A 1 1 0 0 1 ${Math.cos(a1).toFixed(3)} ${Math.sin(a1).toFixed(3)}`}
              stroke={k % 2 ? '#c6d6da' : '#a9bcc3'}
              strokeWidth={k % 2 ? 0.06 : 0.075}
            />
          );
        })}
      </g>
      {/* Specular highlight, lower rim and outer rim stroke. */}
      <path d="M -0.62 -0.28 A 1 1 0 0 1 0.1 -0.78" fill="none" stroke="#ffffff"
        strokeWidth="0.07" strokeLinecap="round" opacity="0.85" />
      <ellipse cx="-0.3" cy="-0.36" rx="0.2" ry="0.13"
        transform="rotate(-35 -0.3 -0.36)" fill="#ffffff" opacity="0.9" />
      <path d="M 0.25 0.93 A 0.97 0.97 0 0 1 0.9 0.36" fill="none" stroke="#8ea3aa"
        strokeWidth="0.06" strokeLinecap="round" opacity="0.85" />
      <circle r="1" fill="none" stroke="#7f969e" strokeWidth="0.11" />
    </>
  );
}

const LEG_MID = 'M41 43 L34 30 L28 15 L38 4';
const LEG_REAR = 'M44 44 L50 31 L66 24 L95 14';
const LEG_JOINTS: readonly (readonly [string, readonly (readonly [number, number])[]])[] = [
  [LEG_MID, [[34, 30], [28, 15]]],
  [LEG_REAR, [[50, 31], [66, 24]]],
];

/** The four planted legs (mid + rear pairs) — static, straight from MagicSpider. */
function SilkStaticLegs() {
  return (
    <>
      {[false, true].map(mirrorY => (
        <g key={mirrorY ? 'mirror' : 'plain'} transform={mirrorY ? 'translate(0 100) scale(1 -1)' : undefined}>
          {LEG_JOINTS.map(([d, joints]) => (
            <g key={d} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d={d} stroke="#d1d9d9" strokeWidth="4.8" />
              <path d={d} stroke="#29343b" strokeWidth="3.2" />
              {joints.map(([cx, cy]) => (
                <g key={`${cx}-${cy}`}>
                  <circle cx={cx} cy={cy} r="2.65" fill="#d1d9d9" />
                  <circle cx={cx} cy={cy} r="1.65" fill="#29343b" />
                </g>
              ))}
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

function SilkJoint({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r="2.65" fill="#d1d9d9" />
      <circle cx={x} cy={y} r="1.65" fill="#29343b" />
    </>
  );
}

/** One articulated front leg: hip → knee → ankle nested groups (0° = MagicSpider). */
function SilkFrontLeg({ side, mirrorY }: { side: 'top' | 'bot'; mirrorY: boolean }) {
  return (
    <g transform={mirrorY ? 'translate(0 100) scale(1 -1)' : undefined}>
      <g className={`silk-hip silk-leg-${side}`}>
        <path d="M37 44 L28 33" fill="none" stroke="#d1d9d9" strokeWidth="4.8" strokeLinecap="round" />
        <path d="M37 44 L28 33" fill="none" stroke="#29343b" strokeWidth="3.2" strokeLinecap="round" />
        <g className={`silk-knee silk-leg-${side}`}>
          <path d="M28 33 L18 31" fill="none" stroke="#d1d9d9" strokeWidth="4.8" strokeLinecap="round" />
          <path d="M28 33 L18 31" fill="none" stroke="#29343b" strokeWidth="3.2" strokeLinecap="round" />
          <g className={`silk-ankle silk-leg-${side}`}>
            <path d="M18 31 L5 11" fill="none" stroke="#d1d9d9" strokeWidth="4.8" strokeLinecap="round" />
            <path d="M18 31 L5 11" fill="none" stroke="#29343b" strokeWidth="3.2" strokeLinecap="round" />
          </g>
          <SilkJoint x={18} y={31} />
        </g>
        <SilkJoint x={28} y={33} />
      </g>
    </g>
  );
}

// ─── Keyframe builders (baked channels → WAAPI keyframes) ────────────────────

const px = (v: number) => `${v.toFixed(3)}px`;
const deg = (v: number) => `${v.toFixed(3)}deg`;
const num = (v: number) => v.toFixed(4);

type Frame = Record<string, string | number>;

/** Convert a baked channel to keyframes at its own key times (linear). */
function channelFrames(
  channel: SilkChannel,
  build: (v: readonly number[], t: number) => Frame,
  duration: number,
): Keyframe[] {
  const frames: Keyframe[] = channel.t.map((t, i) => {
    const offset = Math.min(1, Math.max(0, t / duration));
    return { ...build(channel.v[i], t), offset };
  });
  // WAAPI needs non-decreasing offsets; the channels are strictly monotonic.
  return frames;
}

/**
 * Alert-pose weight at time t: 1 at both ends (the hand-off instants), fading
 * to 0 inside the blend windows. With no alert pose (facing 0) it is all 0.
 */
const poseWeight = (t: number, alerting: boolean): number => {
  // The alert pose is NOT only a rotation: facing the default side is 0° but
  // still carries the 1.045 body perk and the −8° front-leg swing, so the
  // gate is "is alerting", never "is the angle non-zero".
  if (!alerting) return 0;
  if (t < POSE_IN_MS) return 1 - t / POSE_IN_MS;
  if (t > POSE_OUT_START) return (t - POSE_OUT_START) / (SILK_ACTOR_MS - POSE_OUT_START);
  return 0;
};
const rootFrames = (ms: number, facing: number, alerting: boolean) => channelFrames(
  SILK_ROOT,
  ([tx, ty, rot, sc], t) => {
    const w = poseWeight(t, alerting);
    // Compose the alert pose (rotate facing · scale 1.045 about 50,50 — the
    // root origin) OUTSIDE the baked channel; the marker applies the same
    // rotation/scale to its whole body group.
    const pose = w > 0
      ? `rotate(${deg(facing * w)}) scale(${num(1 + (SPIDER_ALERT_BODY_SCALE - 1) * w)}) `
      : '';
    return {
      transform: `${pose}translate(${px(tx)}, ${px(ty)}) rotate(${deg(rot)}) scale(${num(sc)})`,
    };
  },
  ms,
);
const bodyFrames = (ms: number) => channelFrames(
  SILK_BODY,
  ([by, sx, sy]) => ({
    transform: `translate(0px, ${px(by)}) scale(${num(sx)}, ${num(sy)})`,
  }),
  ms,
);
const headFrames = (ms: number) => channelFrames(
  SILK_HEAD,
  ([hx, hy, rot]) => ({
    transform: `translate(${px(hx)}, ${px(hy)}) rotate(${deg(rot)})`,
  }),
  ms,
);
const abdomenFrames = (ms: number) => channelFrames(
  SILK_ABD,
  ([abd]) => ({ transform: `scale(${num(1 + abd)})` }),
  ms,
);
const palpFrames = (ms: number, sign: 1 | -1) => channelFrames(
  SILK_PALP,
  ([p]) => ({ transform: `rotate(${deg(sign * p)})` }),
  ms,
);
const legFrames = (channel: SilkChannel, ms: number, joint: 0 | 1 | 2, alerting: boolean) => channelFrames(
  channel,
  (a, t) => {
    // The marker swings each front leg's hip by −8° in its own local frame
    // while alerting; the same offset rides the hip channel here.
    const pose = joint === 0 ? SPIDER_ALERT_LEG_DEG * poseWeight(t, alerting) : 0;
    return { transform: `rotate(${deg(a[joint] + pose)})` };
  },
  ms,
);
/**
 * Held silk ball (actor frame). Visible from the moment the seed appears
 * (r > 0) and hidden from the release frame on — the flight group owns the
 * ball from then, starting at exactly the rendered release point.
 */
const ballHoldFrames = (ms: number) => channelFrames(
  SILK_BALL,
  ([x, y, spin, r], t) => ({
    transform: `translate(${px(x)}, ${px(y)}) rotate(${deg(spin)}) scale(${num(r)})`,
    opacity: t <= SILK_T.release && r > 0.05 ? 1 : 0,
  }),
  ms,
);
/**
 * Alert mark: the marker shows it (scale 1, opacity 1) only while alerting;
 * it pops away scale→0 as the actor takes over and pops back at the hand-off,
 * mirroring MagicSpiderMarker's own transition.
 */
const markFrames = (ms: number, facing: number, alerting: boolean): Keyframe[] => {
  const place = spiderAlertMarkTransform(facing);
  const at = (w: number): Keyframe => ({
    transform: `${place} scale(${num(w)})`,
    opacity: w,
  });
  const end = SILK_ACTOR_MS;
  return [
    { ...at(alerting ? 1 : 0), offset: 0 },
    { ...at(alerting ? 1 : 0), offset: 0.012 },
    { ...at(0), offset: 0.04 },
    { ...at(0), offset: (end - 130) / end },
    { ...at(alerting ? 1 : 0), offset: (end - 40) / end },
    { ...at(alerting ? 1 : 0), offset: 1 },
  ];
};

// ─── Props ───────────────────────────────────────────────────────────────────

export interface MagicSpiderSilkRun {
  readonly id: number;
  /** Spider marker cell [row, col]. */
  readonly fromCell: readonly [number, number];
  /** Target pawn head-top, board cells (x = col + 0.5, y = row + 0.5 + headTop·stackScale). */
  readonly to: readonly [number, number];
  /** Identity of the targeted pawn — the silk net attaches to this piece. */
  readonly target: { readonly player: number; readonly index: number };
  /** The marker's awareness pose at the hand-off (null = resting pose). */
  readonly alertSide: SpiderAlertSide | null;
  /** True when the user asked for reduced motion at start. */
  readonly reducedMotion: boolean;
}

export interface MagicSpiderSilkOverlayProps {
  readonly run: MagicSpiderSilkRun;
  /**
   * Fired at the instant the ball contacts the target head (or at the reduced
   * motion crossfade point) — the pawn's silk-net wrapping starts from here.
   */
  readonly onImpact?: (run: MagicSpiderSilkRun) => void;
  /** Fired once the whole run is over (after the impact hand-off, or after the reduced fade). */
  readonly onDone: (id: number) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export const MagicSpiderSilkOverlay = memo(function MagicSpiderSilkOverlay({
  run,
  onImpact,
  onDone,
}: MagicSpiderSilkOverlayProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const actorSvgRef = useRef<SVGSVGElement | null>(null);
  const flyRef = useRef<SVGGElement | null>(null);
  const shadowRef = useRef<SVGGElement | null>(null);
  const impactRef = useRef<SVGGElement | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const impactCbRef = useRef(onImpact);
  impactCbRef.current = onImpact;

  useLayoutEffect(() => {
    const actorSvg = actorSvgRef.current;
    const fly = flyRef.current;
    const shadow = shadowRef.current;
    const impact = impactRef.current;
    if (!actorSvg || !fly || !shadow || !impact) return;

    let finished = false;
    const animations: Animation[] = [];
    const timers: number[] = [];
    const finish = () => {
      if (finished) return;
      finished = true;
      doneRef.current(run.id);
    };
    const at = (ms: number) => { timers.push(window.setTimeout(finish, ms)); };
    const atImpact = (ms: number) => {
      timers.push(window.setTimeout(() => impactCbRef.current?.(run), ms));
    };

    if (run.reducedMotion) {
      // Reduced motion: no actor, no flight — a ball glyph simply fades in on
      // the target pawn's head, holds, then hands over to the static silk net
      // as it fades out again (≤ 600 ms total overlay lifetime).
      actorSvg.style.display = 'none';
      for (const el of [fly, shadow]) el.style.display = 'none';
      const r = SILK_FLIGHT.R_CELLS;
      // Ball resting on the head-top: its bottom edge touches `run.to`.
      const at0 = `translate(${px(run.to[0])}, ${px(run.to[1] - r)})`;
      const t1 = REDUCED_IN_MS / MAGIC_SILK_REDUCED_MS;
      const t2 = (REDUCED_IN_MS + REDUCED_HOLD_MS) / MAGIC_SILK_REDUCED_MS;
      animations.push(impact.animate(
        [
          { transform: `${at0} scale(${num(r * 0.85)})`, opacity: 0, offset: 0 },
          { transform: `${at0} scale(${num(r)})`, opacity: 1, offset: t1 },
          { transform: `${at0} scale(${num(r)})`, opacity: 1, offset: t2 },
          { transform: `${at0} scale(${num(r * 0.7)})`, opacity: 0, offset: 1 },
        ],
        { duration: MAGIC_SILK_REDUCED_MS, easing: 'linear', fill: 'forwards' },
      ));
      // The net fades in on the pawn from the moment the ball starts fading out.
      atImpact(REDUCED_IN_MS + REDUCED_HOLD_MS);
      // Audio (reduced motion): no weave/launch sequence exists to score —
      // just the contact + first adhesion, retired with a terminal fade so
      // nothing rings disconnected past the fade-in net.
      playMagicSilkImpact(
        (REDUCED_IN_MS + REDUCED_HOLD_MS - SILK_SFX_IMPACT_PEAK_MS) / 1000,
        0.5,
      );
      at(MAGIC_SILK_REDUCED_MS);
    } else {
      const ms = SILK_ACTOR_MS;

      // ── Actor channels (baked constants; linear between keys). ──
      // The alert pose the marker was showing (0 when it was at rest) blends
      // in at the first/last 90 ms so both hand-offs are pose-exact.
      const alerting = run.alertSide !== null;
      const facing = alerting ? spiderAlertFacingAngle(run.fromCell, run.alertSide!) : 0;
      const actorAnims: Array<[string, Keyframe[]]> = [
        ['.silk-root', rootFrames(ms, facing, alerting)],
        ['.silk-body', bodyFrames(ms)],
        ['.silk-head', headFrames(ms)],
        ['.silk-abdomen', abdomenFrames(ms)],
        ['.silk-palp-upper', palpFrames(ms, -1)],
        ['.silk-palp-lower', palpFrames(ms, 1)],
        ['.silk-ball-hold', ballHoldFrames(ms)],
        ['.silk-mark', markFrames(ms, facing, alerting)],
        ['.silk-leg-top.silk-hip', legFrames(SILK_LEG_TOP, ms, 0, alerting)],
        ['.silk-leg-top.silk-knee', legFrames(SILK_LEG_TOP, ms, 1, alerting)],
        ['.silk-leg-top.silk-ankle', legFrames(SILK_LEG_TOP, ms, 2, alerting)],
        ['.silk-leg-bot.silk-hip', legFrames(SILK_LEG_BOT, ms, 0, alerting)],
        ['.silk-leg-bot.silk-knee', legFrames(SILK_LEG_BOT, ms, 1, alerting)],
        ['.silk-leg-bot.silk-ankle', legFrames(SILK_LEG_BOT, ms, 2, alerting)],
      ];
      for (const [selector, frames] of actorAnims) {
        const el = actorSvg.querySelector<SVGGElement>(selector);
        if (!el) continue;
        animations.push(el.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards' }));
      }

      // ── Flight (D6): strictly vertical launch from the rendered release
      //    point, then a monotone arc to the target head-top. ──
      const release = silkBallWorld(SILK_T.release, run.fromCell[1] + 0.5, run.fromCell[0] + 0.5);
      const from: [number, number] = [release.x, release.y];
      // The flight model's end point is the ball's CENTRE at contact. The ball
      // lands ON the head-top (its bottom edge touches `run.to`), so the centre
      // ends one radius above it — exactly where the impact squash starts.
      const contact: [number, number] = [run.to[0], run.to[1] - SILK_FLIGHT.R_CELLS];
      const fit = silkBuildFlight(from, contact, SILK_MIN_TOP_REL);
      // The ceiling trims the arc height, but never below the minimum arc:
      // in the ~7 % of placements where the spider sits on the top rows the
      // top edge may exceed the 1-cell allowance by up to 0.66 cell.
      const h = Math.max(SILK_FLIGHT.HMIN, fit.h);
      const flightStart = SILK_T.release;
      const flightEnd = flightStart + fit.ms;

      const flyFrames: Keyframe[] = [];
      const shadowFrames: Keyframe[] = [];
      for (let i = 0; i <= FLIGHT_STOPS; i += 1) {
        const u = i / FLIGHT_STOPS;
        const p = silkFlightPos(u, from, contact, h);
        // The flight ball art is a unit circle in board cells, so its scale IS
        // the drawn radius (cells) — weak-perspective growth included.
        const r = silkBallRadiusAt(p.h, SILK_FLIGHT.R_CELLS);
        const spin = FLIGHT_SPIN_START + FLIGHT_SPIN_EXTRA * u;
        flyFrames.push({
          transform: `translate(${px(p.gx)}, ${px(p.gz - p.h)}) rotate(${deg(spin)}) scale(${num(r)})`,
          opacity: 1,
          offset: u,
        });
        const lift = Math.min(1, p.h / Math.max(h, 0.001));
        const shR = SILK_FLIGHT.R_CELLS * (0.95 + 0.55 * lift);
        shadowFrames.push({
          transform: `translate(${px(p.gx)}, ${px(p.gz)}) scale(${num(shR)})`,
          opacity: 0.34 - 0.2 * lift,
          offset: u,
        });
      }
      // Before the delay elapses the flight groups sit at their base style
      // (opacity 0); the held ball's own channel hides itself at the release
      // frame, so the hand-off is a swap between two coincident frames.
      let flightAnimation = fly.animate(flyFrames, {
        duration: fit.ms, delay: flightStart, easing: 'linear', fill: 'forwards',
      });
      animations.push(flightAnimation);
      let shadowAnimation = shadow.animate(shadowFrames, {
        duration: fit.ms, delay: flightStart, easing: 'linear', fill: 'forwards',
      });
      animations.push(shadowAnimation);
      // The flight ball is replaced by the impact puff at the contact instant.
      animations.push(fly.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: 1, delay: flightEnd, easing: 'linear', fill: 'forwards' },
      ));
      animations.push(shadow.animate(
        [{ opacity: 0.34 }, { opacity: 0 }],
        { duration: 1, delay: flightEnd, easing: 'linear', fill: 'forwards' },
      ));

      // ── Impact (D7): 220 ms compress → open-spread → fade, anchored on the
      //    target head. The ball stays visible through the compression and only
      //    fades once the silk net's strands are already emerging on the pawn,
      //    so the projectile visibly becomes the net (no vanish-before-net).
      const makeImpactFrames = (to: readonly [number, number]): Keyframe[] => {
        const frames: Keyframe[] = [];
        for (let i = 0; i <= 10; i += 1) {
          const u = i / 10;
          const im = silkImpactAt(u, to, SILK_FLIGHT.R_CELLS);
          frames.push({
            transform: `translate(${px(im.x)}, ${px(im.y)}) scale(${num(im.rx)}, ${num(im.ry)})`,
            opacity: im.opacity,
            offset: u,
          });
        }
        return frames;
      };
      let impactAnimation = impact.animate(makeImpactFrames(run.to), {
        duration: IMPACT_MS, delay: flightEnd, easing: 'linear', fill: 'forwards',
      });
      animations.push(impactAnimation);

      // One late, event-timed sample of the pawn's rendered SVG transform.
      // If it moved, replace only the remaining tail with a Hermite segment:
      // current position/velocity are preserved at the join and the trajectory
      // eases to the live pawn position. Stationary shots retain every original
      // keyframe. One late transform read occurs only during an active shot;
      // there is no polling or React update.
      const adaptAt = Math.max(flightStart + 1, flightEnd - 35);
      if (adaptAt < flightEnd - 8) {
        timers.push(window.setTimeout(() => {
          if (finished) return;
          const stage = fly.ownerSVGElement;
          const stageMatrix = stage?.getScreenCTM();
          if (!stage || !stageMatrix) return;
          const pawn = Array.from(document.querySelectorAll<SVGGElement>('[data-silk-pawn-id]'))
            .find((node) => node.dataset.silkPawnId === `${run.target.player}:${run.target.index}`);
          const pawnMatrix = pawn?.getScreenCTM();
          const anchor = pawn?.querySelector<SVGGElement>('[data-silk-contact-anchor]');
          const anchorMatrix = anchor?.getScreenCTM();
          if (!pawn || !pawnMatrix) return;
          const applyMatrix = (matrix: DOMMatrix | SVGMatrix, x: number, y: number): [number, number] => [
            matrix.a * x + matrix.c * y + matrix.e,
            matrix.b * x + matrix.d * y + matrix.f,
          ];
          const stageInverse = stageMatrix.inverse();
          const pointInStage = (matrix: DOMMatrix | SVGMatrix, x: number, y: number): [number, number] => {
            const [screenX, screenY] = applyMatrix(matrix, x, y);
            return applyMatrix(stageInverse, screenX, screenY);
          };
          const headTop = Number(pawn.dataset.silkHeadTop ?? 0);
          const targetCenter = pointInStage(pawnMatrix, 0, 0);
          // The temporary anchor is nested inside the live scale, arc and lift
          // transforms, so it samples the rendered head even mid-hop. The root
          // fallback also supports isolated overlay fixtures.
          const targetHead = anchorMatrix
            ? pointInStage(anchorMatrix, 0, 0)
            : pointInStage(pawnMatrix, 0, headTop);
          const nextContact: [number, number] = [targetHead[0], targetHead[1] - SILK_FLIGHT.R_CELLS];
          const delta = Math.hypot(nextContact[0] - contact[0], nextContact[1] - contact[1]);
          if (delta < 0.025) return; // preserve stationary-target frames byte-for-byte

          const u0 = Math.max(0, Math.min(0.98, (adaptAt - flightStart) / fit.ms));
          const remainingMs = fit.ms * (1 - u0);
          const epsilon = 0.001;
          const ballAt = silkFlightPos(u0, from, contact, h);
          const ballAfter = silkFlightPos(Math.min(1, u0 + epsilon), from, contact, h);
          const shadowAt: [number, number] = [ballAt.gx, ballAt.gz];
          const shadowAfter: [number, number] = [ballAfter.gx, ballAfter.gz];
          const ballV: [number, number] = [
            (ballAfter.x - ballAt.x) / epsilon * (1 - u0),
            (ballAfter.y - ballAt.y) / epsilon * (1 - u0),
          ];
          const shadowV: [number, number] = [
            (shadowAfter[0] - shadowAt[0]) / epsilon * (1 - u0),
            (shadowAfter[1] - shadowAt[1]) / epsilon * (1 - u0),
          ];
          const hermite = (s: number, p0: number, m0: number, p1: number) => {
            const s2 = s * s, s3 = s2 * s;
            return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * p1;
          };
          const makeTail = (p0: readonly [number, number], velocity: readonly [number, number], p1: readonly [number, number], shadowMode: boolean): Keyframe[] => {
            const frames: Keyframe[] = [];
            for (let i = 0; i <= 12; i += 1) {
              const s = i / 12;
              const x = hermite(s, p0[0], velocity[0], p1[0]);
              const y = hermite(s, p0[1], velocity[1], p1[1]);
              if (shadowMode) {
                const globalU = u0 + (1 - u0) * s;
                const original = silkFlightPos(globalU, from, contact, h);
                const lift = Math.min(1, original.h / Math.max(h, 0.001));
                const shR = SILK_FLIGHT.R_CELLS * (0.95 + 0.55 * lift);
                frames.push({
                  transform: `translate(${px(x)}, ${px(y)}) scale(${num(shR)})`,
                  opacity: 0.34 - 0.2 * lift,
                  offset: s,
                });
              } else {
                const globalU = u0 + (1 - u0) * s;
                const original = silkFlightPos(globalU, from, contact, h);
                const radius = silkBallRadiusAt(original.h, SILK_FLIGHT.R_CELLS);
                frames.push({
                  transform: `translate(${px(x)}, ${px(y)}) rotate(${deg(FLIGHT_SPIN_START + FLIGHT_SPIN_EXTRA * globalU)}) scale(${num(radius)})`,
                  opacity: 1,
                  offset: s,
                });
              }
            }
            return frames;
          };
          const nextFly = fly.animate(makeTail([ballAt.x, ballAt.y], ballV, nextContact, false), {
            duration: remainingMs, easing: 'linear', fill: 'forwards',
          });
          const nextShadow = shadow.animate(makeTail(shadowAt, shadowV, targetCenter, true), {
            duration: remainingMs, easing: 'linear', fill: 'forwards',
          });
          flightAnimation.cancel();
          shadowAnimation.cancel();
          flightAnimation = nextFly;
          shadowAnimation = nextShadow;
          animations.push(nextFly, nextShadow);
          impactAnimation.cancel();
          impactAnimation = impact.animate(makeImpactFrames(targetHead), {
            duration: IMPACT_MS, delay: flightEnd, easing: 'linear', fill: 'forwards',
          });
          animations.push(impactAnimation);
        }, Math.max(0, adaptAt)));
      }
      // Silk audio, scheduled once on the shared audio clock from this same
      // effect (zero recurring work): the weave asset carries the five
      // 220 ms strokes + pat internally, the launch transient is offset to
      // land on SILK_T.release, and the impact apex lands on flightEnd —
      // the distance-dependent contact instant, never a fixed delay.
      playMagicSilkWeave();
      playMagicSilkLaunch((SILK_T.release - SILK_SFX_LAUNCH_PEAK_MS) / 1000);
      playMagicSilkImpact(flightEnd / 1000 - SILK_SFX_IMPACT_PEAK_MS / 1000);

      // Contact instant: the target pawn starts wrapping itself in the net
      // (mounted inside the pawn, so it stays attached to its identity).
      atImpact(flightEnd);

      // The whole run is over when both the actor and the impact are done.
      at(Math.max(ms, flightEnd + IMPACT_MS));
    }

    return () => {
      // Hard cancel (pause, exit, restart, tool off, unmount mid-shot):
      // retire any silk voice still scheduled or sounding. A normally
      // finished run keeps `finished` set, so the impact tail rings out on
      // the shared bus past this unmount instead of being cut.
      if (!finished) cancelMagicSilkSfx();
      finished = true;
      timers.forEach(t => window.clearTimeout(t));
      animations.forEach(a => a.cancel());
    };
  }, [run]);

  return (
    <div ref={rootRef} className="silk-overlay" data-spider-silk="active" aria-hidden="true">
      <style data-spider-silk-style="active">{MAGIC_SPIDER_SILK_CSS}</style>
      <svg className="silk-stage" viewBox="0 0 15 15" overflow="visible" pointerEvents="none">
        {/* ── Flight shadow, flight ball and impact puff (board cells) ── */}
        <g ref={shadowRef} className="silk-shadow" pointerEvents="none">
          <ellipse rx="1" ry="0.4" fill="#000000" />
          <ellipse cy="0.05" rx="0.62" ry="0.24" fill="#000000" opacity="0.7" />
        </g>
        <g ref={flyRef} className="silk-fly" pointerEvents="none">
          <SilkBallArt id="silk-ball-fly" />
        </g>
        <g ref={impactRef} className="silk-fly" pointerEvents="none">
          <SilkBallArt id="silk-ball-impact" />
        </g>

        {/* ── The acting Spider: a nested 1-cell SVG in the same art space as
               MagicSpiderMarker, so every group origin resolves in art units. ── */}
        <svg
          ref={actorSvgRef}
          className="silk-actor"
          x={run.fromCell[1]}
          y={run.fromCell[0]}
          width="1"
          height="1"
          viewBox="0 0 100 100"
          overflow="visible"
          pointerEvents="none"
        >
          <g className="silk-root">
            <g className="silk-body">
              <SilkStaticLegs />
              <SilkFrontLeg side="top" mirrorY={false} />
              <SilkFrontLeg side="bot" mirrorY />
              <g className="silk-abdomen">
                <ellipse cx="64" cy="50" rx="17.6" ry="13.4" fill="#d1d9d9" />
                <ellipse cx="64" cy="50" rx="15.5" ry="11.8" fill="#283239" />
                <path d="M51 45 C57 38 69 37 77 43 C69 41 60 44 55 49 Z" fill="#758187" opacity="0.68" />
                <ellipse cx="57" cy="44.5" rx="4.4" ry="2.2"
                  transform="rotate(-22 57 44.5)" fill="#a1adb0" opacity="0.32" />
                <path d="M54 56 Q64 62 74 55" fill="none" stroke="#151e23"
                  strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
                <path d="M63 61 Q64 63 65 61" fill="none" stroke="#879499"
                  strokeWidth="1" strokeLinecap="round" opacity="0.8" />
              </g>
              <g className="silk-head">
                <path d="M47 44 Q50 45 52 48 L52 52 Q50 55 47 56 L45 52 L45 48 Z" fill="#d1d9d9" />
                <path d="M46.5 45.5 Q49 46 50.5 48.5 L50.5 51.5 Q49 54 46.5 54.5 L46 51.5 L46 48.5 Z" fill="#202a30" />
                <ellipse cx="39.5" cy="50" rx="10.2" ry="9.3" fill="#d1d9d9" />
                <path d="M33 43.5 Q38 40 44.5 42.6 L48.5 47 Q50 50 48 53.5 Q45.5 59 39 59.2 Q32.5 58 30.5 52.5 Q30 47.5 33 43.5 Z"
                  fill="#354149" stroke="#202a30" strokeWidth="0.9" />
                <path d="M34.5 45 Q39 42.3 44 44" fill="none" stroke="#8d9a9e"
                  strokeWidth="1.35" strokeLinecap="round" opacity="0.76" />
                <path d="M36 50 Q41 51 46 49" fill="none" stroke="#1b242a"
                  strokeWidth="1.1" strokeLinecap="round" opacity="0.72" />
                <circle cx="31.8" cy="47.4" r="1.55" fill="#d6dedd" stroke="#1b242a" strokeWidth="0.75" />
                <circle cx="31.8" cy="52.6" r="1.55" fill="#d6dedd" stroke="#1b242a" strokeWidth="0.75" />
                <circle cx="32" cy="47.5" r="0.58" fill="#f1f3ed" />
                <circle cx="32" cy="52.5" r="0.58" fill="#f1f3ed" />
                <g className="silk-palp silk-palp-upper">
                  <path d="M31 48.4 Q27.5 46.6 26.8 44.8" fill="none" stroke="#d1d9d9"
                    strokeWidth="2.8" strokeLinecap="round" />
                  <path d="M31 48.4 Q27.5 46.6 26.8 44.8" fill="none" stroke="#29343b"
                    strokeWidth="1.55" strokeLinecap="round" />
                </g>
                <g className="silk-palp silk-palp-lower">
                  <path d="M31 51.6 Q27.5 53.4 26.8 55.2" fill="none" stroke="#d1d9d9"
                    strokeWidth="2.8" strokeLinecap="round" />
                  <path d="M31 51.6 Q27.5 53.4 26.8 55.2" fill="none" stroke="#29343b"
                    strokeWidth="1.55" strokeLinecap="round" />
                </g>
              </g>
            </g>
            {/* Held silk ball — actor frame, sibling of the body group. */}
            <g className="silk-ball-hold" style={{ opacity: 0 }}>
              <SilkBallArt id="silk-ball-hold" />
            </g>
          </g>
          {/* The marker's alert mark: a SIBLING of the root group, so it stays
              in the cell frame exactly as .msa-mark does (it never rotates or
              perks with the body). */}
          <g className="silk-mark" aria-hidden="true">
            <SpiderAlertMark />
          </g>
        </svg>
      </svg>
    </div>
  );
});

export default MagicSpiderSilkOverlay;
