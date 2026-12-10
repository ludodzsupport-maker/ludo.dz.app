// Deterministic, dependency-light procedural composition and MP3 render.
// Track 8 — "Rap DZ Toon": rap/hip-hop instrumental with Algerian spirit and
// Ludo's cartoon feel. Original composition, no samples, no vocals.
// Usage: npm install && npm run render (from this directory)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lamejs from '@breezystack/lamejs';

// ─── MUSICAL PARAMETERS ──────────────────────────────────────────────────────
// Single labeled constants block: every musical parameter of this track lives
// here (tempo, meter, scale, hook, bassline, drum patterns, levels, mix).
// Tune the track by editing only this block; the synth engines below read it.
const PARAMS = {
  title: 'Rap DZ Toon',
  outputFile: 'bgm-rap-dz-toon-loop.mp3',
  bpm: 94, // quarter-note BPM (spec: 92–96)
  meter: [4, 4], // beats per bar, beat unit
  bars: 16, // seamless loop length in bars (spec: 8 or 16)
  sampleRate: 44100,
  mp3BitrateKbps: 192,
  seed: 20261210,
  swing: 0.06, // light swing: off-beat eighths delayed by this fraction of a quarter note
  rootName: 'D',
  scaleName: 'D Hijaz (Phrygian dominant)',
  scaleSemitones: [0, 1, 4, 5, 7, 8, 10], // D Eb F# G A Bb C — Hijaz tetrachord + Phrygian-dominant upper half
  // 4-bar chord progression, one root per bar, repeated 4x over the 16-bar loop.
  // MIDI roots (low): D2, D2, Bb1, A1. Marimba/bass offsets below are relative to these.
  chordRootsMidi: [38, 38, 34, 33],
  // ── HOOK: 2-bar monophonic lead, looped, with a variation bar ─────────────
  // Phrases are [eighth-slot (0-7), MIDI note, length in eighths]. Slots sit on
  // the bar grid (bar 1 of the loop = the first slot 0), so the phrase is always
  // bar-aligned and the loop point falls exactly on the grid.
  // Notes: D4 62, Eb4 63, F#4 66, G4 67, A4 69, Bb4 70 (D Hijaz degrees).
  // Bar A  (degrees 1 2 3 4 | 3 . 2 3): D  Eb  F#  G  |  F# —— . Eb  F#
  // Bar B  (degrees 5 b6 5 4 | 3 . 2 1): A  Bb  A  G  |  F# —— . Eb  D
  // Bar B' (variation, degrees b6 . 5 4 | 5 . b6 5): Bb — . A  G  |  A —— . Bb  A
  hookPhrases: {
    barA: [[0, 62, 0.9], [1, 63, 0.9], [2, 66, 0.9], [3, 67, 0.9], [4, 66, 1.9], [6, 63, 0.9], [7, 66, 0.9]],
    barB: [[0, 69, 0.9], [1, 70, 0.9], [2, 69, 0.9], [3, 67, 0.9], [4, 66, 1.9], [6, 63, 0.9], [7, 62, 1.5]],
    barBVariation: [[0, 70, 1.7], [2, 69, 0.9], [3, 67, 0.9], [4, 69, 1.9], [6, 70, 0.9], [7, 69, 1.3]],
  },
  // Which 2-bar repeats of the 8 in the loop use bar B' instead of bar B.
  hookVariationOnRepeats: [3, 6],
  hookAccentSlots: [0, 4], // slots that get the brighter accent level
  // Gasba/mandole ornaments: [bar ("A" | "B"), slot, grace MIDI] played a hair
  // before the main note (appoggiatura from above, the way a gasba player leans
  // into a note).
  hookGraceNotes: [["A", 4, 67], ["B", 0, 70], ["B'", 0, 69]],
  hookGraceLeadSec: 0.035, // grace note onset, this far before its main note
  hookGraceLengthSec: 0.07,
  // Notes that slide into pitch: [bar, slot]. Implemented as a short upward
  // string bend that settles in ~75 ms (mandole/oud slide).
  hookSlideNotes: [["B", 7], ["B'", 7]],
  // Timbre: one voice only — a bouncy mandole-like plucked string blended with a
  // soft mallet body. All of it is a single note at a time, no doubling.
  hookTimbre: {
    pluckMix: 0.55,        // 0 = pure mallet, 1 = pure plucked string
    pluckBrightness: 0.52, // string damping / high partials
    malletDecay: 9.5,      // exponential body decay (1/s): soft, bouncy
    malletOvertone: 0.30,  // ~3.98x mallet partial (cartoon sparkle, still soft)
    octaveMix: 0.16,       // soft octave-up sine inside the same voice
    chiff: 0.22,           // 4 ms mallet chiff
    vibratoHz: 5.1,        // gentle cartoon vibrato on the body
    vibratoCents: 11,
    tailFactor: 1.45,      // rendered tail = written length x this
  },
  hookLevelsDb: { note: -8.6, accent: -6.9, grace: -17.5 },
  // Very soft pad on each bar's root, under the hook (low gain, filtered).
  hookDrone: {
    enabled: true,
    octaveOffset: 12,  // chord root + 12: D3 / Bb2 / A2
    gainDb: -28,
    detuneCents: 4,    // slight second-oscillator detune for width
    lowpassHz: 700,
    attackSec: 0.16,
    releaseSec: 0.26,  // release runs into the next bar, keeping the pad seamless
  },
  // Bouncy staccato bass: [eighth slot, semitone offset from chord root].
  bassPattern: [[0, 0], [2, 0], [3, 12], [4, 0], [6, 7], [7, 0]],
  bassNoteDurationSec: 0.17,
  // Playful marimba/pizzicato layer: [eighth slot, semitone offset from chord
  // root + 24] staccato chord-tone stabs on the off-beats.
  marimbaPattern: [[1, 12], [3, 7], [5, 12], [7, 4]],
  marimbaNoteDurationSec: 0.22,
  // Boom-bap/trap hybrid drums, eighth-note slots within a bar (0–7).
  kickSlots: [0, 3, 4], // derbouka "dum" (low) on 1, the "and" of 2, and 3
  snareSlots: [2, 6], // derbouka "tak" (sharp) on beats 2 and 4
  rimSlot: 5, // extra light tak on the "and" of 3
  ghostSnareSlot: 7, // trap ghost snare, only on even bars
  hatSlots: [0, 1, 2, 3, 4, 5, 6, 7], // qarqabou-like metallic shaker on every eighth
  hatRollBarsEvery: 4, // on every 4th bar, add 16th-note hat doubles in the last beat
  hatRollSlots: [6.5, 7.5],
  // Per-hit nominal levels (dBFS, before master gain). Tune balance here.
  levelsDb: {
    marimba: -20.5,
    bass: -14,
    kick: -10,
    snare: -13,
    ghostSnare: -22,
    rim: -20,
    hatAccent: -23,
    hatOffAccent: -26,
    hatRoll: -29,
  },
  masterGainDb: 3.9,
  masterLimiter: { ceiling: 0.50, ratio: 6 },
  masterLowpassHz: 15000, // gentle top-end tame: no harsh highs
  seamCrossfadeMs: 50, // equal-power cyclic blend hiding the loop boundary
};
// ─── End of MUSICAL PARAMETERS ───────────────────────────────────────────────

const here = path.dirname(fileURLToPath(import.meta.url));
const sr = PARAMS.sampleRate;
const quarterSec = 60 / PARAMS.bpm;
const eighthSec = quarterSec / 2;
const barSec = quarterSec * PARAMS.meter[0];
const totalSamples = Math.round(barSec * PARAMS.bars * sr);
const L = new Float32Array(totalSamples), R = new Float32Array(totalSamples);
let seed = PARAMS.seed >>> 0;
function rand() { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; }
const hz = n => 440 * 2 ** ((n - 69) / 12);
const amp = db => 10 ** (db / 20);
const panGains = p => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
function placeMono(start, sig, level, pan = 0) {
  const [gl, gr] = panGains(pan), end = Math.min(L.length, start + sig.length);
  for (let i = Math.max(0, start), j = Math.max(0, -start); i < end; i++, j++) { L[i] += sig[j] * level * gl; R[i] += sig[j] * level * gr; }
}
// Timing with light swing: off-beat eighth slots (odd slots) are delayed.
function stepTime(bar, slot) {
  const swung = slot % 2 === 1 ? slot * eighthSec + PARAMS.swing * quarterSec : slot * eighthSec;
  return (bar - 1) * barSec + swung;
}
// Karplus–Strong pizzicato string (mandole-like): noise excitation, averaged
// delay-line feedback, modest saturation. `bend` = brief upward string bend
// settling to the written pitch (slide ornament).
function pluck(note, duration, brightness = 0.48, bend = 0) {
  const f = hz(note), baseDelay = sr / f, ring = new Float32Array(Math.ceil(baseDelay * 1.06) + 3);
  for (let i = 0; i < Math.ceil(baseDelay); i++) ring[i] = rand() * (0.7 + 0.3 * Math.sin(Math.PI * i / baseDelay));
  const n = Math.max(1, Math.round(duration * sr)), out = new Float32Array(n); let idx = 0, lp = 0;
  const decay = 0.9962 - (1 - brightness) * 0.002;
  for (let i = 0; i < n; i++) {
    const bendEnv = bend ? Math.exp(-i / (sr * 0.075)) : 0;
    const delay = baseDelay * (1 + 0.045 * bendEnv);
    let read = idx - delay; while (read < 0) read += ring.length;
    const ri = Math.floor(read), frac = read - ri;
    const a = ring[ri], b = ring[(ri + 1) % ring.length];
    const c = ring[(ri + ring.length - 1) % ring.length];
    lp = 0.5 * ((a + (b - a) * frac) + c);
    ring[idx] = lp * decay; idx = (idx + 1) % ring.length;
    const env = Math.exp(-i / (sr * (0.34 + duration * 0.40))) * (1 - Math.exp(-i / (sr * 0.0025)));
    const x = lp * env;
    out[i] = Math.tanh((x + x * x * x * 0.7) * 1.75);
  }
  return out;
}
function pluckNote(note, t, dur, levelDb, pan = 0, brightness = 0.45, bend = 0) {
  placeMono(Math.round(t * sr), pluck(note, dur, brightness, bend), amp(levelDb), pan);
}
// Marimba body (buffer): sine fundamental + fast-decaying ~3.98x overtone + chiff.
function marimbaRaw(note, dur, { decay = 14, overtone = 0.38, chiff = 0.25 } = {}) {
  const n = Math.max(1, Math.ceil(dur * sr)), sig = new Float32Array(n), f = hz(note);
  for (let i = 0; i < n; i++) {
    const time = i / sr;
    const env = (1 - Math.exp(-time * 600)) * Math.exp(-time * decay);
    const over = Math.exp(-time * 55) * overtone;
    const chiffNoise = i < sr * 0.004 ? rand() * chiff * (1 - i / (sr * 0.004)) : 0;
    sig[i] = (Math.sin(2 * Math.PI * f * time) + over * Math.sin(2 * Math.PI * f * 3.98 * time) + chiffNoise) * env;
  }
  return sig;
}
function marimbaNote(note, t, dur, levelDb, pan = 0) {
  placeMono(Math.round(t * sr), marimbaRaw(note, dur), amp(levelDb), pan);
}
// Hook voice — ONE monophonic note at a time: mandole-like plucked string
// blended with a soft mallet body (same buffer, so it can never double the
// melody). `bend` adds the short upward slide that settles into pitch.
function hookVoice(note, durSec, bend = false) {
  const T = PARAMS.hookTimbre;
  const dur = Math.max(durSec * T.tailFactor, 0.18);
  const ks = pluck(note, dur, T.pluckBrightness, bend ? 1 : 0);
  const n = ks.length, out = new Float32Array(n), f = hz(note);
  const vibRatio = 2 ** (T.vibratoCents / 1200) - 1;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const vib = 1 + vibRatio * Math.sin(2 * Math.PI * T.vibratoHz * t);
    phase += 2 * Math.PI * f * vib / sr;
    const env = (1 - Math.exp(-t * 500)) * Math.exp(-t * T.malletDecay);
    const body = Math.sin(phase) + T.octaveMix * Math.sin(2 * phase) +
      T.malletOvertone * Math.exp(-t * 42) * Math.sin(3.98 * phase) +
      (i < sr * 0.004 ? rand() * T.chiff * (1 - i / (sr * 0.004)) : 0);
    out[i] = T.pluckMix * ks[i] + (1 - T.pluckMix) * body * env;
  }
  return out;
}
function hookNote(note, t, durSec, levelDb, bend = false) {
  placeMono(Math.round(t * sr), hookVoice(note, durSec, bend), amp(levelDb), 0);
}
// Very soft root pad under the hook, one note per bar, filtered and detuned.
function droneNote(rootMidi, t, durSec, pan = 0) {
  const D = PARAMS.hookDrone, n = Math.max(1, Math.ceil((durSec + D.releaseSec) * sr));
  const f = hz(rootMidi + D.octaveOffset), f2 = f * 2 ** (D.detuneCents / 1200), sig = new Float32Array(n);
  const a = 1 - Math.exp(-2 * Math.PI * D.lowpassHz / sr);
  let phase = 0, phase2 = 0, lp = 0;
  for (let i = 0; i < n; i++) {
    const time = i / sr;
    phase += 2 * Math.PI * f / sr; phase2 += 2 * Math.PI * f2 / sr;
    const attack = 1 - Math.exp(-time / (D.attackSec / 3));
    const release = time > durSec ? Math.max(0, 1 - (time - durSec) / D.releaseSec) : 1;
    lp += a * ((Math.sin(phase) + 0.6 * Math.sin(phase2)) * attack * release - lp);
    sig[i] = lp;
  }
  placeMono(Math.round(t * sr), sig, amp(D.gainDb), pan);
}
// Bouncy staccato bass: sine + soft harmonics, short decaying envelope.
function bassNote(note, t, dur, levelDb) {
  const n = Math.ceil(dur * sr), sig = new Float32Array(n), f = hz(note), phase = rand() * 6.28;
  for (let i = 0; i < n; i++) {
    const time = i / sr, e = (1 - Math.exp(-time * 400)) * Math.exp(-time * 16);
    sig[i] = (Math.sin(2 * Math.PI * f * time + phase) + 0.22 * Math.sin(4 * Math.PI * f * time + phase * 0.7) + 0.07 * Math.sin(6 * Math.PI * f * time)) * e;
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), 0);
}
// Derbouka "dum": low sine pitch-drop thump.
function kick(t, levelDb) {
  const n = Math.round(sr * 0.26), sig = new Float32Array(n); let phase = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, f = 130 * Math.pow(42 / 130, Math.min(1, u * 3.2));
    phase += 2 * Math.PI * f / sr;
    const click = i < sr * 0.003 ? rand() * 0.3 : 0;
    sig[i] = (Math.sin(phase) * 0.95 + click) * Math.exp(-i / (sr * 0.055));
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), 0);
}
// Derbouka "tak": sharp noise snap + skin body.
function snare(t, levelDb, pan = 0) {
  const n = Math.round(sr * 0.18), sig = new Float32Array(n); let lp = 0, hp = 0;
  for (let i = 0; i < n; i++) {
    lp = 0.35 * lp + 0.65 * rand(); hp = rand() - lp;
    const body = Math.sin(2 * Math.PI * 185 * i / sr) * Math.exp(-i / (sr * 0.03)) * 0.5;
    sig[i] = (hp * 0.8 + body) * Math.exp(-i / (sr * 0.045));
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), pan);
}
// Light rim tak: short high tick.
function rim(t, levelDb) {
  const n = Math.round(sr * 0.06), sig = new Float32Array(n);
  for (let i = 0; i < n; i++) sig[i] = (Math.sin(2 * Math.PI * 920 * i / sr) * 0.6 + rand() * 0.4) * Math.exp(-i / (sr * 0.012));
  placeMono(Math.round(t * sr), sig, amp(levelDb), 0.25);
}
// Qarqabou-like metallic shaker hi-hat: inharmonic partials + highpassed noise,
// kept short and moderate so the top end never turns harsh.
function hat(t, levelDb, pan = 0) {
  const n = Math.round(sr * 0.05), sig = new Float32Array(n);
  const partials = [[6230, 1], [8410, 0.7], [10980, 0.5], [13200, 0.3]];
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp = 0.12 * lp + 0.88 * rand();
    let v = (rand() - lp) * 0.35;
    for (const [f, a] of partials) v += a * Math.sin(2 * Math.PI * f * i / sr + rand() * 0.01);
    sig[i] = v * Math.exp(-i / (sr * 0.011));
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), pan);
}

for (let bar = 1; bar <= PARAMS.bars; bar++) {
  const chordRoot = PARAMS.chordRootsMidi[(bar - 1) % PARAMS.chordRootsMidi.length];
  // Drums
  for (const slot of PARAMS.kickSlots) kick(stepTime(bar, slot), PARAMS.levelsDb.kick);
  for (const slot of PARAMS.snareSlots) snare(stepTime(bar, slot), PARAMS.levelsDb.snare);
  if (bar % 2 === 0) snare(stepTime(bar, PARAMS.ghostSnareSlot), PARAMS.levelsDb.ghostSnare, -0.2);
  rim(stepTime(bar, PARAMS.rimSlot), PARAMS.levelsDb.rim);
  for (const slot of PARAMS.hatSlots) {
    const accent = slot % 2 === 0;
    hat(stepTime(bar, slot), accent ? PARAMS.levelsDb.hatAccent : PARAMS.levelsDb.hatOffAccent, slot % 2 === 0 ? -0.3 : 0.3);
  }
  if (bar % PARAMS.hatRollBarsEvery === 0) {
    for (const slot of PARAMS.hatRollSlots) hat(stepTime(bar, slot), PARAMS.levelsDb.hatRoll, 0.15);
  }
  // Bass + marimba
  for (const [slot, offset] of PARAMS.bassPattern) bassNote(chordRoot + offset, stepTime(bar, slot), PARAMS.bassNoteDurationSec, PARAMS.levelsDb.bass);
  PARAMS.marimbaPattern.forEach(([slot, offset], i) => {
    marimbaNote(chordRoot + 24 + offset, stepTime(bar, slot), PARAMS.marimbaNoteDurationSec, PARAMS.levelsDb.marimba, i % 2 === 0 ? -0.2 : 0.2);
  });
  // Hook: bar A on odd bars, bar B (or the variation bar B') on even bars.
  const hookBarIndex = (bar - 1) % 2;
  const repeatNumber = Math.floor((bar - 1) / 2) + 1;
  const useVariation = hookBarIndex === 1 && PARAMS.hookVariationOnRepeats.includes(repeatNumber);
  const hookName = hookBarIndex === 0 ? "A" : (useVariation ? "B'" : "B");
  const hookPhrase = hookBarIndex === 0 ? PARAMS.hookPhrases.barA
    : (useVariation ? PARAMS.hookPhrases.barBVariation : PARAMS.hookPhrases.barB);
  for (const [slot, note, lengthEighths] of hookPhrase) {
    const t = stepTime(bar, slot);
    const grace = PARAMS.hookGraceNotes.find(([name, graceSlot]) => name === hookName && graceSlot === slot);
    if (grace) hookNote(grace[2], t - PARAMS.hookGraceLeadSec, PARAMS.hookGraceLengthSec, PARAMS.hookLevelsDb.grace);
    const bend = PARAMS.hookSlideNotes.some(([name, slideSlot]) => name === hookName && slideSlot === slot);
    const accent = PARAMS.hookAccentSlots.includes(slot);
    hookNote(note, t, lengthEighths * eighthSec, accent ? PARAMS.hookLevelsDb.accent : PARAMS.hookLevelsDb.note, bend);
  }
  // Soft root pad under the hook.
  if (PARAMS.hookDrone.enabled) droneNote(chordRoot, stepTime(bar, 0), barSec, 0);
}

// Tiny equal-power cyclic blend hides the final decay boundary while preserving the musical fill.
const fadeN = Math.round(sr * PARAMS.seamCrossfadeMs / 1000);
for (let i = 0; i < fadeN; i++) {
  const u = (i + 1) / (fadeN + 1), a = Math.cos(u * Math.PI / 2), b = Math.sin(u * Math.PI / 2), end = totalSamples - fadeN + i;
  L[end] = L[end] * a + L[i] * b; R[end] = R[end] * a + R[i] * b;
}
// Gentle master lowpass (no harsh highs), soft saturation, then a ceiling limiter.
const lpAlpha = 1 - Math.exp(-2 * Math.PI * PARAMS.masterLowpassHz / sr);
let lpL = 0, lpR = 0;
const master = amp(PARAMS.masterGainDb);
for (let i = 0; i < totalSamples; i++) {
  lpL += lpAlpha * (L[i] - lpL); lpR += lpAlpha * (R[i] - lpR);
  let l = Math.tanh(lpL * master * 1.16) / Math.tanh(1.16), r = Math.tanh(lpR * master * 1.16) / Math.tanh(1.16);
  const peak = Math.max(Math.abs(l), Math.abs(r));
  if (peak > PARAMS.masterLimiter.ceiling) {
    const limited = PARAMS.masterLimiter.ceiling + (peak - PARAMS.masterLimiter.ceiling) / PARAMS.masterLimiter.ratio, gain = limited / peak;
    l *= gain; r *= gain;
  }
  L[i] = l; R[i] = r;
}
// Stereo MP3 at 192 kb/s. Feed bounded Int16 blocks to LAME.
const enc = new lamejs.Mp3Encoder(2, sr, PARAMS.mp3BitrateKbps), chunks = [], block = 1152;
for (let off = 0; off < totalSamples; off += block) {
  const n = Math.min(block, totalSamples - off), l = new Int16Array(n), r = new Int16Array(n);
  for (let j = 0; j < n; j++) { l[j] = Math.max(-32768, Math.min(32767, Math.round(L[off + j] * 32767))); r[j] = Math.max(-32768, Math.min(32767, Math.round(R[off + j] * 32767))); }
  const out = enc.encodeBuffer(l, r); if (out.length) chunks.push(Buffer.from(out));
}
const tail = enc.flush(); if (tail.length) chunks.push(Buffer.from(tail));
const output = path.resolve(here, '../../../artifacts/ludo-dz/public/sounds', PARAMS.outputFile);
fs.writeFileSync(output, Buffer.concat(chunks));
console.log(JSON.stringify({ output, title: PARAMS.title, bpm: PARAMS.bpm, bars: PARAMS.bars, barSeconds: barSec, durationSeconds: totalSamples / sr, samples: totalSamples, bytes: fs.statSync(output).size, masterGainDb: PARAMS.masterGainDb }, null, 2));
