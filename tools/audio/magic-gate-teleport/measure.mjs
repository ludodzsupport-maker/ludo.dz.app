// Dependency-free analysis for the Magic Mode Teleport gate cues (and the
// combined 230 ms crossfaded event). Reports peak, approximate true peak, RMS,
// DC offset, leading silence, band energy split, spectral centroid, 25 ms RMS
// envelope, and optional combined-seam continuity check.
//
// Usage:
//   node measure.mjs
//   node measure.mjs <file.wav>
//
// Prints JSON only; nothing here ships with the app.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SOUNDS_DIR = path.resolve(HERE, '../../../artifacts/ludo-dz/public/sounds');

function readWav(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`not a RIFF/WAVE file: ${file}`);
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
  if (!fmt || !data) throw new Error(`missing fmt/data chunk: ${file}`);
  if (fmt.bitsPerSample !== 16) throw new Error(`expected 16-bit PCM: ${file}`);
  const frames = Math.floor(data.length / (2 * fmt.channels));
  const chans = Array.from({ length: fmt.channels }, () => new Float64Array(frames));
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < fmt.channels; c++) {
      chans[c][i] = data.readInt16LE((i * fmt.channels + c) * 2) / 32768;
    }
  }
  const md5 = crypto.createHash('md5').update(b).digest('hex');
  return { ...fmt, frames, chans, bytes: b.length, md5 };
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
  const bandEdges = [0, 60, 200, 500, 1000, 2000, 4000, 6000, 10000, rate / 2];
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
    bands[`${bandEdges[b]}-${bandEdges[b + 1]}Hz`] = +(100 * (bandPower[b] / Math.max(total, 1e-30))).toFixed(1);
  }
  return {
    bandEnergyPercent: bands,
    energyBelow60HzPercent: +(100 * (bandPower[0] / Math.max(total, 1e-30))).toFixed(2),
    energyAbove4kHzPercent: +(100 * ((bandPower[6] + bandPower[7] + bandPower[8]) / Math.max(total, 1e-30))).toFixed(2),
    energyAbove6kHzPercent: +(100 * ((bandPower[7] + bandPower[8]) / Math.max(total, 1e-30))).toFixed(2),
    spectralCentroidHz: Math.round(centroidNum / Math.max(total, 1e-30)),
  };
}

function analyzeSignal(x, rate, meta = {}) {
  let peak = 0;
  let peakIdx = 0;
  let sumSq = 0;
  let dc = 0;
  let maxDelta = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > peak) { peak = a; peakIdx = i; }
    sumSq += x[i] * x[i];
    dc += x[i];
    if (i > 0) maxDelta = Math.max(maxDelta, Math.abs(x[i] - x[i - 1]));
  }

  let approxTruePeak = 0;
  for (let i = 0; i < x.length - 1; i++) {
    for (let s = 0; s < 4; s++) {
      const t = s / 4;
      approxTruePeak = Math.max(approxTruePeak, Math.abs(x[i] * (1 - t) + x[i + 1] * t));
    }
  }

  const win = Math.round(rate * 0.025);
  const windows = [];
  for (let start = 0; start < x.length; start += win) {
    let s = 0;
    const end = Math.min(x.length, start + win);
    for (let i = start; i < end; i++) s += x[i] * x[i];
    windows.push(+db(Math.sqrt(s / (end - start))).toFixed(1));
  }

  let lead = null;
  for (let i = 0; i < x.length; i++) {
    if (Math.abs(x[i]) > 1e-4) { lead = +(i / rate).toFixed(4); break; }
  }

  // Max sample-to-sample jump near start/end (click check).
  return {
    ...meta,
    durationSeconds: +(x.length / rate).toFixed(4),
    peakDbfs: +db(peak).toFixed(2),
    peakAtMs: Math.round((peakIdx / rate) * 1000),
    approxTruePeakDbfs: +db(approxTruePeak).toFixed(2),
    rmsDbfs: +db(Math.sqrt(sumSq / x.length)).toFixed(2),
    dcOffset: +(dc / x.length).toFixed(6),
    leadingSilenceSeconds: lead,
    firstSample: +x[0].toFixed(6),
    lastSample: +x[x.length - 1].toFixed(6),
    maxSampleDelta: +maxDelta.toFixed(5),
    rmsPer25msWindowDbfs: windows,
    ...spectrum(x, rate),
  };
}

function measureFile(file) {
  const wav = readWav(file);
  return analyzeSignal(wav.chans[0], wav.sampleRate, {
    file: path.relative(process.cwd(), file),
    bytes: wav.bytes,
    md5: wav.md5,
    sampleRate: wav.sampleRate,
    channels: wav.channels,
    bitsPerSample: wav.bitsPerSample,
  });
}

function mixCombined(swallow, teleport, offsetMs, fadeMs, swGain = 1, tpGain = 1) {
  const sr = swallow.sampleRate;
  const off = Math.round((offsetMs / 1000) * sr);
  const fade = Math.round((fadeMs / 1000) * sr);
  const total = Math.max(swallow.frames, off + teleport.frames);
  const out = new Float64Array(total);
  const sw = swallow.chans[0];
  const tp = teleport.chans[0];
  for (let i = 0; i < sw.length; i++) {
    let g = swGain;
    if (i >= off) {
      const k = Math.min(1, (i - off) / Math.max(1, fade));
      g *= 1 - k;
    }
    out[i] += sw[i] * g;
  }
  for (let i = 0; i < tp.length; i++) {
    out[off + i] += tp[i] * tpGain;
  }
  return out;
}

if (process.argv[2]) {
  console.log(JSON.stringify(measureFile(process.argv[2]), null, 2));
} else {
  const swPath = path.join(SOUNDS_DIR, 'magic-gate-swallow.wav');
  const tpPath = path.join(SOUNDS_DIR, 'magic-gate-teleport.wav');
  const sw = readWav(swPath);
  const tp = readWav(tpPath);
  const combined230 = mixCombined(sw, tp, 230, 45, 1, 1);
  const combined260 = mixCombined(sw, tp, 260, 45, 1, 1);
  console.log(JSON.stringify({
    swallow: measureFile(swPath),
    teleport: measureFile(tpPath),
    combinedAt230ms: analyzeSignal(combined230, sw.sampleRate, { offsetMs: 230, handoffFadeMs: 45 }),
    combinedAt260ms: analyzeSignal(combined260, sw.sampleRate, { offsetMs: 260, handoffFadeMs: 45 }),
  }, null, 2));
}
