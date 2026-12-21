// ─── Double-canon / البارود capture FX — shared timing + run records ─────────
// Pure constants/types, no React. The timing values here are the single source
// of truth shared by the (lazy) shotgun overlay component and the move
// pipeline that drives it, so the audio stage can sync to the exact same
// beats. Every value is a FIXED beat in milliseconds: none of them scale with
// the pawn-speed slider (the approach hops keep their existing slider cadence;
// only this inserted beat is constant).

/** The gun + muzzle + tracer fade/scale in beside the attacker. */
export const SHOTGUN_APPEAR_MS = 140;
/** Snappy backward cocking / break-action anticipation beat. */
export const SHOTGUN_COCK_MS = 180;
/** Recoil + restrained muzzle cue + short tracer toward the victim. */
export const SHOTGUN_FIRE_MS = 220;
/** Victim shatters into stylised shards; the gun recoils away and vanishes. */
export const SHOTGUN_SHATTER_MS = 300;
/** Total inserted beat before the attacker's final hop (140+180+220+300). */
export const SHOTGUN_TOTAL_MS = SHOTGUN_APPEAR_MS + SHOTGUN_COCK_MS + SHOTGUN_FIRE_MS + SHOTGUN_SHATTER_MS;

/** Beat offsets from the start of the hold (approach landed). Named for the
 *  later audio stage: the تشك تشك cock should land on COCK_SNAP, the shot
 *  itself on FIRE, the shatter crack on SHATTER. */
export const SHOTGUN_COCK_AT_MS = SHOTGUN_APPEAR_MS;
export const SHOTGUN_COCK_SNAP_AT_MS = SHOTGUN_APPEAR_MS + SHOTGUN_COCK_MS - 18;
export const SHOTGUN_FIRE_AT_MS = SHOTGUN_APPEAR_MS + SHOTGUN_COCK_MS;
export const SHOTGUN_SHATTER_AT_MS = SHOTGUN_FIRE_AT_MS + SHOTGUN_FIRE_MS;
/** The final hop starts; the engine commit still happens at its landing. */
export const SHOTGUN_FINAL_HOP_AT_MS = SHOTGUN_TOTAL_MS;
/** 1-step captures: a short settle on the attacker's own cell before the gun
 *  appears, so the pause reads as intentional rather than a freeze. */
export const SHOTGUN_ONE_STEP_SETTLE_MS = 80;
/** How long the shattered victim stays hidden after the commit while its
 *  token jumps (duration 0, invisibly) into its yard; then it is revealed
 *  already in the yard, with any silk net still on it. */
export const SHOTGUN_VICTIM_REVEAL_MS = 90;

export type ShotgunTheme = 'neon' | 'classic' | 'dz' | 'normal' | 'flag';

/** Live shotgun run record (board units, 15×15 space — the same space the
 *  Spider/Switch overlays use). Mounted only during the 840 ms beat. */
export interface ShotgunRun {
  id: number;
  attackerPlayer: number;
  victimPlayer: number;
  attackerX: number;
  attackerY: number;
  victimX: number;
  victimY: number;
  theme: ShotgunTheme;
}

/** The small broken base remnant left on the victim's cell after the shatter.
 *  Mounted at the shatter instant, removed the moment the attacker lands. */
export interface ShotgunRemnant {
  id: number;
  victimPlayer: number;
  x: number;
  y: number;
  theme: ShotgunTheme;
}
