import {isScene,PATROL,SQUAD,GHOST} from '../game/patrol.mjs';
import {isKnockout} from '../game/love.mjs';
import {DEVIL,DEVIL_RANK} from '../game/devil.mjs';
import {endingSamples,sampleRate} from './ending.mjs';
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
const names=[...voices,'patrol','dust','pops','earth','wet','door','cardboard',...footSamples];
const character={cruiser:.88,runner:1.08,duo:.94,sprinter:1,car_team:.95,cautious:.98,scooter:1.06,motorbike:.97,impostor:1.03,scout:.96,boss:.89,partner:1.01};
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
   if((b.car&&step.time>b.dur-1.34)||!crossed(step.time)||step.time>=Math.max(actor.end,b.dur))continue;
   if(isRider(actor.id)&&(step.time<2.14||step.time>=5.71))continue;
   const {ordinal:n,i,surface,speed,at,weight}=step;
   const seed=n+variation*7+(actor.route??0)*3;
   const number=[0,3,1,4,2][((seed+Math.floor(seed/5))%5+5)%5];
   const rate=character[actor.id]*(.952+.043*Math.sin(seed*5.23)+.033*i+.116*speed);
   const level=(surface==='grass'?.126+.049*speed:surface==='path'?.156+.073*speed:.177+.072*speed)*weight*(i?.94:1)*(.98+.12*Math.cos(seed*2.6));
   output.push({name:take(stems[surface],number),...space(at),rate,level});
  }
 }
 // The route clock resumes only after the reaction. A parked bike
 // must not sound like it is leaving while the rider is still in the pit.
 if(isRider(actor.id)&&crossed(6.45)){
  output.push({name:actor.id==='scooter'?'wheel-away':'bike-away',...space(pose.hips),level:.31,rate:actor.id==='cruiser'?.81:1});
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
// One uninterrupted performance for the first cue. Dialogue is subtitled.
// Schedule on the audio clock and seek past any elapsed sound after pause.
export function sceneSound(sound,line,fx,elapsed=0){
 const k=line.kit;
 const options={...fx,inside:false,depth:3};
 const cue=(name,at,length,level)=>{
  if(elapsed>=at+length)return;
  sound.play(name,{...options,delay:Math.max(0,at-elapsed),offset:Math.max(0,elapsed-at),level});
 };
 sound.prepareCue?.(line.words.last.file);
 cue('scene-'+k+'-'+line.key[0],k===SQUAD?.14:k===GHOST?.32:.22,k===SQUAD?1:k===GHOST?5:3,.92);
 if(k===PATROL)cue('patrol',.22,4.54,.42);
 if(k===SQUAD){cue('zap',.12,1.2,.47);cue('dispatch',4.81,4.4,.43)}
 if(k===GHOST)cue('haunt',.22,5.46,.31);
}
// Follow the scene clock, including slow motion, pause and pit follow-ups.
const lastSound=new WeakMap();
export function playStory(sound,line,fx,elapsed,resume=false){
 if(!line?.effects?.length)return;
 const last=lastSound.get(line)??-.01;
 lastSound.set(line,elapsed);
 for(const {time,name,level,pan,rate,end} of line.effects){
  if(elapsed<time||elapsed>=end)continue;
  if(!resume&&(last>=time||elapsed>time+.35))continue;
  sound.play(name,{...fx,inside:false,depth:3.5,level,pan,rate,offset:Math.max(0,elapsed-time)*rate,until:(end-time)*rate});
 }
}
export function reactionSound(sound,line,fx,id=fx.actorId){
 for(const cue of line.effects||[])sound.prepareCue?.(cue.name);
 if(isScene(line))return sceneSound(sound,line,fx);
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
 if(line.customVoice)sound.prepareCue?.(line.customVoice);else sound.prepareLine?.(line.key);
 const voice='reaction-'+line.key[0];
 sound.play(['wet','dust','pops','wet','earth'][line.kit??0],{...fx,level:line.kit===2?.52:.63});
 extraPops(sound,line,fx);
 const tag=Number(line.key.slice(1)),panic=line.feeling==='scream';
 const catchBreath=line.kind==='stare';
 const start=catchBreath?1:panic||line.pit?3:2;
 const rate=(character[id]||1)*(.955+.016*((tag*5)%7));
 // Direct cry at the cut, a separate intake before an angry retort.
 sound.play(voice+start,{...fx,delay:.052+.013*(tag%4),level:fx.nearPasser?.24:catchBreath?.62:panic?1.11:.98,rate});
 if(line.feeling==='angry'&&!line.pit&&line.kit!==3){
  sound.play(voice+'1',{...fx,delay:line.delay-.47,offset:.29,level:.35,rate:rate*1.1});
 }
}
export function repeatImpact(sound,line,fx,second=false){
 if(isScene(line)||line.kit===DEVIL||isKnockout(line))return reactionSound(sound,line,fx);
 // An interrupted sentence gets a short catch rather than a second long voice.
 const quick=second||line.said;
 sound.play(['wet','dust','pops','wet'][line.kit],{...fx,rate:second?.91:1,level:.68});
 extraPops(sound,line,fx);
 sound.play('reaction-'+line.key[0]+(quick?'2':'3'),{...fx,level:quick?.67:.94,delay:.076,rate:second?1.12:1});
}
export function spokenLine(sound,line,fx,id,offset=0){
 if(isScene(line)){
  const order=line.script?.find(c=>c.who==='police');
  const until=order?order.start-line.words.second-.045:Infinity;
  if(offset>=until)return false;
  return sound.play(line.words.last.file,{...fx,depth:3,level:.9,inside:false,offset,until});
 }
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
 sound.play(line.customVoice||'say-'+line.key,{...fx,rate,offset:offset*rate,level});
}
const customCue=name=>/^(?:passer-|order-|car-|bike-|wheel-|taunt-|cue-|scene-|dispatch$|haunt$|zap$)/.test(name);
export function createGameAudio(){
 let ctx,mute=true,master;const buffers=new Map(),playingSources=new Set(),loading=new Map();let generation=0;
 // Keep recent dialogue and vehicle clips separate from the permanent
 // footsteps, effects and result music. The order is based on requests,
 // not network completion, so a slow old take cannot evict a new one.
 const recent=new Set();
 function stop(){
  generation++;for(const node of playingSources){try{node.stop()}catch{}}
  playingSources.clear();
 }
 function load(name){
  if(buffers.has(name)||loading.has(name))return;
  const url=name==='ending-shout'?new URL('../../assets/ending/shout.mp3',import.meta.url):new URL('../../assets/sound/'+name+'.wav',import.meta.url);
  const task=fetch(url).then(r=>{if(!r.ok)throw new Error('audio missing');return r.arrayBuffer()})
   .then(b=>ctx.decodeAudioData(b)).then(buffer=>{
    if(customCue(name)&&!recent.has(name))return;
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
 function prepareCue(name){
  if(!ctx||mute)return;
  if(customCue(name)){
   recent.delete(name);recent.add(name);
   if(recent.size>16){
    const oldest=recent.values().next().value;
    recent.delete(oldest);buffers.delete(oldest);
   }
  }
  load(name);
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
 function play(name,{inside=false,depth=4,delay=0,rate=1,level=1,pan=0,offset=0,until=Infinity}={}){
  if(!ctx||mute||document.hidden)return false;
  if(name.startsWith('say-'))prepareLine(name.slice(4));
  const custom=customCue(name);
  if(custom)prepareCue(name);
  const vocal=custom||name==='ending-shout'||name==='patrol'||name.startsWith('terror-')||name.startsWith('reaction-')||name.startsWith('say-');
  if(!buffers.has(name)&&vocal&&loading.has(name)){
   const call=generation,when=(ctx.currentTime||0)+delay;
   loading.get(name).then(()=>{
    if(call!==generation||!buffers.has(name))return;
    const late=(ctx.currentTime||0)-when;
    if(late>(custom?1.4:.25))return;
    play(name,{inside,depth,delay:Math.max(0,-late),rate,level,pan,until,offset:offset+rate*Math.max(0,late)});
   });
   return true;
  }
  if(!buffers.has(name)||ctx.state!=='running'&&!vocal)return false;
  const duration=Math.min(until,buffers.get(name).duration??Infinity)-offset;
  if(duration<=0)return false;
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
  const start=ctx.currentTime+delay;
  if(Number.isFinite(until)&&until<signal.buffer.duration){
   const end=start+duration/rate;
   gain.gain.setValueAtTime?.(gain.gain.value,Math.max(start,end-.025));
   gain.gain.linearRampToValueAtTime?.(0,end);
   signal.start(start,offset,duration);
  }else signal.start(start,offset);
  return true;
 }
 // Prepare these only after a real ghost activation. Keep the same audio
 // context and gain as play, including the phone's mute and resume rules.
 function prepareEnding(){
  if(!ctx||mute)return;
  load('ending-shout');
  for(const loop of [false,true]){
   const key=loop?'credits':'opening';
   if(buffers.has(key))continue;
   try{
    const samples=endingSamples(loop),buffer=ctx.createBuffer(1,samples.length,sampleRate);
    buffer.getChannelData(0).set(samples);buffers.set(key,buffer);
   }catch{/* Visuals and captions are always available. */}
  }
 }
 function endingMusic(loop,offset=0){
  if(!ctx||mute||document.hidden)return;
  const buffer=buffers.get(loop?'credits':'opening');
  if(!buffer||!loop&&offset>=buffer.duration)return;
  const signal=ctx.createBufferSource();
  signal.buffer=buffer;signal.loop=loop;signal.connect(master);
  signal.onended=()=>{playingSources.delete(signal);signal.disconnect()};
  signal.start(0,offset%buffer.duration);playingSources.add(signal);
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
 // Short, inharmonic metal transient. Generate only on a successful tap.
 function clang(){
  if(!ctx||mute||document.hidden||ctx.state!=='running')return;
  if(!buffers.has('pan')){
   const hz=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.ceil(hz*.43),hz);
   const samples=buffer.getChannelData(0);
   for(let i=0;i<samples.length;i++){
    const t=i/hz;
    samples[i]=Math.exp(-13*t)*(.39*Math.sin(2951*t)+.24*Math.sin(5590*t))+
     .22*Math.sin(9771*t)*Math.exp(-9*t)+.34*Math.sin(23797*t)*Math.exp(-77*t);
   }
   buffers.set('pan',buffer);
  }
  play('pan',{level:.68});
 }
 return {seconds:()=>ctx?.currentTime,enable,play,stop,clang,prepareCue,prepareLine,prepareTerror,fanfare,prepareEnding,endingMusic};
}
