export const MAGIC_SWITCH_ARROW_VIEWBOX_SIZE = 100;

export const MAGIC_SWITCH_ARROW_TOP = 'M22 39 C27 28 37 23 49 23 H66 V17 L79 29 L66 41 V35 H49 C39 35 32 38 28 45 Z';
export const MAGIC_SWITCH_ARROW_BOTTOM = 'M78 50 C73 61 63 66 51 66 H34 V72 L21 60 L34 48 V54 H51 C61 54 68 51 72 44 Z';

// Exact path-box centres keep the active overlay's first pose identical to the
// cell marker before each arrow unfolds to the orbit radius.
export const MAGIC_SWITCH_ARROW_CENTRES = {
  top: [50.5, 31] as const,
  bottom: [49.5, 58] as const,
};

export const MAGIC_SWITCH_ARROW_PALETTE = {
  dark: {
    start: '#65F5EA',
    end: '#12AFA9',
    stroke: '#D8FFFA',
  },
  light: {
    start: '#19BDB5',
    end: '#087C79',
    stroke: '#07565A',
  },
  accent: '#E8C98B',
  highlight: '#D8FFFA',
} as const;

export interface MagicSwitchMarkerHandoffHandle {
  /** Fade only the marker arrows while the active overlay takes over. */
  setArrowOpacity: (opacity: number, durationMs: number, easing: string) => void;
}
