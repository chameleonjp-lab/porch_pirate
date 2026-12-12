import {shuffledTakes} from './reactions.mjs';
import {locale} from '../i18n/index.mjs';
import {banter} from './banter.mjs';
const next=shuffledTakes(Math.random,banter.length);
export function syncTaunt(a,state,sound,audible){
 if(a.id!=='duo')return state;
 if(!state)state={id:next()};
 const name='taunt-'+state.id,words=banter[state.id],offset=a.local-3;
 if(!audible){state.ready=false;state.played=false}
 if(audible&&!state.ready&&offset<2.42){sound.prepareCue?.(name);state.ready=true}
 if(offset>=0&&offset<2.42){
  const now=sound.seconds?.();
  if(audible&&!state.played){
   state.start=Number.isFinite(now)?now-offset:null;
   sound.play(name,{offset,level:1,depth:2});state.played=true;
  }
  // A slow renderer may stretch the approach. Follow the sound clock for
  // the speaker change and lip keys within the two-character exchange.
  const age=state.played&&state.start!=null&&Number.isFinite(now)?now-state.start:offset;
  const partner=age>=words.cut,lines=(locale==='ja'?words.ja:words.en).split('\n');
  a.taunt={text:lines[partner?1:0],partner,open:(words.mouth[Math.floor(age*20)]||0)/9};
 }
 return state;
}
