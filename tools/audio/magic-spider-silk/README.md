# Magic Spider silk — weave / launch / impact-adhesion one-shots

Offline renderer for the three original silk-shooting effects of Magic Mode's
Spider. The app consumes only the rendered WAVs in
`artifacts/ludo-dz/public/sounds/`:

- `magic-spider-silk-weave.wav` — five secretion-and-gather gestures + pat,
  played at overlay mount (`MagicSpiderSilkOverlay`).
- `magic-spider-silk-launch.wav` — pressure → organic expulsion → departure.
  Its expulsion transient peaks **180 ms** into the file, so playback starts
  180 ms before `SILK_T.release` (2441 ms) and lands exactly on detachment.
- `magic-spider-silk-impact.wav` — contact/adhesion → fibre deployment →
  tightening. Its contact apex sits **~12 ms** into the file, so playback
  starts 12 ms before the contact instant (`flightEnd`, distance-dependent).

This folder (generator, this README) is never imported or shipped.

## Render

```sh
python3 tools/audio/magic-spider-silk/generate.py   # numpy + scipy, dev-only
```

Deterministic (seed `0xC11E42`); re-renders are byte-identical. The Gen-2
Node generator (`generate.mjs`) was retired with this generation — running it
would overwrite these WAVs with the rejected Gen-2 material.

Formats: mono, 22.05 kHz, 16-bit PCM WAV — the same convention as the approved
Spider alert/pounce/bite. File peaks unchanged from generation 1 (weave
−7 dBFS, launch −3 dBFS, impact −3.5 dBFS; durations 1.720 / 0.580 / 0.900 s;
75,896 / 25,622 / 39,734 B) and the in-engine levels in `sound-manager.ts`
(0.28 / 0.44 / 0.40) are untouched — only the acoustic identity changed.

## Generation 3 — what changed and why

Generation 1 was rejected on a real phone (dry textile friction, generic
projectile noise). Generation 2 was rejected as worse (membrane/filament
oscillator chirps read as synth, and its weave gestures measured 80–97%
below 250 Hz — mud on a phone speaker). Generation 3 is not a retune of
either: it is a different production method, modelled on professional
creature Foley construction, built offline at 88.2 kHz:

- **Granular fibre sources** — two synthesised source buffers (pale "fibre",
  dark "dense") are *performed* as hundreds of irregular 4–15 ms micro-grains
  with random pitch, position, and amplitude. The silk is built strand by
  strand, never as steady-state filtered noise.
- **Stick-slip friction** — a band-limited bed gated by irregular slip bursts
  whose rate follows gesture pressure: strands catch and release like real
  fibre friction (extrusion, deployment, tightening).
- **Modal contacts** — banks of damped resonators struck by impulses
  (mouthpart ticks, gather compression, pat presses, the pawn body, seat
  thumps), layered with adhesive grain absorption. No oscillator glides.
- **Variable-rate separation burst** — the launch expulsion layers a modal
  burst with a resampled fibre texture played at rising rate, so the strand
  tears and separates physically; air stays a subordinate low-passed puff.

Per sound: **weave** = mouthpart wake ticks, seed filament at 160 ms, then
five strokes (extrusion: stick-slip + fibre grains; gather: dark grains over
a light modal compression), density rising stroke to stroke, and the pat
presses at 1440–1660 ms. **Launch** = quiet pressure build (grains, creak,
low sub-swell) → expulsion at 180 ms (modal burst + separation burst + tack
grains) → filament departure and subordinate air → settle ticks. **Impact**
= modal contact under an adhesive dark-grain splat → grip ticks → stick-slip
fibre deployment with seating ticks → tightening stick-slip with seat modals
and a final adhesion grain.

Mastering chain: float render at 88.2 kHz → gentle tanh saturation → 9.5 kHz
low-pass → Kaiser polyphase decimation to 22.05 kHz → DC removal → peak
normalize → 1 ms/5 ms fades → 16-bit WAV. Zero clipped samples.

Measured landmarks (gen-3): launch peak sample @181.7 ms (170–240 ms energy
centroid 193 ms); impact peak @14.3 ms with the loudest 8 ms window at
8–16 ms; whole-file band shares balanced across <250 Hz / 250 Hz–1 kHz /
1–4 kHz; worst 80 Hz narrowband dominance ≤58% (weave), ≤32% (launch), and
the deliberate 133 Hz contact fundamental in the impact tail. One known
cosmetic flaw: a few 25 ms pockets between weave gestures (the 160 ms seed
point, two stroke seams) fall to −59…−65 dB — they read as pauses between
strokes rather than dropouts, but are flagged for the device listening pass.

**Listening status:** the rendering agent cannot audition audio. These
measurements prove the absence of the Gen-1/2 failure modes (dry textile,
low-end mud, harsh resonance, silence holes, clipping); they cannot prove
creature believability. Owner phone listening remains the artistic judge.

## Replace a file later

Overwrite a WAV (keep the name, or change its URL in `src/lib/sound-manager.ts`),
keeping sample-0 onset and — for launch/impact — the peak offsets above, or
update `SILK_SFX_LAUNCH_PEAK_MS` / `SILK_SFX_IMPACT_PEAK_MS` in
`MagicSpiderSilkOverlay.tsx` to match.
