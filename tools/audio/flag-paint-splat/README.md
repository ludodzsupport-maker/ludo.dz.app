# Flag theme — paint-splat cue

Offline renderer for the Flag board's paint-splat sound: a short, soft, cartoon
"wet splat on the floor" that plays the instant a hopping pawn's paint mark
appears on a tile.

The app consumes only `artifacts/ludo-dz/public/sounds/flag-paint-splat.wav`.
This generator, its analyser and this README live outside the app bundle and are
never shipped or imported by the game.

## Render

```sh
cd tools/audio/flag-paint-splat
node generate.mjs     # no dependencies, deterministic (seeded), ~0.1 s
```

Output: `artifacts/ludo-dz/public/sounds/flag-paint-splat.wav`
(mono, 44.1 kHz, 16-bit PCM, 300 ms, 26,504 bytes, peak −3.00 dBFS — the same
convention as the other bundled one-shots `pop-d.wav` / `pop-z.wav`).

## Verify

```sh
node measure.mjs ../../../artifacts/ludo-dz/public/sounds/flag-paint-splat.wav
```

Reports peak / approximate true peak / RMS / DC offset / leading silence / band
energy split / spectral centroid / a 25 ms band envelope, and can equally be
pointed at `pop-d.wav`, `pop-z.wav` or `dice-roll-classic.wav` for comparison.

## Replace it with your own file

Drop any short (≈0.2–0.4 s) mono/stereo WAV **or** MP3/OGG over
`artifacts/ludo-dz/public/sounds/flag-paint-splat.wav`/`.mp3`/`.ogg` and update
one string in `artifacts/ludo-dz/src/lib/sound-manager.ts`
(`FLAG_PAINT_SPLAT_URL`). No other code change is needed: the loader decodes
whatever that URL points at.

If you keep a WAV, keep it sample-exact from sample 0 — MP3 adds ~20–30 ms of
leading silence on decode (that is why the bundled one-shots are WAV).

## What the sound is

Three layers, all synthesized here (no samples, no third-party material):

1. **Impact (0–70 ms):** swept low-pass noise contact + a round low thump
   (300 → 170 Hz) + a short mid "plap" glide (780 → 330 Hz) + a wide band of
   noise sweeping 1.5 kHz → 620 Hz ("wet slap"). The 500–1500 Hz band is where a
   phone's tiny speaker is most efficient, so this is what makes it read as wet
   contact on a handset without any high-frequency hiss.
2. **Squelch (20–210 ms):** a resonant band-pass (Q 3) sweeping 500 → 1550 →
   620 Hz with a 27 Hz amplitude wobble, plus a low "gloop" sine
   (235 → 340 → 190 Hz) — the cartoon squish.
3. **Tail (130–300 ms):** a soft settling noise wash plus three tiny droplet
   plips (700 / 900 / 1150 Hz).

Master: 5.2 kHz air roll-off, 5 ms fade-in / 6 ms fade-out, peak normalised to
−3 dBFS. Measured: 0.11 % of energy above 6 kHz (no hiss), 5 % in 2–4 kHz (no
harshness), centroid 769 Hz.

In game it plays at gain 0.36 on the shared SFX bus → −11.4 dBFS peak, about
1.1 dB below the Flag hop's own "boing" (−10.3 dBFS), with no clipping even when
two splats overlap (−10.7 dBFS) or a splat lands with the hop cue (−7.6 dBFS).
Full numbers: `params.json`.
