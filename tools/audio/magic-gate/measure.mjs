// Dependency-free analysis for the Magic Mode gate teleport pair:
//   magic-gate-swallow.wav  (the suction into the gate)
//   magic-gate-teleport.wav (the bright zip out to the destination)
//
// Usage:
//   node measure.mjs [swallow.wav] [teleport.wav]
//
// Defaults to the two files this tool renders. Prints JSON only.
//
// Beyond the usual peak/RMS/centroid numbers, this script proves the
// "no horn / no held note" requirement numerically:
//   1. spectral flatness over time (noise is flat, a tone is peaky),
//   2. the longest run where the dominant spectral peak stays at a stable
//      frequency (a held pitch would be one long run; a sweep is many short ones),
//   3. the longest run where an autocorrelation pitch is both clear and stable,
//   4. the longest run with a clear 2f/3f harmonic series (horn-like timbre).
// It also renders the pair at the real in-game timing (teleport starts 230 ms
// after the swallow) and checks the seam for clicks / level discontinuities.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SWALLOW = path.resolve(HERE, '../../../artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav');
const DEFAULT_TELEPORT = path.resolve(HERE, '../../../artifacts/ludo-dz/public/sounds/magic-gate-teleport.wav');
const SWALLOW_FILE = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_SWALLOW;
const TELEPORT_FILE = process.argv[3] ? path.resolve(process.argv[3]) : DEFAULT_TELEPORT;
const TELEPORT_DELAY_SEC = 0.230; // SWALLOW_MS in GameBoardScreen.tsx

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

/** Average magnitude spectrum over Hann-windowed 2048-point frames. */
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

function basicStats(x, rate, bytes) {
  let peak = 0;
  let sumSq = 0;
  let dc = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > peak) peak = a;
    sumSq += x[i] * x[i];
    dc += x[i];
  }
  let approxTruePeak = 0;
  for (let i = 0; i < x.length - 1; i++) {
    for (let s = 0; s < 4; s++) {
      const t = s / 4;
      const v = Math.abs(x[i] * (1 - t) + x[i + 1] * t);
      if (v > approxTruePeak) approxTruePeak = v;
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
  return {
    bytes,
    sampleRate: rate,
    channels: 1,
    bitsPerSample: 16,
    durationSeconds: +(x.length / rate).toFixed(4),
    peakDbfs: +db(peak).toFixed(2),
    approxTruePeakDbfs: +db(approxTruePeak).toFixed(2),
    rmsDbfs: +db(Math.sqrt(sumSq / x.length)).toFixed(2),
    dcOffset: +(dc / x.length).toFixed(6),
    rmsPer25msWindowDbfs: windows,
  };
}

// 25 ms Hann frames, 1024-point FFT — shows when each part of the cue is
// actually audible (the sweep direction and the final thump/pop are visible).
function bandEnvelope(x, rate) {
  const size = 1024;
  const step = Math.round(rate * 0.025);
  const edges = [0, 200, 500, 1000, 2000, 4000, 6000, rate / 2];
  const rows = [];
  let maxLevel = -Infinity;
  for (let start = 0; start + size <= x.length; start += step) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
      re[i] = x[start + i] * w;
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

// ─── held-tone ("horn") analysis ────────────────────────────────────────────
const FFT_SIZE = 2048;
const HOP = 256;
const F_MIN = 50;
const F_MAX = 10000;

function analyseFrames(x, rate) {
  const frames = [];
  for (let start = 0; start + FFT_SIZE <= x.length; start += HOP) {
    const re = new Float64Array(FFT_SIZE);
    const im = new Float64Array(FFT_SIZE);
    for (let i = 0; i < FFT_SIZE; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1));
      re[i] = x[start + i] * w;
    }
    fft(re, im);
    const binHz = rate / FFT_SIZE;
    const kMin = Math.max(1, Math.floor(F_MIN / binHz));
    const kMax = Math.min(FFT_SIZE / 2 - 1, Math.ceil(F_MAX / binHz));
    const mags = [];
    let peakK = kMin;
    for (let k = kMin; k <= kMax; k++) {
      const m = Math.hypot(re[k], im[k]);
      mags.push(m);
      if (m > Math.hypot(re[peakK], im[peakK])) peakK = k;
    }
    const sorted = [...mags].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 1e-12;
    const peakMag = Math.hypot(re[peakK], im[peakK]);
    const prominenceDb = db(peakMag / Math.max(median, 1e-12));

    // Parabolic interpolation on log magnitude → sub-bin peak frequency.
    const l = (k) => Math.log(Math.max(Math.hypot(re[k], im[k]), 1e-12));
    const y0 = l(peakK - 1), y1 = l(peakK), y2 = l(peakK + 1);
    const denom = y0 - 2 * y1 + y2;
    const delta = denom !== 0 ? 0.5 * (y0 - y2) / denom : 0;
    const peakHz = (peakK + Math.max(-0.5, Math.min(0.5, delta))) * binHz;

    // Spectral flatness (geometric / arithmetic mean) over the same range.
    let logSum = 0;
    let linSum = 0;
    for (const m of mags) { logSum += Math.log(Math.max(m, 1e-12)); linSum += m; }
    const flatness = Math.exp(logSum / mags.length) / Math.max(linSum / mags.length, 1e-12);

    // YIN-style pitch: find the first autocorrelation zero crossing, then the
    // first strong peak after it. Searching for the global maximum directly
    // would mistake a low thump's slow decay for a high pitch (a 130 Hz sine
    // still correlates 0.7 at lag 44), so the dip is the anchor.
    const lagMin = Math.max(2, Math.round(rate / 1200));
    const lagMax = Math.min(FFT_SIZE - 2, Math.round(rate / 60));
    let energy = 0;
    for (let i = 0; i < FFT_SIZE; i++) energy += x[start + i] * x[start + i];
    const corrAt = (lag) => {
      let corr = 0;
      for (let i = 0; i + lag < FFT_SIZE; i++) corr += x[start + i] * x[start + i + lag];
      return corr / energy;
    };
    let bestLag = 0;
    let bestCorr = 0;
    if (energy > 1e-12) {
      let firstZero = -1;
      for (let lag = lagMin; lag <= lagMax; lag++) {
        if (corrAt(lag) <= 0) { firstZero = lag; break; }
      }
      const searchFrom = firstZero > 0 ? firstZero + 1 : lagMin;
      for (let lag = searchFrom; lag <= lagMax; lag++) {
        const c = corrAt(lag);
        if (c > bestCorr) { bestCorr = c; bestLag = lag; }
      }
      // A boundary maximum is an artefact of the lag window, not a real pitch.
      if (bestLag <= searchFrom || bestLag >= lagMax) { bestLag = 0; bestCorr = 0; }
    }
    let pitchHz = null;
    if (bestLag > 0 && bestCorr > 0) {
      const c0 = corrAt(bestLag - 1), c1 = corrAt(bestLag), c2 = corrAt(bestLag + 1);
      const d = c0 - 2 * c1 + c2;
      const dl = d !== 0 ? 0.5 * (c0 - c2) / d : 0;
      pitchHz = rate / (bestLag + Math.max(-0.5, Math.min(0.5, dl)));
    }

    // Harmonic series check: clear peaks near 2f and 3f of the dominant peak.
    const harm = (mult) => {
      const target = peakHz * mult;
      const k = Math.round(target / binHz);
      if (k < kMin || k > kMax) return -Infinity;
      let local = 0;
      for (let j = Math.max(kMin, k - 1); j <= Math.min(kMax, k + 1); j++) {
        local = Math.max(local, Math.hypot(re[j], im[j]));
      }
      return db(local / Math.max(median, 1e-12));
    };

    frames.push({
      atMs: Math.round((start / rate) * 1000),
      peakHz: Math.round(peakHz),
      prominenceDb: +prominenceDb.toFixed(1),
      flatness: +flatness.toFixed(3),
      pitchHz: pitchHz ? Math.round(pitchHz) : null,
      pitchClarity: +bestCorr.toFixed(3),
      harmonic2Db: +harm(2).toFixed(1),
      harmonic3Db: +harm(3).toFixed(1),
    });
  }
  return frames;
}

/** Longest run of frames whose frequency stays within `tol` (fraction) of the
 *  run's first frequency, among frames passing a gate. */
function longestStableRun(frames, freqKey, tol, gate) {
  let best = null;
  for (let i = 0; i < frames.length; i++) {
    if (!gate(frames[i])) continue;
    const f0 = frames[i][freqKey];
    if (!f0) continue;
    let j = i;
    let minF = f0;
    let maxF = f0;
    while (j < frames.length) {
      const f = frames[j][freqKey];
      if (!f || !gate(frames[j])) break;
      minF = Math.min(minF, f);
      maxF = Math.max(maxF, f);
      if (maxF / minF - 1 > tol) break;
      j++;
    }
    const runMs = (j - i) * (HOP / 44100) * 1000;
    if (!best || runMs > best.runMs) {
      best = {
        runMs: +runMs.toFixed(1),
        startMs: frames[i].atMs,
        endMs: frames[Math.max(i, j - 1)].atMs,
        freqHz: f0,
        frames: j - i,
      };
    }
  }
  return best;
}

function heldToneReport(x, rate) {
  const frames = analyseFrames(x, rate);
  const peakRun = longestStableRun(
    frames, 'peakHz', 0.025,
    (f) => f.prominenceDb >= 10,
  );
  const pitchRun = longestStableRun(
    frames, 'pitchHz', 0.03,
    (f) => f.pitchClarity >= 0.6 && f.pitchHz !== null,
  );
  const harmonicRun = longestStableRun(
    frames, 'peakHz', 0.02,
    (f) => f.harmonic2Db >= 8 && f.harmonic3Db >= 8 && f.prominenceDb >= 10,
  );
  const flatValues = frames.map((f) => f.flatness);
  const sorted = [...flatValues].sort((a, b) => a - b);
  return {
    frames: frames.length,
    hopMs: +((HOP / rate) * 1000).toFixed(2),
    windowMs: +((FFT_SIZE / rate) * 1000).toFixed(2),
    spectralFlatness: {
      median: +sorted[Math.floor(sorted.length / 2)].toFixed(3),
      min: +sorted[0].toFixed(3),
      max: +sorted[sorted.length - 1].toFixed(3),
    },
    longestStableSpectralPeak: peakRun,
    longestStableAutocorrelationPitch: pitchRun,
    longestHarmonicSeriesRun: harmonicRun,
    frameTrace: frames.filter((_, i) => i % 2 === 0),
  };
}

// ─── seam analysis: the pair at the real 230 ms offset ──────────────────────
function seamReport(swallow, teleport, rate, swallowGain = 1, teleportGain = 1) {
  const delay = Math.round(TELEPORT_DELAY_SEC * rate);
  const N = Math.max(swallow.length, delay + teleport.length);
  const mix = new Float64Array(N);
  for (let i = 0; i < swallow.length; i++) mix[i] += swallow[i] * swallowGain;
  for (let i = 0; i < teleport.length; i++) mix[delay + i] += teleport[i] * teleportGain;
  let peak = 0;
  let maxStep = 0;
  let maxStepAtMs = 0;
  for (let i = 0; i < mix.length; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
    if (i > 0) {
      const step = Math.abs(mix[i] - mix[i - 1]);
      if (step > maxStep) { maxStep = step; maxStepAtMs = Math.round((i / rate) * 1000); }
    }
  }
  // Individual peaks for comparison.
  const peakOf = (x) => Math.max(...x.map(Math.abs));
  const swallowPeak = peakOf(swallow);
  const teleportPeak = peakOf(teleport);

  // 25 ms RMS windows across the seam (200–320 ms).
  const win = Math.round(rate * 0.025);
  const windows = [];
  for (let start = 0; start < mix.length; start += win) {
    let s = 0;
    const end = Math.min(mix.length, start + win);
    for (let i = start; i < end; i++) s += mix[i] * mix[i];
    windows.push({ atMs: Math.round((start / rate) * 1000), rmsDbfs: +db(Math.sqrt(s / (end - start))).toFixed(1) });
  }
  const nearSeam = windows.filter((w) => w.atMs >= 150 && w.atMs <= 350);

  return {
    delaySec: TELEPORT_DELAY_SEC,
    mixDurationSeconds: +(mix.length / rate).toFixed(4),
    mixPeakDbfs: +db(peak).toFixed(2),
    swallowPeakDbfs: +db(swallowPeak).toFixed(2),
    teleportPeakDbfs: +db(teleportPeak).toFixed(2),
    peakSumHeadroomDb: +(db(peak) - db(swallowPeak + teleportPeak)).toFixed(2),
    maxSampleStepDbfsRelPeak: +(db(maxStep) - db(peak)).toFixed(2),
    maxSampleStepAtMs: maxStepAtMs,
    rmsWindowsAroundSeam: nearSeam,
  };
}

// ─── run ────────────────────────────────────────────────────────────────────
const swallowWav = readWav(SWALLOW_FILE);
const teleportWav = readWav(TELEPORT_FILE);
const s = swallowWav.chans[0];
const t = teleportWav.chans[0];

const report = {
  swallow: {
    file: path.relative(process.cwd(), SWALLOW_FILE),
    ...basicStats(s, swallowWav.sampleRate, swallowWav.bytes),
    ...spectrum(s, swallowWav.sampleRate),
    bandEnvelope: bandEnvelope(s, swallowWav.sampleRate),
    heldTone: heldToneReport(s, swallowWav.sampleRate),
  },
  teleport: {
    file: path.relative(process.cwd(), TELEPORT_FILE),
    ...basicStats(t, teleportWav.sampleRate, teleportWav.bytes),
    ...spectrum(t, teleportWav.sampleRate),
    bandEnvelope: bandEnvelope(t, teleportWav.sampleRate),
    heldTone: heldToneReport(t, teleportWav.sampleRate),
  },
  pair: seamReport(s, t, swallowWav.sampleRate),
  // Same pair at the real in-game gains (MAGIC_GATE_SWALLOW_LEVEL 0.34 /
  // MAGIC_GATE_TELEPORT_LEVEL 0.38 in sound-manager.ts).
  pairInGame: seamReport(s, t, swallowWav.sampleRate, 0.34, 0.38),
};
console.log(JSON.stringify(report, null, 2));
