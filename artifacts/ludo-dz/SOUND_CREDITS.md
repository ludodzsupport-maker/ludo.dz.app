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
