import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import './magic-switch-landing.css';

export type MagicSwitchLandingPhase = 'idle' | 'enter' | 'hold' | 'exit';

/** The only tuning surface for the Switch landing effect. */
export const MAGIC_SWITCH_LANDING_CONFIG = {
  failsafeMs: 4500,
  standard: {
    enterMs: 320,
    holdMs: 2400,
    exitMs: 320,
    liftCells: 0.30,
    liftScale: 1.05,
    shadowScale: 0.82,
    shadowOpacity: 0.20,
    arrowScale: 1.08,
    arrowOpacity: 0.76,
    orbitMs: 6000,
    orbitEase: 'linear' as const,
    enterEase: [0.16, 1, 0.3, 1] as const,
    exitEase: [0.4, 0, 0.2, 1] as const,
  },
  reduced: {
    enterMs: 80,
    holdMs: 0,
    exitMs: 80,
    liftCells: 0.08,
    liftScale: 1.02,
    shadowScale: 0.94,
    shadowOpacity: 0.72,
    arrowScale: 1.02,
    arrowOpacity: 0.38,
    orbitMs: 0,
    orbitEase: 'linear' as const,
    enterEase: [0.16, 1, 0.3, 1] as const,
    exitEase: [0.4, 0, 0.2, 1] as const,
  },
} as const;

export type MagicSwitchLandingProfile =
  | typeof MAGIC_SWITCH_LANDING_CONFIG.standard
  | typeof MAGIC_SWITCH_LANDING_CONFIG.reduced;

interface Props {
  id: number;
  lightBoard: boolean;
  paused: boolean;
  onPhase: (phase: MagicSwitchLandingPhase, profile: MagicSwitchLandingProfile) => void;
  onDone: (id: number) => void;
}

// Two open arcs and their arrowheads form a quiet ring outside the pawn's body.
// The centre stays clear so the pawn emblem remains unobstructed as this single
// wrapper orbits both arrows together.
const TOP_ARC = 'M 15 51 C 17 31 31 17 49 14 C 64 12 77 20 84 32';
const TOP_HEAD = 'M 74 28 L 84 33 L 82 22 Z';
const BOTTOM_ARC = 'M 85 49 C 83 69 69 83 51 86 C 36 88 23 80 16 68';
const BOTTOM_HEAD = 'M 26 72 L 16 67 L 18 78 Z';

/**
 * This component is lazy-loaded with its CSS and mounted only for a resolved
 * Magic Mode landing on the Switch. Animation phase state stays here; callbacks
 * drive the pawn's isolated Framer controls without updating GameBoardScreen.
 */
export default function MagicSwitchLandingFX({
  id,
  lightBoard,
  paused,
  onPhase,
  onDone,
}: Props) {
  const reducedMotion = useReducedMotion() === true;
  const profile = reducedMotion
    ? MAGIC_SWITCH_LANDING_CONFIG.reduced
    : MAGIC_SWITCH_LANDING_CONFIG.standard;
  const [phase, setPhase] = useState<MagicSwitchLandingPhase>('idle');
  const completedRef = useRef(false);
  const orbitControls = useAnimationControls();
  const arrowOpacityControls = useAnimationControls();

  useEffect(() => {
    let timers = new Set<number>();
    const clearTimers = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
    const stopControls = () => {
      orbitControls.stop();
      arrowOpacityControls.stop();
    };
    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      clearTimers();
      stopControls();
      setPhase('idle');
      onPhase('idle', profile);
      onDone(id);
    };
    const schedule = (callback: () => void, delayMs: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delayMs);
      timers.add(timer);
      return timer;
    };
    const abortForEnvironment = () => finish();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') abortForEnvironment();
    };

    if (paused || document.visibilityState === 'hidden') {
      finish();
      return () => {
        clearTimers();
        stopControls();
      };
    }

    const changePhase = (next: MagicSwitchLandingPhase) => {
      setPhase(next);
      onPhase(next, profile);
    };

    completedRef.current = false;
    changePhase('enter');
    orbitControls.set({ rotate: 0, scale: 1 });
    arrowOpacityControls.set({ opacity: 0 });
    void orbitControls.start({
      scale: profile.arrowScale,
      transition: { duration: profile.enterMs / 1000, ease: profile.enterEase },
    });
    void arrowOpacityControls.start({
      opacity: profile.arrowOpacity,
      transition: { duration: profile.enterMs / 1000, ease: profile.enterEase },
    });

    schedule(() => {
      if (completedRef.current) return;
      changePhase('hold');
      if (profile.orbitMs > 0) {
        void orbitControls.start({
          rotate: 360,
          transition: {
            duration: profile.orbitMs / 1000,
            ease: profile.orbitEase,
            repeat: Infinity,
          },
        });
      }
      schedule(() => {
        if (completedRef.current) return;
        changePhase('exit');
        void arrowOpacityControls.start({
          opacity: 0,
          transition: { duration: profile.exitMs / 1000, ease: profile.exitEase },
        });
        schedule(finish, profile.exitMs);
      }, profile.holdMs);
    }, profile.enterMs);

    schedule(finish, MAGIC_SWITCH_LANDING_CONFIG.failsafeMs);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', abortForEnvironment);
    window.addEventListener('resize', abortForEnvironment, { passive: true });
    window.addEventListener('orientationchange', abortForEnvironment, { passive: true });

    return () => {
      clearTimers();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', abortForEnvironment);
      window.removeEventListener('resize', abortForEnvironment);
      window.removeEventListener('orientationchange', abortForEnvironment);
      stopControls();
      if (!completedRef.current) onPhase('idle', profile);
    };
  }, [
    arrowOpacityControls,
    id,
    onDone,
    onPhase,
    orbitControls,
    paused,
    profile,
  ]);

  if (phase === 'idle') return null;

  const ink = lightBoard ? '#07565A' : '#D8FFFA';
  const accent = lightBoard ? '#087C79' : '#65F5EA';

  return (
    <svg
      x={-0.5}
      y={-0.5}
      width="1"
      height="1"
      viewBox="0 0 100 100"
      overflow="visible"
      pointerEvents="none"
      aria-hidden="true"
      className="magic-switch-landing"
      style={{ pointerEvents: 'none' }}
    >
      <motion.g
        animate={arrowOpacityControls}
        initial={{ opacity: 0 }}
        className="magic-switch-landing__fade"
        pointerEvents="none"
      >
        {/* One rotating wrapper for both arrows; will-change exists only while
            this landing is active and vanishes with the lazy layer. */}
        <motion.g
          animate={orbitControls}
          initial={{ rotate: 0, scale: 1 }}
          className="magic-switch-landing__orbit"
          style={{
            transformBox: 'view-box',
            transformOrigin: '50% 50%',
            willChange: 'transform',
          }}
          pointerEvents="none"
        >
          <g fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <path d={TOP_ARC} />
            <path d={BOTTOM_ARC} />
          </g>
          <g fill={accent} stroke={ink} strokeWidth="1.3" strokeLinejoin="round">
            <path d={TOP_HEAD} />
            <path d={BOTTOM_HEAD} />
          </g>
        </motion.g>
      </motion.g>
    </svg>
  );
}
