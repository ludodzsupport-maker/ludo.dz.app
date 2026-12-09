// Deterministic, dependency-light procedural composition and MP3 render.
// Usage: npm install && npm run render (from this directory)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lamejs from '@breezystack/lamejs';

const here = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'params.json'), 'utf8'));
const sr = cfg.sampleRate;
const eighth = 60 / cfg.tempoDottedQuarterBpm / 3;
const barSeconds = eighth * 6;
const totalSamples = Math.round(barSeconds * cfg.bars * sr);
const L = new Float32Array(totalSamples), R = new Float32Array(totalSamples);
let seed = cfg.seed >>> 0;
function rand() { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; }
const midi = { E2:40, G2:43, A2:45, B2:47, D3:50, E3:52, G3:55, A3:57, B3:59, D4:62, E4:64, G4:67, A4:69, B4:71, D5:74, E5:76 };
const hz = n => 440 * 2 ** ((n - 69) / 12);
const amp = db => 10 ** (db / 20);
const panGains = p => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
const limAdd = (arr, i, v) => { if (i >= 0 && i < arr.length) arr[i] += v; };
function placeMono(_channels, start, sig, level, pan=0) {
  const [gl, gr] = panGains(pan), end = Math.min(L.length, start + sig.length);
  for (let i=Math.max(0,start), j=Math.max(0,-start); i<end; i++,j++) { L[i] += sig[j] * level * gl; R[i] += sig[j] * level * gr; }
}
// Karplus–Strong string: noise excitation, averaged delay-line feedback, modest saturation.
function pluck(note, duration, brightness=0.48, bend=0) {
  const f=hz(note), baseDelay=sr/f, ring=new Float32Array(Math.ceil(baseDelay*1.06)+3);
  for(let i=0;i<Math.ceil(baseDelay);i++) ring[i]=rand()*(0.7+0.3*Math.sin(Math.PI*i/baseDelay));
  const n=Math.max(1,Math.round(duration*sr)), out=new Float32Array(n); let idx=0, lp=0;
  const decay=0.9962 - (1-brightness)*0.002;
  for(let i=0;i<n;i++) {
    const bendEnv=bend ? Math.exp(-i/(sr*0.075)) : 0;
    const delay=baseDelay*(1+0.045*bendEnv); // a brief upward string bend settling to the written pitch
    let read=idx-delay; while(read<0)read+=ring.length;
    const ri=Math.floor(read), frac=read-ri;
    const a=ring[ri], b=ring[(ri+1)%ring.length];
    const c=ring[(ri+ring.length-1)%ring.length];
    lp=0.5*((a+(b-a)*frac)+c);
    ring[idx]=lp*decay; idx=(idx+1)%ring.length;
    const env=Math.exp(-i/(sr*(0.34+duration*0.40)))*(1-Math.exp(-i/(sr*0.0025)));
    // Light saturation adds a woody, driven edge without bright metallic partials.
    const x=lp*env;
    out[i]=Math.tanh((x + x*x*x*0.7)*1.75);
  }
  return out;
}
function guitar(note, t, dur, levelDb, pan, driven=0.45, bend=0) {
  placeMono([L,R], Math.round(t*sr), pluck(note,dur,driven,bend), amp(levelDb), pan);
}
function bassNote(note,t,dur,db,pan=0) {
  const n=Math.ceil(dur*sr), sig=new Float32Array(n), f=hz(note), phase=rand()*6.28;
  for(let i=0;i<n;i++){const time=i/sr, e=(1-Math.exp(-time*350))*Math.exp(-time*3.0); sig[i]=(Math.sin(2*Math.PI*f*time+phase)+.22*Math.sin(4*Math.PI*f*time+phase*.7)+.07*Math.sin(6*Math.PI*f*time))*e;}
  placeMono([L,R],Math.round(t*sr),sig,amp(db),pan);
}
function toneHit(t,dur,db,f0,f1,noiseMix=0.12,pan=0) {
  const n=Math.ceil(dur*sr), sig=new Float32Array(n); let phase=0;
  for(let i=0;i<n;i++){const u=i/n, f=f0*Math.pow(f1/f0,u), e=Math.exp(-u*7)*(1-Math.exp(-u*80)); phase+=2*Math.PI*f/sr; sig[i]=(Math.sin(phase)+noiseMix*rand())*e;}
  placeMono([L,R],Math.round(t*sr),sig,amp(db),pan);
}
function clap(t,db,pan) {
  const n=Math.round(sr*.17), sig=new Float32Array(n); let lp=0;
  for(let i=0;i<n;i++) { const e=(Math.exp(-i/(sr*.034))+.40*Math.exp(-i/(sr*.085))); lp=.54*lp+.46*rand(); sig[i]=(rand()*.78+lp*.22)*e; }
  placeMono([L,R],Math.round(t*sr),sig,amp(db),pan);
}
function shaker(t,db,pan) {
  const n=Math.round(sr*.095),sig=new Float32Array(n);let lp=0;
  for(let i=0;i<n;i++){lp=.7*lp+.3*rand();sig[i]=(rand()*.65+lp*.35)*Math.exp(-i/(sr*.023));}
  placeMono([L,R],Math.round(t*sr),sig,amp(db),pan);
}
function frameHit(t,db,pan,roll=false) {
  if(roll){ for(let k=0;k<12;k++) toneHit(t+k*.046,.15,db-5+Math.min(3,k*.22),100+rand()*12,62,.20,pan); return; }
  toneHit(t,.24,db,106,59,.28,pan);
  // low body and a restrained skin attack, not a pitched/reedy sound
}
const beatTime=(bar,e)=>((bar-1)*6+e)*eighth;
const leadA=[ [0,'E4'],[2,'G4'],[3,'A4'],[5,'B4'],[7,'A4'],[9,'G4'],[10,'E4'],[11,'D4'] ];
const leadB=[ [0,'E4'],[1,'G4'],[3,'B4'],[4,'A4'],[6,'G4'],[8,'A4'],[9,'E4'],[11,'D4'] ];
const responseA=[ [0,'E3'],[3,'B3'],[6,'D4'],[9,'B3'] ];
const responseB=[ [0,'G3'],[3,'E3'],[6,'A3'],[9,'G3'] ];
function addLeadPhrase(startBar, phrase, octave=0, db=-12, variation=0) {
  phrase.forEach(([step,key],ix)=>{
    let note=midi[key]+octave+(variation && ix===2 ? (key === 'B4' ? 3 : 2) : 0);
    const time=((startBar-1)*6+step)*eighth;
    guitar(note,time,.34,db,0,.44, ix===2 || ix===6 ? 1:0);
    if((ix===1||ix===5) && db>-15) guitar(note+2,time+.105,.22,db-7,0,.40,1); // quick hammer-on ornament
  });
}
function addAnswer(startBar, phrase, db=-17, faster=false) {
  phrase.forEach(([step,key],i)=>guitar(midi[key],((startBar-1)*6+step)*eighth,faster?.25:.32,db,.62,.25,0));
}

// Low E depth is a soft, string-like drone, gated down for the break.
for(let i=0;i<totalSamples;i++){
  const t=i/sr, bar=Math.floor(t/barSeconds)+1;
  const gain=bar===20 && t%barSeconds>=barSeconds*.5 ? .16 : 1;
  const fade=1-.08*Math.sin(2*Math.PI*55*t);
  const d=(Math.sin(2*Math.PI*41.203*t)+.15*Math.sin(2*Math.PI*82.406*t))*amp(-31)*gain*fade;
  L[i]+=d;R[i]+=d;
}

for(let bar=1;bar<=24;bar++) {
  const build=bar>=15 && bar<=20, peak=bar>=21;
  // Tindi camel-walk: two low warm thuds per 6/8 bar.
  if(bar!==20){
    toneHit(beatTime(bar,0),.29,bar<=4?-16:-15,92,50,.13,0);
    if(bar%2===0 || bar>=9) toneHit(beatTime(bar,3),.25,-19,83,47,.10,0);
  } else {
    toneHit(beatTime(bar,0),.30,-14,92,50,.10,0); // first-half roll lead-in
    toneHit(beatTime(bar,4),.27,-17,92,50,.08,0); // lone tindi punctuation in the quiet second half
  }
  // Bass follows the two dotted-quarter pulses, with restrained pentatonic movement.
  if(bar>=5 && bar!==20){
    const n= peak ? (bar%4===0?midi.G2:midi.E2) : (bar%4===2?midi.G2:midi.E2);
    bassNote(n,beatTime(bar,0),.45,-19,0); bassNote(bar%3===0?midi.B2:midi.E2,beatTime(bar,3),.37,-21,0);
  }
  // Repeating interlocking claps: first sparse, then double-density, then full peak.
  if(bar<=4){clap(beatTime(bar,2),-24,-.38);clap(beatTime(bar,5),-25,.38);}
  else if(bar<=8){clap(beatTime(bar,2),-23,-.38);clap(beatTime(bar,5),-24,.38);}
  else if(bar>=9 && bar<=14){clap(beatTime(bar,2),-21,-.55);clap(beatTime(bar,5),-22,.55);}
  else if(build && bar<20){ for(const e of [1,2,4,5])clap(beatTime(bar,e),-20,-.67+(e%2)*1.34); }
  else if(peak){ for(const e of [1,2,4,5])clap(beatTime(bar,e),-18,-.72+(e%2)*1.44); }
  if(bar>=9 && bar<=14){ for(const e of [1,4]) shaker(beatTime(bar,e),-30,.7); frameHit(beatTime(bar,3),-23,-.45); }
  if(build && bar<20){ for(const e of [0,1,2,3,4,5])shaker(beatTime(bar,e),-27,.7); frameHit(beatTime(bar,2),-20,-.45); }
  if(bar===20){frameHit(beatTime(bar,0)+.06,-15,-.45,true); /* latter half intentionally nearly silent */}
  if(peak){for(const e of [0,1,2,3,4,5])shaker(beatTime(bar,e),-26,.7);frameHit(beatTime(bar,3),-19,-.45);}
  // Answer guitar's low-E pulse/drone. Short plucks keep its spectral identity unmistakably string-like.
  if(bar<=8){
    guitar(midi.E3,beatTime(bar,0),.42,-17,.62,.28);
    guitar(midi.B3,beatTime(bar,3),.30,-21,.62,.28);
  } else if(bar>=9 && bar<=14){
    addAnswer(bar,bar%2?responseA:responseB,-17,false);
  } else if(build && bar<20){
    const ar=[ [0,'E3'],[1,'G3'],[2,'B3'],[3,'E4'],[4,'B3'],[5,'G3'] ];
    ar.forEach(([e,k])=>guitar(midi[k],beatTime(bar,e),.24,-17,.62,.27));
  } else if(peak){
    const ar=[ [0,'E3'],[1,'B3'],[2,'E4'],[3,'G3'],[4,'B3'],[5,'E4'] ];
    ar.forEach(([e,k])=>guitar(midi[k],beatTime(bar,e),.23,-16,.62,.30));
  }
}
// Lead riffs enter in bar 5, answer alternating during full groove, and lift an octave at the peak.
for(let bar=5;bar<=8;bar++) addLeadPhrase(bar,bar%2?leadA:leadB,0,-12,bar===8?1:0);
for(let bar=9;bar<=14;bar+=2){ addLeadPhrase(bar,leadA,0,-11,0); if(bar+1<=14)addAnswer(bar+1,responseB,-16,false); }
for(let bar=15;bar<=19;bar++) addLeadPhrase(bar,bar%2?leadB:leadA,0,-11,bar===19?1:0);
// Bar 20: short lead pickup before the intentionally sparse second half.
for(const [e,k] of [[0,'E4'],[2,'G4']])guitar(midi[k],beatTime(20,e),.30,-14,0,.45,0);
for(let bar=21;bar<=24;bar++) addLeadPhrase(bar,bar%2?leadA:leadB,12,-9,bar===24?1:0);
// End-of-loop guitar fill on bar 24's last two eighth notes, resolving into bar 1 E.
for(const [e,k] of [[4,'B4'],[5,'E5']])guitar(midi[k],beatTime(24,e),.22,-13,0,.42,0);

// Tiny equal-power cyclic blend hides the final decay boundary while preserving the musical fill.
const fadeN=Math.round(sr*cfg.design.seamCrossfadeMs/1000);
for(let i=0;i<fadeN;i++){
  const u=(i+1)/(fadeN+1), a=Math.cos(u*Math.PI/2), b=Math.sin(u*Math.PI/2), end=totalSamples-fadeN+i;
  L[end]=L[end]*a+L[i]*b; R[end]=R[end]*a+R[i]*b;
}
const master=amp(cfg.masterGainDb);
for(let i=0;i<totalSamples;i++){
  let l=Math.tanh(L[i]*master*1.16)/Math.tanh(1.16), r=Math.tanh(R[i]*master*1.16)/Math.tanh(1.16);
  const peak=Math.max(Math.abs(l),Math.abs(r));
  if(peak>cfg.masterLimiter.ceiling){
    const limited=cfg.masterLimiter.ceiling+(peak-cfg.masterLimiter.ceiling)/cfg.masterLimiter.ratio, gain=limited/peak;
    l*=gain;r*=gain;
  }
  L[i]=l;R[i]=r;
}
// Stereo MP3 at 192 kb/s. Feed bounded Int16 blocks to LAME.
const enc=new lamejs.Mp3Encoder(2,sr,cfg.mp3BitrateKbps), chunks=[], block=1152;
for(let off=0;off<totalSamples;off+=block){
  const n=Math.min(block,totalSamples-off),l=new Int16Array(n),r=new Int16Array(n);
  for(let j=0;j<n;j++){l[j]=Math.max(-32768,Math.min(32767,Math.round(L[off+j]*32767)));r[j]=Math.max(-32768,Math.min(32767,Math.round(R[off+j]*32767)));}
  const out=enc.encodeBuffer(l,r);if(out.length)chunks.push(Buffer.from(out));
}
const tail=enc.flush();if(tail.length)chunks.push(Buffer.from(tail));
const output=path.resolve(here,'../../../artifacts/ludo-dz/public/sounds/bgm-algerian-loop.mp3');
fs.writeFileSync(output,Buffer.concat(chunks));
console.log(JSON.stringify({output,sampleRate:sr,bars:cfg.bars,barSeconds,durationSeconds:totalSamples/sr,samples:totalSamples,bytes:fs.statSync(output).size,masterGainDb:cfg.masterGainDb},null,2));
