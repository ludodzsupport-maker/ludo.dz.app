# Double canon / البارود capture — original offline one-shots

`generate.mjs` deterministically synthesizes the seven mono, 22.05 kHz, 16-bit PCM
assets in `artifacts/ludo-dz/public/sounds/capture-shotgun/`. It has no
dependencies, is never imported by the app, and is the only place these sounds
are defined — there are no recordings, samples, soundfonts, external services or
runtime synthesis anywhere in the feature.

```sh
# from the repository root — writes to public/sounds/capture-shotgun/
node tools/audio/capture-shotgun/generate.mjs

# to inspect without touching the shipped assets
node tools/audio/capture-shotgun/generate.mjs /tmp/regen
```

⚠️ The default output directory **overwrites the seven shipped files**. That is
the point (they are generated, not stored by hand), but it also means an
accidental run with a modified script silently changes in-game audio: regenerate
into a temp directory first, compare, then render for real.

Two runs of the same script produce **byte-identical** files (verified: three
independent runs into `/tmp`, all seven SHA-256 sums equal). The only randomness
is a `mulberry32` stream seeded per cue — no `Math.random`, no `Date`.

## Design language

Brief: close, polished, cinematic cartoon Foley — forceful and expensive, but
unmistakably stylized. Not a real firearm, not gore, not a toy "pew", not a stock
explosion, and no music, melody, spoken word, slide whistle, eyebrow sound or
smoke sound.

The register plan comes from the owner feedback recorded in
`tools/audio/magic-spider-silk/README.md`: a phone loudspeaker rolls off below
~200–300 Hz and turns harsh above ~6 kHz, so every cue keeps its body in the
low-mid/mid range and its "crack" in 1.5–4.5 kHz, with a whisper of 5–8 kHz
sheen at least 14 dB under that crack. Gestures are built from **modal impacts**
(damped, slightly pitch-sagging inharmonic partials — what makes a hit sound
like an *object*) plus **micro-grains** (a few milliseconds of band-limited noise
— what makes it sound like *material*), with a restrained early-reflection tail
instead of a reverb. Perfectly smooth exponential envelopes are what make
synthesized impacts read as generators, so grain spacing is irregular per cue and
every noise layer carries slow random amplitude modulation (`wobble()`).

| File | ms | Role in the beat |
| --- | --- | --- |
| `draw.wav` | 400 | Cloth/leather slide plus two faint mechanism ticks and a small mechanical settle. Deliberately quiet: it must never compete with the shot. |
| `cock-1.wav` | 150 | The first "تشك": break-action hinge clack, wood knock, metallic latch. A mechanism, not a voice. |
| `cock-2.wav` | 125 | The same gesture, tighter and more final, so the pair reads as one intentional "chk-chk". |
| `blast.wav` | 500 | One combined shot: action click, controlled crack, low-mid body, short mechanical tail (action cycle + brass tinkle), restrained room. No sub-bass boom, no long reverb, no noise wash. |
| `shatter.wav` | 460 | The whole pawn coming apart: a material crack, then fragment voices in three registers (hollow base, shell body, thin shards) plus dust grains. A pawn breaking — not window glass, not confetti. |
| `debris.wav` | 400 | Sparse, quiet ticks as the last fragments come to rest, with widening spacing and decreasing level. |
| `land.wav` | 95 | A very short, very quiet knock that adds weight under the theme's existing pawn-step cue. No second explosion. |

## Signal chain per cue

layers (float64) → 24 Hz zero-phase high-pass (rumble/DC) → mean removal → mild
odd-harmonic shaping where a cue needs glue → peak normalise to −3 dBFS →
true-peak check by 4× polyphase upsampling → TPDF dither → 16-bit PCM.

No dynamic-range compression is used anywhere, so nothing can pump or distort.
Files start at sample 0 (no leading silence), end at ≤ 0.3 ms of silence, and the
first/last sample sits ≥ 56 dB under peak, so there is no boundary click. Peak
sample is −3.00 dBFS on all seven and nothing clips after dithering. The
generator's own 4× polyphase true-peak readout says −3.00 dBFS; an independent
8× band-limited (FFT zero-stuffed) measurement puts the inter-sample peaks at
−2.99 … −2.66 dBFS, still 4 dB inside the −1 dBFS ceiling.

The generator prints its own verification table on every run (duration, audible
length, size, peak, true peak, RMS, DC, edge level, leading/trailing silence,
band energy split, clipped-sample count) — measured on the **quantized** signal,
i.e. on the bytes that ship.

## Retuning

* **Loudness balance between cues is *not* in the files.** Every file peaks at
  −3 dBFS; the in-engine balance lives in `CAPTURE_SHOTGUN_SFX_LEVELS` in
  `src/lib/sound-manager.ts`. Changing a level there needs no regeneration.
* **Timbre** is edited in the `cueDraw` … `cueLand` bodies at the bottom of the
  script; each is delimited by a `// ───` banner and returns a float64 buffer.
* **Timing** is never duplicated here. The offsets are the exported constants in
  `src/lib/capture-shotgun.ts` (`SHOTGUN_COCK1_AT_MS`, `SHOTGUN_COCK2_AT_MS`,
  `SHOTGUN_FIRE_AT_MS`, `SHOTGUN_SHATTER_AT_MS`, `SHOTGUN_FRAGMENT_MS`) and the
  file lengths only need to cover their own cue, not the beat.

After regenerating, re-check that the shipped files decode at 22 050 Hz mono and
that the total stays near 92 KB (the whole set is fetched once per shotgun
match, on the preload, and never during a move).
