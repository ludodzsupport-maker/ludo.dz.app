// ─── Spider silk net — one layer (front / back) of the pawn-wrapping mesh ────
//
// Visual-only. Renders the pre-authored silk mesh around a single pawn (see
// lib/magic/magic-spider-silk-net.ts): the BACK layer is mounted beneath the
// pawn art and the FRONT layer above it, so the pawn occludes the rear strands
// and the net reads as a real volume around the piece. Both layers live inside
// the pawn's own transform tree, so the settled net stays attached to the pawn
// through every move, hop, stack scale and lift — at zero ongoing cost.
//
// Performance contract:
//   • the strand paths are precomputed per (theme, side) and cached;
//   • one-shot WAAPI animations (transform + opacity only) start once per wrap
//     and are CANCELLED when they finish — every final keyframe is the
//     identity, so the settled net is exactly the static art: no fill, no
//     animation, no timer, no per-frame work left behind;
//   • the release is one restrained fade with a slight loosening;
//   • reduced motion: the net fades in and out, never unfolds;
//   • unmount cancels everything (completion, cancellation, restart, match
//     exit, target disappearance are all covered by the parent's lifecycle).

import { memo, useLayoutEffect, useRef } from 'react';
import {
  silkNetDeployFrames,
  silkNetDeploySpan,
  silkNetLayerGeometry,
  silkNetReducedFrames,
  silkNetReleaseFrames,
  silkNetTightenFrames,
  SILK_NET,
  type SilkNetTheme,
} from '../../lib/magic/magic-spider-silk-net';

export interface SilkWrapState {
  /** Increments at every genuine impact — re-triggers the unfold. */
  readonly seq: number;
  /** The trapped state has ended: play the restrained release, then clear. */
  readonly releasing: boolean;
  /** The user asked for reduced motion when the shot started. */
  readonly reduced: boolean;
}

export interface MagicSilkNetLayerProps {
  readonly side: 'front' | 'back';
  readonly theme: SilkNetTheme;
  readonly wrap: SilkWrapState;
  /** Fired once the release has finished (both layers may fire; idempotent). */
  readonly onReleaseDone: () => void;
}

export const MagicSilkNetLayer = memo(function MagicSilkNetLayer({
  side,
  theme,
  wrap,
  onReleaseDone,
}: MagicSilkNetLayerProps) {
  const rootRef = useRef<SVGGElement | null>(null);
  const doneRef = useRef(onReleaseDone);
  doneRef.current = onReleaseDone;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !wrap) return;
    const geom = silkNetLayerGeometry(theme, side);
    const anims: Animation[] = [];
    const timers: number[] = [];

    if (wrap.reduced) {
      // Reduced motion: the finished mesh simply crossfades in place.
      anims.push(root.animate(silkNetReducedFrames(!wrap.releasing), {
        duration: wrap.releasing ? SILK_NET.REDUCED_OUT_MS : SILK_NET.REDUCED_IN_MS,
        easing: 'linear',
        fill: 'both',
      }));
      if (wrap.releasing) {
        timers.push(window.setTimeout(() => doneRef.current(), SILK_NET.REDUCED_OUT_MS));
      }
      return () => {
        timers.forEach(t => window.clearTimeout(t));
        anims.forEach(a => a.cancel());
      };
    }

    if (wrap.releasing) {
      anims.push(root.animate(silkNetReleaseFrames(), {
        duration: SILK_NET.RELEASE_MS,
        easing: 'ease-out',
        fill: 'both',
      }));
      timers.push(window.setTimeout(() => doneRef.current(), SILK_NET.RELEASE_MS));
      return () => {
        timers.forEach(t => window.clearTimeout(t));
        anims.forEach(a => a.cancel());
      };
    }

    // ── Deployment: one-shot unfold per strand group, then elastic tighten.
    const nodes = Array.from(root.querySelectorAll<SVGGElement>('[data-msn]'));
    geom.groups.forEach((group, i) => {
      const node = nodes[i];
      if (!node) return;
      anims.push(node.animate(silkNetDeployFrames(group), {
        duration: group.duration,
        delay: group.delay,
        easing: 'linear',
        fill: 'both',
      }));
    });
    anims.push(root.animate(silkNetTightenFrames(), {
      duration: SILK_NET.TIGHTEN_MS,
      delay: SILK_NET.TIGHTEN_DELAY,
      easing: 'linear',
      fill: 'both',
    }));
    // Settle: cancel the finished animations — every last keyframe is the
    // identity, so the rendered result is the plain static art from here on.
    const span = silkNetDeploySpan(geom.groups);
    timers.push(window.setTimeout(() => {
      anims.forEach(a => a.cancel());
      anims.length = 0;
    }, span + 40));

    return () => {
      timers.forEach(t => window.clearTimeout(t));
      anims.forEach(a => a.cancel());
    };
  }, [wrap, theme, side]);

  const geom = silkNetLayerGeometry(theme, side);
  return (
    <g
      ref={rootRef}
      className={`silk-net silk-net-${side}`}
      data-silk-net={side}
      aria-hidden="true"
      pointerEvents="none"
      style={{ transformBox: 'fill-box', transformOrigin: '50% 55%' }}
    >
      {geom.groups.map(group => (
        <g
          key={group.key}
          data-msn={group.key}
          style={{
            transformBox: 'fill-box',
            transformOrigin: `${group.origin[0]}px ${group.origin[1]}px`,
          }}
        >
          {group.strands.map((s, i) => (
            <path
              key={i}
              d={s.d}
              fill="none"
              stroke={s.stroke}
              strokeOpacity={s.opacity}
              strokeWidth={s.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </g>
      ))}
    </g>
  );
});

export default MagicSilkNetLayer;
