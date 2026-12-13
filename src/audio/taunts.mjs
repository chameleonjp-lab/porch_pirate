import {isWoman} from '../game/cast.mjs';
import {shuffledTakes} from './reactions.mjs';
import {words as captions} from '../i18n/index.mjs';
import {banter} from './banter.mjs';
const next=shuffledTakes(Math.random,banter.length);
export function syncTaunt(a,state,sound,audible){
 if(a.id!=='duo')return state;
 if(!state)state={id:next()};
 const pitch=isWoman(a.model)?1.18:1;
 const name='taunt-'+state.id,words=banter[state.id],offset=a.local-3;
 if(!audible){state.ready=false;state.played=false}
 if(audible&&!state.ready&&offset<2.42){sound.prepareCue?.(name);state.ready=true}
 if(offset>=0&&offset<2.42){
  const now=sound.seconds?.();
  if(audible&&!state.played){
   state.start=Number.isFinite(now)?now-offset:null;
   if(pitch===1||offset>=words.cut)sound.play(name,{offset,level:1,depth:2});
   else{
    // The two recorded parts share one file. Retain the driver's voice
    // and the answer time when the first speaker changes.
    if(offset*pitch<words.cut)sound.play(name,{offset:offset*pitch,rate:pitch,until:words.cut,level:1,depth:2});
    sound.play(name,{offset:words.cut,delay:words.cut-offset,level:1,depth:2});
   }
   state.played=true;
  }
  // A slow renderer may stretch the approach. Follow the sound clock for
  // the speaker change and lip keys within the two-character exchange.
  const age=state.played&&state.start!=null&&Number.isFinite(now)?now-state.start:offset;
  const partner=age>=words.cut;
  const sample=partner?age:Math.min(words.cut-.01,age*pitch);
  a.taunt={text:captions[partner?'banter1':'banter0'][state.id],partner,open:(words.mouth[Math.floor(sample*20)]||0)/9};
 }
 return state;
}
