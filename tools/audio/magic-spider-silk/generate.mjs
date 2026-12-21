// Deterministic, dependency-free procedural renderer for the three original
// Spider-silk effects (weave / launch / impact-adhesion). Offline only; the
// app loads the resulting PCM WAVs. Run from the repository root:
//   node tools/audio/magic-spider-silk/generate.mjs
//
// Artistic identity: fine fibrous friction (shaped noise bands), elastic
// thread tension (quiet inharmonic damped partials with slight glides) and
// adhesive contact grains. No borrowed samples, no sustained musical tones,
// no whistles, no spring FM, no metallic resonances: every partial is heavily
// damped and noise-led, and a 6.3 kHz master low-pass keeps phone speakers
// free of brittle fizz. Same rendering pipeline as tools/audio/magic-spider
// (DC removal, gentle tanh density, two-section low-pass, peak normalisation)
// so the silk family sits cohesively beside alert/pounce/bite without ever
// reusing them.
//
// Timeline anchors mirror the accepted animation (SILK_T in
// lib/magic/magic-spider-silk.ts): wake 0-160 ms, seed 160 ms, five weaving
// strokes starting 340 + 220k ms (each 220 ms), pat/check 1440-1660 ms,
// release 2441 ms. The launch file's release transient peaks 180 ms in, so
// playback starts 180 ms before SILK_T.release; the impact file's contact
// apex sits 12 ms in, so playback starts 12 ms before flightEnd. Both offsets
// are the contract with MagicSpiderSilkOverlay.tsx.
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

// Wide, non-ringing noise bands (difference of two one-pole low-passes), as in
// the approved Spider renderer. Edge frequencies may be functions of u∈[0,1].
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

// Compact material impulse: heavily damped inharmonic partials sharing one
// smooth apex (same physical idea as the Spider grip/bite snaps, voiced much
// softer and lower for silk). `peakSec` is where the apex lands.
function addSnap(dst, peakSec, level, modes, pre = 0.0036, post = 0.018) {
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

// Elastic thread voice: a few inharmonic partials gliding gently (tension
// rising/falling), each heavily damped, always under a noise bed so it never
// reads as a sine beep or a whistle. Phase-integrated for click-free glides.
function addThread(dst, at, duration, level, f0Start, f0End, ratios, decay) {
  const start = Math.round(at * SR);
  const count = Math.min(Math.round(duration * SR), dst.length - start);
  if (count <= 0) return;
  const phases = ratios.map(() => rand() * TAU);
  const norm = ratios.reduce((s, [, w]) => s + w, 0) || 1;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const u = t / duration;
    const edge = Math.min(1, t / 0.004, (duration - t) / 0.012);
    const env = Math.max(0, edge) * Math.exp(-t / decay);
    const f0 = f0Start * (f0End / f0Start) ** u;
    let v = 0;
    ratios.forEach(([ratio, w], j) => {
      phases[j] = (phases[j] + TAU * ratio * f0 / SR) % TAU;
      v += w * Math.sin(phases[j]);
    });
    dst[start + i] += level * env * v / norm;
  }
}

// One weaving stroke: a fibre-friction sweep (band rises as the thread is
// drawn round the ball) over a warmer body band, with a slow irregular
// flutter so repeated strokes never tick mechanically, a quiet tension
// voice whose pitch climbs stroke by stroke, and a tiny leg-tip seat grain
// where the stroke lands. Levels/brightness grow with k (ball densifies).
function addStroke(dst, startSec, k) {
  const grow = 0.60 + 0.10 * k; // 0.60 … 1.00 across the five strokes
  const flutterHz = 8.5 + 1.4 * k + rand() * 0.8;
  const flutterPhase = rand() * TAU;
  const sweepEnv = (t, d) => {
    const u = t / d;
    const swell = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u)) ** 1.3;
    const flutter = 1 + 0.20 * Math.cos(TAU * flutterHz * t + flutterPhase);
    return swell * flutter;
  };
  // Bright fibre friction — the audible thread being pulled and wound.
  addBand(dst, startSec, 0.218, 0.27 * grow,
    u => 470 + 70 * k + 190 * u, u => 1950 + 170 * k + 620 * u, {
      attack: 0.010, decay: 0.38, tailFade: 0.030, envelope: sweepEnv,
    });
  // Warm fibrous body — carries the stroke on small phone speakers.
  addBand(dst, startSec + 0.004, 0.205, 0.19 * grow,
    u => 175 + 25 * k + 60 * u, u => 920 + 90 * k + 180 * u, {
      attack: 0.012, decay: 0.30, tailFade: 0.016,
      envelope: (t, d) => 0.30 + 0.70 * Math.sin(Math.PI * Math.min(1, t / d)) ** 1.2,
    });
  // Thread tension under the friction — inharmonic, quiet, climbing.
  const f0 = 288 * Math.pow(1.055, k);
  addThread(dst, startSec + 0.010, 0.190, 0.070 * grow, f0, f0 * 1.13,
    [[1, 1.0], [2.74, 0.45], [4.87, 0.18]], 0.085);
  // Leg-tip seat grain as the stroke finishes.
  addBand(dst, startSec + 0.182, 0.022, 0.055 * grow, 850 + 60 * k, 2500 + 200 * k, {
    attack: 0.002, decay: 0.007, tailFade: 0.004,
  });
}

function renderWeave() {
  const x = samples(1.72);
  // Wake (0–160 ms): legs unfolding — a barely-there warm rustle swell so the
  // seed tack and first stroke have a clear, quiet stage.
  addBand(x, 0.004, 0.160, 0.065,
    u => 250 + 110 * u, u => 1050 + 480 * u, {
      attack: 0.014, decay: 0.30, tailFade: 0.025,
      envelope: (t, d) => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.5,
    });
  // Seed tack at 160 ms: the first silk anchor — tiny, soft, fibrous.
  addSnap(x, 0.163, 0.15, [[468, 0.5], [712, 0.32], [1180, 0.18]], 0.003, 0.026);
  addBand(x, 0.158, 0.030, 0.075, 700, 2400, {
    attack: 0.002, decay: 0.010, tailFade: 0.005,
  });
  // Continuity bed under the held thread (160–1660 ms): near-subliminal, so
  // stroke joins dip without ever falling into digital silence.
  addBand(x, 0.160, 1.50, 0.016, 380, 1750, {
    attack: 0.040, decay: 9.0, tailFade: 0.060,
    envelope: (t, d) => 0.70 + 0.30 * Math.sin(Math.PI * Math.min(1, t / d)),
  });
  // Five weaving strokes, exactly on the accepted 220 ms grid.
  for (let k = 0; k < 5; k++) addStroke(x, 0.340 + 0.220 * k, k);
  // Pat / check (1440–1660 ms window): a soft fibrous double-tap — damped
  // low modes over a short warm thock, one quieter settle tick behind it.
  addSnap(x, 1.468, 0.36, [[188, 0.30], [296, 0.27], [463, 0.22], [731, 0.14], [1120, 0.07]], 0.004, 0.045);
  addBand(x, 1.448, 0.115, 0.20, 260, 1350, {
    attack: 0.005, decay: 0.038, tailFade: 0.020,
    envelope: t => Math.exp(-0.5 * ((t - 0.020) / 0.016) ** 2),
  });
  addSnap(x, 1.556, 0.13, [[205, 0.5], [339, 0.32], [541, 0.18]], 0.003, 0.032);
  addBand(x, 1.550, 0.045, 0.045, 800, 2300, {
    attack: 0.003, decay: 0.014, tailFade: 0.008,
  });
  return x;
}

function renderLaunch() {
  const x = samples(0.58);
  const peak = 0.180; // release transient apex — playback starts 180 ms pre-release
  // Elastic tension (0–180 ms): strain rising as the Spider coils and lifts —
  // swelling fibre band plus a quiet thread voice gliding up. Noise-led, so
  // the build reads as effort, never as a rising whistle.
  addBand(x, 0.0, 0.185, 0.125,
    u => 370 + 170 * u, u => 1250 + 700 * u, {
      attack: 0.008, decay: 0.40, tailFade: 0.010,
      envelope: (t, d) => {
        const u = t / d;
        return (0.42 + 0.58 * u * u) * (1 + 0.13 * Math.cos(TAU * 13 * t));
      },
    });
  addThread(x, 0.004, 0.210, 0.095, 182, 238, [[1, 1.0], [2.76, 0.42], [4.42, 0.16]], 0.115);
  // Release snap at 180 ms: stored energy letting go — damped inharmonic
  // modes over a soft broadband burst. Crisp, never a gunshot (no single-
  // sample spike, no bright crack band; the master low-pass rounds it).
  addSnap(x, peak, 0.95, [
    [204, 0.30], [337, 0.28], [556, 0.22], [903, 0.13], [1478, 0.07],
  ], 0.0045, 0.030);
  addBand(x, peak - 0.008, 0.058, 0.52, 540, 3650, {
    attack: 0.006, decay: 0.016, tailFade: 0.006,
    envelope: t => Math.exp(-0.5 * ((t - 0.008) / 0.009) ** 2),
  });
  // Upward air displacement (180–370 ms): a compact whoosh whose band rises
  // and falls with the ball's initial climb, gone well before mid-flight —
  // there is deliberately no flight sound beyond this breath of air.
  addBand(x, peak, 0.195, 0.30,
    u => 520 + 850 * Math.sin(Math.PI * u), u => 1100 + 1000 * Math.sin(Math.PI * u), {
      attack: 0.004, decay: 0.085, tailFade: 0.030,
      envelope: (t, d) => Math.sin(Math.PI * Math.min(1, t / d)) ** 0.8,
    });
  // Elastic ring-down (300–620 ms): the strand's last shiver, very quiet and
  // masked by the settling air — texture, not a boing (small glide, fast damp).
  addThread(x, 0.300, 0.20, 0.036, 176, 150, [[1, 1.0], [2.71, 0.36]], 0.065);
  addBand(x, 0.300, 0.24, 0.055, 650, 2100, {
    attack: 0.006, decay: 0.10, tailFade: 0.050,
    envelope: t => Math.exp(-t / 0.11),
  });
  return x;
}

// One delicate strand grain during the unfold: a short fibre tick with, at
// most, a whisper of damped mode — the net's threads seating one by one.
function addStrandGrain(dst, at, level, bright) {
  addBand(dst, at, 0.028, level, 850 + bright * 500, 2400 + bright * 1200, {
    attack: 0.002, decay: 0.009, tailFade: 0.005,
  });
  addSnap(dst, at + 0.006, level * 0.35,
    [[880 + bright * 260, 0.6], [1390 + bright * 330, 0.4]], 0.0025, 0.020);
}

function renderImpact() {
  const x = samples(0.90);
  const apex = 0.012; // contact apex — playback starts 12 ms before flightEnd
  // A. Impact (≈0–130 ms): soft elastic thock as the ball lands on the head,
  // with adhesive tack grains staggering in just behind it. Low-mid and
  // fibrous — clearly not the bite's dry fracture, never wet or squelchy.
  addSnap(x, apex, 0.82, [
    [172, 0.26], [258, 0.27], [417, 0.22], [668, 0.15], [1090, 0.10],
  ], 0.0045, 0.036);
  addBand(x, 0.001, 0.095, 0.46, 300, 1950, {
    attack: 0.004, decay: 0.030, tailFade: 0.010,
    envelope: t => Math.exp(-0.5 * ((t - 0.011) / 0.014) ** 2),
  });
  addBand(x, 0.028, 0.014, 0.15, 1350, 3300, { attack: 0.0015, decay: 0.005, tailFade: 0.004 });
  addBand(x, 0.054, 0.013, 0.11, 1150, 2900, { attack: 0.0015, decay: 0.0045, tailFade: 0.004 });
  addBand(x, 0.084, 0.012, 0.08, 1500, 3500, { attack: 0.0015, decay: 0.004, tailFade: 0.004 });
  // B. Unfolding (≈60–650 ms): fine spreading texture as the net opens and
  // drapes — crown first, meridians growing, rings unfurling, rim last
  // (SILK_NET timings). A continuous delicate bed with staggered grains.
  addBand(x, 0.035, 0.615, 0.175,
    u => 1150 - 150 * u, u => 3550 - 1150 * u, {
      attack: 0.030, decay: 0.55, tailFade: 0.080,
      envelope: (t, d) => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.2,
    });
  addBand(x, 0.080, 0.52, 0.09, 340, 1180, {
    attack: 0.025, decay: 0.45, tailFade: 0.080,
    envelope: (t, d) => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.2,
  });
  // Strand grains on the deployment grid (crown → meridians → rings → rim).
  addStrandGrain(x, 0.072, 0.085, 0.2); // crown gathering
  addStrandGrain(x, 0.135, 0.075, 0.6); // meridian cluster
  addStrandGrain(x, 0.205, 0.090, 0.3); // rings unfurling
  addStrandGrain(x, 0.285, 0.070, 0.8);
  addStrandGrain(x, 0.370, 0.082, 0.45);
  addStrandGrain(x, 0.460, 0.065, 0.7);
  addStrandGrain(x, 0.525, 0.060, 0.35); // rim settling
  // C. Tightening (515–850 ms): the net draws snug — converging fibre band,
  // a thread voice settling down, two soft seat ticks, one final faint
  // adhesion grain. Restrained: the loudest event stays back at impact.
  addBand(x, 0.515, 0.31, 0.19,
    u => 740 - 310 * u, u => 2050 - 720 * u, {
      attack: 0.010, decay: 0.30, tailFade: 0.060,
      envelope: (t, d) => 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t / d)) ** 1.1,
    });
  addThread(x, 0.520, 0.32, 0.115, 254, 187, [[1, 1.0], [2.62, 0.40], [4.31, 0.15]], 0.13);
  addSnap(x, 0.578, 0.21, [[228, 0.45], [381, 0.33], [612, 0.22]], 0.0035, 0.030);
  addSnap(x, 0.712, 0.15, [[198, 0.5], [331, 0.3], [529, 0.2]], 0.0035, 0.026);
  addBand(x, 0.812, 0.016, 0.05, 1600, 3400, { attack: 0.002, decay: 0.005, tailFade: 0.005 });
  return x;
}

function lowpassInPlace(data, cutoffHz = 6300) {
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
  // Second DC pass: saturation can re-centre asymmetric snaps by a hair.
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
