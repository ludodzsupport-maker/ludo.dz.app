# Track 2 — Hoggar

Procedural, seeded stereo renderer for the replacement Saharan 6/8 composition. The app bundle consumes only the rendered `bgm-algerian-loop.mp3`; these tools and dependencies live outside the app.

## Render

```sh
cd tools/audio/track2
npm ci
npm run render
```

The output is written to `artifacts/ludo-dz/public/sounds/bgm-algerian-loop.mp3` (24 bars, 44.1 kHz PCM source, 192 kb/s stereo MP3).

## Verify levels and loop boundary

Install Python packages from `requirements.txt` in an isolated environment, then decode each MP3 to float WAV and measure:

```sh
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-ambient-loop.mp3 /tmp/track1.wav
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-algerian-loop.mp3 /tmp/track2.wav
python measure.py /tmp/track1.wav
python measure.py /tmp/track2.wav
```

`measure.py` reports BS.1770 integrated LUFS, sample peak, a 4x polyphase true-peak estimate, the wrap sample jump, and relative RMS over the first/last 50 ms. The checked measurements are recorded in `params.json`. The source arrangement is exactly 24 × 1.2 s = 28.8 s; the decoded MP3 includes its encoder-frame delay/padding (28.839 s), while the musical loop remains aligned to its first PCM sample.

## Design notes

E minor pentatonic (E, G, A, B, D), 100 dotted-quarter BPM in 6/8. Guitar voices are synthesized as plucked Karplus–Strong strings; drums, claps, shaker, bass and the low E drone are synthesized from noise and low-frequency oscillators. No sampled content, vocals or wind instruments are used. `params.json` stores the seed, timing, level ranges, mix settings, arrangement, measured verification values and render sizes.
