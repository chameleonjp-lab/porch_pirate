import {DEVIL_RANK} from '../game/devil.mjs';
// Original short arrangements. Times and lengths are in seconds. Notes use
// MIDI numbers, with middle C = 60. Render only the result that was earned.
export const musicRate=24000;
const music={
 S:[
  ['bass',0,.24,38],['horn',0,.16,62,69,74],['horn',.21,.09,69,74],
  ['horn',.32,.23,66,74,78],['bell',.36,.43,90],['bass',.32,.26,42],
  ['horn',.64,.18,67,74,79],['bass',.64,.25,43],['horn',.86,.10,74,79],
  ['horn',.97,.23,69,76,81],['bass',.97,.26,45],['horn',1.23,.1,73,76],
  ['bass',1.36,.69,38,50],['horn',1.36,.77,62,69,74,78,81],
  ['bell',1.36,.70,86],['bell',1.47,.66,90],['bell',1.58,.68,93],['bell',1.69,.71,98],
  ['drum',0,.19],['snare',.53,.13],['drum',.64,.18],['snare',1.08,.13],['snare',1.20,.11],
  ['drum',1.36,.29],['shimmer',1.36,.81]
 ],
 A:[
  ['bass',0,.31,41],['horn',0,.20,65,69],['horn',.25,.13,69,72],
  ['bell',.38,.41,77],['horn',.51,.31,72,77],['bass',.51,.25,48],
  ['horn',.88,.12,70,74],['horn',1.04,.12,72,76],['drum',1.2,.18],
  ['bass',1.2,.43,41],['horn',1.2,.53,65,72,77,81],['bell',1.2,.74,89],['shimmer',1.2,.41]
 ],
 B:[
  ['bass',0,.19,43],['pluck',0,.26,67,71],['pluck',.17,.21,74],['bell',.34,.38,79],
  ['bass',.50,.15,50],['pluck',.5,.16,69,74],['bass',.75,.32,43],
  ['pluck',.75,.42,67,71,74],['bell',.75,.62,83]
 ],
 C:[['pluck',0,.24,60,67],['pluck',.22,.23,64,72],['bell',.48,.53,76],['pluck',.48,.4,67,72]],
 F:[['pluck',0,.20,69],['pluck',.19,.22,65],['bass',.43,.41,45],['pluck',.43,.45,52,60]]
};
const table=Float32Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/2048));
const sin=cycles=>table[(cycles*4096)&4095];
function note(out,at,len,voice,key){
 const start=Math.round(at*musicRate),frames=Math.round(len*musicRate);
 const frequency=440*2**((key-69)/12),horn=voice==='horn';
 const attack=horn?.026:.006,release=horn?.10:.04;
 for(let i=0;i<frames;i++){
  const t=i/musicRate,phase=frequency*t;
  const env=Math.min(1,t/attack,(len-t)/release);
  let sample;
  if(horn){
   const p=phase+.065*(Math.exp(-64*t)-1)+.035*sin(t*5.2)*Math.min(1,t*4);
   const bright=.63+.37*Math.exp(-12*t);
   sample=.118*(sin(p)+bright*(.52*sin(2*p)+.30*sin(3*p)+.16*sin(4*p)+.10*sin(5*p)));
  }else if(voice==='bell'){
   sample=.145*Math.exp(-4.1*t)*(sin(phase)+.43*Math.exp(-6*t)*sin(2.01*phase)+.2*sin(3.98*phase));
  }else if(voice==='bass'){
   sample=.23*Math.exp(-1.5*t)*(sin(phase)+.48*sin(2*phase)+.22*sin(3*phase));
  }else{
   sample=.23*Math.exp(-6*t)*(sin(phase)+.43*sin(2*phase)+.21*Math.exp(-9*t)*sin(4*phase));
  }
  out[start+i]+=sample*env;
 }
}
function percussion(out,at,len,voice){
 const start=Math.round(at*musicRate),steps=Math.round(len*musicRate);
 let seed=0x519ac+start,last=0;
 for(let i=0;i<steps;i++){
  const t=i/musicRate;
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  const noise=seed/2147483648-1;
  const v=voice==='drum'?.38*sin(76*t+1.35*(1-Math.exp(-60*t))):
   voice==='snare'?.155*noise+.105*sin(181*t):.056*(noise-last);
  out[start+i]+=v*Math.min(1,500*t)*Math.exp(-6*t/len);
  last=noise;
 }
}
// A 12-second loop for the special report. A detuned bass breathes under
// two descending bell phrases, then the second heartbeat goes missing.
function devilMusic(){
 const out=new Float32Array(12*musicRate);
 for(let i=0;i<out.length;i++){
  const t=i/musicRate;
  const swell=(1-Math.cos(t*Math.PI/6))*.5;
  const beat=sin(55*t)+.47*sin(110.38*t)+.28*sin(164.8*t);
  const tremor=.53+.18*sin(.75*t)+.085*sin(6*t);
  out[i]=.20*swell*(beat*tremor+.31*sin(116.54*t+.054*sin(3*t))+.2*sin(220*t));
 }
 for(const at of [.08,1.58,3.08,4.58,6.08,7.58,9.08,10.58]){
  percussion(out,at,.48,'drum');
  if(at<9)percussion(out,at+.27,.29,'drum');
 }
 for(const [at,key] of [[.35,76],[1.83,75],[3.32,69],[5.21,63],[6.35,76],[7.83,75],[9.32,63],[10.23,57]]){
  note(out,at,1.32,'bell',key);
  note(out,at+.075,1.27,'bell',key+12.1);
 }
 for(let i=0;i<out.length;i++){
  out[i]=.59*Math.tanh(out[i]+.35*(out[i-7421]||0)+.21*(out[i-11567]||0))*
   Math.min(1,i/960,(out.length-1-i)/4200);
 }
 return out;
}
export function renderFanfare(grade){
 if(grade==='-SSS'||grade===DEVIL_RANK)return devilMusic();
 if(!Object.hasOwn(music,grade))throw new RangeError('Unknown result grade');
 const score=music[grade],end=Math.max(...score.map(([,at,len])=>at+len));
 const out=new Float32Array(Math.ceil((end+.28)*musicRate));
 for(const [voice,at,len,...keys] of score){
  if(keys.length)for(const key of keys)note(out,at,len,voice,key);
  else percussion(out,at,len,voice);
 }
 // Two quiet reflections decay behind the cadence. Keep the peak below
 // the voice effects and end cleanly even on small phone speakers.
 for(let i=0;i<out.length;i++){
  const v=out[i]+.16*(out[i-1559]||0)+.095*(out[i-2519]||0);
  out[i]=.72*Math.tanh(1.56*v)*Math.min(1,(out.length-1-i)/720);
 }
 return out;
}
