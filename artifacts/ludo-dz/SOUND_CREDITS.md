# Ludo DZ UI Sound Credits

All UI feedback cues below are original, generated exclusively for this project using ElevenLabs Sound Effects on 2026-08-02. They are provided for use in Ludo DZ under ElevenLabs' generated-audio terms; no third-party copyrighted recordings or samples were used.

Each production cue is mono Ogg Opus, fades out at 140 ms, and measures approximately 146.5 ms including the codec container.

| Category | File | Used for |
| --- | --- | --- |
| Primary action | `public/sounds/primary-action.ogg` | Play, start game, roll dice, replay |
| Secondary / icon | `public/sounds/icon-tap.ogg` | Settings, close, and other small action controls |
| Back / exit | `public/sounds/nav-back.ogg` | Back, dismiss, and exit actions |
| Selection | `public/sounds/selection.ogg` | Game/rule cards, player counts, selectors, board styles, animation speed |
| Language confirmation | `public/sounds/language-change.ogg` | Arabic/French language changes |
| Toggle on | `public/sounds/toggle-on.ogg` | Settings and team-option switches becoming enabled |
| Toggle off | `public/sounds/toggle-off.ogg` | Settings and team-option switches becoming disabled |

The category-to-file mapping is centrally maintained in `src/lib/sound-manager.ts`.

## Splash bubble pops

`public/sounds/pop-d.wav` and `public/sounds/pop-z.wav` are original tones synthesised offline for this project on 2026-12-08 with a small numpy script (no third-party recordings or samples). Both are mono, 44.1 kHz, 16-bit PCM WAV, with 5 ms fade-in/out, no leading silence and a peak of -3 dBFS.

- `pop-d.wav` (280 ms, 24 KB) — "rubber balloon inflating": sine + 20 % triangle, pitch sweeping 180 → 520 Hz on an ease-out curve, 7 Hz / ±2 % vibrato, 8 ms attack with a smooth exponential release, low-passed at 2.5 kHz.
- `pop-z.wav` (320 ms, 28 KB) — "bubble pop + tiny sparkle": sine body gliding 900 → 300 Hz in 60 ms, an 8 ms band-passed noise snap at the onset, and two soft bell sines (1568 / 2093 Hz) 30 ms in with a 200 ms exponential decay.

The background music is MP3; these cues use WAV because the available MP3 encoder writes no gapless (LAME) header, so every MP3 decode here gains ~25 ms of leading silence — which would break "sound starts at sample 0". WAV keeps both files under 40 KB and sample-exact.

`pop-d` fires from the D's inflate `animationstart` at 55 % of the background music's level; `pop-z` fires at that animation's peak (start + the 30 % keyframe of its 650 ms run) at 70 %, fading any still-sounding `pop-d` out over 80 ms first. See `src/lib/sound-manager.ts` and `src/components/SplashScreen.tsx`.

## Flag theme paint splat

`public/sounds/flag-paint-splat.wav` is an original sound synthesised offline
for this project on 2026-12-17 with a small dependency-free Node script
(`tools/audio/flag-paint-splat/generate.mjs`; no third-party recordings or
samples). It is mono, 44.1 kHz, 16-bit PCM WAV, 300 ms, 26 KB, with 5 ms
fade-in/out, no leading silence and a peak of -3 dBFS — the same convention as
the splash pops above.

- `flag-paint-splat.wav` (300 ms, 26 KB) — "paint splat on the floor": a soft
  wet impact (swept low-pass noise + a round 300→170 Hz thump + a 780→330 Hz mid
  plap + a 1.5→0.62 kHz noise slap band), a quick squishy squelch (Q 3 band-pass
  sweeping 500→1550→620 Hz with a light 27 Hz wobble plus a 235→340→190 Hz
  gloop), and a tiny wet tail with three droplet plips (700/900/1150 Hz).

It plays once per paint splat the Flag board leaves on a tile (see
`src/components/flag/FlagSplatLayer.tsx`), gated by the "Sound Effects" setting
and muted while the game is paused or won. Replacing it needs no code change:
overwrite the one file. To retune or re-render it, see
`tools/audio/flag-paint-splat/README.md`.

## Magic Mode Teleport gate

`public/sounds/magic-gate-swallow.wav` and `public/sounds/magic-gate-teleport.wav`
are original sounds synthesised offline for this project on 2026-12-17 with a
dependency-free Node script (`tools/audio/magic-gate-teleport/generate.mjs`; no
third-party recordings or samples). Both are mono, 44.1 kHz, 16-bit PCM WAV,
sample-exact from sample 0, normalised to -3 dBFS peak — the same convention as
the splash pops and Flag paint splat above.

- `magic-gate-swallow.wav` (300 ms, 26 KB) — deep, dark, smooth inward "black
  hole swallowing" pull: reverse-swell descending core (260→96→84 Hz with warm
  octave and fifth), restrained D3→D2 sub floor, closing dual-bandpass +
  low-pass pink-noise vortex with subtle accelerating spiral modulation, and a
  soft falling D5/A5 whisper (72 Hz high-pass, 2.3 kHz low-pass). Main pinch
  lands at ~230 ms (`SWALLOW_MS`) with a soft bridging tail to 300 ms.
- `magic-gate-teleport.wav` (480 ms, 42 KB) — cosmic/space continuation in the
  same D open-fifth/add9 world: upward warp release (146.8→440 Hz), smooth
  opening/exhaling pink-noise whoosh, velvety detuned pure-sine shimmer halo
  (all partials ≤ 1.32 kHz), and a cushioned A3→D3 arrival resolve (76 Hz
  high-pass, 2.9 kHz low-pass).

Both files are lazy-loaded only when `GameBoardScreen` starts a Magic Mode match
with the Teleport gate tool enabled, play identically across all five themes
(`swallow` on `onLastHop`, `teleport` on `finishMoveVisuals` ~230 ms later,
crossfading any remaining swallow tail out over 45 ms), route through the shared
SFX bus (inheriting the "Sound Effects" setting and automatic voice commentary
ducking), and are suppressed/stopped on pause, app hide, victory, restart, mute,
and board unmount. Replacing either sound needs no code change: overwrite the
matching `.wav` file in `public/sounds/`. Relative playback levels live in
`MAGIC_GATE_SOUND_LEVELS` in `src/lib/sound-manager.ts`. See
`tools/audio/magic-gate-teleport/README.md`.

