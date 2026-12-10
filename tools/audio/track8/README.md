# Track 8 — Rap DZ Toon

Procedural, seeded stereo renderer for the eighth background loop: rap/hip-hop
instrumental with Algerian spirit and the cartoon bounce of the Ludo menu.
Original composition — no samples, no vocals, nothing derived from existing
songs. The app bundle consumes only the rendered `bgm-rap-dz-toon-loop.mp3`;
these tools and dependencies live outside the app.

## Render

```sh
cd tools/audio/track8
npm ci
npm run render
```

The output is written to `artifacts/ludo-dz/public/sounds/bgm-rap-dz-toon-loop.mp3`
(16 bars, 44.1 kHz PCM source, 192 kb/s stereo MP3). Every musical parameter
(tempo, swing, meter, scale, hook, bass/marimba patterns, drum slots, per-hit
levels, master gain, limiter, lowpass, seam crossfade) lives in the single
`PARAMS` block at the top of `generate.mjs`.

## Verify levels and loop boundary

Install Python packages from `requirements.txt` in an isolated environment, then
decode each MP3 to float WAV and measure:

```sh
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-ambient-loop.mp3 /tmp/track1.wav
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-rap-dz-toon-loop.mp3 /tmp/track8.wav
python measure.py /tmp/track1.wav
python measure.py /tmp/track8.wav
```

`measure.py` reports BS.1770 integrated LUFS, sample peak, a 4x polyphase
true-peak estimate, the wrap sample jump, and relative RMS over the first/last
50 ms. The checked measurements are recorded in `params.json`:

- integrated loudness −16.25 LUFS (reference track 1: −15.91 LUFS, so the
  switch is 0.34 LU, inside the existing −15.9…−16.4 LUFS band)
- sample peak −2.32 dBFS, estimated true peak −1.18 dBTP → no clipping
- wrap sample jump −72.6 dBFS and a −1.15 dB level difference across the seam
  → no click or gap at the loop point

The source arrangement is exactly 16 × 2.5531914894 s = 40.851 s; the decoded
MP3 includes its encoder frame delay/padding (40.882 s), while the musical loop
stays aligned to its first PCM sample, exactly like tracks 1–7.

## Design notes

D Hijaz (Phrygian dominant: D, Eb, F#, G, A, Bb, C), 94 BPM in 4/4 with a light
6 % swing on the off-beat eighths, 16-bar seamless loop. Harmony cycles four
bars (D, D, Bb, A) inside the loop. The 2-bar hook is a continuous plucked-string
(Karplus–Strong, mandole-like) line that ends on Eb4 so it pulls back into D4 at
the loop point; every 4th repeat of the hook swaps hook bar B for a short
variation that climbs G–A–Bb and resolves down to D. Gasba/mandole-style
ornaments are synthesized, not sampled: grace notes leading into selected hook
notes and 75 ms upward string bends on the Eb4s that follow F#4.

The beat is a boom-bap/trap hybrid: derbouka-derived `dum` (pitch-drop sine) and
`tak` (noise snap plus skin body), a light rim tak, an even-bar ghost snare, and
a qarqabou-like metallic shaker on every eighth (inharmonic partials plus
highpassed noise) with 16th-note doubles on the last beat of every fourth bar.
A bouncy staccato bass and a playful marimba/pizzicato layer (sine fundamental +
3.98× overtone + mallet chiff) fill the low and middle of the mix. The master
chain is a 15 kHz lowpass (no harsh highs), soft tanh saturation and a ceiling
limiter, then `lamejs` 192 kb/s stereo encoding. `params.json` stores the seed,
timing, level ranges, mix settings, arrangement, measured verification values
and render size.
