# Magic Spider silk — weave / launch / impact-adhesion one-shots

Offline renderer for the three original silk-shooting effects of Magic Mode's
Spider. The app consumes only the rendered WAVs in
`artifacts/ludo-dz/public/sounds/`:

- `magic-spider-silk-weave.wav` — five weaving strokes + pat/check, played at
  overlay mount (`MagicSpiderSilkOverlay`).
- `magic-spider-silk-launch.wav` — elastic tension → release snap → air
  whoosh. Its release transient peaks **180 ms** into the file, so playback
  starts 180 ms before `SILK_T.release` (2441 ms) and the snap lands exactly
  on detachment.
- `magic-spider-silk-impact.wav` — impact thock → net unfold → tightening.
  Its contact apex sits **12 ms** into the file, so playback starts 12 ms
  before the contact instant (`flightEnd`, which already varies with flight
  distance — never a fixed delay).

This folder (generator, this README) is never imported or shipped.

## Render

```sh
node tools/audio/magic-spider-silk/generate.mjs   # no dependencies, deterministic
```

Formats: mono, 22.05 kHz, 16-bit PCM WAV — the same convention as the approved
Spider alert/pounce/bite (`tools/audio/magic-spider`). Peak targets: weave
−7 dBFS, launch −3 dBFS, impact −3.5 dBFS. In-engine levels are independent
constants in `src/lib/sound-manager.ts` (`MAGIC_SPIDER_SILK_WEAVE_LEVEL` 0.28,
`MAGIC_SPIDER_SILK_LAUNCH_LEVEL` 0.44, `MAGIC_SPIDER_SILK_IMPACT_LEVEL` 0.40),
giving in-engine peaks ≈ −18 / −10 / −11.5 dBFS beside bite ≈ −11.4 dBFS.

## What the sounds are

A coherent silk family — fine fibrous friction (shaped noise bands), elastic
thread tension (quiet, heavily damped inharmonic partials, always under a
noise bed), and adhesive strand grains. No borrowed samples, no sustained
tones, no whistles, no spring FM, no metallic resonances; a 6.3 kHz master
low-pass keeps them smooth on phone speakers.

- **Weave (1.72 s, 75,896 B):** near-silent wake rustle, a tiny seed tack at
  160 ms, then five friction-sweep strokes on the accepted 220 ms grid
  (340 + 220k ms) that grow in level (+4 dB) and brightness stroke by stroke
  as the ball densifies, over a sub-threshold continuity bed so joins dip
  without silence; a soft fibrous pat/check at 1440–1660 ms ends the build.
- **Launch (0.58 s, 25,622 B):** rising elastic strain (0–180 ms), the
  release snap at 180 ms (damped modes 204/337/556/903/1478 Hz over a soft
  burst — ≈10 dB above the tension RMS), a compact 190 ms upward whoosh,
  and a faint ring-down. No flight sound beyond the whoosh.
- **Impact (0.90 s, 39,734 B):** soft elastic-adhesive thock at contact
  (apex 12 ms), tack grains, then the unfold (≈60–650 ms): a delicate
  spreading bed with strand grains on the `SILK_NET` deployment grid
  (crown → meridians → rings → rim), closing with a restrained tightening
  gesture (515–850 ms, two seat ticks + a faint final adhesion grain).

Measured (offline analysis, 2026-12-21): all files start/end at sample 0, no
clipping, DC ≤ 1.2e-6, >6 kHz energy ≤ 1.9%. Weave stroke RMS rises
−22.8 → −18.7 dBFS across the five strokes with joins ≈ −27 dBFS (no digital
silence); launch snap peaks at 179.9 ms; impact peaks at the 12 ms design
apex (sample peak 7.8 ms, composite-transient jitter).

## Replace a file later

Overwrite a WAV (keep the name, or change its URL in `src/lib/sound-manager.ts`),
keeping sample-0 onset and — for launch/impact — the peak offsets above, or
update `SILK_SFX_LAUNCH_PEAK_MS` / `SILK_SFX_IMPACT_PEAK_MS` in
`MagicSpiderSilkOverlay.tsx` to match.
