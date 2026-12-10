# Track 9 — Hook DZ

Procedural, seeded stereo renderer for the ninth background loop: a hip-hop
instrumental with Algerian spirit and Ludo's cartoon feel, engineered as an
EARWORM — one tiny motif, many repeats, instantly memorable and hummable.
Original composition — no samples, no vocals, nothing derived from existing
songs or well-known riffs. The app bundle consumes only the rendered
`bgm-hook-dz-loop.mp3`; these tools and dependencies live outside the app.

## Render

```sh
cd tools/audio/track9
npm ci
npm run render
```

The output is written to `artifacts/ludo-dz/public/sounds/bgm-hook-dz-loop.mp3`
(16 bars, 44.1 kHz PCM source, 192 kb/s stereo MP3). Every musical parameter
(tempo, swing, scale, hook motif and rhythm, answer notes, bass motif,
variation schedule, drum slots, per-hit levels, timbres, gains, limiter,
lowpass, peak trim, seam crossfade) lives in the single `PARAMS` block at the
top of `generate.mjs`.

## Verify levels and loop boundary

Install Python packages from `requirements.txt` in an isolated environment, then
decode each MP3 to float WAV and measure:

```sh
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-ambient-loop.mp3 /tmp/track1.wav
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-hook-dz-loop.mp3 /tmp/track9.wav
python measure.py /tmp/track1.wav
python measure.py /tmp/track9.wav
```

`measure.py` reports BS.1770 integrated LUFS, sample peak, a 4x polyphase
true-peak estimate, the wrap sample jump, and relative RMS over the first/last
50 ms. The checked measurements are recorded in `params.json`:

- integrated loudness −16.13 LUFS (reference track 1: −15.91 LUFS, track 8:
  −16.19 LUFS — all inside the existing −15.9…−16.4 LUFS band, so switching
  tracks never causes a volume jump)
- sample peak −4.25 dBFS, estimated true peak −4.12 dBTP → below the −3 dBTP
  ceiling with margin (the render is trimmed to `masterPeakCeilingDb` −6.5
  dBFS before encoding, which absorbs the MP3 coding overshoot)
- wrap sample jump −47.2 dBFS and a −0.19 dB level difference across the seam
  → no click or gap at the loop point

The source arrangement is exactly 16 × 2.4 s = 38.4 s = 1,693,440 samples; the
decoded MP3 includes its encoder frame delay/padding (38.426 s), while the
musical loop stays aligned to its first PCM sample, exactly like tracks 1–8.

For the hook-versus-backing check, render a muted analysis pass and compare
band energies:

```sh
MUTE_HOOK=1 npm run render   # hook + drone silent
node decode.mjs ../../../artifacts/ludo-dz/public/sounds/bgm-hook-dz-loop.mp3 /tmp/track9_nohook.wav
```

Hook + drone sit 14.5 dB (200–400 Hz), 14.2 dB (400–900 Hz) and 7.7 dB
(2.5–6 kHz) above the backing, so the motif reads clearly over the beat without
shouting; the render is then restored with a plain `npm run render`.

## Design notes

A Nahawand (harmonic minor) in A — A B C D E F G#, raised 7th (G#) — 100 BPM
in 4/4 with a light 6 % swing on the off-beat eighths and a half-time feel
(tak/clap on beat 3), 16-bar seamless loop. Harmony cycles four bars
(Am, Am, Dm, E) inside the loop; the E-major V chord carries the raised 7th
(G# in its third and in the bass) and pulls back into the tonic at every 4-bar
boundary and at the loop seam. Every musical value lives in the `PARAMS` block
of `generate.mjs`.

### The hook (the earworm)

One monophonic 1-bar motif plays on **all 16 bars** — audible from bar 1,
slot 0, no intro. Contour is mostly stepwise with repeated notes and exactly
**one signature leap**: a perfect fourth landing on the syncopated "and of 3"
(slot 5), immediately followed by a stepwise descent (leap then fill). Range
A3–E4 = a perfect fifth. Degrees (A harmonic minor):

- **motifA** — degrees 1 2 3 | 2 **5** 4 3 → A3 B3 C4 | B3 **E4** D4 C4
  (the leap is B3→E4; descent E4–D4–C4)
- **motifB** — degrees 3 2 1 | 1 **4** 3 2 → C4 B3 A3 | A3 **D4** C4 B3
  (the leap is A3→D4; descent D4–C4–B3)

Rhythm of both motifs: **short-short-long** (1/8 1/8 1/4) — short — **LEAP**
(1/8 on the "and of 3") — 1/16 — *[1/16 breath]* — final 1/8. The
anticipatory 1/16 rest sits right before the final note, and the closing
16th + 1/8 pair (D4–C4 / C4–B3) is the recurring **2-note tag** that ends
every phrase. Loop form: **A (bars 1–8) · B answer (bars 9–12) · A′
(bars 13–16)** — the motif or its answer is present in 16 of 16 bars.

Call and response: the hook (bright mandole/qanun-like Karplus–Strong pluck
blended with a soft mallet body) plays the motif; a second timbre — a short
pizzicato/marimba stab with a 140 ms release — answers on the off-beats
(slot 3, under the hook's held note, and slot 6.5, inside the hook's breath).
On phrase ends (bars 4, 8, 12, 16) the answer adds the second tag note at
slot 7.5, so the tag pair (6.5 + 7.5) brackets the hook's final note and
becomes the track's signature.

The bass is a simple **2-bar melodic 808 motif** that interlocks with the
hook: odd bars root–root–fifth (the fifth doubles the leap beat), even bars
root–third–root (the syncopated third fills the hook's held note), with a
22 ms / 2-semitone onset glide; roots stay at A2/D2/E2 so it stays clean on
phone speakers.

Ornaments are synthesized, not sampled: gasba-style grace notes lean into the
long C4 on bars 4 and 8, and every leap in the A′ section slides into pitch
(short mandole slide). The beat is a half-time derbouka/bendir layer — low
`dum` (pitch-drop sine, syncopated on 1 / and-of-2 / and-of-3), sharp `tak`
(noise snap + skin body) on beat 3, a soft bendir frame dum on beat 4 of even
bars, a light rim tak on phrase ends, and a qarqabou-like metallic shaker on
the eighths (inharmonic partials + highpassed noise).

### Variation schedule (one tiny surprise every 4 bars)

| Bar | Surprise |
|---|---|
| 4 | gasba grace note into the long C4 (+ answer tag + hat roll) |
| 8 | octave flick on the signature leap (E4→E5, 16ths) (+ grace + tag + roll) |
| 12 | one-beat drum drop-out on beat 3 (dum, tak and hats silent); drums return on beat 4 with a hat roll |
| 16 | cartoon pitch-slide "boing" (250→520 Hz) on the last beat (+ roll + tag), leading naturally back into bar 1 |

The B section (bars 9–12) thins the arrangement slightly for long-session
comfort — drone and frame dum out, answer stabs silent on bars 9–10, kick
simplified and hats reduced to quarters on bars 9–10 — then everything returns
for A′ (bars 13–16). Per-bar RMS stays within −19.5…−17.9 dBFS, so there are
no sudden loud elements.

Background-friendly throughout: no vocals, no harsh highs (15 kHz master
lowpass, spectral centroid 4.7 kHz, energy above 6 kHz at −17.4 dB), hook in
the mid register (A3–E4 with one E5 flick), limiter + peak trim for headroom.
The master chain is lowpass → soft tanh saturation → ceiling limiter →
true-peak trim, then `lamejs` 192 kb/s stereo encoding. `params.json` stores
the seed, timing, hook/answer/bass data, variation schedule, levels, mix
settings, measured verification values and render size.
