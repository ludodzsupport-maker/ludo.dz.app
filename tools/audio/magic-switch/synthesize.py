"""Generate and measure the two original mono PCM Switch cues (requires NumPy)."""
from pathlib import Path
import wave

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'artifacts/ludo-dz/public/sounds'
PEAK = 10 ** (-3 / 20)


def db(x):
    return 20 * np.log10(x)


def write(name, samples, sr):
    samples = PEAK * samples / max(abs(samples))
    pcm = np.rint(32767 * samples).astype('<i2')
    path = OUT / name
    with wave.open(str(path), 'wb') as wav:
        wav.setparams((1, 2, sr, 0, 'NONE', 'not compressed'))
        wav.writeframes(pcm.tobytes())
    x = pcm.astype(float) / 32768
    print(f'{name}: {len(x)/sr:.3f}s, {path.stat().st_size:,} B, '
          f'peak {db(max(abs(x))):.2f} dBFS, RMS {db(np.std(x)):.2f} dBFS, '
          f'{np.count_nonzero(abs(pcm.astype(int)) >= 32767)} clipped samples')
    return x


# Circular band-limited noise: broad overlapping electrical resonances, no
# sustained oscillator. All Fourier bins and both wobble rates wrap exactly.
sr = 16000
n = 20000
rng = np.random.default_rng(1701)
f = np.fft.rfftfreq(n, 1/sr)
weights = sum(a * np.exp(-0.5*((f-c)/w)**2)
              for a, c, w in [(0.55, 340, 86), (1, 625, 145), (0.67, 1050, 215), (0.16, 1820, 360)])
weights *= np.minimum(1, (f/240)**2)
weights[[0, -1]] = 0
noise = np.fft.irfft(weights * np.exp(2j*np.pi*rng.random(len(f))), n)
phase = 2*np.pi*np.arange(n)/n
wobble = 1 + .22*np.sin(2*phase) + .09*np.sin(33*phase + .45*np.sin(3*phase))
x = write('magic-switch-float-loop.wav', noise * wobble, sr)
power = abs(np.fft.rfft(x))**2
band = power[(f >= 240) & (f <= 2000)]
print(f'  seam step {abs(x[0]-x[-1]):.5f}, interior step RMS {np.std(np.diff(x)):.5f}, '
      f'largest bin {100*max(power)/sum(power):.2f}% of energy, '
      f'240–2000 Hz flatness {np.exp(np.mean(np.log(band)))/np.mean(band):.3f}, '
      f'wobble {(1-min(wobble)/max(wobble))*100:.1f}% peak-to-trough')

# Three short upward impulses, a fast curved zip, and a small clean pip.
# Smooth edges and rapidly decaying partials instead of any added hiss.
sr = 22050
t = np.arange(round(.32*sr))/sr
exchange = np.zeros_like(t)


def pulse(at, dur, f0, f1, amp, partial=.16, bend=1.0):
    u = (t-at)/dur
    keep = (u > 0) & (u < 1)
    u = u[keep]
    phase = 2*np.pi*dur*(f0*u + (f1-f0)*u**(1+bend)/(1+bend))
    env = np.sin(np.pi*np.minimum(u/.13, 1)/2)**2 * (1-u)**2.5
    exchange[keep] += amp*env*(np.sin(phase) + partial*np.sin(2*phase + .35))


pulse(0, .035, 620, 1450, .46)
pulse(.027, .034, 840, 1980, .60)
pulse(.052, .036, 1150, 2420, .74)
pulse(.079, .106, 3050, 570, 1, partial=.21, bend=.55)
pulse(.17, .15, 1510, 1410, .34, partial=.10)
x = write('magic-switch-exchange.wav', exchange, sr)
f = np.fft.rfftfreq(len(x), 1/sr)
power = abs(np.fft.rfft(x))**2
print(f'  spectral centroid {np.sum(f*power)/sum(power):.0f} Hz, '
      f'energy above 8 kHz {100*sum(power[f>8000])/sum(power):.5f}%')
for path in sorted(OUT.glob('magic-gate-*.wav')):
    with wave.open(str(path), 'rb') as wav:
        x = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2') / 32768
    print(f'{path.name}: {path.stat().st_size:,} B, RMS {db(np.std(x)):.2f} dBFS '
          f'({db(np.std(x)*.4):.2f} dBFS at gate gain)')
