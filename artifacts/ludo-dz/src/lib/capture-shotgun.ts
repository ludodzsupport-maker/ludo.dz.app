// ─── Double-canon / البارود capture FX — shared timing + run records ─────────
// Pure constants/types, no React. The timing values here are the single source
// of truth shared by the (lazy) shotgun overlay component and the move
// pipeline that drives it, so the audio stage can sync to the exact same
// beats. Every value is a FIXED beat in milliseconds: none of them scale with
// the pawn-speed slider (the approach hops keep their existing slider cadence;
// only this inserted beat is constant).
//
// Production beat (from the approach landing on the pre-victim cell) — the
// story is: pawn pulls the weapon out → angry brows pop → aim locks →
// تشك تشك (two break-action snaps, the second almost on the trigger) → FIRE →
// hit-kick + impact freeze → the victim's ENTIRE pawn disintegrates into
// artwork-faithful fragments (head/body AND base — no surviving remnant) →
// fragments scatter, settle as static debris → the gun retreats behind the
// pawn → the attacker performs its existing final hop and lands:
//   0→380     draw-out from behind the pawn's back (overshoot settle)
//   320       angry brows pop on the attacker (hold through the shot)
//   360       aim tremble starts on the attacker pawn
//   420       cock snap 1 ("تشك" — barrels crack on the hinge, hammer flicks)
//   560       cock snap 2 ("تشك" — 60ms before FIRE: a trigger pull, no wait)
//   620       FIRE (recoil kick, muzzle star, tracer, smoke)
//   660       IMPACT on the victim (hit-kick jolt + freeze frame)
//   715       SHATTER (victim hides; its whole pawn breaks into fragments)
//   760       brows pop out
//   980→1320  gun exit back behind the pawn (overlapping the fragment arcs)
//   1320      final hop starts; engine commit still at its landing, as today
//   landing   EVENT-DRIVEN (the hop's own onLastHop, i.e. the pawn-speed
//             dependent physical landing — never a guessed fixed time):
//             SHOTGUN_DEBRIS_SETTLE_MS later the settled debris begins a
//             short coordinated fade (SHOTGUN_DEBRIS_FADE_MS), then the
//             overlay unmounts completely. The fade is cosmetic and
//             non-blocking: the engine commit, turn pass and input unlock
//             all happen at the landing exactly as before, untouched.

// ─── Beat offsets (ms from the start of the hold) ─────────────────────────────
/** Draw-out reveal duration: gun emerges from behind the pawn's back. */
export const SHOTGUN_DRAW_MS = 380;
/** Angry brows pop onto the attacker as the gun locks onto the aim. */
export const SHOTGUN_BROWS_AT_MS = 320;
/** Attacker aim-tremble pulse starts (tension while lining up the shot). */
export const SHOTGUN_AIM_PULSE_AT_MS = 360;
/** AUDIO SYNC — first break-action snap ("تشك"). */
export const SHOTGUN_COCK1_AT_MS = 420;
/** AUDIO SYNC — second break-action snap ("تشك"), a trigger-pull before FIRE. */
export const SHOTGUN_COCK2_AT_MS = 560;
/** AUDIO SYNC — the shot itself: recoil kick, muzzle star, tracer, smoke. */
export const SHOTGUN_FIRE_AT_MS = 620;
/** AUDIO SYNC — impact lands on the victim: hit-kick jolt + freeze frame. */
export const SHOTGUN_IMPACT_AT_MS = 660;
/** AUDIO SYNC — the shatter crack: victim hides, its whole pawn disintegrates. */
export const SHOTGUN_SHATTER_AT_MS = 715;
/** Impact-kick/freeze window between IMPACT and SHATTER. */
export const SHOTGUN_FREEZE_MS = SHOTGUN_SHATTER_AT_MS - SHOTGUN_IMPACT_AT_MS;
/** Gun exit (back behind the pawn) begins, overlapping the fragment arcs. */
export const SHOTGUN_GUN_EXIT_AT_MS = 980;
/** Base per-fragment flight time (individual fragments vary ~460–610ms and
 *  settle into static debris — they do NOT fade out mid-flight). */
export const SHOTGUN_FRAGMENT_MS = 520;
/** Total inserted beat before the attacker's final hop. */
export const SHOTGUN_TOTAL_MS = 1320;
/** The final hop starts; the engine commit still happens at its landing. */
export const SHOTGUN_FINAL_HOP_AT_MS = SHOTGUN_TOTAL_MS;
/** Post-landing settle allowance before the debris fade begins. This is an
 *  offset from the hop's real landing signal (onLastHop), not a fixed beat
 *  from the hold start — the landing itself moves with the pawn-speed slider. */
export const SHOTGUN_DEBRIS_SETTLE_MS = 80;
/** Coordinated debris fade-out after the attacker has landed and settled:
 *  every fragment fades/scales out together (cosmetic, non-blocking — the
 *  commit, turn pass and input unlock never wait for it). */
export const SHOTGUN_DEBRIS_FADE_MS = 170;
/** 1-step captures: a short settle on the attacker's own cell before the
 *  draw-out, so the pause reads as intentional rather than a freeze. */
export const SHOTGUN_ONE_STEP_SETTLE_MS = 80;
/** How long the shattered victim stays hidden after the commit while its
 *  token jumps (duration 0, invisibly) into its yard; then it is revealed
 *  already in the yard, with any silk net still on it. */
export const SHOTGUN_VICTIM_REVEAL_MS = 90;

export type ShotgunTheme = 'neon' | 'classic' | 'dz' | 'normal' | 'flag';

/** Live shotgun run record (board units, 15×15 space — the same space the
 *  Spider/Switch overlays use). Mounted only during the beat + the
 *  post-landing debris fade. `attackerScale`/`victimScale` are the rendered
 *  stack scales (getStackScale: 1 / 0.70 / 0.55) captured when the beat
 *  starts, so the brows and the victim fragments match the pawns exactly as
 *  drawn — stack offsets are already baked into the anchors. */
export interface ShotgunRun {
  id: number;
  attackerPlayer: number;
  victimPlayer: number;
  attackerPid: string;
  victimPid: string;
  attackerX: number;
  attackerY: number;
  victimX: number;
  victimY: number;
  attackerScale: number;
  victimScale: number;
  theme: ShotgunTheme;
}
