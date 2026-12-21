# Magic Spider silk — weave / launch / impact-adhesion one-shots

Offline renderer for the three original silk-shooting effects of Magic Mode's
Spider. The app consumes only the rendered WAVs in
`artifacts/ludo-dz/public/sounds/`:

- `magic-spider-silk-weave.wav` — five secretion-and-gather gestures + pat,
  played at overlay mount (`MagicSpiderSilkOverlay`).
- `magic-spider-silk-launch.wav` — pressure → organic expulsion → departure.
  Its expulsion transient peaks **180 ms** into the file, so playback starts
  180 ms before `SILK_T.release` (2441 ms) and lands exactly on detachment.
- `magic-spider-silk-impact.wav` — splat → adhesive spreading → sticky
  tightening. Its contact apex sits **12 ms** into the file, so playback
  starts 12 ms before the contact instant (`flightEnd`, distance-dependent).

This folder (generator, this README) is never imported or shipped.

## Render

```sh
node tools/audio/magic-spider-silk/generate.mjs   # no dependencies, deterministic
```

Formats: mono, 22.05 kHz, 16-bit PCM WAV — the same convention as the approved
Spider alert/pounce/bite. File peaks unchanged from generation 1 (weave
−7 dBFS, launch −3 dBFS, impact −3.5 dBFS; durations 1.720 / 0.580 / 0.900 s;
75,896 / 25,622 / 39,734 B) and the in-engine levels in `sound-manager.ts`
(0.28 / 0.44 / 0.40) are untouched — only the acoustic identity changed.

## Generation 2 — what changed and why

Generation 1 was rejected on a real phone: it read as dry textile friction
and generic projectile noise (noise-led band sweeps; >4 kHz energy 12–16%).
Generation 2 is sticky creature Foley built from different primitives —
filtered noise is now only a lowpassed, grain-enveloped bed under:

- **Membrane voices** — slightly stretched harmonic stacks pitch-bending
  through a moving cavity formant (the creature's mouth): secretion pulls,
  kneads, the expulsion spit (332→80 Hz), the splat thump (248→61 Hz).
- **Filament stretches** — harmonic stacks drawn out through a sweeping
  bandpass with a pinch envelope that thins and separates: strands pulled
  from the mouth each weave gesture, the launch's trailing filament, the
  impact's spreading/tightening draws.
- **Tack chirps** — short downward pitch chirps as adhesive micro-events
  separate and seat (droplet tacks, strand releases, attachment grains).
- **Suction swallows and correlated viscous grains** — pull-ins at each
  gesture, knead/spread beds whose bumps ride the `SILK_NET` deployment grid.

Per sound: **weave** = mouth wake movements, seed filament at 160 ms, then
per stroke suction → filament stretch → tack separation → viscous gather
(strand shortens and knead deepens as the ball densifies), adhesive pat at
1440–1660 ms. **Launch** = nonlinear pressure build (membrane + gurgle
grains) → membrane expulsion burst with tack cluster at 180 ms → lowpassed
air puff + separating filament. **Impact** = membrane splat + droplet tacks
→ grain spreading with mini-filaments and seating tacks → suction + filament
pinch + membrane squelch tightening with a final adhesion grain.

Measured gen-2 vs gen-1 (whole-file band shares): energy above 4 kHz falls
14.3%→6.6% (weave), 11.6%→3.7% (launch), 15.9%→8.5% (impact), while the
250 Hz–1 kHz membrane body rises 20%→41%, 28%→54%, 18%→30%. Landmarks
verified: launch peak at 180.0 ms, impact peak at 12.6 ms, no clipping,
DC ≤ 1.9e-6, sample-0 onset/ends, byte-identical re-renders.

## Replace a file later

Overwrite a WAV (keep the name, or change its URL in `src/lib/sound-manager.ts`),
keeping sample-0 onset and — for launch/impact — the peak offsets above, or
update `SILK_SFX_LAUNCH_PEAK_MS` / `SILK_SFX_IMPACT_PEAK_MS` in
`MagicSpiderSilkOverlay.tsx` to match.
