import {shuffledTakes} from './reactions.mjs';
import {mouth} from './passer-mouth.mjs';
import {passerWords} from '../i18n/passer.mjs';
import {CAM} from '../render/doorcam.mjs';
const screams=shuffledTakes(Math.random,4),shouts=shuffledTakes(Math.random,4);
export function passerVoices(kit,scream=screams(),shout=shouts()){
 return [['scream',scream],['shout',shout],['line',kit]].map(([group,index])=>{
  const name='passer-'+group+'-'+index,keys=mouth[name];
  return {group,index,name,keys,length:keys.length*.05,text:passerWords(group,index)};
 });
}
// Loading a visit is speculative. Do not use up an unheard take when a
// passer walks by untouched, or when the player misses the two seconds.
export function nextPasser(kit,previous){
 const unused=i=>previous?.[i]?.started?undefined:previous?.[i]?.index;
 return passerVoices(kit,unused(0),unused(1));
}
// Queue only this visit's three small files. The alarm, angry retort and
// comment never compete for the main character's single line cache.
export function preparePasser(audio,voices){
 if(voices)for(const clip of voices)audio.prepareCue?.(clip.name);
}
export function passerCue(c,t){
 if(!c?.voices||t<c.at)return null;
 const b=c.action;
 if(b&&t>=b.hit&&t<b.hit+1.03)return null;
 const starts=[c.at,b?Math.max(b.now,c.at+.60,b.hit-.85):Infinity,
  b?b.hit+1.03:c.expired?c.resume+.06:Infinity];
 for(const [i,clip] of c.voices.entries()){
  const age=t-starts[i];
  if(age<0||age>=clip.length+(i===0?0:.19))continue;
  const frame=age*20,j=Math.floor(frame),u=frame-j;
  const open=(Number(clip.keys[j]||0)*(1-u)+Number(clip.keys[j+1]||0)*u)/9;
  return {...clip,age,open};
 }
 return null;
}
export function playPasser(audio,c,t,resume=false){
 const cue=passerCue(c,t);
 if(!cue||cue.age>=cue.length||!resume&&c.played===cue.name)return;
 c.played=cue.name;
 const pan=Math.max(-.7,Math.min(.7,(c.person.x-CAM.from[0])*.22));
 const played=audio.play(cue.name,{level:cue.group==='shout'?.97:.85,pan,offset:cue.age,depth:3.5});
 if(played!==false)c.voices.find(v=>v.name===cue.name).started=true;
}

// A pause can cancel the scheduled cry in the brief gap after the clang.
// On return, wait out the rest of that gap or continue at the voiced offset.
export function victimCry(audio,plan,age){
 if(!(age>=0&&age<1.03))return;
 audio.play('reaction-'+plan.key[0]+'3',{
  level:1.05,delay:Math.max(0,.055-age),offset:Math.max(0,age-.055)
 });
}
