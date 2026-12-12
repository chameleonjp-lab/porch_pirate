import {L} from '../i18n/index.mjs';
import {fromJSON,initial} from '../game/core.mjs';
import {pack,readableSave,FORMAT,MAX_BALANCE,MAX_DAY} from './save-format.mjs';

const key='porch-paint-trap:v1';


// Perform each purchase and award against the latest complete save. A tab
// left open on yesterday's porch must not undo a later purchase or replay
// the same day's reward. Keep an unsaved session usable on a full device.
export function progressStore(getStorage=()=>localStorage){
 let current=initial(),last,dirty=false,writable=false,warning='';
 function read(){
  writable=false;
  try{
   const raw=getStorage().getItem(key);
   if(raw!==last){
    if(raw!==null){
     let parsed;
     try{parsed=JSON.parse(raw)}catch{}
     const future=Array.isArray(parsed)?parsed[0]>FORMAT:parsed?.v>current.v;
     if(future){
      warning=1;
      return current;
     }
     if(!readableSave(parsed)){
      warning=2;
      return current;
     }
    }
    if(dirty){
     warning=3;
     return current;
    }
    current=fromJSON(raw);last=raw;
   }
   writable=true;
   warning=dirty?failed:'';
  }catch{warning=4}
  return current;
 }
 function update(change){
  const prev=read(),next=change(prev);
  if(next===prev)return prev;
  const raw=pack(next);
  if(!dirty&&raw===pack(prev))return prev;
  current=next;
  if(!writable){dirty=true;return current}
  try{
   if(raw!==last)getStorage().setItem(key,raw);
   last=raw;warning='';dirty=false;
  }catch{dirty=true;warning=failed}
  return current;
 }
 const failed=5;
 return {read,update,get warning(){return warning?L.warnings[warning-1]:''}};
}

export function settleDay(prev,day,score){
 // A restored record is not the save which started this round.
 if(prev.day<day)return {data:prev,credit:0,restored:true};
 const repeated=prev.day>day,atLimit=day===MAX_DAY;
 // The compact format cannot advance past MAX_DAY. Keep this final
 // challenge replayable for personal bests without repeated payouts.
 const credit=repeated||atLimit?0:Math.max(-prev.cash,Math.min(score,MAX_BALANCE-prev.cash));
 const data={...prev,cash:prev.cash+credit,bestV2:Math.max(prev.bestV2,score),
  day:Math.min(MAX_DAY,Math.max(prev.day,day+1))};
 return {data,credit,repeated,atLimit};
}
