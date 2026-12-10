#!/usr/bin/env python3
"""Render the original Rap DZ Toon bed; requires numpy and ffmpeg with libmp3lame.

Usage: python3 scripts/audio/generate-rap-dz-toon.py /path/to/ffmpeg
The MP3 includes a 1.6 s repeated tail for the player's overlap-crossfade.
"""
import math
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

# All musical controls are collected here. Times in pattern arrays are eighth
# notes within a bar; lead/stab tuples are (bar, eighth, scale degree, octave).
RAP_DZ_TOON = {
    "sample_rate": 44100,
    "bpm": 93.75,
    "bars": 8,
    "swing": 0.09,  # delay every offbeat eighth by this fraction of an eighth
    "scale_semitones": [0, 1, 4, 5, 7, 8, 10],  # D Phrygian dominant
    "root_hz": 146.8323839587,  # D3
    "kick": [0, 3, 6], "snare": [2, 6],
    "dum": [0, 5], "tak": [2, 3.5, 6, 7.5],
    "hat": [0, 1, 2, 3, 4, 5, 6, 7],
    "bass": [(0, 0), (3, 0), (5, 4), (6.5, 0)],
    "lead": [(0, 1, 0, 1), (0, 3, 1, 1), (0, 5, 2, 1),
             (1, 1, 4, 1), (1, 4, 2, 1), (1, 6, 1, 1),
             (2, 3, 0, 1), (3, 1, 1, 1), (3, 4, 0, 1),
             (4, 1, 0, 1), (4, 3, 1, 1), (4, 5, 4, 1),
             (5, 1, 5, 1), (5, 4, 4, 1), (5, 6, 2, 1),
             (6, 3, 1, 1), (7, 1, 2, 1), (7, 4, 0, 1)],
    "stabs": [(0, 6, 2, 1), (1, 3, 4, 1), (2, 6, 1, 1), (3, 5, 2, 1),
              (4, 6, 2, 1), (5, 3, 4, 1), (6, 6, 1, 1), (7, 5, 2, 1)],
    "boing": [(3, 7), (7, 7)],
    "gains": {"kick": 0.22, "snare": 0.075, "dum": 0.095, "tak": 0.035,
              "hat": 0.023, "bass": 0.105, "lead": 0.065, "stab": 0.055,
              "boing": 0.025},
    "overlap_seconds": 1.6,
    "saturation_drive": 10.0, "output_gain": 0.69,
}
C = RAP_DZ_TOON
SR = C["sample_rate"]
beat = 60 / C["bpm"]
period = round(C["bars"] * 4 * beat * SR)
mix = np.zeros(period, dtype=np.float64)
rng = np.random.default_rng(818)


def envelope(t, attack, decay):
    return np.minimum(1, t / attack) * np.exp(-t / decay)


def place(bar, eighth, signal, voice):
    # Odd eighths swing; half-eighth ornaments remain in between.
    swing = C["swing"] if int(eighth) % 2 else 0
    start = round((bar * 4 * beat + (eighth + swing) * beat / 2) * SR)
    indices = (start + np.arange(len(signal))) % period
    np.add.at(mix, indices, signal * C["gains"][voice])


def times(seconds):
    return np.arange(round(seconds * SR)) / SR


def noise(n):
    # Smooth noise keeps all percussion soft and avoids brittle highs.
    x = rng.standard_normal(n)
    return np.convolve(x, np.ones(9) / 9, mode="same")


def frequency(degree, octave):
    return C["root_hz"] * 2 ** (octave + C["scale_semitones"][degree] / 12)


def drum(kind):
    if kind == "kick":
        t = times(.30); phase = 2 * np.pi * (52*t + 80*.035*(1-np.exp(-t/.035)))
        return np.sin(phase) * envelope(t, .003, .09)
    if kind == "dum":
        t = times(.25); phase = 2*np.pi*(120*t + 50*.03*(1-np.exp(-t/.03)))
        return np.sin(phase) * envelope(t, .004, .07)
    if kind == "snare":
        t = times(.17)
        return (noise(len(t)) * 1.4 + .4*np.sin(2*np.pi*190*t)) * envelope(t, .002, .045)
    if kind == "tak":
        t = times(.10)
        return (noise(len(t)) + .5*np.sin(2*np.pi*650*t)) * envelope(t, .002, .026)
    t = times(.07)  # qarqabou-inspired, softened inharmonic metallic ticks
    metallic = sum(np.sin(2*np.pi*f*t) for f in [1700, 2117, 2633]) / 3
    return (metallic * .65 + noise(len(t)) * .35) * envelope(t, .002, .018)


def pitched(degree, octave, kind):
    f = frequency(degree, octave)
    if kind == "bass":
        t = times(.25); env = envelope(t, .005, .105)
        return (np.sin(2*np.pi*f*t) + .17*np.sin(4*np.pi*f*t)) * env
    if kind == "lead":
        t = times(.29); env = envelope(t, .012, .12)
        # Warm plucked/reedy harmonic mix with a gentle pitch scoop.
        phase = 2*np.pi*f*(t - .012*.025*(1-np.exp(-t/.025)))
        return (np.sin(phase) + .28*np.sin(2*phase) + .10*np.sin(3*phase))*env
    t = times(.20); env = envelope(t, .004, .055)
    return (np.sin(2*np.pi*f*t) + .3*np.sin(2*np.pi*f*2.76*t))*env


for bar in range(C["bars"]):
    for kind in ("kick", "snare", "dum", "tak", "hat"):
        for eighth in C[kind]:
            place(bar, eighth, drum(kind), kind)
    for eighth, degree in C["bass"]:
        place(bar, eighth, pitched(degree, -1, "bass"), "bass")
for kind in ("lead", "stabs"):
    voice = "stab" if kind == "stabs" else kind
    for bar, eighth, degree, octave in C[kind]:
        place(bar, eighth, pitched(degree, octave, voice), voice)
for bar, eighth in C["boing"]:
    t = times(.16)
    phase = 2*np.pi*(310*t + 170*.05*(1-np.exp(-t/.05)))
    place(bar, eighth, np.sin(phase)*envelope(t, .008, .045), "boing")

# All notes wrap around the musical period. The repeated tail exactly matches
# the head, so the existing linear 1.6-second overlap does not shorten the bar.
mix = np.tanh(mix * C["saturation_drive"]) * C["output_gain"]
assert np.max(np.abs(mix)) < 1, "PCM clipping: lower output_gain or voice gains"
tail = round(C["overlap_seconds"] * SR)
rendered = np.concatenate([mix, mix[:tail]])
pcm = np.round(rendered * 32767).astype('<i2')
output = Path(__file__).resolve().parents[2] / "artifacts/ludo-dz/public/sounds/bgm-rap-dz-toon-loop.mp3"
with tempfile.TemporaryDirectory() as temp:
    wav = Path(temp) / "loop.wav"
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run([sys.argv[1] if len(sys.argv) > 1 else "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                    "-i", str(wav), "-codec:a", "libmp3lame", "-b:a", "96k", "-write_xing", "1", str(output)], check=True)
print(f"{output}: musical period {period/SR:.3f}s, encoded duration {(period+tail)/SR:.3f}s, PCM peak {np.max(np.abs(mix)):.3f}")
