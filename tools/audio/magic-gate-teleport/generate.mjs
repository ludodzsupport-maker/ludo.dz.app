// Deterministic, dependency-free offline renderer for the Magic Mode Teleport
// gate sound effects:
//   1. magic-gate-swallow.wav  — deep, dark, smooth "black hole swallowing" pull
//      (300 ms, main inward collapse at 230 ms = SWALLOW_MS).
//   2. magic-gate-teleport.wav — matching cosmic whoosh/shimmer + soft arrival
//      (480 ms, tracks GateArrivalFX 460 ms / pawn-tp-arrive 330 ms).
//
// Usage (from this directory):
//   node generate.mjs
//
// Writes:
//   ../../../artifacts/ludo-dz/public/sounds/magic-gate-swallow.wav
//   ../../../artifacts/ludo-dz/public/sounds/magic-gate-teleport.wav
// (mono, 44.1 kHz, 16-bit PCM, peak -3.0 dBFS — matching pop-d.wav, pop-z.wav,
// and flag-paint-splat.wav for sample-exact zero-delay decode on mobile).
//
// The app never runs this script: it only fetches the rendered .wav files when
// Magic Mode is active with the Teleport gate enabled. Edit PARAMS to retune.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SOUNDS_DIR = path.resolve(HERE, '../../../artifacts/ludo-dz/public/sounds');
const OUT_SWALLOW = path.join(SOUNDS_DIR, 'magic-gate-swallow.wav');
const OUT_TELEPORT = path.join(SOUNDS_DIR, 'magic-gate-teleport.wav');

// ─── TUNING ─────────────────────────────────────────────────────────────────
// Both cues share the same D cosmic harmonic family (D2 73.42, D3 146.83,
// A3 220.00, D4 293.66, A4 440.00, D5 587.33, E5 659.25, A5 880.00,
// D6 1174.66 Hz) so they belong to one sonic world and weld into one
// continuous event across the 230 ms swallow → arrival handoff (45 ms
// crossfade in sound-manager.ts).
//
// Spectral balance is deliberately shaped for BOTH headphones and mid-range
// phone speakers: sub-60 Hz boom is rolled off, while dark weight is anchored
// in 100–450 Hz (with warm upper partials for missing-fundamental depth on
// small speakers) and highs above 4 kHz are gently rolled off so there is no
// harshness or hiss.
const PARAMS = {
  sampleRate: 44100,
  peakDbfs: -3.0,

  swallow: {
    seed: 202612171,
    durationSec: 0.30,       // matches GateSwallowFX 300 ms; main pull ends at 230 ms
    highpassHz: 72,          // keeps deep weight without muddy sub-60 Hz boom
    lowpassHz: 2300,         // dark, velvety ceiling — zero sharp highs
    fadeInMs: 11,            // silky onset: zero click, won't clash with the final hop step
    fadeOutMs: 24,           // clean zero ending on the bridging tail

    // 1. Gravity-well core: descending, inward-accelerating dark pitch plunge.
    core: {
      level: 0.56,
      startHz: 260.0,        // dark C4 area → accelerates down into D2/F2 range
      collapseHz: 96.0,
      tailHz: 84.0,
      collapseSec: 0.24,
      octaveMix: 0.62,       // warm 2x partial gives deep, weighty pitch on phone speakers
      fifthMix: 0.24,        // subtle 1.5x dark hollow gravity resonance
      satDrive: 1.24,        // gentle velvet warmth, zero harsh buzz
      floorAtStart: 0.22,    // gently audible immediately so there is no sluggish lag
      peakAtSec: 0.168,      // reverse-swell suction peak just before collapse
      pinchAtSec: 0.232,     // matches SWALLOW_MS = 230 ms
      pinchLevel: 0.44,      // warm residual level entering the 230→300 ms bridging tail
    },

    // 2. Low grounding floor underneath the late collapse (kept restrained: no boom).
    sub: {
      level: 0.14,
      startHz: 146.83,       // D3 → D2
      endHz: 73.42,
      peakAtSec: 0.175,
      pinchAtSec: 0.236,
      pinchLevel: 0.32,
    },

    // 3. Inward suction vortex: reverse-enveloped pink noise through closing filters.
    vortex: {
      level: 1.55,           // normalized pink noise (RMS ~0.35), clearly audible suction
      bpStartHz: 1550,       // closes downward like air pulled into a shrinking throat
      bpEndHz: 270,
      bpQ: 1.25,             // smooth velvet suction, no narrow whistling peak
      midBpMix: 0.72,        // lower body suction band for phone-speaker clarity
      midBpStartHz: 760,
      midBpEndHz: 190,
      midBpQ: 0.95,
      lpMix: 0.32,
      lpStartHz: 1850,
      lpEndHz: 340,
      lpQ: 0.72,
      sweepSec: 0.245,
      spinStartHz: 13,       // subtle accelerating spiral modulation (angular momentum)
      spinEndHz: 29,
      spinDepth: 0.12,
      floorAtStart: 0.20,
      peakAtSec: 0.162,
      pinchAtSec: 0.232,
      pinchLevel: 0.32,
    },

    // 4. Soft dark descending spiral whisper (links to the converging violet shards
    //    and seeds the D-A harmonic world that the teleport cue blooms out of).
    whisper: {
      startSec: 0.008,
      endSec: 0.245,
      peakAtSec: 0.140,
      voices: [
        { startHz: 587.33, endHz: 245.0, level: 0.14 },  // D5 → B3
        { startHz: 880.00, endHz: 367.0, level: 0.085 }, // A5 → F#4
      ],
    },
  },

  teleport: {
    seed: 202612172,
    durationSec: 0.48,       // matches GateArrivalFX 460 ms + gentle fade to silence
    highpassHz: 76,          // clean, agile low end — opens up above the swallow
    lowpassHz: 2900,         // silky cosmic air ceiling — keeps 2–4 kHz smooth, zero hiss
    fadeInMs: 8,             // immediate onset at the 230 ms seam, no click
    fadeOutMs: 42,           // velvety decay to exact zero

    // 1. Warp release — launches smoothly upward out of swallow's collapsed pitch.
    warp: {
      level: 0.44,
      startHz: 146.83,       // D3 — picks right up from swallow's collapse
      endHz: 440.00,         // A4 — sweeping smoothly upward through space
      octaveDownMix: 0.30,   // D2/G2 → D3 subtle warmth underneath
      fifthMix: 0.42,        // A3 → E5 open cosmic lift
      sweepSec: 0.125,
      floorAtStart: 0.46,    // immediate smooth pickup across the 230 ms crossfade
      peakAtSec: 0.084,      // aligns with pawn-tp-arrive pop-in (~73 ms)
      decaySec: 0.16,
    },

    // 2. Smooth cosmic whoosh — opens outward on emergence, softly exhales.
    whoosh: {
      level: 1.18,
      openSec: 0.115,
      exhaleSec: 0.34,
      bpStartHz: 340,
      bpPeakHz: 1420,
      bpEndHz: 520,
      bpQ: 1.15,
      airMix: 0.28,
      airStartHz: 620,
      airPeakHz: 2100,
      airEndHz: 840,
      airQ: 1.55,
      floorAtStart: 0.38,
      peakAtSec: 0.098,
    },

    // 3. Velvety cosmic shimmer halo (open D5 + add9 pure sine partials, all
    //    <= 1319 Hz with gentle detuned pairs — glassy and smooth, never shrill).
    shimmer: {
      level: 1.05,
      pitchFloatFrom: 0.978, // gentle settle into pitch (materializing into phase)
      partials: [
        { startSec: 0.018, freq: 293.66, detune: 0.0,    level: 0.16, riseSec: 0.050, decaySec: 0.31 },
        { startSec: 0.028, freq: 440.00, detune: 0.0,    level: 0.17, riseSec: 0.055, decaySec: 0.33 },
        { startSec: 0.036, freq: 587.33, detune: 0.0034, level: 0.24, riseSec: 0.058, decaySec: 0.34 },
        { startSec: 0.046, freq: 659.25, detune: 0.0,    level: 0.12, riseSec: 0.062, decaySec: 0.31 },
        { startSec: 0.044, freq: 880.00, detune: 0.0032, level: 0.18, riseSec: 0.060, decaySec: 0.32 },
        { startSec: 0.058, freq: 1174.66, detune: 0.0028, level: 0.09, riseSec: 0.062, decaySec: 0.27 },
        { startSec: 0.070, freq: 1318.51, detune: 0.0,   level: 0.035, riseSec: 0.065, decaySec: 0.23 },
      ],
    },

    // 4. Soft arrival resolve — cushioned settling onto D3 (146.83 Hz) + D4,
    //    matching pawn-tp-arrive overshoot/squash (145–211 ms) and ground ripple.
    arrival: {
      startSec: 0.105,
      attackSec: 0.042,      // cushioned bloom, not a sharp knock/thud
      decaySec: 0.22,
      startHz: 220.00,       // A3 → D3 gentle resolving fifth
      endHz: 146.83,         // D3 home tonic
      glideSec: 0.125,
      level: 0.44,
      octaveMix: 0.30,       // warm D4 touch so the landing reads on phone speakers
      subLevel: 0.10,        // delicate D2 grounding cushion
      subStartHz: 88.0,
      subEndHz: 73.42,
      cushionNoiseLevel: 0.20,
      cushionLpHz: 660,
      cushionDecaySec: 0.10,
    },
  },
};

// ─── DSP helpers ────────────────────────────────────────────────────────────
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

/**
 * Paul Kellet pink noise filter scaled to ~0.35 RMS (so noise levels sit on an
 * intuitive scale alongside unit-amplitude sine oscillators at 0.707 RMS).
 */
function createPinkNoise(seed) {
  const rand = mulberry32(seed);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return () => {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    const out = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.28;
    b6 = w * 0.115926;
    return out;
  };
}

/**
 * Cytomic zero-delay-feedback State Variable Filter (unconditionally stable
 * and click-free under per-sample frequency modulation). `bp` is scaled by `k`
 * for constant 0 dB peak gain regardless of Q.
 */
class Svf {
  constructor() {
    this.ic1eq = 0;
    this.ic2eq = 0;
  }
  step(x, cutoffHz, q, rate) {
    const fc = Math.max(20, Math.min(cutoffHz, rate * 0.45));
    const g = Math.tan((Math.PI * fc) / rate);
    const k = 1 / Math.max(0.25, q);
    const a1 = 1 / (1 + g * (g + k));
    const a2 = g * a1;
    const a3 = g * a2;
    const v3 = x - this.ic2eq;
    const v1 = a1 * this.ic1eq + a2 * v3;
    const v2 = this.ic2eq + a2 * this.ic1eq + a3 * v3;
    this.ic1eq = 2 * v1 - this.ic1eq;
    this.ic2eq = 2 * v2 - this.ic2eq;
    return {
      lp: v2,
      bp: k * v1,
      hp: x - k * v1 - v2,
    };
  }
}

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const smooth = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, t) => a + (b - a) * t;
const expLerp = (a, b, t) => a * (b / a) ** clamp(t, 0, 1);

/** Smooth rising-to-peak, inward-pinch, and soft exponential bridging tail. */
function suctionEnv(t, peakAt, pinchAt, pinchLevel, duration, riseExp = 1.25, floorAtStart = 0) {
  if (t < 0 || t >= duration) return 0;
  if (t <= peakAt) {
    return floorAtStart + (1 - floorAtStart) * (smooth(t / peakAt) ** riseExp);
  }
  if (t <= pinchAt) {
    const u = (t - peakAt) / Math.max(1e-6, pinchAt - peakAt);
    return lerp(1.0, pinchLevel, smooth(u));
  }
  const rem = Math.max(1e-6, duration - pinchAt);
  const u = (t - pinchAt) / rem;
  return pinchLevel * Math.exp(-3.2 * u) * (1 - smooth(clamp((u - 0.65) / 0.35, 0, 1)));
}

/** Smooth rise to 1, then exponential release. */
function swellDecay(t, riseSec, decaySec, expRate = 4.6) {
  if (t < 0) return 0;
  if (t < riseSec) return smooth(t / riseSec);
  const k = (t - riseSec) / Math.max(1e-6, decaySec);
  return Math.exp(-expRate * k);
}

// ─── Render 1: magic-gate-swallow.wav ───────────────────────────────────────
function renderSwallow() {
  const SR = PARAMS.sampleRate;
  const P = PARAMS.swallow;
  const N = Math.round(SR * P.durationSec);
  const mix = new Float64Array(N);

  const pink = createPinkNoise(P.seed);
  const vortexBp = new Svf();
  const vortexMidBp = new Svf();
  const vortexLp = new Svf();

  let corePhase = 0;
  let subPhase = 0;
  let spinPhase = 0;
  const whisperPhases = P.whisper.voices.map(() => 0);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let s = 0;

    // 1. Gravity-well core (descending curved plunge + darkening octave + fifth)
    {
      const c = P.core;
      let f0;
      if (t <= c.collapseSec) {
        const u = t / c.collapseSec;
        const curve = 0.25 * u + 0.75 * u * u; // accelerates inward
        f0 = expLerp(c.startHz, c.collapseHz, curve);
      } else {
        const u = (t - c.collapseSec) / Math.max(1e-6, P.durationSec - c.collapseSec);
        f0 = expLerp(c.collapseHz, c.tailHz, smooth(u));
      }
      corePhase += (2 * Math.PI * f0) / SR;

      const env = suctionEnv(t, c.peakAtSec, c.pinchAtSec, c.pinchLevel, P.durationSec, 1.2, c.floorAtStart);
      // Octave darkens slightly ahead of the fundamental for an inward-closing feel.
      const octEnv = suctionEnv(t, c.peakAtSec - 0.022, c.pinchAtSec - 0.015, c.pinchLevel * 0.45, P.durationSec, 1.0, c.floorAtStart * 1.15);
      const raw = Math.sin(corePhase) * env
        + Math.sin(corePhase * 2.0) * c.octaveMix * octEnv
        + Math.sin(corePhase * 1.5) * c.fifthMix * env;
      const warm = Math.tanh(raw * c.satDrive) / Math.tanh(c.satDrive);
      s += warm * c.level;
    }

    // 2. Low grounding sub-floor under the late plunge
    {
      const b = P.sub;
      const u = clamp(t / P.durationSec, 0, 1);
      const f = expLerp(b.startHz, b.endHz, u ** 1.3);
      subPhase += (2 * Math.PI * f) / SR;
      const env = suctionEnv(t, b.peakAtSec, b.pinchAtSec, b.pinchLevel, P.durationSec, 1.5, 0.12);
      s += Math.sin(subPhase) * env * b.level;
    }

    // 3. Inward suction vortex (closing dual-bandpass + lowpass pink noise, gentle spin)
    {
      const v = P.vortex;
      const u = clamp(t / v.sweepSec, 0, 1);
      const curve = u ** 1.2;
      const bpF = expLerp(v.bpStartHz, v.bpEndHz, curve);
      const midF = expLerp(v.midBpStartHz, v.midBpEndHz, curve);
      const lpF = expLerp(v.lpStartHz, v.lpEndHz, curve);
      const spinF = lerp(v.spinStartHz, v.spinEndHz, u);
      spinPhase += (2 * Math.PI * spinF) / SR;
      const spinMod = 1 + v.spinDepth * Math.sin(spinPhase);
      const n = pink();
      const filtered = vortexBp.step(n, bpF, v.bpQ, SR).bp
        + vortexMidBp.step(n, midF, v.midBpQ, SR).bp * v.midBpMix
        + vortexLp.step(n, lpF, v.lpQ, SR).lp * v.lpMix;
      const env = suctionEnv(t, v.peakAtSec, v.pinchAtSec, v.pinchLevel, P.durationSec, 1.25, v.floorAtStart);
      s += filtered * spinMod * env * v.level;
    }

    // 4. Soft dark spiral whisper (falling D/A partials)
    {
      const w = P.whisper;
      if (t >= w.startSec && t <= w.endSec) {
        const u = (t - w.startSec) / (w.endSec - w.startSec);
        const relPeak = (w.peakAtSec - w.startSec) / (w.endSec - w.startSec);
        const env = u <= relPeak
          ? 0.25 + 0.75 * (smooth(u / relPeak) ** 1.1)
          : (1 - smooth((u - relPeak) / (1 - relPeak))) ** 1.25;
        for (let k = 0; k < w.voices.length; k++) {
          const voice = w.voices[k];
          const f = expLerp(voice.startHz, voice.endHz, u ** 1.25);
          whisperPhases[k] += (2 * Math.PI * f) / SR;
          s += Math.sin(whisperPhases[k]) * env * voice.level;
        }
      }
    }

    mix[i] = s;
  }

  return masterAndEncode(mix, SR, P.highpassHz, P.lowpassHz, P.fadeInMs, P.fadeOutMs, PARAMS.peakDbfs);
}

// ─── Render 2: magic-gate-teleport.wav ──────────────────────────────────────
function renderTeleport() {
  const SR = PARAMS.sampleRate;
  const P = PARAMS.teleport;
  const N = Math.round(SR * P.durationSec);
  const mix = new Float64Array(N);

  const pinkWhoosh = createPinkNoise(P.seed);
  const pinkCushion = createPinkNoise(P.seed + 7919);
  const whooshBp = new Svf();
  const airBp = new Svf();
  const cushionLp = new Svf();

  let warpPhase = 0;
  let arrivalPhase = 0;
  let arrivalSubPhase = 0;
  const shimmerPhasesA = P.shimmer.partials.map(() => 0);
  const shimmerPhasesB = P.shimmer.partials.map((_, idx) => idx * 0.9); // decorrelated start phase

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let s = 0;

    // 1. Warp release — rises smoothly out of the swallow's dark collapse
    {
      const w = P.warp;
      const u = clamp(t / w.sweepSec, 0, 1);
      const easeOut = 1 - (1 - u) ** 2.2;
      const f = expLerp(w.startHz, w.endHz, easeOut);
      warpPhase += (2 * Math.PI * f) / SR;
      const env = t <= w.peakAtSec
        ? w.floorAtStart + (1 - w.floorAtStart) * (smooth(t / w.peakAtSec) ** 0.8)
        : Math.exp(-4.4 * ((t - w.peakAtSec) / w.decaySec));
      const tone = Math.sin(warpPhase)
        + Math.sin(warpPhase * 0.5) * w.octaveDownMix
        + Math.sin(warpPhase * 1.5) * w.fifthMix;
      s += tone * env * w.level;
    }

    // 2. Smooth cosmic whoosh — opens outward on emergence, exhales to silence
    {
      const wh = P.whoosh;
      const n = pinkWhoosh();
      let bpF, airF;
      if (t <= wh.openSec) {
        const u = t / wh.openSec;
        const easeOut = 1 - (1 - u) ** 2.0;
        bpF = expLerp(wh.bpStartHz, wh.bpPeakHz, easeOut);
        airF = expLerp(wh.airStartHz, wh.airPeakHz, easeOut);
      } else {
        const u = clamp((t - wh.openSec) / wh.exhaleSec, 0, 1);
        bpF = expLerp(wh.bpPeakHz, wh.bpEndHz, smooth(u));
        airF = expLerp(wh.airPeakHz, wh.airEndHz, smooth(u));
      }
      const env = t <= wh.peakAtSec
        ? wh.floorAtStart + (1 - wh.floorAtStart) * (smooth(t / wh.peakAtSec) ** 0.85)
        : Math.exp(-4.2 * ((t - wh.peakAtSec) / wh.exhaleSec));
      const body = whooshBp.step(n, bpF, wh.bpQ, SR).bp;
      const air = airBp.step(n, airF, wh.airQ, SR).bp * wh.airMix;
      s += (body + air) * env * wh.level;
    }

    // 3. Velvety cosmic shimmer halo (open D5 + add9 pure sine partials)
    {
      const sh = P.shimmer;
      let halo = 0;
      for (let k = 0; k < sh.partials.length; k++) {
        const pt = sh.partials[k];
        const lt = t - pt.startSec;
        if (lt < 0) continue;
        const env = swellDecay(lt, pt.riseSec, pt.decaySec, 4.4);
        if (env < 1e-5) continue;
        const floatMult = lerp(sh.pitchFloatFrom, 1.0, smooth(lt / (pt.riseSec * 1.1)));
        const f = pt.freq * floatMult;
        if (pt.detune > 0) {
          shimmerPhasesA[k] += (2 * Math.PI * f * (1 - pt.detune)) / SR;
          shimmerPhasesB[k] += (2 * Math.PI * f * (1 + pt.detune)) / SR;
          halo += 0.55 * (Math.sin(shimmerPhasesA[k]) + Math.sin(shimmerPhasesB[k])) * env * pt.level;
        } else {
          shimmerPhasesA[k] += (2 * Math.PI * f) / SR;
          halo += Math.sin(shimmerPhasesA[k]) * env * pt.level;
        }
      }
      s += halo * sh.level;
    }

    // 4. Soft arrival resolve — cushioned A3 → D3 settling + gentle airy touch
    {
      const ar = P.arrival;
      const lt = t - ar.startSec;
      if (lt >= 0) {
        const env = swellDecay(lt, ar.attackSec, ar.decaySec, 4.3);
        const u = clamp(lt / ar.glideSec, 0, 1);
        const f = expLerp(ar.startHz, ar.endHz, smooth(u));
        const subF = expLerp(ar.subStartHz, ar.subEndHz, smooth(u));
        arrivalPhase += (2 * Math.PI * f) / SR;
        arrivalSubPhase += (2 * Math.PI * subF) / SR;
        s += (Math.sin(arrivalPhase) + Math.sin(arrivalPhase * 2.0) * ar.octaveMix) * env * ar.level;
        s += Math.sin(arrivalSubPhase) * env * ar.subLevel;

        const cEnv = swellDecay(lt, 0.026, ar.cushionDecaySec, 4.8);
        if (cEnv > 1e-5) {
          const cn = cushionLp.step(pinkCushion(), ar.cushionLpHz, 0.72, SR).lp;
          s += cn * cEnv * ar.cushionNoiseLevel;
        }
      }
    }

    mix[i] = s;
  }

  return masterAndEncode(mix, SR, P.highpassHz, P.lowpassHz, P.fadeInMs, P.fadeOutMs, PARAMS.peakDbfs);
}

// ─── Master stage: HPF → LPF → fade → DC removal → peak normalise → WAV ────
function masterAndEncode(mix, sr, hpHz, lpHz, fadeInMs, fadeOutMs, peakDbfs) {
  const N = mix.length;
  const hp = new Svf();
  const lp = new Svf();
  for (let i = 0; i < N; i++) {
    const h = hp.step(mix[i], hpHz, 0.7071, sr).hp;
    mix[i] = lp.step(h, lpHz, 0.7071, sr).lp;
  }

  const fadeIn = Math.round((fadeInMs / 1000) * sr);
  const fadeOut = Math.round((fadeOutMs / 1000) * sr);
  for (let i = 0; i < fadeIn; i++) mix[i] *= smooth(i / fadeIn);
  for (let i = 0; i < fadeOut; i++) mix[N - 1 - i] *= smooth(i / fadeOut);

  // Remove any tiny residual DC offset, then re-pin endpoints to exact zero.
  let mean = 0;
  for (let i = 0; i < N; i++) mean += mix[i];
  mean /= N;
  for (let i = 0; i < N; i++) mix[i] -= mean;
  const edge = Math.min(32, fadeIn, fadeOut);
  for (let i = 0; i < edge; i++) {
    const w = smooth(i / edge);
    mix[i] *= w;
    mix[N - 1 - i] *= w;
  }

  let peak = 0;
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(mix[i]));
  const target = 10 ** (peakDbfs / 20);
  const gain = peak > 0 ? target / peak : 1;

  const pcm = Buffer.alloc(44 + N * 2);
  pcm.write('RIFF', 0);
  pcm.writeUInt32LE(36 + N * 2, 4);
  pcm.write('WAVE', 8);
  pcm.write('fmt ', 12);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);      // PCM
  pcm.writeUInt16LE(1, 22);      // mono
  pcm.writeUInt32LE(sr, 24);
  pcm.writeUInt32LE(sr * 2, 28); // byte rate
  pcm.writeUInt16LE(2, 32);      // block align
  pcm.writeUInt16LE(16, 34);     // bits per sample
  pcm.write('data', 36);
  pcm.writeUInt32LE(N * 2, 40);

  let clipped = 0;
  let sumSq = 0;
  let outPeak = 0;
  for (let i = 0; i < N; i++) {
    const v = mix[i] * gain;
    const clamped = clamp(v, -1, 1);
    if (clamped !== v) clipped++;
    const q = Math.round(clamped * 32767);
    const s = q / 32768;
    outPeak = Math.max(outPeak, Math.abs(s));
    sumSq += s * s;
    pcm.writeInt16LE(q, 44 + i * 2);
  }

  return {
    pcm,
    stats: {
      bytes: pcm.length,
      sampleRate: sr,
      channels: 1,
      bits: 16,
      samples: N,
      durationSeconds: +(N / sr).toFixed(4),
      peakDbfs: +(20 * Math.log10(outPeak)).toFixed(2),
      rmsDbfs: +(20 * Math.log10(Math.sqrt(sumSq / N))).toFixed(2),
      clippedSamples: clipped,
    },
  };
}

fs.mkdirSync(SOUNDS_DIR, { recursive: true });
const swallow = renderSwallow();
const teleport = renderTeleport();
fs.writeFileSync(OUT_SWALLOW, swallow.pcm);
fs.writeFileSync(OUT_TELEPORT, teleport.pcm);

console.log(JSON.stringify({
  swallow: { output: path.relative(process.cwd(), OUT_SWALLOW), ...swallow.stats },
  teleport: { output: path.relative(process.cwd(), OUT_TELEPORT), ...teleport.stats },
}, null, 2));
