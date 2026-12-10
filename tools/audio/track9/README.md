# Track 9 — Fête Kabyle

Deterministic, seeded procedural renderer for a cheerful Kabyle-dance loop with
Ludo's light cartoon spirit. Original instrumental composition, generated from
synthesis code only: no samples, no vocals and no borrowed folk melodies. The
app consumes only `bgm-fete-kabyle-loop.mp3`; this generator and its analysis
dependencies live outside the app bundle.

## Render

```sh
cd tools/audio/track9
npm ci
npm run render
```

The output is written to
`artifacts/ludo-dz/public/sounds/bgm-fete-kabyle-loop.mp3` (16 bars, 44.1 kHz
PCM arrangement, 192 kb/s stereo MP3). Every musical tuning value—BPM, scale,
chords, hook, bass, percussion, timbres, gains, mastering and seam treatment—is
in the single clearly labeled `PARAMS` block at the top of `generate.mjs`.

## Verify levels and loop boundary

Install the Python packages from `requirements.txt` in an isolated environment,
then decode and measure the rendered MP3:

```sh
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-fete-kabyle-loop.mp3 /tmp/track9.wav
python measure.py /tmp/track9.wav
```

`measure.py` reports BS.1770 integrated LUFS, sample peak, a 4x polyphase
true-peak estimate and the wrap sample jump. Final measured values and file size
are recorded in `params.json` after MP3 decode.

## Composition notes

- **Tempo / meter:** 116 quarter-note BPM, 4/4 with a 12% eighth-note swing
  delay for a lilting dance pulse.
- **Harmony / scale:** A major pentatonic (A, B, C#, E, F#), with an occasional
  G natural as the Mixolydian flat seventh; the open Aadd2 / Esus2 / A7 colour
  keeps the loop bright.
- **Hook:** a two-bar flute phrase repeats across all 16 bars. Its scale-degree
  contour is `1 2 3 5 | 6 . 5 3`, answered by `2 3 5 6 | 5 . b7 5`; the B-bar
  variation `5 . 6 b7 | 6 . 3 1` replaces the regular answer on repeats 3 and 6.
  Short synthesized grace notes ornament the flute, while a quiet bowed-string
  phrase answers on offbeats—no plucked-string or guitar-like hook.
- **Groove / arrangement:** soft clean kick, bendir dum/taps, derbouka dum/tak
  with restrained four-bar rolls, handclaps, gentle riq jingles on offbeats,
  bouncy root/fifth bass, and low-gain offbeat electric-piano chords. Tiny
  synthesized slide-whistle accents appear only at phrase turnarounds.
- **Loop:** exactly 16 × 4 × 60/116 = 33.103448 seconds of source PCM; all
  phrases begin on the bar grid and a 50 ms cyclic blend hides the MP3 seam.

## Comparison and measured render

The existing Track 5 asset was decoded and checked before choosing this key and
tempo: onset analysis estimates about 136 BPM, and its pitch profile is
D-centered minor/modal (D, A, C, Eb and Bb are prominent). Track 5 has no
instrument manifest or source parameters in the repository, so exact instrument
names cannot be verified from project data. Track 9 therefore uses a distinct
116 BPM A-major-pentatonic palette and synthetic flute/bowed answer, with no
plucked-string or guitar-like hook. Track 8's source specifies 94 BPM D Hijaz
and a mandole-like pluck/mallet lead, also unlike this arrangement.

The final MP3-decoded measurement is −16.0086 LUFS integrated, −4.2181 dBFS
sample peak and −4.2057 dBTP estimated true peak. The 50 ms edge-window level
difference is −1.96 dB; the exact PCM loop is 33.10345 s (the decoded MP3 frame
padding yields 33.14939 s). Full measurements are in `params.json`.
