# Magic Mode Teleport Gate — Sound Effects

Offline synthesis and measurement scripts for the two bundled Teleport gate cues:

- `artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav` (300 ms, ~26 KB) — deep, dark, smooth inward "black hole swallowing" pull. Main collapse lands at ~230 ms (`SWALLOW_MS`), followed by a soft 70 ms bridging tail.
- `artifacts/ludo-dz/public/sounds/magic-gate-teleport.wav` (480 ms, ~42 KB) — matching cosmic warp whoosh/shimmer resolving with a soft arrival, tracking `GateArrivalFX` (460 ms) and `.pawn-tp-arrive` (330 ms).

Both are mono, 44.1 kHz, 16-bit PCM WAV normalised to `-3.0 dBFS` peak (matching `pop-d.wav`, `pop-z.wav`, and `flag-paint-splat.wav` for sample-exact playback without MP3 encoder padding).

The app never runs these scripts at runtime; it only fetches the two `.wav` files when `GameBoardScreen` mounts with Magic Mode on and the Teleport gate tool enabled.

## Regenerate

```bash
cd tools/audio/magic-gate-teleport
node generate.mjs
```

No external packages or `ffmpeg` are required; output is deterministic (fixed seeds).

## Measure

```bash
cd tools/audio/magic-gate-teleport
node measure.mjs
```

Prints JSON stats for both files plus the combined 230 ms (and 260 ms jittered) 45 ms-crossfaded event: peak, approximate true peak, RMS, DC offset, leading silence, 25 ms RMS envelope, band energy split, and spectral centroid.

## Replace or rebalance

- **Replace either sound**: overwrite `artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav` and/or `artifacts/ludo-dz/public/sounds/magic-gate-teleport.wav` with your own files (no code change needed). Keep them sample-exact from sample 0 and normalised near `-3 dBFS` peak so the built-in levels match.
- **Adjust volume**: edit `MAGIC_GATE_SOUND_LEVELS` (`swallow` and `teleport`) in `artifacts/ludo-dz/src/lib/sound-manager.ts`. Voice commentary ducking (`SFX_DUCK_LEVEL`) applies automatically through the shared `getSfxDestination` bus.
