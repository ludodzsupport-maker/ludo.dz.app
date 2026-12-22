#!/usr/bin/env node
/**
 * Double-canon / البارود capture — offline audio generator.
 * ═══════════════════════════════════════════════════════════════════════════
 * Renders the seven cues of the shotgun capture beat into
 * `artifacts/ludo-dz/public/sounds/capture-shotgun/`.
 *
 *   node tools/audio/capture-shotgun/generate.mjs [output-dir]
 *
 * Everything is synthesized procedurally from a fixed seed with dependency-free
 * Node (no samples, no soundfonts, no external services, no runtime synthesis).
 * Output format matches `tools/audio/magic-gate` / `tools/audio/magic-spider`:
 * mono, 22 050 Hz, 16-bit PCM WAV, peak −3 dBFS, no leading silence, no
 * boundary clicks, no DC offset, no clipped samples.
 *
 * ── Design language ────────────────────────────────────────────────────────
 * Brief: close, polished, cinematic cartoon Foley — forceful and "expensive",
 * but unmistakably stylized. Not a real firearm recording, not gore, not a toy
 * "pew", not a stock explosion, not music.
 *
 * The lesson carried over from `tools/audio/magic-spider-silk` (owner feedback
 * on a real phone): gestures that are *only* filtered noise read as generic
 * hiss, oscillator chirps read as synth, and anything with 80–97 % of its
 * energy under 250 Hz disappears on a phone loudspeaker. So every cue here is
 * built from **modal impacts** (damped, slightly pitch-sagging partials — the
 * thing that makes a hit sound like an *object*) plus **micro-grains** (a few
 * milliseconds of band-limited noise — the thing that makes it sound like
 * *material*), with a restrained early-reflection tail instead of a reverb.
 *
 * Register plan for phone playback (the board is played on a phone speaker that
 * rolls off below ~200–300 Hz and is harsh above ~6 kHz):
 *   • crack / presence: 1.5–4.5 kHz
 *   • body: 150–900 Hz, carried by harmonics so a small speaker still hears it
 *   • sub: high-passed at 45 Hz, and no cue is allowed to put the majority of
 *     its energy below 250 Hz
 *   • sheen: a whisper of 5–8 kHz, always ≥ 14 dB under the crack peak
 *
 * ── Cues ───────────────────────────────────────────────────────────────────
 *   draw      the gun swings out from behind the pawn's back: a short cloth /
 *             leather slide, two faint mechanism ticks, and a small mechanical
 *             settle where it comes to rest. Deliberately quiet.
 *   cock-1    "تشك" — break-action snapped open and shut: hinge clack, wood
 *             knock, metallic latch, mechanism grains.
 *   cock-2    the same gesture, tighter, more final, a hair hotter — the pair
 *             must read as one intentional "chk-chk".
 *   blast     ONE combined shot: action click, controlled crack, low-mid body,
 *             short mechanical tail (action cycling + brass tinkle) and a
 *             restrained room. No sub-bass boom, no long tail, no noise wash.
 *   shatter   the victim's whole pawn coming apart: a material crack first, then
 *             differentiated fragment voices in three registers (hollow base,
 *             shell body, thin shards) plus dust grains — a pawn breaking, not
 *             a window and not confetti.
 *   debris    the last fragments ticking to rest: sparse, quiet, widening
 *             spacing, decreasing level.
 *   land      the attacker's final hop landing on the tile: a very short, very
 *             quiet weight under the theme's existing pawn-step sound.
 *
 * ── Signal chain per cue ───────────────────────────────────────────────────
 * layers (float64) → 24 Hz zero-phase high-pass (rumble/DC) → mean removal →
 * mild odd-harmonic shaping where a cue needs glue → peak normalise to
 * −3 dBFS → true-peak measured by 4× polyphase upsampling → TPDF dither →
 * 16-bit PCM. No dynamic range compression anywhere, so nothing can pump.
 *
 * Determinism: no Math.random, no Date — the only randomness is mulberry32
 * seeded per cue, so two runs produce byte-identical files.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 22050;
const OUT_DEFAULT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'artifacts', 'ludo-dz', 'public', 'sounds', 'capture-shotgun');
const OUT = resolve(process.argv[2] ?? OUT_DEFAULT);
/** Every file peaks at −3 dBFS; in-engine balance is the LEVEL constants. */
const FILE_PEAK_DB = -3;

// ─────────────────────────────────────────────────────────────────────────────
// Deterministic RNG
// ─────────────────────────────────────────────────────────────────────────────
function makeRng(seed) {
  let a = seed >>> 0;
  const u = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    u,
    range: (lo, hi) => lo + (hi - lo) * u(),
    int: (lo, hi) => lo + Math.floor(u() * (hi - lo + 1)),
    sign: () => (u() < 0.5 ? -1 : 1),
    /** Box–Muller, clamped so a freak draw can never dominate a layer. */
    gauss: () => {
      const r1 = Math.max(u(), 1e-9);
      const g = Math.sqrt(-2 * Math.log(r1)) * Math.cos(2 * Math.PI * u());
      return Math.max(-4, Math.min(4, g));
    },
  };
}
const db = (x) => 20 * Math.log10(Math.max(x, 1e-12));
const lin = (x) => 10 ** (x / 20);

// ─────────────────────────────────────────────────────────────────────────────
// Zero-phase biquad filtering (RBJ cookbook, forward + reverse)
// ─────────────────────────────────────────────────────────────────────────────
const TAU2 = 2 * Math.PI;

function biquad(kind, f0, q = 0.7071, gainDb = 0) {
  const w = TAU2 * Math.min(f0, SR * 0.45) / SR;
  const cw = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = 10 ** (gainDb / 40);
  switch (kind) {
    case 'hp': return {
      b0: (1 + cw) / 2, b1: -(1 + cw), b2: (1 + cw) / 2,
      a0: 1 + alpha, a1: -2 * cw, a2: 1 - alpha,
    };
    case 'lp': return {
      b0: (1 - cw) / 2, b1: 1 - cw, b2: (1 - cw) / 2,
      a0: 1 + alpha, a1: -2 * cw, a2: 1 - alpha,
    };
    case 'bp': return {
      b0: alpha, b1: 0, b2: -alpha,
      a0: 1 + alpha, a1: -2 * cw, a2: 1 - alpha,
    };
    case 'pk': return {
      b0: 1 + alpha * A, b1: -2 * cw, b2: 1 - alpha * A,
      a0: 1 + alpha / A, a1: -2 * cw, a2: 1 - alpha / A,
    };
    default: throw new Error(`unknown filter ${kind}`);
  }
}

function lfilter(x, c) {
  const { b0, b1, b2, a0, a1, a2 } = c;
  const ib = 1 / a0;
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) * ib;
    y[i] = y0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
  }
  return y;
}

/** Odd extension both ends (scipy's filtfilt default) so transients keep their edge. */
function padOdd(x, k) {
  const n = x.length;
  const out = new Float64Array(n + 2 * k);
  for (let i = 0; i < k; i++) out[i] = 2 * x[0] - x[k - i];
  out.set(x, k);
  for (let i = 0; i < k; i++) out[k + n + i] = 2 * x[n - 1] - x[n - 2 - i];
  return out;
}

function filtfilt(x, c) {
  const pad = Math.max(12, Math.min(256, Math.round(x.length * 0.08)));
  const p = padOdd(x, pad);
  return lfilter(lfilter(p, c), c).subarray(pad, pad + x.length);
}

/** Chain of zero-phase filters, applied in order. */
function shape(x, filters) {
  let y = x;
  for (const [kind, f0, q, g] of filters) y = filtfilt(y, biquad(kind, f0, q ?? 0.7071, g ?? 0));
  return y;
}

// ─────────────────────────────────────────────────────────────────────────────
// Layer generators — each returns a Float64Array of exactly `sec` seconds
// ─────────────────────────────────────────────────────────────────────────────
const N = (sec) => Math.max(1, Math.round(sec * SR));

/** Silence of a given length (the slot in the mix). */
function zeros(sec) { return new Float64Array(N(sec)); }

/**
 * Modal impact: a damped partial whose pitch sags from f0 to f1 (real struck
 * bodies drop in frequency as the initial force releases) and whose amplitude
 * decays exponentially. This is the core "object" ingredient.
 */
function mode(sec, { f0, f1 = null, tau = 0.05, atkSec = 0.0006, phase = 0, amp = 1, floorDb = -95 }) {
  const n = N(sec);
  const out = new Float64Array(n);
  const tgt = f1 ?? f0;
  const sagTau = Math.max(0.0008, tau * 0.35);
  const stopAt = Math.min(n, Math.ceil(Math.log(lin(floorDb) / Math.max(amp, 1e-9)) * -tau * SR));
  let ph = phase * TAU2;
  const atkN = Math.max(1, Math.round(atkSec * SR));
  for (let i = 0; i < stopAt; i++) {
    const t = i / SR;
    const f = tgt + (f0 - tgt) * Math.exp(-t / sagTau);
    ph += TAU2 * f / SR;
    let env = Math.exp(-t / tau);
    if (i < atkN) env *= 0.5 - 0.5 * Math.cos(Math.PI * (i / atkN));
    out[i] = amp * env * Math.sin(ph);
  }
  // Terminal taper: kill whatever is left so the layer cannot end on a step.
  const taper = Math.min(stopAt, Math.round(0.0015 * SR));
  for (let i = 0; i < taper; i++) out[stopAt - taper + i] *= 0.5 + 0.5 * (i / taper);
  return out;
}

/**
 * Band-limited noise burst with an explicit envelope. `curve` selects the
 * character: 'snap' (near-instant attack, fast exponential decay — transient),
 * 'swish' (ease-in / ease-out — moving material), 'body' (short attack, longer
 * decay — the weight of a discharge).
 */
function noise(sec, { filters, curve = 'snap', tau = 0.02, atkSec = 0.0008, holdSec = 0, amp = 1, seed }) {
  const n = N(sec);
  const rng = makeRng(seed);
  const raw = new Float64Array(n);
  for (let i = 0; i < n; i++) raw[i] = rng.gauss();
  const filtered = filters && filters.length ? shape(raw, filters) : raw;
  const out = new Float64Array(n);
  const atkN = Math.max(1, Math.round(atkSec * SR));
  const holdN = Math.round(holdSec * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let env;
    if (curve === 'swish') {
      const total = Math.max(1e-4, sec);
      const x = Math.min(1, t / total);
      env = Math.sin(Math.PI * Math.pow(x, 0.7)) ** 1.4;
    } else if (curve === 'body') {
      const rel = Math.max(0, t - atkSec - holdSec);
      env = (i < atkN ? 0.5 - 0.5 * Math.cos(Math.PI * (i / atkN)) : (i < atkN + holdN ? 1 : Math.exp(-rel / tau)));
    } else {
      const rel = Math.max(0, t - atkSec);
      env = (i < atkN ? 0.5 - 0.5 * Math.cos(Math.PI * (i / atkN)) : Math.exp(-rel / tau));
    }
    out[i] = filtered[i] * env * amp;
  }
  return out;
}

/**
 * Micro-grains: a handful of 1–5 ms band-passed noise pips at scattered times.
 * This is what stops a modal impact from sounding like a test tone: the ear
 * reads many tiny, irregular events as *material*.
 */
function grains(sec, { count, startSec = 0, spreadSec = 0.05, fMin, fMax, lenSec = 0.004, tau = 0.0025, ampMin = 0.05, ampMax = 0.16, seed }) {
  const out = zeros(sec);
  const rng = makeRng(seed);
  for (let g = 0; g < count; g++) {
    const at = startSec + rng.u() * spreadSec;
    const remain = sec - at;
    if (remain <= 0.002) break;
    const len = Math.min(lenSec * rng.range(0.6, 1.7), remain);
    const f = Math.exp(rng.range(Math.log(fMin), Math.log(fMax)));
    const a = rng.range(ampMin, ampMax) * (0.45 + 0.55 * (1 - g / Math.max(1, count - 1)));
    const sig = noise(len, {
      filters: [['bp', f, rng.range(1.1, 2.6)], ['hp', f * 0.55], ['lp', Math.min(f * 2.4, SR * 0.44)]],
      tau: tau * rng.range(0.7, 1.5),
      seed: (seed + 7919 * (g + 1)) >>> 0,
    });
    addAt(out, sig, at, a);
  }
  return out;
}

/**
 * Restrained room: a few discrete early reflections of a band-limited noise
 * decay, plus one low diffuse bed. No convolution, no long reverb — the room
 * exists to place the sound in the board, roughly 60–90 ms, ~20 dB down.
 */
function room(sec, { amp = 0.12, tau = 0.055, preDelaySec = 0.006, taps = [[0, 1], [0.008, 0.5], [0.015, 0.32], [0.024, 0.2]], filters = [['hp', 260], ['lp', 3200]], seed }) {
  const out = zeros(sec);
  const rng = makeRng(seed);
  const tail = noise(sec, { filters, curve: 'body', atkSec: 0.0022, tau, seed });
  // Decorrelate the reflections slightly so three copies do not comb-filter.
  for (const [d, g] of taps) {
    const jitter = 1 + rng.range(-0.15, 0.15);
    addAt(out, tail, preDelaySec + d, amp * g * jitter);
  }
  return out;
}

/** Sum `sig` into `dst` starting at `atSec`, scaled by `gain`. */
function addAt(dst, sig, atSec, gain = 1) {
  const off = Math.round(atSec * SR);
  for (let i = 0; i < sig.length && off + i < dst.length; i++) {
    if (off + i < 0) continue;
    dst[off + i] += sig[i] * gain;
  }
  return dst;
}

/**
 * Slow random amplitude modulation. A perfectly smooth decay reads as a
 * generator; a decay that wanders reads as a struck object releasing energy in
 * irregular bursts. Applied to the noise layers of every impact.
 */
function wobble(buf, { rate = 90, depth = 0.35, seed = 1 }) {
  const rng = makeRng(seed);
  const step = Math.max(4, Math.round(SR / rate));
  const pts = Math.ceil(buf.length / step) + 3;
  const env = new Float64Array(pts);
  for (let i = 0; i < pts; i++) env[i] = 1 - depth + rng.u() * depth * 2;
  // Smooth the control points (Catmull-Rom-ish linear blend of neighbours).
  for (let i = 0; i < buf.length; i++) {
    const p = i / step;
    const i0 = Math.floor(p);
    const a = env[i0] * 0.6 + env[i0 + 1] * 0.4;
    const b = env[i0 + 1] * 0.6 + env[i0 + 2] * 0.4;
    buf[i] *= a + (b - a) * (p - i0);
  }
  return buf;
}

/**
 * THE workhorse: one struck thing. A real impact is mostly a fast broadband
 * noise transient (the strike) with the object's resonances riding underneath,
 * and those resonances die out quickly. `tonal` trades between the two — keep
 * it well under 1 for anything that must not sound like a test tone.
 *
 *   strike:  [filters, tauSec, amp, atkSec?]   the noise transient
 *   parts:   [[f0, f1, tauSec, amp], …]        modal partials
 *   gr / rm: optional grains() / room() options
 */
function impact(sec, { strike, parts = [], gr = null, rm = null, tonal = 0.4, seed }) {
  const [sf, stau, samp, satk = 0.0004] = strike;
  const nz = noise(sec, { filters: sf, tau: stau, atkSec: satk, curve: 'body', seed });
  wobble(nz, { rate: 120, depth: 0.3, seed: seed + 11 });
  const out = zeros(sec);
  addAt(out, nz, 0, samp);
  parts.forEach(([f0, f1, tau, amp], i) => {
    addAt(out, mode(Math.min(sec, tau * 9 + 0.01), {
      f0, f1, tau, amp: amp * tonal, atkSec: 0.0005, phase: ((seed + i * 37) % 100) / 100,
    }), 0.0003, 1);
  });
  if (gr) addAt(out, grains(sec, { ...gr, seed: seed + 23 }), gr.at ?? 0, 1);
  if (rm) addAt(out, room(sec, { ...rm, seed: seed + 31 }), rm.at ?? 0, 1);
  return out;
}

/** Cubic odd-symmetry shaping: adds the harmonics a small driver needs. */
function saturate(buf, drive = 0.35) {
  if (drive <= 0) return buf;
  const k = drive;
  const norm = 1 / (1 + k);
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    buf[i] = (x + k * Math.tanh(1.6 * x)) * norm;
  }
  return buf;
}

// ─────────────────────────────────────────────────────────────────────────────
// Mix / finish / measure
// ─────────────────────────────────────────────────────────────────────────────
/** Place layers given as [signal, atSeconds, gain] into one slot. */
function mix(sec, parts) {
  const out = zeros(sec);
  for (const [sig, at = 0, gain = 1] of parts) addAt(out, sig, at, gain);
  return out;
}

/**
 * Rumble high-pass → DC removal → boundary guards → peak normalise.
 *
 * The boundary guards are deliberately conditional so a percussive cue keeps
 * its transient: the head is ramped only if the file would otherwise start on a
 * non-zero sample (the layer generators all begin with a sub-millisecond
 * raised-cosine attack, so normally nothing happens), and the tail is tapered
 * over 8 ms — inaudible where the material has already decayed, and exactly the
 * 8 ms that prevents a click where a low tail is still running.
 * Normalisation comes LAST, so the reported peak really is the file peak.
 */
function finish(buf, { peakDb = FILE_PEAK_DB, hpHz = 24 } = {}) {
  let y = filtfilt(buf, biquad('hp', hpHz, 0.7071));
  let mean = 0;
  for (let i = 0; i < y.length; i++) mean += y[i];
  mean /= y.length;
  for (let i = 0; i < y.length; i++) y[i] -= mean;
  let peak = 0;
  for (let i = 0; i < y.length; i++) peak = Math.max(peak, Math.abs(y[i]));
  if (peak <= 0) return y;

  // Tail taper (before normalisation, so the peak is measured on the real thing).
  const fo = Math.min(Math.round(0.008 * SR), y.length);
  for (let i = 0; i < fo; i++) y[y.length - 1 - i] *= 0.5 + 0.5 * (i / fo);
  // Head guard.
  if (Math.abs(y[0]) > peak * 0.005) {
    const fi = Math.min(Math.round(0.0005 * SR), y.length);
    for (let i = 0; i < fi; i++) y[i] *= 0.5 - 0.5 * Math.cos(Math.PI * ((i + 1) / fi));
  }
  peak = 0;
  for (let i = 0; i < y.length; i++) peak = Math.max(peak, Math.abs(y[i]));
  return y.map((v) => (v / peak) * lin(peakDb));
}

/** Band split on the finished file: the phone-speaker sanity check. Each edge
 *  is two cascaded zero-phase biquads (48 dB/oct skirt) so the passbands stay
 *  flat, and the three bands are normalised to one another. */
function bandEnergy(y) {
  const bands = [['lo', [['lp', 250]]], ['mid', [['hp', 250], ['lp', 2000]]], ['hi', [['hp', 2000]]]];
  const parts = {};
  let sum = 0;
  for (const [name, filters] of bands) {
    let z = y;
    for (const [kind, f] of filters) { z = filtfilt(z, biquad(kind, f, 0.7071)); z = filtfilt(z, biquad(kind, f, 0.7071)); }
    let e = 0;
    for (let i = 0; i < z.length; i++) e += z[i] * z[i];
    parts[name] = e;
    sum += e;
  }
  sum = sum || 1e-12;
  return { lo: (parts.lo / sum) * 100, mid: (parts.mid / sum) * 100, hi: (parts.hi / sum) * 100 };
}

/** 4× polyphase upsampling for an inter-sample true-peak reading. */
function truePeak(buf) {
  const L = 4;
  const T = 24;                       // taps per phase
  const cutoff = 0.22;                // of the *upsampled* rate
  const phases = [];
  for (let p = 0; p < L; p++) {
    const h = new Float64Array(T);
    let sum = 0;
    for (let i = 0; i < T; i++) {
      const x = (i - (T - 1) / 2) / L + (p === 0 ? 0 : p / L);
      const sinc = x === 0 ? 2 * cutoff : Math.sin(TAU2 * cutoff * x) / (TAU2 * x);
      const win = 0.5 - 0.5 * Math.cos(TAU2 * (i + 0.5) / T);
      h[i] = sinc * win;
      sum += h[i];
    }
    for (let i = 0; i < T; i++) h[i] /= sum;
    phases.push(h);
  }
  let peak = 0;
  const n = buf.length;
  for (let i = 0; i < n; i++) {
    for (let p = 0; p < L; p++) {
      let acc = 0;
      const h = phases[p];
      for (let k = 0; k < T; k++) {
        const idx = i - Math.floor(T / 2) + k;
        if (idx >= 0 && idx < n) acc += buf[idx] * h[k];
      }
      if (p === 0) acc = buf[i];
      peak = Math.max(peak, Math.abs(acc));
    }
  }
  return peak;
}

function stats(buf) {
  let peak = 0, sum = 0, mean = 0;
  for (let i = 0; i < buf.length; i++) { peak = Math.max(peak, Math.abs(buf[i])); mean += buf[i]; }
  mean /= buf.length;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  // Where the audible end is: last sample above −70 dBFS of the peak.
  const thresh = peak * lin(-70);
  let last = 0;
  for (let i = buf.length - 1; i >= 0; i--) if (Math.abs(buf[i]) > thresh) { last = i; break; }
  let first = 0;
  for (let i = 0; i < buf.length; i++) if (Math.abs(buf[i]) > thresh) { first = i; break; }
  return { peak, rms, dc: mean, edgeIn: Math.abs(buf[0]), edgeOut: Math.abs(buf[buf.length - 1]), firstMs: (first / SR) * 1000, audibleMs: ((last + 1) / SR) * 1000 };
}

/** TPDF dither from a per-file seed, then 16-bit PCM. */
function toInt16(buf, seed) {
  const rng = makeRng(seed);
  const out = new Int16Array(buf.length);
  let clipped = 0;
  for (let i = 0; i < buf.length; i++) {
    const d = (rng.u() + rng.u() - 1) / 32767;
    const v = buf[i] + d;
    if (v > 0.99997 || v < -1) clipped++;
    out[i] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
  }
  return { pcm: out, clipped };
}

function wav(pcm) {
  const n = pcm.length;
  const buf = Buffer.alloc(44 + n * 2);
  const w = (o, s) => buf.write(s, o, 'ascii');
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  w(0, 'RIFF'); buf.writeUInt32LE(36 + n * 2, 4); w(8, 'WAVE');
  w(12, 'fmt '); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);            // PCM
  buf.writeUInt16LE(1, 22);            // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  w(36, 'data'); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(pcm[i], 44 + i * 2);
  return { buffer: buf, peak };
}

// ─────────────────────────────────────────────────────────────────────────────
// Design rule for every cue below: a struck object is FIRST a fast broadband
// noise transient, with its resonances riding underneath and dying out within
// tens of milliseconds. Layers that are mostly clean damped sines read as test
// tones / bells / clocks; layers that are mostly plain filtered noise read as
// static. So each event pairs a wobbled noise strike with short inharmonic
// partials plus a few irregular micro-grains — and the partial amplitude is
// deliberately small (`tonal`).
//
// 1 ── draw: the gun swings out and settles
// ─────────────────────────────────────────────────────────────────────────────
// The visual is a 380 ms swing-out at rest by 380 ms, so the cue is one slide
// (0 → ~300 ms) plus a small settle where the weapon stops. The slide must be
// the *dominant* layer — this gesture is movement, not an impact — and it is
// built from two resonant noise bands with slow random modulation (fabric over
// a form) rather than a swept tone, which would read as a slide whistle.
function cueDraw() {
  const SEC = 0.40;
  const s = (i) => 20260101 + i * 1013;
  const slideBody = noise(0.31, { filters: [['hp', 210], ['lp', 1450], ['pk', 430, 1.2, 6], ['pk', 900, 1.6, 4]], curve: 'swish', seed: s(1) });
  const slideEdge = noise(0.29, { filters: [['hp', 650], ['lp', 3300], ['pk', 1500, 1.4, 5], ['pk', 2500, 1.8, 3]], curve: 'swish', seed: s(2) });
  wobble(slideBody, { rate: 34, depth: 0.45, seed: s(3) });
  wobble(slideEdge, { rate: 52, depth: 0.5, seed: s(4) });
  // Two faint mechanism ticks along the travel (stock passing the shoulder).
  const tick = (sec, f, tau, amp, seed) => impact(sec, {
    strike: [[['bp', f * 0.8, 1.6], ['hp', f * 0.4], ['lp', Math.min(f * 2.2, SR * 0.42)]], tau, amp],
    parts: [[f, f * 0.94, tau * 1.4, amp * 0.55]], tonal: 0.8, seed,
  });
  const settle = impact(0.10, {
    strike: [[['hp', 550], ['lp', 5400], ['pk', 1700, 1.1, 5], ['pk', 360, 1.0, 4]], 0.0065, 1],
    parts: [[430, 320, 0.020, 0.55], [1180, 1100, 0.008, 0.30], [2130, 2060, 0.005, 0.18]],
    gr: { count: 6, spreadSec: 0.03, fMin: 1100, fMax: 4200, ampMin: 0.02, ampMax: 0.07 },
    rm: { amp: 0.05, tau: 0.035, preDelaySec: 0.006, taps: [[0, 1], [0.012, 0.4]], filters: [['hp', 320], ['lp', 3200]] },
    tonal: 0.9, seed: s(5),
  });
  const out = mix(SEC, [
    [slideBody, 0.004, 0.95],
    [slideEdge, 0.004, 0.55],
    [tick(0.035, 1900, 0.0028, 0.16, s(6)), 0.088, 1],
    [tick(0.035, 2500, 0.0022, 0.13, s(7)), 0.192, 1],
    [settle, 0.288, 0.72],
  ]);
  return finish(saturate(out, 0.10));
}

// ─────────────────────────────────────────────────────────────────────────────
// 2/3 ── cock-1 and cock-2: "تشك" — the break-action snapped shut
// ─────────────────────────────────────────────────────────────────────────────
// A real action makes TWO micro-impacts a few milliseconds apart (barrels meet
// the lump, then the latch picks up) and the wood takes the low part of it. That
// double-hit plus a hard noise edge is what makes it read as a mechanism instead
// of a click or a bell: a single clean transient tags as "Click/Ding", a
// noise-led pair tags as "Clack/Snap".
// cock-2 is the same object struck harder and more finally: shorter rings, more
// upper edge, stronger latch, less wood — so "chk-chk" rises in intent.
function cock({ seedBase, dur, edge, ring, thock, latchAt, latchAmp, grain, roomAmp, wob }) {
  const s = (i) => seedBase + i * 977;
  const strike = noise(dur, {
    filters: [['hp', 380], ['lp', 7600], ['pk', 2500, 1.0, edge], ['pk', 700, 1.0, 4]],
    curve: 'body', atkSec: 0.0003, tau: 0.0062, seed: s(1),
  });
  wobble(strike, { rate: wob, depth: 0.4, seed: s(2) });
  // The low knock of the stock, arriving with the strike.
  const thockLayer = noise(Math.min(dur, 0.09), {
    filters: [['hp', 110], ['lp', 780], ['pk', thock[0], 0.9, 6]], curve: 'body', atkSec: 0.0007, tau: thock[1], seed: s(3),
  });
  const metal = impact(Math.min(dur, 0.09), {
    strike: [[['hp', 900], ['lp', 6800], ['pk', 2600, 1.3, 4]], 0.0035, 0.5],
    parts: ring, tonal: 0.9, seed: s(4),
  });
  // Latch pickup: the second micro-impact.
  const latch = impact(Math.min(dur - latchAt, 0.06), {
    strike: [[['bp', 3000, 1.4], ['hp', 1300], ['lp', 7200]], 0.0026, latchAmp],
    parts: [[2740, 2680, 0.006, latchAmp * 0.9], [1620, 1580, 0.004, latchAmp * 0.5]],
    tonal: 0.9, seed: s(5),
  });
  const gr = grains(dur, {
    count: grain[0], startSec: 0.0008, spreadSec: grain[1], fMin: 1100, fMax: 5600,
    lenSec: 0.0035, tau: 0.0018, ampMin: 0.05, ampMax: grain[2], seed: s(6),
  });
  const rm = room(dur, {
    amp: roomAmp, tau: 0.024, preDelaySec: 0.0045, taps: [[0, 1], [0.009, 0.45]],
    filters: [['hp', 420], ['lp', 4600]], seed: s(7),
  });
  return mix(dur, [
    [strike, 0, 1],
    [thockLayer, 0.0004, 0.80],
    [metal, 0.0003, 1.0],
    [latch, latchAt, 1],
    [gr, 0, 1],
    [rm, 0, 1],
  ]);
}

function cueCock1() {
  return finish(saturate(cock({
    seedBase: 20260202, dur: 0.150, edge: 6.5,
    // Slightly more open hinge: the rings are longer (but still short) and the
    // wood is the lower, softer of the pair.
    ring: [[1210, 1150, 0.0075, 0.46], [1780, 1720, 0.0055, 0.34], [2480, 2410, 0.004, 0.22], [3300, 3250, 0.0028, 0.14]],
    thock: [300, 0.030], latchAt: 0.013, latchAmp: 0.46, grain: [12, 0.042, 0.19], roomAmp: 0.075, wob: 140,
  }), 0.18));
}

function cueCock2() {
  return finish(saturate(cock({
    seedBase: 20260303, dur: 0.125, edge: 8.0,
    // Tighter + more final: partials pushed up and shortened, latch stronger.
    ring: [[1480, 1430, 0.007, 0.44], [2180, 2120, 0.005, 0.38], [2960, 2910, 0.004, 0.28], [3920, 3880, 0.0025, 0.16]],
    thock: [380, 0.016], latchAt: 0.009, latchAmp: 0.55, grain: [10, 0.030, 0.19], roomAmp: 0.055, wob: 170,
  }), 0.20));
}

// ─────────────────────────────────────────────────────────────────────────────
// 4 ── blast: the shot, as ONE sound
// ─────────────────────────────────────────────────────────────────────────────
// Structure (audible ~330 ms of a 500 ms slot):
//   0 ms      1 ms full-band detonation impulse (the "crack" edge)
//   0–60 ms   broadband crack (600 Hz–8 kHz, presence at 1.8/3.4 kHz)
//   1–70 ms   mid slam 180–1400 Hz — the part a phone speaker can actually play
//   1–200 ms  low boom as *noise* (60–340 Hz), never a sine drone, and modest
//  10–180 ms  ejecta crackle: ~20 irregular micro-grains — without this a
//             discharge reads as "pop"/"thunk"; with it, as gunfire
//  24/55 ms   the action cycling back (two quiet clacks), 92 ms brass tick
//   8–40 ms   early reflections only, ~20 dB down, 60 ms — no reverb tail
// Absent by design: sub-bass beyond ~55 Hz, long tails, and any sustained hiss.
function cueBlast() {
  const SEC = 0.50;
  const s = (i) => 20260404 + i * 313;

  const init = noise(0.012, { filters: [['hp', 150], ['lp', 9200]], curve: 'body', atkSec: 0.0002, tau: 0.0016, seed: s(1) });
  const crack = noise(0.090, {
    filters: [['hp', 600], ['lp', 7000], ['pk', 1800, 1.0, 7], ['pk', 3400, 1.2, 1.5]],
    curve: 'body', atkSec: 0.0003, tau: 0.010, seed: s(2),
  });
  wobble(crack, { rate: 190, depth: 0.4, seed: s(3) });
  const slam = noise(0.14, {
    filters: [['hp', 170], ['lp', 1500], ['pk', 500, 0.8, 8], ['pk', 950, 1.2, 3]],
    curve: 'body', atkSec: 0.0009, tau: 0.034, seed: s(4),
  });
  wobble(slam, { rate: 70, depth: 0.3, seed: s(5) });
  const boom = noise(0.26, {
    filters: [['hp', 62], ['lp', 430], ['pk', 210, 0.9, 6]], curve: 'body', atkSec: 0.0014, tau: 0.115, seed: s(6),
  });
  wobble(boom, { rate: 40, depth: 0.28, seed: s(7) });
  // One pitched element, short: gives the shot a fundamental to latch onto
  // without becoming a tone (a long sine here is what tags as "Boom/Thunk").
  const thump = mode(0.22, { f0: 200, f1: 108, tau: 0.062, atkSec: 0.0012, amp: 0.85 });

  // Ejecta crackle: irregular grains, densest immediately after the crack.
  const crackle = grains(0.22, {
    count: 18, startSec: 0.010, spreadSec: 0.17, fMin: 800, fMax: 4800,
    lenSec: 0.006, tau: 0.0035, ampMin: 0.03, ampMax: 0.12, seed: s(8),
  });
  const crackle2 = grains(0.30, {
    count: 10, startSec: 0.055, spreadSec: 0.20, fMin: 500, fMax: 2200,
    lenSec: 0.010, tau: 0.005, ampMin: 0.02, ampMax: 0.07, seed: s(9),
  });

  // The action working: two quiet clacks, then the faint brass of the shell.
  const clack = (at, seed, f, tau, amp) => impact(0.09, {
    strike: [[['hp', 700], ['lp', 6000], ['pk', f, 1.2, 5]], tau, amp],
    parts: [[f * 0.55, f * 0.5, tau * 2.2, amp * 0.5], [f * 1.35, f * 1.3, tau * 1.1, amp * 0.35]],
    gr: { count: 5, spreadSec: 0.028, fMin: 1400, fMax: 5200, ampMin: 0.02, ampMax: 0.06 },
    tonal: 0.8, seed,
  });
  const brass = mix(0.13, [
    [mode(0.09, { f0: 3320, f1: 3260, tau: 0.008, amp: 0.11 }), 0, 1],
    [mode(0.07, { f0: 4610, f1: 4560, tau: 0.005, amp: 0.07 }), 0.005, 1],
    [noise(0.02, { filters: [['bp', 4600, 2.4]], tau: 0.0025, seed: s(12) }), 0, 0.09],
  ]);
  const rm = room(SEC, {
    amp: 0.10, tau: 0.058, preDelaySec: 0.008,
    taps: [[0, 1], [0.010, 0.55], [0.019, 0.34], [0.031, 0.19]],
    filters: [['hp', 200], ['lp', 4200], ['pk', 1100, 0.9, 2]], seed: s(13),
  });

  const out = mix(SEC, [
    [init, 0, 0.50],
    [crack, 0, 0.62],
    [slam, 0.0008, 1.35],
    [boom, 0.0012, 1.35],
    [thump, 0.0010, 1.20],
    [crackle, 0.004, 1],
    [crackle2, 0.02, 1],
    [clack(0, s(10), 1750, 0.0035, 0.42), 0.024, 0.9],
    [clack(0, s(11), 2250, 0.0028, 0.30), 0.055, 0.8],
    [brass, 0.092, 0.70],
    [rm, 0, 1],
  ]);
  // Glue, not compression: mild odd-harmonic shaping so crack + body fuse into
  // one event and small drivers get something to reproduce.
  return finish(saturate(out, 0.28));
}

// ─────────────────────────────────────────────────────────────────────────────
// 5 ── shatter: the whole pawn coming apart
// ─────────────────────────────────────────────────────────────────────────────
// Aligned with the first visible separation frame (SHOTGUN_SHATTER_AT_MS). A
// material crack, a dense "crush" cloud for the first 140 ms (the pawn is
// breaking, not ticking), then 13 fragment voices in three registers — hollow
// base (longest, lowest), shell body, thin shards — each noise-led and unique,
// with onsets thinning out as the pieces fly. No long high ring (window glass)
// and no uniform shower of identical pips (confetti).
function cueShatter() {
  const SEC = 0.46;
  const s = (i) => 20260505 + i * 541;

  const crack = noise(0.070, {
    filters: [['hp', 500], ['lp', 7000], ['pk', 2200, 1.0, 7], ['pk', 620, 1.1, 5]],
    curve: 'body', atkSec: 0.0003, tau: 0.007, seed: s(1),
  });
  wobble(crack, { rate: 210, depth: 0.4, seed: s(2) });
  const knock = noise(0.12, {
    filters: [['hp', 130], ['lp', 620], ['pk', 300, 0.9, 6]], curve: 'body', atkSec: 0.0008, tau: 0.022, seed: s(3),
  });
  // Crush: the sound of the material giving way all at once.
  const crush = grains(0.20, {
    count: 34, startSec: 0.002, spreadSec: 0.125, fMin: 600, fMax: 5000,
    lenSec: 0.008, tau: 0.0045, ampMin: 0.06, ampMax: 0.26, seed: s(4),
  });
  // The break itself: a broadband bed under the fragments, so the event reads as
  // one object smashing rather than a sequence of separately pitched pips.
  const smash = noise(0.24, {
    filters: [['hp', 280], ['lp', 3800], ['pk', 900, 0.9, 7], ['pk', 2300, 1.2, 3]],
    curve: 'body', atkSec: 0.0005, tau: 0.055, seed: s(5),
  });
  wobble(smash, { rate: 60, depth: 0.42, seed: s(6) });
  // Fragment voices: [atSec, f0, f1, tauSec, amp, register noise amp]
  const voices = [
    [0.006, 246, 182, 0.030, 0.60, 0.55],
    [0.014, 372, 300, 0.024, 0.52, 0.55],
    [0.022, 720, 668, 0.014, 0.48, 0.60],
    [0.028, 1210, 1150, 0.010, 0.44, 0.62],
    [0.035, 2620, 2540, 0.006, 0.38, 0.66],
    [0.047, 505, 452, 0.018, 0.40, 0.55],
    [0.060, 1585, 1520, 0.011, 0.36, 0.60],
    [0.078, 3900, 3840, 0.005, 0.30, 0.62],
    [0.096, 880, 840, 0.013, 0.30, 0.55],
    [0.104, 2160, 2110, 0.008, 0.28, 0.58],
    [0.118, 322, 292, 0.022, 0.28, 0.50],
    [0.142, 3050, 3010, 0.006, 0.22, 0.48],
    [0.176, 1360, 1330, 0.010, 0.18, 0.44],
  ];
  const parts = [];
  for (let i = 0; i < voices.length; i++) {
    const [at, f0, f1, tau, amp, namp] = voices[i];
    const slot = Math.min(SEC - at, tau * 10 + 0.03);
    const rng = makeRng(s(10 + i));
    const f2 = f0 * rng.range(1.16, 1.62);
    const band = [
      ['bp', f0 * rng.range(0.9, 1.5), rng.range(1.0, 2.2)],
      ['hp', f0 * 0.45],
      ['lp', Math.min(SR * 0.43, f0 * 4.5)],
    ];
    const voice = impact(slot, {
      strike: [band, Math.max(0.0018, tau * 0.42), namp],
      parts: [[f0, f1, tau, amp], [f2, f2 * 0.97, tau * 0.62, amp * 0.45]],
      tonal: 0.40,
      seed: s(40 + i),
    });
    parts.push([voice, at, 1]);
  }
  // Chips: a few dry scuffs of the smaller pieces travelling.
  const chips = grains(0.34, {
    count: 9, startSec: 0.10, spreadSec: 0.20, fMin: 1400, fMax: 6400,
    lenSec: 0.006, tau: 0.0026, ampMin: 0.02, ampMax: 0.07, seed: s(70),
  });
  const rm = room(SEC, {
    amp: 0.07, tau: 0.042, preDelaySec: 0.006, taps: [[0, 1], [0.012, 0.48], [0.022, 0.26]],
    filters: [['hp', 340], ['lp', 4400]], seed: s(71),
  });
  const out = mix(SEC, [
    [crack, 0, 0.82],
    [knock, 0.0005, 1.05],
    [smash, 0.0008, 1.15],
    [crush, 0.002, 1.15],
    ...parts,
    [chips, 0, 1],
    [rm, 0, 1],
  ]);
  return finish(saturate(out, 0.20));
}

// ─────────────────────────────────────────────────────────────────────────────
// 6 ── debris: the last fragments coming to rest
// ─────────────────────────────────────────────────────────────────────────────
// Scheduled at the real fragment settle (SHATTER + the exported flight time).
// Five dry ticks with irregular, widening spacing and falling level, each one
// mostly a 2 ms noise scuff with an almost-instant ring: any longer ring turns
// this into a clock or a bell. Two scuffs close together at the end are a piece
// rocking to a stop.
function cueDebris() {
  const SEC = 0.40;
  const s = (i) => 20260606 + i * 733;
  const ticks = [
    [0.000, 2150, 0.0038, 0.60, 0.0060],
    [0.061, 1680, 0.0034, 0.46, 0.0052],
    [0.147, 2620, 0.0030, 0.36, 0.0044],
    [0.238, 1320, 0.0032, 0.27, 0.0046],
    [0.331, 1980, 0.0028, 0.19, 0.0040],
  ];
  const parts = [];
  for (let i = 0; i < ticks.length; i++) {
    const [at, f, tau, amp, ring] = ticks[i];
    const slot = Math.min(SEC - at, 0.05);
    const rng = makeRng(s(1 + i));
    const band = [
      ['bp', f * rng.range(0.85, 1.25), rng.range(1.1, 2.0)],
      ['hp', 700],
      ['lp', Math.min(6800, f * 3.2)],
    ];
    parts.push([impact(slot, {
      strike: [band, tau, amp],
      parts: [[f, f * 0.97, ring, amp * 0.7], [f * 0.42, f * 0.40, ring * 1.6, amp * 0.30]],
      tonal: 0.85,
      seed: s(20 + i),
    }), at, 1]);
  }
  // A piece rocking: two scuffs 14 ms apart, low-mid rather than bright.
  const rock = mix(0.07, [
    [noise(0.028, { filters: [['hp', 500], ['lp', 2400], ['pk', 1200, 1.4, 4]], curve: 'body', atkSec: 0.0008, tau: 0.006, seed: s(40) }), 0, 0.20],
    [noise(0.022, { filters: [['hp', 650], ['lp', 2100], ['pk', 1000, 1.4, 3]], curve: 'body', atkSec: 0.0008, tau: 0.004, seed: s(41) }), 0.014, 0.13],
  ]);
  const out = mix(SEC, [
    ...parts,
    [rock, 0.272, 1],
    [room(SEC, { amp: 0.03, tau: 0.026, preDelaySec: 0.007, taps: [[0, 1], [0.014, 0.35]], filters: [['hp', 550], ['lp', 4800]], seed: s(50) }), 0, 1],
  ]);
  return finish(saturate(out, 0.06));
}

// ─────────────────────────────────────────────────────────────────────────────
// 7 ── land: the attacker's final hop reaching the tile
// ─────────────────────────────────────────────────────────────────────────────
// The theme's own pawn-step cue already fires on every hop landing and is not
// touched, so this adds only weight: a short dry knock with real mid content so
// a phone speaker still carries it, and a whisper of surface scuff. 95 ms, no
// ring, nothing that could read as a second explosion.
function cueLand() {
  const SEC = 0.095;
  const s = (i) => 20260707 + i * 419;
  const knock = noise(SEC, { filters: [['hp', 105], ['lp', 1100], ['pk', 320, 0.9, 7]], curve: 'body', atkSec: 0.0008, tau: 0.024, seed: s(1) });
  const scuff = noise(0.045, { filters: [['hp', 550], ['lp', 3400], ['pk', 1500, 1.2, 4]], curve: 'body', atkSec: 0.001, tau: 0.006, seed: s(2) });
  const out = mix(SEC, [
    [knock, 0, 1],
    [mode(0.05, { f0: 178, f1: 122, tau: 0.016, atkSec: 0.001, amp: 0.28 }), 0, 1],
    [mode(0.03, { f0: 470, f1: 440, tau: 0.005, amp: 0.12 }), 0, 1],
    [scuff, 0.0006, 0.55],
    [grains(0.05, { count: 3, spreadSec: 0.02, fMin: 1000, fMax: 2600, ampMin: 0.02, ampMax: 0.05, seed: s(3) }), 0.001, 1],
  ]);
  return finish(saturate(out, 0.12));
}

// ─────────────────────────────────────────────────────────────────────────────
const CUES = [
  { file: 'draw.wav', make: cueDraw, note: 'draw-out slide + mechanical settle (run start)' },
  { file: 'cock-1.wav', make: cueCock1, note: 'first break-action snap' },
  { file: 'cock-2.wav', make: cueCock2, note: 'second snap — tighter, more final' },
  { file: 'blast.wav', make: cueBlast, note: 'the shot: crack + body + mechanical tail + room' },
  { file: 'shatter.wav', make: cueShatter, note: 'material crack + differentiated fragment voices' },
  { file: 'debris.wav', make: cueDebris, note: 'fragments ticking to rest' },
  { file: 'land.wav', make: cueLand, note: 'final hop landing weight (very quiet)' },
];

mkdirSync(OUT, { recursive: true });
const rows = [];
let totalBytes = 0;
CUES.forEach((cue, ci) => {
  const buf = cue.make();
  const { pcm, clipped } = toInt16(buf, 9176 + ci * 313);
  const { buffer } = wav(pcm);
  writeFileSync(join(OUT, cue.file), buffer);
  totalBytes += buffer.length;
  // Everything below is measured on the quantized signal, i.e. on the file.
  const q = new Float64Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) q[i] = pcm[i] / 32767;
  const st = stats(q);
  const bands = bandEnergy(q);
  let lead = 0;
  while (lead < q.length && q[lead] === 0) lead++;
  let trail = 0;
  while (trail < q.length && q[q.length - 1 - trail] === 0) trail++;
  rows.push({
    file: cue.file,
    ms: Math.round((q.length / SR) * 1000),
    audibleMs: Math.round(st.audibleMs),
    kb: (buffer.length / 1024).toFixed(1),
    peakDb: +db(st.peak).toFixed(2),
    truePeakDb: +db(truePeak(q)).toFixed(2),
    rmsDb: +db(st.rms).toFixed(2),
    dcDb: +db(st.dc).toFixed(2),
    edgeDb: +Math.max(db(st.edgeIn), db(st.edgeOut)).toFixed(1),
    leadMs: +((lead / SR) * 1000).toFixed(2),
    tailSilMs: +((trail / SR) * 1000).toFixed(1),
    bands: `${bands.lo.toFixed(0)}/${bands.mid.toFixed(0)}/${bands.hi.toFixed(0)}`,
    clipped,
    note: cue.note,
  });
});
rows.sort((a, b) => a.file.localeCompare(b.file));
console.log(`capture-shotgun — ${rows.length} cues, ${totalBytes.toLocaleString('en-US')} bytes total (${(totalBytes / 1024).toFixed(1)} KB), ${SR} Hz mono 16-bit\n`);
console.log('file           ms  audible   KB    peak   truePk     rms      DC    edge    lead  tail-sil  E% <250/2k/>2k  clip');
for (const r of rows) {
  console.log(
    r.file.padEnd(13)
    + String(r.ms).padStart(5) + String(r.audibleMs).padStart(8)
    + String(r.kb).padStart(7)
    + String(r.peakDb).padStart(8) + String(r.truePeakDb).padStart(8)
    + String(r.rmsDb).padStart(9) + String(r.dcDb).padStart(9)
    + String(r.edgeDb).padStart(8) + String(r.leadMs).padStart(7)
    + String(r.tailSilMs).padStart(10) + String(r.bands).padStart(17)
    + String(r.clipped).padStart(6),
  );
}
console.log(`\nwrote ${rows.length} files to ${OUT}`);
