// Deterministic, dependency-free offline renderer for the Magic Mode gate's
// two teleport cues: the SWALLOW (pawn pulled into the gate) and the TELEPORT
// (pawn arrives at its destination). Same alien-device family, one signature.
//
// Usage (from this directory):
//   node generate.mjs
//
// Writes into ../../../artifacts/ludo-dz/public/sounds/:
//   magic-gate-swallow.wav   (mono, 22.05 kHz, 16-bit PCM, ~0.32 s)
//   magic-gate-teleport.wav  (mono, 22.05 kHz, 16-bit PCM, ~0.44 s)
//
// The app never runs this script: it only reads the two .wav files.
// Edit PARAMS to retune; the synthesis code below is generic.
//
// No noise anywhere, no sustained notes: every partial is either a sweeping
// carrier, an inharmonic FM sideband, or a short decaying grain. Rendered at
// 4x (88.2 kHz) so FM sidebands never fold back, then band-limited by a
// windowed-sinc FIR (passband to ~9.6 kHz) and decimated to 22.05 kHz.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(HERE, '../../../artifacts/ludo-dz/public/sounds');

// ─── TUNING ─────────────────────────────────────────────────────────────────
const PARAMS = {
  outSampleRate: 22050,
  oversample: 4,           // render at 88.2 kHz internally
  peakDbfs: -3,            // same peak convention as the other bundled one-shots
  fir: { taps: 257, cutoffHz: 9600 }, // Blackman-windowed sinc
  // Shared signature (both cues): inharmonic FM ratio √2 (metallic, never a
  // musical interval) and a fast 47 Hz wobble on the FM index (the "machine").
  shared: { ratio: Math.SQRT2, wobbleHz: 47, wobbleDepth: 0.35 },

  // SWALLOW — tight, crisp energy drain. Descending FM zap + a tiny thunk.
  swallow: {
    durationSec: 0.32,
    zap: {
      startHz: 3400, endHz: 190, // exponential glide over the WHOLE cue (never held)
      glideSec: 0.32,
      attackSec: 0.0012,
      decaySec: 0.085,
      indexStart: 6.0, indexBase: 1.0, indexDecaySec: 0.055, // bright bite, then settles
      ringRatio: 0.618, ringDepth: 0.4,                       // ring-mod "machine" buzz
      level: 1.0,
    },
    thunk: {
      startSec: 0.245,
      startHz: 118, endHz: 40, glideSec: 0.075,
      attackSec: 0.001,
      decaySec: 0.03,
      harmonic2: 0.25,
      level: 0.2,
    },
  },

  // TELEPORT — quick bright upward zip, glassy sparkle, phasing, small blip.
  teleport: {
    durationSec: 0.44,
    zip: {
      startHz: 600, endHz: 4400, sweepSec: 0.44, sweepCurve: 0.55, // fast early, never flat
      attackSec: 0.004,            // smooth onset (not a sharp click)
      decaySec: 0.16,
      indexStart: 1.5, indexBase: 0.7, indexDecaySec: 0.09,
      ringRatio: 0.618, ringDepth: 0.2,
      level: 0.8,
    },
    // Flanger-style phasing on the zip + sparkles (delay in ms).
    phasing: { rateHz: 7.5, centreMs: 1.4, depthMs: 1.0, mix: 0.7 },
    sparkles: [ // glassy bell grains: [onsetSec, fundamentalHz, level]
      [0.085, 2600, 0.20],
      [0.135, 3300, 0.18],
      [0.190, 3950, 0.15],
    ],
    // Each grain is a continuous upward chirp (exp rate per second), never a
    // steady sine: its pitch keeps climbing for its whole audible life.
    sparkle: { bellRatio: 1.59, bellLevel: 0.35, chirpPerSec: 8, decaySec: 0.018 },
    blip: {
      atSec: 0.355,
      startHz: 2500, endHz: 1450, glideSec: 0.045,
      index: 0.8, attackSec: 0.0015, decaySec: 0.018,
      level: 0.55,
    },
  },
};

// ─── helpers ────────────────────────────────────────────────────────────────
const OS = PARAMS.outSampleRate * PARAMS.oversample;
const TWO_PI = Math.PI * 2;

/** Attack ramp then exponential release; exactly 0 before t=0. */
function env(t, attackSec, decaySec) {
  if (t < 0) return 0;
  return Math.min(1, t / attackSec) * Math.exp(-t / decaySec);
}

/** Log-linear (exponential) pitch glide, clamped to the end pitch at glideSec. */
function glide(t, startHz, endHz, glideSec) {
  const u = Math.min(1, Math.max(0, t / glideSec));
  return startHz * (endHz / startHz) ** u;
}

/** Blackman-windowed sinc low-pass, unity DC gain. */
function firLowpass(taps, cutoffHz, rate) {
  const M = (taps - 1) / 2;
  const fc = cutoffHz / rate;
  const h = new Float64Array(taps);
  let sum = 0;
  for (let n = 0; n < taps; n++) {
    const x = n - M;
    const sinc = x === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * x) / (Math.PI * x);
    const w = 0.42 - 0.5 * Math.cos((2 * Math.PI * n) / (taps - 1)) + 0.08 * Math.cos((4 * Math.PI * n) / (taps - 1));
    h[n] = sinc * w;
    sum += h[n];
  }
  for (let n = 0; n < taps; n++) h[n] /= sum;
  return h;
}

// ─── SWALLOW ────────────────────────────────────────────────────────────────
function renderSwallow() {
  const p = PARAMS.swallow;
  const s = PARAMS.shared;
  const z = p.zap;
  const t = p.thunk;
  const N = Math.round(OS * p.durationSec);
  const out = new Float64Array(N);
  const dt = 1 / OS;

  let phC = 0, phM = 0, phR = 0;
  let phT = 0, phT2 = 0;
  for (let i = 0; i < N; i++) {
    const time = i / OS;

    // Zap: exponential carrier glide 2.9 kHz → 190 Hz across the whole cue.
    const fc = glide(time, z.startHz, z.endHz, z.glideSec);
    phC += TWO_PI * fc * dt;
    phM += TWO_PI * fc * s.ratio * dt;
    phR += TWO_PI * fc * z.ringRatio * dt;
    const wobble = 1 + s.wobbleDepth * Math.sin(TWO_PI * s.wobbleHz * time);
    const index = (z.indexBase + z.indexStart * Math.exp(-time / z.indexDecaySec)) * wobble;
    const fm = Math.sin(phC + index * Math.sin(phM));
    const ring = 1 - z.ringDepth * (0.5 + 0.5 * Math.sin(phR));
    out[i] += fm * ring * env(time, z.attackSec, z.decaySec) * z.level;

    // Thunk: a short, low, falling body as the pawn is gone.
    const tau = time - t.startSec;
    if (tau >= 0) {
      const ft = glide(tau, t.startHz, t.endHz, t.glideSec);
      phT += TWO_PI * ft * dt;
      phT2 += TWO_PI * ft * 2 * dt;
      out[i] += (Math.sin(phT) + t.harmonic2 * Math.sin(phT2)) * env(tau, t.attackSec, t.decaySec) * t.level;
    }
  }
  return out;
}

// ─── TELEPORT ───────────────────────────────────────────────────────────────
function renderTeleport() {
  const p = PARAMS.teleport;
  const s = PARAMS.shared;
  const zp = p.zip;
  const N = Math.round(OS * p.durationSec);
  const out = new Float64Array(N);
  const dt = 1 / OS;

  // Zip (flanged phasing is applied to zip + sparkles below, not to the blip).
  const zipBuf = new Float64Array(N);
  let phC = 0, phM = 0, phR = 0;
  for (let i = 0; i < N; i++) {
    const time = i / OS;
    const u = Math.min(1, time / zp.sweepSec);
    // Concave-up in pitch-time: a quick zip off the start that keeps rising to the top.
    const fc = zp.startHz * (zp.endHz / zp.startHz) ** (u ** zp.sweepCurve);
    phC += TWO_PI * fc * dt;
    phM += TWO_PI * fc * s.ratio * dt;
    phR += TWO_PI * fc * zp.ringRatio * dt;
    const wobble = 1 + s.wobbleDepth * Math.sin(TWO_PI * s.wobbleHz * time);
    const index = (zp.indexBase + zp.indexStart * Math.exp(-time / zp.indexDecaySec)) * wobble;
    const fm = Math.sin(phC + index * Math.sin(phM));
    const ring = 1 - zp.ringDepth * (0.5 + 0.5 * Math.sin(phR));
    zipBuf[i] += fm * ring * env(time, zp.attackSec, zp.decaySec) * zp.level;
  }

  // Sparkle grains: bell-like (fundamental + inharmonic partial), each a fast upward chirp.
  const sp = p.sparkle;
  for (const [onset, f0, level] of p.sparkles) {
    const i0 = Math.round(onset * OS);
    let ph1 = 0, ph2 = 0;
    for (let i = i0; i < N; i++) {
      const tau = (i - i0) / OS;
      if (tau > sp.decaySec * 6) break;
      const f = f0 * Math.exp(sp.chirpPerSec * tau);
      ph1 += TWO_PI * f * dt;
      ph2 += TWO_PI * f * sp.bellRatio * dt;
      const e = env(tau, 0.0015, sp.decaySec);
      zipBuf[i] += (Math.sin(ph1) + sp.bellLevel * Math.sin(ph2)) * e * level;
    }
  }

  // Phasing: x(t) + mix * x(t - d(t)), d(t) sweeps ~0.4–2.4 ms at 7.5 Hz.
  const ph = p.phasing;
  for (let i = 0; i < N; i++) {
    const time = i / OS;
    const dSamp = ((ph.centreMs + ph.depthMs * Math.sin(TWO_PI * ph.rateHz * time)) / 1000) * OS;
    const pos = i - dSamp;
    let delayed = 0;
    if (pos >= 0) {
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      delayed = zipBuf[i0] * (1 - frac) + zipBuf[i0 + 1] * frac;
    }
    out[i] += zipBuf[i] + ph.mix * delayed;
  }

  // Blip: a small, clean arrival chirp with a quick falling glide.
  const b = p.blip;
  const i0 = Math.round(b.atSec * OS);
  let phB = 0, phBm = 0;
  for (let i = i0; i < N; i++) {
    const tau = (i - i0) / OS;
    const fb = glide(tau, b.startHz, b.endHz, b.glideSec);
    phB += TWO_PI * fb * dt;
    phBm += TWO_PI * fb * s.ratio * dt;
    out[i] += Math.sin(phB + b.index * Math.sin(phBm)) * env(tau, b.attackSec, b.decaySec) * b.level;
  }
  return out;
}

// ─── master: band-limit → decimate → fades → normalise ──────────────────────
function master(os) {
  const { taps, cutoffHz } = PARAMS.fir;
  const h = firLowpass(taps, cutoffHz, OS);
  const M = (taps - 1) / 2;
  const R = PARAMS.oversample;
  const outN = Math.floor(os.length / R);
  const out = new Float64Array(outN);
  for (let m = 0; m < outN; m++) {
    const centre = m * R + M;
    let acc = 0;
    for (let k = 0; k < taps; k++) {
      const idx = centre - k;
      if (idx >= 0 && idx < os.length) acc += h[k] * os[idx];
    }
    out[m] = acc;
  }
  // Click-free ends: 1 ms in, 6 ms out (both cues already start/end at ~0).
  const fadeIn = Math.round(0.001 * PARAMS.outSampleRate);
  const fadeOut = Math.round(0.006 * PARAMS.outSampleRate);
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) out[outN - 1 - i] *= i / fadeOut;
  let peak = 0;
  for (let i = 0; i < outN; i++) peak = Math.max(peak, Math.abs(out[i]));
  const gain = 10 ** (PARAMS.peakDbfs / 20) / peak;
  for (let i = 0; i < outN; i++) out[i] *= gain;
  return out;
}

function wavBytes(samples, sr) {
  const N = samples.length;
  const buf = Buffer.alloc(44 + N * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + N * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);      // PCM
  buf.writeUInt16LE(1, 22);      // mono
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const summary = {};
for (const [name, render] of [['magic-gate-swallow', renderSwallow], ['magic-gate-teleport', renderTeleport]]) {
  const pcm = master(render());
  const file = path.join(OUT_DIR, `${name}.wav`);
  const bytes = wavBytes(pcm, PARAMS.outSampleRate);
  fs.writeFileSync(file, bytes);
  summary[name] = {
    file: path.relative(process.cwd(), file),
    bytes: bytes.length,
    samples: pcm.length,
    durationSeconds: +(pcm.length / PARAMS.outSampleRate).toFixed(4),
  };
}
console.log(JSON.stringify(summary, null, 2));
