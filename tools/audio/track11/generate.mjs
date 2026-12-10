// Deterministic, dependency-light procedural composition and MP3 render.
// Track 11 — "Old School DZ": a stylish old-school hip-hop / 80s funk-pop
// groove (Quincy-Jones-era pocket) blended with an Algerian raï touch.
// Original composition, no samples, no vocals and no borrowed melodies.
// Usage: npm ci && npm run render (from this directory)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lamejs from '@breezystack/lamejs';

// ─── MUSICAL PARAMETERS ──────────────────────────────────────────────────────
// All track-tuning values live in this one block: tempo, meter, scale, hook
// and variations, bass ostinato, chord progression, drum patterns, timbres,
// arrangement/build, gains, mix and loop treatment. Edit PARAMS only; the
// deterministic synth/render code below reads it.
const PARAMS = {
  title: 'Old School DZ',
  number: 11,
  outputFile: 'bgm-old-school-dz-loop.mp3',
  // Tempo / groove: 106 BPM, tight 4/4 with a slight swing on the odd 16ths
  // (the classic old-school pocket). Distinct from Track 3 (Chaâbi, ~108 BPM
  // straight eighths) and Track 10 (104 dotted-quarter, 12/8).
  bpm: 106, // quarter-note BPM
  meter: '4/4',
  beatsPerBar: 4,
  slotsPerBar: 16, // 16th-note grid
  bars: 16,
  sampleRate: 44100,
  mp3BitrateKbps: 192,
  // Track-11-only gapless MP3 frame treatment. The 286-sample silent encoder
  // pre-roll is included in the LAME delay tag (576 + 286 = 862); decoder
  // synthesis trims a further 529 samples. One trailing encoder frame is
  // discarded, leaving no end padding and an exact totalSamples decode.
  mp3Gapless: {
    preRollSilenceSamples: 286,
    baseEncoderDelaySamples: 576,
    decoderSynthesisDelaySamples: 529,
    endPaddingSamples: 0,
    discardTrailingFrames: 1,
  },
  seed: 20261211,
  swing: 0.04, // slight swing: odd 16th slots delayed by this fraction of a quarter note

  // ── Key / scale ────────────────────────────────────────────────────────────
  // C minor (Aeolian) with 80s extended harmony (m7/9 chords) and a raised
  // 7th (B natural) / Hijaz turn (Ab-B) at phrase ends — the raï touch.
  // Distinct from every existing track: t2 E minor, t3 Bb/D/G area, t4 F/D,
  // t5/t7/t8 D-centred, t9 A major, t10 G minor.
  rootName: 'C',
  scaleName: 'C minor (Aeolian) with raised-7th / Hijaz turns at phrase ends',
  scale: ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb', 'B (raised 7th, phrase-end colour)'],
  // Degree -> MIDI (4th octave reference): 1=C4, 2=D4, b3=Eb4, 4=F4, 5=G4, b6=Ab4, b7=Bb4, 7=B4
  degreeToMidi: {
    '1': 60, '2': 62, 'b3': 63, '4': 65, '5': 67, 'b6': 68, 'b7': 70, '7': 71,
  },

  // ── Harmony: 8-bar loop x2 over the 16 bars, 2 bars per chord ─────────────
  // Cm9 | Fm9 | Abmaj9 | G7(b9) — G7 carries the raised 7th (B) and b9 (Ab),
  // the Hijaz-flavoured V chord of raï cadences.
  harmony: {
    barsPerChordUnit: 2,
    loopBars: 8,
    chordNames: ['Cm9', 'Fm9', 'Abmaj9', 'G7(b9)'],
    chordBars: {
      'Cm9': [1, 2, 9, 10],
      'Fm9': [3, 4, 11, 12],
      'Abmaj9': [5, 6, 13, 14],
      'G7(b9)': [7, 8, 15, 16],
    },
    // Warm Rhodes voicings (MIDI): minor 7ths / 9ths in mid register.
    epVoicings: {
      'Cm9': [63, 67, 70, 74],    // Eb4 G4 Bb4 D5
      'Fm9': [68, 72, 75, 79],    // Ab4 C5 Eb5 G5
      'Abmaj9': [72, 75, 79, 82], // C5 Eb5 G5 Bb5
      'G7(b9)': [71, 74, 77], // B4 D5 F5; b9 Ab stays in bass/hook turn, not the sustained Rhodes voicing
    },
    // Vintage string-synth pad voicings (low gain, under the Rhodes).
    padVoicings: {
      'Cm9': [48, 55, 63],    // C3 G3 Eb4
      'Fm9': [53, 60, 68],    // F3 C4 Ab4
      'Abmaj9': [44, 51, 60], // Ab2 Eb3 C4
      'G7(b9)': [43, 50, 59], // G2 D3 B3
    },
    // Short brass stab voicings (top 3 of the Rhodes voicing).
    brassVoicings: {
      'Cm9': [67, 70, 74],
      'Fm9': [72, 75, 79],
      'Abmaj9': [75, 79, 82],
    },
  },

  // ── Funk bass ostinato (2-bar pattern per chord unit, repeating) ──────────
  // Round analog-synth bass, bouncy + syncopated, hummable, locked with the
  // kick (kick slots 0/6/10), clean on phone speakers (no boomy rumble).
  // [16th-slot (0-15), MIDI note, length in 16ths, levelDbOffset]
  // Canonical degrees (Cm unit): bar A 1 . 1 . b3 . 5 . . 4 . b3
  //                              bar B 1 . . b7 1 . 2 . . . b3(pickup)
  // Each chord unit adapts the same rhythm/contour to its root; the G7
  // unit's bar-B pickup is the raised 7th (B2) resolving up to C2.
  bassOstinato: {
    'Cm9': {
      barA: [
        [0, 36, 2.2, 0],    // C2 (1) — locked with kick 1
        [3, 36, 1.0, -2],   // C2 push on "a of 1"
        [6, 39, 1.6, -0.5], // Eb2 (b3) — locked with kick 2+
        [10, 43, 1.8, 0],   // G2 (5) — locked with kick 3+
        [12, 41, 1.0, -1.5],// F2 (4) on beat 4
        [15, 39, 1.0, -3],  // Eb2 (b3) pickup
      ],
      barB: [
        [0, 36, 2.2, 0],    // C2 (1)
        [4, 34, 1.2, -1],   // Bb1 (b7 below)
        [6, 36, 1.6, -0.5], // C2 (1) — locked with kick 2+
        [10, 38, 1.8, 0],   // D2 (2) — locked with kick 3+
        [14, 41, 1.4, -2],  // F2 pickup -> anticipates Fm9
      ],
    },
    'Fm9': {
      barA: [
        [0, 41, 2.2, 0],    // F2
        [3, 41, 1.0, -2],
        [6, 44, 1.6, -0.5], // Ab2
        [10, 48, 1.8, 0],   // C3
        [12, 46, 1.0, -1.5],// Bb2
        [15, 44, 1.0, -3],  // Ab2 pickup
      ],
      barB: [
        [0, 41, 2.2, 0],    // F2
        [4, 39, 1.2, -1],   // Eb2
        [6, 41, 1.6, -0.5],
        [10, 43, 1.8, 0],   // G2
        [14, 44, 1.4, -2],  // Ab2 pickup -> anticipates Abmaj9
      ],
    },
    'Abmaj9': {
      barA: [
        [0, 44, 2.2, 0],    // Ab2
        [3, 44, 1.0, -2],
        [6, 48, 1.6, -0.5], // C3
        [10, 39, 1.8, 0],   // Eb2 (5 below)
        [12, 43, 1.0, -1.5],// G2
        [15, 41, 1.0, -3],  // F2 pickup
      ],
      barB: [
        [0, 44, 2.2, 0],    // Ab2
        [4, 43, 1.2, -1],   // G2
        [6, 44, 1.6, -0.5],
        [10, 46, 1.8, 0],   // Bb2
        [14, 43, 1.4, -2],  // G2 pickup -> anticipates G7(b9)
      ],
    },
    'G7(b9)': {
      barA: [
        [0, 43, 2.2, 0],    // G2
        [3, 43, 1.0, -2],
        [6, 47, 1.6, -0.5], // B2 (raised 7th — raï touch)
        [10, 50, 1.8, 0],   // D3
        [12, 41, 1.0, -1.5],// F2
        [15, 43, 1.0, -3],  // G2 pickup
      ],
      barB: [
        [0, 43, 2.2, 0],    // G2
        [4, 41, 1.2, -1],   // F2
        [6, 43, 1.6, -0.5],
        [10, 44, 1.8, 0],   // Ab2 (b9 — Hijaz colour)
        [14, 47, 1.4, -2],  // B2 (raised 7th) -> resolves up to C2 at bar 1/9
      ],
    },
  },
  bassLevelDb: -11.5,
  bassTimbre: {
    attackSec: 0.007,
    decayPerSec: 5.2,
    pitchDropStart: 1.06, // slight initial pitch drop for analog thump
    pitchDropSec: 0.03,
    harmonicGains: [1, 0.42, 0.12, 0.04], // round, warm, no rumble
    noiseMix: 0.16,
    noiseLowpassHz: 850,
    noiseDecaySec: 0.022,
    outputSoftness: 1.15,
  },

  // ── Main hook (80s raï synth-accordion / Casio keyboard) ──────────────────
  // Smooth, catchy 2-bar phrase in the raï spirit: bright but soft, never
  // shrill. No plucked/guitar timbre, no vocals. Repeats through the loop
  // with small variations every few repeats.
  // [16th-slot (0-15), MIDI note, length in 16ths]
  hookPhrases: {
    // Bar A: G4 Bb4 C5 Bb4 G4—— F4  (degrees 5 b7 1 b7 5—— 4)
    barA: [
      [0, 67, 2],   // G4 (5)
      [2, 70, 1],   // Bb4 (b7)
      [3, 72, 3],   // C5 (1), except on G7(b9) bars
      [6, 70, 2],   // Bb4 (b7)
      [8, 67, 3],   // G4 (5)
      [12, 65, 1],  // F4 (4) — leaves the "and of 4" gap for the answer
    ],
    // Dominant-only A phrase: keep the contour, but use D5 (2, the G7 fifth)
    // at slot 3 instead of C5 (11), avoiding C5/B4's semitone rub on G7(b9).
    barADominant: [
      [0, 67, 2],   // G4 (5)
      [2, 70, 1],   // Bb4 (b7)
      [3, 74, 3],   // D5 (2; G7 fifth), on the shared swung slot
      [6, 70, 2],   // Bb4 (b7)
      [8, 67, 3],   // G4 (5)
      [12, 65, 1],  // F4 (4)
    ],
    // Bar B: Eb5 D5 C5 Bb4 G4———  (degrees b3 2 1 b7 5———)
    barB: [
      [0, 75, 2.5], // Eb5 (b3), leaves a clean release before swung D5 at slot 3
      [3, 74, 1],   // D5 (2)
      [4, 72, 2],   // C5 (1)
      [6, 70, 2],   // Bb4 (b7)
      [8, 67, 4],   // G4 (5) — held; the answer fills the end of the bar
    ],
    // Bar B' (phrase-end variation, over G7): Ab4 B4 D5 B4 D5 Ab4 G4——
    // (degrees b6 7 2 7 2 b6 5). D5 is the G7 fifth; the former C5 (11)
    // formed a sustained semitone against B4 on beats 2 and 3.
    barBVariation: [
      [0, 68, 2],   // Ab4 (b6 / G7 b9 colour)
      [2, 71, 2],   // B4 (raised 7th)
      [4, 74, 2],   // D5 (2; G7 fifth)
      [6, 71, 1],   // B4 (raised 7th)
      [8, 74, 2],   // D5 (2; G7 fifth)
      [10, 68, 2],  // Ab4 (b6)
      [12, 67, 1],  // G4 (5) — leaves a clean gap before the phrase-end answer
    ],
    // Bar B2 (light bounce variation): Eb5 F5 Eb5 C5 Bb4 G4———
    barBVariation2: [
      [0, 75, 3],   // Eb5 (b3)
      [3, 77, 1],   // F5 (4)
      [4, 75, 2],   // Eb5 (b3)
      [6, 72, 2],   // C5 (1)
      [8, 70, 2],   // Bb4 (b7)
      [10, 67, 4],  // G4 (5)
    ],
  },
  hookVariationOnRepeats: [4, 8],   // B' Hijaz turn at the 8-bar phrase ends (G7 units)
  hookVariation2OnRepeats: [2, 6],  // small bounce variation every few repeats
  hookAccentSlots: [0],
  // Algerian modal ornaments: quick grace notes, a touch of the raised 7th.
  // [phrase name, slot, grace MIDI, optional list of repeats]
  hookGraceNotes: [
    ['B', 0, 74, null],     // D5 grace into Eb5 (raï appoggiatura)
    ["B'", 2, 68, null],    // Ab4 grace into B4 (Hijaz lean)
  ],
  hookGraceLeadSec: 0.035,
  hookGraceLengthSec: 0.055,
  hookLevelsDb: { note: -13.0, accent: -11.6, grace: -21.5 },
  hookTimbre: {
    attackSec: 0.022,
    releaseSec: 0.09,
    vibratoDelaySec: 0.15,
    vibratoHz: 5.2,
    vibratoCents: 11,
    harmonicGains: [1, 0.42, 0.26, 0.15, 0.08, 0.04], // soft reed/square blend
    detuneCents: 7,
    detunedMix: 0.35,
    chiffMix: 0.05,          // tiny bellows chiff at onset
    chiffLowpassHz: 1500,
    chiffDecaySec: 0.03,
    outputSoftness: 0.9,
  },

  // ── Call-and-response answers (off-beats) ─────────────────────────────────
  // A gasba/ney-flute phrase answers hook bar A on the "and of 4"; soft brass
  // stabs answer some B bars; the B' phrase ends get a short Hijaz flute fill.
  answerPhrases: {
    barA: [
      [14, 72, 1.0], // C5 (offbeat answer)
      [15, 70, 0.5], // Bb4; short tail clears the next downbeat
    ],
    barADominant: [
      [14, 74, 1.0], // D5 (G7 fifth)
      [15, 67, 0.5], // G4 (root); clears the B' pickup at the next bar
    ],
    barB: [], // answered by a soft brass stab instead (see brassStabs.hits)
    barBVariation: [
      [14, 68, 0.5],   // Ab4
      [14.5, 71, 0.5], // B4 (raised 7th)
      [15, 72, 0.6],   // C5 — short Hijaz resolution before the loop join
    ],
    barBVariation2: [], // answered by the bar-12 brass stab
  },
  answerFluteLevelDb: -19.5,
  answerFluteTimbre: {
    attackSec: 0.03,
    releaseSec: 0.02,
    vibratoDelaySec: 0.1,
    vibratoHz: 5.6,
    vibratoCents: 15,
    harmonicGains: [1, 0.3, 0.18, 0.08, 0.03], // reedier than a ney: gasba colour
    breathNoiseMix: 0.12,
    breathLowpassHz: 2600,
    slideInSec: 0.055,      // gasba pitch slide into the note
    slideStartRatio: 0.945,
    outputSoftness: 0.85,
    pan: 0.32,
  },
  // Soft 80s brass stabs on the off-beats, sparingly (3 per loop).
  brassStabs: {
    hits: [
      [10, 14, 'Cm9'],
      [12, 14, 'Fm9'],   // pushes into the full groove return at bar 13
      [14, 14, 'Abmaj9'],
    ],
  },
  brassLevelDb: -19.0,
  brassTimbre: {
    attackSec: 0.012,
    decayPerSec: 6.8,
    harmonicGains: [1, 0.52, 0.33, 0.2, 0.12, 0.06, 0.03], // saw-ish stack
    detuneCents: 10,
    detunedMix: 0.42,
    lowpassHz: 2750,
    outputSoftness: 1.0,
  },

  // ── Rhodes electric piano comp (80s funk voicings) ────────────────────────
  // [16th-slot, length in 16ths] — syncopated comp under the hook.
  epCompSlots: [[0, 4.5], [6, 2.5], [11, 2.5]],
  epLevelDb: -20.5,
  epTimbre: {
    attackSec: 0.014,
    decayPerSec: 1.55,
    harmonicGains: [1, 0.3, 0.08],
    tineRatio: 4.02,        // Rhodes tine bark
    tineGain: 0.11,
    tineDecayPerSec: 24,
    outputSoftness: 1.05,
    panPositions: [-0.22, 0.1, -0.1, 0.2],
  },

  // ── Vintage string-synth pad (low gain) ───────────────────────────────────
  padLevelDb: -29.5,
  padTimbre: {
    attackSec: 0.42,
    releaseSec: 0.55,
    detuneCents: 8,
    detunedMix: 0.5,
    harmonicGains: [1, 0.52, 0.3, 0.17, 0.09, 0.05], // string-machine saw stack
    lowpassHz: 2300,
    outputSoftness: 0.9,
  },

  // ── Continuous low-mid counter-melody (warm analog string/flute lead) ──────
  // One monophonic 4-bar A/B/A/B motif, reharmonized to each 2-bar chord cell,
  // entering at bar 7. Bar-A cells use three long chord tones; bar-B cells
  // answer them, thinning to one held tone under the busy B' hook/answer. A
  // small variation begins 8 bars after entry (bars 15-16); the final G3 slide
  // is folded onto the loop start.
  // Note event format: [16th-slot, MIDI note, duration in 16th slots].
  counterMelody: {
    entryBar: 7,
    arrangementBars: [7,8,9,10,11,12,13,14,15,16],
    phraseBars: 4,
    variationEveryBars: 8,
    variationBars: [15,16],
    variationNotesByBar: {
      15: [[4, 55, 4], [8, 62, 4], [12, 62, 1.4]], // phrase-end D4 lift; yields to the D5 answer
      16: [[4, 55, 4.5]], // gentle shorter G3 hold under the final B' turn
    },
    levelDb: -22.5, // 9.5 dB below the hook's normal-note level
    pan: -0.12,
    notesByHarmony: {
      'Cm9': {
        // bar A motif: G3 C4 G3; bar B: G3 G3 C4 (Bb3 grace) C4
        barA: [[4, 55, 4], [8, 60, 4], [12, 55, 3]],
        barB: [[0, 55, 4], [4, 55, 4], [8, 60, 3.66], [12, 60, 3]],
      },
      'Fm9': {
        // bar A motif: Eb3 F3 Eb3; light-bounce B2: Ab3 G3 F3 Eb3
        barA: [[4, 51, 4], [8, 53, 4], [12, 51, 3]],
        barBVariation2: [[0, 56, 4], [4, 55, 4], [8, 53, 4], [12, 51, 3]],
      },
      'Abmaj9': {
        // bar A motif: Ab3 C4 G3; bar B: G3 G3 C4 C4 Bb3
        // Lower chord tones clear the hook's C5/Bb4 pickup at beat 2.
        barA: [[4, 56, 4], [8, 60, 4], [12, 55, 4]],
        barB: [[0, 55, 4], [4, 55, 4], [8, 60, 3.66], [12, 58, 2]],
      },
      'G7(b9)': {
        // Dominant A: rest through hook pickup, then G3-D4-G3.
        // B': one sustained G3 response in the hook's open middle.
        barA: [[4, 55, 4], [8, 62, 4], [12, 55, 1.4]],
        barBVariation: [[4, 55, 5]],
      },
    },
    // Phrase-end raï grace notes, each stepping into the following chord tone:
    // [bar, slot, MIDI, durationSlots, levelDbOffset]
    phraseEndGraceNotes: [
      [10, 11.5, 58, 0.34, -4], // Bb3 -> C4 at the Cm9 phrase end
      [14, 11.5, 60, 0.34, -4], // C4 -> Bb3 at the Abmaj9 phrase end
    ],
    // Final short portamento is part of the loop tail; tail-fold puts its G3
    // resolution on bar 1 without adding a second voice or a new arrangement.
    loopTailSlide: {
      bar: 16,
      slot: 15.5,
      note: 55, // G3 (5)
      durationSlots: 1.5,
      slideFromMidi: 62, // D4 (2)
      slideSec: 0.045,
      levelDbOffset: -4,
    },
    timbre: {
      attackSec: 0.038,
      releaseSec: 0.075,
      graceAttackSec: 0.006,
      portamentoSec: 0.065,
      portamentoMaxSemitones: 4,
      swingLegatoToleranceSec: 0.026,
      vibratoDelaySec: 0.18,
      vibratoHz: 4.4,
      vibratoCents: 4,
      detuneCents: 3,
      detunedMix: 0.16,
      harmonicGains: [1, 0.25, 0.09, 0.03, 0.01],
      lowpassHz: 2400,
      outputSoftness: 0.9,
    },
  },

  // ── Rhythm / percussion (4/4, 16th grid, slight swing) ────────────────────
  // Old-school drum-machine kit (tight 808-style kick, crisp gated snare,
  // 808 handclaps, finger snaps, closed hats + a few open-hat accents)
  // layered with a maqsoum-derived darbouka pattern (low dum, sharp tak)
  // that gives the raï pulse.
  rhythm: {
    slotsPerBar: 16,
    kickSlots: [0, 6, 10],   // 1, 2+, 3+ — locked with the bass
    kickPushSlots: [14],     // turnaround push on kickPushBars
    snareSlots: [4, 12],     // gated snare backbeats
    clapSlots: [4, 12],      // 808 handclaps layered on the backbeats
    snapSlots: [4, 12],      // finger snaps (soft shimmer on the backbeats)
    hatSlots: [0, 2, 4, 6, 8, 10, 12, 14], // closed hats on 8ths
    hatAccentSlots: [0, 4, 8, 12],
    openHatSlots: [14],      // open hat replaces the closed hat on openHatBars
    darboukaDumSlots: [0, 10],   // maqsoum: dum on 1 and 3+
    darboukaTakSlots: [4, 6, 12], // sharp taks
    darboukaGhostTakSlots: [14],  // very light extra tak on even bars
  },
  percussionLevelsDb: {
    kick: -11.5, kickPush: -13.5,
    snare: -14.5,
    clap: -21.0,
    snap: -25.5,
    hatAccent: -23.5, hat: -27.0, openHat: -22.5,
    darboukaDum: -19.5, darboukaTak: -22.0, darboukaGhostTak: -27.5,
  },
  percussionTimbres: {
    kick: {
      durationSec: 0.30,
      attackSec: 0.0015,
      pitchStartHz: 62,
      pitchEndHz: 43, // tight 808 body, no boomy rumble on phones
      pitchDropSec: 0.042,
      decaySec: 0.105,
      secondHarmonic: 0.14,
      clickMix: 0.06,
      clickDecaySec: 0.006,
      attackNoiseMix: 0.05,
      attackNoiseCenter: 0.5,
    },
    snare: {
      durationSec: 0.17,
      attackSec: 0.001,
      decaySec: 0.038,
      gateFadeSec: 0.025, // crisp gated-style tail
      bodyHz: 196,
      bodyDecaySec: 0.05,
      bodyMix: 0.38,
      noiseMix: 0.62,
      noiseHighpassHz: 850,
      noiseLowpassHz: 7000,
    },
    clap: {
      durationSec: 0.15,
      burstDelaysSec: [0, 0.009, 0.018, 0.027],
      firstDecaySec: 0.016,
      secondDecaySec: 0.08,
      secondBurstMix: 0.38,
      highpassHz: 700,
      lowpassHz: 6400,
    },
    snap: {
      durationSec: 0.09,
      attackSec: 0.0008,
      decaySec: 0.011,
      bodyHz: 1180,
      bodyDecaySec: 0.03,
      bodyMix: 0.4,
      noiseHighpassHz: 1200,
      noiseLowpassHz: 8600,
      noiseDecaySec: 0.008,
    },
    hatClosed: {
      durationSec: 0.055,
      attackSec: 0.0006,
      decaySec: 0.0125,
      metalDecaySec: 0.02,
      partials: [[5200, 0.16], [7900, 0.12], [10400, 0.07]],
      noiseHighpassHz: 2100,
      noiseLowpassHz: 9200,
      noiseMix: 0.22,
    },
    hatOpen: {
      durationSec: 0.26,
      attackSec: 0.0006,
      decaySec: 0.075,
      metalDecaySec: 0.11,
      partials: [[5200, 0.16], [7900, 0.12], [10400, 0.07]],
      noiseHighpassHz: 2100,
      noiseLowpassHz: 8800,
      noiseMix: 0.22,
    },
    darboukaTak: {
      durationSec: 0.11,
      noiseMix: 0.55,
      attackSec: 0.001,
      bodyHz: 250,
      bodyMix: 0.35,
      noiseLowpassHz: 1850,
      decaySec: 0.03,
    },
    darboukaDum: {
      durationSec: 0.21,
      attackSec: 0.002,
      pitchStartHz: 126,
      pitchEndHz: 73,
      pitchDropSec: 0.052,
      decaySec: 0.082,
      secondHarmonic: 0.22,
      attackNoiseMix: 0.1,
      attackNoiseCenter: 0.5,
    },
  },

  // ── Arrangement / build schedule (16 bars) ─────────────────────────────────
  // Progressive entry across the loop, one short drum drop-out before the
  // groove comes back, full groove at the end leading seamlessly into bar 1.
  arrangement: {
    // Bars where each layer is active (1-based). Bass is always on.
    drumBars:   [1,2,3,4,5,6,7,8,9,10,12,13,14,15,16], // bar 11 = DROP-OUT
    lightDrumBars: [12],  // kick + hats + darbouka only (recovery bar)
    epBars:     [3,4,5,6,7,8,9,10,11,12,13,14,15,16],
    padBars:    [3,4,5,6,7,8,9,10,11,12,13,14,15,16],
    hookBars:   [5,6,7,8,9,10,11,12,13,14,15,16],
    answerBars: [7,8,9,10,11,12,13,14,15,16], // flute answers + brass stabs
    breakdownBars: [11],  // drums out; bass/keys/hook/answer keep playing
    kickPushBars: [2,4,6,8,10,12,14,16], // turnaround kick push on "and of 4"
    openHatBars: [4, 8, 12, 16],
    darboukaGhostTakBars: [2,4,6,8,10,12,14,16],
    // Schedule: bars 1-2 drums+bass | 3-4 +keys+pad | 5-6 +hook |
    // 7-8 +answer (full) | 9-10 full | 11 drum drop-out | 12 light return |
    // 13-16 full; bar 16 (Hijaz turn + fill + kick push + bass pickup)
    // anticipates the bar-1 downbeat.
  },

  // ── Cartoon accent (tiny, at most one per 8 bars — absolute minimum) ──────
  cartoonAccents: {
    bars: [8, 16],
    slot: 7.2,
    durationSec: 0.09,
    startMidi: 79,  // G5
    endMidi: 82,    // Bb5 (tiny "doot" arc)
    levelDb: -31.0,
    pan: 0.26,
    attackSec: 0.006,
    decaySec: 0.05,
    secondHarmonic: 0.12,
  },

  instrumentPans: {
    hook: 0.06,
    bass: 0,
    kick: 0,
    snare: 0,
    clapL: -0.22,
    clapR: 0.22,
    snap: 0.3,
    hatA: -0.24,
    hatB: 0.24,
    darboukaDum: -0.12,
    darboukaTak: 0.18,
  },

  // ── Master / loop ──────────────────────────────────────────────────────────
  masterGainDb: -0.5,
  masterLowpassHz: 12500, // no harsh highs
  masterSaturationDrive: 1.06,
  // The funk mix carries more transient energy than the earlier tracks, so the
  // ceiling/ratio are set to keep true peak below -3 dBTP at -16 LUFS.
  masterLimiter: { ceiling: 0.5, ratio: 8 },
  seamCrossfadeMs: 50,
  seamRepairMs: 5, // smooth residual end-to-start difference after the cyclic blend
  // Release/reverb tail overhang folded back onto the loop start (seconds).
  tailFoldSec: 2.0,
};
// ─── End of MUSICAL PARAMETERS ───────────────────────────────────────────────
const here = path.dirname(fileURLToPath(import.meta.url));
const sr = PARAMS.sampleRate;
const quarterSec = 60 / PARAMS.bpm;
const sixteenthSec = quarterSec / 4;
const barSec = quarterSec * PARAMS.beatsPerBar;
const totalSamples = Math.round(barSec * PARAMS.bars * sr);
// Extra render room past the loop end, so releases can ring out and be folded
// back onto the loop start (see the tail-fold step below).
const tailSamples = Math.round(PARAMS.tailFoldSec * sr);
const left = new Float32Array(totalSamples + tailSamples);
const right = new Float32Array(totalSamples + tailSamples);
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

// 4/4 16th-grid timing with a slight swing: odd 16th slots are delayed.
function stepTime(bar, slot) {
  const swung = Math.floor(slot) % 2 === 1
    ? slot * sixteenthSec + PARAMS.swing * quarterSec
    : slot * sixteenthSec;
  return (bar - 1) * barSec + swung;
}

// ── Round analog-synth funk bass ────────────────────────────────────────────
function funkBassVoice(note, durationSec) {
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
function bassNote(note, timeSec, durationSec, levelDb, pan = PARAMS.instrumentPans.bass) {
  placeMono(Math.round(timeSec * sr), funkBassVoice(note, durationSec), amp(levelDb), pan);
}

// ── 80s raï synth-accordion / Casio keyboard (hook) ─────────────────────────
function synthAccordionVoice(note, writtenDurationSec) {
  const T = PARAMS.hookTimbre;
  const totalDuration = writtenDurationSec + T.releaseSec;
  const count = Math.max(1, Math.ceil(totalDuration * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  const detunedFrequency = fundamental * 2 ** (T.detuneCents / 1200);
  const vibratoRatio = 2 ** (T.vibratoCents / 1200) - 1;
  const chiffAlpha = 1 - Math.exp(-2 * Math.PI * T.chiffLowpassHz / sr);
  let phase = 0;
  let detunedPhase = 0;
  let chiff = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const vibratoEnvelope = Math.max(0, Math.min(1, (time - T.vibratoDelaySec) / T.vibratoDelaySec));
    const vibrato = 1 + vibratoRatio * vibratoEnvelope * Math.sin(2 * Math.PI * T.vibratoHz * time);
    phase += 2 * Math.PI * fundamental * vibrato / sr;
    detunedPhase += 2 * Math.PI * detunedFrequency * vibrato / sr;
    const attack = Math.min(1, time / T.attackSec);
    const release = time > writtenDurationSec
      ? Math.max(0, 1 - (time - writtenDurationSec) / T.releaseSec)
      : 1;
    const envelope = attack * release;
    let tone = 0;
    for (let h = 0; h < T.harmonicGains.length; h++) {
      const multiplier = h + 1;
      tone += T.harmonicGains[h] * (
        Math.sin(phase * multiplier) * (1 - T.detunedMix) +
        Math.sin(detunedPhase * multiplier) * T.detunedMix
      );
    }
    chiff += chiffAlpha * (rand() - chiff);
    out[i] = Math.tanh((tone + chiff * T.chiffMix * Math.exp(-time / T.chiffDecaySec)) * envelope * T.outputSoftness);
  }
  return out;
}
function hookNote(note, timeSec, durationSec, levelDb, pan = PARAMS.instrumentPans.hook) {
  placeMono(Math.round(timeSec * sr), synthAccordionVoice(note, durationSec), amp(levelDb), pan);
}

// ── Gasba/ney-flute answer (reedier, with a short slide-in) ─────────────────
function gasbaVoice(note, writtenDurationSec) {
  const T = PARAMS.answerFluteTimbre;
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
    // Short slide up into pitch (gasba ornament).
    const slide = time < T.slideInSec
      ? T.slideStartRatio + (1 - T.slideStartRatio) * (time / T.slideInSec)
      : 1;
    const vibratoEnvelope = Math.max(0, Math.min(1, (time - T.vibratoDelaySec) / T.vibratoDelaySec));
    const vibrato = 1 + vibratoRatio * vibratoEnvelope * Math.sin(2 * Math.PI * T.vibratoHz * time);
    phase += 2 * Math.PI * fundamental * slide * vibrato / sr;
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
    out[i] = Math.tanh((tone + breath * T.breathNoiseMix) * envelope * T.outputSoftness);
  }
  return out;
}
function answerFluteNote(note, timeSec, durationSec, levelDb, pan = PARAMS.answerFluteTimbre.pan) {
  placeMono(Math.round(timeSec * sr), gasbaVoice(note, durationSec), amp(levelDb), pan);
}

// ── Soft 80s brass stab ─────────────────────────────────────────────────────
function brassVoice(note, durationSec) {
  const T = PARAMS.brassTimbre;
  const count = Math.max(1, Math.ceil(durationSec * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  const detunedFrequency = fundamental * 2 ** (T.detuneCents / 1200);
  const alpha = 1 - Math.exp(-2 * Math.PI * T.lowpassHz / sr);
  let phase = 0;
  let detunedPhase = 0;
  let low = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    phase += 2 * Math.PI * fundamental / sr;
    detunedPhase += 2 * Math.PI * detunedFrequency / sr;
    const attack = Math.min(1, time / T.attackSec);
    const envelope = attack * Math.exp(-time * T.decayPerSec);
    let tone = 0;
    for (let h = 0; h < T.harmonicGains.length; h++) {
      const multiplier = h + 1;
      tone += T.harmonicGains[h] * (
        Math.sin(phase * multiplier) * (1 - T.detunedMix) +
        Math.sin(detunedPhase * multiplier) * T.detunedMix
      );
    }
    low += alpha * (tone * envelope - low);
    out[i] = Math.tanh(low * T.outputSoftness);
  }
  return out;
}
function brassStab(timeSec, voicing, durationSec = 0.22, pan = -0.32) {
  voicing.forEach((note, index) => {
    placeMono(Math.round(timeSec * sr), brassVoice(note, durationSec), amp(PARAMS.brassLevelDb), pan + index * 0.06);
  });
}

// ── Warm Rhodes electric piano ──────────────────────────────────────────────
function epVoice(note, durationSec) {
  const T = PARAMS.epTimbre;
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
    tone += T.tineGain * Math.sin(phase * T.tineRatio) * Math.exp(-time * T.tineDecayPerSec);
    out[i] = Math.tanh(tone * envelope * T.outputSoftness);
  }
  return out;
}
function epChord(chordName, timeSec, lengthSixteenths) {
  const voicing = PARAMS.harmony.epVoicings[chordName];
  voicing.forEach((note, index) => {
    placeMono(
      Math.round(timeSec * sr),
      epVoice(note, lengthSixteenths * sixteenthSec),
      amp(PARAMS.epLevelDb),
      PARAMS.epTimbre.panPositions[index % PARAMS.epTimbre.panPositions.length],
    );
  });
}

// ── Vintage string-synth pad ────────────────────────────────────────────────
function padVoice(note, writtenDurationSec) {
  const T = PARAMS.padTimbre;
  const totalDuration = writtenDurationSec + T.releaseSec;
  const count = Math.max(1, Math.ceil(totalDuration * sr));
  const out = new Float32Array(count);
  const fundamental = midiHz(note);
  const detunedFrequency = fundamental * 2 ** (T.detuneCents / 1200);
  const alpha = 1 - Math.exp(-2 * Math.PI * T.lowpassHz / sr);
  let phase = 0;
  let detunedPhase = 0;
  let low = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    phase += 2 * Math.PI * fundamental / sr;
    detunedPhase += 2 * Math.PI * detunedFrequency / sr;
    const attack = Math.min(1, time / T.attackSec);
    const release = time > writtenDurationSec
      ? Math.max(0, 1 - (time - writtenDurationSec) / T.releaseSec)
      : 1;
    const envelope = attack * release;
    let tone = 0;
    for (let h = 0; h < T.harmonicGains.length; h++) {
      const multiplier = h + 1;
      tone += T.harmonicGains[h] * (
        Math.sin(phase * multiplier) * (1 - T.detunedMix) +
        Math.sin(detunedPhase * multiplier) * T.detunedMix
      );
    }
    low += alpha * (tone * envelope - low);
    out[i] = Math.tanh(low * T.outputSoftness);
  }
  return out;
}
function padChord(chordName, timeSec) {
  const voicing = PARAMS.harmony.padVoicings[chordName];
  voicing.forEach((note, index) => {
    placeMono(Math.round(timeSec * sr), padVoice(note, barSec), amp(PARAMS.padLevelDb), (index - 1) * 0.18);
  });
}

// ── Monophonic warm analog-string counter-melody ─────────────────────────────
function renderCounterMelody(events) {
  const T = PARAMS.counterMelody.timbre;
  const out = new Float32Array(left.length);
  if (!events.length) return out;

  const ordered = events
    .map((event) => ({ ...event, startSample: Math.round(stepTime(event.bar, event.slot) * sr) }))
    .sort((a, b) => a.startSample - b.startSample || a.note - b.note);
  const filterAlpha = 1 - Math.exp(-2 * Math.PI * T.lowpassHz / sr);
  const detuneRatio = 2 ** (T.detuneCents / 1200);
  const vibratoRatio = 2 ** (T.vibratoCents / 1200) - 1;
  let phase = 0;
  let detunedPhase = 0;
  let low = 0;
  let previousEndSample = null;
  let previousNote = null;
  const maxLegatoGap = Math.round(T.swingLegatoToleranceSec * sr);
  const releaseSamplesTotal = Math.round(T.releaseSec * sr);

  for (let eventIndex = 0; eventIndex < ordered.length; eventIndex++) {
    const event = ordered[eventIndex];
    const next = ordered[eventIndex + 1];
    const nextStartSample = next ? next.startSample : left.length;
    const declaredEnd = event.startSample + Math.max(1, Math.round(event.durationSlots * sixteenthSec * sr));
    const declaredGap = nextStartSample - declaredEnd;
    const isSwingLegato = declaredGap > 0 && declaredGap <= maxLegatoGap;
    const noteEndSample = Math.min(nextStartSample, isSwingLegato ? nextStartSample : declaredEnd);
    const releaseSamples = noteEndSample < nextStartSample
      ? Math.min(releaseSamplesTotal, nextStartSample - noteEndSample)
      : 0;
    const renderEndSample = Math.min(left.length, noteEndSample + releaseSamples);
    const connected = previousEndSample !== null && Math.abs(event.startSample - previousEndSample) <= 1;
    const targetMidi = event.note;
    const sourceMidi = event.slideFromMidi ?? (
      connected && Math.abs(targetMidi - previousNote) <= T.portamentoMaxSemitones
        ? previousNote
        : targetMidi
    );
    const sourceHz = midiHz(sourceMidi);
    const targetHz = midiHz(targetMidi);
    const slideSec = event.slideSec ?? (sourceMidi !== targetMidi ? T.portamentoSec : 0);
    const slideSamples = Math.max(1, Math.round(slideSec * sr));
    const eventLevel = amp(PARAMS.counterMelody.levelDb + (event.levelDbOffset || 0));
    const attackSec = event.isGrace ? T.graceAttackSec : T.attackSec;
    const attackSamples = Math.max(1, Math.round(attackSec * sr));
    if (!connected) low = 0;

    for (let sample = event.startSample; sample < renderEndSample; sample++) {
      const sinceStart = sample - event.startSample;
      const inNote = sample < noteEndSample;
      const attack = connected ? 1 : Math.min(1, sinceStart / attackSamples);
      const release = inNote || releaseSamples === 0
        ? 1
        : Math.max(0, 1 - (sample - noteEndSample + 1) / releaseSamples);
      const envelope = attack * release;
      const glide = slideSec > 0 && sinceStart < slideSamples
        ? Math.min(1, sinceStart / slideSamples)
        : 1;
      const frequency = sourceHz * (targetHz / sourceHz) ** glide;
      const vibratoEnvelope = Math.max(0, Math.min(1, (sinceStart / sr - T.vibratoDelaySec) / T.vibratoDelaySec));
      const vibrato = 1 + vibratoRatio * vibratoEnvelope * Math.sin(2 * Math.PI * T.vibratoHz * sinceStart / sr);
      phase += 2 * Math.PI * frequency * vibrato / sr;
      detunedPhase += 2 * Math.PI * frequency * detuneRatio * vibrato / sr;
      let tone = 0;
      for (let harmonic = 0; harmonic < T.harmonicGains.length; harmonic++) {
        const multiplier = harmonic + 1;
        tone += T.harmonicGains[harmonic] * (
          Math.sin(phase * multiplier) * (1 - T.detunedMix) +
          Math.sin(detunedPhase * multiplier) * T.detunedMix
        );
      }
      low += filterAlpha * (tone - low);
      out[sample] = Math.tanh(low * T.outputSoftness) * envelope * eventLevel;
    }

    previousEndSample = noteEndSample;
    previousNote = targetMidi;
  }
  return out;
}

// ── Tight 808-style kick ────────────────────────────────────────────────────
function kickHit(timeSec, levelDb, pan = PARAMS.instrumentPans.kick) {
  const T = PARAMS.percussionTimbres.kick;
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
    const click = Math.exp(-time / T.clickDecaySec) * T.clickMix * (rand() * 0.5 + 0.5);
    out[i] = (Math.sin(phase) + T.secondHarmonic * Math.sin(phase * 2) + noise + click) * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Crisp gated-style snare ─────────────────────────────────────────────────
function snareHit(timeSec, levelDb, pan = PARAMS.instrumentPans.snare) {
  const T = PARAMS.percussionTimbres.snare;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * T.noiseHighpassHz / sr);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * T.noiseLowpassHz / sr);
  let highpassState = 0;
  let lowpassState = 0;
  let bodyPhase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const noise = rand();
    highpassState += lowAlpha * (noise - highpassState);
    const bright = noise - highpassState;
    lowpassState += highAlpha * (bright - lowpassState);
    bodyPhase += 2 * Math.PI * T.bodyHz / sr;
    const envelope = Math.exp(-time / T.decaySec);
    // Short gate fade: the tail cuts off crisply instead of ringing.
    const gate = time > T.durationSec - T.gateFadeSec
      ? Math.max(0, (T.durationSec - time) / T.gateFadeSec)
      : 1;
    const body = Math.sin(bodyPhase) * Math.exp(-time / T.bodyDecaySec) * T.bodyMix;
    out[i] = (lowpassState * T.noiseMix + body) * envelope * gate * Math.min(1, time / T.attackSec + 0.001);
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── 808-style handclap ──────────────────────────────────────────────────────
function handClap(timeSec, levelDb, pan = 0) {
  const T = PARAMS.percussionTimbres.clap;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * T.highpassHz / sr);
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * T.lowpassHz / sr);
  let highState = 0;
  let lowState = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const noise = rand();
    highState += highAlpha * (noise - highState);
    const bright = noise - highState;
    lowState += lowAlpha * (bright - lowState);
    let envelope = 0;
    for (const delay of T.burstDelaysSec) {
      const local = time - delay;
      if (local >= 0) {
        envelope += Math.exp(-local / T.firstDecaySec);
      }
    }
    envelope += T.secondBurstMix * Math.exp(-time / T.secondDecaySec);
    out[i] = lowState * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Finger snap ─────────────────────────────────────────────────────────────
function fingerSnap(timeSec, levelDb, pan = PARAMS.instrumentPans.snap) {
  const T = PARAMS.percussionTimbres.snap;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * T.noiseHighpassHz / sr);
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * T.noiseLowpassHz / sr);
  let highState = 0;
  let lowState = 0;
  let bodyPhase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const noise = rand();
    highState += highAlpha * (noise - highState);
    const bright = noise - highState;
    lowState += lowAlpha * (bright - lowState);
    bodyPhase += 2 * Math.PI * T.bodyHz / sr;
    const attack = Math.min(1, time / T.attackSec + 0.001);
    const snap = lowState * Math.exp(-time / T.noiseDecaySec);
    const body = Math.sin(bodyPhase) * Math.exp(-time / T.bodyDecaySec) * T.bodyMix;
    out[i] = (snap + body) * attack;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Closed / open hi-hats ───────────────────────────────────────────────────
function hatHit(timeSec, levelDb, openHat = false, pan = 0) {
  const T = openHat ? PARAMS.percussionTimbres.hatOpen : PARAMS.percussionTimbres.hatClosed;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * T.noiseHighpassHz / sr);
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * T.noiseLowpassHz / sr);
  const phases = T.partials.map(() => rand() * 2 * Math.PI);
  let highState = 0;
  let lowState = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const noise = rand();
    highState += highAlpha * (noise - highState);
    const bright = noise - highState;
    lowState += lowAlpha * (bright - lowState);
    let metal = 0;
    for (let p = 0; p < T.partials.length; p++) {
      const [frequency, gain] = T.partials[p];
      metal += gain * Math.sin(2 * Math.PI * frequency * time + phases[p]) * Math.exp(-time / T.metalDecaySec);
    }
    const envelope = Math.min(1, time / T.attackSec + 0.001) * Math.exp(-time / T.decaySec);
    out[i] = (metal + lowState * T.noiseMix) * envelope;
  }
  placeMono(Math.round(timeSec * sr), out, amp(levelDb), pan);
}

// ── Darbouka (maqsoum pulse: low dum, sharp tak) ────────────────────────────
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

// ── Tiny cartoon "doot" (absolute minimum: at most one per 8 bars) ──────────
function doot(timeSec) {
  const T = PARAMS.cartoonAccents;
  const count = Math.max(1, Math.ceil(T.durationSec * sr));
  const out = new Float32Array(count);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / sr;
    const u = i / Math.max(1, count - 1);
    const note = T.startMidi + (T.endMidi - T.startMidi) * u;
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
function chordForBar(bar) {
  const loopBar = ((bar - 1) % PARAMS.harmony.loopBars) + 1;
  const chordIndex = Math.floor((loopBar - 1) / PARAMS.harmony.barsPerChordUnit);
  return PARAMS.harmony.chordNames[chordIndex];
}

const counterMelodyEvents = [];

// ── Render 16 bars (plus tail overhang for the fold-back) ───────────────────
for (let bar = 1; bar <= PARAMS.bars; bar++) {
  const timeAt = (slot) => stepTime(bar, slot);
  const rhythm = PARAMS.rhythm;
  const levels = PARAMS.percussionLevelsDb;
  const pans = PARAMS.instrumentPans;
  const chordName = chordForBar(bar);

  // Funk bass ostinato (always on; 2-bar pattern per chord unit)
  const bassUnit = PARAMS.bassOstinato[chordName];
  const bassPhrase = (bar - 1) % 2 === 0 ? bassUnit.barA : bassUnit.barB;
  for (const [slot, note, lengthSixteenths, levelOffset] of bassPhrase) {
    bassNote(note, timeAt(slot), lengthSixteenths * sixteenthSec, PARAMS.bassLevelDb + (levelOffset || 0));
  }

  // Drums (old-school kit + darbouka) — full drop-out on the breakdown bar.
  if (isActive(bar, PARAMS.arrangement.drumBars)) {
    const light = PARAMS.arrangement.lightDrumBars.includes(bar);

    for (const slot of rhythm.kickSlots) {
      kickHit(timeAt(slot), levels.kick);
    }
    if (PARAMS.arrangement.kickPushBars.includes(bar)) {
      for (const slot of rhythm.kickPushSlots) {
        kickHit(timeAt(slot), levels.kickPush);
      }
    }

    if (!light) {
      for (const slot of rhythm.snareSlots) snareHit(timeAt(slot), levels.snare);
      for (let i = 0; i < rhythm.clapSlots.length; i++) {
        const pan = i % 2 === 0 ? pans.clapL : pans.clapR;
        handClap(timeAt(rhythm.clapSlots[i]) + 0.008, levels.clap, pan); // layered with snare
      }
      for (const slot of rhythm.snapSlots) fingerSnap(timeAt(slot) + 0.012, levels.snap);
    }

    const openHatBar = PARAMS.arrangement.openHatBars.includes(bar);
    for (let i = 0; i < rhythm.hatSlots.length; i++) {
      const slot = rhythm.hatSlots[i];
      const isOpen = openHatBar && rhythm.openHatSlots.includes(slot);
      const isAccent = rhythm.hatAccentSlots.includes(slot);
      const level = isOpen ? levels.openHat : (isAccent ? levels.hatAccent : levels.hat);
      const pan = i % 2 === 0 ? pans.hatA : pans.hatB;
      hatHit(timeAt(slot), level, isOpen, pan);
    }

    for (const slot of rhythm.darboukaDumSlots) darboukaDum(timeAt(slot), levels.darboukaDum);
    for (const slot of rhythm.darboukaTakSlots) darboukaTak(timeAt(slot), levels.darboukaTak);
    if (PARAMS.arrangement.darboukaGhostTakBars.includes(bar)) {
      for (const slot of rhythm.darboukaGhostTakSlots) darboukaTak(timeAt(slot), levels.darboukaGhostTak);
    }
  }

  // Rhodes comp + string pad (keys enter at bar 3)
  if (isActive(bar, PARAMS.arrangement.epBars)) {
    for (const [slot, lengthSixteenths] of PARAMS.epCompSlots) {
      epChord(chordName, timeAt(slot), lengthSixteenths);
    }
  }
  if (isActive(bar, PARAMS.arrangement.padBars)) {
    padChord(chordName, timeAt(0));
  }

  // Hook (synth-accordion) + answers: 2-bar phrase, 8 repeats with variations.
  const repeatNumber = Math.floor((bar - 1) / 2) + 1;
  const isSecondBar = (bar - 1) % 2 === 1;
  const useVariation = isSecondBar && PARAMS.hookVariationOnRepeats.includes(repeatNumber);
  const useVariation2 = isSecondBar && PARAMS.hookVariation2OnRepeats.includes(repeatNumber);
  const phraseName = !isSecondBar ? 'A' : (useVariation ? "B'" : useVariation2 ? 'B2' : 'B');
  const hookPhrase = !isSecondBar
    ? (chordName === 'G7(b9)' ? PARAMS.hookPhrases.barADominant : PARAMS.hookPhrases.barA)
    : (useVariation ? PARAMS.hookPhrases.barBVariation : useVariation2 ? PARAMS.hookPhrases.barBVariation2 : PARAMS.hookPhrases.barB);
  const answerKey = !isSecondBar
    ? (chordName === 'G7(b9)' ? 'barADominant' : 'barA')
    : (useVariation ? 'barBVariation' : useVariation2 ? 'barBVariation2' : 'barB');
  const answerPhrase = PARAMS.answerPhrases[answerKey];

  // The counter-line shares the exact stepTime swing grid used by hook, bass,
  // drums and keys; it has no per-note humanization or hidden timing offset.
  if (isActive(bar, PARAMS.counterMelody.arrangementBars)) {
    const phraseBar = (bar - PARAMS.counterMelody.entryBar) % PARAMS.counterMelody.phraseBars;
    const isPhraseSecondBar = phraseBar % 2 === 1;
    const linePhraseKey = !isPhraseSecondBar
      ? 'barA'
      : (useVariation ? 'barBVariation' : useVariation2 ? 'barBVariation2' : 'barB');
    const lineHarmony = PARAMS.counterMelody.notesByHarmony[chordName];
    const firstVariationBar = PARAMS.counterMelody.entryBar + PARAMS.counterMelody.variationEveryBars;
    const inVariationWindow = bar >= firstVariationBar && PARAMS.counterMelody.variationBars.includes(bar);
    const barOverride = inVariationWindow ? PARAMS.counterMelody.variationNotesByBar[bar] : null;
    const lineNotes = barOverride || lineHarmony[linePhraseKey] || [];
    for (const [slot, note, durationSlots, levelDbOffset = 0] of lineNotes) {
      counterMelodyEvents.push({ bar, slot, note, durationSlots, levelDbOffset });
    }
    for (const [ornamentBar, slot, note, durationSlots, levelDbOffset] of PARAMS.counterMelody.phraseEndGraceNotes) {
      if (ornamentBar === bar) {
        counterMelodyEvents.push({ bar, slot, note, durationSlots, levelDbOffset, isGrace: true });
      }
    }
    const tailSlide = PARAMS.counterMelody.loopTailSlide;
    if (tailSlide.bar === bar) {
      counterMelodyEvents.push({
        bar: tailSlide.bar,
        slot: tailSlide.slot,
        note: tailSlide.note,
        durationSlots: tailSlide.durationSlots,
        slideFromMidi: tailSlide.slideFromMidi,
        slideSec: tailSlide.slideSec,
        levelDbOffset: tailSlide.levelDbOffset,
      });
    }
  }

  if (isActive(bar, PARAMS.arrangement.hookBars)) {
    for (const [slot, note, lengthSixteenths] of hookPhrase) {
      const time = timeAt(slot);
      const grace = PARAMS.hookGraceNotes.find(
        ([name, graceSlot, , repeats]) =>
          name === phraseName && graceSlot === slot && (!repeats || repeats.includes(repeatNumber)),
      );
      if (grace) {
        hookNote(grace[2], time - PARAMS.hookGraceLeadSec, PARAMS.hookGraceLengthSec, PARAMS.hookLevelsDb.grace);
      }
      const level = PARAMS.hookAccentSlots.includes(slot)
        ? PARAMS.hookLevelsDb.accent
        : PARAMS.hookLevelsDb.note;
      hookNote(note, time, lengthSixteenths * sixteenthSec, level);
    }
  }

  // Gasba/ney-flute answer in the hook gaps ("and of 4" offbeats).
  if (isActive(bar, PARAMS.arrangement.answerBars)) {
    for (const [slot, note, lengthSixteenths] of answerPhrase) {
      answerFluteNote(note, timeAt(slot), lengthSixteenths * sixteenthSec, PARAMS.answerFluteLevelDb);
    }
    // Soft brass stabs on the off-beats, sparingly.
    for (const [stabBar, stabSlot, stabChord] of PARAMS.brassStabs.hits) {
      if (stabBar === bar) {
        brassStab(timeAt(stabSlot), PARAMS.harmony.brassVoicings[stabChord]);
      }
    }
  }

  // Tiny cartoon "doot" (at most one per 8 bars).
  if (PARAMS.cartoonAccents.bars.includes(bar)) {
    doot(timeAt(PARAMS.cartoonAccents.slot));
  }
}

// Render one continuous monophonic lane, including the phrase-end graces and
// the final slide into the tail buffer. No layered note voices are created.
placeMono(0, renderCounterMelody(counterMelodyEvents), 1, PARAMS.counterMelody.pan);

// Fold the release tail that rings past the loop end back onto the loop start,
// so sustained material (pad/Rhodes/hook releases) wraps exactly as it would
// in a truly gapless loop.
for (let i = 0; i < tailSamples; i++) {
  left[i] += left[totalSamples + i];
  right[i] += right[totalSamples + i];
}

// Diagnostic: raw wrap continuity of the tail-folded loop before the cyclic
// blend below (for the loop-join report).
const wrapJumpFoldOnly = Math.max(
  Math.abs(left[0] - left[totalSamples - 1]),
  Math.abs(right[0] - right[totalSamples - 1]),
);

// Tiny equal-power cyclic blend hides the loop boundary while preserving the
// final anticipation and exact 16-bar arrangement length (the same gapless
// seam method used by tracks 9 and 10).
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

// The equal-power cyclic blend works on a head/tail window. Its last sample
// can still differ slightly from sample zero, so taper that residual over a
// short PARAMS-sized edge window without changing the loop length.
const wrapJumpBeforeRepair = Math.max(
  Math.abs(left[0] - left[totalSamples - 1]),
  Math.abs(right[0] - right[totalSamples - 1]),
);
const seamRepairSamples = Math.min(totalSamples, Math.round(sr * PARAMS.seamRepairMs / 1000));
const seamCorrectionLeft = left[0] - left[totalSamples - 1];
const seamCorrectionRight = right[0] - right[totalSamples - 1];
for (let i = 0; i < seamRepairSamples; i++) {
  const u = (i + 1) / seamRepairSamples;
  const weight = u * u * (3 - 2 * u);
  const index = totalSamples - seamRepairSamples + i;
  left[index] += seamCorrectionLeft * weight;
  right[index] += seamCorrectionRight * weight;
}

// PCM-domain seam diagnostics (pre-encode), for the loop-join report.
const rms = (from, to) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += left[i] * left[i] + right[i] * right[i];
  return Math.sqrt(sum / Math.max(1, (to - from) * 2));
};
const wrapJump = Math.max(Math.abs(left[0] - left[totalSamples - 1]), Math.abs(right[0] - right[totalSamples - 1]));
const first50 = rms(0, fadeSamples * 2);
const last50 = rms(totalSamples - fadeSamples * 2, totalSamples);

// Stereo 192 kb/s MP3. Track 11 adds a short silent pre-roll only to the
// encoder input; the Info/LAME frame below marks it as delay, not audible audio.
const encoder = new lamejs.Mp3Encoder(2, sr, PARAMS.mp3BitrateKbps);
const encodedChunks = [];
const blockSamples = 1152;
const preRollSamples = PARAMS.mp3Gapless.preRollSilenceSamples;
const samplesToEncode = totalSamples + preRollSamples;
for (let offset = 0; offset < samplesToEncode; offset += blockSamples) {
  const count = Math.min(blockSamples, samplesToEncode - offset);
  const blockL = new Int16Array(count);
  const blockR = new Int16Array(count);
  for (let j = 0; j < count; j++) {
    const sourceSample = offset + j - preRollSamples;
    if (sourceSample >= 0 && sourceSample < totalSamples) {
      blockL[j] = Math.max(-32768, Math.min(32767, Math.round(left[sourceSample] * 32767)));
      blockR[j] = Math.max(-32768, Math.min(32767, Math.round(right[sourceSample] * 32767)));
    }
  }
  const encoded = encoder.encodeBuffer(blockL, blockR);
  if (encoded.length) encodedChunks.push(Buffer.from(encoded));
}
const encoderTail = encoder.flush();
if (encoderTail.length) encodedChunks.push(Buffer.from(encoderTail));

function mpegFrameLength(bytes, offset = 0) {
  if (offset + 4 > bytes.length || bytes[offset] !== 0xff || (bytes[offset + 1] & 0xe0) !== 0xe0) {
    throw new Error(`Invalid MPEG frame sync at byte ${offset}`);
  }
  const version = (bytes[offset + 1] >> 3) & 0x03;
  const layer = (bytes[offset + 1] >> 1) & 0x03;
  if (version !== 0x03 || layer !== 0x01) {
    throw new Error(`Expected MPEG-1 Layer III at byte ${offset}`);
  }
  const bitrateIndex = (bytes[offset + 2] >> 4) & 0x0f;
  const sampleRateIndex = (bytes[offset + 2] >> 2) & 0x03;
  const bitrateKbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][bitrateIndex];
  const sampleRateHz = [44100, 48000, 32000][sampleRateIndex];
  if (!bitrateKbps || !sampleRateHz) throw new Error(`Unsupported MPEG frame header at byte ${offset}`);
  const paddingBit = (bytes[offset + 2] >> 1) & 0x01;
  return Math.floor(144000 * bitrateKbps / sampleRateHz) + paddingBit;
}

function splitMpegFrames(bytes) {
  const frames = [];
  for (let offset = 0; offset < bytes.length;) {
    const length = mpegFrameLength(bytes, offset);
    if (offset + length > bytes.length) throw new Error(`Truncated MPEG frame at byte ${offset}`);
    frames.push(bytes.subarray(offset, offset + length));
    offset += length;
  }
  return frames;
}

function makeGaplessInfoFrame(audioBytes, audioFrameCount) {
  const firstAudioFrame = audioBytes.subarray(0, 4);
  const frameLength = mpegFrameLength(firstAudioFrame);
  const channelMode = (firstAudioFrame[3] >> 6) & 0x03;
  const hasCrc = (firstAudioFrame[1] & 0x01) === 0;
  const sideInfoBytes = channelMode === 0x03 ? 17 : 32;
  const xingOffset = 4 + (hasCrc ? 2 : 0) + sideInfoBytes;
  const frame = Buffer.alloc(frameLength);
  firstAudioFrame.copy(frame, 0);
  frame.write('Info', xingOffset, 'ascii');
  frame.writeUInt32BE(0x03, xingOffset + 4); // frame count + byte count fields
  frame.writeUInt32BE(audioFrameCount + 1, xingOffset + 8); // includes this Info frame
  frame.writeUInt32BE(frameLength + audioBytes.length, xingOffset + 12);

  const lameOffset = xingOffset + 16;
  const encoderDelay = PARAMS.mp3Gapless.baseEncoderDelaySamples + preRollSamples;
  const padding = PARAMS.mp3Gapless.endPaddingSamples;
  if (encoderDelay > 0x0fff || padding > 0x0fff || lameOffset + 36 > frame.length) {
    throw new Error('Gapless Info/LAME metadata does not fit the first MPEG frame');
  }
  frame.write('LAME3.100', lameOffset, 'ascii');
  frame[lameOffset + 20] = PARAMS.mp3BitrateKbps;
  frame[lameOffset + 21] = (encoderDelay >> 4) & 0xff;
  frame[lameOffset + 22] = ((encoderDelay & 0x0f) << 4) | ((padding >> 8) & 0x0f);
  frame[lameOffset + 23] = padding & 0xff;
  return { frame, encoderDelay };
}

const encoderFrames = splitMpegFrames(Buffer.concat(encodedChunks));
const dropFrames = PARAMS.mp3Gapless.discardTrailingFrames;
if (encoderFrames.length <= dropFrames) throw new Error('MP3 encoder returned too few frames for gapless tail trim');
const audioFrames = encoderFrames.slice(0, encoderFrames.length - dropFrames);
const audioBytes = Buffer.concat(audioFrames);
const { frame: infoFrame, encoderDelay } = makeGaplessInfoFrame(audioBytes, audioFrames.length);
const gaplessTrimSamples = encoderDelay + PARAMS.mp3Gapless.decoderSynthesisDelaySamples + PARAMS.mp3Gapless.endPaddingSamples;
const decodedSamples = audioFrames.length * 1152 - gaplessTrimSamples;
if (decodedSamples !== totalSamples) {
  throw new Error(`Track-11 gapless frame count yields ${decodedSamples} samples; expected ${totalSamples}`);
}
const mp3Bytes = Buffer.concat([infoFrame, audioBytes]);

const output = path.resolve(here, '../../../artifacts/ludo-dz/public/sounds', PARAMS.outputFile);
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, mp3Bytes);
console.log(JSON.stringify({
  output,
  title: PARAMS.title,
  bpm: PARAMS.bpm,
  meter: PARAMS.meter,
  scale: PARAMS.scaleName,
  bars: PARAMS.bars,
  barSeconds: barSec,
  durationSeconds: totalSamples / sr,
  samples: totalSamples,
  bytes: fs.statSync(output).size,
  masterGainDb: PARAMS.masterGainDb,
  mp3Gapless: {
    encoderFramesBeforeTailTrim: encoderFrames.length,
    trimmedEncoderFrames: dropFrames,
    audioFrames: audioFrames.length,
    xingFrameCount: audioFrames.length + 1,
    encoderPreRollSamples: preRollSamples,
    lameEncoderDelaySamples: encoderDelay,
    decoderSynthesisDelaySamples: PARAMS.mp3Gapless.decoderSynthesisDelaySamples,
    lamePaddingSamples: PARAMS.mp3Gapless.endPaddingSamples,
    gaplessTrimSamples: gaplessTrimSamples,
    decodedSamples,
  },
  pcmSeam: {
    wrapSampleJumpFoldOnlyDBFS: 20 * Math.log10(Math.max(wrapJumpFoldOnly, 1e-15)),
    wrapSampleJumpBeforeRepairDBFS: 20 * Math.log10(Math.max(wrapJumpBeforeRepair, 1e-15)),
    seamRepairSamples,
    wrapSampleJump: wrapJump,
    wrapSampleJumpDBFS: 20 * Math.log10(Math.max(wrapJump, 1e-15)),
    first100msRms: first50,
    last100msRms: last50,
    lastVsFirst100msLevelDeltaDB: 20 * Math.log10(Math.max(last50, 1e-15) / Math.max(first50, 1e-15)),
  },
}, null, 2));
