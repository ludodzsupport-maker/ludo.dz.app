# Magic Mode gate — teleport sounds (swallow + arrival)

Offline renderer for the two gate cues of Magic Mode. The app consumes only:

- `artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav` — the pawn is pulled into the gate (fires when the pawn lands on the gate, `onLastHop` in `GameBoardScreen.tsx`).
- `artifacts/ludo-dz/public/sounds/magic-gate-teleport.wav` — the pawn materialises at its destination (fires with the arrival flash, 230 ms after the swallow, `finishMoveVisuals`).

This folder (generator, analyser, params) is never imported or shipped.

## Render

```sh
cd tools/audio/magic-gate
node generate.mjs     # no dependencies, deterministic, ~0.1 s
node measure.mjs ../../../artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav ../../../artifacts/ludo-dz/public/sounds/magic-gate-teleport.wav
```

Formats: mono, 22.05 kHz, 16-bit PCM WAV. Peak −3.00 dBFS. Starts and ends at sample 0.
22.05 kHz is deliberate: the cues carry almost nothing above 8 kHz, so the file is half the size of a 44.1 kHz one (14.2 KB + 19.4 KB, vs 26 KB for the flag splat alone).

## Replace a file later

Overwrite either WAV (keep the name, or change `MAGIC_GATE_SWALLOW_URL` / `MAGIC_GATE_TELEPORT_URL` in `src/lib/sound-manager.ts`). Keep it sample-exact from sample 0 (WAV, not MP3). Level is set by `MAGIC_GATE_SWALLOW_LEVEL` / `MAGIC_GATE_TELEPORT_LEVEL` in `sound-manager.ts` (currently 0.40 each, ≈ −11 dBFS in-engine).

## What the sounds are

Both use the same alien-device signature: inharmonic FM at ratio √2 (metallic, never a musical interval), a fast 47 Hz wobble on the FM index, and no noise and no sustained notes.

- **Swallow (0.32 s):** an exponential FM zap sweeping 3.4 kHz → 190 Hz across the whole cue (never held), with a bright bite at the start, a 0.618-ratio ring-mod buzz, a 1.2 ms sharp attack, and a very short low falling "thunk" (118 → 40 Hz) at 0.245 s.
- **Teleport (0.44 s):** a quick upward FM zip (600 → 4400 Hz, fast early), a flanger-style phasing sweep (7.5 Hz) on the zip, three glassy bell grains (inharmonic 1.59× partial) that each chirp upward, and a small clean falling blip at 0.355 s.

Master: 257-tap windowed-sinc low-pass at 9.6 kHz after 4× rendering (no FM aliasing), decimated to 22.05 kHz, 1 ms / 6 ms fades, normalised to −3 dBFS.

## Numbers

See `params.json` (measured values) and the `measure.mjs` output. Summary: swallow centroid 2311 Hz, 1.56 % above 8 kHz; teleport centroid 2536 Hz, 0.34 % above 8 kHz. Longest held pitch: swallow 32.5 ms (autocorrelation) / 35 ms (spectral); teleport no periodic hold / 47.5 ms (spectral). Calibration: a pure sine reads as a 400 ms hold, so the test does catch stable tones.
