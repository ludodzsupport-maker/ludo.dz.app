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

## Double canon / البارود capture

The seven cues of the shotgun capture beat are original sounds synthesised
offline for this project on 2026-12-22 by `tools/audio/capture-shotgun/generate.mjs`
— a dependency-free Node script, seeded, deterministic, no third-party
recordings, samples, soundfonts or external services, and no runtime synthesis.
They live in `public/sounds/capture-shotgun/` and are mono, 22.05 kHz, 16-bit
PCM WAV, each peaking at −3 dBFS with no leading silence, no boundary click, no
DC offset and no clipped sample. Total 94,242 bytes (92.0 KB) for all seven.

| File | ms | Used for |
| --- | --- | --- |
| `draw.wav` | 400 | The gun swinging out from behind the pawn's back: cloth/leather slide, two faint mechanism ticks, small mechanical settle. |
| `cock-1.wav` | 150 | The first "تشك": break-action hinge clack, wood knock, metallic latch. |
| `cock-2.wav` | 125 | The second snap — same object, tighter and more final, so the pair reads as one "chk-chk". |
| `blast.wav` | 500 | The shot itself: action click, controlled crack, low-mid body, short mechanical tail, restrained room. |
| `shatter.wav` | 460 | The victim's whole pawn coming apart: material crack, then fragment voices in three registers plus dust. |
| `debris.wav` | 400 | The last fragments ticking to rest. |
| `land.wav` | 95 | The attacker's final hop landing: a very short, very quiet weight under the theme's own pawn-step cue. |

Style target: close, polished, cinematic cartoon Foley — forceful and stylized,
explicitly not a real firearm recording, not gore, not a toy "pew" and not a
stock explosion. Every event pairs a wobbled band-limited noise strike with
short inharmonic damped partials and a few irregular micro-grains, so it reads as
a struck *object* made of *material* rather than as a test tone or as hiss. Body
sits in the 150–900 Hz range (which a phone loudspeaker can still reproduce), the
crack in 1.5–4.5 kHz, and there is no dynamic-range compression anywhere, so
nothing pumps.

Wiring (`src/lib/sound-manager.ts`, `CAPTURE_SHOTGUN_SFX_LEVELS` and the
`playCaptureShotgun*` functions): the beat fires only for a capture that actually
runs the shotgun effect. All seven files are fetched and decoded once, on the
board's first interaction after the match starts, never during a move; the cues
are then scheduled in one call against the shared AudioContext, anchored to the
overlay run's own CSS animation start so audio and picture share one run identity.
Offsets come from the exported constants in `src/lib/capture-shotgun.ts`
(`SHOTGUN_COCK1_AT_MS`, `SHOTGUN_COCK2_AT_MS`, `SHOTGUN_FIRE_AT_MS`,
`SHOTGUN_SHATTER_AT_MS`, `SHOTGUN_FRAGMENT_MS`); the landing cue is event-driven
from the final hop's real landing, not pre-scheduled, because hop length follows
the pawn-speed slider. The generic capture pop/explosion is suppressed for that
one capture only — every other sound, including the capture voice line, keeps its
existing moment and level. Pause, the exit and settings sheets, backgrounding, a
new move, a restart, turning Sound Effects off and unmount all stop the beat with
one 30 ms click-free fade, and a cue whose moment has already passed is skipped
rather than played late.

Replacing or retuning them: edit `tools/audio/capture-shotgun/generate.mjs` and
re-render (see its `README.md`). Balance between cues is not baked into the files
— they all peak at −3 dBFS; it lives in `CAPTURE_SHOTGUN_SFX_LEVELS`.
