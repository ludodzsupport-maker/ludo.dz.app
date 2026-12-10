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

- integrated loudness −16.19 LUFS (reference track 1: −15.91 LUFS, so the
  switch is 0.29 LU, inside the existing −15.9…−16.4 LUFS band)
- sample peak −2.72 dBFS, estimated true peak −2.61 dBTP → no clipping
- wrap sample jump −50.1 dBFS and a −1.52 dB level difference across the seam
  → no click or gap at the loop point

The source arrangement is exactly 16 × 2.5531914894 s = 40.851 s; the decoded
MP3 includes its encoder frame delay/padding (40.882 s), while the musical loop
stays aligned to its first PCM sample, exactly like tracks 1–7.

## Design notes

D Hijaz (Phrygian dominant: D, Eb, F#, G, A, Bb, C), 94 BPM in 4/4 with a light
6 % swing on the off-beat eighths, 16-bar seamless loop. Harmony cycles four
bars (D, D, Bb, A) inside the loop; every musical value lives in the `PARAMS`
block of `generate.mjs`.

### The hook

A single monophonic lead voice plays a 2-bar phrase that covers every bar of the
loop — bar A on odd bars, bar B (or the variation bar B′) on even bars — aligned
to the bar grid (slot 0 of bar 1 is the first sample), so the loop point falls
exactly on the phrase boundary.

- **Bar A** — degrees 1 2 3 4 | 3 . 2 3 → D4 Eb4 F#4 G4 | F#4 (held) . Eb4 F#4
- **Bar B** — degrees 5 b6 5 4 | 3 . 2 1 → A4 Bb4 A4 G4 | F#4 (held) . Eb4 D4
- **Bar B′** (variation) — degrees b6 . 5 4 | 5 . b6 5 → Bb4 (held) . A4 G4 |
  A4 (held) . Bb4 A4

The augmented second between Eb and F# (2nd → 3rd degree) is the oriental
signature and appears in every bar; the rest of the motion is stepwise with one
small leap (F#4 → A4 into bar B, D4 → Bb4 into the variation), which is what
keeps it singable. Bar B ends on the tonic, bar B′ is an open answer on the 5th,
so the phrase never feels mechanical: the variation replaces bar B on repeats 3
and 6 of the 8 repeats in the loop (bars 6 and 12).

Ornaments are synthesized, not sampled: grace notes lean into three notes
(G4 → F#4 in bar A, Bb4 → A4 in bar B, A4 → Bb4 in bar B′) and the two resolving
notes (bar B / B′ slot 7) are played with a short upward string bend that
settles in ~75 ms, like a mandole slide.

The timbre is one voice at a time: a Karplus–Strong plucked string (mandole-like,
55 %) blended with a soft mallet body (sine + soft octave + a fast 3.98× partial
+ a 4 ms chiff) carrying a gentle 5.1 Hz / 11-cent vibrato for the cartoon
bounce. Its level sits 8–10 dB above the backing in the 200–900 Hz bands, so
it reads clearly over the beat without shouting. A very soft filtered drone
(chord root + 12, −28 dB, 700 Hz lowpass, 4-cent detune) supports it under the
groove.

The beat is a boom-bap/trap hybrid: derbouka-derived `dum` (pitch-drop sine) and
`tak` (noise snap plus skin body), a light rim tak, an even-bar ghost snare, and
a qarqabou-like metallic shaker on every eighth (inharmonic partials plus
highpassed noise) with 16th-note doubles on the last beat of every fourth bar.
A bouncy staccato bass and a playful marimba/pizzicato layer fill the low and
middle of the mix. The master chain is a 15 kHz lowpass (no harsh highs), soft
tanh saturation and a ceiling limiter, then `lamejs` 192 kb/s stereo encoding.
`params.json` stores the seed, timing, hook data, level ranges, mix settings,
measured verification values and render size.
