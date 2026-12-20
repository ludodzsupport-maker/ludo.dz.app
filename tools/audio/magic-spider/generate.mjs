// Deterministic, dependency-free original Spider SFX renderer.
// Run: node tools/audio/magic-spider/generate.mjs
// Produces only the three offline mono PCM WAV assets consumed by the app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../artifacts/ludo-dz/public/sounds');
const SR = 22050;
const TAU = Math.PI * 2;
let seed = 0x5a17c0de;
function random() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 0x100000000;
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
function blank(seconds) { return new Float64Array(Math.round(seconds * SR)); }

// RBJ constant-skirt band-pass: tactile body noise without a broadband hiss.
function bandNoise(dst, atSec, seconds, amp, centerHz, q, decaySec, attackSec = 0.00055) {
  const start = Math.round(atSec * SR), count = Math.min(Math.round(seconds * SR), dst.length - start);
  if (count <= 0) return;
  const w = TAU * centerHz / SR, alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha, b0 = alpha / a0, b2 = -alpha / a0;
  const a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const tmp = new Float64Array(count);
  let energy = 0;
  for (let i = 0; i < count; i++) {
    const x = random() * 2 - 1;
    const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    tmp[i] = y; energy += y * y;
  }
  const rms = Math.sqrt(energy / count) || 1;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const edge = Math.min(1, t / attackSec, (seconds - t) / 0.0025);
    const env = Math.max(0, edge) * Math.exp(-t / decaySec);
    dst[start + i] += tmp[i] / rms * amp * env;
  }
}

// Inharmonic, quickly damped resin/wood-like body modes; slight downward
// pitch relaxation keeps the contacts organic instead of reading as beeps.
function modes(dst, atSec, seconds, amp, components, attackSec = 0.00045) {
  const start = Math.round(atSec * SR), count = Math.min(Math.round(seconds * SR), dst.length - start);
  for (const [hz, weight, tau, fall = 0] of components) {
    let phase = random() * TAU;
    for (let i = 0; i < count; i++) {
      const t = i / SR;
      const edge = Math.min(1, t / attackSec, (seconds - t) / 0.0025);
      const env = Math.max(0, edge) * Math.exp(-t / tau);
      const f = hz * (1 - fall * Math.min(1, t / seconds));
      phase += TAU * f / SR;
      dst[start + i] += Math.sin(phase) * amp * weight * env;
    }
  }
}

function tap(dst, at, strength, character = 'shell') {
  if (character === 'shell') {
    bandNoise(dst, at, 0.021, strength * 0.12, 1760, 1.4, 0.007);
    modes(dst, at, 0.064, strength, [[245, .17, .020, .08], [690, .40, .018, .07], [1280, .45, .015, .10], [2180, .24, .010, .12]]);
  } else {
    bandNoise(dst, at, 0.032, strength * 0.10, 1180, 1.1, 0.012);
    modes(dst, at, 0.105, strength, [[118, .23, .036, .06], [238, .46, .045, .04], [465, .48, .034, .06], [830, .34, .024, .08], [1370, .17, .015, .10]]);
  }
}

function renderAlert() {
  const x = blank(0.18);
  // Two deliberately unequal, close little tactile observations: a soft
  // preparatory tick, then a brighter, more certain shell-click.
  tap(x, 0.001, 0.34, 'shell');
  bandNoise(x, 0.001, 0.018, 0.035, 520, 1.3, 0.006);
  tap(x, 0.075, 0.56, 'shell');
  bandNoise(x, 0.074, 0.021, 0.043, 760, 1.1, 0.007);
  // Tiny compliant joint resonance, short and low enough not to whistle.
  modes(x, 0.079, 0.052, 0.055, [[410, .48, .015, .05], [585, .30, .012, .07]]);
  return x;
}

function renderPounce() {
  const x = blank(0.30);
  // A close, dry leg-scrape gives direction and movement, not an airy whoosh.
  bandNoise(x, 0.001, 0.030, 0.12, 430, 0.95, 0.012, 0.0012);
  bandNoise(x, 0.004, 0.022, 0.045, 1120, 1.25, 0.009, 0.001);
  // Two front-leg contacts close almost together: the second is the clear grip snap.
  tap(x, 0.016, 0.46, 'shell');
  tap(x, 0.037, 0.78, 'shell');
  // Springy carapace/body response, built from damped inharmonic modes rather
  // than a sweep; short and centered in the phone-speaker midrange.
  modes(x, 0.041, 0.115, 0.16, [[205, .35, .031, .20], [382, .50, .036, .19], [635, .36, .028, .18], [1040, .18, .020, .16]]);
  bandNoise(x, 0.048, 0.046, 0.055, 680, 1.0, 0.020, 0.001);
  return x;
}

function renderBite() {
  const x = blank(0.42);
  // Jaw closure and the pawn's solid, compact body resonance land together.
  bandNoise(x, 0.000, 0.060, 0.12, 880, 0.85, 0.027, 0.00035);
  bandNoise(x, 0.000, 0.042, 0.075, 2180, 1.0, 0.014, 0.00030);
  modes(x, 0.000, 0.135, 0.77, [[112, .20, .040, .16], [226, .47, .046, .15], [438, .56, .039, .14], [790, .40, .030, .15], [1260, .24, .022, .16], [1960, .10, .014, .18]], 0.0003);
  // Irregular, quickly diminishing resin fractures: broad enough to read as a
  // solid game piece snapping apart, softly limited above the painful highs.
  const cracks = [
    [0.008, .29, 1780, 1.05, .010], [0.032, .34, 1240, 1.00, .013],
    [0.061, .24, 2390, 1.15, .009], [0.094, .20, 1510, .92, .012],
    [0.132, .16, 2050, 1.0, .010], [0.171, .105, 960, .85, .014],
  ];
  for (const [at, level, hz, q, tau] of cracks) {
    bandNoise(x, at, 0.032, level, hz, q, tau, 0.0003);
    modes(x, at, 0.048, level * 0.24, [[hz * .47, .55, .013, .1], [hz * .83, .30, .010, .12]]);
  }
  // A few tiny, scattered piece-separation ticks; no long debris tail.
  for (const [at, level, hz] of [[.205, .14, 730], [.231, .105, 1190], [.267, .075, 890]]) {
    tap(x, at, level, 'shell');
    bandNoise(x, at, .017, level * .10, hz, 1.0, .006, .0004);
  }
  return x;
}

function writeWav(name, samples, peakDbfs) {
  const target = 10 ** (peakDbfs / 20);
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const scale = peak ? target / peak : 1;
  const pcm = Buffer.alloc(samples.length * 2);
  let sumSq = 0, sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = clamp(samples[i] * scale, -0.999969, 0.999969);
    const s = Math.round(value * 32767);
    pcm.writeInt16LE(s, i * 2);
    const f = s / 32768;
    sumSq += f * f; sum += f;
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22); header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(path.join(ROOT, name), Buffer.concat([header, pcm]));
  const rms = Math.sqrt(sumSq / samples.length);
  console.log(`${name}: ${(samples.length / SR).toFixed(3)} s, ${header.length + pcm.length} B, peak ${(20 * Math.log10(target)).toFixed(2)} dBFS, RMS ${(20 * Math.log10(rms)).toFixed(2)} dBFS, DC ${(sum / samples.length).toExponential(2)}`);
}

fs.mkdirSync(ROOT, { recursive: true });
writeWav('magic-spider-alert.wav', renderAlert(), -8);
writeWav('magic-spider-pounce.wav', renderPounce(), -4.5);
writeWav('magic-spider-bite.wav', renderBite(), -3);
