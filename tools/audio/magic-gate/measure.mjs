// Dependency-free analysis for the Magic Mode gate cues (and any other bundled
// 16-bit PCM WAV one-shot): levels, true peak, band energy, centroid, edges
// and the "no held pitch" test.
//
// Usage (from this directory):
//   node measure.mjs ../../../artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav
//   node measure.mjs <file> [<file> ...]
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
  if (fmt.bitsPerSample !== 16 || fmt.channels !== 1) throw new Error('expected 16-bit mono PCM');
  const frames = Math.floor(data.length / 2);
  const x = new Float64Array(frames);
  for (let i = 0; i < frames; i++) x[i] = data.readInt16LE(i * 2) / 32768;
  return { ...fmt, frames, x, bytes: b.length };
}

const db = (v) => 20 * Math.log10(Math.max(v, 1e-12));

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
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

/** Power spectrum (Hann-windowed, zero-padded to nfft) of x[start..start+len). */
function powerSpectrum(x, start, len, nfft) {
  const re = new Float64Array(nfft);
  const im = new Float64Array(nfft);
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (len - 1));
    re[i] = (idx >= 0 && idx < x.length ? x[idx] : 0) * w;
  }
  fft(re, im);
  const half = nfft / 2;
  const p = new Float64Array(half + 1);
  for (let k = 0; k <= half; k++) p[k] = re[k] * re[k] + im[k] * im[k];
  return p;
}

// Band split (Hz) used everywhere in this folder so numbers are comparable.
const BANDS = [[0, 200], [200, 500], [500, 1000], [1000, 2000], [2000, 4000], [4000, 6000], [6000, 8000], [8000, 1e9]];

function bandPercent(x, sr) {
  const nfft = 1 << 16; // whole-file spectrum (~0.34 Hz bins)
  const p = powerSpectrum(x, 0, x.length, nfft);
  const binHz = sr / nfft;
  const total = p.reduce((a, v) => a + v, 0) || 1;
  const out = {};
  for (const [lo, hi] of BANDS) {
    let e = 0;
    for (let k = 0; k < p.length; k++) {
      const f = k * binHz;
      if (f >= lo && f < hi) e += p[k];
    }
    out[`${lo}-${hi >= 1e9 ? sr / 2 : hi}Hz`] = +(100 * e / total).toFixed(2);
  }
  let num = 0;
  for (let k = 0; k < p.length; k++) num += k * binHz * p[k];
  return { bands: out, centroidHz: Math.round(num / total), above8kPercent: +(100 * sum8k(p, binHz) / total).toFixed(2) };
}

function sum8k(p, binHz) {
  let e = 0;
  for (let k = 0; k < p.length; k++) if (k * binHz >= 8000) e += p[k];
  return e;
}

// 4x true-peak estimate: windowed-sinc interpolation of the sample stream.
function truePeak(x) {
  const R = 4, taps = 32, M = taps / 2;
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    peak = Math.max(peak, Math.abs(x[i]));
    for (let ph = 1; ph < R; ph++) {
      let acc = 0;
      for (let k = -M + 1; k <= M; k++) {
        const j = i + k;
        if (j < 0 || j >= x.length) continue;
        const t = k - ph / R;
        const s = Math.abs(t) < 1e-9 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
        const w = 0.5 + 0.5 * Math.cos((Math.PI * t) / M);
        acc += x[j] * s * w;
      }
      peak = Math.max(peak, Math.abs(acc));
    }
  }
  return peak;
}

/**
 * "Held pitch" test — the check behind "no stable pitch held longer than
 * about 50 ms". A hold is a run of consecutive analysis frames whose pitch stays
 * within ±3 % (≈ ±52 cents) of where the run started, while the frame is audible
 * (within 30 dB of the loudest frame). A run of n frames of hop h, analysed with
 * window w, is a hold of (n-1)·h + w milliseconds.
 *
 * Two independent trackers, both reported:
 *   • autocorr — normalised autocorrelation over 30 ms (best lag 40–1000 Hz);
 *     a frame counts only when periodicity ≥ 0.85, i.e. when it really sounds
 *     like a pitched tone. This is the one a horn/sine would fail.
 *   • spectral — dominant spectral peak (80–6000 Hz, parabolic-interpolated) of
 *     a 25 ms Hann window; counts every audible frame, periodic or not, so an
 *     inharmonic (FM) component that is steady for a while is caught too.
 * A violation is any hold longer than HOLD_LIMIT_MS (60 ms: the 50 ms brief plus
 * one analysis window of tolerance).
 */
const HOLD_LIMIT_MS = 60;

function trackPitch(x, sr, mode) {
  const winMs = mode === 'autocorr' ? 30 : 25;
  const hopMs = 2.5;
  const win = Math.round((winMs / 1000) * sr);
  const hop = Math.max(1, Math.round((hopMs / 1000) * sr));
  const frames = [];
  const nfft = 4096;
  const lagMin = Math.floor(sr / 1000), lagMax = Math.ceil(sr / 40);
  for (let s = 0; s + win <= x.length; s += hop) {
    let e = 0;
    for (let i = 0; i < win; i++) e += x[s + i] * x[s + i];
    const rms = Math.sqrt(e / win);
    if (mode === 'autocorr') {
      let best = 0, bestLag = 0;
      const r = new Float64Array(lagMax + 2);
      for (let lag = lagMin; lag <= lagMax; lag++) {
        let xy = 0, yy = 0, xx = 0;
        for (let i = 0; i + lag < win; i++) {
          const a = x[s + i], b = x[s + i + lag];
          xy += a * b; xx += a * a; yy += b * b;
        }
        r[lag] = xy / Math.sqrt(xx * yy + 1e-30);
        if (r[lag] > best) { best = r[lag]; bestLag = lag; }
      }
      // Use the first strong peak to avoid octave errors on the true period.
      let lag = bestLag;
      for (let l = lagMin + 1; l < lagMax; l++) {
        if (r[l] >= 0.9 * best && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { lag = l; break; }
      }
      const a = r[lag - 1] || 0, b = r[lag], c = r[lag + 1] || 0;
      const off = (0.5 * (a - c)) / (a - 2 * b + c || 1e-30);
      frames.push({ rms, periodic: b, f: sr / (lag + off), voiced: b >= 0.85 });
    } else {
      const p = powerSpectrum(x, s, win, nfft);
      const lo = Math.ceil((80 * nfft) / sr), hi = Math.floor((6000 * nfft) / sr);
      let k = lo;
      for (let j = lo; j <= hi; j++) if (p[j] > p[k]) k = j;
      const a = p[k - 1] || 1e-30, b = p[k], c = p[k + 1] || 1e-30;
      const off = (0.5 * (a - c)) / (a - 2 * b + c || 1e-30);
      frames.push({ rms, periodic: 0, f: ((k + off) * sr) / nfft, voiced: true });
    }
  }
  const peakRms = Math.max(...frames.map((f) => f.rms));
  const audible = frames.map((f) => f.rms >= peakRms * 10 ** (-30 / 20) && f.voiced);
  let longest = 0, longestAt = 0, violations = 0, heldFrames = 0;
  const audibleFrames = audible.filter(Boolean).length;
  for (let i = 0; i < frames.length; i++) {
    if (!audible[i]) continue;
    const f0 = frames[i].f;
    let j = i + 1;
    while (j < frames.length && audible[j] && Math.abs(frames[j].f / f0 - 1) <= 0.03) j++;
    const len = j - i;
    const ms = (len - 1) * hopMs + winMs;
    if (ms > longest) { longest = ms; longestAt = Math.round(i * hopMs); }
    if (ms > HOLD_LIMIT_MS) { violations++; heldFrames += len; }
    i = j - 1;
  }
  return {
    longestHoldMs: +longest.toFixed(1),
    longestHoldStartMs: longestAt,
    holdsOverLimit: violations,
    shareOfAudibleInHoldsOverLimitPercent: audibleFrames ? +(100 * heldFrames / audibleFrames).toFixed(1) : 0,
    audibleFramesMs: +(audibleFrames * hopMs).toFixed(0),
  };
}

function heldPitch(x, sr) {
  return { autocorr: trackPitch(x, sr, 'autocorr'), spectral: trackPitch(x, sr, 'spectral'), limitMs: HOLD_LIMIT_MS };
}

/** Edge + click checks: how hard the file starts and stops, in samples. */
function edges(x, sr) {
  const ms3 = Math.round(0.003 * sr);
  const steps = [];
  for (let i = 1; i < x.length; i++) steps.push(Math.abs(x[i] - x[i - 1]));
  const sorted = [...steps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 1e-9;
  let maxStepHead = 0, maxStepTail = 0;
  for (let i = 1; i < ms3; i++) maxStepHead = Math.max(maxStepHead, Math.abs(x[i] - x[i - 1]));
  for (let i = x.length - ms3; i < x.length; i++) maxStepTail = Math.max(maxStepTail, Math.abs(x[i] - x[i - 1]));
  return {
    firstSample: +x[0].toExponential(3),
    lastSample: +x[x.length - 1].toExponential(3),
    maxStepFirst3msDbfs: +db(maxStepHead).toFixed(1),
    maxStepLast3msDbfs: +db(maxStepTail).toFixed(1),
    medianStepDbfs: +db(median).toFixed(1),
  };
}

function analyse(file) {
  const w = readWav(file);
  const x = w.x;
  const sr = w.sampleRate;
  let peak = 0, sumSq = 0, sum = 0, clipped = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    peak = Math.max(peak, a);
    sumSq += x[i] * x[i];
    sum += x[i];
    if (a >= 0.9999) clipped++;
  }
  // Active RMS: frames above -50 dB of the peak (ignores the silent tail).
  const frame = Math.round(0.01 * sr);
  let aSq = 0, aN = 0;
  for (let s = 0; s + frame <= x.length; s += frame) {
    let e = 0;
    for (let i = 0; i < frame; i++) e += x[s + i] * x[s + i];
    const r = Math.sqrt(e / frame);
    if (r >= peak * 10 ** (-50 / 20)) { aSq += e; aN += frame; }
  }
  const activeRms = aN ? Math.sqrt(aSq / aN) : 0;
  const bands = bandPercent(x, sr);
  const hp = heldPitch(x, sr);
  return {
    file,
    format: { sampleRate: sr, channels: w.channels, bits: w.bitsPerSample, bytes: w.bytes },
    durationSeconds: +(x.length / sr).toFixed(4),
    peakDbfs: +db(peak).toFixed(2),
    truePeakDbfs: +db(truePeak(x)).toFixed(2),
    clippedSamples: clipped,
    rmsDbfs: +db(Math.sqrt(sumSq / x.length)).toFixed(2),
    activeRmsDbfs: +db(activeRms).toFixed(2),
    crestFactorDb: +db(peak / (Math.sqrt(sumSq / x.length) || 1e-9)).toFixed(1),
    dcOffset: +(sum / x.length).toExponential(2),
    edges: edges(x, sr),
    spectralCentroidHz: bands.centroidHz,
    energyAbove8kHzPercent: bands.above8kPercent,
    bandEnergyPercent: bands.bands,
    heldPitch: hp,
  };
}

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('usage: node measure.mjs <file.wav> [more.wav ...]');
  process.exit(2);
}
const results = files.map(analyse);
console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
