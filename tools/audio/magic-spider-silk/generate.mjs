// Deterministic, dependency-free procedural renderer for the three original
// Spider-silk effects (weave / launch / impact-adhesion). Offline only; the
// app loads the resulting PCM WAVs. Run from the repository root:
//   node tools/audio/magic-spider-silk/generate.mjs
//
// GENERATION 2 — sticky creature Foley. The first generation read as dry
// textile friction (noise-led sweeps) and was rejected on a real phone. This
// generation is built from the physics of a living mouth secreting a viscous
// adhesive: membrane resonances (pitch-bending harmonic stacks through a
// moving cavity formant), filament stretches that pinch and separate, tack
// chirps as strands release, suction swallows, and correlated viscous grain
// textures (kneads, splats, spreading). Filtered noise is now only a bed
// under those events — always low-passed, grain-shaped, never spray-like.
//
// Timeline anchors mirror the accepted animation (SILK_T in
// lib/magic/magic-spider-silk.ts) and the approved integration, unchanged:
// wake 0-160 ms, seed 160 ms, five gestures starting 340 + 220k ms, pat/check
// 1440-1660 ms, release 2441 ms. The launch file's expulsion transient peaks
// 180 ms in, so playback starts 180 ms before SILK_T.release; the impact
// file's contact apex sits 12 ms in, so playback starts 12 ms before
// flightEnd. Durations/peaks/manager levels are identical to generation 1 —
// only the acoustic identity changed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../artifacts/ludo-dz/public/sounds');
const SR = 22050;
const TAU = Math.PI * 2;
let seed = 0x5a31c8e7;
function rand() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 0x100000000;
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const samples = seconds => new Float64Array(Math.round(seconds * SR));

// ─── Shared bed material: wide, non-ringing noise bands ─────────────────────
// Difference of two one-pole low-passes. Gen-2 uses this only as a lowpassed,
// grain-enveloped bed under membrane/filament events (kneads, splat body,
// air puff) — never as the lead texture. Edge frequencies may be functions
// of u∈[0,1].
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

// Irregular viscous grain envelope: base swell × a sum of soft gaussian
// bumps at seeded-random positions — correlated sub-events under one pressure
// gesture (a knead, a splat spreading, material gathering). Deterministic
// through the module rand sequence.
function grainEnvelope({ floor = 0.35, bumps = 4, width = 0.16, swell = 1.2 } = {}) {
  const centers = [];
  for (let i = 0; i < bumps; i++) centers.push(0.08 + 0.84 * rand());
  const amps = centers.map(() => 0.55 + 0.45 * rand());
  return (t, d) => {
    const u = t / d;
    let g = 0;
    for (let i = 0; i < centers.length; i++) {
      const z = (u - centers[i]) / width;
      g += amps[i] * Math.exp(-0.5 * z * z);
    }
    const swellShape = Math.sin(Math.PI * Math.min(1, u)) ** swell;
    return (floor + (1 - floor) * Math.min(1, g)) * (0.30 + 0.70 * swellShape);
  };
}

// ─── Membrane voice ──────────────────────────────────────────────────────────
// A soft-tissue cavity: a slightly stretched harmonic stack whose pitch bends
// (pressure/release) while a broad formant weighting moves with it — the
// "mouth" of the creature. Phase-integrated, fast-damped; never sustained.
function addMembrane(dst, at, duration, level, fStart, fEnd, {
  harmonics = 5, attack = 0.004, decayTau = duration * 0.5,
  formantStart = 760, formantEnd = 560, formantWidth = 620,
  envelope = null,
} = {}) {
  const start = Math.round(at * SR);
  const count = Math.min(Math.round(duration * SR), dst.length - start);
  if (count <= 0) return;
  const phases = new Float64Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) phases[n] = rand() * TAU;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const u = t / duration;
    const edge = Math.min(1, t / attack, (duration - t) / 0.012);
    let env = Math.max(0, edge) * Math.exp(-t / decayTau);
    if (envelope) env *= envelope(t, duration);
    const f0 = fStart * (fEnd / fStart) ** u;
    const formant = formantStart + (formantEnd - formantStart) * u;
    let v = 0, wsum = 0;
    for (let n = 1; n <= harmonics; n++) {
      const f = n * f0 * (1 + 0.004 * (n - 1));
      phases[n] = (phases[n] + TAU * f / SR) % TAU;
      const formantW = 0.45 + 0.55 * Math.exp(-0.5 * ((f - formant) / formantWidth) ** 2);
      const w = formantW / Math.pow(n, 1.08);
      v += w * Math.sin(phases[n]);
      wsum += w;
    }
    dst[start + i] += level * env * v / (wsum || 1);
  }
}

// ─── Tack chirp ──────────────────────────────────────────────────────────────
// One adhesive micro-event: a strand sticking, stretching a hair and letting
// go. A short downward pitch chirp (sine + whisper of 2nd partial) with a
// fast soft decay — pitched, organic, never a click or a whistle.
function addTack(dst, at, duration, level, fStart, fEnd) {
  const start = Math.round(at * SR);
  const count = Math.min(Math.round(duration * SR), dst.length - start);
  if (count <= 0) return;
  let phase = rand() * TAU;
  let phase2 = rand() * TAU;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const u = t / duration;
    const edge = Math.min(1, t / 0.002, (duration - t) / 0.006);
    const env = Math.max(0, edge) * Math.exp(-t / (duration * 0.42));
    const f = fStart * (fEnd / fStart) ** u;
    phase = (phase + TAU * f / SR) % TAU;
    phase2 = (phase2 + TAU * f * 2.03 / SR) % TAU;
    dst[start + i] += level * env * (Math.sin(phase) + 0.22 * Math.sin(phase2)) / 1.22;
  }
}

// ─── Filament stretch ────────────────────────────────────────────────────────
// A strand of silk being drawn out and thinning until it separates: a
// harmonic stack gliding down (longer/fatter strand → thinner/higher tension
// reads as falling pitch as it necks) through a sweeping cavity bandpass,
// with a pinch envelope that swells, necks, and cuts at separation. The
// creature-signature gesture of this generation.
function addFilament(dst, at, duration, level, fStart, fEnd, formantStart, formantEnd, {
  harmonics = 7, q = 1.15,
} = {}) {
  const start = Math.round(at * SR);
  const count = Math.min(Math.round(duration * SR), dst.length - start);
  if (count <= 0) return;
  const phases = new Float64Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) phases[n] = rand() * TAU;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const u = t / duration;
    const f0 = fStart * (fEnd / fStart) ** u;
    let src = 0, wsum = 0;
    for (let n = 1; n <= harmonics; n++) {
      const f = n * f0 * (1 + 0.003 * (n - 1));
      phases[n] = (phases[n] + TAU * f / SR) % TAU;
      const w = 1 / Math.pow(n, 1.15);
      src += w * Math.sin(phases[n]);
      wsum += w;
    }
    src /= (wsum || 1);
    // RBJ bandpass, centre sweeping with the gesture (recomputed per sample —
    // gestures are short and this is offline).
    const fc = formantStart + (formantEnd - formantStart) * u;
    const w = clamp(TAU * fc / SR, 0.01, Math.PI - 0.01);
    const alpha = Math.sin(w) / (2 * q);
    const cos = Math.cos(w);
    const a0 = 1 + alpha;
    const b0 = alpha / a0, b1 = 0, b2 = -alpha / a0;
    const a1 = (-2 * cos) / a0, a2 = (1 - alpha) / a0;
    const y = b0 * src + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = src; y2 = y1; y1 = y;
    // Pinch envelope: drawn out (swell), necking (fall), clean separation.
    const edge = Math.min(1, t / 0.008, (duration - t) / 0.010);
    const pinch = Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.75;
    const env = Math.max(0, edge) * pinch * (1 - 0.30 * u);
    dst[start + i] += level * env * y * 1.9;
  }
}

// ─── Suction swallow ─────────────────────────────────────────────────────────
// A soft adhesive pull-in: lowpassed breath whose band falls as material is
// drawn toward the mouth and the pressure equalises. Quiet, brief, rounded.
function addSuction(dst, at, duration, level) {
  addBand(dst, at, duration, level,
    u => 820 - 430 * u, u => 2400 - 1050 * u, {
      attack: 0.010, decay: duration * 0.9, tailFade: 0.020,
      envelope: (t, d) => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.4,
    });
}

function renderWeave() {
  const x = samples(1.72);
  // Wake (0–160 ms): the creature rouses itself — two tiny wet mouth
  // movements (membrane chirps), near-silent stage before secretion begins.
  addMembrane(x, 0.025, 0.075, 0.16, 245, 148, { harmonics: 4, decayTau: 0.030, formantStart: 700, formantEnd: 520 });
  addMembrane(x, 0.098, 0.062, 0.13, 305, 192, { harmonics: 4, decayTau: 0.025, formantStart: 760, formantEnd: 560 });
  // Seed secretion at 160 ms: the first sticky strand leaves the mouth —
  // a small filament draw ending in a tack release.
  addFilament(x, 0.162, 0.095, 0.22, 225, 138, 1020, 560);
  addTack(x, 0.252, 0.032, 0.18, 540, 255);
  // Held-mouth anticipation bed so 285-340 ms never falls silent.
  addBand(x, 0.190, 0.155, 0.045, 300, 1150, {
    attack: 0.020, decay: 0.30, tailFade: 0.030,
    envelope: (t, d) => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.2,
  });
  // Five secretion-and-gather gestures on the accepted 220 ms grid. Each:
  // suction pull-in → filament stretch (the strand drawn from the mouth,
  // pinching) → tack separation → viscous gather/knead onto the ball. As the
  // ball densifies the strand draws shorter/quieter while the knead body
  // grows — the same gesture, changing pressure, never a sample repeat
  // (seeded pitch/rate/grain variation throughout).
  for (let k = 0; k < 5; k++) {
    const s = 0.340 + 0.220 * k;
    const dense = k / 4; // 0 … 1 across the build
    addSuction(x, s + 0.002, 0.058, 0.10 + 0.02 * dense);
    const f0 = 218 - 10 * k + rand() * 16;
    addFilament(x, s + 0.018, 0.118 - 0.010 * k, 0.36 - 0.07 * dense,
      f0, f0 * (0.56 + 0.03 * dense), 1080 - 40 * k, 545 - 15 * k);
    addTack(x, s + 0.126 - 0.008 * k, 0.030, 0.20,
      630 + 45 * k + rand() * 70, 285 + 8 * k);
    // Gather: material compressed into the growing ball — correlated grains
    // over a membrane squelch that deepens as the mass compacts.
    addBand(x, s + 0.112, 0.102, 0.20 + 0.07 * dense,
      235 + 15 * k, 1220 + 110 * k, {
        attack: 0.006, decay: 0.42, tailFade: 0.034,
        envelope: grainEnvelope({ floor: 0.30, bumps: 3 + (k % 2), width: 0.20 }),
      });
    addMembrane(x, s + 0.120, 0.115, 0.17 + 0.05 * dense,
      188 - 9 * k, 96 - 5 * k, { harmonics: 4, decayTau: 0.038, formantStart: 620, formantEnd: 430 });
  }
  // Pat / check (1440–1660 ms): the finished ball is compressed with a soft
  // adhesive press — membrane thump, viscous grains, one quieter second
  // press settling behind it.
  addMembrane(x, 1.446, 0.165, 0.44, 168, 67, { harmonics: 5, decayTau: 0.055, formantStart: 640, formantEnd: 420 });
  addBand(x, 1.448, 0.135, 0.24, 215, 1080, {
    attack: 0.006, decay: 0.09, tailFade: 0.030,
    envelope: grainEnvelope({ floor: 0.35, bumps: 3, width: 0.22 }),
  });
  addMembrane(x, 1.558, 0.105, 0.19, 142, 82, { harmonics: 4, decayTau: 0.042, formantStart: 580, formantEnd: 440 });
  addTack(x, 1.578, 0.030, 0.10, 430, 215);
  return x;
}

function renderLaunch() {
  const x = samples(0.58);
  const peak = 0.180; // expulsion apex — playback starts 180 ms pre-release
  // A. Pressure (0–180 ms): internal compression building in the mouth — a
  // low membrane straining upward in pitch and cavity brightness on a
  // nonlinear pressure curve, with soft internal gurgle grains gathering
  // underneath. Restrained effort, no rising whistle (noise grains + a
  // bending stack, all heavily damped).
  addMembrane(x, 0.0, 0.205, 0.21, 87, 129, {
    harmonics: 6, decayTau: 0.30, formantStart: 520, formantEnd: 860, formantWidth: 560,
    attack: 0.010,
    envelope: (t, d) => {
      const u = Math.min(1, t / d);
      return 0.22 + 0.78 * Math.pow(u, 2.3);
    },
  });
  addBand(x, 0.028, 0.155, 0.11, 175, 880, {
    attack: 0.012, decay: 0.40, tailFade: 0.015,
    envelope: (t, d) => {
      const u = Math.min(1, t / d);
      return (0.15 + 0.85 * u * u) * (0.55 + 0.45 * Math.sin(Math.PI * u));
    },
  });
  // B. Expulsion at 180 ms: the sticky mass physically separates from the
  // mouth — a membrane burst bending hard down (the spit), a lowpassed
  // viscous kiss, and a cluster of tack releases as the strand necks and
  // lets go. This organic transient IS the launch identity; air is support.
  addMembrane(x, peak - 0.008, 0.165, 1.0, 332, 80, {
    harmonics: 6, attack: 0.003, decayTau: 0.048,
    formantStart: 880, formantEnd: 430, formantWidth: 600,
  });
  addBand(x, peak - 0.006, 0.072, 0.52, 295, 2050, {
    attack: 0.005, decay: 0.020, tailFade: 0.008,
    envelope: t => Math.exp(-0.5 * ((t - 0.006) / 0.011) ** 2),
  });
  addTack(x, peak + 0.006, 0.032, 0.22, 725, 298);
  addTack(x, peak + 0.025, 0.029, 0.16, 565, 242);
  addTack(x, peak + 0.048, 0.026, 0.12, 645, 278);
  // C. Departure (180–380 ms): a brief forceful air puff (lowpassed, falling)
  // while the stretched filament trailing the projectile thins, pinches and
  // separates with a final tack — then the mouth settles with one faint
  // membrane relax. Compact: silent well inside the flight.
  addBand(x, peak, 0.200, 0.27,
    u => 430 - 170 * u, u => 1950 - 750 * u, {
      attack: 0.004, decay: 0.070, tailFade: 0.035,
      envelope: (t, d) => Math.sin(Math.PI * Math.min(1, t / d)) ** 0.9,
    });
  addFilament(x, peak + 0.015, 0.162, 0.32, 268, 104, 1180, 470);
  addTack(x, peak + 0.158, 0.030, 0.15, 525, 232);
  addMembrane(x, 0.388, 0.100, 0.060, 152, 84, { harmonics: 4, decayTau: 0.040, formantStart: 600, formantEnd: 450 });
  addBand(x, 0.420, 0.11, 0.035, 500, 1700, {
    attack: 0.008, decay: 0.07, tailFade: 0.040,
    envelope: t => Math.exp(-t / 0.055),
  });
  return x;
}

function renderImpact() {
  const x = samples(0.90);
  const apex = 0.012; // contact apex — playback starts 12 ms before flightEnd
  // A. Splat (0–120 ms): a compact mass of sticky silk hits the solid pawn —
  // membrane thump bending down under a lowpassed viscous splat body, with
  // irregular droplet tacks staggering in as the mass pancakes and grips.
  addMembrane(x, 0.004, 0.185, 0.98, 248, 61, {
    harmonics: 6, attack: 0.004, decayTau: 0.052,
    formantStart: 720, formantEnd: 400, formantWidth: 580,
  });
  addBand(x, 0.000, 0.115, 0.56, 175, 1680, {
    attack: 0.003, decay: 0.034, tailFade: 0.012,
    envelope: t => Math.exp(-0.5 * ((t - 0.012) / 0.017) ** 2),
  });
  addTack(x, 0.030, 0.036, 0.20, 615, 252);
  addTack(x, 0.058, 0.033, 0.15, 482, 208);
  addTack(x, 0.088, 0.030, 0.11, 545, 228);
  // B. Adhesive spreading (100–650 ms): the material stretches outward over
  // the pawn — correlated viscous grains following the net's deployment
  // curve (crown → meridians → rings → rim), two mini filament draws as
  // strands open, and small tack attachments seating one by one. The bed is
  // wet-sticky grain movement, not dry ticks.
  addBand(x, 0.045, 0.60, 0.21,
    u => 315 - 40 * u, u => 2320 - 620 * u, {
      attack: 0.016, decay: 0.55, tailFade: 0.085,
      envelope: (t, d) => {
        const u = Math.min(1, t / d);
        const swell = Math.sin(Math.PI * Math.min(1, u * 1.06)) ** 1.25;
        // Bumps ride the deployment grid: crown early, rim late.
        const grid = [0.10, 0.24, 0.38, 0.52, 0.66, 0.80]
          .reduce((s, c) => s + Math.exp(-0.5 * ((u - c) / 0.09) ** 2), 0);
        return (0.25 + 0.75 * swell) * (0.55 + 0.30 * Math.min(1, grid));
      },
    });
  addFilament(x, 0.165, 0.095, 0.15, 232, 118, 1050, 540);
  addFilament(x, 0.305, 0.090, 0.13, 212, 112, 980, 520);
  addTack(x, 0.120, 0.030, 0.10, 522, 258);
  addTack(x, 0.225, 0.028, 0.09, 582, 268);
  addTack(x, 0.340, 0.028, 0.085, 498, 248);
  addTack(x, 0.460, 0.026, 0.075, 558, 258);
  // C. Sticky tightening (515–850 ms): remaining strands pull snug — a
  // suction draw, one filament pinch to separation, a membrane squelch as
  // the mass compresses onto the surface, final seat tacks, and one last
  // faint adhesion grain as the trap sets.
  addSuction(x, 0.515, 0.165, 0.20);
  addFilament(x, 0.530, 0.172, 0.28, 242, 103, 1020, 485);
  addMembrane(x, 0.565, 0.200, 0.30, 158, 77, {
    harmonics: 5, decayTau: 0.085, formantStart: 620, formantEnd: 410,
  });
  addTack(x, 0.600, 0.030, 0.17, 482, 218);
  addTack(x, 0.718, 0.028, 0.15, 442, 205);
  // Faint material-settling bed so 750-800 ms never falls fully silent
  // before the final adhesion grain.
  addBand(x, 0.735, 0.095, 0.035, 300, 1200, {
    attack: 0.012, decay: 0.16, tailFade: 0.040,
    envelope: t => Math.exp(-t / 0.09),
  });
  addTack(x, 0.812, 0.026, 0.12, 382, 192);
  return x;
}

function lowpassInPlace(data, cutoffHz = 6000) {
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
    data[i] = Math.tanh(data[i] * 1.12) / 1.12;
  }
  // Second DC pass: saturation can re-centre asymmetric membrane bursts.
  let mean2 = 0;
  for (const v of data) mean2 += v;
  mean2 /= data.length;
  for (let i = 0; i < data.length; i++) data[i] -= mean2;
  lowpassInPlace(data);
  let rawPeak = 0;
  for (let i = 0; i < data.length; i++) {
    const edge = Math.min(1, i / (0.0007 * SR), (data.length - 1 - i) / (0.004 * SR));
    data[i] *= Math.max(0, edge);
    rawPeak = Math.max(rawPeak, Math.abs(data[i]));
  }
  const scale = rawPeak ? target / rawPeak : 1;
  const pcm = Buffer.alloc(data.length * 2);
  let sumSq = 0, sum = 0, clipped = 0, peakAt = 0, peakVal = 0;
  for (let i = 0; i < data.length; i++) {
    const value = clamp(data[i] * scale, -0.999969, 0.999969);
    const sample = Math.round(value * 32767);
    pcm.writeInt16LE(sample, i * 2);
    const y = sample / 32768;
    sum += y; sumSq += y * y;
    if (Math.abs(y) > peakVal) { peakVal = Math.abs(y); peakAt = i / SR; }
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
  console.log(`${name}: ${(data.length / SR).toFixed(3)} s, ${header.length + pcm.length} B, peak ${(20 * Math.log10(target)).toFixed(2)} dBFS @ ${(peakAt * 1000).toFixed(1)} ms, RMS ${(20 * Math.log10(rms)).toFixed(2)} dBFS, DC ${(sum / data.length).toExponential(2)}, clipped ${clipped}`);
}

fs.mkdirSync(OUT, { recursive: true });
writeWav('magic-spider-silk-weave.wav', renderWeave(), -7);
writeWav('magic-spider-silk-launch.wav', renderLaunch(), -3);
writeWav('magic-spider-silk-impact.wav', renderImpact(), -3.5);
