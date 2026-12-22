// Deterministic, dependency-free renderer for the seven Double-Barrel Shotgun
// capture one-shots. Offline only: the app ships just the resulting PCM WAVs.
// Run from the repository root: node tools/audio/capture-shotgun/generate.mjs
// (an optional argument redirects the output directory).
//
// Everything is modal synthesis (damped inharmonic partials struck by an
// impulse) plus shaped noise, rendered at 4x and decimated, so the saturation
// stages never alias. Main transients sit LEAD seconds into each file, so
// starting a file at a scene beat lands its hit on that beat.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../artifacts/ludo-dz/public/sounds');
const SR = 22050;
const OS = 4;
const HR = SR * OS;
const TAU = Math.PI * 2;
const LEAD = 0.001;

// ─── Primitives ──────────────────────────────────────────────────────────────
let seed = 1;
const reseed = s => { seed = s | 0 || 1; };
function rand() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 0x100000000;
}
const range = (lo, hi) => lo + (hi - lo) * rand();
const buffer = seconds => new Float64Array(Math.round(seconds * HR));
const value = (v, u) => (typeof v === 'function' ? v(u) : v);

/** Zero-delay state-variable filter; cutoff may move over the event (u: 0→1). */
function svf(x, type, hz, q = 0.707) {
  const y = new Float64Array(x.length);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < x.length; i++) {
    const g = Math.tan(Math.PI * Math.min(value(hz, i / x.length), HR * 0.45) / HR);
    const k = 1 / q;
    const hp = (x[i] - (k + g) * s1 - s2) / (1 + g * (g + k));
    const bp = g * hp + s1; s1 = g * hp + bp;
    const lp = g * bp + s2; s2 = g * bp + lp;
    y[i] = type === 'lp' ? lp : type === 'hp' ? hp : bp * k;
  }
  return y;
}

/** Noise between lo and hi Hz, unit RMS before its envelope. */
function noise(dst, at, dur, level, lo, hi, env) {
  let n = new Float64Array(Math.round(dur * HR));
  for (let i = 0; i < n.length; i++) n[i] = rand() * 2 - 1;
  n = svf(svf(n, 'hp', lo), 'lp', hi);
  let e = 0;
  for (const v of n) e += v * v;
  const norm = level / (Math.sqrt(e / n.length) || 1);
  const start = Math.round(at * HR);
  const release = Math.min(0.006, dur * 0.25);
  for (let i = 0; i < n.length && start + i < dst.length; i++) {
    const t = i / HR;
    dst[start + i] += n[i] * norm * env(t) * Math.min(1, (dur - t) / release);
  }
}
const hit = (tau, attack = 0.0003) => t => Math.min(1, t / attack) * Math.exp(-t / tau);

/** Struck object: [Hz, weight, decay s] partials with a soft contact edge. */
function modes(dst, at, level, partials, attack = 0.00025) {
  const start = Math.round(at * HR);
  for (const [hz, weight, tau] of partials) {
    const phase = rand() * 0.6;
    const count = Math.min(Math.round(tau * 8 * HR), dst.length - start);
    for (let i = 0; i < count; i++) {
      const t = i / HR;
      dst[start + i] += level * weight * Math.min(1, t / attack) * Math.exp(-t / tau)
        * Math.sin(TAU * hz * t + phase);
    }
  }
}

/** Falling body tone from hz0 to hz1 (glide time constant), decaying with tau. */
function thump(dst, at, level, hz0, hz1, glide, tau, attack = 0.0012) {
  const start = Math.round(at * HR);
  let phase = 0;
  for (let i = start; i < dst.length; i++) {
    const t = (i - start) / HR;
    phase += TAU * (hz1 + (hz0 - hz1) * Math.exp(-t / glide)) / HR;
    dst[i] += level * Math.min(1, t / attack) * Math.exp(-t / tau) * Math.sin(phase);
  }
}
const saturate = (x, drive) => x.map(v => Math.tanh(v * drive) / Math.tanh(drive));
const scaled = (partials, ratio, decay = 1) => partials.map(([f, w, t]) => [f * ratio, w, t * decay]);

// ─── Materials (shared so the seven files read as one weapon and one pawn) ───
const STEEL = [[1840, 1, 0.012], [2710, 0.75, 0.0095], [3890, 0.5, 0.007], [5270, 0.28, 0.005]];
const RECEIVER = [[690, 0.8, 0.014], [1130, 0.9, 0.011]];
const WALNUT = [[265, 0.8, 0.017], [430, 1, 0.013], [655, 0.6, 0.010]];

// ─── 1. Draw-out ─────────────────────────────────────────────────────────────
function draw() {
  reseed(0x51d3a7);
  const x = buffer(0.36);
  // Uneven drag: a slow random grip signal gates the friction.
  const steps = Array.from({ length: 40 }, () => range(0.25, 1));
  const grip = t => {
    const p = t * 95, i = Math.floor(p) % 39, f = p - Math.floor(p);
    return steps[i] + (steps[i + 1] - steps[i]) * f * f * (3 - 2 * f);
  };
  const swell = (peak, end) => t => (t < peak
    ? Math.sin((t / peak) * Math.PI / 2) ** 1.6
    : Math.max(0, Math.cos(((t - peak) / (end - peak)) * Math.PI / 2)) ** 1.4);
  const travel = swell(0.19, 0.30);
  noise(x, LEAD, 0.30, 0.20, u => 380 + 420 * u, u => 1500 + 1500 * u, t => travel(t) * grip(t));
  noise(x, LEAD, 0.30, 0.055, 2600, 5600, t => travel(t) * grip(t) ** 2);
  // Barrel steel rubbing: narrow resonances excited by the same drag.
  let steel = buffer(0.30);
  noise(steel, 0, 0.30, 0.5, 900, 6000, t => travel(t) * grip(t));
  for (const [hz, gain] of [[1450, 0.30], [2380, 0.24], [3620, 0.12]]) {
    const ring = svf(steel, 'bp', u => hz * (0.94 + 0.10 * u), 14);
    for (let i = 0; i < ring.length; i++) x[i] += ring[i] * gain;
  }
  // The stock seats as the gun overshoots into its aim.
  modes(x, 0.283, 0.17, WALNUT);
  modes(x, 0.284, 0.10, scaled(STEEL, 0.9));
  noise(x, 0.283, 0.012, 0.09, 1200, 4500, hit(0.003));
  return x;
}

// ─── 2/3. Cocking: latch opens ("ch"), action snaps shut ("k") ───────────────
function cock({ seedValue, dur, gap, pitch, tight, shut }) {
  reseed(seedValue);
  const x = buffer(dur);
  noise(x, LEAD, 0.010, 0.62, 1700 * pitch, 7200, hit(0.0018 * tight, 0.0002));
  modes(x, LEAD, 0.34, scaled(STEEL, 1.10 * pitch, tight));
  modes(x, LEAD, 0.30, scaled(WALNUT, 1.25 * pitch, tight * 0.8));
  // Hinge travel between the two contacts.
  noise(x, LEAD + 0.004, gap - 0.004, 0.085, 2100 * pitch, 6200,
    t => Math.min(1, t / 0.003) * (0.55 + 0.45 * (t / gap)));
  const at = LEAD + gap;
  noise(x, at, 0.014, 0.80 * shut, 1200 * pitch, 6400, hit(0.0026 * tight, 0.0002));
  modes(x, at, 0.42 * shut, scaled(STEEL, 0.86 * pitch, tight * 1.15));
  modes(x, at, 0.44 * shut, scaled(RECEIVER, pitch, tight));
  modes(x, at, 0.46 * shut, scaled(WALNUT, pitch, tight));
  // Hammer spur settling: one hairline tick.
  modes(x, at + 0.017 * tight, 0.10, scaled(STEEL, 1.32 * pitch, 0.5));
  return saturate(x, 1.25);
}

// ─── 4. Gunshot: two barrels fused into one blast ────────────────────────────
function shot() {
  reseed(0x2b17c9);
  const x = buffer(0.52);
  const barrel = (at, g, tune) => {
    // Crack: the pressure edge.
    noise(x, at, 0.030, 1.35 * g, 1500 * tune, 7600, hit(0.0042, 0.00015));
    noise(x, at, 0.085, 0.42 * g, 900 * tune, u => 5200 - 2600 * u, hit(0.019, 0.0004));
    // Punch: the low-mid band a phone speaker can actually reproduce.
    noise(x, at, 0.22, 0.86 * g, 260 * tune, u => 1500 - 700 * u, hit(0.040, 0.0007));
    thump(x, at, 0.92 * g, 640 * tune, 215 * tune, 0.016, 0.052);
    thump(x, at, 0.62 * g, 230 * tune, 98 * tune, 0.040, 0.080, 0.002);
  };
  barrel(LEAD, 1, 1);
  barrel(LEAD + 0.0075, 0.72, 0.89); // < 10 ms: heard as thickness, not as a second shot
  // Saturation welds the layers; the edge lift keeps the crack on top of the body.
  let y = saturate(x, 2.4).map((v, i) => v * (0.5 + 0.5 * Math.exp(-i / HR / 0.012)));
  // Pressure edge: one short N-shaped pulse, the part that reads as "bang".
  const edge = [[1150, 1, 0.0011], [2300, 0.7, 0.0009], [620, 0.8, 0.0020]];
  for (const [hz, weight, tau] of edge) {
    for (let i = 0, start = Math.round(LEAD * HR); i < tau * 9 * HR; i++) {
      const t = i / HR;
      y[start + i] += 0.80 * weight * Math.min(1, t / 0.00012) * Math.exp(-t / tau) * Math.sin(TAU * hz * t);
    }
  }
  // Short, dark powder tail — a decay, not a room.
  const tail = buffer(0.52);
  noise(tail, LEAD + 0.004, 0.51, 0.21, 170, u => 2100 * Math.exp(-3.2 * u) + 320,
    t => Math.min(1, t / 0.012) * Math.exp(-t / 0.10));
  // Final soft knee: no stray grain may outrank the opening crack.
  y = saturate(y.map((v, i) => v + 0.8 * tail[i]), 1.35);
  return svf(y, 'hp', 75);
}

// ─── 5. Pawn shatter: glazed resin/ceramic, not sheet glass ──────────────────
function shatter() {
  reseed(0x6e42f1);
  const x = buffer(0.36);
  // Fracture front: three splits inside 16 ms over the pawn's own body knock.
  for (const [at, g, lo] of [[0, 1, 1100], [0.0062, 0.62, 1700], [0.0158, 0.46, 1400]]) {
    noise(x, LEAD + at, 0.020, 0.85 * g, lo, 7000, hit(0.0030, 0.00015));
  }
  modes(x, LEAD, 0.62, [[395, 0.9, 0.022], [640, 1, 0.018], [1040, 0.8, 0.014], [1710, 0.6, 0.011]]);
  modes(x, LEAD + 0.0062, 0.36, [[870, 1, 0.012], [1490, 0.9, 0.010], [2440, 0.6, 0.008]]);
  noise(x, LEAD, 0.12, 0.17, 700, 3200, hit(0.030, 0.001));
  // Fragments: each piece rings briefly at its own size, thinning outwards.
  for (let i = 0; i < 17; i++) {
    const u = i / 16;
    const at = LEAD + 0.012 + 0.27 * u ** 1.45 + range(0, 0.009);
    const f = range(1150, 2900) * (1 + 0.45 * u);
    const g = 0.33 * (1 - 0.80 * u) * range(0.6, 1);
    const tau = range(0.009, 0.021);
    modes(x, at, g, [[f, 1, tau], [f * range(1.44, 1.62), 0.6, tau * 0.7], [f * range(2.2, 2.6), 0.28, tau * 0.45]]);
    noise(x, at, 0.005, g * 0.5, 2200, 7200, hit(0.0011, 0.0002));
  }
  return saturate(x, 1.3);
}

// ─── 6. Debris settling: a few pieces coming to rest ─────────────────────────
function debris() {
  reseed(0x3a90b5);
  const x = buffer(0.25);
  for (const [at, g, f] of [[0, 1, 1520], [0.043, 0.62, 2260], [0.081, 0.74, 1290],
    [0.127, 0.40, 2610], [0.158, 0.46, 1830], [0.214, 0.24, 2080]]) {
    modes(x, LEAD + at, 0.5 * g, [[f * 0.46, 0.5, 0.007], [f, 1, 0.008], [f * 1.53, 0.5, 0.005], [f * 2.31, 0.2, 0.003]]);
    noise(x, LEAD + at, 0.004, 0.22 * g, 1800, 6000, hit(0.0010, 0.0002));
  }
  return x;
}

// ─── 7. Landing: a small wooden set-down under the board's own hop tick ──────
function land() {
  reseed(0x7f1c23);
  const x = buffer(0.09);
  thump(x, LEAD, 0.75, 330, 170, 0.012, 0.020, 0.0015);
  modes(x, LEAD, 0.50, scaled(WALNUT, 1.45, 0.75), 0.0006);
  noise(x, LEAD, 0.020, 0.16, 350, 1800, hit(0.005, 0.0008));
  return x;
}

// ─── Render: decimate, remove DC, fade edges, normalise, write ───────────────
function decimate(x) {
  const half = 96, cut = 9600 / HR;
  const h = Array.from({ length: half * 2 + 1 }, (_, i) => {
    const d = i - half;
    const w = 0.42 + 0.5 * Math.cos(Math.PI * d / half) + 0.08 * Math.cos(TAU * d / half);
    return w * (d === 0 ? 2 * cut : Math.sin(TAU * cut * d) / (Math.PI * d));
  });
  const y = new Float64Array(Math.floor(x.length / OS));
  for (let n = 0; n < y.length; n++) {
    const c = n * OS;
    for (let k = Math.max(0, c - half); k <= Math.min(x.length - 1, c + half); k++) y[n] += x[k] * h[k - c + half];
  }
  return y;
}

function finish(x, peakDb) {
  const y = decimate(svf(x, 'hp', 45));
  const fadeIn = 12, fadeOut = Math.round(Math.min(0.03, y.length / SR * 0.2) * SR);
  const n = y.length;
  for (let i = 0; i < fadeIn; i++) y[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fadeIn);
  for (let i = 0; i < fadeOut; i++) y[n - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fadeOut);
  const peak = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const g = 10 ** (peakDb / 20) / peak;
  return y.map(v => v * g);
}

function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
  return b;
}

// Files share the SFX convention of a −3 dBFS peak; the in-game balance lives
// in shotgunBeatCues / shotgunLandCue (sound-manager.ts).
const PEAK_DB = -3;
const FILES = {
  draw,
  'cock-1': () => cock({ seedValue: 0x1c4e8d, dur: 0.14, gap: 0.056, pitch: 1, tight: 1, shut: 1 }),
  'cock-2': () => cock({ seedValue: 0x44b20f, dur: 0.10, gap: 0.034, pitch: 1.13, tight: 0.78, shut: 0.94 }),
  shot, shatter, debris, land,
};
fs.mkdirSync(OUT, { recursive: true });
for (const [name, render] of Object.entries(FILES)) {
  const x = finish(render(), PEAK_DB);
  const file = `capture-shotgun-${name}.wav`;
  fs.writeFileSync(path.join(OUT, file), wav(x));
  console.log(file.padEnd(30), `${(x.length / SR).toFixed(3)} s`, `${44 + x.length * 2} B`);
}
