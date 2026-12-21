#!/usr/bin/env python3
"""Generation 3 — cinematic creature Foley for the three Spider-silk effects.

Offline only; the app loads the resulting 22.05 kHz mono WAVs.
Run:  python3 tools/audio/magic-spider-silk/generate.py
Requires (development only): numpy, scipy.

Why this generation exists: generations 1 (noise-led friction sweeps) and 2
(membrane/filament oscillator chirps) were both rejected on a real phone.
This is a different production method, modelled on professional creature
Foley construction:

  * Source material is synthesised once as granular "fiber" buffers, then
    performed — not filtered — into gestures: hundreds of irregular micro-
    grains with random pitch, position and amplitude.
  * Friction is a stick-slip model: a band-limited bed gated by irregular
    slip bursts whose rate follows the gesture pressure.
  * Contacts are modal strikes: banks of damped resonators excited by
    impulses (a small hollow pawn body, mouthpart ticks, seat thumps),
    layered with adhesive grain absorption — never oscillator glides.
  * The launch expulsion layers a modal burst with a variable-rate
    resampled fiber burst (a strand separating under stretch) and tack
    grains; air is a subordinate low-passed puff.
  * Everything renders in float at 88.2 kHz (4x), passes a restrained
    saturation + 9.5 kHz low-pass master, and is decimated with a Kaiser
    polyphase filter to the shipping 22.05 kHz mono 16-bit assets.

Synchronisation contract (unchanged, approved): weave 1.720 s with five
gestures at 340 + 220k ms and pat at 1440-1660 ms; launch 0.580 s with the
expulsion transient peaking at 180 ms; impact 0.900 s with the contact apex
at ~12 ms. File peaks: weave -7 dBFS, launch -3 dBFS, impact -3.5 dBFS.
"""
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt

SR4 = 88200          # internal render rate (4x shipping rate)
SR = 22050           # shipping rate
OUT = Path(__file__).resolve().parents[3] / "artifacts/ludo-dz/public/sounds"
rng = np.random.default_rng(0xC11E42)

# ---------------------------------------------------------------------------
# Small DSP helpers (all at SR4 unless noted)
# ---------------------------------------------------------------------------

def bp_noise(dur, lo, hi, order=3):
    """White noise through a Butterworth band-pass (a source texture)."""
    n = max(16, int(round(dur * SR4)))
    sos = butter(order, [lo, hi], btype="bandpass", fs=SR4, output="sos")
    return sosfilt(sos, rng.standard_normal(n))


def shaped_noise(dur, shelf_hz, shelf_db, lp_hz):
    """White noise with a smooth spectral shelf + low-pass (FFT-shaped)."""
    n = max(16, int(round(dur * SR4)))
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1.0 / SR4)
    shelf_db_now = shelf_db * 0.5 * (1.0 + np.tanh(np.log2(np.maximum(f, 1.0) / shelf_hz)))
    shelf = 10 ** (shelf_db_now / 20.0)
    lp = 1.0 / (1.0 + (f / lp_hz) ** 6)
    out = np.fft.irfft(spec * shelf * lp, n)
    return out / (np.sqrt(np.mean(out ** 2)) + 1e-12)


def env_pow(u, p):
    return np.sin(np.pi * np.clip(u, 0, 1)) ** p


def add_at(x, t0, sig, gain=1.0):
    i0 = int(round(t0 * SR4))
    i0 = max(0, min(i0, len(x)))
    n = min(len(sig), len(x) - i0)
    if n > 0:
        x[i0:i0 + n] += gain * sig[:n]


def reslice(src, start, length, rate):
    """Read `length` output samples from src at position `start`, played at
    `rate` (rate>1 = higher/shorter). Linear interpolation, wrapping."""
    idx = start + np.arange(length) * rate
    idx = np.mod(idx, len(src) - 2)
    i0 = np.floor(idx).astype(int)
    frac = idx - i0
    return src[i0] * (1 - frac) + src[i0 + 1] * frac


# ---------------------------------------------------------------------------
# Granular cloud: irregular micro-grains from a source buffer, performed by
# an envelope — the fiber/extrusion/gather/spread textures of this generation.
# ---------------------------------------------------------------------------

def grain_cloud(x, t0, dur, src, rate_hz, grain_ms, amp, env_fn,
                pitch=(0.80, 1.22), rate_curve=None):
    total = int(dur * SR4)
    i0 = int(round(t0 * SR4))
    t = 0.0
    while t < dur:
        u = t / dur
        rate = rate_hz * (rate_curve(u) if rate_curve else 1.0)
        # Poisson-ish spacing with a bounded maximum gap (no dropouts).
        t += min(rng.exponential(1.0 / max(rate, 1.0)), 1.8 / max(rate, 1.0))
        if t >= dur:
            break
        gdur = rng.uniform(grain_ms[0], grain_ms[1]) / 1000.0
        glen = max(8, int(gdur * SR4))
        play_rate = rng.uniform(*pitch)
        start = rng.integers(0, max(1, len(src) - 4096))
        grain = reslice(src, float(start), glen, play_rate)
        win = np.hanning(glen) ** 1.5
        pos = i0 + int(t * SR4)
        n = min(glen, len(x) - pos)
        if n <= 0:
            continue
        g_amp = amp * env_fn(u) * rng.uniform(0.45, 1.15)
        x[pos:pos + n] += g_amp * grain[:n] * win[:n]
    return x


# ---------------------------------------------------------------------------
# Stick-slip friction bed: band noise gated by irregular slip bursts whose
# density follows the gesture envelope (pressure).
# ---------------------------------------------------------------------------

def stick_slip(x, t0, dur, amp, lo, hi, env_fn, slip_rate):
    n = int(round(dur * SR4))
    bed = bp_noise(dur + 0.05, lo, hi, order=2)[:n]
    gate = np.full(n, 0.05)
    t = 0.0
    while t < dur:
        u = t / dur
        t += rng.exponential(1.0 / max(slip_rate(u), 0.5))
        if t >= dur:
            break
        blen = int(rng.uniform(0.006, 0.020) * SR4)
        pos = int(t * SR4)
        end = min(n, pos + blen)
        if end > pos:
            bump = np.hanning(end - pos) ** 1.2 * rng.uniform(0.55, 1.0)
            gate[pos:end] = np.maximum(gate[pos:end], 0.05 + 0.95 * bump)
    env = env_fn(np.arange(n) / max(n - 1, 1))
    add_at(x, t0, amp * bed * gate * env)


# ---------------------------------------------------------------------------
# Modal strike: damped resonator bank excited at t0 (physical contact).
# ---------------------------------------------------------------------------

def modal(x, t0, dur, modes, amp):
    """modes: list of (freq_hz, gain, tau_s)."""
    n = int(round(dur * SR4))
    t = np.arange(n) / SR4
    sig = np.zeros(n)
    for freq, g, tau in modes:
        phase = rng.uniform(0, 2 * np.pi)
        sig += g * np.sin(2 * np.pi * freq * t + phase) * np.exp(-t / tau)
    # 1.5 ms raised-cosine attack so the strike speaks, never clicks.
    atk = max(2, int(0.0015 * SR4))
    sig[:atk] *= np.linspace(0, 1, atk) ** 0.7
    sig *= np.exp(-t / (dur * 0.55)) ** 0.25
    add_at(x, t0, amp * sig)


def tick_cluster(x, t0, src, amp, count=4, spread=0.035, grain_ms=(3, 9)):
    """Mouthpart articulation: a few irregular bright micro-grains."""
    for i in range(count):
        tt = t0 + i * spread * rng.uniform(0.4, 1.3) + rng.uniform(0, 0.004)
        glen = int(rng.uniform(*grain_ms) / 1000 * SR4)
        start = rng.integers(0, len(src) - glen - 2)
        grain = reslice(src, float(start), glen, rng.uniform(0.85, 1.25))
        win = np.hanning(glen) ** 1.5
        add_at(x, tt, amp * rng.uniform(0.5, 1.0) * grain * win)


def varrate_burst(x, t0, dur, src, rate0, rate1, amp, env_fn):
    """A fiber burst played at a bending rate (stretch/separation motion)."""
    n = int(round(dur * SR4))
    u = np.arange(n) / max(n - 1, 1)
    rate = rate0 * (rate1 / rate0) ** u
    pos = np.cumsum(rate) + rng.integers(0, len(src) // 2)
    pos = np.mod(pos, len(src) - 2)
    i0 = np.floor(pos).astype(int)
    frac = pos - i0
    sig = src[i0] * (1 - frac) + src[i0 + 1] * frac
    add_at(x, t0, amp * sig * env_fn(u))


# ---------------------------------------------------------------------------
# Source textures (per render, seeded)
# ---------------------------------------------------------------------------

def make_sources():
    # Bright fiber: the extrusion/spread material.
    fiber = bp_noise(2.0, 650, 2600, order=3)
    fiber /= (np.sqrt(np.mean(fiber ** 2)) + 1e-12)
    # Dark knead body: gathering mass.
    dark = shaped_noise(2.0, shelf_hz=900, shelf_db=-7, lp_hz=1500)
    # Air: smooth low-passed breath bed.
    air = shaped_noise(1.0, shelf_hz=700, shelf_db=-4, lp_hz=2400)
    return fiber, dark, air


# ---------------------------------------------------------------------------
# SOUND 1 — WEAVE (1.720 s): secretion and gathering by a living creature.
# Per gesture: mouthpart ticks -> stick-slip extrusion draw -> viscous gather
# with a small modal compression. Density/pressure grows stroke by stroke.
# ---------------------------------------------------------------------------

def render_weave():
    fiber, dark, _air = make_sources()
    x = np.zeros(int(round(1.720 * SR4)))
    # Wake: two tiny mouthpart clusters (the creature rouses itself).
    tick_cluster(x, 0.030, fiber, 0.21, count=3, spread=0.030)
    tick_cluster(x, 0.105, fiber, 0.16, count=2, spread=0.026)
    # Seed secretion at 160 ms: a short extrusion blip + seating tick.
    grain_cloud(x, 0.162, 0.085, fiber, 55, (5, 13), 0.55,
                lambda u: env_pow(u, 0.9))
    tick_cluster(x, 0.250, fiber, 0.30, count=1, grain_ms=(4, 8))
    modal(x, 0.246, 0.07, [(310, 0.5, 0.018), (520, 0.25, 0.012)], 0.20)

    for k in range(5):
        s = 0.340 + 0.220 * k
        dense = k / 4.0
        # 1) Mouthpart articulation opening the gesture.
        tick_cluster(x, s + 0.004, fiber, 0.34 + 0.05 * k, count=3 + (k % 2),
                     spread=0.016)
        # 2) Extrusion draw: granular fiber pulled from the mouth, rate and
        #    brightness rising with the ball's growing density.
        grain_cloud(x, s + 0.020, 0.112 - 0.006 * k, fiber,
                    46 + 12 * k, (4, 11), 0.74 - 0.10 * dense,
                    lambda u: 0.22 + 0.78 * env_pow(u, 0.85))
        # 3) Stick-slip fibrous friction under the draw (the strand's texture
        #    as it tensions and slips through the limbs).
        stick_slip(x, s + 0.026, 0.105 - 0.006 * k, 0.26 - 0.06 * dense,
                   520 + 60 * k, 1500 + 170 * k,
                   lambda u: 0.18 + 0.82 * env_pow(u, 1.0),
                   lambda u: 26 + 30 * u + 8 * k)
        # 4) Gather: dark viscous grains compressing onto the ball.
        grain_cloud(x, s + 0.118, 0.088, dark, 52 + 8 * k, (6, 15),
                    0.58 + 0.24 * dense,
                    lambda u: 0.28 + 0.72 * env_pow(u, 1.1))
        # 5) Small modal compression as the mass seats.
        f0 = 182 - 9 * k
        modal(x, s + 0.138, 0.085,
              [(f0, 1.0, 0.035), (f0 * 1.55, 0.45, 0.022), (f0 * 2.4, 0.18, 0.012)],
              0.14 + 0.06 * dense)

    # Pat / check (1440-1660 ms): adhesive compression of the finished ball —
    # a deeper modal press, dense dark grains, micro-ticks, softer re-press.
    modal(x, 1.444, 0.16, [(148, 1.0, 0.038), (232, 0.5, 0.026), (371, 0.22, 0.014)],
          0.38)
    grain_cloud(x, 1.448, 0.145, dark, 70, (6, 16), 0.62,
                lambda u: env_pow(u, 1.0))
    tick_cluster(x, 1.452, fiber, 0.30, count=3, spread=0.020)
    modal(x, 1.560, 0.11, [(132, 1.0, 0.040), (208, 0.42, 0.026)], 0.20)
    grain_cloud(x, 1.562, 0.085, dark, 52, (7, 16), 0.42,
                lambda u: env_pow(u, 1.1))
    return x


# ---------------------------------------------------------------------------
# SOUND 2 — LAUNCH (0.580 s): pressure -> expulsion (180 ms) -> departure.
# ---------------------------------------------------------------------------

def render_launch():
    fiber, dark, air = make_sources()
    x = np.zeros(int(round(0.580 * SR4)))
    peak = 0.180
    # A. Internal pressure (0-175 ms): nonlinear build — stick-slip creak
    #    grains accelerating, a controlled low body swell, sparse then
    #    denser mouthpart ticks as the creature commits.
    stick_slip(x, 0.010, 0.168, 0.27, 280, 1050,
               lambda u: 0.12 + 0.88 * u ** 2.2,
               lambda u: 14 + 55 * u ** 1.6)
    sub = shaped_noise(0.20, shelf_hz=160, shelf_db=-3, lp_hz=320)
    u = np.arange(len(sub)) / SR4 / 0.20
    add_at(x, 0.0, 0.09 * sub[:int(0.185 * SR4)] * (0.15 + 0.85 * np.clip(u[:int(0.185 * SR4)], 0, 1) ** 2.4))
    tick_cluster(x, 0.055, fiber, 0.20, count=2, spread=0.030)
    tick_cluster(x, 0.128, fiber, 0.28, count=3, spread=0.018)
    # B. Expulsion at 180 ms: modal burst (body punch) + variable-rate fiber
    #    separation + tack grains. The peak lands on detachment by design.
    modal(x, peak - 0.012, 0.20,
          [(138, 0.85, 0.045), (232, 0.62, 0.042), (386, 0.40, 0.028),
           (628, 0.20, 0.018), (1040, 0.09, 0.010)], 1.05)
    varrate_burst(x, peak - 0.010, 0.115, fiber, 1.75, 0.52, 0.85,
                  lambda u: np.exp(-u * 3.2) * np.minimum(1, u * 14 + 0.25))
    grain_cloud(x, peak + 0.004, 0.055, dark, 90, (4, 10), 0.55,
                lambda u: np.exp(-u * 2.4))
    # C. Departure: compact low-passed air puff (subordinate) while the
    #    trailing fiber thins grain by grain and separates.
    puff = bp_noise(0.20, 320, 1750, order=2)
    pu = np.arange(len(puff)) / SR4 / 0.20
    puff_env = env_pow(np.clip(pu, 0, 1.15), 0.9) * np.exp(-np.clip(pu, 0, None) * 1.1)
    add_at(x, peak, 0.28 * puff * puff_env)
    grain_cloud(x, peak + 0.012, 0.155, fiber, 54, (4, 11), 0.36,
                lambda u: env_pow(u, 0.8) * (1 - 0.55 * u),
                pitch=(0.65, 1.15), rate_curve=lambda u: 1.0 - 0.65 * u)
    # Settle: two faint mouthpart ticks as the creature recovers.
    tick_cluster(x, 0.405, fiber, 0.16, count=2, spread=0.034)
    grain_cloud(x, 0.430, 0.060, dark, 40, (7, 15), 0.20,
                lambda u: env_pow(u, 1.2))
    return x


# ---------------------------------------------------------------------------
# SOUND 3 — IMPACT (0.900 s): contact -> deployment -> attachment/tension.
# ---------------------------------------------------------------------------

def render_impact():
    fiber, dark, _air = make_sources()
    x = np.zeros(int(round(0.900 * SR4)))
    # A. Contact (~12 ms apex): modal strike of the small pawn body under an
    #    adhesive grain splat; droplet grains stagger in as the mass grips.
    modal(x, 0.009, 0.22,
          [(186, 1.0, 0.062), (308, 0.55, 0.040), (512, 0.28, 0.022),
           (864, 0.12, 0.012)], 0.74)
    grain_cloud(x, 0.004, 0.105, dark, 84, (4, 10), 0.86,
                lambda u: np.exp(-u * 2.8) * (0.35 + 0.65 * np.minimum(1, u * 10)))
    tick_cluster(x, 0.030, fiber, 0.22, count=1, grain_ms=(4, 9))
    tick_cluster(x, 0.056, fiber, 0.22, count=1, grain_ms=(4, 8))
    tick_cluster(x, 0.086, fiber, 0.16, count=1, grain_ms=(3, 7))
    # B. Deployment (100-650 ms): tightly wound fiber releases — a granular
    #    cloud whose envelope bumps ride the net grid (crown, meridians,
    #    rings, rim), band falling as strands extend; tiny modal plucks as
    #    individual strands tension; stick-slip whisper under the spread.
    grid = [0.10, 0.24, 0.38, 0.52, 0.66, 0.80, 0.92]
    def deploy_env(u):
        swell = env_pow(np.clip(u * 1.05, 0, 1), 1.15)
        bumps = sum(np.exp(-0.5 * ((u - c) / 0.085) ** 2) for c in grid)
        return (0.40 + 0.60 * swell) * (0.55 + 0.34 * np.minimum(1.0, bumps))
    grain_cloud(x, 0.055, 0.590, fiber, 74, (4, 11), 0.34, deploy_env,
                pitch=(0.80, 1.30))
    stick_slip(x, 0.085, 0.52, 0.13, 900, 2600, deploy_env,
               lambda u: 30 + 18 * u)
    for (tt, ff) in [(0.125, 1180), (0.215, 1320), (0.325, 1090),
                     (0.440, 1240), (0.545, 1010)]:
        modal(x, tt, 0.075, [(ff, 0.8, 0.020), (ff * 1.71, 0.3, 0.010)], 0.10)
    # C. Attachment & tension (515-850 ms): strands pull snug — stick-slip
    #    sweep falling in band, a pressure-draw swell, two modal seat thumps,
    #    and a final adhesion grain cluster as the trap sets.
    stick_slip(x, 0.515, 0.290, 0.42, 620, 1750,
               lambda u: env_pow(u, 0.9),
               lambda u: 34 - 12 * u)
    modal(x, 0.578, 0.14, [(142, 1.0, 0.048), (219, 0.4, 0.028)], 0.24)
    modal(x, 0.695, 0.11, [(128, 1.0, 0.028), (198, 0.38, 0.018)], 0.16)
    grain_cloud(x, 0.800, 0.055, dark, 80, (4, 10), 0.34,
                lambda u: env_pow(u, 1.0))
    tick_cluster(x, 0.812, fiber, 0.22, count=2, spread=0.016)
    return x


# ---------------------------------------------------------------------------
# Master: restrained saturation -> 9.5 kHz low-pass -> polyphase decimation
# -> DC removal -> peak to target -> short clean fades -> 16-bit WAV.
# ---------------------------------------------------------------------------

def master(x4, target_db):
    y = np.tanh(x4 * 1.08) / 1.08
    sos = butter(6, 9500, btype="lowpass", fs=SR4, output="sos")
    y = sosfilt(sos, y)
    y = resample_poly(y, 1, 4)  # Kaiser-windowed anti-alias decimation
    y = y - np.mean(y)
    peak = np.max(np.abs(y)) or 1.0
    y *= (10 ** (target_db / 20)) / peak
    # 1 ms in / 5 ms out clean fades at shipping rate.
    fi = int(0.001 * SR)
    fo = int(0.005 * SR)
    y[:fi] *= np.linspace(0, 1, fi)
    y[-fo:] *= np.linspace(1, 0, fo) ** 1.5
    return y


def write_wav(name, y, target_db):
    pcm = np.clip(np.round(y * 32767), -32768, 32767).astype("<i2")
    header = bytearray(44)
    data = pcm.tobytes()
    header[0:4] = b"RIFF"
    header[4:8] = (36 + len(data)).to_bytes(4, "little")
    header[8:12] = b"WAVE"
    header[12:16] = b"fmt "
    header[16:20] = (16).to_bytes(4, "little")
    header[20:22] = (1).to_bytes(2, "little")
    header[22:24] = (1).to_bytes(2, "little")
    header[24:28] = SR.to_bytes(4, "little")
    header[28:32] = (SR * 2).to_bytes(4, "little")
    header[32:34] = (2).to_bytes(2, "little")
    header[34:36] = (16).to_bytes(2, "little")
    header[36:40] = b"data"
    header[40:44] = len(data).to_bytes(4, "little")
    path = OUT / name
    path.write_bytes(bytes(header) + data)
    peak_i = int(np.argmax(np.abs(y)))
    rms = float(np.sqrt(np.mean(y ** 2)))
    print(f"{name}: {len(y)/SR:.3f} s, {44+len(data)} B, "
          f"peak {target_db:.2f} dBFS @ {peak_i/SR*1000:.1f} ms, "
          f"RMS {20*np.log10(rms):.2f} dBFS, DC {np.mean(y):.2e}, "
          f"clipped {int(np.sum(np.abs(pcm) >= 32767))}")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    write_wav("magic-spider-silk-weave.wav", master(render_weave(), -7.0), -7.0)
    write_wav("magic-spider-silk-launch.wav", master(render_launch(), -3.0), -3.0)
    write_wav("magic-spider-silk-impact.wav", master(render_impact(), -3.5), -3.5)
