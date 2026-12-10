# Track 11 — Old School DZ

Deterministic, seeded procedural renderer for a stylish old-school hip-hop /
80s funk-pop groove (Quincy-Jones-era pocket) blended with an Algerian raï
touch: mature, smooth and confident, with cartoon playfulness kept to an
absolute minimum (two tiny accents in the whole loop). Original instrumental
composition, generated from synthesis code only: no samples, no vocals and no
borrowed melodies or riffs. The app consumes only
`bgm-old-school-dz-loop.mp3`; this generator and its analysis dependencies
live outside the app bundle.

## Render

```sh
cd tools/audio/track11
npm ci
npm run render
```

The output is written to
`artifacts/ludo-dz/public/sounds/bgm-old-school-dz-loop.mp3` (16 bars, 44.1 kHz
PCM arrangement, 192 kb/s stereo MP3). Every musical tuning value—BPM, swing,
scale, hook, bass ostinato, chord progression, drum patterns, timbres,
arrangement/build, gains, mastering and seam treatment—is in the single clearly
labeled `PARAMS` block at the top of `generate.mjs`.

## Verify levels and loop boundary

Install the Python packages from `requirements.txt` in an isolated environment,
then decode and measure the rendered MP3:

```sh
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-old-school-dz-loop.mp3 /tmp/track11.wav
python measure.py /tmp/track11.wav
```

`measure.py` reports BS.1770 integrated LUFS, sample peak, a 4x polyphase
true-peak estimate and the wrap sample jump. Final measured values and file
size are recorded in `params.json` after MP3 decode.

## Composition notes

- **Tempo / groove:** 106 BPM, tight 4/4 with a slight swing (odd 16th slots
  delayed by 0.04 of a quarter note — the classic old-school pocket). 16 bars
  = 64 × 60/106 = 36.226415 s (1,597,585 PCM samples at 44.1 kHz).
- **Key / scale:** C minor (Aeolian) with 80s extended harmony and a raised
  7th (B natural) / Hijaz turn (Ab–B) at phrase ends — the raï touch. Chord
  loop (8 bars, played twice): Cm9 | Fm9 | Abmaj9 | G7(b9), where G7 carries
  the raised 7th (B) and b9 (Ab).
- **Bass:** round analog-synth funk bass, 2-bar ostinato per chord unit
  (rhythm/contour constant, pitches follow the chord root), hummable and
  locked with the kick on 16th slots 0/6/10. Canonical degrees (Cm unit):
  bar A `1 · 1 · b3 · 5 · 4 · b3`, bar B `1 · b7 · 1 · 2 · b3(pickup)`. The
  G7 unit's bar-B pickup is the raised 7th (B2) resolving up to C2; the last
  pickup of each unit anticipates the next chord root. Clean on phone
  speakers (no boomy rumble).
- **Hook:** smooth, catchy 2-bar phrase on an 80s raï synth-accordion /
  Casio-style keyboard timbre (bright but soft, never shrill; no plucked
  timbre). Bar A is `5 b7 1 b7 5—— 4`, with a dominant-only D5 (`2`) in place
  of C5 (`1`) on G7(b9); bar B is `b3 2 1 b7 5———`. Variations: B' (repeats 4
  and 8, the 8-bar phrase ends over G7) is the Hijaz turn
  `b6 7 2 7 2 b6 5` with the raised 7th; B2 (repeats 2 and 6) is a light
  bounce `b3 4 b3 1 b7 5`. Grace notes: D5 into Eb5 and Ab4 into B4; the
  dominant B' answer resolves Ab–B–C.
- **Call-and-response:** hook bar A is answered on the "and of 4" offbeat by
  a short gasba/ney-flute phrase (C5–Bb4, or D5–G4 over G7(b9), with a gasba
  pitch slide-in); normal B bars get a soft 80s brass stab on the same offbeat
  (3 stabs per loop, sparingly); B' phrase ends get a short Hijaz flute fill
  (Ab–B–C).
- **Counter-melody:** a quiet, monophonic warm analog-string line enters at bar
  7 and answers the hook in the lower register (G3–D4). It reharmonizes to
  Cm9, Fm9, Abmaj9 and G7(b9), stays on chord tones at strong beats, leaves
  space around the hook and flute, then adds a restrained phrase-end lift.
- **Rhythm:** old-school drum-machine kit — tight 808-style kick (1, 2+, 3+
  plus a turnaround push on the "and of 4" of even bars), crisp gated-style
  snare on 2 and 4, 808 handclaps + finger snaps layered softly on the
  backbeats, closed hats on 8ths with open-hat accents on the "and of 4" of
  bars 4/8/12/16 — layered with a maqsoum-derived darbouka pattern (dum on 1
  and 3+, sharp taks on 2, 2+ and 4) that gives the raï pulse.
- **Harmony colour:** warm Rhodes comp (syncopated 80s m9 voicings: slots 0,
  2+ and a-of-3) plus a light vintage string-synth pad at low gain, and short
  brass stabs on the off-beats.
- **Arrangement / build:** bars 1-2 drums + bass; bars 3-4 + Rhodes + pad;
  bars 5-6 + hook; bars 7-8 + flute/brass answer (full); bars 9-10 full;
  bar 11 DROP-OUT (all drums out; bass/keys/hook/answer keep playing);
  bar 12 light return (kick + hats + darbouka + a brass push); bars 13-16
  full groove. Bar 16 (Hijaz turn + flute fill + kick push + bass pickup)
  anticipates the bar-1 downbeat; the loop is seamless (no fade-out, no
  ending cadence).
- **Cartoon touch:** two tiny "doot" accents (bars 8 and 16), at most one
  per 8 bars, very low level.
- **Loop:** exactly 16 × 4 × 60/106 = 36.226417 s of source PCM (1,597,585
  samples). The release tail is folded onto the loop start, followed by a
  50 ms equal-power cyclic blend and a 5 ms endpoint repair. Track 11's CBR
  MP3 includes an Info/Xing frame and LAME gapless tag: the 286-sample silent
  pre-roll is included in the 862-sample encoder-delay field, decoder synthesis
  trims 529 more samples, and one trailing encoder frame is discarded with no
  end padding. `mpg123-decoder` validates an exact 1,597,585-sample decode with
  zero errors, aligned at sample 0 to the rendered PCM (global left/right
  correlations 0.99952/0.99950). The app still uses its 1.6 s
  overlap-crossfade loop for extra seam protection; the decoded MP3's
  first-to-last sample jump measures −43.60 dBFS.

## Distinctness check (before composition)

- Track 3 "Chaâbi DZ": ~108 BPM (audio-estimated), chroma Bb/A/D/G/B/F
  prominence, warm mid-focused acoustic texture (centroid ~1.7 kHz). This
  track uses 106 BPM with a swung 16th old-school pocket, C minor, and a
  drum-machine/synth palette — different key, groove and instruments.
- Track 4 "Raï Oran": ~57/115 BPM (audio-estimated), F/A/D/C prominence
  (F-major/D-minor area). Different tempo feel, key and texture (this track
  is 80s funk-pop with a synthetic Casio hook, not 2000s raï production).
- Track 8 "Rap DZ Toon": 94 BPM, 4/4, D Hijaz, mandole/mallet + trap kit.
  Different tempo, key and lead palette.
- Track 10 "Diwane Béchar": 104 dotted-quarter BPM, 12/8, G minor pentatonic
  + b5 blue note, guembri/qraqeb/tbal/ney/kalimba. Different tempo, meter,
  key and instrument palette.
- Also distinct from tracks 2 (100 dotted-quarter 6/8, E minor, plucked
  guitar), 5 (D-centred modal), 6 (~68/136 BPM, C# colour), 7 (D minor),
  9 (116 BPM, A major pentatonic, flute + bowed strings). C minor is the
  only untouched tonic across the pack, and the Rhodes/brass/string-pad/
  synth-accordion/drum-machine set does not duplicate any existing palette.
