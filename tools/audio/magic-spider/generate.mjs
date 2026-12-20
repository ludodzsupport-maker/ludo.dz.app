// Deterministic, dependency-free procedural renderer for the three original
// Magic Spider effects. Offline only; the app loads the resulting PCM WAVs.
// Run from the repository root: node tools/audio/magic-spider/generate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../artifacts/ludo-dz/public/sounds');
const SR = 22050;
const TAU = Math.PI * 2;
let seed = 0x2f6e2b1d;
function rand() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 0x100000000;
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const samples = seconds => new Float64Array(Math.round(seconds * SR));

// Wide, non-ringing noise bands. A difference of two one-pole low-passes
// makes a soft spectral shelf; it has no narrow shell/metal resonances.
function addBand(dst, at, duration, level, lowHz, highHz, {
  attack = 0.0005, decay = duration * 0.34, tailFade = 0.002,
  envelope = null, peakAt = null, forcePeak = false,
} = {}) {
  const start = Math.max(0, Math.round(at * SR));
  const count = Math.min(Math.round(duration * SR), dst.length - start);
  if (count <= 0) return;
  const aHi = 1 - Math.exp(-TAU * highHz / SR);
  const aLo = 1 - Math.exp(-TAU * lowHz / SR);
  const shaped = new Float64Array(count);
  let hi = 0, lo = 0, energy = 0;
  for (let i = 0; i < count; i++) {
    const white = rand() * 2 - 1;
    hi += aHi * (white - hi);
    lo += aLo * (white - lo);
    shaped[i] = hi - lo;
    energy += shaped[i] * shaped[i];
  }
  const rms = Math.sqrt(energy / count) || 1;
  const anchor = peakAt === null ? -1 : clamp(Math.round((peakAt - at) * SR), 0, count - 1);
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const edgeIn = Math.min(1, t / attack);
    const edgeOut = Math.min(1, (duration - t) / tailFade);
    let env = edgeIn * edgeOut * Math.exp(-t / decay);
    if (envelope) env *= envelope(t, duration);
    let value = shaped[i] / rms;
    // A reproducible, very short broadband fracture apex. Neighboring noise
    // remains intact, so this reads as a crack transient, not a lone click.
    if (forcePeak && i === anchor) value = value < 0 ? -1 : 1;
    dst[start + i] += level * env * value;
  }
}

function addVocalInflection(dst, at, duration, level, f0Start, f0End) {
  const start = Math.round(at * SR), count = Math.min(Math.round(duration * SR), dst.length - start);
  let phase = rand() * TAU;
  const jitter = 0.012;
  for (let i = 0; i < count; i++) {
    const t = i / SR, u = t / duration;
    const edge = Math.min(1, t / 0.007, (duration - t) / 0.022);
    const env = Math.max(0, edge) * Math.exp(-t / 0.075);
    const f0 = f0Start * (f0End / f0Start) ** u * (1 + jitter * Math.sin(TAU * 19 * t + 0.4));
    phase += TAU * f0 / SR;
    // A deliberately soft, vowel-like glottal spectrum with broad formant
    // weighting. It is a tiny nonverbal character inflection, not a beep.
    let voiced = 0;
    for (let h = 1; h <= 7; h++) {
      const f = h * f0;
      const formant = 0.85 * Math.exp(-0.5 * ((f - 620) / 430) ** 2)
        + 0.52 * Math.exp(-0.5 * ((f - 1420) / 660) ** 2)
        + 0.16 * Math.exp(-0.5 * ((f - 2550) / 900) ** 2);
      voiced += formant * Math.sin(h * phase + 0.09 * h * h) / h;
    }
    dst[start + i] += level * env * voiced;
  }
}

function addRoundedPop(dst, at, level, duration = 0.036) {
  // A compressed, asymmetric soft-body pulse, voiced by broad noise rather
  // than a resonator. The small low-mid body keeps it readable on a phone.
  addBand(dst, at, duration, level * 0.63, 175, 920, {
    attack: 0.00035, decay: 0.011, tailFade: 0.003,
    envelope: (t, d) => 0.66 + 0.34 * Math.exp(-t / (d * 0.11)),
  });
  addBand(dst, at + 0.0004, duration * 0.68, level * 0.17, 620, 2050, {
    attack: 0.00025, decay: 0.006, tailFade: 0.002,
  });
}

function renderAlert() {
  const x = samples(0.19);
  // Soft little "bup" followed by a rounded, upward nonverbal discovery
  // inflection and a smaller pop accent: curious, not a metallic tick.
  addRoundedPop(x, 0.001, 0.48, 0.041);
  addBand(x, 0.008, 0.025, 0.065, 240, 720, { attack: 0.001, decay: 0.009, tailFade: 0.003 });
  addVocalInflection(x, 0.043, 0.105, 0.105, 355, 535);
  addBand(x, 0.050, 0.055, 0.027, 760, 2050, { attack: 0.003, decay: 0.028, tailFade: 0.006 });
  addRoundedPop(x, 0.119, 0.19, 0.024);
  return x;
}

function renderPounce() {
  const x = samples(0.29);
  // Accelerating close-up paw/rubber movement: three soft friction flutters,
  // weighted toward contact. Broad bands avoid the airy hiss of a whoosh.
  addBand(x, 0.0005, 0.040, 0.115, 230, 1050, {
    attack: 0.001, decay: 0.023, tailFade: 0.004,
    envelope: (t) => 0.52 + 0.48 * (t / 0.040),
  });
  addBand(x, 0.009, 0.033, 0.052, 680, 2350, {
    attack: 0.001, decay: 0.016, tailFade: 0.003,
    envelope: (t) => 0.45 + 0.55 * (t / 0.033),
  });
  addBand(x, 0.021, 0.025, 0.042, 310, 1520, { attack: 0.001, decay: 0.013, tailFade: 0.003 });
  // Exact accepted timing: the dominant padded grip transient peaks at
  // 38.6 ms, matching the current Web Audio scheduling offset.
  const gripAt = 0.0386;
  addBand(x, gripAt - 0.009, 0.041, 0.48, 105, 620, {
    attack: 0.0085, decay: 0.018, tailFade: 0.006,
    envelope: (t, d) => Math.exp(-0.5 * ((t - 0.009) / 0.0058) ** 2),
    peakAt: gripAt, forcePeak: true,
  });
  addBand(x, gripAt - 0.006, 0.030, 0.43, 360, 1760, {
    attack: 0.0055, decay: 0.011, tailFade: 0.004,
    envelope: (t) => Math.exp(-0.5 * ((t - 0.006) / 0.0045) ** 2),
    peakAt: gripAt, forcePeak: true,
  });
  addBand(x, gripAt - 0.003, 0.022, 0.12, 1250, 4200, {
    attack: 0.0025, decay: 0.006, tailFade: 0.003,
    envelope: (t) => Math.exp(-0.5 * ((t - 0.003) / 0.003) ** 2),
    peakAt: gripAt, forcePeak: true,
  });
  // Small padded settling pull after the catch; no long boing or debris tail.
  addBand(x, 0.083, 0.115, 0.11, 125, 560, { attack: 0.004, decay: 0.046, tailFade: 0.010 });
  addBand(x, 0.091, 0.082, 0.045, 340, 1180, { attack: 0.003, decay: 0.030, tailFade: 0.008 });
  return x;
}

function addFractureCluster(dst, start, end, count, strength) {
  for (let i = 0; i < count; i++) {
    const u = (i + 0.20 + rand() * 0.60) / count;
    const at = start + u * (end - start);
    const duration = 0.0022 + rand() * 0.0085;
    const energyShape = Math.exp(-u * 1.65) * (0.58 + rand() * 0.62);
    const low = 280 + rand() * 1500;
    const high = Math.min(6900, low + 850 + rand() * 2600);
    addBand(dst, at, duration, strength * energyShape, low, high, {
      attack: 0.00018 + rand() * 0.0007,
      decay: duration * (0.20 + rand() * 0.24),
      tailFade: 0.0012,
    });
  }
}

function renderBite() {
  const x = samples(0.40);
  // Dry jaw compression: rounded 150–900 Hz pressure with a dense, short
  // midrange crush bed. It has no resonant shell modes or wet mouth sounds.
  addBand(x, 0.000, 0.105, 0.31, 110, 700, {
    attack: 0.00035, decay: 0.044, tailFade: 0.008,
    envelope: (t) => 0.72 + 0.28 * Math.exp(-t / 0.012),
  });
  addBand(x, 0.001, 0.205, 0.16, 360, 1850, {
    attack: 0.0005, decay: 0.090, tailFade: 0.012,
    envelope: (t) => 0.77 + 0.23 * Math.exp(-t / 0.018),
  });
  addBand(x, 0.003, 0.164, 0.085, 1000, 4400, {
    attack: 0.00045, decay: 0.055, tailFade: 0.010,
    envelope: (t) => 0.78 + 0.22 * Math.exp(-t / 0.014),
  });

  // Main fracture envelope ramps into one broad, crunchy crack. The forced
  // apex is at 8.3 ms because the existing attack scheduler already accounts
  // for that offset; the audio integration stays untouched.
  const crackAt = 0.0083;
  addBand(x, 0.001, 0.027, 0.62, 430, 2300, {
    attack: 0.0073, decay: 0.0065, tailFade: 0.004,
    envelope: (t) => Math.exp(-0.5 * ((t - 0.0073) / 0.0022) ** 2),
    peakAt: crackAt, forcePeak: true,
  });
  addBand(x, 0.002, 0.025, 0.39, 1500, 5700, {
    attack: 0.0063, decay: 0.0048, tailFade: 0.003,
    envelope: (t) => Math.exp(-0.5 * ((t - 0.0063) / 0.0019) ** 2),
    peakAt: crackAt, forcePeak: true,
  });
  addBand(x, 0.003, 0.028, 0.30, 130, 560, {
    attack: 0.0053, decay: 0.010, tailFade: 0.004,
    envelope: (t) => Math.exp(-0.5 * ((t - 0.0053) / 0.0031) ** 2),
    peakAt: crackAt, forcePeak: true,
  });

  // Crunch is a continuous, pressure-shaped granular bed with four irregular
  // fracture clusters. Each grain is broadband and very short; no grain rings
  // on its own, so the mass reads as one biscuit/resin pawn breaking apart.
  addBand(x, 0.014, 0.270, 0.10, 420, 2700, {
    attack: 0.001, decay: 0.108, tailFade: 0.018,
    envelope: (t) => 0.64 + 0.36 * Math.sin(Math.PI * Math.min(1, t / 0.27)) ** 2,
  });
  addFractureCluster(x, 0.012, 0.072, 12, 0.18);
  addFractureCluster(x, 0.062, 0.155, 18, 0.15);
  addFractureCluster(x, 0.145, 0.245, 15, 0.11);
  addFractureCluster(x, 0.238, 0.335, 10, 0.065);
  // A tight, dry fragment falloff; the last few soft ticks die into the fade.
  addFractureCluster(x, 0.315, 0.365, 5, 0.035);
  return x;
}

function lowpassInPlace(data, cutoffHz = 6300) {
  // Two broad Butterworth-like low-pass sections tame brittle phone-speaker
  // fizz without adding a resonant peak. This is offline asset rendering only.
  const w = TAU * cutoffHz / SR, cos = Math.cos(w), sin = Math.sin(w), q = Math.SQRT1_2;
  const alpha = sin / (2 * q), a0 = 1 + alpha;
  const b0 = (1 - cos) / (2 * a0), b1 = (1 - cos) / a0, b2 = b0;
  const a1 = -2 * cos / a0, a2 = (1 - alpha) / a0;
  for (let stage = 0; stage < 2; stage++) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < data.length; i++) {
      const x = data[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      data[i] = y;
    }
  }
}

function writeWav(name, data, targetPeakDb) {
  const target = 10 ** (targetPeakDb / 20);
  let mean = 0;
  for (const v of data) mean += v;
  mean /= data.length;
  for (let i = 0; i < data.length; i++) {
    data[i] -= mean;
    // Gentle transparent saturation controls stochastic clusters before the
    // final peak scale. It adds density without audible clipping.
    data[i] = Math.tanh(data[i] * 1.12) / 1.12;
  }
  lowpassInPlace(data);
  let rawPeak = 0;
  for (let i = 0; i < data.length; i++) {
    const edge = Math.min(1, i / (0.0007 * SR), (data.length - 1 - i) / (0.004 * SR));
    data[i] *= Math.max(0, edge);
    rawPeak = Math.max(rawPeak, Math.abs(data[i]));
  }
  const scale = rawPeak ? target / rawPeak : 1;
  const pcm = Buffer.alloc(data.length * 2);
  let sumSq = 0, sum = 0, clipped = 0;
  for (let i = 0; i < data.length; i++) {
    const value = clamp(data[i] * scale, -0.999969, 0.999969);
    const sample = Math.round(value * 32767);
    pcm.writeInt16LE(sample, i * 2);
    const y = sample / 32768;
    sum += y; sumSq += y * y;
    if (Math.abs(sample) >= 32767) clipped++;
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22); header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(path.join(OUT, name), Buffer.concat([header, pcm]));
  const rms = Math.sqrt(sumSq / data.length);
  console.log(`${name}: ${(data.length / SR).toFixed(3)} s, ${header.length + pcm.length} B, peak ${(20 * Math.log10(target)).toFixed(2)} dBFS, RMS ${(20 * Math.log10(rms)).toFixed(2)} dBFS, DC ${(sum / data.length).toExponential(2)}, clipped ${clipped}`);
}

fs.mkdirSync(OUT, { recursive: true });
writeWav('magic-spider-alert.wav', renderAlert(), -8);
writeWav('magic-spider-pounce.wav', renderPounce(), -4.5);
writeWav('magic-spider-bite.wav', renderBite(), -3);
