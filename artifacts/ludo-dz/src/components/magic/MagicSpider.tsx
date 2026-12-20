import { memo, useRef, type CSSProperties } from 'react';
import './magic-spider-alert.css';
import { spiderTrackNeighbors } from '../../lib/magic/magic-spider';

// The two connected track neighbors; the names preserve the existing priority
// clock (previous / next), rather than describing screen directions.
export type SpiderAlertSide = 'left' | 'right';

export function spiderAlertSideOfCell(
  cell: readonly [number, number] | null | undefined,
  neighbors: ReturnType<typeof spiderTrackNeighbors>,
): SpiderAlertSide | null {
  if (!cell) return null;
  const [previous, next] = neighbors;
  if (cell[0] === previous[0] && cell[1] === previous[1]) return 'left';
  if (cell[0] === next[0] && cell[1] === next[1]) return 'right';
  return null;
}

const ALERT_MARK_Y = 14;
/** Subtle "perk": the alert posture reads a few percent larger than rest. */
const ALERT_BODY_SCALE = 1.045;
/** Front legs swing toward the facing direction when the Spider locks on.
 *  Applied in each leg's own (mirrored) frame, so the pair stays symmetric. */
const ALERT_LEG_DEG = -8;

const UPPER_LEGS = [
  { d: 'M37 44 L28 33 L18 31 L5 11', joints: [[28, 33], [18, 31]] },
  { d: 'M41 43 L34 30 L28 15 L38 4', joints: [[34, 30], [28, 15]] },
  { d: 'M44 44 L50 31 L66 24 L95 14', joints: [[50, 31], [66, 24]] },
] as const;

function LegSet({
  mirrorY = false,
  frontClass,
  frontStyle,
  spiderWebPose = false,
}: {
  mirrorY?: boolean;
  /** Marker mode only: the FIRST leg (nearest the head) is the front leg. */
  frontClass?: string;
  frontStyle?: CSSProperties;
  /** Expose live Web Mortar pose hooks only while the Spider tool is enabled. */
  spiderWebPose?: boolean;
}) {
  return (
    <g transform={mirrorY ? 'translate(0 100) scale(1 -1)' : undefined}>
      {UPPER_LEGS.map(({ d, joints }, index) => {
        const legArt = (
          <>
            {/* Silver edge over a charcoal core gives the same silhouette contrast
                on both the dark Neon/DZ boards and the pale Classic/Normal boards. */}
            <path d={d} stroke="#d1d9d9" strokeWidth="4.8" />
            <path d={d} stroke="#29343b" strokeWidth="3.2" />
            {joints.map(([cx, cy]) => (
              <g key={`${cx}-${cy}`}>
                <circle cx={cx} cy={cy} r="2.65" fill="#d1d9d9" />
                <circle cx={cx} cy={cy} r="1.65" fill="#29343b" />
              </g>
            ))}
          </>
        );
        return (
          <g key={d}
            className={index === 0 ? frontClass : undefined}
            style={index === 0 ? frontStyle : undefined}
            fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Keep the awareness front-leg style on its existing outer group;
                the optional inner wrapper is a separate Web Mortar transform
                layer, so the two visual effects compose rather than overwrite. */}
            {spiderWebPose
              ? <g data-spider-web-leg={`${mirrorY ? 'lower' : 'upper'}-${index}`}>{legArt}</g>
              : legArt}
          </g>
        );
      })}
    </g>
  );
}

/**
 * The alert symbol: a small custom cartoon exclamation mark drawn centred on
 * its own origin (never an emoji or a text glyph). Warm gold body, the
 * Spider's own charcoal outline for contrast on all five themes, one restrained
 * light glint, and a clearly separated dot. Static once it has popped in.
 * Sized ≈ 36 × 16 viewBox units — about 8 px tall on a 23 px phone cell.
 */
function SpiderAlertMark() {
  return (
    <g stroke="#29343b" strokeWidth="2.4" strokeLinejoin="round">
      {/* Tapered, rounded bar: wide rounded top, narrower rounded foot. */}
      <path
        d="M -7,-9.8 A 7 7 0 0 1 7,-9.8 L 4.6,-3.4 A 4.6 4.6 0 0 1 -4.6,-3.4 Z"
        fill="#ffc53d"
      />
      {/* Single soft glint — no glow, no blur, no filter. */}
      <ellipse cx="-2.4" cy="-11.6" rx="2.1" ry="3"
        transform="rotate(-20 -2.4 -11.6)"
        fill="#fff6d0" stroke="none" opacity="0.8" />
      {/* Clearly separated dot. */}
      <circle cx="0" cy="11.6" r="5" fill="#ffc53d" />
    </g>
  );
}

/**
 * Flat top-view spider in a 100 × 100 box, based on the supplied reference:
 * two distinct graphite body sections, six long jointed legs (three per side),
 * and restrained pale carapace/eye details. No filters, gradients or animation.
 *
 * `alertSide` is the awareness pose channel (visual-only):
 *   • omitted (the setup-list icon)  → the exact original, untouched markup;
 *   • `null` (board marker at rest)  → same artwork inside inert transform
 *     wrappers, so a later state change has something to transition from;
 *   • `'left' | 'right'`             → turned toward that detection cell, front
 *     legs raised, exclamation mark popped in above the head.
 * Every wrapper is an identity transform at rest, so State A renders exactly
 * the accepted resting artwork.
 */
export const MagicSpider = memo(function MagicSpider({
  alertSide,
  alertAngle = 0,
  spiderWebPose = false,
}: {
  alertSide?: SpiderAlertSide | null;
  alertAngle?: number;
  /** Adds dormant pose hooks only when the live Web Mortar tool is enabled. */
  spiderWebPose?: boolean;
}) {
  // `undefined` = setup-list icon path: byte-identical legacy markup.
  const alertMode = alertSide !== undefined;
  const alert = alertMode && alertSide !== null;
  // The mark keeps its last real side across an attack suppression so it never
  // slides back to a default while it is hidden.
  const lastAngleRef = useRef(0);
  if (alertSide != null) lastAngleRef.current = alertAngle;

  const frontClass = alertMode ? 'msa-frontleg' : undefined;
  const frontStyle: CSSProperties | undefined = alertMode
    ? { transform: `rotate(${alert && alertSide ? ALERT_LEG_DEG : 0}deg)` }
    : undefined;
  const bodyStyle: CSSProperties | undefined = alertMode
    ? {
        transform: `rotate(${alert && alertSide ? alertAngle : 0}deg)`
          + ` scale(${alert ? ALERT_BODY_SCALE : 1})`,
      }
    : undefined;
  const markStyle: CSSProperties | undefined = alertMode
    ? {
        transform: `translate(${50 - 10.5 * Math.cos((alertSide != null ? alertAngle : lastAngleRef.current) * Math.PI / 180)}px, ${ALERT_MARK_Y}px)`
          + ` scale(${alert ? 1 : 0})`,
        opacity: alert ? 1 : 0,
      }
    : undefined;

  const legs = (
    <>
      <LegSet frontClass={frontClass} frontStyle={frontStyle} spiderWebPose={spiderWebPose} />
      <LegSet mirrorY frontClass={frontClass} frontStyle={frontStyle} spiderWebPose={spiderWebPose} />
    </>
  );
  const abdomen = (
    <>
      {/* The larger oval abdomen sits behind the smaller, tapered head. */}
      <ellipse cx="64" cy="50" rx="17.6" ry="13.4" fill="#d1d9d9" />
      <ellipse cx="64" cy="50" rx="15.5" ry="11.8" fill="#283239" />
      <path d="M51 45 C57 38 69 37 77 43 C69 41 60 44 55 49 Z"
        fill="#758187" opacity="0.68" />
      <ellipse cx="57" cy="44.5" rx="4.4" ry="2.2"
        transform="rotate(-22 57 44.5)" fill="#a1adb0" opacity="0.32" />
      <path d="M54 56 Q64 62 74 55" fill="none"
        stroke="#151e23" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <path d="M63 61 Q64 63 65 61" fill="none"
        stroke="#879499" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
    </>
  );
  const front = (
    <>
      {/* Narrow waist and smaller cephalothorax; the pale rim stays subtle. */}
      <path d="M47 44 Q50 45 52 48 L52 52 Q50 55 47 56 L45 52 L45 48 Z"
        fill="#d1d9d9" />
      <path d="M46.5 45.5 Q49 46 50.5 48.5 L50.5 51.5 Q49 54 46.5 54.5 L46 51.5 L46 48.5 Z"
        fill="#202a30" />
      <ellipse cx="39.5" cy="50" rx="10.2" ry="9.3" fill="#d1d9d9" />
      <path d="M33 43.5 Q38 40 44.5 42.6 L48.5 47 Q50 50 48 53.5 Q45.5 59 39 59.2 Q32.5 58 30.5 52.5 Q30 47.5 33 43.5 Z"
        fill="#354149" stroke="#202a30" strokeWidth="0.9" />
      <path d="M34.5 45 Q39 42.3 44 44" fill="none"
        stroke="#8d9a9e" strokeWidth="1.35" strokeLinecap="round" opacity="0.76" />
      <path d="M36 50 Q41 51 46 49" fill="none"
        stroke="#1b242a" strokeWidth="1.1" strokeLinecap="round" opacity="0.72" />

      {/* Small pale eye glints and paired palps at the forward edge. */}
      <circle cx="31.8" cy="47.4" r="1.55" fill="#d6dedd" stroke="#1b242a" strokeWidth="0.75" />
      <circle cx="31.8" cy="52.6" r="1.55" fill="#d6dedd" stroke="#1b242a" strokeWidth="0.75" />
      <circle cx="32" cy="47.5" r="0.58" fill="#f1f3ed" />
      <circle cx="32" cy="52.5" r="0.58" fill="#f1f3ed" />
      <path d="M31 48.4 Q27.5 46.6 26.8 44.8 M31 51.6 Q27.5 53.4 26.8 55.2"
        fill="none" stroke="#d1d9d9" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M31 48.4 Q27.5 46.6 26.8 44.8 M31 51.6 Q27.5 53.4 26.8 55.2"
        fill="none" stroke="#29343b" strokeWidth="1.55" strokeLinecap="round" />
    </>
  );
  const body = spiderWebPose ? (
    <>
      <g data-spider-web-part="legs">{legs}</g>
      <g data-spider-web-part="abdomen">{abdomen}</g>
      <g data-spider-web-part="front">{front}</g>
    </>
  ) : (
    <>
      {legs}
      {abdomen}
      {front}
    </>
  );

  return (
    <g aria-hidden="true" pointerEvents="none" data-spider-web-actor={spiderWebPose ? 'true' : undefined}>
      {alertMode ? <g className="msa-body" style={bodyStyle}>{body}</g> : body}
      {alertMode && (
        <g className={alert ? 'msa-mark' : 'msa-mark is-leaving'} style={markStyle}>
          <SpiderAlertMark />
        </g>
      )}
    </g>
  );
});

/** One-cell, pointer-transparent board marker; the same artwork as the list icon. */
export const MagicSpiderMarker = memo(function MagicSpiderMarker({
  cell,
  pounceActive = false,
  alertSide = null,
  spiderWebPose = false,
}: {
  cell: readonly [number, number];
  pounceActive?: boolean;
  /** Which adjacent cell the Spider is watching; null = resting (State A/D). */
  alertSide?: SpiderAlertSide | null;
  /** Expose the real marker as the live Web Mortar's source actor. */
  spiderWebPose?: boolean;
}) {
  const [row, column] = cell;
  const neighbor = alertSide ? spiderTrackNeighbors(cell)[alertSide === 'left' ? 0 : 1] : null;
  const turn = neighbor ? Math.atan2(neighbor[0] - row, neighbor[1] - column) * 180 / Math.PI - 180 : 0;
  const alertAngle = ((turn + 540) % 360) - 180 || 0;
  const facingAngle = alertAngle === -180 ? 180 : alertAngle;
  // State F — the attack owns the board: the pose relaxes and the mark drops
  // the instant the pounce mounts, and when it ends the pose re-establishes
  // from the current detection-cell state (no re-derivation needed here: the
  // parent's state already reflects every committed position).
  const effectiveSide = pounceActive ? null : alertSide;
  return (
    <svg x={column} y={row} width="1" height="1" viewBox="0 0 100 100"
      overflow="visible" pointerEvents="none" aria-hidden="true"
      className={pounceActive ? 'magic-spider-resting-handoff' : undefined}
      data-spider-resting={pounceActive ? 'handoff' : undefined}
      data-spider-web-source={spiderWebPose ? 'true' : undefined}>
      <MagicSpider alertSide={effectiveSide} alertAngle={facingAngle} spiderWebPose={spiderWebPose} />
    </svg>
  );
});
