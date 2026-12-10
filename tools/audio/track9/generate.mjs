// Deterministic, dependency-light procedural composition and MP3 render.
// Track 9 — "Hook DZ": rap/hip-hop instrumental with Algerian spirit, led by a
// warm, expressive PIANO hook (D Nahawand / harmonic minor with the raised 7th).
// Original composition, no samples, no vocals.
// Usage: npm install && npm run render (from this directory)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lamejs from '@breezystack/lamejs';

// ─── MUSICAL PARAMETERS ──────────────────────────────────────────────────────
// Single labeled constants block: every musical parameter of this track lives
// here (tempo, meter, scale, PIANO HOOK data, ornaments, variation schedule,
// harmony, bassline, drum patterns, levels, mix). Tune the track by editing
// only this block; the synth engines below read it.
const PARAMS = {
  title: 'Hook DZ',
  outputFile: 'bgm-hook-dz-loop.mp3',
  bpm: 94, // quarter-note BPM (same groove as the Rap DZ Toon bed)
  meter: [4, 4], // beats per bar, beat unit
  bars: 16, // seamless loop length in bars
  sampleRate: 44100,
  mp3BitrateKbps: 192,
  seed: 20261210,
  swing: 0.06, // light swing: off-beat eighths delayed by this fraction of a quarter note
  rootName: 'D',
  scaleName: 'D Nahawand (harmonic minor: raised 7th = C#)',
  // D E F G A Bb C# — Nahawand tetrachord + raised leading tone.
  scaleSemitones: [0, 2, 3, 5, 7, 8, 11],
  // 4-bar chord cycle, one bass root per bar, repeated 4x over the 16-bar loop.
  // MIDI roots (low): D2, D2, Bb1, A1 — the same harmonic cycle as the bed, so
  // the beat/harmony underneath the hook is untouched.
  chordRootsMidi: [38, 38, 34, 33],

  // ═══ PIANO HOOK — the whole new melody lives here ═══════════════════════════
  // Grid: 16 sixteenth-note slots per bar. Every entry is
  //   [slot, MIDI note, length in 16th slots, velocity 0-1]
  // Slot 0 of bar 1 is the first sample of the loop, so every phrase is
  // bar-aligned and the loop point falls exactly on the phrase boundary.
  // Note map (D4 = 62): D3 50, F3 53, A3 57, Bb3 58, C#4 61, D4 62, E4 64,
  // F4 65, G4 67, A4 69, Bb4 70, C#5 73, D5 74, E5 76, F5 77, G5 79, A5 81,
  // Bb5 82, D6 86.
  //
  // Scale degrees of the 4-bar phrase (`.` = rest, `—` = held):
  //   bar 1:  5  4  3 | 2  3 _ 2 .  →  A  G  F | E  F _ E
  //   bar 2:  1  3  5 —  | 4  3  2  1  →  D  F  A — | G  F  E  D
  //   bar 3:  8 — — — | 6  5  4 | 3 — — —  →  D5 (peak, octave leap up) |
  //           Bb A G | F (descending answer)
  //   bar 4:  2  5  7 | 5  4 | 1 — — —  →  E  A  C# (raised 7th) | A  G | D
  // The single expressive leap is bar 2 slot 14 (D4) → bar 3 slot 0 (D5), an
  // octave jump into the peak. Everything else moves by step or small third,
  // and each bar leaves rests so the phrase breathes with the hip-hop groove.
  //
  // Nahawand colour note the chosen flavour: the raised 7th (C#) appears once
  // per phrase, as a chord tone over the A chord in bar 4, and the natural 3rd
  // (F) is kept in the first half of the D bars, away from the backing
  // marimba's F# (which only sounds on the last eighth of the D bars).
  hookMelody: [
    [[0, 69, 3, 0.72], [3, 67, 2, 0.60], [5, 65, 2, 0.72], [8, 64, 2, 0.60], [10, 65, 2, 0.66], [13, 64, 1, 0.58]],
    [[0, 62, 2, 0.66], [2, 65, 2, 0.60], [4, 69, 4, 0.78], [8, 67, 2, 0.62], [10, 65, 2, 0.60], [12, 64, 2, 0.64], [14, 62, 2, 0.62]],
    [[0, 74, 4, 0.90], [4, 70, 3, 0.72], [7, 69, 2, 0.66], [9, 67, 3, 0.68], [12, 65, 4, 0.64]],
    [[0, 64, 2, 0.62], [2, 69, 2, 0.66], [4, 73, 3, 0.76], [7, 69, 2, 0.62], [9, 67, 3, 0.64], [12, 62, 4, 0.60]],
  ],
  // Bar-4 ending used by the "open" variation: the phrase stops on the 5th
  // instead of resolving to the tonic, so the repeat feels like an answer.
  hookMelodyOpenEnding: [12, 69, 4, 0.62],

  // ── Left hand: light piano bass + chords, one chord per bar ────────────────
  // [bass MIDI, [chord MIDI notes]] — Dm, Dm, Bb, A. Kept at or below A3 and
  // low-level so the sub/808 bass stays clean and uncluttered.
  hookLeftHand: [
    { bass: 50, chord: [53, 57, 62] }, // D3 | F3 A3 D4   (Dm)
    { bass: 50, chord: [53, 57, 62] }, // D3 | F3 A3 D4   (Dm)
    { bass: 46, chord: [50, 53, 58] }, // Bb2 | D3 F3 Bb3 (Bb)
    { bass: 45, chord: [49, 52, 57] }, // A2 | C#3 E3 A3  (A, raised 7th)
  ],
  // Where the left hand re-strikes inside the bar: [slot, velocity scale].
  hookLeftHandHits: [[0, 1.0], [8, 0.55]],
  hookLeftHandRollMs: 14, // small upward roll on each chord, like a hand, not a machine

  // ── Ornaments: Algerian/Arabic piano phrasing, used sparingly ──────────────
  // grace = one quick appoggiatura from above, 55 ms before its main note
  // slide = two fast ascending notes smearing into the main note
  // trill = short alternation with the upper neighbour, then settle
  hookOrnamentsBase: [
    { type: 'slide', bar: 1, slot: 0, from: [65, 67], stepMs: 48, levelDb: -22 },
    { type: 'grace', bar: 1, slot: 8, from: 65, levelDb: -21 },
    { type: 'slide', bar: 4, slot: 4, from: [69, 70], stepMs: 45, levelDb: -21 },
  ],
  // Extra ornaments per repeat of the 4-bar phrase (1..4). Sparing on purpose.
  hookOrnamentsExtra: {
    2: [{ type: 'grace', bar: 2, slot: 4, from: 70, levelDb: -21 }],
    3: [{ type: 'trill', bar: 3, slot: 0, upper: 76, rateHz: 13, lengthSec: 0.30, levelDb: -14 },
        { type: 'grace', bar: 3, slot: 9, from: 69, levelDb: -22 }],
    4: [{ type: 'grace', bar: 4, slot: 12, from: 64, levelDb: -22 }],
  },

  // ── Variation schedule — one entry per 4-bar repeat of the loop ────────────
  // base = the phrase as written; every other repeat gets one small change so
  // the hook stays fresh without becoming busy.
  hookVariationSchedule: [
    { repeat: 1, ending: 'resolve', ornaments: 'base', answerPhrase: 'base', peakOctaveLift: false },
    { repeat: 2, ending: 'open', ornaments: 'base+2', answerPhrase: 'base', peakOctaveLift: false },
    { repeat: 3, ending: 'resolve', ornaments: 'base+3', answerPhrase: 'full', peakOctaveLift: false },
    { repeat: 4, ending: 'resolve', ornaments: 'base+4', answerPhrase: 'base', peakOctaveLift: true },
  ],
  hookPeakNote: 74, // D5 — the phrase's clear peak; lifted an octave on repeat 4
  hookPeakOctaveLiftDb: -8, // soft doubling an octave above (never a hard accent)

  // ── Call and response: soft celesta answering on the off-beats ─────────────
  // Never harsh, never plucked. bar = 1..4 inside the phrase, slot on the
  // 16th grid, [slot, MIDI, length in 16th slots, velocity].
  hookAnswerPhrases: {
    base: [
      { bar: 2, notes: [[13, 79, 1.5, 0.5], [15, 76, 1, 0.42]] }, // G5 E5
      { bar: 4, notes: [[14, 74, 2, 0.45]] },                     // D5 echo
    ],
    full: [
      { bar: 1, notes: [[15, 76, 1, 0.4]] },                      // E5
      { bar: 2, notes: [[13, 79, 1.5, 0.5], [15, 76, 1, 0.42]] }, // G5 E5
      { bar: 3, notes: [[14, 82, 1.5, 0.46]] },                   // Bb5
      { bar: 4, notes: [[14, 74, 2, 0.45]] },                     // D5 echo
    ],
  },
  hookAnswerLevelsDb: { note: -29 }, // low gain, sits under the piano
  hookAnswerPan: 0.28,

  // ── Piano timbre (additive, physically-inspired, no samples) ───────────────
  pianoTimbre: {
    partials: 10,          // harmonic count per note
    inharmonicity: 0.00045,// string-stiffness stretch: f_k = k f0 sqrt(1 + B k^2)
    slopeSoft: 2.30,       // harmonic rolloff exponent for soft notes (dark)
    slopeBright: 1.42,     // …and for accented notes (bright)
    partialTilt: 0.88,     // upper partials trimmed slightly against the h1
    detuneCents: 1.7,      // a slightly detuned string pair per note (width)
    stringPan: 0.20,       // the pair is split L/R by this much
    attackSecSoft: 0.010,  // hammer attack on soft notes
    attackSecAccent: 0.0035,
    hammerNoise: 0.10,     // soft hammer/felt noise at the onset
    decaySec: 3.40,        // natural decay at middle C (t60-ish), pitch-scaled
    decayPitchExp: 0.55,   // higher notes decay faster, lower notes ring longer
    partialDecaySpread: 0.80, // upper partials die faster than the fundamental
    releaseSec: 0.55,      // sustain-pedal lift at the end of each written note
    releaseTailSec: 0.45,  // extra rendered ring-out past the release
    maxTailSec: 2.2,
    lowpassHz: 5200,       // gentle top-end rolloff on the piano bus (no glass)
    velocityLevelExp: 1.35,// level follows velocity smoothly
  },
  // Short, tasteful room tail (Schroeder reverb, wrapped circularly so it is
  // seamless across the loop point).
  hookRoom: {
    enabled: true,
    wet: 0.17,
    predelayMs: 18,
    rt60Sec: 0.95,
    dampingHz: 4200,
    width: 0.75,
    tailSec: 1.2,
  },
  // Per-note levels for the hook (dBFS before master gain).
  // Overall mix trims, on top of the per-voice levels above. Small edits here
  // are the quickest way to re-balance the whole piano hook against the bed.
  hookTrimDb: -5.2, // applied to everything on the piano/celesta hook bus
  // Per-voice trims on the bed. The kick and the sub/808 bass are untouched
  // (0 dB) so the groove hits exactly as before; only the mid-range voices that
  // would fight the piano for the 300–900 Hz band are pulled back.
  bedTrimsDb: {
    kick: 0, bass: 0, snare: -0.4, ghostSnare: -0.4, rim: -0.4,
    hatAccent: -0.5, hatOffAccent: -0.5, hatRoll: -0.5,
    marimba: -1.5, drone: -1.5,
  },
  hookLevelsDb: {
    note: -11.0,
    accent: -9.2,
    peakLift: -17.0,
    grace: -21.0,
    slide: -22.0,
    trill: -13.0,
    chord: -25.5,
    leftHandBass: -27.5,
  },

  // ── Backing (the bed under the hook) ──────────────────────────────────────
  // Very soft pad on each bar's root, under the hook (low gain, filtered).
  hookDrone: {
    enabled: true,
    octaveOffset: 12, // chord root + 12: D3 / Bb2 / A2
    gainDb: -33,
    detuneCents: 4,
    lowpassHz: 700,
    attackSec: 0.16,
    releaseSec: 0.26,
  },
  // Bouncy staccato sub/808 bass: [eighth slot, semitone offset from chord root].
  bassPattern: [[0, 0], [2, 0], [3, 12], [4, 0], [6, 7], [7, 0]],
  bassNoteDurationSec: 0.17,
  // Marimba layer: [eighth slot, semitone offset from chord root + 24]. The +4
  // on the D bars is the bed's own F# colour on the last eighth — it is kept
  // exactly as before, only quieter, so the piano's F naturals stay clear of it.
  marimbaPattern: [[1, 12], [3, 7], [5, 12], [7, 4]],
  marimbaNoteDurationSec: 0.22,
  // Boom-bap/trap hybrid drums, eighth-note slots within a bar (0–7).
  kickSlots: [0, 3, 4],
  snareSlots: [2, 6],
  rimSlot: 5,
  ghostSnareSlot: 7,
  hatSlots: [0, 1, 2, 3, 4, 5, 6, 7],
  hatRollBarsEvery: 4,
  hatRollSlots: [6.5, 7.5],
  // Per-hit nominal levels (dBFS, before master gain). The bed is a touch lower
  // than before to leave the new piano room; the kick/snare/bass balance is
  // untouched.
  levelsDb: {
    marimba: -25.5,
    bass: -14.5,
    kick: -10.1,
    snare: -13.6,
    ghostSnare: -23.0,
    rim: -21.0,
    hatAccent: -24.0,
    hatOffAccent: -27.0,
    hatRoll: -30.0,
  },
  masterGainDb: 4.55,
  masterLimiter: { ceiling: 0.38, ratio: 8 },
  masterLowpassHz: 15000, // gentle top-end tame: no harsh highs
  seamCrossfadeMs: 50, // equal-power cyclic blend hiding the loop boundary
};
// ─── End of MUSICAL PARAMETERS ───────────────────────────────────────────────

const here = path.dirname(fileURLToPath(import.meta.url));
const sr = PARAMS.sampleRate;
const quarterSec = 60 / PARAMS.bpm;
const eighthSec = quarterSec / 2;
const sixteenthSec = quarterSec / 4;
const barSec = quarterSec * PARAMS.meter[0];
const totalSamples = Math.round(barSec * PARAMS.bars * sr);
const L = new Float32Array(totalSamples), R = new Float32Array(totalSamples);
// Hook (piano + celesta) lives on its own bus so the room tail can be added
// with a wrapped (circular) reverb and never breaks the loop seam.
const HL = new Float32Array(totalSamples), HR = new Float32Array(totalSamples);
let seed = PARAMS.seed >>> 0;
function rand() { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; }
const hz = n => 440 * 2 ** ((n - 69) / 12);
const amp = db => 10 ** (db / 20);
const panGains = p => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
const bedAmp = (db, voice) => amp(db + (PARAMS.bedTrimsDb[voice] ?? 0));
function placeMono(start, sig, level, pan = 0) {
  const [gl, gr] = panGains(pan), end = Math.min(L.length, start + sig.length);
  for (let i = Math.max(0, start), j = Math.max(0, -start); i < end; i++, j++) { L[i] += sig[j] * level * gl; R[i] += sig[j] * level * gr; }
}
// Circular placement for the hook bus: a note whose tail runs past the last
// sample continues at the top of the loop, so held notes and releases are
// seamless across the loop point instead of being cut off.
const hookAmp = db => amp(db + PARAMS.hookTrimDb);
function placeStereoCircular(busL, busR, sigL, sigR, start) {
  const n = busL.length;
  for (let i = 0; i < sigL.length; i++) {
    const j = ((start + i) % n + n) % n;
    busL[j] += sigL[i]; busR[j] += sigR[i];
  }
}
// Timing with light swing: off-beat eighth slots (odd slots) are delayed.
function stepTime(bar, slot) {
  const swung = slot % 2 === 1 ? slot * eighthSec + PARAMS.swing * quarterSec : slot * eighthSec;
  return (bar - 1) * barSec + swung;
}
// The hook uses a 16th-note grid; the same swing rule applies to the eighths
// that contain each 16th, so drums and hook stay locked together.
function stepTime16(bar, slot16) {
  const swung = Math.floor(slot16 / 2) % 2 === 1 ? PARAMS.swing * quarterSec : 0;
  return (bar - 1) * barSec + slot16 * sixteenthSec + swung;
}
// Karplus–Strong pizzicato string (kept from the bed's generator; the hook no
// longer uses it — no plucked-string timbre is allowed on the lead).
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
  placeMono(Math.round(t * sr), marimbaRaw(note, dur), bedAmp(levelDb, 'marimba'), pan);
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
  placeMono(Math.round(t * sr), sig, bedAmp(D.gainDb, 'drone'), pan);
}
// Bouncy staccato bass: sine + soft harmonics, short decaying envelope.
function bassNote(note, t, dur, levelDb) {
  const n = Math.ceil(dur * sr), sig = new Float32Array(n), f = hz(note), phase = rand() * 6.28;
  for (let i = 0; i < n; i++) {
    const time = i / sr, e = (1 - Math.exp(-time * 400)) * Math.exp(-time * 16);
    sig[i] = (Math.sin(2 * Math.PI * f * time + phase) + 0.22 * Math.sin(4 * Math.PI * f * time + phase * 0.7) + 0.07 * Math.sin(6 * Math.PI * f * time)) * e;
  }
  placeMono(Math.round(t * sr), sig, bedAmp(levelDb, 'bass'), 0);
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
  placeMono(Math.round(t * sr), sig, bedAmp(levelDb, 'kick'), 0);
}
// Derbouka "tak": sharp noise snap + skin body.
function snare(t, levelDb, pan = 0) {
  const n = Math.round(sr * 0.18), sig = new Float32Array(n); let lp = 0, hp = 0;
  for (let i = 0; i < n; i++) {
    lp = 0.35 * lp + 0.65 * rand(); hp = rand() - lp;
    const body = Math.sin(2 * Math.PI * 185 * i / sr) * Math.exp(-i / (sr * 0.03)) * 0.5;
    sig[i] = (hp * 0.8 + body) * Math.exp(-i / (sr * 0.045));
  }
  placeMono(Math.round(t * sr), sig, bedAmp(levelDb, 'snare'), pan);
}
// Light rim tak: short high tick.
function rim(t, levelDb) {
  const n = Math.round(sr * 0.06), sig = new Float32Array(n);
  for (let i = 0; i < n; i++) sig[i] = (Math.sin(2 * Math.PI * 920 * i / sr) * 0.6 + rand() * 0.4) * Math.exp(-i / (sr * 0.012));
  placeMono(Math.round(t * sr), sig, bedAmp(levelDb, 'rim'), 0.25);
}
// Qarqabou-like metallic shaker hi-hat: inharmonic partials + highpassed noise.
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
  placeMono(Math.round(t * sr), sig, bedAmp(levelDb, 'hat'), pan);
}

// ─── PIANO VOICE (additive, physical-ish, no samples) ────────────────────────
// A note is a stack of slightly stretched harmonics, each with its own decay,
// played by two strings detuned a hair against each other (one nudged left, one
// right) for width. Brightness follows velocity: soft notes roll off fast and
// dark, accents open up. A soft felt hammer click sits on the attack, and the
// note is released with a short pedal-lift instead of being chopped.
function pianoRaw(note, durSec, vel) {
  const P = PARAMS.pianoTimbre, f0 = hz(note);
  const v = Math.min(1, Math.max(0.05, vel));
  const slope = P.slopeSoft + (P.slopeBright - P.slopeSoft) * v;
  const attackSec = P.attackSecSoft + (P.attackSecAccent - P.attackSecSoft) * v;
  const decayBase = (1 / P.decaySec) * Math.pow(261.63 / f0, P.decayPitchExp);
  const ring = Math.min(P.maxTailSec, durSec + P.releaseSec + P.releaseTailSec);
  const n = Math.max(1, Math.round(ring * sr));
  const outL = new Float32Array(n), outR = new Float32Array(n);
  let norm = 0;
  for (let k = 1; k <= P.partials; k++) {
    const fk = k * f0 * Math.sqrt(1 + P.inharmonicity * k * k);
    if (fk > 16000) break; // nothing up where it would turn glassy
    const a = Math.pow(k, -slope) * (k === 1 ? 1 : P.partialTilt);
    const dec = decayBase * (1 + (k - 1) * P.partialDecaySpread);
    norm += a;
    const panL = Math.cos(((0 + P.stringPan) + 1) * Math.PI / 4), panR = Math.sin(((0 + P.stringPan) + 1) * Math.PI / 4);
    const panL2 = Math.cos(((0 - P.stringPan) + 1) * Math.PI / 4), panR2 = Math.sin(((0 - P.stringPan) + 1) * Math.PI / 4);
    for (const [sign, gl, gr, ph] of [[1, panL, panR, 0.13 * k], [-1, panL2, panR2, 0.61 * k]]) {
      const f = fk * 2 ** (sign * P.detuneCents / 1200);
      const w = 2 * Math.PI * f / sr;
      const att = attackSec * (1 + 0.22 * (k - 1));
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        let env = Math.exp(-dec * t) * (1 - Math.exp(-t / (att * 0.34))) * Math.sin(w * i + ph);
        if (t > durSec) env *= 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - durSec) / P.releaseSec));
        const s = env * a * 0.5;
        outL[i] += s * gl; outR[i] += s * gr;
      }
    }
  }
  // Felt hammer: a very short, soft band-limited noise tick at the onset.
  const hn = P.hammerNoise * (0.35 + 0.65 * v);
  let lp = 0, hpPrev = 0;
  for (let i = 0; i < Math.round(sr * 0.007); i++) {
    const raw = rand();
    lp += 0.55 * (raw - lp);
    const band = lp - hpPrev; hpPrev = lp;
    const e = Math.exp(-i / (sr * 0.0022));
    outL[i] += band * e * hn; outR[i] += band * e * hn * 0.9;
  }
  // Normalise to a predictable peak, then apply the velocity curve.
  let peak = 1e-9;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
  const g = (0.25 + 0.75 * Math.pow(v, P.velocityLevelExp)) / peak;
  for (let i = 0; i < n; i++) { outL[i] *= g; outR[i] *= g; }
  return { l: outL, r: outR };
}
function pianoNote(note, t, durSec, levelDb, vel, pan = 0) {
  const { l, r } = pianoRaw(note, durSec, vel);
  const [gl, gr] = panGains(pan), a = hookAmp(levelDb);
  placeStereoCircular(HL, HR, l.map(x => x * a * gl), r.map(x => x * a * gr), Math.round(t * sr));
}
// Left-hand chord: a lightly rolled stack at a low, steady level.
function pianoLeftHand(bassMidi, chordMidis, t, velScale) {
  const lv = PARAMS.hookLevelsDb;
  pianoNote(bassMidi, t, barSec * 0.62, lv.leftHandBass, 0.55 * velScale, -0.06);
  const roll = PARAMS.hookLeftHandRollMs / 1000;
  chordMidis.forEach((midi, i) => {
    pianoNote(midi, t + i * roll, barSec * 0.55, lv.chord, 0.42 * velScale, -0.06 + i * 0.05);
  });
}
// Soft celesta answer voice: sine + a strong 4x partial (celesta signature),
// very quick attack, gentle decay, no pluck.
function celestaNote(note, t, durSec, levelDb, vel, pan) {
  const f = hz(note), n = Math.round((durSec + 0.55) * sr);
  const sL = new Float32Array(n), sR = new Float32Array(n);
  const [gl, gr] = panGains(pan), a = hookAmp(levelDb);
  for (let i = 0; i < n; i++) {
    const time = i / sr;
    const body = Math.sin(2 * Math.PI * f * time) + 0.34 * Math.exp(-time * 5) * Math.sin(4 * Math.PI * f * time) +
      0.10 * Math.sin(2 * Math.PI * 2 * f * time) * Math.exp(-time * 7);
    const env = (1 - Math.exp(-time / 0.0016)) * Math.exp(-time * 2.1) *
      (time > durSec ? 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (time - durSec) / 0.45)) : 1);
    const s = body * env * (0.35 + 0.65 * vel) * a;
    sL[i] = s * gl; sR[i] = s * gr;
  }
  placeStereoCircular(HL, HR, sL, sR, Math.round(t * sr));
}

// ─── Short room tail, computed circularly so the loop seam stays clean ───────
function roomReverb(inL, inR) {
  const C = PARAMS.hookRoom, N = inL.length;
  const tail = Math.round(C.tailSec * sr), ext = N + tail;
  const cmbMs = [[29.7, 0], [37.1, 1], [41.1, 0], [43.7, 1]]; // slightly different L/R sets
  const pre = Math.round(C.predelayMs / 1000 * sr);
  const damp = 1 - Math.exp(-2 * Math.PI * C.dampingHz / sr);
  const outL = new Float32Array(ext), outR = new Float32Array(ext);
  for (const [ms, side] of cmbMs) {
    const d = Math.max(1, Math.round(ms / 1000 * sr));
    const buf = new Float32Array(d); const g = Math.pow(10, -3 * (ms / 1000) / C.rt60Sec);
    let lp = 0;
    for (let i = 0; i < ext; i++) {
      const src = ((i - pre) % N + N) % N;
      if (i < pre) continue;
      const x = (side === 0 ? inL[src] : inR[src]) + buf[i % d] * g;
      lp += damp * (x - lp);
      buf[i % d] = lp;
      if (side === 0) outL[i] += lp * 0.5; else outR[i] += lp * 0.5;
    }
  }
  // Two allpass stages for diffusion.
  for (const [ms, gain] of [[5.0, 0.5], [1.7, 0.5]]) {
    const d = Math.max(1, Math.round(ms / 1000 * sr));
    for (const [buf, out] of [[new Float32Array(d), outL], [new Float32Array(d), outR]]) {
      for (let i = 0; i < ext; i++) {
        const j = i % d, delayed = buf[j];
        const x = out[i];
        buf[j] = x + delayed * gain;
        out[i] = delayed - x * gain;
      }
    }
  }
  // Lowpass the wet, add the wrapped remainder back to the top of the loop.
  const a = 1 - Math.exp(-2 * Math.PI * 5000 / sr);
  let lpL = 0, lpR = 0;
  for (let i = 0; i < ext; i++) {
    lpL += a * (outL[i] - lpL); lpR += a * (outR[i] - lpR);
    const j = i % N, gain = C.wet;
    HL[j] += (lpL * (1 - C.width * 0.5) + lpR * C.width * 0.5) * gain * 0.06;
    HR[j] += (lpR * (1 - C.width * 0.5) + lpL * C.width * 0.5) * gain * 0.06;
  }
}

// ─── ARRANGEMENT ─────────────────────────────────────────────────────────────
const MEASURE_MODE = process.env.TRACK9_MEASURE || '';
const MEASURE_NO_HOOK = MEASURE_MODE === 'no-hook';
const MEASURE_NO_BED = MEASURE_MODE === 'no-bed';

for (let bar = 1; bar <= PARAMS.bars; bar++) {
  const chordRoot = PARAMS.chordRootsMidi[(bar - 1) % PARAMS.chordRootsMidi.length];
  // Backing bed (drums, sub/808, marimba, pad) — same groove as the bed track.
  if (!MEASURE_NO_BED) {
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
  // Sub/808 bass + marimba bed.
  for (const [slot, offset] of PARAMS.bassPattern) bassNote(chordRoot + offset, stepTime(bar, slot), PARAMS.bassNoteDurationSec, PARAMS.levelsDb.bass);
  PARAMS.marimbaPattern.forEach(([slot, offset], i) => {
    marimbaNote(chordRoot + 24 + offset, stepTime(bar, slot), PARAMS.marimbaNoteDurationSec, PARAMS.levelsDb.marimba, i % 2 === 0 ? -0.2 : 0.2);
  });
  if (PARAMS.hookDrone.enabled) droneNote(chordRoot, stepTime(bar, 0), barSec, 0);
  }

  // Piano hook: 4-bar phrase, repeated 4x with a variation schedule.
  const phraseBar = (bar - 1) % 4;            // 0..3
  const repeatIndex = Math.floor((bar - 1) / 4); // 0..3
  const plan = PARAMS.hookVariationSchedule[repeatIndex] ?? PARAMS.hookVariationSchedule[0];
  let phrase = PARAMS.hookMelody[phraseBar].map(n => n.slice());
  if (phraseBar === 3 && plan.ending === 'open') {
    // Replace the final resolving note with the held 5th.
    const [slot, midi, len, vel] = PARAMS.hookMelodyOpenEnding;
    phrase = phrase.filter(n => n[0] !== 12);
    phrase.push([slot, midi, len, vel]);
  }
  // Ornaments for this repeat.
  const ornamentSets = [PARAMS.hookOrnamentsBase];
  const extraKey = plan.ornaments === 'base' ? null : Number(String(plan.ornaments).split('+')[1]);
  if (extraKey && PARAMS.hookOrnamentsExtra[extraKey]) ornamentSets.push(PARAMS.hookOrnamentsExtra[extraKey]);
  const ornaments = ornamentSets.flat().filter(o => o.bar === phraseBar + 1);
  const trillSlots = ornaments.filter(o => o.type === 'trill').map(o => o.slot);

  if (!MEASURE_NO_HOOK) {
    // Left hand.
    const lh = PARAMS.hookLeftHand[phraseBar];
    for (const [hitSlot, velScale] of PARAMS.hookLeftHandHits) {
      pianoLeftHand(lh.bass, lh.chord, stepTime16(bar, hitSlot), velScale);
    }
    // Melody.
    for (const [slot, midi, lenSlots, vel] of phrase) {
      if (trillSlots.includes(slot)) continue; // rendered by the trill ornament
      const accent = slot === 0 || slot === 4;
      const level = accent ? PARAMS.hookLevelsDb.accent : PARAMS.hookLevelsDb.note;
      pianoNote(midi, stepTime16(bar, slot), lenSlots * sixteenthSec, level, vel, 0);
      if (plan.peakOctaveLift && midi === PARAMS.hookPeakNote) {
        pianoNote(midi + 12, stepTime16(bar, slot), lenSlots * sixteenthSec * 0.8, PARAMS.hookLevelsDb.peakLift, vel * 0.55, 0.12);
      }
    }
    // Ornaments (grace / slide / trill).
    for (const o of ornaments) {
      const t = stepTime16(bar, o.slot);
      const lenSlots = (phrase.find(n => n[0] === o.slot) ?? [0, 0, 2])[2];
      if (o.type === 'grace') {
        pianoNote(o.from, t - 0.055, 0.07, o.levelDb ?? PARAMS.hookLevelsDb.grace, 0.28, -0.05);
      } else if (o.type === 'slide') {
        o.from.forEach((midi, i) => {
          pianoNote(midi, t - (o.from.length - i) * (o.stepMs / 1000), o.stepMs / 1000 * 1.4, o.levelDb ?? PARAMS.hookLevelsDb.slide, 0.3, -0.04);
        });
      } else if (o.type === 'trill') {
        const main = phrase.find(n => n[0] === o.slot);
        const mainMidi = main ? main[1] : PARAMS.hookPeakNote;
        const period = 1 / o.rateHz, count = Math.max(2, Math.round(o.lengthSec / period));
        for (let k = 0; k < count; k++) {
          const midi = k % 2 === 0 ? mainMidi : o.upper;
          pianoNote(midi, t + k * period, period * 0.92, PARAMS.hookLevelsDb.trill, 0.42, 0);
        }
        pianoNote(mainMidi, t + count * period, lenSlots * sixteenthSec - count * period, PARAMS.hookLevelsDb.note, 0.72, 0);
      }
    }
    // Celesta answers on the off-beats, low gain.
    const answers = PARAMS.hookAnswerPhrases[plan.answerPhrase] ?? PARAMS.hookAnswerPhrases.base;
    for (const entry of answers) {
      if (entry.bar !== phraseBar + 1) continue;
      for (const [slot, midi, lenSlots, vel] of entry.notes) {
        celestaNote(midi, stepTime16(bar, slot), lenSlots * sixteenthSec, PARAMS.hookAnswerLevelsDb.note, vel, PARAMS.hookAnswerPan);
      }
    }
  }
}

// Room tail on the hook bus (wrapped, so the loop seam stays seamless).
if (PARAMS.hookRoom.enabled && !MEASURE_NO_HOOK) roomReverb(HL, HR);
// Gentle top-end rolloff on the piano bus: warm, no glass.
{
  const a = 1 - Math.exp(-2 * Math.PI * PARAMS.pianoTimbre.lowpassHz / sr);
  let l = 0, r = 0;
  for (let i = 0; i < totalSamples; i++) { l += a * (HL[i] - l); r += a * (HR[i] - r); HL[i] = l; HR[i] = r; }
}
// Mix the hook bus into the bed.
for (let i = 0; i < totalSamples; i++) { L[i] += HL[i]; R[i] += HR[i]; }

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
const output = process.env.TRACK9_OUT
  ? path.resolve(process.env.TRACK9_OUT)
  : path.resolve(here, '../../../artifacts/ludo-dz/public/sounds', PARAMS.outputFile);
fs.writeFileSync(output, Buffer.concat(chunks));
console.log(JSON.stringify({ output, title: PARAMS.title, bpm: PARAMS.bpm, bars: PARAMS.bars, barSeconds: barSec, durationSeconds: totalSamples / sr, samples: totalSamples, bytes: fs.statSync(output).size, masterGainDb: PARAMS.masterGainDb, hookMuted: MEASURE_NO_HOOK, bedMuted: MEASURE_NO_BED, hookTrimDb: PARAMS.hookTrimDb, bedTrimsDb: PARAMS.bedTrimsDb }, null, 2));
