import {TYPES} from '../game/cast.mjs';
import {words} from '../i18n/index.mjs';
import {shuffledTakes} from './reactions.mjs';

// Separate the companion's short reaction from the recorded main line.
// Never restart the same exchange when resuming or seeking a scene.
const draws=new Map();
const windows=[[.13,.97],[.13,.97],[.12,1.02],[.83,1.63],[.38,1.22],[.38,1.32],[.97,2.01],[1.94,3.21],[2.03,4.15],[.57,1.82]];
export const replyWindow=plan=>plan?.answer==null?null:windows[plan.kit];
export function withCompanion(a,plan){
 if(TYPES[a.id]?.car){
  const pool=[a.id,plan.kit,plan.pit,a.inCar,plan.ghostRoute].join('.');
  if(!draws.has(pool))draws.set(pool,shuffledTakes(Math.random,10));
  plan.answer=draws.get(pool)();
 }
 return plan;
}
export function companionReply(plan,age){
 if(plan?.answer==null)return '';
 const t=age-(plan.burstAt??0),k=plan.kit;
 if(t<0&&plan.prior)return companionReply(plan.prior,age);
 const window=windows[k];if(!window||t<window[0]||t>window[1])return '';
 if(k<=4&&plan.burstAt==null&&age>=plan.delay)return '';
 const variants=words['peer'+k];
 for(let j=0;j<variants.length;j++){
  const text=variants[(plan.answer+j)%variants.length];
  if(text!==plan.text&&text!==plan.cry)return text;
 }
 return '';
}
