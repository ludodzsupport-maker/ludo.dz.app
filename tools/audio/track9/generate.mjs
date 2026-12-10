// Deterministic, dependency-light procedural composition and MP3 render.
// Track 9 — "Hook DZ": hip-hop instrumental with Algerian spirit (Nahawand
// harmonic minor) and Ludo's cartoon feel, built as an earworm — one tiny
// motif, many repeats, call and response. Original composition, no samples,
// no vocals, nothing derived from existing songs.
// Usage: npm install && npm run render (from this directory)
//        MUTE_HOOK=1 npm run render  → render without hook+drone (analysis)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lamejs from '@breezystack/lamejs';

// ─── MUSICAL PARAMETERS ──────────────────────────────────────────────────────
// Single labeled constants block: every musical parameter of this track lives
// here (tempo, swing, scale, hook motif and rhythm, answer notes, bass motif,
// variation schedule, drum slots, per-hit levels, timbres, master chain).
// Tune the track by editing only this block; the synth engines below read it.
const PARAMS = {
  title: 'Hook DZ',
  outputFile: 'bgm-hook-dz-loop.mp3',
  bpm: 100, // quarter-note BPM (spec: 98–104), half-time groove
  meter: [4, 4], // beats per bar, beat unit
  bars: 16, // seamless loop length in bars (spec: 16)
  sampleRate: 44100,
  mp3BitrateKbps: 192,
  seed: 20261211,
  swing: 0.06, // light swing: off-beat eighths delayed by this fraction of a quarter note
  rootName: 'A',
  scaleName: 'A Nahawand (harmonic minor, raised 7th)',
  scaleSemitones: [0, 2, 3, 5, 7, 8, 11], // A B C D E F G# — raised 7th (G#) is the Nahawand colour
  // 4-bar harmony i–i–iv–V, one root per bar, repeated 4x over the 16-bar loop.
  // The V bar (E major, with G# in third/bass) pulls back into i at every
  // 4-bar boundary and at the loop seam. Offsets below are relative to these.
  chordRootsMidi: [45, 45, 38, 40], // A2, A2, D2, E2 — phone-speaker friendly
  chordThirdOffsets: [3, 3, 3, 4], // C3, C3, F2, G#2 (the E chord's raised 7th)
  chordFifthOffsets: [7, 7, 7, 7], // E3, E3, A2, B2

  // ── HOOK: the earworm motif, one bar, monophonic lead ─────────────────────
  // Phrases are [eighth-slot (0–7), MIDI note, length in eighths]. Slot 0 of
  // bar 1 is the first sample, so every phrase is bar-aligned and the loop
  // point falls exactly on the phrase boundary. Notes: A3 57, B3 59, C4 60,
  // D4 62, E4 64, E5 76 (A harmonic-minor degrees).
  //   motifA rhythm: short short LONG — . LEAP 16th [breath] final
  //                  (1/8  1/8  1/4)  (1/8) (1/8) (1/16) (1/16 rest) (1/8)
  //   motifA degrees: 1 2 3 | 2 5 4 3   (A3 B3 C4 | B3 E4 D4 C4)
  //   motifB degrees: 3 2 1 | 1 4 3 2   (C4 B3 A3 | A3 D4 C4 B3)
  // The ONE signature leap (a perfect fourth, B3→E4 / A3→D4) lands on the
  // syncopated "and of 3" (slot 5) and is answered by a stepwise descent;
  // a 1/16 anticipatory rest (the breath) sits right before the final note.
  hookPhrases: {
    motifA: [[0, 57, 0.9], [1, 59, 0.9], [2, 60, 1.9], [4, 59, 0.9], [5, 64, 0.9], [6, 62, 0.5], [7, 60, 0.9]],
    motifB: [[0, 60, 0.9], [1, 59, 0.9], [2, 57, 1.9], [4, 57, 0.9], [5, 62, 0.9], [6, 60, 0.5], [7, 59, 0.9]],
    motifAOctaveFlick: [[0, 57, 0.9], [1, 59, 0.9], [2, 60, 1.9], [4, 59, 0.9], [5, 64, 0.4], [5.5, 76, 0.4], [6, 62, 0.5], [7, 60, 0.9]],
  },
  // Loop form (16 bars): A (bars 1–8, motifA) · A again · B answer section
  // (bars 9–12, motifB — arrangement thins) · A with signature variation
  // (bars 13–16, motifA + slide into every leap). The motif or its answer
  // plays on 16 of 16 bars and is audible from bar 1, slot 0.
  hookSection: { aEnd: 8, bStart: 9, bEnd: 12, aPrimeStart: 13 },
  hookAccentSlots: [0, 5], // downbeat + the signature leap get the brighter accent level
  // Variation schedule — one tiny surprise every 4 bars, never breaking the
  // predictability of the loop:
  //   bar 4  : gasba grace note leaning into the long C4 (+ answer tag + hat roll)
  //   bar 8  : octave flick on the signature leap (E4→E5, 16ths) (+ grace/tag/roll)
  //   bar 12 : one-beat drum drop-out on beat 3, drums return on beat 4 (+ roll)
  //   bar 16 : cartoon pitch-slide "boing" on the last beat (+ hat roll)
  // and the A' section (bars 13–16) ornaments every leap with a short slide.
  flickBar: 8,
  dropOutBar: 12,
  boingBar: 16,
  boingSlot: 7.5,
  tagBars: [4, 8, 12, 16], // phrase ends: answer 2-note tag + rim tak + hat roll
  thinBars: [9, 10], // start of the B section: kick simplified, hats on quarters
  bSectionBars: [9, 10, 11, 12], // drone + frame dum out; answer silent on 9–10
  answerSilentBars: [9, 10],
  // Gasba/mandole ornaments: [bar, slot, grace MIDI] played a hair before the
  // main note (appoggiatura from above), and [bar, slot] notes that slide in.
  hookGraceNotes: [[4, 2, 62], [8, 2, 62]],
  hookGraceLeadSec: 0.035,
  hookGraceLengthSec: 0.07,
  hookSlideBars: [13, 14, 15, 16],
  hookSlideSlot: 5, // the leap note slides into pitch (short mandole slide)
  // Timbre: one voice at a time — a bright mandole/qanun-like plucked string
  // blended with a soft mallet body. Single note at a time, no doubling.
  hookTimbre: {
    pluckMix: 0.68, // 0 = pure mallet, 1 = pure plucked string
    pluckBrightness: 0.58, // string damping / high partials
    malletDecay: 8.5, // exponential body decay (1/s): soft, bouncy
    malletOvertone: 0.26, // ~3.98x mallet partial (cartoon sparkle, still soft)
    octaveMix: 0.12, // soft octave-up sine inside the same voice
    chiff: 0.2, // 4 ms mallet chiff
    vibratoHz: 5.6, // gentle cartoon vibrato on the body
    vibratoCents: 9,
    tailFactor: 1.4, // rendered tail = written length x this
  },
  hookLevelsDb: { note: -8.8, accent: -7.0, grace: -17.0 },
  // Very soft root pad under the hook (out during the B section).
  hookDrone: {
    enabled: true,
    octaveOffset: 12, // chord root + 12: A3 / D3 / E3
    gainDb: -29,
    detuneCents: 4, // slight second-oscillator detune for width
    lowpassHz: 700,
    attackSec: 0.16,
    releaseSec: 0.26, // release runs into the next bar, keeping the pad seamless
  },

  // ── ANSWER voice (call & response): short pizzicato/marimba stabs ─────────
  // Answers the hook on the off-beats: slot 3 ("and of 2", under the hook's
  // held note), slot 6.5 (inside the hook's breath), plus the second note of
  // the 2-note tag on phrase ends. [slot, semitone offset from chord root].
  answerPattern: [[3, 19], [6.5, 12]],
  answerTagNote: [7.5, 19], // tag pair = slots 6.5 + 7.5, the track's signature
  answerNoteDurationSec: 0.22,
  answerTagDurationSec: 0.15,
  answerTimbre: {
    pluckMix: 0.55, // short plucked string + soft mallet body
    pluckBrightness: 0.62,
    bodyDecay: 15,
    bodyOvertone: 0.24,
    chiff: 0.18,
    releaseSec: 0.14, // keeps the stabs short so the hook's breath stays open
  },
  answerLevelsDb: { note: -17.5, tag: -16.5 },
  answerPan: 0.3, // sits opposite-ish the hook's centre for depth

  // ── BASS: simple 2-bar melodic motif, interlocking with the hook ─────────
  // Odd bars: root — root — fifth (the fifth doubles the leap beat, slot 5).
  // Even bars: root — third — root (syncopated third on "and of 2" fills the
  // hook's held note). [slot, semitone offset from chord root]; the third of
  // each chord is read from chordThirdOffsets, so the E bar plays G#.
  bassPatternOdd: [[0, 0], [3, 0], [5, 7]],
  bassPatternEven: [[0, 0], [3, 3], [6, 0]],
  bassNoteDurationSec: 0.19,
  bassPitchGlide: { semitones: 2, ms: 22 }, // subtle 808-style onset glide

  // ── DRUMS: half-time groove (tak on beat 3), syncopated dum ──────────────
  // Derbouka/bendir layer: low "dum" = kick, sharp "tak" = snare, plus a soft
  // bendir frame dum on even bars. Qarqabou-like metallic shaker on the hats.
  drums: {
    kickSlots: [0, 3, 5], // dum: 1, "and of 2", "and of 3" (syncopated)
    kickSlotsThin: [0, 3], // B-section / drop-out bars
    snareSlot: 4, // tak: beat 3 → half-time feel
    rimSlot: 7, // light tak on "and of 4", phrase-end bars only
    frameDumSlot: 6, // bendir dum on beat 4 of even bars (2-bar groove)
    frameDumBarsEvery: 2,
    hatSlots: [0, 1, 2, 3, 4, 5, 6, 7], // qarqabou shaker on every eighth
    hatSlotsThin: [0, 2, 4, 6], // B-section: quarters only
    hatSlotsDropOut: [0, 1, 2, 3, 6, 7], // drop-out bar: beat 3 silent
    hatRollBarsEvery: 4, // micro-surprise: 16th doubles on the last beat
    hatRollSlots: [6.5, 7.5],
  },
  // Per-hit nominal levels (dBFS, before master gain). Tune balance here.
  levelsDb: {
    bass: -14,
    kick: -10,
    snare: -13,
    rim: -21,
    frameDum: -26,
    hatAccent: -24,
    hatOffAccent: -27,
    hatRoll: -30,
    boing: -21,
  },
  boing: { startHz: 250, endHz: 520, sweepSec: 0.06, decaySec: 0.07, durationSec: 0.17 },

  // ── MASTER ────────────────────────────────────────────────────────────────
  masterGainDb: 6.5, // tune so the decoded MP3 lands at −16.1 LUFS
  masterLimiter: { ceiling: 0.5, ratio: 6 },
  masterLowpassHz: 15000, // gentle top-end tame: no harsh highs
  masterPeakCeilingDb: -6.5, // final source-peak trim → decoded true peak < −3 dBTP
  seamCrossfadeMs: 50, // equal-power cyclic blend hiding the loop boundary
};
// ─── End of MUSICAL PARAMETERS ───────────────────────────────────────────────

const MUTE_HOOK = !!process.env.MUTE_HOOK; // analysis render: hook + drone muted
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
// Fractional (16th) slots are not swung, exactly like tracks 1–8.
function stepTime(bar, slot) {
  const swung = slot % 2 === 1 ? slot * eighthSec + PARAMS.swing * quarterSec : slot * eighthSec;
  return (bar - 1) * barSec + swung;
}
// Karplus–Strong pizzicato string (mandole/qanun-like): noise excitation,
// averaged delay-line feedback, modest saturation. `bend` = brief upward
// string bend settling to the written pitch (slide ornament).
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
// Hybrid voice — ONE monophonic note at a time: plucked string blended with
// a soft mallet body (same buffer, so it can never double the melody).
// `bend` adds the short upward slide that settles into pitch.
function hybridVoice(note, durSec, T, bend = false) {
  const dur = Math.max(durSec * T.tailFactor, 0.16);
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
  if (MUTE_HOOK) return;
  placeMono(Math.round(t * sr), hybridVoice(note, durSec, PARAMS.hookTimbre, bend), amp(levelDb), 0);
}
// Answer voice: short pizzicato/marimba stab (its own timbre block).
function answerNote(note, t, durSec, levelDb, pan) {
  const T = PARAMS.answerTimbre;
  const dur = Math.max(durSec, 0.14);
  const ks = pluck(note, dur, T.pluckBrightness, 0);
  const n = ks.length, out = new Float32Array(n), f = hz(note);
  for (let i = 0; i < n; i++) {
    const time = i / sr;
    const env = (1 - Math.exp(-time * 600)) * Math.exp(-time * T.bodyDecay);
    const body = Math.sin(2 * Math.PI * f * time) +
      T.bodyOvertone * Math.exp(-time * 46) * Math.sin(2 * Math.PI * f * 3.98 * time) +
      (i < sr * 0.004 ? rand() * T.chiff * (1 - i / (sr * 0.004)) : 0);
    out[i] = (T.pluckMix * ks[i] + (1 - T.pluckMix) * body * env) * Math.exp(-time / T.releaseSec);
  }
  placeMono(Math.round(t * sr), out, amp(levelDb), pan);
}
// Very soft root pad under the hook, one note per bar, filtered and detuned.
function droneNote(rootMidi, t, durSec, pan = 0) {
  if (MUTE_HOOK) return;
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
// Bouncy 808-style bass: sine + soft harmonics, short envelope, subtle
// onset pitch glide so it stays melodic and clean on phone speakers.
function bassNote(note, t, dur, levelDb) {
  const n = Math.ceil(dur * sr), sig = new Float32Array(n), f = hz(note);
  const G = PARAMS.bassPitchGlide, glideN = Math.max(1, Math.round(G.ms / 1000 * sr));
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const time = i / sr;
    const g = i < glideN ? (1 - i / glideN) : 0; // 1 → 0 over the glide
    const fi = f * 2 ** ((G.semitones * g) / 12);
    phase += 2 * Math.PI * fi / sr;
    const e = (1 - Math.exp(-time * 400)) * Math.exp(-time * 16);
    sig[i] = (Math.sin(phase) + 0.22 * Math.sin(2 * phase) + 0.07 * Math.sin(3 * phase)) * e;
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), 0);
}
// Derbouka "dum": low sine pitch-drop thump.
function kick(t, levelDb) {
  const n = Math.round(sr * 0.28), sig = new Float32Array(n); let phase = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, f = 138 * Math.pow(46 / 138, Math.min(1, u * 3.2));
    phase += 2 * Math.PI * f / sr;
    const click = i < sr * 0.003 ? rand() * 0.3 : 0;
    sig[i] = (Math.sin(phase) * 0.95 + click) * Math.exp(-i / (sr * 0.062));
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), 0);
}
// Derbouka "tak": sharp noise snap + skin body (half-time snare/clap).
function snare(t, levelDb, pan = 0) {
  const n = Math.round(sr * 0.18), sig = new Float32Array(n); let lp = 0, hp = 0;
  for (let i = 0; i < n; i++) {
    lp = 0.35 * lp + 0.65 * rand(); hp = rand() - lp;
    const body = Math.sin(2 * Math.PI * 178 * i / sr) * Math.exp(-i / (sr * 0.03)) * 0.5;
    sig[i] = (hp * 0.8 + body) * Math.exp(-i / (sr * 0.045));
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), pan);
}
// Light rim tak: short high tick (phrase ends only, kept soft).
function rim(t, levelDb) {
  const n = Math.round(sr * 0.06), sig = new Float32Array(n);
  for (let i = 0; i < n; i++) sig[i] = (Math.sin(2 * Math.PI * 900 * i / sr) * 0.6 + rand() * 0.4) * Math.exp(-i / (sr * 0.012));
  placeMono(Math.round(t * sr), sig, amp(levelDb), 0.25);
}
// Bendir frame "dum": soft low frame-drum thud on beat 4 of even bars.
function frameDum(t, levelDb) {
  const n = Math.round(sr * 0.11), sig = new Float32Array(n); let phase = 0;
  for (let i = 0; i < n; i++) {
    const f = 122 * Math.pow(96 / 122, Math.min(1, i / (sr * 0.05)));
    phase += 2 * Math.PI * f / sr;
    const click = i < sr * 0.002 ? rand() * 0.18 : 0;
    sig[i] = (Math.sin(phase) * 0.9 + click) * Math.exp(-i / (sr * 0.04));
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), -0.15);
}
// Qarqabou-like metallic shaker hi-hat: inharmonic partials + highpassed
// noise, kept short and moderate so the top end never turns harsh.
function hat(t, levelDb, pan = 0) {
  const n = Math.round(sr * 0.05), sig = new Float32Array(n);
  const partials = [[5900, 1], [8100, 0.7], [10600, 0.5], [12800, 0.3]];
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp = 0.12 * lp + 0.88 * rand();
    let v = (rand() - lp) * 0.35;
    for (const [f, a] of partials) v += a * Math.sin(2 * Math.PI * f * i / sr + rand() * 0.01);
    sig[i] = v * Math.exp(-i / (sr * 0.011));
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), pan);
}
// Cartoon "boing": quick pitch-slide up, soft and mid-register (bar 16 only).
function boing(t, levelDb) {
  const B = PARAMS.boing, n = Math.round(sr * B.durationSec), sig = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const time = i / sr;
    const f = B.startHz + (B.endHz - B.startHz) * (1 - Math.exp(-time / B.sweepSec));
    phase += 2 * Math.PI * f / sr;
    const env = (1 - Math.exp(-time * 400)) * Math.exp(-time / B.decaySec);
    sig[i] = (Math.sin(phase) + 0.15 * Math.sin(2 * phase)) * env;
  }
  placeMono(Math.round(t * sr), sig, amp(levelDb), 0.1);
}

// ─── Arrange the 16-bar loop ────────────────────────────────────────────────
for (let bar = 1; bar <= PARAMS.bars; bar++) {
  const ci = (bar - 1) % PARAMS.chordRootsMidi.length;
  const chordRoot = PARAMS.chordRootsMidi[ci];
  const third = PARAMS.chordThirdOffsets[ci];
  const fifth = PARAMS.chordFifthOffsets[ci];
  const isTag = PARAMS.tagBars.includes(bar);
  const isThin = PARAMS.thinBars.includes(bar);
  const inB = PARAMS.bSectionBars.includes(bar);
  const isDrop = bar === PARAMS.dropOutBar;
  const D = PARAMS.drums;

  // Drums — half-time: dum syncopated, tak on beat 3.
  for (const slot of (isThin || isDrop) ? D.kickSlotsThin : D.kickSlots) kick(stepTime(bar, slot), PARAMS.levelsDb.kick);
  if (!isDrop) snare(stepTime(bar, D.snareSlot), PARAMS.levelsDb.snare); // bar 12: beat-3 drop-out
  if (isTag) rim(stepTime(bar, D.rimSlot), PARAMS.levelsDb.rim);
  if (bar % D.frameDumBarsEvery === 0 && !inB) frameDum(stepTime(bar, D.frameDumSlot), PARAMS.levelsDb.frameDum);
  const hatSlots = isDrop ? D.hatSlotsDropOut : isThin ? D.hatSlotsThin : D.hatSlots;
  for (const slot of hatSlots) {
    const accent = slot % 2 === 0;
    hat(stepTime(bar, slot), accent ? PARAMS.levelsDb.hatAccent : PARAMS.levelsDb.hatOffAccent, slot % 2 === 0 ? -0.3 : 0.3);
  }
  if (bar % D.hatRollBarsEvery === 0) {
    for (const slot of D.hatRollSlots) hat(stepTime(bar, slot), PARAMS.levelsDb.hatRoll, 0.15); // micro-surprise
  }

  // Bass — the 2-bar melodic motif (odd/even bar patterns).
  const bassPattern = bar % 2 === 1 ? PARAMS.bassPatternOdd : PARAMS.bassPatternEven;
  for (const [slot, offset] of bassPattern) {
    const off = offset === 3 ? third : offset === 7 ? fifth : offset;
    bassNote(chordRoot + off, stepTime(bar, slot), PARAMS.bassNoteDurationSec, PARAMS.levelsDb.bass);
  }

  // Answer voice — off-beat stabs; silent at the start of the B section;
  // the 2-note tag (6.5 + 7.5) closes every phrase (bars 4, 8, 12, 16).
  if (!PARAMS.answerSilentBars.includes(bar)) {
    for (const [slot, offset] of PARAMS.answerPattern) {
      answerNote(chordRoot + offset, stepTime(bar, slot), PARAMS.answerNoteDurationSec, PARAMS.answerLevelsDb.note, PARAMS.answerPan);
    }
    if (isTag) {
      const [tagSlot, tagOffset] = PARAMS.answerTagNote;
      answerNote(chordRoot + tagOffset, stepTime(bar, tagSlot), PARAMS.answerTagDurationSec, PARAMS.answerLevelsDb.tag, PARAMS.answerPan);
    }
  }

  // Hook — the motif on every bar: A (1–8) · B answer (9–12) · A' (13–16).
  let phrase = bar <= PARAMS.hookSection.aEnd ? PARAMS.hookPhrases.motifA
    : bar <= PARAMS.hookSection.bEnd ? PARAMS.hookPhrases.motifB
    : PARAMS.hookPhrases.motifA;
  if (bar === PARAMS.flickBar) phrase = PARAMS.hookPhrases.motifAOctaveFlick;
  for (const [slot, note, lengthEighths] of phrase) {
    const t = stepTime(bar, slot);
    const grace = PARAMS.hookGraceNotes.find(([gBar, gSlot]) => gBar === bar && gSlot === slot);
    if (grace) hookNote(grace[2], t - PARAMS.hookGraceLeadSec, PARAMS.hookGraceLengthSec, PARAMS.hookLevelsDb.grace);
    const bend = PARAMS.hookSlideBars.includes(bar) && slot === PARAMS.hookSlideSlot;
    const accent = PARAMS.hookAccentSlots.includes(slot);
    hookNote(note, t, lengthEighths * eighthSec, accent ? PARAMS.hookLevelsDb.accent : PARAMS.hookLevelsDb.note, bend);
  }
  if (bar === PARAMS.boingBar) boing(stepTime(bar, PARAMS.boingSlot), PARAMS.levelsDb.boing); // last beat → leads back to bar 1

  // Soft root pad under the hook (out through the B section).
  if (PARAMS.hookDrone.enabled && !inB) droneNote(chordRoot, stepTime(bar, 0), barSec, 0);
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
// True-peak safety trim: scale the whole render so no source sample exceeds
// masterPeakCeilingDb — after MP3 coding overshoot the decoded true peak
// stays below −3 dBTP (spec), without touching the loudness balance.
{
  const target = amp(PARAMS.masterPeakCeilingDb);
  let maxAbs = 0;
  for (let i = 0; i < totalSamples; i++) maxAbs = Math.max(maxAbs, Math.abs(L[i]), Math.abs(R[i]));
  if (maxAbs > target) {
    const g = target / maxAbs;
    for (let i = 0; i < totalSamples; i++) { L[i] *= g; R[i] *= g; }
  }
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
console.log(JSON.stringify({ output, title: PARAMS.title, bpm: PARAMS.bpm, bars: PARAMS.bars, barSeconds: barSec, durationSeconds: totalSamples / sr, samples: totalSamples, bytes: fs.statSync(output).size, masterGainDb: PARAMS.masterGainDb, mutedHook: MUTE_HOOK }, null, 2));
