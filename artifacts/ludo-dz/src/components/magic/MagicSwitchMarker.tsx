import { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  MAGIC_SWITCH_ARROW_BOTTOM,
  MAGIC_SWITCH_ARROW_PALETTE,
  MAGIC_SWITCH_ARROW_TOP,
  MAGIC_SWITCH_ARROW_VIEWBOX_SIZE,
  type MagicSwitchMarkerHandoffHandle,
} from './magic-switch-geometry';
import './magic-switch-marker.css';

interface Props {
  cell: readonly [number, number];
  paused: boolean;
  lightBoard: boolean;
  /** Relocation visual: 'out' fades away at the old cell, 'in' fades in at the
   *  new cell, 'hidden' keeps it invisible (swap in progress), 'idle' = normal. */
  phase?: 'idle' | 'out' | 'in' | 'hidden';
}

/** A self-clipping, pointer-transparent visual; no game logic lives here. */
const MagicSwitchMarker = memo(forwardRef<MagicSwitchMarkerHandoffHandle, Props>(function MagicSwitchMarker(
  { cell, paused, lightBoard, phase = 'idle' },
  forwardedRef,
) {
  const ref = useRef<SVGSVGElement>(null);
  const arrowsRef = useRef<SVGGElement>(null);
  const floatRef = useRef<SVGGElement>(null);
  const handoffAnimationRef = useRef<Animation | null>(null);
  const [visible, setVisible] = useState(false);
  const palette = lightBoard ? MAGIC_SWITCH_ARROW_PALETTE.light : MAGIC_SWITCH_ARROW_PALETTE.dark;

  useImperativeHandle(forwardedRef, () => ({
    setArrowOpacity(opacity, durationMs, easing) {
      const element = arrowsRef.current;
      if (!element) return;
      const target = Math.max(0, Math.min(1, opacity));
      const marker = ref.current;
      const float = floatRef.current;
      const floatAnimation = () => float?.getAnimations()
        .find(animation => (animation as CSSAnimation).animationName === 'magic-switch-float');
      if (target < 0.5 && marker && !marker.classList.contains('magic-switch--handoff')) {
        marker.classList.add('magic-switch--handoff');
        const animation = floatAnimation();
        if (animation) {
          animation.pause();
          animation.currentTime = 0;
        }
      } else if (target >= 0.5 && marker?.classList.contains('magic-switch--handoff')) {
        marker.classList.remove('magic-switch--handoff');
        floatAnimation()?.play();
      }
      const current = Number(window.getComputedStyle(element).opacity);
      handoffAnimationRef.current?.cancel();
      handoffAnimationRef.current = null;
      element.style.opacity = String(Number.isFinite(current) ? current : 1);
      if (typeof element.animate === 'function' && durationMs > 0) {
        handoffAnimationRef.current = element.animate(
          [{ opacity: Number.isFinite(current) ? current : 1 }, { opacity: target }],
          { duration: durationMs, easing, fill: 'forwards' },
        );
      } else {
        element.style.opacity = String(target);
      }
    },
  }), []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let intersecting = typeof IntersectionObserver === 'undefined';
    let pageVisible = document.visibilityState !== 'hidden';
    const update = () => setVisible(intersecting && pageVisible);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      intersecting = entries[0]?.isIntersecting === true;
      update();
    });
    observer?.observe(element);
    const onVisibility = () => { pageVisible = document.visibilityState !== 'hidden'; update(); };
    const onHide = () => { pageVisible = false; update(); };
    const onShow = () => { pageVisible = document.visibilityState !== 'hidden'; update(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pageshow', onShow);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('pageshow', onShow);
    };
  }, []);

  useEffect(() => () => {
    handoffAnimationRef.current?.cancel();
    handoffAnimationRef.current = null;
    if (arrowsRef.current) arrowsRef.current.style.opacity = '1';
  }, []);

  const relocClass =
    phase === 'out' ? 'magic-switch__reloc-out'
    : phase === 'in' ? 'magic-switch__reloc-in'
    : phase === 'hidden' ? 'magic-switch__reloc-hidden'
    : undefined;

  return (
    <svg ref={ref} x={cell[1]} y={cell[0]} width="1" height="1"
      viewBox={`0 0 ${MAGIC_SWITCH_ARROW_VIEWBOX_SIZE} ${MAGIC_SWITCH_ARROW_VIEWBOX_SIZE}`}
      overflow="hidden" pointerEvents="none" aria-hidden="true"
      className={paused || !visible ? 'magic-switch magic-switch--still' : 'magic-switch'}>
      <g className={relocClass}>
      <defs>
        <linearGradient id="magic-switch-fill" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={palette.start}/>
          <stop offset="1" stopColor={palette.end}/>
        </linearGradient>
        <radialGradient id="magic-switch-base">
          <stop stopColor="#071D2A" stopOpacity="0.48"/><stop offset="1" stopColor="#071D2A" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="55" rx="41" ry="37" fill="url(#magic-switch-base)"/>
      <g fill="none" stroke={MAGIC_SWITCH_ARROW_PALETTE.dark.start} strokeWidth="1.6" opacity="0.58">
        <ellipse cx="50" cy="70" rx="31" ry="10"/>
        <ellipse cx="50" cy="70" rx="23" ry="6.5"/>
        <path d="M23 61 Q28 55 37 54 M63 83 Q73 82 79 76"
          stroke={MAGIC_SWITCH_ARROW_PALETTE.accent} strokeLinecap="round"/>
      </g>
      <ellipse className="magic-switch__pulse" cx="50" cy="70" rx="29" ry="9"
        fill="none" stroke={MAGIC_SWITCH_ARROW_PALETTE.highlight} strokeWidth="1.5"/>
      <g ref={arrowsRef} style={{ opacity: 1 }}>
        <g ref={floatRef} className="magic-switch__float" fill="url(#magic-switch-fill)"
          stroke={palette.stroke} strokeWidth={lightBoard ? '2.5' : '1.5'} strokeLinejoin="round">
          <path d={MAGIC_SWITCH_ARROW_TOP}/>
          <path d={MAGIC_SWITCH_ARROW_BOTTOM}/>
          {lightBoard && (
            <path d={`${MAGIC_SWITCH_ARROW_TOP} ${MAGIC_SWITCH_ARROW_BOTTOM}`}
              fill="none" stroke={MAGIC_SWITCH_ARROW_PALETTE.highlight} strokeWidth="0.8"/>
          )}
        </g>
      </g>
      </g>
    </svg>
  );
}));

export default MagicSwitchMarker;
