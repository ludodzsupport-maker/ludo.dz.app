// ─── Magic Mode per-tool selection ────────────────────────────────────────────
//
// Magic Mode can be narrowed to a subset of its three tools. The set is part
// of the match configuration (saved with the game, restored with it) and is
// also remembered as a setup preference between sessions, following the same
// guarded-localStorage pattern as lib/board-style-pref.
//
// Invariants:
//   • At least ONE tool is always ON — an all-OFF set would be identical to
//     Magic Mode off, so the UI refuses it and every reader below treats it as
//     corruption and falls back to all-ON.
//   • Missing or corrupt data (fresh install, private mode, an old save that
//     predates the field) resolves to all-ON: exactly how every Magic Mode
//     match was played before this option existed.

export type MagicToolId = 'dice' | 'gate' | 'switch';

export interface MagicTools {
  /** Magic Dice — normal + red marker pair (one tool). */
  dice: boolean;
  /** Teleport Gate. */
  gate: boolean;
  /** Switch. */
  switch: boolean;
}

/** The default for fresh installs and for saves written before this field. */
export const ALL_MAGIC_TOOLS: MagicTools = { dice: true, gate: true, switch: true };

/** Every tool off — used when Magic Mode itself is off (never persisted). */
export const NO_MAGIC_TOOLS: MagicTools = { dice: false, gate: false, switch: false };

export const MAGIC_TOOL_IDS: readonly MagicToolId[] = ['dice', 'gate', 'switch'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Normalize any value into a valid MagicTools. Non-boolean fields fall back to
 * ON (safe default), and an all-OFF set collapses to all-ON. Always returns a
 * fresh object so callers may freely spread/mutate their copy.
 */
export function resolveMagicTools(value: unknown): MagicTools {
  if (!isRecord(value)) return { ...ALL_MAGIC_TOOLS };
  const field = (key: MagicToolId): boolean => (typeof value[key] === 'boolean' ? value[key] : true);
  const tools: MagicTools = {
    dice: field('dice'),
    gate: field('gate'),
    switch: field('switch'),
  };
  if (!tools.dice && !tools.gate && !tools.switch) return { ...ALL_MAGIC_TOOLS };
  return tools;
}

/**
 * Loose gate for the saved-game validator: the field is optional and only has
 * to be an object when present — every read normalizes through
 * `resolveMagicTools`, so a corrupt value degrades to all-ON instead of
 * discarding the player's match.
 */
export function isValidMagicToolsField(value: unknown): boolean {
  return value === undefined || isRecord(value);
}

// ── Persisted setup preference (guarded storage, board-style-pref pattern) ──

export const MAGIC_TOOLS_STORAGE_KEY = 'ludo-dz:magic-tools';

/** Read the stored tool selection; missing/corrupt storage → all ON. */
export function readStoredMagicTools(): MagicTools {
  if (typeof window === 'undefined') return { ...ALL_MAGIC_TOOLS };
  try {
    const raw = window.localStorage.getItem(MAGIC_TOOLS_STORAGE_KEY);
    if (!raw) return { ...ALL_MAGIC_TOOLS };
    return resolveMagicTools(JSON.parse(raw));
  } catch {
    return { ...ALL_MAGIC_TOOLS };
  }
}

/** Persist the tool selection. Failures are ignored (private mode, quota…). */
export function writeStoredMagicTools(tools: MagicTools): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MAGIC_TOOLS_STORAGE_KEY, JSON.stringify(resolveMagicTools(tools)));
  } catch {
    // Preference simply doesn't persist; the session still uses the state copy.
  }
}
