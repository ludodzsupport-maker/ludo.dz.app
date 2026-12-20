# Magic Spider — original offline one-shots

`generate.mjs` deterministically synthesizes the three original mono, 22.05 kHz, 16-bit PCM assets in `artifacts/ludo-dz/public/sounds/`. It has no dependencies and is never imported by the app. Run from the repository root with:

```sh
node tools/audio/magic-spider/generate.mjs
```

The sounds share a dry, tactile shell/resin identity. They use short inharmonic damped modes and band-limited noise bursts, with no borrowed samples, external audio, sustained tones, reverberation, or runtime synthesis:

- **Alert (0.18 s):** two unequal, quiet articulated shell ticks with a soft joint/body resonance.
- **Pounce (0.30 s):** a close low-mid leg scrape into two tightly spaced front-leg clicks; the second click is the grip snap, with a brief damped body response.
- **Bite (0.42 s):** a compact, weighty jaw/body thock, several irregular midrange resin fracture bursts, and a few quickly diminishing piece-separation ticks.

All files begin at sample zero and receive a short terminal fade in the generated event envelopes. The generator scales alert to −8 dBFS peak and pounce/bite to −4.5/−3 dBFS. Their independent in-game bus multipliers are `MAGIC_SPIDER_ALERT_LEVEL`, `MAGIC_SPIDER_POUNCE_LEVEL`, and `MAGIC_SPIDER_BITE_LEVEL` in `src/lib/sound-manager.ts`.
