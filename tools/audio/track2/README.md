# Track 2 layer renderer

This standalone renderer is outside `artifacts/ludo-dz` and is not imported by the app. It uses deterministic procedural, warm damped-string piano synthesis and modeled hand percussion over the original MP3; it does not replace or re-synthesize the recorded lead.

Run from the repository root in a Python environment with `numpy`, `scipy`, `soundfile`, and `imageio-ffmpeg` installed:

```sh
python tools/audio/track2/generate.py
```

The script retrieves the immutable original MP3 from `source_revision` in `params.json` with `git show`, then overwrites only `artifacts/ludo-dz/public/sounds/bgm-algerian-loop.mp3`. This avoids layering repeatedly on the rendered file. The parameters record the analysis assumptions, section map, levels, and seed. Use the same dependency versions for bit-identical source-layer synthesis; script-level random choices use seed `20261208`.
