// Dependency-free analysis for the Flag paint-splat cue (and any other bundled
// 16-bit PCM WAV one-shot): peak / RMS / envelope / band energy / centroid.
//
// Usage:
//   node measure.mjs ../../../artifacts/ludo-dz/public/sounds/flag-paint-splat.wav
//   node measure.mjs ../../../artifacts/ludo-dz/public/sounds/pop-d.wav
//
// Prints JSON only; nothing here ships with the app.
import fs from 'node:fs';

function readWav(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('not a RIFF/WAVE file');
  }
  let off = 12;
  let fmt = null;
  let data = null;
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4);
    const size = b.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === 'fmt ') {
      fmt = {
        format: b.readUInt16LE(body),
        channels: b.readUInt16LE(body + 2),
        sampleRate: b.readUInt32LE(body + 4),
        bitsPerSample: b.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      data = b.subarray(body, body + Math.min(size, b.length - body));
    }
    off = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('missing fmt/data chunk');
  if (fmt.bitsPerSample !== 16) throw new Error('expected 16-bit PCM');
  const frames = Math.floor(data.length / (2 * fmt.channels));
  const chans = Array.from({ length: fmt.channels }, () => new Float64Array(frames));
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < fmt.channels; c++) {
      chans[c][i] = data.readInt16LE((i * fmt.channels + c) * 2) / 32768;
    }
  }
  return { ...fmt, frames, chans, bytes: b.length };
}

const db = (x) => 20 * Math.log10(Math.max(x, 1e-12));

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

// Average magnitude spectrum over Hann-windowed 2048-point frames.
function spectrum(x, rate) {
  const size = 2048;
  const bins = size / 2;
  const acc = new Float64Array(bins);
  let frames = 0;
  for (let start = 0; start + size <= x.length; start += size / 2) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
      re[i] = x[start + i] * w;
    }
    fft(re, im);
    for (let k = 0; k < bins; k++) acc[k] += Math.hypot(re[k], im[k]);
    frames++;
  }
  if (!frames) return null;
  for (let k = 0; k < bins; k++) acc[k] /= frames;
  const bandEdges = [0, 200, 500, 1000, 2000, 4000, 6000, 10000, rate / 2];
  const bands = {};
  let total = 0;
  let centroidNum = 0;
  const bandPower = new Float64Array(bandEdges.length - 1);
  for (let k = 1; k < bins; k++) {
    const f = (k * rate) / size;
    const p = acc[k] * acc[k];
    total += p;
    centroidNum += f * p;
    for (let b = 0; b < bandEdges.length - 1; b++) {
      if (f >= bandEdges[b] && f < bandEdges[b + 1]) { bandPower[b] += p; break; }
    }
  }
  for (let b = 0; b < bandEdges.length - 1; b++) {
    const label = `${bandEdges[b]}-${bandEdges[b + 1]}Hz`;
    bands[label] = +(100 * (bandPower[b] / Math.max(total, 1e-30))).toFixed(1);
  }
  return {
    bandEnergyPercent: bands,
    energyAbove6kHzPercent: +(
      100 * ((bandPower[6] ?? 0) + (bandPower[7] ?? 0)) / Math.max(total, 1e-30)
    ).toFixed(2),
    spectralCentroidHz: Math.round(centroidNum / Math.max(total, 1e-30)),
  };
}

// Band envelope over time (25 ms Hann frames, 1024-point FFT) — shows when
// each part of the cue (impact / squelch / tail) is actually audible.
function bandEnvelope(x, rate) {
  const size = 1024;
  const step = Math.round(rate * 0.025);
  const edges = [0, 200, 500, 1000, 2000, 4000, 6000, rate / 2];
  const rows = [];
  let maxLevel = -Infinity;
  for (let start = 0; start + size <= x.length || (start < x.length && start === 0); start += step) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
      re[i] = (x[start + i] ?? 0) * w;
    }
    fft(re, im);
    const bandPower = new Float64Array(edges.length - 1);
    let total = 0;
    for (let k = 1; k < size / 2; k++) {
      const f = (k * rate) / size;
      const p = re[k] * re[k] + im[k] * im[k];
      total += p;
      for (let b = 0; b < edges.length - 1; b++) {
        if (f >= edges[b] && f < edges[b + 1]) { bandPower[b] += p; break; }
      }
    }
    const level = 10 * Math.log10(Math.max(total, 1e-20));
    maxLevel = Math.max(maxLevel, level);
    rows.push({ atMs: Math.round((start / rate) * 1000), levelDb: level, bandPower });
  }
  return rows.map((r) => {
    const out = { atMs: r.atMs, levelDbRelPeak: +(r.levelDb - maxLevel).toFixed(1) };
    const sum = Array.from(r.bandPower).reduce((a, b) => a + b, 0) || 1;
    out.bands = {};
    for (let b = 0; b < edges.length - 1; b++) {
      out.bands[`${edges[b]}-${edges[b + 1]}Hz`] = +(100 * (r.bandPower[b] / sum)).toFixed(0);
    }
    return out;
  });
}

const file = process.argv[2];
if (!file) throw new Error('Usage: node measure.mjs <file.wav>');
const wav = readWav(file);
const x = wav.chans[0];

let peak = 0;
let sumSq = 0;
let dc = 0;
for (let i = 0; i < x.length; i++) {
  const a = Math.abs(x[i]);
  if (a > peak) peak = a;
  sumSq += x[i] * x[i];
  dc += x[i];
}

// 4x linear-interpolated peak (approximate true peak; real inter-sample peaks
// sit at or slightly above this).
let approxTruePeak = 0;
for (let i = 0; i < x.length - 1; i++) {
  for (let s = 0; s < 4; s++) {
    const t = s / 4;
    const v = Math.abs(x[i] * (1 - t) + x[i + 1] * t);
    if (v > approxTruePeak) approxTruePeak = v;
  }
}

// 25 ms RMS windows — shows where the energy actually sits in time.
const win = Math.round(wav.sampleRate * 0.025);
const windows = [];
for (let start = 0; start < x.length; start += win) {
  let s = 0;
  const end = Math.min(x.length, start + win);
  for (let i = start; i < end; i++) s += x[i] * x[i];
  windows.push(+db(Math.sqrt(s / (end - start))).toFixed(1));
}

// Time until the cue decays 40 dB below its peak (per 10 ms window).
let decayTo40 = null;
const peakWindow = Math.max(...windows);
windows.forEach((v, idx) => {
  if (decayTo40 === null && idx > 0 && v <= peakWindow - 40) decayTo40 = +((idx + 1) * 0.025).toFixed(3);
});

const lead = (() => {
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > 1e-4) return +(i / wav.sampleRate).toFixed(4);
  return null;
})();

console.log(JSON.stringify({
  file,
  bytes: wav.bytes,
  sampleRate: wav.sampleRate,
  channels: wav.channels,
  bitsPerSample: wav.bitsPerSample,
  durationSeconds: +(wav.frames / wav.sampleRate).toFixed(4),
  peakDbfs: +db(peak).toFixed(2),
  approxTruePeakDbfs: +db(approxTruePeak).toFixed(2),
  rmsDbfs: +db(Math.sqrt(sumSq / x.length)).toFixed(2),
  dcOffset: +(dc / x.length).toFixed(6),
  leadingSilenceSeconds: lead,
  rmsPer25msWindowDbfs: windows,
  decays40dBBelowPeakAtSeconds: decayTo40,
  ...spectrum(x, wav.sampleRate),
  bandEnvelope: bandEnvelope(x, wav.sampleRate),
}, null, 2));
