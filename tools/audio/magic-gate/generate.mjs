// Deterministic, dependency-free offline renderer for the Magic Mode gate
// teleport pair:
//   • magic-gate-swallow.wav — the pawn being sucked into the black-hole gate
//   • magic-gate-teleport.wav — the bright sci-fi "zip" out to the destination
//
// Usage (from this directory):
//   node generate.mjs
//
// Writes ../../../artifacts/ludo-dz/public/sounds/magic-gate-{swallow,teleport}.wav
// (mono, 44.1 kHz, 16-bit PCM — the same format as the project's other bundled
// one-shot cues, e.g. pop-d.wav / pop-z.wav / flag-paint-splat.wav).
//
// Design rule for both cues: they are built almost entirely from FILTERED
// NOISE. The only pitched material is a very short, quickly gliding low
// "thump" (swallow) / "pop" (teleport), always under ~50 ms and never a held
// note — there is no oscillator that sustains, no chord, no fifth, no drone.
// The app itself never runs this script: it only reads the rendered .wav files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(HERE, '../../../artifacts/ludo-dz/public/sounds');
const SWALLOW_OUT = path.join(OUT_DIR, 'magic-gate-swallow.wav');
const TELEPORT_OUT = path.join(OUT_DIR, 'magic-gate-teleport.wav');

// ─── TUNING ─────────────────────────────────────────────────────────────────
// Everything that shapes the two cues lives here. Levels are linear gains;
// the final normalise/fade block below is the only global stage.
const SR = 44100;
const PEAK_DBFS = -3;          // same peak convention as pop-d.wav / pop-z.wav
const FADE_IN_MS = 4;          // no click at sample 0, but the onset starts at 0
const FADE_OUT_MS = 8;
const MASTER_LOWPASS_HZ = 6000; // guarantees limited energy above 6 kHz
const MASTER_HIGHPASS_HZ = 35;  // DC blocker: a short low thump must not leave offset

const SWALLOW = {
  durationSec: 0.30,
  seed: 20261217,
  // Layer 1 — the suction itself: a band of noise pulled inward, bright → dark.
  // This is the "shhhwoop". Q ≈ 1.1 keeps it airy rather than tonal.
  suction: {
    level: 1.0,
    fStartHz: 3400,
    fEndHz: 220,
    sweepSec: 0.22,      // keeps descending through the tail — never a held band
    q: 1.1,
    attackSec: 0.008,
    peakSec: 0.085,
    decayTauSec: 0.048,
    correlation: 0.22,
  },
  // Layer 2 — the top-edge "shhh" that darkens fastest, so the pull reads as
  // inward rather than as a falling whistle.
  air: {
    level: 0.34,
    fStartHz: 6800,
    fEndHz: 700,
    sweepSec: 0.18,
    q: 0.9,
    attackSec: 0.004,
    peakSec: 0.045,
    decayTauSec: 0.040,
    correlation: 0.0,
  },
  // Layer 3 — the very short low pressure-drop thump at the end. It GLIDES
  // downward for its whole life and is gone in ~50 ms, so it never settles.
  thump: {
    level: 0.45,
    startSec: 0.232,
    fStartHz: 150,
    fEndHz: 46,
    glideSec: 0.060,
    decayTauSec: 0.014,
    lowpassHz: 520,
  },
};

const TELEPORT = {
  durationSec: 0.45,
  seed: 20261218,
  // Layer 1 — the "zip": a noise band sweeping upward through space.
  zip: {
    level: 1.0,
    fStartHz: 700,
    fEndHz: 5800,
    sweepSec: 0.40,      // keeps rising through the tail — never a held band
    q: 1.2,
    attackSec: 0.004,
    peakSec: 0.055,
    decayTauSec: 0.105,
    correlation: 0.22,
  },
  // Layer 2 — a brighter sheen riding one octave up, same gesture.
  sheen: {
    level: 0.28,
    fStartHz: 2800,
    fEndHz: 8800,
    sweepSec: 0.36,
    q: 0.9,
    attackSec: 0.004,
    peakSec: 0.045,
    decayTauSec: 0.085,
    correlation: 0.0,
  },
  // Layer 3 — glassy shimmer: short narrow-band NOISE grains (not sine pings),
  // so the sparkle is inharmonic and can never read as a note or a chord. Each
  // grain glides a little downward so no single band ever sits still.
  // [startSec, centreHz, endHz, q, level, decayTauSec]
  shimmer: [
    [0.095, 4600, 4200, 6.0, 0.17, 0.036],
    [0.150, 5600, 5100, 6.5, 0.19, 0.042],
    [0.205, 6000, 5450, 7.0, 0.18, 0.040],
    [0.258, 5200, 4700, 6.0, 0.15, 0.034],
    [0.305, 5800, 5250, 6.5, 0.13, 0.030],
  ],
  shimmerCorrelation: 0.0,
  // Layer 4 — the soft arrival pop: a short low-mid noise puff + a very short
  // gliding low sine that keeps gliding for its whole life. Soft attack,
  // quick decay; no click, no held pitch.
  pop: {
    level: 0.50,
    startSec: 0.330,
    fStartHz: 760,
    fEndHz: 320,
    sweepSec: 0.070,
    q: 1.4,
    attackSec: 0.004,
    decayTauSec: 0.045,
    toneLevel: 0.22,
    toneStartHz: 340,
    toneEndHz: 165,
    toneGlideSec: 0.075,
    toneLowpassHz: 1100,
    correlation: 0.0,
  },
};

// ─── helpers ────────────────────────────────────────────────────────────────
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zero-mean noise with a little one-pole correlation (softer than raw white). */
function makeNoise(seed, correlation) {
  const rand = mulberry32(seed);
  let previous = 0;
  return () => {
    const white = rand() * 2 - 1;
    const value = previous * correlation + white * (1 - correlation);
    previous = value;
    return value;
  };
}

/** RBJ biquad with per-sample coefficient updates (smooth, stable for sweeps). */
class Biquad {
  constructor(type, freq, q, rate) {
    this.type = type;
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.set(freq, q, rate);
  }
  set(freq, q, rate) {
    const w0 = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
    const cos = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    let b0, b1, b2;
    if (this.type === 'lowpass') {
      b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2;
    } else if (this.type === 'highpass') {
      b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2;
    } else {
      // bandpass, 0 dB peak gain
      b0 = alpha; b1 = 0; b2 = -alpha;
    }
    const a0 = 1 + alpha;
    const a1 = -2 * cos;
    const a2 = 1 - alpha;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2
      - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x;
    this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp = (a, b, t) => a + (b - a) * t;
/** Log-linear frequency glide: constant octaves/second, no zipper. */
const sweepLog = (f0, f1, t, T) => f0 * (f1 / f0) ** clamp01(t / T);
/** Fast smooth attack, hold to `peakSec`, then exponential release. */
function swell(t, attackSec, peakSec, tauSec) {
  if (t <= 0) return 0;
  const attack = smooth(t / attackSec);
  const decay = t <= peakSec ? 1 : Math.exp(-(t - peakSec) / tauSec);
  return attack * decay;
}

// ─── renderers ──────────────────────────────────────────────────────────────
function renderSwallow(p) {
  const N = Math.round(SR * p.durationSec);
  const mix = new Float64Array(N);
  const add = (i, v) => { if (i >= 0 && i < N) mix[i] += v; };

  // Layer 1 — suction band.
  {
    const noise = makeNoise(p.seed + 11, p.suction.correlation);
    const bp = new Biquad('bandpass', p.suction.fStartHz, p.suction.q, SR);
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      bp.set(sweepLog(p.suction.fStartHz, p.suction.fEndHz, t, p.suction.sweepSec), p.suction.q, SR);
      const env = swell(t, p.suction.attackSec, p.suction.peakSec, p.suction.decayTauSec);
      if (env > 1e-4) add(i, bp.process(noise()) * env * p.suction.level);
    }
  }

  // Layer 2 — top-edge air.
  {
    const noise = makeNoise(p.seed + 23, p.air.correlation);
    const bp = new Biquad('bandpass', p.air.fStartHz, p.air.q, SR);
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      bp.set(sweepLog(p.air.fStartHz, p.air.fEndHz, t, p.air.sweepSec), p.air.q, SR);
      const env = swell(t, p.air.attackSec, p.air.peakSec, p.air.decayTauSec);
      if (env > 1e-4) add(i, bp.process(noise()) * env * p.air.level);
    }
  }

  // Layer 3 — short gliding low thump (pressure drop).
  {
    const start = Math.round(p.thump.startSec * SR);
    const lp = new Biquad('lowpass', p.thump.lowpassHz, 0.7, SR);
    let phase = 0;
    for (let i = start; i < N; i++) {
      const t = (i - start) / SR;
      const f = sweepLog(p.thump.fStartHz, p.thump.fEndHz, t, p.thump.glideSec);
      phase += (2 * Math.PI * f) / SR;
      const env = Math.exp(-t / p.thump.decayTauSec);
      add(i, lp.process(Math.sin(phase)) * env * p.thump.level);
    }
  }

  return mix;
}

function renderTeleport(p) {
  const N = Math.round(SR * p.durationSec);
  const mix = new Float64Array(N);
  const add = (i, v) => { if (i >= 0 && i < N) mix[i] += v; };

  // Layer 1 — the zip band.
  {
    const noise = makeNoise(p.seed + 31, p.zip.correlation);
    const bp = new Biquad('bandpass', p.zip.fStartHz, p.zip.q, SR);
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      bp.set(sweepLog(p.zip.fStartHz, p.zip.fEndHz, t, p.zip.sweepSec), p.zip.q, SR);
      const env = swell(t, p.zip.attackSec, p.zip.peakSec, p.zip.decayTauSec);
      if (env > 1e-4) add(i, bp.process(noise()) * env * p.zip.level);
    }
  }

  // Layer 2 — bright sheen.
  {
    const noise = makeNoise(p.seed + 47, p.sheen.correlation);
    const bp = new Biquad('bandpass', p.sheen.fStartHz, p.sheen.q, SR);
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      bp.set(sweepLog(p.sheen.fStartHz, p.sheen.fEndHz, t, p.sheen.sweepSec), p.sheen.q, SR);
      const env = swell(t, p.sheen.attackSec, p.sheen.peakSec, p.sheen.decayTauSec);
      if (env > 1e-4) add(i, bp.process(noise()) * env * p.sheen.level);
    }
  }

  // Layer 3 — glassy shimmer grains (narrow-band noise, inharmonic).
  for (const [startSec, centreHz, endHz, q, level, tau] of p.shimmer) {
    const noise = makeNoise(p.seed + Math.round(startSec * 1000) + centreHz, p.shimmerCorrelation);
    const bp = new Biquad('bandpass', centreHz, q, SR);
    const start = Math.round(startSec * SR);
    const life = tau * 4;
    for (let i = start; i < N; i++) {
      const t = (i - start) / SR;
      if (t > life) break;
      bp.set(sweepLog(centreHz, endHz, t, life), q, SR);
      const env = swell(t, 0.003, 0.004, tau);
      if (env > 1e-4) add(i, bp.process(noise()) * env * level);
    }
  }

  // Layer 4 — soft arrival pop: noise puff + very short gliding tone.
  {
    const start = Math.round(p.pop.startSec * SR);
    const noise = makeNoise(p.seed + 59, p.pop.correlation);
    const bp = new Biquad('bandpass', p.pop.fStartHz, p.pop.q, SR);
    const lp = new Biquad('lowpass', p.pop.toneLowpassHz, 0.7, SR);
    let phase = 0;
    for (let i = start; i < N; i++) {
      const t = (i - start) / SR;
      bp.set(sweepLog(p.pop.fStartHz, p.pop.fEndHz, t, p.pop.sweepSec), p.pop.q, SR);
      const env = swell(t, p.pop.attackSec, p.pop.attackSec + 0.004, p.pop.decayTauSec);
      if (env > 1e-4) add(i, bp.process(noise()) * env * p.pop.level);

      const f = sweepLog(p.pop.toneStartHz, p.pop.toneEndHz, t, p.pop.toneGlideSec);
      phase += (2 * Math.PI * f) / SR;
      const tenv = Math.exp(-t / (p.pop.decayTauSec * 0.85));
      add(i, lp.process(Math.sin(phase)) * tenv * p.pop.toneLevel);
    }
  }

  return mix;
}

// ─── master stage + WAV write ───────────────────────────────────────────────
function masterAndWrite(mix, outPath) {
  const N = mix.length;
  const lp = new Biquad('lowpass', MASTER_LOWPASS_HZ, 0.7, SR);
  const hp = new Biquad('highpass', MASTER_HIGHPASS_HZ, 0.7, SR);
  for (let i = 0; i < N; i++) mix[i] = hp.process(lp.process(mix[i]));

  const fadeIn = Math.round((FADE_IN_MS / 1000) * SR);
  const fadeOut = Math.round((FADE_OUT_MS / 1000) * SR);
  for (let i = 0; i < fadeIn; i++) mix[i] *= smooth(i / fadeIn);
  for (let i = 0; i < fadeOut; i++) mix[N - 1 - i] *= smooth(i / fadeOut);

  let peak = 0;
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(mix[i]));
  const gain = 10 ** (PEAK_DBFS / 20) / peak;

  const pcm = Buffer.alloc(44 + N * 2);
  pcm.write('RIFF', 0);
  pcm.writeUInt32LE(36 + N * 2, 4);
  pcm.write('WAVE', 8);
  pcm.write('fmt ', 12);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);        // PCM
  pcm.writeUInt16LE(1, 22);        // mono
  pcm.writeUInt32LE(SR, 24);
  pcm.writeUInt32LE(SR * 2, 28);   // byte rate
  pcm.writeUInt16LE(2, 32);        // block align
  pcm.writeUInt16LE(16, 34);       // bits
  pcm.write('data', 36);
  pcm.writeUInt32LE(N * 2, 40);

  let clipped = 0;
  let sumSq = 0;
  let outPeak = 0;
  let dc = 0;
  for (let i = 0; i < N; i++) {
    const v = mix[i] * gain;
    const s = Math.max(-1, Math.min(1, v));
    if (s !== v) clipped++;
    outPeak = Math.max(outPeak, Math.abs(s));
    sumSq += s * s;
    dc += s;
    pcm.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, pcm);
  return {
    output: path.relative(process.cwd(), outPath),
    bytes: pcm.length,
    sampleRate: SR,
    channels: 1,
    bits: 16,
    samples: N,
    durationSeconds: +(N / SR).toFixed(4),
    peakDbfs: +(20 * Math.log10(outPeak)).toFixed(2),
    rmsDbfs: +(20 * Math.log10(Math.sqrt(sumSq / N))).toFixed(2),
    dcOffset: +(dc / N).toFixed(6),
    clippedSamples: clipped,
  };
}

const swallow = masterAndWrite(renderSwallow(SWALLOW), SWALLOW_OUT);
const teleport = masterAndWrite(renderTeleport(TELEPORT), TELEPORT_OUT);
console.log(JSON.stringify({ swallow, teleport }, null, 2));
