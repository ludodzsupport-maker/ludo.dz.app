# Track 10 — Diwane Béchar

Deterministic, seeded procedural renderer for a hypnotic, warm, groovy
Diwan/Gnawa-inspired loop with a light Ludo cartoon touch. Original
instrumental composition, generated from synthesis code only: no samples, no
vocals and no borrowed folk melodies. The app consumes only
`bgm-diwane-bechar-loop.mp3`; this generator and its analysis dependencies
live outside the app bundle.

## Render

```sh
cd tools/audio/track10
npm ci
npm run render
```

The output is written to
`artifacts/ludo-dz/public/sounds/bgm-diwane-bechar-loop.mp3` (16 bars, 44.1 kHz
PCM arrangement, 192 kb/s stereo MP3). Every musical tuning value—BPM, meter,
scale, hook, bass ostinato, percussion, timbres, arrangement/build, gains,
mastering and seam treatment—is in the single clearly labeled `PARAMS` block at
the top of `generate.mjs`.

## Verify levels and loop boundary

Install the Python packages from `requirements.txt` in an isolated environment,
then decode and measure the rendered MP3:

```sh
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-diwane-bechar-loop.mp3 /tmp/track10.wav
python measure.py /tmp/track10.wav
```

`measure.py` reports BS.1770 integrated LUFS, sample peak, a 4x polyphase
true-peak estimate and the wrap sample jump. Final measured values and file size
are recorded in `params.json` after MP3 decode.

## Composition notes

- **Tempo / meter:** 104 dotted-quarter BPM, 12/8 (4 groups of 3 eighth notes),
  16 bars = 480/13 s ≈ 36.923 s (1,628,308 PCM samples at 44.1 kHz). Rolling
  compound pulse, straight (no swing).
- **Key / scale:** G minor pentatonic with a flat-5 blue note (Gnawa blue
  colour): G, Bb, C, Db (b5, passing colour), D, F. Mostly stepwise, circular
  phrases.
- **Bass:** deep, round guembri-style plucked bass (short percussive attack +
  soft thump, pitch-drop). 2-bar hypnotic ostinato repeated through all 16 bars:
  Bar A 1 . . | 1 . . | 5 . . | 1 . 5(pickup) (G2 G2 D3 G2 D3-pickup), Bar B
  1 . . | b3 . . | 4 . . | 1 . 5(pickup) (G2 Bb2 C3 G2 D3-pickup). The final
  pickup anticipates the bar-1 downbeat.
- **Hook:** 2-bar ney-like reed/flute melody (soft, breathy, never shrill),
  repeating across the loop. Bar A: 1 . . | 4 . b5 | 4 . b3 | 1 . . (blue-note
  Db5 passing colour). Bar B: b3 . . | 4 . 5 | 4 . b3 | 1 . . Variation B'
  (repeats 3 and 7): b3 . . | b5 . 4 | b3 . 1 | b7 . . (blue note returns).
  Short grace note ornaments on bar A and B' slot 3.
- **Call-and-response:** soft kalimba/marimba-like answer in the hook gaps
  (two short notes per bar), with a blue-note echo on B'.
- **Rhythm (compound 12/8 gallop):** qraqeb iron-castanet galloping pattern as
  the main driving texture (slots 0,2,3,5,6,8,9,11 with downbeat accents),
  deep tbal dum pulse (slots 0,6), hand claps on off-beats (slots 3,9), soft
  darbouka accent layer (taks on 5,11 plus a sparse dum on odd active bars).
- **Arrangement / build:** progressive layer entry and one small drop-out moment.
  Bars 1-8 full (bass+tbal+qraqeb+hook+kalimba+claps+darbouka). Bar 9 DROP-OUT
  (bass+tbal only). Bar 10 qraqeb returns (light). Bar 11 hook+kalimba return.
  Bar 12 claps return. Bars 13-16 darbouka/full return, with bar 16 leading
  seamlessly into bar 1 (also full) — no dip at the loop boundary.
- **Cartoon touch:** two tiny slide-up/down "boing" accents (bars 4 and 16),
  very light and sparing.
- **Loop:** exactly 16 × 4 × (60/104) = 36.923077 s of source PCM (1,628,308
  samples); a 50 ms equal-power cyclic blend hides the MP3 seam. The guembri
  pickup and qraqeb/hook timing anticipate the bar-1 downbeat.

## Distinctness check (before composition)

- Track 2 "Hoggar": 100 dotted-quarter BPM, 6/8, E minor pentatonic (E,G,A,B,D),
  plucked guitar lead/answer, tindi, frame drum, shaker, claps. Different tempo,
  meter, key, and instrument palette.
- Track 3 "Chaâbi DZ": ~108 BPM (audio-estimated), chroma centered around
  A/D/C/G/F (no source params in repo). Different groove/key/texture.
- Track 6 "Noces Chaouies": ~68 BPM / ~136 double-time feel (audio-estimated),
  chroma D/C/A/F/G with C# colour (no source params in repo). Different tempo,
  mode, and texture.
- Track 8 "Rap DZ Toon": 94 BPM, 4/4, D Hijaz, mandole/mallet + trap/derbouka.
- Track 9 "Classique 2": 116 BPM, 4/4, A major pentatonic/Mixolydian, flute +
  bowed answer. This track uses 104 dotted-quarter BPM 12/8, G minor pentatonic
  + b5 blue note, guembri + qraqeb + tbal + ney + kalimba — a distinct Gnawa
  Diwan palette.
