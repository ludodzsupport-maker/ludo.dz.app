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

`public/sounds/pop-d.mp3` and `public/sounds/pop-z.mp3` are original tones generated offline for this project on 2026-12-08 with a small sine pitch-sweep + exponential-fade script (no third-party recordings or samples). Mono, 44.1 kHz, MP3 at 128 kbps, 220 ms, ~3.7 KB each. `pop-z` is `pop-d` transposed up 3 semitones. Both are peak-normalised and land at 65 % of the background music's level at playback time. They fire from the inflate animation's own `animationstart` on the splash title's "D" and "Z" (see `src/lib/sound-manager.ts` and `src/components/SplashScreen.tsx`).
