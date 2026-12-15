import {
  forwardRef,
  memo,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from 'react';

import {
  currentSpiderHidden,
  currentSpiderTilt,
  SPIDER_BASE_ROTATION_DEG,
  SPIDER_BODY_D,
  SPIDER_INK,
  SPIDER_INSPECT_CONFIG as CFG,
  SPIDER_LEG_RIG,
  SPIDER_PATH_SPAN,
  SPIDER_SILVER,
  SPIDER_SPAN_CELLS,
} from '../../lib/magic/magic-spider-config';
import {
  buildSpiderInspection,
  SPIDER_UNITS_PER_CELL,
} from '../../lib/magic/magic-spider-inspect';

export interface SpiderInspectOptions {
  /** Turn magnitude in degrees (clamped to 0..360). */
  degrees: number;
  /** Turn direction: 1 for clockwise, -1 for counter-clockwise. */
  direction: 1 | -1;
}

/** Promise resolving to true when the turn finishes, false if canceled/skipped. */
export interface SpiderInspection extends Promise<boolean> {
  cancel(): void;
}

export interface MagicSpiderHandle {
  inspect(options: SpiderInspectOptions): SpiderInspection;
  cancel(): void;
}

interface MagicSpiderProps {
  /** Board-space X of the spider's waist pivot (cell centre). */
  x: number;
  /** Board-space Y of the spider's waist pivot (cell centre). */
  y: number;
  /** Clockwise orientation in degrees; 0 = traced head-up orientation. */
  rotation?: number;
  /** On-screen span of the animal in board cells. */
  spanCells?: number;
  /** Fill follows the board palette: ink on light boards, silver on Neon. */
  lightBoard?: boolean;
}

const SHADOW_OFFSET = Math.round(CFG.shadowOffsetCells * SPIDER_UNITS_PER_CELL * 100) / 100;
const SHADOW_BASE = `translate(${SHADOW_OFFSET} ${SHADOW_OFFSET})`;
const HIDDEN_STYLE = { display: 'none' } as const;
const NOOP = () => {};
const activeHandles = new Set<MagicSpiderHandle>();

const done = (completed: boolean): SpiderInspection =>
  Object.assign(Promise.resolve(completed), { cancel: NOOP });

const normDeg = (deg: number): number => {
  const n = ((deg % 360) + 360) % 360;
  return n < 1e-4 || n > 360 - 1e-4 ? 0 : Math.round(n * 100) / 100;
};

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Trigger an in-place inspection turn on the currently mounted spider rig. */
export function inspectMagicSpider(options: SpiderInspectOptions): SpiderInspection {
  if (!activeHandles.size) return done(false);
  const runs = Array.from(activeHandles, (h) => h.inspect(options));
  return runs.length === 1
    ? runs[0]
    : Object.assign(Promise.all(runs).then((r) => r.every(Boolean)), { cancel: () => runs.forEach((r) => r.cancel()) });
}

/** Immediately cancel any running spider inspection and reset to rest pose. */
export function cancelMagicSpider(): void {
  activeHandles.forEach((h) => h.cancel());
}

/**
 * Magic Mode spider (Step 3A).
 * Static at idle: zero animations, zero timers, zero inline styles, plus one
 * static soft shadow ellipse offset ~0.04 cell down-right in board space.
 * `inspect({ degrees, direction })` runs synchronized WAAPI transforms on the
 * nested 2-segment leg rig and shadow, then cancels and clears all styles.
 */
export const MagicSpider = memo(forwardRef<MagicSpiderHandle, MagicSpiderProps>(function MagicSpider(
  { x, y, rotation = 0, spanCells = SPIDER_SPAN_CELLS, lightBoard = true },
  ref,
) {
  const angle = rotation + SPIDER_BASE_ROTATION_DEG + currentSpiderTilt();
  const fill = lightBoard ? SPIDER_INK : SPIDER_SILVER;

  const shHeadRef = useRef<SVGGElement | null>(null);
  const shRef = useRef<SVGEllipseElement | null>(null);
  const headRef = useRef<SVGGElement | null>(null);
  const bodyRef = useRef<SVGGElement | null>(null);
  const proxRefs = useRef<(SVGGElement | null)[]>([]);
  const distRefs = useRef<(SVGGElement | null)[]>([]);
  const stateRef = useRef<{ base: number; heading: number; stop: ((reset: boolean) => void) | null }>({
    base: angle,
    heading: 0,
    stop: null,
  });
  stateRef.current.base = angle;

  const handleRef = useRef<MagicSpiderHandle | null>(null);
  if (!handleRef.current) {
    const applyHeading = (heading: number) => {
      const total = normDeg(stateRef.current.base + heading);
      const hd = headRef.current;
      const sh = shHeadRef.current;
      if (hd) total ? hd.setAttribute('transform', `rotate(${total})`) : hd.removeAttribute('transform');
      if (sh) sh.setAttribute('transform', total ? `${SHADOW_BASE} rotate(${total})` : SHADOW_BASE);
    };

    const cancel = () => {
      const st = stateRef.current;
      if (st.stop) st.stop(true);
      else if (st.heading) applyHeading((st.heading = 0));
    };

    const inspect = ({ degrees: rawDeg, direction }: SpiderInspectOptions): SpiderInspection => {
      stateRef.current.stop?.(false);
      const doc = typeof document !== 'undefined' ? document : null;
      const body = bodyRef.current;
      const sh = shRef.current;
      if (!Number.isFinite(rawDeg) || rawDeg <= 0 || reducedMotion() || doc?.hidden || !body?.animate || !sh) {
        return done(false);
      }

      const els: SVGElement[] = [body, sh];
      for (let i = 0; i < 8; i++) {
        const p = proxRefs.current[i];
        const d = distRefs.current[i];
        if (!p || !d) return done(false);
        els.push(p, d);
      }

      const deg = Math.min(360, rawDeg);
      const dir: 1 | -1 = direction === -1 ? -1 : 1;
      const plan = buildSpiderInspection(deg, dir);
      const timing: KeyframeAnimationOptions = { duration: plan.durationMs, easing: 'linear' };
      for (let i = 0; i < els.length; i++) els[i].style.transformOrigin = '0 0';

      const anims: Animation[] = [body.animate(plan.body, timing), sh.animate(plan.body, timing)];
      for (let i = 0; i < 8; i++) {
        anims.push(proxRefs.current[i]!.animate(plan.prox[i], timing), distRefs.current[i]!.animate(plan.dist[i], timing));
      }
      const now = doc?.timeline?.currentTime;
      if (now != null) for (let i = 0; i < anims.length; i++) anims[i].startTime = now;

      let settled = false;
      let resolve!: (ok: boolean) => void;
      const promise = new Promise<boolean>((r) => { resolve = r; });

      const stop = (ok: boolean, reset: boolean) => {
        if (settled) return;
        settled = true;
        stateRef.current.stop = null;
        doc?.removeEventListener('visibilitychange', onVis);
        if (ok) applyHeading((stateRef.current.heading = normDeg(stateRef.current.heading + dir * deg)));
        else if (reset) applyHeading((stateRef.current.heading = 0));
        for (let i = 0; i < anims.length; i++) anims[i].cancel();
        for (let i = 0; i < els.length; i++) {
          els[i].style.transform = '';
          els[i].style.transformOrigin = '';
        }
        resolve(ok);
      };

      const onVis = () => { if (doc?.hidden) stop(false, true); };
      doc?.addEventListener('visibilitychange', onVis);
      stateRef.current.stop = (reset) => stop(false, reset);
      anims[0].finished.then(() => stop(true, false), () => stop(false, false));

      return Object.assign(promise, { cancel: () => stop(false, true) });
    };

    handleRef.current = { inspect, cancel };
  }

  useImperativeHandle(ref, () => handleRef.current!, []);

  useEffect(() => {
    const h = handleRef.current!;
    activeHandles.add(h);
    return () => {
      activeHandles.delete(h);
      stateRef.current.stop?.(true);
    };
  }, []);

  useLayoutEffect(() => {
    handleRef.current!.cancel();
    const total = normDeg(angle);
    headRef.current && (total ? headRef.current.setAttribute('transform', `rotate(${total})`) : headRef.current.removeAttribute('transform'));
    shHeadRef.current?.setAttribute('transform', total ? `${SHADOW_BASE} rotate(${total})` : SHADOW_BASE);
  }, [x, y, angle]);

  return (
    <g
      className="magic-spider-rig"
      transform={`translate(${x} ${y}) scale(${spanCells / SPIDER_PATH_SPAN})`}
      style={currentSpiderHidden() ? HIDDEN_STYLE : undefined}
      pointerEvents="none"
      aria-hidden="true"
    >
      <g ref={shHeadRef} transform={angle ? `${SHADOW_BASE} rotate(${angle})` : SHADOW_BASE}>
        <ellipse
          ref={shRef}
          cx={0}
          cy={CFG.shadowCy}
          rx={CFG.shadowRx}
          ry={CFG.shadowRy}
          fill="#000"
          fillOpacity={CFG.shadowOpacity}
        />
      </g>
      <g ref={headRef} transform={angle ? `rotate(${angle})` : undefined}>
        <g ref={bodyRef}>
          {SPIDER_LEG_RIG.map(([name, , [rx, ry], [kx, ky], , proxD, distD], i) => (
            <g key={name} transform={`translate(${rx} ${ry})`}>
              <g ref={(el) => { proxRefs.current[i] = el; }}>
                <g transform={`translate(${kx} ${ky})`}>
                  <g ref={(el) => { distRefs.current[i] = el; }}>
                    <path d={distD} fill={fill} />
                  </g>
                </g>
                <path d={proxD} fill={fill} />
              </g>
            </g>
          ))}
          <path d={SPIDER_BODY_D} fill={fill} />
        </g>
      </g>
    </g>
  );
}));
