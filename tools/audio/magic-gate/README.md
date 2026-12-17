# Magic Mode gate — swallow + teleport cues

Offline renderer for the Magic Mode gate teleport pair: the suction into the
black-hole gate and the bright sci-fi "zip" out to the destination. They are
one continuous event in two short files.

The app consumes only:

- `artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav` (0.30 s)
- `artifacts/ludo-dz/public/sounds/magic-gate-teleport.wav` (0.45 s)

This generator, its analyser, `params.json` and this README live outside the
app bundle and are never shipped or imported by the game.

## Render

```sh
cd tools/audio/magic-gate
node generate.mjs     # no dependencies, deterministic (seeded), ~0.2 s
```

Output: the two WAVs above (mono, 44.1 kHz, 16-bit PCM, peak −3 dBFS — the
same convention as the other bundled one-shots `pop-d.wav` / `pop-z.wav` /
`flag-paint-splat.wav`). Sizes: 26,504 bytes (swallow) and 39,734 bytes
(teleport); the teleport is 0.45 s, so 39,734 bytes is the raw PCM minimum.

## Verify

```sh
node measure.mjs
```

Reports peak / approximate true peak / RMS / DC offset / band energy /
spectral centroid / a 25 ms band envelope for both files, the pair mixed at the
real 230 ms offset (seam check), and the "no held tone" proof.

## Replace them with your own files

Drop any short (≈0.3 s / ≈0.45 s) mono/stereo WAV **or** MP3/OGG over
`artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav`/`.mp3`/`.ogg` (and the
teleport equivalent) and update the two URL strings in
`artifacts/ludo-dz/src/lib/sound-manager.ts` (`MAGIC_GATE_SWALLOW_URL`,
`MAGIC_GATE_TELEPORT_URL`). No other code change is needed: the loader decodes
whatever those URLs point at. If you keep a WAV, keep it sample-exact from
sample 0 — MP3 adds ~20–30 ms of leading silence on decode.

Levels are the two constants `MAGIC_GATE_SWALLOW_LEVEL` (0.34) and
`MAGIC_GATE_TELEPORT_LEVEL` (0.38) in `sound-manager.ts`.

## What the sounds are

Both are built almost entirely from **filtered noise** — no sustained
oscillator, no chord, no fifth, no drone, no brass/pad timbre.

1. **Swallow (0.30 s)** — a "shhhwoop" pulled inward:
   - a band of noise sweeping **3400 → 220 Hz** (Q 1.1) with a crisp 8 ms
     attack and a swell-then-fall envelope;
   - a brighter top-air band sweeping **6800 → 700 Hz** that darkens fastest;
   - a very short low pressure-drop thump at 232 ms: a sine **gliding 150 →
     46 Hz** over its whole ~60 ms life, low-passed at 520 Hz.
2. **Teleport (0.45 s)** — a bright "zip" upward with a glassy top:
   - a band of noise sweeping **700 → 5800 Hz** (Q 1.2);
   - a sheen band sweeping **2800 → 8800 Hz**;
   - five short narrow-band **noise** shimmer grains at 4.2–6.0 kHz (inharmonic,
     so they can never read as a note or a chord);
   - a soft arrival pop at 330 ms: a noise band **760 → 320 Hz** plus a sine
     **gliding 340 → 165 Hz**, the tone low-passed at 1.1 kHz.

Master: 6 kHz low-pass + 35 Hz DC-block, 4 ms fade-in / 8 ms fade-out, peak
normalised to −3 dBFS.

## No horn / no held note — the numbers

`measure.mjs` tracks, per 5.8 ms frame (2048-sample Hann window): spectral
flatness, the dominant spectral peak's frequency stability, a YIN-style
autocorrelation pitch, and a 2f/3f harmonic-series check. The longest run of
frames in which a pitch/peak stays stable is:

| cue | stable spectral peak | stable autocorr pitch | harmonic series |
| --- | --- | --- | --- |
| swallow | **17.4 ms** | none | 17.4 ms |
| teleport | **34.8 ms** | 17.4 ms | 23.2 ms |

All well under the ~50 ms limit. The only pitched material is the two short
glides above, and both are always moving (a glide, never a held note).

Spectral centroid: swallow 1996 Hz, teleport 2118 Hz. Energy above 6 kHz:
2.17 % / 2.79 % (limited — no hiss). For comparison, the existing bundled
one-shots sit at 327–769 Hz (pop-d / pop-z / flag-paint-splat), so the new pair
is much brighter than the board's current effects while keeping the top end
controlled.

## In game

`preloadMagicGateSounds()` is called from `GameBoardScreen` only while a Magic
Mode match has the gate tool enabled; `playMagicGateSwallow()` fires when the
pawn's final hop lands on the gate and `playMagicGateTeleport()` fires on the
arrival beat, 230 ms later (`SWALLOW_MS`). Both run through the shared SFX bus,
so the Sound Effects toggle, voice-line ducking and master level apply, and
per-move guards make each sound fire exactly once per gate trigger. Measured
in-engine peaks: swallow −12.4 dBFS, teleport −11.4 dBFS, their 230 ms overlap
−10.0 dBFS — comparable to the hop/capture cues, no clipping.

Full numbers: `params.json`.
