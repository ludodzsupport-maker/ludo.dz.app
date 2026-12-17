// Deterministic, dependency-free offline renderer for the Flag theme's
// paint-splat sound effect: a short, cartoon "wet splat on the floor".
//
// Usage (from this directory):
//   node generate.mjs
//
// Writes ../../../artifacts/ludo-dz/public/sounds/flag-paint-splat.wav
// (mono, 44.1 kHz, 16-bit PCM — the same format as the project's other
// bundled one-shot cues, e.g. pop-d.wav / pop-z.wav).
//
// The app itself never runs this script: it only reads the rendered .wav.
// Edit PARAMS to retune/replace the cue; the synthesis code below is generic.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../../artifacts/ludo-dz/public/sounds/flag-paint-splat.wav');

// ─── TUNING ─────────────────────────────────────────────────────────────────
// Everything that shapes the cue lives here. Levels are linear gains; the
// final normalise/fade block below is the only global stage.
const PARAMS = {
  sampleRate: 44100,
  durationSec: 0.30,       // 0.2–0.4 s is the brief; 300 ms keeps it snappy
  peakDbfs: -3,            // same peak convention as pop-d.wav / pop-z.wav
  fadeInMs: 5,             // no click at sample 0, but the impact starts at 0
  fadeOutMs: 6,
  lowpassHz: 5200,         // master air-rolloff: guarantees no high hiss
  seed: 20261217,

  // Layer 1 — the impact: soft wet "plap" as the paint meets the floor.
  // Tuned for a phone speaker: the body lives in 250–1200 Hz, with only a
  // little low weight underneath (no boom, nothing below ~120 Hz).
  impact: {
    startSec: 0,
    noiseLevel: 0.55,      // low-passed noise body of the contact
    noiseLowpassStartHz: 3000,
    noiseLowpassEndHz: 1100,
    noiseSweepSec: 0.055,
    noiseDecaySec: 0.06,
    thumpLevel: 0.22,      // round low body underneath (cartoon "plop")
    thumpStartHz: 300,
    thumpEndHz: 170,
    thumpSec: 0.075,
    plapLevel: 0.34,       // short mid "plap" — the wet slap itself
    plapStartHz: 780,
    plapEndHz: 330,
    plapSec: 0.06,
    slapLevel: 0.26,       // phone-speaker "wet slap" band
    slapLowHz: 1500,
    slapHighHz: 620,
    slapDecaySec: 0.045,
  },

  // Layer 2 — the squelch: a quick, wet up-then-down "squish".
  squelch: {
    startSec: 0.020,
    level: 1.05,
    bandHzStart: 500,      // resonant band sweeps up, then settles down
    bandHzPeak: 1550,
    bandHzEnd: 620,
    bandUpSec: 0.05,
    bandDownSec: 0.15,
    q: 3.0,
    decaySec: 0.22,
    wobbleHz: 27,          // light squishy amplitude wobble
    wobbleDepth: 0.16,
    gloopLevel: 0.30,      // sine "gloop" riding under the squelch
    gloopStartHz: 235,
    gloopPeakHz: 340,
    gloopEndHz: 190,
  },

  // Layer 3 — the tail: a tiny wet spatter settling on the floor.
  tail: {
    startSec: 0.13,
    noiseLevel: 0.13,
    noiseLowpassHz: 2400,
    decaySec: 0.17,
    // Small droplets: [startSec, Hz, level, decaySec]
    droplets: [
      [0.168, 700, 0.075, 0.030],
      [0.212, 900, 0.055, 0.024],
      [0.258, 1150, 0.035, 0.020],
    ],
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

const rand = mulberry32(PARAMS.seed);
const white = () => rand() * 2 - 1;

/** RBJ biquad with per-block coefficient updates (stable for slow sweeps). */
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
      b0 = (1 - cos) / 2;
      b1 = 1 - cos;
      b2 = (1 - cos) / 2;
    } else {
      // bandpass, 0 dB peak gain
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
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

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp = (a, b, t) => a + (b - a) * t;
/** Fast attack, exponential release: 0 at t=0, 1 just after, ~0 by decaySec. */
function percEnv(t, attackSec, decaySec) {
  if (t < 0) return 0;
  if (t < attackSec) return smooth(t / attackSec);
  const k = (t - attackSec) / decaySec;
  return Math.exp(-5.2 * k);
}

// ─── render ─────────────────────────────────────────────────────────────────
const SR = PARAMS.sampleRate;
const N = Math.round(SR * PARAMS.durationSec);
const mix = new Float64Array(N);
const add = (i, v) => { if (i >= 0 && i < N) mix[i] += v; };

// Layer 1 — impact: swept-lowpass noise contact + round low thump + mid plap.
{
  const p = PARAMS.impact;
  const noise = new Biquad('lowpass', p.noiseLowpassStartHz, 0.75, SR);
  const thump = new Biquad('lowpass', 900, 0.7, SR); // round the sine's edges
  let phase = 0;
  let plapPhase = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    if (i % 16 === 0) {
      const sweep = Math.min(1, t / p.noiseSweepSec);
      noise.set(lerp(p.noiseLowpassStartHz, p.noiseLowpassEndHz, 1 - (1 - sweep) ** 2), 0.75, SR);
    }
    const env = percEnv(t, 0.0035, p.noiseDecaySec);
    if (env > 1e-4) add(i - Math.round(p.startSec * SR), noise.process(white()) * env * p.noiseLevel);

    const tenv = percEnv(t, 0.005, p.thumpSec);
    if (tenv > 1e-4) {
      const f = lerp(p.thumpStartHz, p.thumpEndHz, Math.min(1, t / p.thumpSec) ** 0.6);
      phase += (2 * Math.PI * f) / SR;
      add(i, thump.process(Math.sin(phase)) * tenv * p.thumpLevel);
    }

    // The wet slap: a short downward glide in the phone-speaker's core range,
    // low-pass rounded so it stays soft instead of clicking.
    const penv = percEnv(t, 0.004, p.plapSec);
    if (penv > 1e-4) {
      const pf = lerp(p.plapStartHz, p.plapEndHz, Math.min(1, t / p.plapSec) ** 0.5);
      plapPhase += (2 * Math.PI * pf) / SR;
      add(i, Math.sin(plapPhase) * penv * p.plapLevel);
    }
  }

  // Second pass for the slap band: a wide (Q≈1.1) noise band sweeping
  // 1.5 kHz → 620 Hz over the first 45 ms. That band is where a phone's tiny
  // speaker is most efficient, so this is what makes the splat read as "wet
  // contact" on a handset without adding any high-frequency hiss.
  const slap = new Biquad('bandpass', p.slapLowHz, 1.1, SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    if (i % 16 === 0) {
      slap.set(lerp(p.slapLowHz, p.slapHighHz, Math.min(1, t / p.slapDecaySec) ** 0.8), 1.1, SR);
    }
    const env = percEnv(t, 0.003, p.slapDecaySec);
    if (env > 1e-4) add(i, slap.process(white()) * env * p.slapLevel);
  }
}

// Layer 2 — squelch: resonant band sweeping up then down, wet wobble,
// plus a low "gloop" sine that rises a little and falls away.
{
  const p = PARAMS.squelch;
  const band = new Biquad('bandpass', p.bandHzStart, p.q, SR);
  let bandPhase = 0;
  let gloopPhase = 0;
  const start = p.startSec;
  const end = start + p.decaySec;
  for (let i = 0; i < N; i++) {
    const t = i / SR - start;
    if (t < 0 || t > end) continue;
    if (i % 16 === 0) {
      let f;
      if (t <= p.bandUpSec) {
        f = lerp(p.bandHzStart, p.bandHzPeak, t / p.bandUpSec);
      } else {
        const d = Math.min(1, (t - p.bandUpSec) / p.bandDownSec);
        f = lerp(p.bandHzPeak, p.bandHzEnd, d ** 0.7);
      }
      band.set(f, p.q, SR);
    }
    // Envelope: quick swell, then a decay that keeps a little body to ~180 ms.
    const swell = smooth(Math.min(1, t / 0.02));
    const decay = Math.exp(-3.4 * Math.max(0, t - 0.02) / p.decaySec);
    const wobble = 1 + p.wobbleDepth * Math.sin(2 * Math.PI * p.wobbleHz * t);
    add(i, band.process(white()) * swell * decay * wobble * p.level);

    if (t < p.decaySec) {
      const gT = t / p.decaySec;
      const gf = gT < 0.28
        ? lerp(p.gloopStartHz, p.gloopPeakHz, gT / 0.28)
        : lerp(p.gloopPeakHz, p.gloopEndHz, (gT - 0.28) / 0.72);
      gloopPhase += (2 * Math.PI * gf) / SR;
      const genv = percEnv(t, 0.012, p.decaySec * 0.8);
      add(i, Math.sin(gloopPhase) * genv * p.gloopLevel);
    }
  }
}

// Layer 3 — tail: soft settling spatter + a few tiny wet droplets.
{
  const p = PARAMS.tail;
  const lp = new Biquad('lowpass', p.noiseLowpassHz, 0.7, SR);
  const start = p.startSec;
  for (let i = 0; i < N; i++) {
    const t = i / SR - start;
    if (t < 0) continue;
    const env = percEnv(t, 0.02, p.decaySec);
    if (env > 1e-4) add(i, lp.process(white()) * env * p.noiseLevel);
  }
  for (const [at, freq, level, decay] of p.droplets) {
    const i0 = Math.round(at * SR);
    let phase = 0;
    for (let i = i0; i < N; i++) {
      const t = (i - i0) / SR;
      if (t > decay * 3) break;
      const f = freq * (1 + 0.06 * (1 - Math.min(1, t / decay))); // tiny plip
      phase += (2 * Math.PI * f) / SR;
      add(i, Math.sin(phase) * percEnv(t, 0.002, decay) * level);
    }
  }
}

// ─── master stage: air rolloff → fade → peak normalise → 16-bit ─────────────
{
  const lp = new Biquad('lowpass', PARAMS.lowpassHz, 0.7, SR);
  for (let i = 0; i < N; i++) mix[i] = lp.process(mix[i]);
}

const fadeIn = Math.round((PARAMS.fadeInMs / 1000) * SR);
const fadeOut = Math.round((PARAMS.fadeOutMs / 1000) * SR);
for (let i = 0; i < fadeIn; i++) mix[i] *= smooth(i / fadeIn);
for (let i = 0; i < fadeOut; i++) mix[N - 1 - i] *= smooth(i / fadeOut);

let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(mix[i]));
const target = 10 ** (PARAMS.peakDbfs / 20);
const gain = target / peak;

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
for (let i = 0; i < N; i++) {
  const v = mix[i] * gain;
  const s = Math.max(-1, Math.min(1, v));
  if (s !== v) clipped++;
  outPeak = Math.max(outPeak, Math.abs(s));
  sumSq += s * s;
  pcm.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, pcm);

console.log(JSON.stringify({
  output: path.relative(process.cwd(), OUT),
  bytes: pcm.length,
  sampleRate: SR,
  channels: 1,
  bits: 16,
  samples: N,
  durationSeconds: +(N / SR).toFixed(4),
  peakDbfs: +(20 * Math.log10(outPeak)).toFixed(2),
  rmsDbfs: +(20 * Math.log10(Math.sqrt(sumSq / N))).toFixed(2),
  clippedSamples: clipped,
  firstSampleNonZero: pcm.readInt16LE(44) !== 0,
}, null, 2));
