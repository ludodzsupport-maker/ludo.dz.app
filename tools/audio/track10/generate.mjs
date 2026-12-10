// Deterministic, dependency-light procedural composition and MP3 render.
// Track 10 — "Diwane Béchar": hypnotic, warm, groovy Diwan/Gnawa loop with a
// light Ludo cartoon touch. Original composition, no samples and no vocals.
// Usage: npm ci && npm run render (from this directory)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lamejs from '@breezystack/lamejs';

// ─── MUSICAL PARAMETERS ──────────────────────────────────────────────────────
// All track-tuning values live in this one block: tempo, meter, scale, hook
// and variations, bass ostinato, percussion, timbres, arrangement/build, gains,
// mix and loop treatment. Edit PARAMS only; the deterministic synth/render code
// below reads it.
const PARAMS = {
  title: 'Diwane Béchar',
  number: 10,
  outputFile: 'bgm-diwane-bechar-loop.mp3',
  // Tempo / meter: 12/8 compound pulse, felt in 4 groups of 3 eighth notes.
  // 104 dotted-quarter BPM (one dotted quarter = 3 eighths) keeps the groove
  // rolling and hypnotic while staying distinct from Track 2 (Hoggar, 100).
  bpmDottedQuarter: 104,
  meter: '12/8',
  eighthNotesPerBar: 12,
  bars: 16,
  sampleRate: 44100,
  mp3BitrateKbps: 192,
  seed: 20261210,
  swing: 0, // straight compound 12/8; the qraqeb gallop provides the roll

  // ── Key / scale ────────────────────────────────────────────────────────────
  // G minor pentatonic with a flat-5 blue note (Gnawa blue colour).
  // Mostly stepwise, circular phrases; the Db (b5) is a passing colour.
  rootName: 'G',
  scaleName: 'G minor pentatonic with flat-5 blue note (Gnawa blue)',
  scale: ['G', 'Bb', 'C', 'Db (b5 blue note)', 'D', 'F'],
  // Degree -> MIDI (4th octave reference): 1=G4, b3=Bb4, 4=C5, b5=Db5, 5=D5, b7=F5
  degreeToMidi: {
    '1': 67,  // G4
    'b3': 70, // Bb4
    '4': 72,  // C5
    'b5': 73, // Db5 (blue note)
    '5': 74,  // D5
    'b7': 77, // F5
  },

  // ── Guembri-style bass ostinato (2 bars, repeating) ───────────────────────
  // Deep, round, plucked low string: short percussive attack + soft thump.
  // Hummable, clean on phone speakers (no boomy rumble).
  // [eighth-slot (0-11, 12/8), MIDI note, length in eighths, levelDbOffset]
  bassOstinato: {
    // Bar A (even 2-bar phrase start): G2 . . | G2 . . | D3 . . | G2 . D3(pickup)
    barA: [
      [0, 43, 2.2, 0],    // G2
      [3, 43, 1.4, -1.5], // G2 (lighter)
      [6, 50, 2.2, -0.5], // D3
      [9, 43, 1.4, -1.5], // G2
      [11, 50, 0.7, -4],  // D3 pickup -> anticipates next G2
    ],
    // Bar B (odd 2-bar phrase end): G2 . . | Bb2 . . | C3 . . | G2 . D3(pickup)
    barB: [
      [0, 43, 2.2, 0],    // G2
      [3, 46, 1.4, -1.0], // Bb2
      [6, 48, 2.2, -0.5], // C3
      [9, 43, 1.4, -1.5], // G2
      [11, 50, 0.7, -4],  // D3 pickup -> anticipates bar A / bar 1 downbeat
    ],
  },
  bassLevelDb: -11.5,
  bassTimbre: {
    attackSec: 0.006,
    decayPerSec: 5.8,
    pitchDropStart: 1.065, // slight initial pitch drop for guembri thump
    pitchDropSec: 0.035,
    harmonicGains: [1, 0.38, 0.10, 0.03], // round, warm, no rumble
    noiseMix: 0.20,
    noiseLowpassHz: 900,
    noiseDecaySec: 0.024,
    outputSoftness: 1.1,
  },

  // ── Main hook (reed/ney-like, soft, never shrill) ─────────────────────────
  // 2-bar circular phrase, repeats across the 16-bar loop. Mostly stepwise.
  // The Db5 (b5 blue note) appears as a passing colour in bar A and in B'.
  // [eighth-slot (0-11), MIDI note, length in eighths]
  hookPhrases: {
    // Bar A: G4 . . | C5 . Db5 | C5 . Bb4 | G4 . .  (b5 blue-note colour on slot 5)
    barA: [
      [0, 67, 2.4],  // G4 (1)
      [3, 72, 1.8],  // C5 (4)
      [5, 73, 0.9],  // Db5 (b5 blue note, passing colour)
      [6, 72, 1.8],  // C5 (4)
      [8, 70, 0.9],  // Bb4 (b3)
      [9, 67, 2.8],  // G4 (1)
    ],
    // Bar B: Bb4 . . | C5 . D5 | C5 . Bb4 | G4 . .  (resolves warmly)
    barB: [
      [0, 70, 2.4],  // Bb4 (b3)
      [3, 72, 1.8],  // C5 (4)
      [5, 74, 0.9],  // D5 (5)
      [6, 72, 1.8],  // C5 (4)
      [8, 70, 0.9],  // Bb4 (b3)
      [9, 67, 2.8],  // G4 (1)
    ],
    // Bar B' (variation): Bb4 . . | Db5 . C5 | Bb4 . G4 | F4 . .  (blue note returns, ends on b7)
    barBVariation: [
      [0, 70, 2.4],  // Bb4 (b3)
      [3, 73, 1.8],  // Db5 (b5 blue note colour)
      [5, 72, 0.9],  // C5 (4)
      [6, 70, 1.8],  // Bb4 (b3)
      [8, 67, 0.9],  // G4 (1)
      [9, 65, 2.8],  // F4 (b7) - pulls back to G
    ],
  },
  hookVariationOnRepeats: [3, 7], // 8 repeats total in 16 bars (2-bar hook)
  hookAccentSlots: [0],
  // Tiny grace note before slot 3 in bar A (reed ornament)
  hookGraceNotes: [
    ['A', 3, 74],   // D5 grace into C5
    ["B'", 3, 74],  // D5 grace into Db5
  ],
  hookGraceLeadSec: 0.035,
  hookGraceLengthSec: 0.055,
  hookLevelsDb: { note: -13.2, accent: -11.8, grace: -22.0 },
  hookTimbre: {
    attackSec: 0.025,
    releaseSec: 0.10,
    vibratoDelaySec: 0.16,
    vibratoHz: 4.8,
    vibratoCents: 8,
    harmonicGains: [1, 0.18, 0.12, 0.04, 0.015], // hollow/breathy, never shrill
    breathNoiseMix: 0.07,
    breathAttackBoost: 1.8,
    breathLowpassHz: 2200,
    outputSoftness: 0.85,
  },

  // ── Call-and-response answer (kalimba/marimba-like, soft) ──────────────────
  // Short reply phrases in the gaps of the reed hook.
  answerPhrases: {
    // Bar A answer: echoes in the gaps
    barA: [
      [1.5, 70, 0.6], // Bb4
      [7.5, 65, 0.6], // F4
    ],
    // Bar B answer
    barB: [
      [1.5, 67, 0.6], // G4
      [7.5, 70, 0.6], // Bb4
    ],
    // Bar B' answer (blue-note echo)
    barBVariation: [
      [1.5, 67, 0.6], // G4
      [7.5, 66, 0.6], // Db4 (b5 blue echo, low)
    ],
  },
  answerLevelDb: -19.5,
  answerTimbre: {
    attackSec: 0.003,
    decayPerSec: 7.5,
    harmonicGains: [1, 0.12, 0.04], // mostly pure, warm
    overtoneRatio: 5.2,              // kalimba-like inharmonic tine
    overtoneGain: 0.08,
    overtoneDecayPerSec: 18,
    outputSoftness: 0.9,
    pan: -0.25,
  },

  // ── Rhythm / percussion (12/8, 4 groups of 3) ────────────────────────────
  // Qraqeb = main driving galloping texture. Tbal = deep low dum pulse.
  // Hand claps = off-beats. Darbouka = soft accent layer.
  rhythm: {
    eighthSlotsPerBar: 12,
    // Qraqeb galloping pattern (characteristic gallop: 1 . 3 4 . 6 | 7 . 9 10 . 12)
    qraqebSlots: [0, 2, 3, 5, 6, 8, 9, 11],
    qraqebAccentSlots: [0, 6],
    // Tbal deep dum hits (pulse anchors)
    tbalSlots: [0, 6],
    tbalAccentSlots: [0],
    // Hand claps on off-beats (beats 2 and 4 in 4-groups-of-3 feel)
    clapSlots: [3, 9],
    // Soft darbouka accent layer (syncopated taks between claps)
    darboukaTakSlots: [5, 11],
    darboukaDumSlots: [0], // very soft, only on selected full bars
  },
  percussionLevelsDb: {
    qraqeb: -18.0,
    qraqebAccent: -16.2,
    qraqebGhost: -24.0, // sparse during return/start
    tbal: -13.5,
    tbalSoft: -16.0,
    clap: -20.5,
    darboukaTak: -21.0,
    darboukaDum: -20.0,
  },
  percussionTimbres: {
    tbal: {
      durationSec: 0.34,
      attackSec: 0.005,
      pitchStartHz: 95,
      pitchEndHz: 62,   // warm, not boomy-rumble on phones
      pitchDropSec: 0.06,
      decaySec: 0.14,
      secondHarmonic: 0.18,
      attackNoiseMix: 0.08,
      attackNoiseCenter: 0.5,
    },
    qraqeb: {
      durationSec: 0.11,
      partials: [
        [1200, 0.30],
        [2350, 0.24],
        [3600, 0.18],
        [4900, 0.12],
        [6100, 0.07],
      ],
      decaySec: 0.032,
      noiseLowpassHz: 5200,
      noiseMix: 0.12,
    },
    clap: {
      durationSec: 0.14,
      firstDecaySec: 0.030,
      secondDecaySec: 0.075,
      secondBurstMix: 0.36,
      lowpassHz: 7200,
    },
    darboukaTak: {
      durationSec: 0.12,
      noiseMix: 0.58,
      attackSec: 0.001,
      bodyHz: 240,
      bodyMix: 0.32,
      noiseLowpassHz: 1800,
      decaySec: 0.034,
    },
    darboukaDum: {
      durationSec: 0.20,
      attackSec: 0.002,
      pitchStartHz: 130,
      pitchEndHz: 72,
      pitchDropSec: 0.055,
      decaySec: 0.08,
      secondHarmonic: 0.20,
      attackNoiseMix: 0.10,
      attackNoiseCenter: 0.5,
    },
  },

  // ── Arrangement / build schedule (16 bars) ─────────────────────────────────
  // Progressive entry across the loop and one small drop-out moment before return.
  // Bar 16 is full and leads seamlessly back into bar 1 (also full) -> no dip.
  // "Full" = bass + tbal + qraqeb + hook + kalimba + claps + darbouka.
  // "Drop-out" (bar 9) = bass + tbal only (small breathing moment).
  arrangement: {
    // Bars where each layer is active (1-based). Bass and tbal are always on.
    qraqebBars:        [1,2,3,4,5,6,7,8,10,11,12,13,14,15,16],
    hookBars:          [1,2,3,4,5,6,7,8,11,12,13,14,15,16],
    kalimbaBars:       [1,2,3,4,5,6,7,8,11,12,13,14,15,16],
    clapBars:          [1,2,3,4,5,6,7,8,12,13,14,15,16],
    darboukaBars:      [1,2,3,4,5,6,7,8,13,14,15,16],
    // Bar 9: DROP-OUT (bass + tbal only) - one small moment before returning.
    // Bars 10-13: progressive return (qraqeb -> hook/kalimba -> claps -> darbouka).
    // Bar 10 qraqeb is slightly lighter on the first beat for a gentle re-entry.
    qraqebLightBars:   [10],
    dropoutBars:       [9],
  },

  // ── Cartoon accent (very light, sparing, never chaotic) ────────────────────
  cartoonAccents: {
    bars: [4, 16],    // only 2 tiny accents in the whole loop
    slot: 10.5,
    durationSec: 0.12,
    startMidi: 79,    // G5
    endMidi: 86,      // D6 (up-then-down "boing" arc)
    levelDb: -28.5,
    pan: 0.22,
    attackSec: 0.008,
    decaySec: 0.09,
    secondHarmonic: 0.10,
  },

  instrumentPans: {
    hook: 0,
    bass: 0,
    tbal: -0.05,
    qraqebA: -0.28,
    qraqebB: 0.28,
    clapL: -0.20,
    clapR: 0.20,
    darboukaTak: 0.16,
    darboukaDum: -0.10,
  },

  // ── Master / loop ──────────────────────────────────────────────────────────
  masterGainDb: -0.1,
  masterLowpassHz: 12500,
  masterSaturationDrive: 1.08,
  masterLimiter: { ceiling: 0.72, ratio: 6 },
  seamCrossfadeMs: 50,
};
// ─── End of MUSICAL PARAMETERS ───────────────────────────────────────────────
const here = path.dirname(fileURLToPath(import.meta.url));
const sr = PARAMS.sampleRate;
const dottedQuarterSec = 60 / PARAMS.bpmDottedQuarter;
const eighthSec = dottedQuarterSec / 3; // 12/8: 3 eighths per dotted-quarter
const barSec = dottedQuarterSec * 4;     // 4 dotted-quarter beats per bar
const totalSamples = Math.round(barSec * PARAMS.bars * sr);
const left = new Float32Array(totalSamples);
const right = new Float32Array(totalSamples);
let seed = PARAMS.seed >>> 0;
function rand() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296 * 2 - 1;
}
const midiHz = (note) => 440 * 2 ** ((note - 69) / 12);
const amp = (db) => 10 ** (db / 20);
const panGains = (pan) => [Math.cos((pan + 1) * Math.PI / 4), Math.sin((pan + 1) * Math.PI / 4)];

function placeMono(startSample, signal, level, pan = 0) {
  const [gainL, gainR] = panGains(pan);
  const start = Math.max(0, startSample);
  const sourceOffset = Math.max(0, -startSample);
  const end = Math.min(left.length, startSample + signal.length);
  for (let i = start, j = sourceOffset; i < end; i++, j++) {
    left[i] += signal[j] * level * gainL;
    right[i] += signal[j] * level * gainR;
  }
}

// 12/8 straight compound timing (no swing). Fractional slots supported.
function stepTime(bar, slot) {
  return (bar - 1) * barSec + slot * eighthSec;
}

// ── Guembri-style bass (plucked low string, percussive thump, warm round body)
function guembriVoice(note, durationSec) {
  const T = PARAMS.bassTimbre;
  const count = Math.max(1, Math.ceil(durationSec * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  const alpha = 1 - Math.exp(-2 * Math.PI * T.noiseLowpassHz / sr);
  let phase = 0;
  let noiseLow = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const drop = Math.min(1, time / T.pitchDropSec);
    const freq = fundamental * (T.pitchDropStart + (1 - T.pitchDropStart) * drop);
    phase += 2 * Math.PI * freq / sr;
    const attack = Math.min(1, time / T.attackSec);
    const envelope = attack * Math.exp(-time * T.decayPerSec);
    let tone = 0;
    for (let h = 0; h < T.harmonicGains.length; h++) {
      tone += T.harmonicGains[h] * Math.sin(phase * (h + 1));
    }
    const rawNoise = rand();
    noiseLow += alpha * (rawNoise - noiseLow);
    const pluckNoise = noiseLow * Math.exp(-time / T.noiseDecaySec) * T.noiseMix;
    out[i] = Math.tanh((tone * envelope + pluckNoise) * T.outputSoftness);
  }
  return out;
}
function guembriNote(note, timeSec, durationSec, levelDb, pan = PARAMS.instrumentPans.bass) {
  placeMono(Math.round(timeSec * sr), guembriVoice(note, durationSec), amp(levelDb), pan);
}

// ── Ney-like reed/flute (soft, breathy, never shrill) ──────────────────────
function neyVoice(note, writtenDurationSec) {
  const T = PARAMS.hookTimbre;
  const totalDuration = writtenDurationSec + T.releaseSec;
  const count = Math.max(1, Math.ceil(totalDuration * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  const vibratoRatio = 2 ** (T.vibratoCents / 1200) - 1;
  const breathAlpha = 1 - Math.exp(-2 * Math.PI * T.breathLowpassHz / sr);
  let phase = 0;
  let breath = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const vibratoEnvelope = Math.max(0, Math.min(1, (time - T.vibratoDelaySec) / T.vibratoDelaySec));
    const vibrato = 1 + vibratoRatio * vibratoEnvelope * Math.sin(2 * Math.PI * T.vibratoHz * time);
    phase += 2 * Math.PI * fundamental * vibrato / sr;
    const attack = Math.min(1, time / T.attackSec);
    const release = time > writtenDurationSec
      ? Math.max(0, 1 - (time - writtenDurationSec) / T.releaseSec)
      : 1;
    const envelope = attack * release;
    let tone = 0;
    for (let h = 0; h < T.harmonicGains.length; h++) {
      tone += T.harmonicGains[h] * Math.sin(phase * (h + 1));
    }
    breath += breathAlpha * (rand() - breath);
    const breathEnvelope = time < T.attackSec * 4 ? T.breathAttackBoost : 0.8;
    out[i] = Math.tanh((tone + breath * T.breathNoiseMix * breathEnvelope) * envelope * T.outputSoftness);
  }
  return out;
}
function neyNote(note, timeSec, durationSec, levelDb, pan = PARAMS.instrumentPans.hook) {
  placeMono(Math.round(timeSec * sr), neyVoice(note, durationSec), amp(levelDb), pan);
}

// ── Kalimba/marimba-like answer (soft pluck, warm) ─────────────────────────
function kalimbaVoice(note, durationSec) {
  const T = PARAMS.answerTimbre;
  const count = Math.max(1, Math.ceil(durationSec * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    phase += 2 * Math.PI * fundamental / sr;
    const attack = Math.min(1, time / T.attackSec);
    const envelope = attack * Math.exp(-time * T.decayPerSec);
    let tone = 0;
    for (let h = 0; h < T.harmonicGains.length; h++) {
      tone += T.harmonicGains[h] * Math.sin(phase * (h + 1));
    }
    tone += T.overtoneGain * Math.sin(phase * T.overtoneRatio) * Math.exp(-time * T.overtoneDecayPerSec);
    out[i] = Math.tanh(tone * envelope * T.outputSoftness);
  }
  return out;
}
function kalimbaNote(note, timeSec, durationSec, levelDb, pan = PARAMS.answerTimbre.pan) {
  placeMono(Math.round(timeSec * sr), kalimbaVoice(note, durationSec), amp(levelDb), pan);
}

// ── Tbal deep drum (low dum) ────────────────────────────────────────────────
function tbalHit(timeSec, levelDb, pan = PARAMS.instrumentPans.tbal) {
  const T = PARAMS.percussionTimbres.tbal;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const drop = Math.min(1, time / T.pitchDropSec);
    const frequency = T.pitchStartHz * (T.pitchEndHz / T.pitchStartHz) ** drop;
    phase += 2 * Math.PI * frequency / sr;
    const attack = Math.min(1, time / T.attackSec);
    const envelope = attack * Math.exp(-time / T.decaySec);
    const noise = time < T.attackSec * 3 ? (rand() - T.attackNoiseCenter) * T.attackNoiseMix : 0;
    out[i] = (Math.sin(phase) + T.secondHarmonic * Math.sin(phase * 2) + noise) * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Qraqeb iron castanets (metallic gallop) ────────────────────────────────
function qraqebHit(timeSec, levelDb, pan = 0) {
  const T = PARAMS.percussionTimbres.qraqeb;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  const alpha = 1 - Math.exp(-2 * Math.PI * T.noiseLowpassHz / sr);
  const phases = T.partials.map(() => rand() * 2 * Math.PI);
  let low = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const noise = rand();
    low += alpha * (noise - low);
    let metal = 0;
    for (let p = 0; p < T.partials.length; p++) {
      const [frequency, gain] = T.partials[p];
      metal += gain * Math.sin(2 * Math.PI * frequency * time + phases[p]);
    }
    out[i] = (metal + (noise - low) * T.noiseMix) * Math.exp(-time / T.decaySec);
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Hand clap (off-beat) ────────────────────────────────────────────────────
function handClap(timeSec, levelDb, pan = 0) {
  const T = PARAMS.percussionTimbres.clap;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  const alpha = 1 - Math.exp(-2 * Math.PI * T.lowpassHz / sr);
  let low = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const noise = rand();
    low += alpha * (noise - low);
    const envelope = Math.exp(-time / T.firstDecaySec) + T.secondBurstMix * Math.exp(-time / T.secondDecaySec);
    out[i] = (noise - low) * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Darbouka tak (soft accent) ──────────────────────────────────────────────
function darboukaTak(timeSec, levelDb, pan = PARAMS.instrumentPans.darboukaTak) {
  const T = PARAMS.percussionTimbres.darboukaTak;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  const alpha = 1 - Math.exp(-2 * Math.PI * T.noiseLowpassHz / sr);
  let low = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const noise = rand();
    low += alpha * (noise - low);
    const high = noise - low;
    const body = Math.sin(2 * Math.PI * T.bodyHz * time) * Math.exp(-time / T.decaySec) * T.bodyMix;
    const attack = Math.min(1, time / T.attackSec);
    out[i] = (high * T.noiseMix + body) * Math.exp(-time / T.decaySec) * attack;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Darbouka dum (soft, sparse) ─────────────────────────────────────────────
function darboukaDum(timeSec, levelDb, pan = PARAMS.instrumentPans.darboukaDum) {
  const T = PARAMS.percussionTimbres.darboukaDum;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const drop = Math.min(1, time / T.pitchDropSec);
    const frequency = T.pitchStartHz * (T.pitchEndHz / T.pitchStartHz) ** drop;
    phase += 2 * Math.PI * frequency / sr;
    const attack = Math.min(1, time / T.attackSec);
    const envelope = attack * Math.exp(-time / T.decaySec);
    const noise = time < T.attackSec * 3 ? (rand() - T.attackNoiseCenter) * T.attackNoiseMix : 0;
    out[i] = (Math.sin(phase) + T.secondHarmonic * Math.sin(phase * 2) + noise) * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Cartoon boing (tiny, sparing) ───────────────────────────────────────────
function boing(timeSec) {
  const T = PARAMS.cartoonAccents;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const u = i / Math.max(1, count - 1);
    const note = T.startMidi + (T.endMidi - T.startMidi) * Math.sin(u * Math.PI);
    const frequency = midiHz(note);
    phase += 2 * Math.PI * frequency / sr;
    const envelope = Math.min(1, time / T.attackSec) * Math.exp(-time / T.decaySec);
    out[i] = (Math.sin(phase) + T.secondHarmonic * Math.sin(phase * 2)) * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(T.levelDb), T.pan);
}

// ── Arrangement helpers ─────────────────────────────────────────────────────
function isActive(bar, layerBars) {
  return layerBars.includes(bar);
}

// ── Render 16 bars ──────────────────────────────────────────────────────────
for (let bar = 1; bar <= PARAMS.bars; bar++) {
  const timeAt = (slot) => stepTime(bar, slot);
  const rhythm = PARAMS.rhythm;
  const levels = PARAMS.percussionLevelsDb;
  const pans = PARAMS.instrumentPans;

  // Guembri bass ostinato (always on, 2-bar repeating pattern)
  const isBarA = (bar - 1) % 2 === 0;
  const bassPhrase = isBarA ? PARAMS.bassOstinato.barA : PARAMS.bassOstinato.barB;
  for (const [slot, note, lengthEighths, levelOffset] of bassPhrase) {
    guembriNote(
      note,
      timeAt(slot),
      lengthEighths * eighthSec,
      PARAMS.bassLevelDb + (levelOffset || 0),
      pans.bass,
    );
  }

  // Tbal deep dum (always on)
  for (const slot of rhythm.tbalSlots) {
    const isAccent = rhythm.tbalAccentSlots.includes(slot);
    tbalHit(timeAt(slot), isAccent ? levels.tbal : levels.tbalSoft, pans.tbal);
  }

  // Qraqeb galloping pattern (progressive / returns after drop-out)
  if (isActive(bar, PARAMS.arrangement.qraqebBars)) {
    const light = PARAMS.arrangement.qraqebLightBars.includes(bar);
    for (let i = 0; i < rhythm.qraqebSlots.length; i++) {
      const slot = rhythm.qraqebSlots[i];
      const isAccent = rhythm.qraqebAccentSlots.includes(slot);
      const level = light
        ? (isAccent ? levels.qraqeb : levels.qraqebGhost)
        : (isAccent ? levels.qraqebAccent : levels.qraqeb);
      // Alternate hands/pans for a natural galloping texture.
      const pan = (i % 2 === 0) ? pans.qraqebA : pans.qraqebB;
      qraqebHit(timeAt(slot), level, pan);
    }
  }

  // Hand claps on off-beats
  if (isActive(bar, PARAMS.arrangement.clapBars)) {
    for (let i = 0; i < rhythm.clapSlots.length; i++) {
      const slot = rhythm.clapSlots[i];
      const pan = (i % 2 === 0) ? pans.clapL : pans.clapR;
      handClap(timeAt(slot), levels.clap, pan);
    }
  }

  // Soft darbouka accent layer
  if (isActive(bar, PARAMS.arrangement.darboukaBars)) {
    for (const slot of rhythm.darboukaTakSlots) {
      darboukaTak(timeAt(slot), levels.darboukaTak, pans.darboukaTak);
    }
    // Sparse soft dum on odd-numbered active darbouka bars (keeps it light).
    if (bar % 2 === 1) {
      for (const slot of rhythm.darboukaDumSlots) {
        darboukaDum(timeAt(slot), levels.darboukaDum, pans.darboukaDum);
      }
    }
  }

  // Hook (reed/ney) + kalimba answer (2-bar phrase, 8 repeats)
  const repeatNumber = Math.floor((bar - 1) / 2) + 1;
  const isSecondBar = (bar - 1) % 2 === 1;
  const useVariation = isSecondBar && PARAMS.hookVariationOnRepeats.includes(repeatNumber);
  const phraseName = !isSecondBar ? 'A' : (useVariation ? "B'" : 'B');
  const hookPhrase = !isSecondBar
    ? PARAMS.hookPhrases.barA
    : (useVariation ? PARAMS.hookPhrases.barBVariation : PARAMS.hookPhrases.barB);
  const answerPhrase = !isSecondBar
    ? PARAMS.answerPhrases.barA
    : (useVariation ? PARAMS.answerPhrases.barBVariation : PARAMS.answerPhrases.barB);

  if (isActive(bar, PARAMS.arrangement.hookBars)) {
    for (const [slot, note, lengthEighths] of hookPhrase) {
      const time = timeAt(slot);
      const grace = PARAMS.hookGraceNotes.find(([name, graceSlot]) => name === phraseName && graceSlot === slot);
      if (grace) {
        neyNote(grace[2], time - PARAMS.hookGraceLeadSec, PARAMS.hookGraceLengthSec, PARAMS.hookLevelsDb.grace);
      }
      const level = PARAMS.hookAccentSlots.includes(slot)
        ? PARAMS.hookLevelsDb.accent
        : PARAMS.hookLevelsDb.note;
      neyNote(note, time, lengthEighths * eighthSec, level);
    }
  }

  if (isActive(bar, PARAMS.arrangement.kalimbaBars)) {
    for (const [slot, note, lengthEighths] of answerPhrase) {
      kalimbaNote(note, timeAt(slot), lengthEighths * eighthSec, PARAMS.answerLevelDb);
    }
  }

  // Tiny cartoon boing (sparing)
  if (PARAMS.cartoonAccents.bars.includes(bar)) {
    boing(timeAt(PARAMS.cartoonAccents.slot));
  }
}

// Tiny equal-power cyclic blend hides the loop boundary while preserving the
// final anticipation and exact 16-bar arrangement length.
const fadeSamples = Math.round(sr * PARAMS.seamCrossfadeMs / 1000);
for (let i = 0; i < fadeSamples; i++) {
  const u = (i + 1) / (fadeSamples + 1);
  const startGain = Math.sin(u * Math.PI / 2);
  const endGain = Math.cos(u * Math.PI / 2);
  const endIndex = totalSamples - fadeSamples + i;
  left[endIndex] = left[endIndex] * endGain + left[i] * startGain;
  right[endIndex] = right[endIndex] * endGain + right[i] * startGain;
}

// Gentle one-pole top-end tame, soft saturation, then a ceiling limiter.
const lowpassAlpha = 1 - Math.exp(-2 * Math.PI * PARAMS.masterLowpassHz / sr);
let lowpassLeft = 0;
let lowpassRight = 0;
const masterGain = amp(PARAMS.masterGainDb);
for (let i = 0; i < totalSamples; i++) {
  lowpassLeft += lowpassAlpha * (left[i] - lowpassLeft);
  lowpassRight += lowpassAlpha * (right[i] - lowpassRight);
  let sampleL = Math.tanh(lowpassLeft * masterGain * PARAMS.masterSaturationDrive) / Math.tanh(PARAMS.masterSaturationDrive);
  let sampleR = Math.tanh(lowpassRight * masterGain * PARAMS.masterSaturationDrive) / Math.tanh(PARAMS.masterSaturationDrive);
  const peak = Math.max(Math.abs(sampleL), Math.abs(sampleR));
  if (peak > PARAMS.masterLimiter.ceiling) {
    const limitedPeak = PARAMS.masterLimiter.ceiling + (peak - PARAMS.masterLimiter.ceiling) / PARAMS.masterLimiter.ratio;
    const reduction = limitedPeak / peak;
    sampleL *= reduction;
    sampleR *= reduction;
  }
  left[i] = sampleL;
  right[i] = sampleR;
}

// Stereo 192 kb/s MP3, matching the existing procedural background tracks.
const encoder = new lamejs.Mp3Encoder(2, sr, PARAMS.mp3BitrateKbps);
const encodedChunks = [];
const blockSamples = 1152;
for (let offset = 0; offset < totalSamples; offset += blockSamples) {
  const count = Math.min(blockSamples, totalSamples - offset);
  const blockL = new Int16Array(count);
  const blockR = new Int16Array(count);
  for (let j = 0; j < count; j++) {
    blockL[j] = Math.max(-32768, Math.min(32767, Math.round(left[offset + j] * 32767)));
    blockR[j] = Math.max(-32768, Math.min(32767, Math.round(right[offset + j] * 32767)));
  }
  const encoded = encoder.encodeBuffer(blockL, blockR);
  if (encoded.length) encodedChunks.push(Buffer.from(encoded));
}
const encoderTail = encoder.flush();
if (encoderTail.length) encodedChunks.push(Buffer.from(encoderTail));

const output = path.resolve(here, '../../../artifacts/ludo-dz/public/sounds', PARAMS.outputFile);
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, Buffer.concat(encodedChunks));
console.log(JSON.stringify({
  output,
  title: PARAMS.title,
  bpmDottedQuarter: PARAMS.bpmDottedQuarter,
  meter: PARAMS.meter,
  scale: PARAMS.scaleName,
  bars: PARAMS.bars,
  barSeconds: barSec,
  durationSeconds: totalSamples / sr,
  samples: totalSamples,
  bytes: fs.statSync(output).size,
  masterGainDb: PARAMS.masterGainDb,
}, null, 2));
