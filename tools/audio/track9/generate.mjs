// Deterministic, dependency-light procedural composition and MP3 render.
// Track 9 — "Fête Kabyle": bright, playful Kabyle-dance instrumental with
// Ludo's cartoon spirit. Original composition, no samples and no vocals.
// Usage: npm ci && npm run render (from this directory)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lamejs from '@breezystack/lamejs';

// ─── MUSICAL PARAMETERS ──────────────────────────────────────────────────────
// All track-tuning values live in this one block: tempo, scale, hook and
// variations, bass, percussion, timbres, gains, mix and loop treatment.
// Edit PARAMS only; the deterministic synth/render code below reads it.
const PARAMS = {
  title: 'Fête Kabyle',
  number: 9,
  outputFile: 'bgm-fete-kabyle-loop.mp3',
  bpm: 116, // quarter-note BPM; bright, danceable pocket
  meter: [4, 4],
  bars: 16,
  sampleRate: 44100,
  mp3BitrateKbps: 192,
  seed: 20261210,
  swing: 0.12, // offbeat eighths are gently delayed; interpolated 16ths keep the grid
  rootName: 'A',
  scaleName: 'A major pentatonic with occasional Mixolydian flat 7',
  scale: ['A', 'B', 'C#', 'E', 'F#', 'G (flat 7)'],
  scaleMidiClasses: [9, 11, 1, 4, 6, 7],

  // Four-bar bright, open A/E loop, repeated four times. Voicings are MIDI
  // intervals above each bar's bass root: Aadd2, Esus2, A7, Esus2.
  chordRootsMidi: [45, 40, 45, 40], // A2, E2, A2, E2
  chordNames: ['Aadd2', 'Esus2', 'A7', 'Esus2'],
  chordVoicings: [
    [12, 16, 19, 26], // A3 C#4 E4 B4
    [12, 14, 19, 24], // E3 F#3 B3 E4
    [12, 16, 19, 22], // A3 C#4 E4 G4 (Mixolydian b7 colour)
    [12, 14, 19, 24], // E3 F#3 B3 E4
  ],

  // ── Two-bar hook: phrase A + phrase B; each pair spans two bars.
  // Events are [eighth-slot 0–7, MIDI note, written length in eighths].
  // Scale degrees: 1=A4, 2=B4, 3=C#5, 5=E5, 6=F#5, b7=G5.
  // A: 1 2 3 5 | 6 . 5 3
  // B: 2 3 5 6 | 5 . b7 5
  // B': 5 . 6 b7 | 6 . 3 1 (used on repeats 3 and 6 only)
  hookPhrases: {
    barA: [[0, 69, 1.7], [1, 71, 0.75], [2, 73, 0.8], [3, 76, 0.8], [4, 78, 1.75], [6, 76, 0.8], [7, 73, 0.95]],
    barB: [[0, 71, 0.8], [1, 73, 0.8], [2, 76, 0.8], [3, 78, 0.8], [4, 76, 1.8], [6, 79, 0.8], [7, 76, 0.95]],
    barBVariation: [[0, 76, 1.6], [2, 78, 0.8], [3, 79, 0.8], [4, 78, 1.6], [6, 73, 0.8], [7, 69, 1.1]],
  },
  hookVariationOnRepeats: [3, 6],
  hookAccentSlots: [0, 4],
  // Quick, synthesized flute grace notes: [phrase name, slot, grace MIDI].
  hookGraceNotes: [['A', 3, 78], ['B', 3, 79], ["B'", 3, 81]],
  hookGraceLeadSec: 0.032,
  hookGraceLengthSec: 0.052,
  hookLevelsDb: { note: -11.8, accent: -10.2, grace: -20.5 },
  hookTimbre: {
    attackSec: 0.012,
    releaseSec: 0.075,
    vibratoDelaySec: 0.14,
    vibratoHz: 5.1,
    vibratoCents: 7,
    harmonicGains: [1, 0.23, 0.075, 0.022],
    breathNoiseMix: 0.055,
    breathAttackBoost: 1.6,
    breathLowpassHz: 2600,
    outputSoftness: 0.78,
  },

  // Soft bowed/violin-like offbeat answers, never a plucked or guitar-like hook.
  // Events use [eighth-slot (fractional sixteenths allowed), MIDI, length].
  answerPhrases: {
    barA: [[1, 76, 0.5], [5, 71, 0.55]],
    barB: [[5, 69, 0.55], [7, 71, 0.38]],
    barBVariation: [[1, 73, 0.5], [5, 71, 0.55]],
  },
  answerLevelDb: -20.5,
  answerTimbre: {
    attackSec: 0.022,
    releaseSec: 0.055,
    vibratoDelaySec: 0.08,
    vibratoHz: 4.8,
    vibratoCents: 5,
    harmonicGains: [1, 0.24, 0.075, 0.018],
    bowNoiseMix: 0.012,
    bowNoiseLowpassHz: 1900,
    outputSoftness: 0.8,
    pan: 0.3,
  },

  // Hummable root/fifth bass; semitone offsets are relative to the bar root.
  bassPattern: [[0, 0], [2, 7], [3, 12], [4, 0], [6, 7], [7, 0]],
  bassNoteDurationSec: 0.17,
  bassLevelDb: -13.7,
  bassTimbre: {
    attackSec: 0.005,
    decayPerSec: 10.5,
    harmonicGains: [1, 0.3, 0.075],
  },

  instrumentPans: {
    hook: 0,
    bass: 0,
    kick: 0,
    bendirDum: -0.14,
    bendirTap: 0.2,
    derboukaDum: 0.06,
    derboukaTakFirst: -0.12,
    derboukaTakSecond: 0.12,
    handClapFirst: -0.18,
    handClapSecond: 0.18,
    riqOffbeat: 0.24,
    derboukaRollIntegerSlot: 0.12,
    derboukaRollFractionalSlot: -0.12,
    riqRoll: -0.12,
  },

  // Light, low-gain electric-piano/keys stabs on the swung offbeats.
  keysPatternSlots: [1, 5],
  keysDurationSec: 0.19,
  keysLevelDb: -25,
  keysPanPositions: [-0.32, -0.12, 0.12, 0.32],
  keysTimbre: {
    attackSec: 0.004,
    decayPerSec: 12,
    harmonicGains: [1, 0.25, 0.075],
    detuneCents: 1.5,
    detunedMix: 0.07,
    outputSoftness: 0.86,
  },

  // Lively frame-drum / derbouka pocket, soft claps and restrained riq jingles.
  rhythm: {
    eighthSlotsPerBar: 8,
    kickSlots: [0, 4],
    bendirDumSlots: [0, 4],
    bendirTapSlots: [1, 5],
    derboukaDumSlots: [0, 3, 4],
    derboukaTakSlots: [2, 6],
    handClapSlots: [2, 6],
    riqOffbeatSlots: [1, 3, 5, 7],
    rollBarsEvery: 4,
    derboukaRollSlots: [6.5, 7, 7.5],
    riqRollSlots: [7, 7.5],
  },
  percussionLevelsDb: {
    kick: -15.5,
    bendirDum: -15.8,
    bendirTap: -22,
    derboukaDum: -17,
    derboukaTak: -16.3,
    derboukaRoll: -22.5,
    handClap: -21,
    riqOffbeat: -27,
    riqRoll: -29,
  },
  percussionTimbres: {
    kick: {
      durationSec: 0.2,
      attackSec: 0.003,
      pitchStartHz: 102,
      pitchEndHz: 55,
      pitchDropSec: 0.055,
      decaySec: 0.085,
      secondHarmonic: 0.22,
      attackNoiseMix: 0.06,
      attackNoiseCenter: 0.5,
    },
    bendirDum: {
      durationSec: 0.24,
      attackSec: 0.004,
      pitchStartHz: 122,
      pitchEndHz: 76,
      pitchDropSec: 0.075,
      decaySec: 0.105,
      secondHarmonic: 0.25,
      attackNoiseMix: 0.14,
      attackNoiseCenter: 0.5,
    },
    bendirTap: {
      durationSec: 0.09,
      noiseMix: 0.58,
      attackSec: 0.001,
      bodyHz: 310,
      bodyMix: 0.12,
      noiseLowpassHz: 2100,
      decaySec: 0.035,
    },
    derboukaDum: {
      durationSec: 0.19,
      attackSec: 0.002,
      pitchStartHz: 128,
      pitchEndHz: 68,
      pitchDropSec: 0.055,
      decaySec: 0.075,
      secondHarmonic: 0.2,
      attackNoiseMix: 0.12,
      attackNoiseCenter: 0.5,
    },
    derboukaTak: {
      durationSec: 0.13,
      noiseMix: 0.58,
      attackSec: 0.001,
      bodyHz: 225,
      bodyMix: 0.36,
      noiseLowpassHz: 1650,
      decaySec: 0.035,
    },
    derboukaRoll: {
      durationSec: 0.095,
      noiseMix: 0.58,
      attackSec: 0.001,
      bodyHz: 238,
      bodyMix: 0.28,
      noiseLowpassHz: 1900,
      decaySec: 0.026,
    },
    handClap: {
      durationSec: 0.15,
      firstDecaySec: 0.032,
      secondDecaySec: 0.078,
      secondBurstMix: 0.38,
      lowpassHz: 7800,
    },
    riq: {
      durationSec: 0.075,
      decaySec: 0.014,
      noiseLowpassHz: 3800,
      noiseMix: 0.045,
      partials: [[3650, 0.26], [4920, 0.22], [6240, 0.17], [7520, 0.12], [8840, 0.075]],
    },
  },

  // One tiny, soft synthesized slide-whistle flourish per four-bar phrase.
  cartoonAccents: {
    bars: [3, 7, 11, 15],
    slot: 7.5,
    durationSec: 0.1,
    startMidi: 71,
    endMidi: 76,
    levelDb: -27.5,
    pan: 0.22,
    timbre: { attackSec: 0.01, decaySec: 0.085, secondHarmonic: 0.12 },
  },

  // Gentle master chain and cyclic seam blend; soft ceiling leaves headroom.
  masterGainDb: -1.53,
  masterLowpassHz: 13200,
  masterSaturationDrive: 1.1,
  masterLimiter: { ceiling: 0.62, ratio: 8 },
  seamCrossfadeMs: 50,
};
// ─── End of MUSICAL PARAMETERS ───────────────────────────────────────────────

const here = path.dirname(fileURLToPath(import.meta.url));
const sr = PARAMS.sampleRate;
const quarterSec = 60 / PARAMS.bpm;
const eighthSec = quarterSec / 2;
const barSec = quarterSec * PARAMS.meter[0];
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

// Swing is expressed as a delay for odd eighths. Fractional slots interpolate
// between the swung eighths, keeping fills quantized to the same bar grid.
function stepTime(bar, slot) {
  const whole = Math.floor(slot);
  const fraction = slot - whole;
  const slotTime = (index) => index * eighthSec + (index % 2 === 1 ? PARAMS.swing * quarterSec : 0);
  const local = slotTime(whole) + (slotTime(whole + 1) - slotTime(whole)) * fraction;
  return (bar - 1) * barSec + local;
}

function fluteVoice(note, writtenDurationSec) {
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
    const breathEnvelope = time < T.attackSec * 5 ? T.breathAttackBoost : 1;
    out[i] = Math.tanh((tone + breath * T.breathNoiseMix * breathEnvelope) * envelope * T.outputSoftness);
  }
  return out;
}
function fluteNote(note, timeSec, durationSec, levelDb, pan = PARAMS.instrumentPans.hook) {
  placeMono(Math.round(timeSec * sr), fluteVoice(note, durationSec), amp(levelDb), pan);
}

function bowedVoice(note, writtenDurationSec) {
  const T = PARAMS.answerTimbre;
  const totalDuration = writtenDurationSec + T.releaseSec;
  const count = Math.max(1, Math.ceil(totalDuration * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  const vibratoRatio = 2 ** (T.vibratoCents / 1200) - 1;
  const noiseAlpha = 1 - Math.exp(-2 * Math.PI * T.bowNoiseLowpassHz / sr);
  let phase = 0;
  let bowNoise = 0;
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
    bowNoise += noiseAlpha * (rand() - bowNoise);
    out[i] = Math.tanh((tone + bowNoise * T.bowNoiseMix) * envelope * T.outputSoftness);
  }
  return out;
}
function answerNote(note, timeSec, durationSec, levelDb, pan = PARAMS.answerTimbre.pan) {
  placeMono(Math.round(timeSec * sr), bowedVoice(note, durationSec), amp(levelDb), pan);
}

function bassVoice(note, durationSec) {
  const T = PARAMS.bassTimbre;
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
    out[i] = tone * envelope;
  }
  return out;
}
function bassNote(note, timeSec, durationSec, levelDb) {
  placeMono(Math.round(timeSec * sr), bassVoice(note, durationSec), amp(levelDb), PARAMS.instrumentPans.bass);
}

function keysVoice(note, durationSec) {
  const T = PARAMS.keysTimbre;
  const count = Math.max(1, Math.ceil(durationSec * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  const detunedFrequency = fundamental * 2 ** (T.detuneCents / 1200);
  let phase = 0;
  let detunedPhase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    phase += 2 * Math.PI * fundamental / sr;
    detunedPhase += 2 * Math.PI * detunedFrequency / sr;
    const envelope = Math.min(1, time / T.attackSec) * Math.exp(-time * T.decayPerSec);
    let tone = 0;
    for (let h = 0; h < T.harmonicGains.length; h++) {
      const multiplier = h + 1;
      tone += T.harmonicGains[h] * (
        Math.sin(phase * multiplier) * (1 - T.detunedMix) +
        Math.sin(detunedPhase * multiplier) * T.detunedMix
      );
    }
    out[i] = Math.tanh(tone * envelope * T.outputSoftness);
  }
  return out;
}
function keysChord(rootMidi, voicing, timeSec) {
  voicing.forEach((offset, index) => {
    placeMono(
      Math.round(timeSec * sr),
      keysVoice(rootMidi + offset, PARAMS.keysDurationSec),
      amp(PARAMS.keysLevelDb),
      PARAMS.keysPanPositions[index % PARAMS.keysPanPositions.length],
    );
  });
}

function pitchDropHit(timeSec, levelDb, T, pan = 0) {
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

function noisySkinHit(timeSec, levelDb, T, pan = 0) {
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

function handClap(timeSec, levelDb, pan = 0) {
  const T = PARAMS.percussionTimbres.handClap;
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

function riqJingle(timeSec, levelDb, pan = 0) {
  const T = PARAMS.percussionTimbres.riq;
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

function slideWhistle(timeSec) {
  const T = PARAMS.cartoonAccents;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const u = i / Math.max(1, count - 1);
    const note = T.startMidi + (T.endMidi - T.startMidi) * Math.sin(u * Math.PI / 2);
    const frequency = midiHz(note);
    phase += 2 * Math.PI * frequency / sr;
    const envelope = Math.min(1, time / T.timbre.attackSec) * Math.exp(-time / T.timbre.decaySec);
    out[i] = (Math.sin(phase) + T.timbre.secondHarmonic * Math.sin(phase * 2)) * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(T.levelDb), T.pan);
}

for (let bar = 1; bar <= PARAMS.bars; bar++) {
  const chordIndex = (bar - 1) % PARAMS.chordRootsMidi.length;
  const chordRoot = PARAMS.chordRootsMidi[chordIndex];
  const timeAt = (slot) => stepTime(bar, slot);
  const rhythm = PARAMS.rhythm;
  const levels = PARAMS.percussionLevelsDb;
  const timbres = PARAMS.percussionTimbres;

  for (const slot of rhythm.kickSlots) {
    pitchDropHit(timeAt(slot), levels.kick, timbres.kick, PARAMS.instrumentPans.kick);
  }
  for (const slot of rhythm.bendirDumSlots) {
    pitchDropHit(timeAt(slot), levels.bendirDum, timbres.bendirDum, PARAMS.instrumentPans.bendirDum);
  }
  for (const slot of rhythm.bendirTapSlots) {
    noisySkinHit(timeAt(slot), levels.bendirTap, timbres.bendirTap, PARAMS.instrumentPans.bendirTap);
  }
  for (const slot of rhythm.derboukaDumSlots) {
    pitchDropHit(timeAt(slot), levels.derboukaDum, timbres.derboukaDum, PARAMS.instrumentPans.derboukaDum);
  }
  for (const slot of rhythm.derboukaTakSlots) {
    noisySkinHit(timeAt(slot), levels.derboukaTak, timbres.derboukaTak, slot === rhythm.derboukaTakSlots[0] ? PARAMS.instrumentPans.derboukaTakFirst : PARAMS.instrumentPans.derboukaTakSecond);
  }
  for (const slot of rhythm.handClapSlots) {
    handClap(timeAt(slot), levels.handClap, slot === rhythm.handClapSlots[0] ? PARAMS.instrumentPans.handClapFirst : PARAMS.instrumentPans.handClapSecond);
  }
  for (const slot of rhythm.riqOffbeatSlots) {
    riqJingle(timeAt(slot), levels.riqOffbeat, PARAMS.instrumentPans.riqOffbeat);
  }
  if (bar % rhythm.rollBarsEvery === 0) {
    for (const slot of rhythm.derboukaRollSlots) {
      noisySkinHit(timeAt(slot), levels.derboukaRoll, timbres.derboukaRoll, Number.isInteger(slot) ? PARAMS.instrumentPans.derboukaRollIntegerSlot : PARAMS.instrumentPans.derboukaRollFractionalSlot);
    }
    for (const slot of rhythm.riqRollSlots) {
      riqJingle(timeAt(slot), levels.riqRoll, PARAMS.instrumentPans.riqRoll);
    }
  }

  for (const [slot, interval] of PARAMS.bassPattern) {
    bassNote(chordRoot + interval, timeAt(slot), PARAMS.bassNoteDurationSec, PARAMS.bassLevelDb);
  }
  for (const slot of PARAMS.keysPatternSlots) {
    keysChord(chordRoot, PARAMS.chordVoicings[chordIndex], timeAt(slot));
  }

  const isSecondBar = (bar - 1) % 2 === 1;
  const repeatNumber = Math.floor((bar - 1) / 2) + 1;
  const useVariation = isSecondBar && PARAMS.hookVariationOnRepeats.includes(repeatNumber);
  const phraseName = !isSecondBar ? 'A' : (useVariation ? "B'" : 'B');
  const hookPhrase = !isSecondBar
    ? PARAMS.hookPhrases.barA
    : (useVariation ? PARAMS.hookPhrases.barBVariation : PARAMS.hookPhrases.barB);
  const answerPhrase = !isSecondBar
    ? PARAMS.answerPhrases.barA
    : (useVariation ? PARAMS.answerPhrases.barBVariation : PARAMS.answerPhrases.barB);

  for (const [slot, note, lengthEighths] of hookPhrase) {
    const time = timeAt(slot);
    const grace = PARAMS.hookGraceNotes.find(([name, graceSlot]) => name === phraseName && graceSlot === slot);
    if (grace) {
      fluteNote(grace[2], time - PARAMS.hookGraceLeadSec, PARAMS.hookGraceLengthSec, PARAMS.hookLevelsDb.grace);
    }
    const level = PARAMS.hookAccentSlots.includes(slot)
      ? PARAMS.hookLevelsDb.accent
      : PARAMS.hookLevelsDb.note;
    fluteNote(note, time, lengthEighths * eighthSec, level);
  }
  for (const [slot, note, lengthEighths] of answerPhrase) {
    answerNote(note, timeAt(slot), lengthEighths * eighthSec, PARAMS.answerLevelDb);
  }

  if (PARAMS.cartoonAccents.bars.includes(bar)) {
    slideWhistle(timeAt(PARAMS.cartoonAccents.slot));
  }
}

// Tiny equal-power cyclic blend hides the loop boundary while preserving the
// final fill and exact 16-bar arrangement length.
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
  bpm: PARAMS.bpm,
  scale: PARAMS.scaleName,
  bars: PARAMS.bars,
  barSeconds: barSec,
  durationSeconds: totalSamples / sr,
  samples: totalSamples,
  bytes: fs.statSync(output).size,
  masterGainDb: PARAMS.masterGainDb,
}, null, 2));
