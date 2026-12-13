import { memo } from "react";
import "./magic-switch-target.css";
import type { MagicSwitchSelectionTarget } from "../../lib/magic/magic-switch-selection-store";

/** Palette matched to the Step 2 marker's active cyan, one step brighter. */
const RING_CYAN = "#65F5EA";
const RING_INNER = "#D8FFFA";

interface Props {
  targets: readonly MagicSwitchSelectionTarget[];
  /**
   * Step 4: the selection has closed and the swap is playing. The field stays
   * on screen for the length of the exchange and fades out with it, instead of
   * disappearing the instant the choice resolved.
   */
  fading?: boolean;
}

/**
 * The field ring under every eligible pawn — a tiny, flat version of the
 * marker's ring. One SVG group per pawn, stroke-only (plus one low-opacity
 * wash ellipse), animated by two CSS keyframes that touch nothing but
 * transform and opacity. The whole group unmounts with the selection, so a
 * resting board has exactly zero of these nodes and zero `will-change`.
 *
 * Rendered inside the board SVG, immediately before the pawn tokens, so it
 * paints under every pawn (the ring reads as the pawn's "field", never as a
 * badge on top of it).
 */
export const MagicSwitchTargetRings = memo(function MagicSwitchTargetRings({ targets, fading = false }: Props) {
  if (targets.length === 0) return null;
  return (
    <g data-testid="magic-switch-target-rings" pointerEvents="none" aria-hidden="true">
      {targets.map((target) => (
        <g
          key={target.pid}
          data-magic-switch-target-pid={target.pid}
          transform={`translate(${target.x} ${target.y})`}
          className={fading ? "magic-switch-target magic-switch-target--fading" : "magic-switch-target"}
        >
          {/* Wash: the field itself — a wide, soft cyan disc the pawn stands in. */}
          <ellipse
            className="magic-switch-target__wash"
            rx={0.44}
            ry={0.40}
            fill={RING_CYAN}
            fillOpacity={0.13}
            transform="translate(0 0.085)"
          />
          {/* Ring: a wide flat ellipse around the pawn's feet, so it reads as
              a ground field rather than a badge on the body. The pawn body is
              ~0.33 units wide, so 0.46 clears it on every theme. */}
          <g className="magic-switch-target__pulse" transform="translate(0 0.085)">
            <ellipse
              rx={0.455}
              ry={0.395}
              fill="none"
              stroke={RING_CYAN}
              strokeWidth={0.030}
              strokeOpacity={0.95}
            />
            <ellipse
              rx={0.360}
              ry={0.300}
              fill="none"
              stroke={RING_INNER}
              strokeWidth={0.012}
              strokeOpacity={0.42}
            />
            {/* Two bright leading arcs (upper-left / lower-right) — the
                marker's rim highlight, scaled to the field. */}
            <path
              d="M -0.395 -0.175 A 0.455 0.395 0 0 1 -0.150 -0.385"
              fill="none"
              stroke={RING_INNER}
              strokeWidth={0.022}
              strokeLinecap="round"
              strokeOpacity={0.92}
            />
            <path
              d="M 0.395 0.175 A 0.455 0.395 0 0 1 0.150 0.385"
              fill="none"
              stroke={RING_INNER}
              strokeWidth={0.016}
              strokeLinecap="round"
              strokeOpacity={0.55}
            />
          </g>
        </g>
      ))}
    </g>
  );
});

export default MagicSwitchTargetRings;
