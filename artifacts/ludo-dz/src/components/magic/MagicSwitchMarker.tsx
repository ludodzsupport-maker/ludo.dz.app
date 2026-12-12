import { memo, useEffect, useRef, useState } from 'react';
import './magic-switch-marker.css';

interface Props {
  cell: readonly [number, number];
  paused: boolean;
  lightBoard: boolean;
}

const ARROW_TOP = 'M22 39 C27 28 37 23 49 23 H66 V17 L79 29 L66 41 V35 H49 C39 35 32 38 28 45 Z';
const ARROW_BOTTOM = 'M78 50 C73 61 63 66 51 66 H34 V72 L21 60 L34 48 V54 H51 C61 54 68 51 72 44 Z';

/** A self-clipping, pointer-transparent visual; no game logic lives here. */
const MagicSwitchMarker = memo(function MagicSwitchMarker({ cell, paused, lightBoard }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);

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

  return (
    <svg ref={ref} x={cell[1]} y={cell[0]} width="1" height="1" viewBox="0 0 100 100"
      overflow="hidden" pointerEvents="none" aria-hidden="true"
      className={paused || !visible ? 'magic-switch magic-switch--still' : 'magic-switch'}>
      <defs>
        <linearGradient id="magic-switch-fill" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={lightBoard ? '#19BDB5' : '#65F5EA'}/>
          <stop offset="1" stopColor={lightBoard ? '#087C79' : '#12AFA9'}/>
        </linearGradient>
        <radialGradient id="magic-switch-base">
          <stop stopColor="#071D2A" stopOpacity="0.48"/><stop offset="1" stopColor="#071D2A" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="55" rx="41" ry="37" fill="url(#magic-switch-base)"/>
      <g fill="none" stroke="#65F5EA" strokeWidth="1.6" opacity="0.58">
        <ellipse cx="50" cy="70" rx="31" ry="10"/>
        <ellipse cx="50" cy="70" rx="23" ry="6.5"/>
        <path d="M23 61 Q28 55 37 54 M63 83 Q73 82 79 76" stroke="#E8C98B" strokeLinecap="round"/>
      </g>
      <ellipse className="magic-switch__pulse" cx="50" cy="70" rx="29" ry="9"
        fill="none" stroke="#D8FFFA" strokeWidth="1.5"/>
      <g className="magic-switch__float" fill="url(#magic-switch-fill)"
        stroke={lightBoard ? '#07565A' : '#D8FFFA'} strokeWidth={lightBoard ? '2.5' : '1.5'} strokeLinejoin="round">
        <path d={ARROW_TOP}/>
        <path d={ARROW_BOTTOM}/>
        {lightBoard && <path d={`${ARROW_TOP} ${ARROW_BOTTOM}`} fill="none" stroke="#D8FFFA" strokeWidth="0.8"/>}
      </g>
    </svg>
  );
});

export default MagicSwitchMarker;
