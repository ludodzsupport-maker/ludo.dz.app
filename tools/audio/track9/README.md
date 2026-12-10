# Track 9 — Hook DZ

Procedural, seeded stereo renderer for the ninth background loop: a rap/hip-hop
instrumental with Algerian spirit whose hook is led by a **warm, expressive
piano** instead of a plucked string. Original composition — no samples, no
vocals, nothing derived from existing songs. The app bundle consumes only the
rendered `bgm-hook-dz-loop.mp3`; these tools and dependencies live outside the app.

The beat is the same pipeline and the same groove as Track 8 (Rap DZ Toon):
derbouka/bendir-derived kick and `tak`, the qarqabou-like shaker, the bouncy
staccato sub bass and the 94 BPM 16-bar grid, so the two loops feel like they
belong to the same playlist. Only the hook, the harmony under it and the piano
bus are new.

## Render

```sh
cd tools/audio/track9
npm ci
npm run render
```

The output is written to `artifacts/ludo-dz/public/sounds/bgm-hook-dz-loop.mp3`
(16 bars, 44.1 kHz PCM source, 192 kb/s stereo MP3). Every musical value —
tempo, swing, scale, melody notes, rhythm, durations, ornaments, variation
schedule, left hand, piano timbre, room, levels, master chain — lives in the
single `PARAMS` block at the top of `generate.mjs`.

### Measurement-only renders

`generate.mjs` can render stems for analysis without touching the shipped file:

```sh
TRACK9_MEASURE=no-hook TRACK9_OUT=/tmp/bed-only.mp3  node generate.mjs
TRACK9_MEASURE=no-bed  TRACK9_OUT=/tmp/hook-only.mp3 node generate.mjs
```

## Verify levels and loop boundary

Install Python packages from `requirements.txt` in an isolated environment, then
decode the MP3 to float WAV and measure:

```sh
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-hook-dz-loop.mp3 /tmp/track9.wav
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-ambient-loop.mp3 /tmp/track1.wav
python measure.py /tmp/track1.wav
python measure.py /tmp/track9.wav
```

`measure.py` reports BS.1770 integrated LUFS, sample peak, a 4x polyphase
true-peak estimate, the wrap sample jump, and relative RMS over the first/last
50 ms. Checked values are recorded in `params.json`.

## The hook

D Nahawand / harmonic minor (D, E, F, G, A, Bb, **C#**), 94 BPM in 4/4 with the
same 6 % swing as the bed, 16-bar seamless loop. A four-bar lyrical phrase plays
four times, once over each turn of the D–D–Bb–A cycle, and every repeat gets one
small variation.

- **Bar 1** — degrees `5 4 3 | 2 3 _ 2 .` → A4 G4 F4 | E4 F4 · E4 (anacrusis feel, breathes on the last beat)
- **Bar 2** — degrees `1 3 5 — | 4 3 2 1` → D4 F4 A4 —— | G4 F4 E4 D4 (syncopated entry on the "and" of 1)
- **Bar 3** — degrees `8 — — — | 6 5 4 | 3 — — —` → D5 (peak, octave leap) | Bb4 A4 G4 | F4
- **Bar 4** — degrees `2 5 7 | 5 4 | 1 — — —` → E4 A4 **C#5** | A4 G4 | D4

Rhythm is written on a 16th grid (`[slot, note, length, velocity]`); the single
expressive leap is the octave D4 → D5 into the peak on bar 3. Variants:

| repeat | ending | ornaments | answer voice | extra |
| --- | --- | --- | --- | --- |
| 1 | resolves to the tonic | slide + grace + slide | base | — |
| 2 | open, stops on the 5th (A4) | + grace on bar 2 | base | — |
| 3 | resolves | + short trill on the peak, + grace | full (adds Bb5) | — |
| 4 | resolves | + grace on bar 4 | base | peak doubled an octave up, −8 dB |

Ornaments are synthesized piano gestures, never samples: a two-note slide into
the opening A4, an appoggiatura grace note leaning into E4, a slide into the C#,
a 300 ms trill on the peak D5 in repeat 3, and single grace notes elsewhere.

Left hand is a light Dm / Dm / Bb / A: a low bass note plus a small rolled chord
on beat 1 and a softer re-strike on beat 3, all at or below A3 and well below the
melody, so the sub/808 keeps the bottom end to itself.

The answer voice is a soft celesta (sine + 4x partial, fast attack, gentle
decay), panned slightly right at −29 dB — off-beat replies on the "and" of 4,
never harsh, never plucked.

## Piano synthesis

Additive, physically-inspired, no samples: each note is a stack of up to ten
slightly stretched harmonics (inharmonicity B = 0.00045, so upper partials sit a
hair sharp like real strings), each with its own decay that is faster for higher
partials. Every harmonic is played by **two strings detuned ±1.7 cents** and
panned slightly apart for width. Brightness follows velocity — soft notes use a
2.3 harmonic rolloff, accents open to 1.4 — and the attack shortens from 10 ms to
3.5 ms with velocity, with a short felt-hammer noise tick on top. Low notes ring
longer than high ones (pitch-dependent decay), each written note ends in a
0.55 s pedal-lift release plus ring-out, and the piano bus gets a 5.2 kHz
rolloff and a short Schroeder room tail (0.95 s RT60, 17 % wet) computed
circularly so held notes and reverb wrap across the loop point instead of
cutting. No plucked-string voice is used anywhere in the hook.

The master chain is the same as Track 8: 15 kHz lowpass, soft tanh saturation,
ceiling limiter, then `lamejs` 192 kb/s stereo encoding.
