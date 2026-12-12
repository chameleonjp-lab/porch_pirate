import {isKnockout} from '../game/love.mjs';
import {DEVIL,DEVIL_RANK} from '../game/devil.mjs';
import {musicRate,renderFanfare} from './fanfare.mjs';
import {popTimes,popTrack} from '../game/paint-contact.mjs';
import {trajectory} from '../animation/discard.mjs';
import {TYPES,isRider} from '../game/cast.mjs';
import {readings} from './dialogue.mjs';
import {CAM} from '../render/doorcam.mjs';
const stems={path:'shoe',deck:'shoe-deck',grass:'shoe-grass'};
const take=(stem,i)=>stem+(i||'');
export const footSamples=Object.values(stems).flatMap(stem=>Array.from({length:5},(_,i)=>take(stem,i)));
export const voices=['m','f'].flatMap(sex=>[1,2,3].map(n=>'reaction-'+sex+n));
const names=[...voices,'dust','pops','earth','wet','door','cardboard',...footSamples];
const character={sprinter:1,car_team:.95,cautious:.98,scooter:1.06,motorbike:.97,impostor:1.03,scout:.96,boss:.89,partner:1.01};
const space=at=>{
 const x=at[0]-CAM.from[0],z=CAM.from[2]-at[2];
 return {depth:Math.hypot(x,z),pan:Math.max(-.6,Math.min(.6,x/Math.max(2,z)))};
};
// Take the actual planted side's material, even on stairs and in a turn.
// Crossing a time stamp (instead of testing a single frame flag) also works
// at 2x speed, when several phase samples may be skipped.
export function movementCues(actor,pose,last,variation=0){
 const b=TYPES[actor.id],time=actor.local,output=[];
 if(last==null||last>=time||time-last>.275)return output;
 const crossed=at=>last<at&&at<=time;
 if(!actor.inCar){
  for(const step of pose.steps){
   if(!crossed(step.time)||step.time>=Math.max(actor.end,b.dur))continue;
   if(isRider(actor.id)&&(step.time<2.14||step.time>=5.71))continue;
   const {ordinal:n,i,surface,speed,at,weight}=step;
   const seed=n+variation*7+(actor.route??0)*3;
   const number=[0,3,1,4,2][((seed+Math.floor(seed/5))%5+5)%5];
   const rate=character[actor.id]*(.952+.043*Math.sin(seed*5.23)+.033*i+.116*speed);
   const level=(surface==='grass'?.126+.049*speed:surface==='path'?.156+.073*speed:.177+.072*speed)*weight*(i?.94:1)*(.98+.12*Math.cos(seed*2.6));
   output.push({name:take(stems[surface],number),...space(at),rate,level});
  }
 }
 if(crossed(b.grab)){
  output.push({name:'cardboard',...space(pose.parcel.center),rate:1.02+.024*Math.sin(variation),level:.047});
 }
 if(b.car&&crossed(b.dur-1.58))output.push({name:'door',...space(pose.hips),level:.49,rate:1.07});
 if(b.car&&crossed(b.dur-.98))output.push({name:'door',...space(pose.hips),level:.61});
 return output;
}
// Trigger one quiet paper sound on actual ground contact, on game time.
export function landingSound(sound,actor,plan,time,reduced){
 if(!plan||plan.landed||!(time>=plan.release))return;
 const q=trajectory(actor,plan,reduced);
 if(!q||time<q.at+q.flight)return;
 plan.landed=true;
 sound.play('cardboard',{...space([q.tx,q.surface,q.tz]),level:.067,rate:.77});
}
function extraPops(sound,line,fx){
 if(line.kit!==2)return;
 // Only the isolated last accent of the recording is repeated.
 for(const delay of popTimes(line.load).slice(popTrack.length)){
  sound.play('pops',{...fx,offset:popTrack.at(-1)-.003,delay:delay-.003,level:.42});
 }
}
export function reactionSound(sound,line,fx,id){
 if(isKnockout(line)){
  sound.play('cardboard',{...fx,level:.43,rate:1.35});
  return;
 }
 if(line.kit===DEVIL){
  sound.prepareTerror?.();
  sound.play('cardboard',{...fx,level:.38,rate:.84});
  return;
 }
 // Start only this take while the initial cry plays.
 sound.prepareLine?.(line.key);
 const voice='reaction-'+line.key[0];
 sound.play(['wet','dust','pops','wet','earth'][line.kit??0],{...fx,level:line.kit===2?.52:.63});
 extraPops(sound,line,fx);
 const tag=Number(line.key.slice(1)),panic=line.feeling==='scream';
 const catchBreath=line.kind==='stare';
 const start=catchBreath?1:panic||line.pit?3:2;
 const rate=(character[id]||1)*(.955+.016*((tag*5)%7));
 // Direct cry at the cut, a separate intake before an angry retort.
 sound.play(voice+start,{...fx,delay:.052+.013*(tag%4),level:catchBreath?.62:panic?1.11:.98,rate});
 if(line.feeling==='angry'&&!line.pit&&line.kit!==3){
  sound.play(voice+'1',{...fx,delay:line.delay-.47,offset:.29,level:.35,rate:rate*1.1});
 }
 if(fx.crew)sound.play('reaction-f1',{...fx,delay:.29,level:.51,pan:.34,rate:.98});
}
export function repeatImpact(sound,line,fx,second=false){
 if(line.kit===DEVIL||isKnockout(line))return reactionSound(sound,line,fx);
 // An interrupted sentence gets a short catch rather than a second long voice.
 const quick=second||line.said;
 sound.play(['wet','dust','pops','wet'][line.kit],{...fx,rate:second?.91:1,level:.68});
 extraPops(sound,line,fx);
 sound.play('reaction-'+line.key[0]+(quick?'2':'3'),{...fx,level:quick?.67:.94,delay:.076,rate:second?1.12:1});
}
export function spokenLine(sound,line,fx,id,offset=0){
 if(isKnockout(line)){
  // The contact cue runs on the animation clock, even at low frame rates.
  sound.play('earth',{...fx,rate:1.75,level:.69});
  sound.play('pops',{...fx,offset:popTrack.at(-1)-.003,rate:.84,level:.65});
  sound.play('reaction-'+line.key[0]+'2',{...fx,delay:.035,level:.86,rate:1.1});
  return;
 }
 if(line.kit===DEVIL){
  if(offset<3)sound.play('terror-'+line.key[0],{...fx,rate:1,offset,level:.95});
  return;
 }
 const rate=line.rate??1;
 const level=line.kind==='stare'?.62:line.feeling==='angry'?.98:line.feeling==='scream'?.93:.78;
 sound.play('say-'+line.key,{...fx,rate,offset:offset*rate,level});
}
export function createGameAudio(){
 let ctx,mute=true,master;const buffers=new Map(),playingSources=new Set(),loading=new Map();let generation=0;
 function stop(){
  generation++;for(const node of playingSources){try{node.stop()}catch{}}
  playingSources.clear();
 }
 function load(name){
  if(buffers.has(name)||loading.has(name))return;
  const url=new URL('../../assets/sound/'+name+'.wav',import.meta.url);
  const task=fetch(url).then(r=>{if(!r.ok)throw new Error('audio missing');return r.arrayBuffer()})
   .then(b=>ctx.decodeAudioData(b)).then(buffer=>{
    if(name.startsWith('say-')){
     // Keep only the current line for pause/resume. An earlier request may
     // finish after a new scene has begun.
     if(name!==currentLine)return;
     for(const key of buffers.keys())if(key.startsWith('say-'))buffers.delete(key);
    }
    buffers.set(name,buffer);
   }).catch(()=>{}).finally(()=>loading.delete(name));
  loading.set(name,task);
 }
 function prepareTerror(){
  if(!ctx||mute)return;
  load('terror-m');load('terror-f');
 }
 let currentLine=null;
 function prepareLine(key){
  if(!ctx||mute||!Object.hasOwn(readings,key))return;
  currentLine='say-'+key;load(currentLine);
 }
 function enable(playing){
  mute=!playing;
  if(!playing){stop();if(master)master.gain.value=0;return;}
  try{
   if(!ctx){
    ctx=new (window.AudioContext??window.webkitAudioContext)();
    master=ctx.createGain();const limiter=ctx.createDynamicsCompressor?.();
    if(limiter){limiter.threshold.value=-9;limiter.ratio.value=5;limiter.attack.value=.004;master.connect(limiter);limiter.connect(ctx.destination)}
    else master.connect(ctx.destination);
   }
   for(const name of names)load(name);
   master.gain.value=.73;
   if(ctx.state==='suspended'||ctx.state==='interrupted')void ctx.resume().catch(()=>{});
  }catch{}
 }
 function play(name,{inside=false,depth=4,delay=0,rate=1,level=1,pan=0,offset=0}={}){
  if(!ctx||mute||document.hidden)return false;
  if(name.startsWith('say-'))prepareLine(name.slice(4));
  const vocal=name.startsWith('terror-')||name.startsWith('reaction-')||name.startsWith('say-');
  if(!buffers.has(name)&&vocal&&loading.has(name)){
   const call=generation,when=(ctx.currentTime||0)+delay;
   loading.get(name).then(()=>{
    if(call!==generation||!buffers.has(name))return;
    const late=(ctx.currentTime||0)-when;
    if(late>.25)return;
    play(name,{inside,depth,delay:Math.max(0,-late),rate,level,pan,offset:offset+rate*Math.max(0,late)});
   });
   return true;
  }
  if(!buffers.has(name)||ctx.state!=='running'&&!vocal)return false;
  const signal=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
  signal.buffer=buffers.get(name);signal.playbackRate.value=rate;
  filter.type='lowpass';filter.frequency.value=inside?780:Math.min(15500,9800/(Math.max(1,depth/4)));
  gain.gain.value=Math.min(1,.96/Math.max(.8,depth/5))*level*(inside?.42:1);
  if(vocal){
   filter.frequency.value=inside?2400:8500;filter.Q.value=.35;
   gain.gain.value=level*Math.max(.73,Math.min(1,5.8/Math.max(1,depth)))*(inside?.86:1);
  }
  if(name.startsWith('shoe')){
   filter.frequency.value=name.startsWith('shoe-grass')?Math.max(2550,4400/(1+depth*.105)):Math.max(1600,5700/(1+depth*.24));
   filter.Q.value=.32;
   gain.gain.value*=Math.min(1,2.85/Math.max(2,depth))**.65;
  }
  signal.connect(filter);filter.connect(gain);
  const stereo=pan&&ctx.createStereoPanner?.();
  if(stereo){stereo.pan.value=pan;gain.connect(stereo);stereo.connect(master)}
  else gain.connect(master);
  playingSources.add(signal);
  signal.onended=()=>{playingSources.delete(signal);signal.disconnect();filter.disconnect();gain.disconnect();if(stereo)stereo.disconnect()};
  signal.start(ctx.currentTime+delay,offset);return true;
 }
 function fanfare(grade){
  if(!ctx||mute||document.hidden||ctx.state!=='running')return false;
  try{
   const name='fanfare-'+grade;
   if(!buffers.has(name)){
    const samples=renderFanfare(grade),buffer=ctx.createBuffer(1,samples.length,musicRate);
    buffer.getChannelData(0).set(samples);buffers.set(name,buffer);
   }
   const signal=ctx.createBufferSource();
   signal.buffer=buffers.get(name);signal.loop=grade===DEVIL_RANK;signal.connect(master);
   signal.onended=()=>{playingSources.delete(signal);signal.disconnect()};
   signal.start();playingSources.add(signal);return true;
  }catch{return false}
 }
 return {enable,play,stop,prepareLine,prepareTerror,fanfare};
}
