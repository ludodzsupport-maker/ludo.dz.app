import { memo, useEffect, useId, useRef } from 'react';

import {
  SPIDER_BASE_ROTATION_DEG,
  SPIDER_SPAN_CELLS,
  currentSpiderTilt,
  subscribeSpiderTilt,
} from '../../lib/magic/magic-spider-config';

export interface MagicSpiderProps {
  /** Board-space centre of the spider's cell (cell column + 0.5). */
  x: number;
  /** Board-space centre of the spider's cell (cell row + 0.5). */
  y: number;
  /**
   * Degrees clockwise, ON TOP of the pose's own base rotation (head straight up
   * is rotation 0). Later steps use it to turn the animal toward travel.
   */
  rotation?: number;
  /** Overall span in cells. Defaults to the config value (1.5). */
  spanCells?: number;
  /**
   * True on the four light board skins (Classic, DZ, Normal, Flag). The body is
   * charcoal-to-black there and silver on the Neon board, which is the same
   * palette split the Switch arrows already use — a black spider would vanish
   * into the Neon path cells.
   */
  lightBoard?: boolean;
}

// ─── The Spider (Magic Mode tool #4, Step 1: look only) ───────────────────────
// An exact trace of the approved reference silhouette — not a redrawing.
//
// Source: the reference image supplied for this step (black spider on a light
// grey field, 593x517 px). Thresholded at luminance 110 and reduced to its
// largest blob, which drops two stray specks; the outline is a sub-pixel
// marching-squares contour simplified with Douglas-Peucker (2.0 px), so the
// needle tips and the angular knees survive while the vertex count stays low.
//
// - The reference's body axis points right; the shape is rotated -90 deg so the
//   head points UP by default. That axis is not horizontal in the reference
//   (-2.50 deg), so a second rotation of SPIDER_BASE_ROTATION_DEG (-2.25 deg)
//   about the waist squares the pose up: the abdomen->cephalothorax line ends
//   up under 0.1 deg off dead vertical. Both rotations are global — the legs, the
//   pose and the pivot are exactly the traced ones (no mirror, no symmetrising),
//   and later steps add their `rotation` prop on top of this base.
// - The pivot is the waist, the junction between abdomen and cephalothorax
//   (reference pixel 268, 264). That point is the group's origin, so it sits at
//   the centre of the cell and rotation turns the animal about its own body.
// - The path is normalised to a span of 1 art unit; the group scales it by
//   `spanCells` so the whole animal is 1.5 cells across by default.
// - Optical thickening: the reference's leg tips are far below one CSS pixel at
//   board size, so the outline was offset outward by SPIDER_LEG_OFFSET (0.06 CSS
//   px) before simplification. That keeps the traced shape and keeps the legs
//   from breaking up into dots on a phone. The offset is baked into the path:
//   applying it at runtime would need either a stroke (a halo, which is out) or
//   a second path (over the two-node budget), so the config constant records the
//   value and the trace re-runs if it ever changes.
//
// Two nodes: the silhouette and one soft static ground shadow ellipse. No halo,
// no filter, no animation, no image, no listener. pointer-events none; paints
// above the cells and tool markers, below the pawns.

/** The traced outline, normalised so the whole animal spans 1 art unit. */
// 88 vertices, 949 characters, one subpath, drawn with implicit lineto.
const SPIDER_D =
  'M.396 .292 .353 .256 .22 .171 .08 .053 .212 .054 .22 .047 .103 .029 .059 .027 .039 .016 .043 .00' +
  '2 .045 -.097 .054 -.148 .064 -.176 .063 -.192 .107 -.279 .075 -.243 .04 -.179 .014 -.048 -.029 -' +
  '.144 -.054 -.22 -.079 -.384 -.065 -.548 -.082 -.474 -.091 -.36 -.061 -.159 -.034 -.088 -.007 -.0' +
  '35 -.036 -.036 -.05 -.019 -.199 -.116 -.25 -.272 -.218 -.399 -.217 -.434 -.232 -.402 -.266 -.278' +
  ' -.259 -.229 -.227 -.143 -.229 -.12 -.222 -.107 -.178 -.07 -.052 .003 -.055 .015 -.169 .027 -.22' +
  '2 -.03 -.201 -.075 -.21 -.084 -.241 -.034 -.241 -.024 -.229 -.006 -.174 .05 -.157 .054 -.062 .03' +
  '5 -.052 .037 -.05 .05 -.12 .106 -.135 .159 -.135 .172 -.129 .179 -.105 .186 -.112 .161 -.104 .12' +
  '3 -.075 .102 -.079 .134 -.073 .155 -.1 .192 -.114 .225 -.11 .29 -.087 .382 -.022 .427 .048 .452 ' +
  '.033 .431 -.063 .375 -.086 .291 -.091 .241 -.075 .199 -.062 .182 -.034 .215 .003 .232 .045 .231 ' +
  '.073 .21 .086 .181 .087 .15 .077 .111 .05 .076 .054 .072 .222 .2 .353 .278 .385 .294Z';

export const MagicSpider = memo(function MagicSpider({
  x, y, rotation = 0, spanCells = SPIDER_SPAN_CELLS, lightBoard = true,
}: MagicSpiderProps) {
  // useId can return characters that are unsafe inside url(#…) — React 19 emits
  // «R1» — so the suffix is reduced to letters and digits.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const shadeId = `spider-shade-${uid}`;
  const shadowId = `spider-shadow-${uid}`;
  // Test-only fine tuning of the tilt: the store is always 0 in production, so
  // this subscribes to nothing and rewrites nothing — the transform below is the
  // shipped one. In a test build, a change writes the group's transform directly
  // instead of setting state, so no React render, no new node and no re-layout
  // of the board happens; the same pivot, the same centre, one attribute.
  const groupRef = useRef<SVGGElement | null>(null);
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;
  useEffect(() => {
    const apply = () => {
      const node = groupRef.current;
      if (!node) return;
      const tilt = currentSpiderTilt();
      node.setAttribute(
        'transform',
        `translate(${x} ${y}) rotate(${rotationRef.current + SPIDER_BASE_ROTATION_DEG + tilt}) scale(${spanCells})`,
      );
    };
    apply();
    return subscribeSpiderTilt(apply);
  }, [x, y, spanCells]);
  return (
    <g
      ref={groupRef}
      transform={`translate(${x} ${y}) rotate(${rotation + SPIDER_BASE_ROTATION_DEG}) scale(${spanCells})`}
      pointerEvents="none"
      aria-hidden="true"
    >
      <defs>
        {/* One ramp across the body: a dome, not a flat sticker. Ink follows
            the board skin so the animal never disappears into the cells. */}
        <radialGradient id={shadeId} cx="40%" cy="24%" r="82%">
          <stop offset="0" stopColor={lightBoard ? '#4a4a54' : '#cfd8e8'} />
          <stop offset="0.55" stopColor={lightBoard ? '#16161b' : '#7d8ba3'} />
          <stop offset="1" stopColor={lightBoard ? '#050507' : '#38445a'} />
        </radialGradient>
        {/* Ground shadow ramp: soft rim, no hard edge, no filter. */}
        <radialGradient id={shadowId}>
          <stop offset="0" stopColor="#12100c" stopOpacity={lightBoard ? 0.34 : 0.5} />
          <stop offset="1" stopColor="#12100c" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* ONE ground shadow, under the abdomen (the body's widest mass, just
          behind the waist), static, no filter. Nothing else is added. */}
      <ellipse cx="0.003" cy="0.203" rx="0.078" ry="0.022" fill={`url(#${shadowId})`} />
      <path d={SPIDER_D} fill={`url(#${shadeId})`} fillRule="nonzero"
        shapeRendering="geometricPrecision" />
    </g>
  );
});
