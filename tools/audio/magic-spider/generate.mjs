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
  envelope = null,
} = {}) {
  const start = Math.max(0, Math.round(at * SR));
  const count = Math.min(Math.round(duration * SR), dst.length - start);
  if (count <= 0) return;
  const shaped = new Float64Array(count);
  let hi = 0, lo = 0, energy = 0;
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    const low = typeof lowHz === 'function' ? lowHz(u) : lowHz;
    const high = typeof highHz === 'function' ? highHz(u) : highHz;
    const aHi = 1 - Math.exp(-TAU * high / SR);
    const aLo = 1 - Math.exp(-TAU * low / SR);
    const white = rand() * 2 - 1;
    hi += aHi * (white - hi);
    lo += aLo * (white - lo);
    shaped[i] = hi - lo;
    energy += shaped[i] * shaped[i];
  }
  const rms = Math.sqrt(energy / count) || 1;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const edgeIn = Math.min(1, t / attack);
    const edgeOut = Math.min(1, (duration - t) / tailFade);
    let env = edgeIn * edgeOut * Math.exp(-t / decay);
    if (envelope) env *= envelope(t, duration);
    dst[start + i] += level * env * shaped[i] / rms;
  }
}

function addMaterialSnap(dst, peakSec, level, modes, pre = 0.0036, post = 0.018) {
  // A compact, deliberately inharmonic material impulse: several short,
  // heavily damped partials share one smooth apex. The tiny noise grains around
  // it provide fracture detail, so the coherent body never reads as a beep.
  const start = Math.max(0, Math.round((peakSec - pre) * SR));
  const end = Math.min(dst.length, Math.round((peakSec + post) * SR));
  const norm = modes.reduce((sum, [, weight]) => sum + weight, 0) || 1;
  for (let i = start; i < end; i++) {
    const t = i / SR - peakSec;
    const env = t < 0
      ? Math.exp(-0.5 * (t / (pre * 0.58)) ** 2)
      : Math.exp(-t / post) * Math.exp(-0.5 * (t / (post * 0.76)) ** 2);
    let body = 0;
    for (const [hz, weight, phase = 0] of modes) {
      body += weight * Math.cos(TAU * hz * t + phase);
    }
    dst[i] += level * env * body / norm;
  }
}

function addVocalInflection(dst, at, duration, level, f0Start, f0End) {
  const start = Math.round(at * SR), count = Math.min(Math.round(duration * SR), dst.length - start);
  let phase = rand() * TAU;
  for (let i = 0; i < count; i++) {
    const t = i / SR, u = t / duration;
    const edge = Math.min(1, t / 0.006, (duration - t) / 0.017);
    const syllable = Math.sin(Math.PI * u) ** 0.45;
    const env = Math.max(0, edge) * syllable * Math.exp(-t / 0.11);
    // A quick curious lift that relaxes before the end, with tiny organic
    // flutter rather than a steady oscillator sweep.
    const arc = Math.sin(Math.PI * u * 0.82);
    const f0 = f0Start * (f0End / f0Start) ** u
      * (1 + 0.008 * Math.sin(TAU * 17 * t + 0.4) + 0.035 * arc * (1 - u));
    phase += TAU * f0 / SR;
    let voiced = 0;
    for (let h = 1; h <= 9; h++) {
      const f = h * f0;
      const formant1 = 610 + 170 * Math.sin(Math.PI * u * 0.85);
      const formant2 = 1450 + 260 * Math.sin(Math.PI * u);
      const formant = 0.92 * Math.exp(-0.5 * ((f - formant1) / 470) ** 2)
        + 0.48 * Math.exp(-0.5 * ((f - formant2) / 720) ** 2)
        + 0.14 * Math.exp(-0.5 * ((f - 2780) / 1050) ** 2);
      voiced += formant * Math.sin(h * phase + 0.07 * h * h) / h ** 0.92;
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
  // A tiny, breath-softened "pup? pip" discovery: warm body first, then a
  // nimble two-part vocal lift and a restrained closing lip-pop. The shape is
  // intentionally asymmetric so it feels like a creature noticing prey.
  addRoundedPop(x, 0.001, 0.43, 0.044);
  addBand(x, 0.004, 0.040, 0.068, 210, 840, {
    attack: 0.0012, decay: 0.014, tailFade: 0.004,
    envelope: t => 0.72 + 0.28 * Math.exp(-t / 0.006),
  });
  addBand(x, 0.020, 0.105, 0.024, 1200, 3650, {
    attack: 0.012, decay: 0.052, tailFade: 0.014,
    envelope: t => 0.45 + 0.55 * Math.sin(Math.PI * t / 0.105) ** 2,
  });
  addVocalInflection(x, 0.027, 0.073, 0.115, 340, 595);
  addVocalInflection(x, 0.086, 0.057, 0.060, 525, 410);
  addRoundedPop(x, 0.125, 0.135, 0.026);
  return x;
}

function renderPounce() {
  const x = samples(0.29);
  // Three rapidly closing rubbery leg scrapes, each narrower and brighter than
  // the last; moving filter edges create approach without a stock airy whoosh.
  addBand(x, 0.0005, 0.039, 0.13,
    u => 185 + 125 * u, u => 950 + 1180 * u, {
      attack: 0.001, decay: 0.030, tailFade: 0.004,
      envelope: t => (0.48 + 0.52 * t / 0.039) * (0.78 + 0.22 * Math.cos(TAU * 8 * t)),
    });
  addBand(x, 0.011, 0.027, 0.075,
    u => 300 + 250 * u, u => 1500 + 1750 * u, {
      attack: 0.0008, decay: 0.017, tailFade: 0.003,
      envelope: t => 0.50 + 0.50 * t / 0.027,
    });
  addBand(x, 0.023, 0.018, 0.056, 430, 3650, {
    attack: 0.0005, decay: 0.009, tailFade: 0.0025,
    envelope: t => 0.70 + 0.30 * Math.sin(Math.PI * t / 0.018),
  });

  // Soft, low-Q paw-and-pawn material snap. The nonharmonic body modes share
  // one broad physical apex at the accepted 38.6 ms animation offset; no
  // single-sample spike or narrow ringing is used.
  const gripAt = 0.0386;
  addMaterialSnap(x, gripAt, 0.70, [
    [145, 0.24], [238, 0.28], [385, 0.25], [625, 0.17], [1010, 0.11], [1760, 0.055],
  ], 0.0042, 0.016);
  addBand(x, gripAt - 0.006, 0.031, 0.22, 120, 760, {
    attack: 0.004, decay: 0.013, tailFade: 0.005,
    envelope: t => Math.exp(-0.5 * ((t - 0.006) / 0.005) ** 2),
  });
  addBand(x, gripAt - 0.0035, 0.024, 0.13, 650, 3600, {
    attack: 0.0025, decay: 0.007, tailFade: 0.003,
    envelope: t => Math.exp(-0.5 * ((t - 0.0035) / 0.0035) ** 2),
  });
  addBand(x, 0.040, 0.083, 0.18, 125, 640, {
    attack: 0.002, decay: 0.029, tailFade: 0.009,
    envelope: t => 0.72 + 0.28 * Math.exp(-t / 0.010),
  });
  // Tacky spring-back, then a short lower, slower settling wobble: elasticity
  // from changing friction density, not a hollow boing or pitched drop.
  addBand(x, 0.066, 0.125, 0.15,
    u => 270 - 115 * u, u => 1020 - 390 * u, {
      attack: 0.003, decay: 0.052, tailFade: 0.012,
      envelope: (t, d) => Math.exp(-t / 0.062)
        * (0.76 + 0.24 * Math.cos(TAU * (15 * t - 23 * t * t))),
    });
  addBand(x, 0.073, 0.092, 0.053, 820, 2450, {
    attack: 0.002, decay: 0.029, tailFade: 0.008,
    envelope: t => Math.exp(-t / 0.036) * (0.7 + 0.3 * Math.cos(TAU * 12 * t)),
  });
  return x;
}

function addFractureCluster(dst, start, end, count, strength) {
  for (let i = 0; i < count; i++) {
    const u = (i + 0.12 + rand() * 0.76) / count;
    const at = start + u * (end - start);
    const duration = 0.0026 + rand() * 0.010;
    const energyShape = Math.exp(-u * 1.48) * (0.52 + rand() * 0.72);
    const low = 210 + rand() * 1160;
    const high = Math.min(6100, low + 1150 + rand() * 2650);
    const grain = strength * energyShape;
    // Each splinter has a meaty, short-lived core plus a smaller brittle edge.
    // Their slightly offset envelopes make a crunch cluster, not white-noise
    // pips or a repeated identical click.
    addBand(dst, at, duration, grain * 0.72, low, Math.min(high, 1850 + rand() * 550), {
      attack: 0.00024 + rand() * 0.00075,
      decay: duration * (0.26 + rand() * 0.28),
      tailFade: 0.0016,
      envelope: t => 0.70 + 0.30 * Math.exp(-t / (duration * 0.12)),
    });
    addBand(dst, at + 0.00025, duration * (0.55 + rand() * 0.25), grain * 0.46,
      Math.max(760, low * 0.88), high, {
        attack: 0.00020 + rand() * 0.00055,
        decay: duration * (0.13 + rand() * 0.20),
        tailFade: 0.0011,
      });
  }
}

function renderBite() {
  const x = samples(0.40);
  // Bite-through is built as pressure, fracture, crush and release: a compact
  // bark of brittle outer shell over a dense, dry crumbly body. The low layer
  // carries on small speakers; restrained upper grit gives the bite its edge.
  addBand(x, 0.000, 0.175, 0.235, 105, 640, {
    attack: 0.0005, decay: 0.071, tailFade: 0.012,
    envelope: t => 0.72 + 0.28 * Math.exp(-t / 0.014),
  });
  addBand(x, 0.002, 0.245, 0.155, 310, 1640, {
    attack: 0.0007, decay: 0.105, tailFade: 0.016,
    envelope: t => 0.68 + 0.32 * Math.exp(-t / 0.020),
  });
  addBand(x, 0.003, 0.125, 0.058, 920, 3400, {
    attack: 0.0008, decay: 0.047, tailFade: 0.012,
    envelope: t => 0.68 + 0.32 * Math.exp(-t / 0.012),
  });

  // Broad, highly damped inharmonic modes make a single believable material
  // fracture, centered exactly on the existing 8.3 ms scheduler compensation.
  // This replaces the old one-sample peak with a smooth, composite snap.
  const crackAt = 0.0083;
  // Bright-but-soft fracture modes stay in the midrange where small speakers
  // reproduce a crisp snap; low frequencies are supplied by the separate body
  // layer. This avoids the phase lag and hollow ring of a low shell resonance.
  addMaterialSnap(x, crackAt, 1.30, [
    [380, 0.12], [610, 0.20], [930, 0.24], [1430, 0.22],
    [2190, 0.17], [3280, 0.11], [4720, 0.055],
  ], 0.0045, 0.004);
  addBand(x, 0.0021, 0.019, 0.16, 480, 3050, {
    attack: 0.002, decay: 0.009, tailFade: 0.003,
    envelope: t => Math.exp(-0.5 * ((t - 0.0062) / 0.0025) ** 2),
  });
  addBand(x, 0.0028, 0.017, 0.11, 1650, 5400, {
    attack: 0.0017, decay: 0.006, tailFade: 0.0025,
    envelope: t => Math.exp(-0.5 * ((t - 0.0055) / 0.0021) ** 2),
  });

  // A continuous crushed-grain bed supplies density; shaped micro-fractures
  // split into staggered core and edge layers, then get finer and softer as the
  // pawn comes apart. Irregular timing/brightness prevents a repeated rattle.
  addBand(x, 0.014, 0.282, 0.180, 330, 2850, {
    attack: 0.0012, decay: 0.128, tailFade: 0.022,
    envelope: t => 0.58 + 0.42 * Math.sin(Math.PI * Math.min(1, t / 0.282)) ** 2,
  });
  addBand(x, 0.025, 0.224, 0.082, 170, 720, {
    attack: 0.002, decay: 0.092, tailFade: 0.018,
    envelope: t => (0.65 + 0.35 * Math.cos(TAU * (10 * t - 13 * t * t)))
      * (0.78 + 0.22 * Math.exp(-t / 0.02)),
  });
  addFractureCluster(x, 0.014, 0.078, 13, 0.178);
  addFractureCluster(x, 0.061, 0.158, 21, 0.159);
  addFractureCluster(x, 0.142, 0.247, 20, 0.121);
  addFractureCluster(x, 0.229, 0.337, 16, 0.077);
  addFractureCluster(x, 0.316, 0.374, 7, 0.039);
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
