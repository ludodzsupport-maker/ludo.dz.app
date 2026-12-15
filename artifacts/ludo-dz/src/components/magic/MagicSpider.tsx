import { memo, useEffect, useRef } from 'react';

import './MagicSpider.css';

import {
  currentSpiderHidden,
  currentSpiderTilt,
  SPIDER_BASE_ROTATION_DEG,
  SPIDER_BODY_D,
  SPIDER_INK,
  SPIDER_PATH_SPAN,
  SPIDER_SILVER,
  SPIDER_SPAN_CELLS,
} from '../../lib/magic/magic-spider-config';
import { cancelMagicSpider, getSpiderLegRestAngles, getSpiderLegSegmentLengths, SPIDER_LEG_ARTICULATION } from './magic-spider-motion';

interface MagicSpiderProps {
  /** Board-space X of the spider's waist pivot (cell centre). */
  x: number;
  /** Board-space Y of the spider's waist pivot (cell centre). */
  y: number;
  /** Clockwise orientation in degrees; 0 = traced head-up orientation. */
  rotation?: number;
  /** On-screen span of the animal in board cells. */
  spanCells?: number;
  /** Fill follows the board palette: ink on dark boards, silver on Neon. */
  lightBoard?: boolean;
}

const fmt = (n: number) => n.toFixed(3);

/** Static at rest. All motion is explicitly requested via the inspection API. */
export const MagicSpider = memo(function MagicSpider({
  x,
  y,
  rotation = 0,
  spanCells = SPIDER_SPAN_CELLS,
  lightBoard = true,
}: MagicSpiderProps) {
  const rigRef = useRef<SVGGElement>(null);
  useEffect(() => {
    const root = rigRef.current;
    return () => cancelMagicSpider(root);
  }, [x, y, rotation, spanCells]);

  const angle = rotation + SPIDER_BASE_ROTATION_DEG + currentSpiderTilt();
  const scale = spanCells / SPIDER_PATH_SPAN;
  const fill = lightBoard ? SPIDER_INK : SPIDER_SILVER;
  const className = ['magic-spider-rig', currentSpiderHidden() && 'magic-spider-suppressed']
    .filter(Boolean).join(' ');

  return (
    <g
      ref={rigRef}
      transform={`translate(${x} ${y})${angle !== 0 ? ` rotate(${angle})` : ''} scale(${scale})`}
      className={className}
      pointerEvents="none"
      aria-hidden="true"
      data-testid="magic-spider-rig"
    >
      {/* Contact patch is fixed to the board; no filters or animated effects. */}
      <ellipse className="magic-spider-ground-shadow" cx="0" cy="7" rx="10.5" ry="13" />
      <g className="magic-spider-contacts">
        {SPIDER_LEG_ARTICULATION.map(leg => (
          <ellipse
            key={leg.id}
            data-spider-contact={leg.id}
            cx={leg.foot.x}
            cy={leg.foot.y}
            rx="2.25"
            ry="1.1"
            opacity="0.16"
          />
        ))}
      </g>
      {SPIDER_LEG_ARTICULATION.map(leg => {
        const { femur: l1, tibia: l2 } = getSpiderLegSegmentLengths(leg);
        const { hipDeg: firstAngle, kneeDeg } = getSpiderLegRestAngles(leg);
        const secondAngle = kneeDeg - firstAngle;
        const femurWidth = leg.id.endsWith('1') || leg.id.endsWith('4') ? 3.2 : 3.5;
        const tibiaWidth = leg.id.endsWith('1') || leg.id.endsWith('4') ? 2.4 : 2.7;
        return (
          <g key={leg.id} data-spider-leg={leg.id}>
            <g data-spider-hip transform={`translate(${fmt(leg.hip.x)} ${fmt(leg.hip.y)})`}>
              <g data-spider-femur transform={`rotate(${fmt(firstAngle)})`}>
                <path d={`M0 0 H${fmt(l1)}`} stroke={fill} strokeWidth={femurWidth} strokeLinecap="round" fill="none" />
                <circle cx="0" cy="0" r="1.55" fill={fill} />
                <g data-spider-knee transform={`translate(${fmt(l1)} 0)`}>
                  <circle cx="0" cy="0" r="1.35" fill={fill} />
                  <g data-spider-tibia transform={`rotate(${fmt(secondAngle)})`}>
                    <path d={`M0 0 H${fmt(l2)}`} stroke={fill} strokeWidth={tibiaWidth} strokeLinecap="round" fill="none" />
                    <g data-spider-toe transform={`translate(${fmt(l2)} 0)`}>
                      <ellipse cx="0" cy="0" rx="1.55" ry="1.05" fill={fill} />
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>
        );
      })}
      <g data-spider-body className="magic-spider-body" transform="rotate(0)">
        {/* Board contact darkness gives the compact trunk visible mass. */}
        <ellipse data-spider-body-contact cx="0" cy="5" rx="8.2" ry="11.5" className="magic-spider-body-contact" />
        <path d={SPIDER_BODY_D} fill={fill} />
      </g>
    </g>
  );
});
