# Magic Mode Switch sounds

The two original cues are mono 16-bit PCM WAVs under `artifacts/ludo-dz/public/sounds/`:

| File | Use | Format |
| --- | --- | --- |
| `magic-switch-float-loop.wav` | **Seamless loop** from first lift through the choice and swap wind-up. Keep the whole file loopable; don't add silence or fades to the replacement WAV. | 16 kHz, 1.250 s, 40,044 bytes |
| `magic-switch-exchange.wav` | **One shot** at the swap commit. No leading silence. | 22.05 kHz, 0.320 s, 14,156 bytes |

Replace either file in place, or update its URL in `src/lib/sound-manager.ts` (relative to `artifacts/ludo-dz`). The level knobs there are `MAGIC_SWITCH_FLOAT_LEVEL` (0.16) and `MAGIC_SWITCH_EXCHANGE_LEVEL` (0.36). The loop uses a 45 ms fade-in and a 25 ms release in Web Audio, not baked into the WAV. Both use the existing Sound Effects setting and the shared voice-ducked bus. Neither is fetched or decoded until a Magic Mode board with Switch enabled mounts.

Regenerate and print measurements with `python tools/audio/magic-switch/synthesize.py` (requires NumPy). The hum uses overlapping bands of periodic noise with a slow swell and a faster flutter; the frequency bins and modulation wrap at the loop boundary. The exchange uses three short upward blips, a curved zip and a decaying arrival pip. No recordings or samples were used.
