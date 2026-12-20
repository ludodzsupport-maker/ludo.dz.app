// ─── Magic Mode tool selection (pure, no React) ──────────────────────────────
// Magic Mode can run a subset of its four tools: the magic dice markers
// (ivory + red count as ONE tool), the teleport gate, the Switch tile, and the Spider.
// The player picks the subset once in the setup sheet; it stays fixed for the
// whole match and is stored on GameConfig so the existing saved-game snapshot
// carries it automatically.
//
// Old saves have no `magicTools` field at all: they resolve to ALL tools
// active, exactly like Magic Mode behaved before this field existed.

export interface MagicToolFlags {
  readonly dice: boolean;
  readonly gate: boolean;
  readonly switch: boolean;
  readonly spider?: boolean; // Absent in older saves; enabled by default.
}

export const ALL_MAGIC_TOOLS: MagicToolFlags = Object.freeze({
  dice: true,
  gate: true,
  switch: true,
  spider: true,
});

/** Approved selection for a fresh match setup. */
export const DEFAULT_NEW_MATCH_MAGIC_TOOLS: MagicToolFlags = Object.freeze({
  dice: true,
  gate: true,
  switch: true,
  spider: false,
});

/**
 * Enforce setup-only invariants at the new-match boundary.
 * Runtime resolution deliberately does not use this: restored matches may
 * legitimately contain all four tools and must retain their saved selection.
 */
export function normalizeNewMatchMagicTools(
  tools: MagicToolFlags | undefined,
): MagicToolFlags {
  if (!tools) return DEFAULT_NEW_MATCH_MAGIC_TOOLS;
  const normalized = {
    dice: tools.dice === true,
    gate: tools.gate === true,
    switch: tools.switch === true,
    spider: tools.spider !== false,
  };
  const activeCount = Number(normalized.dice) + Number(normalized.gate)
    + Number(normalized.switch) + Number(normalized.spider);
  return activeCount === 0 || activeCount > 3
    ? DEFAULT_NEW_MATCH_MAGIC_TOOLS
    : normalized;
}

export const NO_MAGIC_TOOLS: MagicToolFlags = Object.freeze({
  dice: false,
  gate: false,
  switch: false,
  spider: false,
});

/**
 * Resolve the effective tools for a match.
 *   • Magic Mode off  → no tool at all (all false), independent of any field.
 *   • Magic Mode on, field absent (old save) → all four active.
 *   • Magic Mode on, field present → the stored booleans.
 *   • Defensive invariant: "at least one tool stays active while Magic Mode is
 *     on" — an impossible all-false config falls back to all active instead of
 *     producing a silent, tool-less Magic Mode.
 */
export function resolveMagicTools(
  magicMode: boolean | undefined,
  tools: MagicToolFlags | undefined,
): MagicToolFlags {
  if (magicMode !== true) return NO_MAGIC_TOOLS;
  if (!tools) return ALL_MAGIC_TOOLS;
  const dice = tools.dice === true;
  const gate = tools.gate === true;
  const switchTool = tools.switch === true;
  const spider = tools.spider !== false;
  if (!dice && !gate && !switchTool && tools.spider !== true) return ALL_MAGIC_TOOLS;
  return { dice, gate, switch: switchTool, spider };
}

/**
 * Optional-field validator for the saved config (same shape/style as the
 * other saved-game validators): present → existing three booleans plus an optional Spider boolean.
 * Absent → accepted (old saves, all tools active). A valid-shaped all-false
 * value is accepted here and normalised to all-on by resolveMagicTools, so a
 * strange save is never thrown away — the player just keeps all four tools.
 */
export function isValidMagicToolFlags(value: unknown): value is MagicToolFlags {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.dice === 'boolean'
    && typeof candidate.gate === 'boolean'
    && typeof candidate.switch === 'boolean'
    && (candidate.spider === undefined || typeof candidate.spider === 'boolean');
}
