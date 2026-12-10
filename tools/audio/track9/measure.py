#!/usr/bin/env python3
"""Measure decoded stereo WAV: BS.1770 integrated LUFS, 4x true peak, loop seam."""
import json, math, sys
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.signal import resample_poly

if len(sys.argv) != 2:
    raise SystemExit('Usage: python measure.py <decoded.wav>')
path = sys.argv[1]
audio, rate = sf.read(path, dtype='float64', always_2d=True)
if audio.shape[1] != 2:
    raise SystemExit('Expected stereo decoded PCM')
meters = pyln.Meter(rate)
lufs = float(meters.integrated_loudness(audio))
true_peak = float(20 * np.log10(max(np.max(np.abs(resample_poly(audio, 4, 1, axis=0))), 1e-15)))
sample_peak = float(20 * np.log10(max(np.max(np.abs(audio)), 1e-15)))
n = max(1, round(rate * .05))
first, last = audio[:n], audio[-n:]
rms_first = float(np.sqrt(np.mean(first**2)))
rms_last = float(np.sqrt(np.mean(last**2)))
joined_jump = float(np.max(np.abs(audio[0] - audio[-1])))
# seam over one 50 ms window; the level jump is measured at the actual wrap.
seam_jump_dbfs = float(20*np.log10(max(joined_jump,1e-15)))
level_delta_db = float(20*np.log10(max(rms_last,1e-15)/max(rms_first,1e-15)))
result = {
    'file': path, 'sampleRateHz': rate, 'channels': int(audio.shape[1]),
    'samplesPerChannel': int(len(audio)), 'durationSeconds': len(audio)/rate,
    'integratedLUFS': lufs, 'samplePeakDBFS': sample_peak,
    'truePeakDBTP_4x': true_peak, 'seam': {
        'firstToLastSampleJumpDBFS': seam_jump_dbfs,
        'first50msRms': rms_first, 'last50msRms': rms_last,
        'lastVsFirst50msLevelDeltaDB': level_delta_db,
        'seamCrossfadeMs': 50
    }
}
print(json.dumps(result, indent=2))
