// ─── Double-canon / البارود capture FX — shared timing + run records ─────────
// Pure constants/types, no React. The timing values here are the single source
// of truth shared by the (lazy) shotgun overlay component and the move
// pipeline that drives it, so the audio stage can sync to the exact same
// beats. Every value is a FIXED beat in milliseconds: none of them scale with
// the pawn-speed slider (the approach hops keep their existing slider cadence;
// only this inserted beat is constant).
//
// Cinematic beat (from the approach landing on the pre-victim cell):
//   0→440      draw-out: the gun emerges from behind the attacker's back,
//              grows to pawn scale and swings to the aim side
//   440→580    aim-hold: gun steady, muzzle lined on the victim
//   580→880    two-stage break-action cock — "تشك تشك" (snap 1 ≈660, snap 2 ≈860)
//   880→960    fire-anticipation micro-beat (the hold before the bang)
//   960        FIRE: recoil, restrained muzzle star, tracer, smoke puffs
//   960→1040   impact freeze on the victim (~80ms cinematic impact frame)
//   1040       SHATTER: victim hides, shards arc out, remnant settles in
//   1240→1500  gun exit: scales/slides back behind the pawn (draw-out mirrored)
//   1500       final hop starts; engine commit still at its landing, as today
// Total added ≈1500ms, plus a short overlay tail so the last shards finish
// fading instead of being cut by the unmount.

// ─── Beat offsets (ms from the start of the hold) ─────────────────────────────
/** Draw-out reveal duration: gun emerges from behind the pawn's back. */
export const SHOTGUN_DRAW_MS = 440;
/** Aim-hold ends / cock window begins. */
export const SHOTGUN_AIM_HOLD_END_MS = 580;
/** AUDIO SYNC — first break-action snap ("تشك"). */
export const SHOTGUN_COCK1_AT_MS = 660;
/** AUDIO SYNC — second break-action snap ("تشك"). */
export const SHOTGUN_COCK2_AT_MS = 860;
/** Cock window ends; the fire-anticipation micro-beat runs to FIRE. */
export const SHOTGUN_COCK_END_MS = 880;
/** AUDIO SYNC — the shot itself: recoil + muzzle cue + tracer + smoke. */
export const SHOTGUN_FIRE_AT_MS = 960;
/** AUDIO SYNC — the shatter crack: victim hides, shards burst, remnant lands. */
export const SHOTGUN_SHATTER_AT_MS = 1040;
/** Impact-freeze on the victim between FIRE and SHATTER. */
export const SHOTGUN_FREEZE_MS = SHOTGUN_SHATTER_AT_MS - SHOTGUN_FIRE_AT_MS;
/** Gun exit (back behind the pawn) begins. */
export const SHOTGUN_GUN_EXIT_AT_MS = 1240;
/** Per-shard lifetime (staggered starts ≤150ms, so the last shard ends ~1590). */
export const SHOTGUN_SHARD_MS = 400;
/** Total inserted beat before the attacker's final hop. */
export const SHOTGUN_TOTAL_MS = 1500;
/** The final hop starts; the engine commit still happens at its landing. */
export const SHOTGUN_FINAL_HOP_AT_MS = SHOTGUN_TOTAL_MS;
/** How long the overlay stays mounted past the final-hop start so the last
 *  shards finish fading instead of popping out at the unmount. */
export const SHOTGUN_OVERLAY_TAIL_MS = 180;
/** 1-step captures: a short settle on the attacker's own cell before the
 *  draw-out, so the pause reads as intentional rather than a freeze. */
export const SHOTGUN_ONE_STEP_SETTLE_MS = 80;
/** How long the shattered victim stays hidden after the commit while its
 *  token jumps (duration 0, invisibly) into its yard; then it is revealed
 *  already in the yard, with any silk net still on it. */
export const SHOTGUN_VICTIM_REVEAL_MS = 90;

export type ShotgunTheme = 'neon' | 'classic' | 'dz' | 'normal' | 'flag';

/** Live shotgun run record (board units, 15×15 space — the same space the
 *  Spider/Switch overlays use). Mounted only during the beat + shard tail. */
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
