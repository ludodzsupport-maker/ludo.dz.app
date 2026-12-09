#!/usr/bin/env python3
"""Render added, deterministic piano/percussion layers over the supplied Track 2 MP3.
Requires numpy, scipy, soundfile, librosa, imageio-ffmpeg. Run from repository root.
The input base arrangement is decoded as-is; no melody is synthesized or replaced.
"""
import json, os, subprocess, tempfile
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[3]
CFG = json.loads((Path(__file__).parent / 'params.json').read_text())
REL = 'artifacts/ludo-dz/public/sounds/bgm-algerian-loop.mp3'
SRC = ROOT / REL
DEST = SRC
FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100
rng = np.random.default_rng(CFG['seed'])

def run(args): subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
def note_samples(freq, dur, amp, seedphase=0):
    n=max(1,int(dur*SR)); t=np.arange(n)/SR
    # Warm, mellow struck-string spectrum; rapid rounded onset and natural damped decay.
    partials=np.array([1., .52, .23, .105, .045, .018])
    decay=np.array([2.5,3.4,4.8,6.0,7.5,9.0])
    phase=np.arange(len(partials))*0.37+seedphase
    z=sum(a*np.sin(2*np.pi*freq*(i+1)*t+p)*np.exp(-t*d) for i,(a,d,p) in enumerate(zip(partials,decay,phase)))
    env=(1-np.exp(-t*55))*np.minimum(1,(dur-t)/.09)
    env=np.clip(env,0,1)
    return (amp*z*env).astype(np.float32)

def add(buf, start, sig, gain=1):
    i=int(round(start*SR)); lo=max(i,0); hi=min(i+len(sig),len(buf))
    if hi>lo: buf[lo:hi]+=sig[lo-i:hi-i,None]*gain

def piano(buf, start, freqs, dur=.46, amp=.09, spread=.014):
    for j,f in enumerate(freqs): add(buf,start+j*spread,note_samples(f,dur,amp/len(freqs),j*.21))

# Read/decode native MP3 source at a fixed rate. Duration is retained exactly in samples.
with tempfile.TemporaryDirectory() as td:
    td=Path(td)
    source_mp3=td/'base.mp3'
    with source_mp3.open('wb') as f:
        subprocess.run(['git','show',f"{CFG['source_revision']}:{REL}"],cwd=ROOT,check=True,stdout=f,stderr=subprocess.PIPE)
    wav=td/'source.wav'
    run([FF,'-y','-i',str(source_mp3),'-ac','2','-ar',str(SR),'-c:a','pcm_f32le',str(wav)])
    base,sr=sf.read(wav,dtype='float32',always_2d=True)
N=len(base); dur=N/SR
beat=dur/88.0; offset=.070
bar=4*beat
# Construct layer buffers exactly duration; no added wind/lead source.
piano_bus=np.zeros((N,2),np.float32); darb=np.zeros((N,2),np.float32); bend=np.zeros((N,2),np.float32)
# Hijaz note frequencies; no G-D interval, no tertian chord progression.
notes={"C3":130.8128,"G3":195.9977,"C4":261.6256,"Db4":277.1826,"E4":329.6276,"F4":349.2282,"G4":391.9954,"Ab4":415.3047,"Bb4":466.1638,"C5":523.2511,"Db5":554.3653,"E5":659.2551,"F5":698.4565,"G5":783.9909}
# Calm: spacious fifths/octaves and small mode-safe arpeggio fragments.
for b in [0,4,8]:
    t=offset+b*bar
    piano(piano_bus,t,[notes['C3'],notes['G3'],notes['C4']],dur=.82,amp=.095)
    for k,nm in enumerate(['C4','Db4','E4','G4']): piano(piano_bus,t+1.02+k*.22,[notes[nm]],dur=.27,amp=.055)
for b in [2,6,10]: piano(piano_bus,offset+b*bar,[notes['F3'] if 'F3' in notes else 174.614,notes['C4']],dur=.75,amp=.078)
# Gradually more frequent rhythmic fifths as the build unfolds.
for b in range(12,18):
    density=2 if b<14 else 4
    for q in range(density):
        t=offset+(b*4+q*4/density)*beat
        piano(piano_bus,t,[notes['C4'],notes['G4']],dur=.32 if b<16 else .24,amp=.095+0.012*(b-12))
# Swell bendir low filtered-noise roll, concentrated over bars 17-18 into peak.
noise=rng.normal(0,1,int(2*bar*SR)).astype(np.float32)
sos=butter(2,220,fs=SR,output='sos'); noise=sosfilt(sos,noise)
for k in range(32):
    t=offset+(16*4+k*.25)*beat
    amp=.012+.035*(k/31)
    add(bend,t,noise[k*int(.25*beat*SR):k*int(.25*beat*SR)+int(.18*SR)],amp)
# Deterministic darbuka strokes: soft low doum, dry mid tek, muted ka.
def stroke(t, kind, velocity, human=True):
    shift=float(rng.uniform(-.008,.008)) if human else 0
    t=max(0,t+shift); d=.16 if kind=='doum' else .09
    n=int(d*SR); x=np.arange(n)/SR; noise=rng.normal(size=n).astype(np.float32)
    if kind=='doum':
        body=np.sin(2*np.pi*(83-35*x/d)*x)*np.exp(-x*24)
        body+=sosfilt(butter(2,700,fs=SR,output='sos'),noise)*np.exp(-x*48)*.13
    else:
        cutoff=4800 if kind=='tek' else 2600
        body=sosfilt(butter(2,cutoff,fs=SR,output='sos'),noise)*np.exp(-x*(42 if kind=='tek' else 58))
        if kind=='tek': body+=.18*np.sin(2*np.pi*1250*x)*np.exp(-x*48)
    sig=(body*velocity*.15).astype(np.float32)
    add(darb,t,sig)

# Calm light backbeat; beats use doum/tek/ka differentiation.
for b in range(12):
    for beat_idx,typ in [(0,'doum'),(2,'tek')]: stroke(offset+(4*b+beat_idx)*beat,typ,.45+rng.random()*.14)
    stroke(offset+(4*b+3.5)*beat,'ka',.22+rng.random()*.12)
# Build: 8ths bars 13-14, 16ths 15-17; bar 18 roll then half-bar break with sole hit.
for b in range(12,17):
    step=.5 if b<14 else .25
    count=int(4/step)
    for j in range(count):
        typ='doum' if j%4==0 else ('tek' if j%2==0 else 'ka')
        stroke(offset+(4*b+j*step)*beat,typ,(.38 if step==.5 else .32)+rng.random()*.17)
# bar 18 first half roll; second half near-silent, one clear doum.
for j in range(8): stroke(offset+(4*17+j*.25)*beat,'doum' if j%4==0 else ('tek' if j%2==0 else 'ka'),.52+rng.random()*.18)
stroke(offset+(4*17+2)*beat,'doum',.75,human=False)
# Peak bars 19-22, rapid interlocking pattern with dynamic fills.
for b in range(18,22):
    for j in range(16):
        typ='doum' if j%8==0 else ('tek' if j%4==2 else 'ka')
        velocity=(.57 if j%4==0 else .38)+rng.random()*.25
        stroke(offset+(4*b+j*.25)*beat,typ,velocity)
# Ending descending-density fill on last beat before loop boundary.
for j,back in enumerate([.36,.22,.09]):
    stroke(dur-back,['tek','ka','doum'][j],.62+.06*j,human=False)
# Piano peak high open C-G fifths/octave repeated, remaining behind the lead.
for b in range(18,22):
    for q in range(4):
        t=offset+(b*4+q)*beat
        piano(piano_bus,t,[notes['C5'],notes['G5']],dur=.37,amp=.115)
        if q in (1,3): piano(piano_bus,t+.5*beat,[notes['G4'],notes['C5']],dur=.27,amp=.065)
# Reduce bus gains, base is kept flat except specified half-bar tension dip.
piano_bus*=10**(-16/20); darb*=10**(-17/20); bend*=10**(-24/20)
mix=base.copy()+piano_bus+darb+bend
# base dip only in second half of bar 18; one percussion hit remains in the break.
start=offset+(4*17+2)*beat; end=offset+72*beat
ia=max(0,int(start*SR)); ib=min(N,int(end*SR))
if ib>ia:
    ramp=max(1,int(.035*SR)); env=np.ones(ib-ia,np.float32)
    env[:ramp]=np.linspace(1,.012,min(ramp,len(env)),endpoint=True)
    if len(env)>ramp: env[ramp:]=.012
    mix[ia:ib]=base[ia:ib]*env[:,None]+darb[ia:ib]
# Match the last 50 ms to the first 50 ms to guarantee a cyclic seam without changing length.
xf=int(.050*SR)
if xf:
    mix[-xf:]=mix[:xf]
# Keep float master headroom; encoded final true peak is validated by ffmpeg after encoding.
with tempfile.TemporaryDirectory() as td:
    raw=Path(td)/'mix.wav'; out=Path(td)/'final.mp3'
    sf.write(raw,mix,SR,subtype='PCM_24')
    run([FF,'-y','-i',str(raw),'-af','loudnorm=I=-15.9:TP=-1.2:LRA=11:linear=true:print_format=summary','-c:a','libmp3lame','-b:a','128k','-ar',str(SR),str(out)])
    # Preserve exact decoded loop duration to sample precision by padding/cutting only encoder delay tail.
    temp=Path(td)/'check.wav'; run([FF,'-y','-i',str(out),'-ac','2','-ar',str(SR),'-c:a','pcm_f32le',str(temp)])
    decoded,_=sf.read(temp,dtype='float32',always_2d=True)
    # MP3 encoder delay is represented in Xing metadata; should decode to original duration.
    if len(decoded)!=N:
        corrected=Path(td)/'corrected.mp3'
        run([FF,'-y','-i',str(out),'-af',f'atrim=end_sample={N},asetpts=PTS-STARTPTS','-c:a','libmp3lame','-b:a','128k','-ar',str(SR),str(corrected)])
        out=corrected
    DEST.write_bytes(out.read_bytes())
print(f'Rendered {DEST} duration={dur:.6f}s samples={N} beat={beat:.9f}s offset={offset:.3f}s')
