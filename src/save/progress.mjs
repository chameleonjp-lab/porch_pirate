import {colors,hasColor} from '../game/palette.mjs';
import {L} from '../i18n/index.mjs';
import {fromJSON,initial,order} from '../game/core.mjs';
import {DEVIL_SCORE} from '../game/devil.mjs';
import {GHOST,GHOST_SCORE} from '../game/patrol.mjs';
import {pack,readableSave,FORMAT,MAX_BALANCE,MAX_DAY} from './save-format.mjs';

const key='porch-paint-trap:v1';


// Perform each purchase and award against the latest complete save. A tab
// left open on yesterday's porch must not undo a later purchase or replay
// the same day's reward. Keep an unsaved session usable on a full device.
export function progressStore(getStorage=()=>localStorage){
 let current=initial(),last,sawRecord=false,dirty=false,writable=false,warning='';
 function read(){
  writable=false;
  try{
   const raw=getStorage().getItem(key);
   // Access may have been denied on the very first launch. Only establish
   // an empty baseline if no record (even unreadable) was ever observed.
   if(raw!==null)sawRecord=true;
   if(dirty&&last===undefined&&raw===null&&!sawRecord)last=null;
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
  dirty=true;
  return persist(raw);
 }
 function persist(raw){
  if(!writable)return current;
  try{
   if(raw!==last)getStorage().setItem(key,raw);
   last=raw;warning='';dirty=false;
  }catch{dirty=true;warning=failed}
  return current;
 }
 const failed=5;
 // A full device may have space again after the app is backgrounded.
 // read() disables writes if the original record was replaced or removed.
 function retry(){
  if(!dirty)return current;
  read();
  return persist(pack(current));
 }
 return {read,update,retry,get warning(){return warning?L.warnings[warning-1]:''}};
}

// A later day can have different earnings but permanent unlocks cannot vanish.
function keepsProgress(start,now){
 return (!start.clearDay||Math.abs(start.clearDay)===Math.abs(now.clearDay))&&start.best===now.best&&now.bestV2>=start.bestV2&&
  ['load','antenna','decoy','pit','zoom','guide'].every(key=>now[key]>=start[key])&&
  start.owned.every(id=>now.owned.includes(id))&&(start.colorMask&now.colorMask)===start.colorMask;
}

// Restoring a backup can keep the day number while replacing the wallet
// and unlocks. Allow only changes the garage can actually make on this day.
// Replay purchases in memory with the same prices, without writing anything.
export function sameRun(start,now){
 if(start===now)return true;
 if(start.day!==now.day||!keepsProgress(start,now)||
    (start.day!==MAX_DAY&&now.bestV2!==start.bestV2))return false;
 let expected=start;
 for(const key of ['load','antenna','decoy']){
  for(let i=start[key]+1;i<=now[key];i++)expected=order(expected,key,i);
  if(expected[key]!==now[key])return false;
 }
 for(const key of ['pit','zoom','guide']){
  if(now[key]&&!start[key])expected=order(expected,key,0);
  if(expected[key]!==now[key])return false;
 }
 for(const i of now.owned)if(!start.owned.includes(i))expected=order(expected,'kit',i);
 for(let i=1;i<colors.length;i++){
  if(hasColor(now.colorMask,i)&&!hasColor(start.colorMask,i))expected=order(expected,'color',i);
 }
 return expected.cash===now.cash&&expected.colorMask===now.colorMask&&
  expected.owned.join()===now.owned.join();
}

export function settleDay(prev,day,score,start,ghostUsed=false){
 // A restored record is not the save which started this round.
 const replaced=start&&(prev.day===day?!sameRun(start,prev):!keepsProgress(start,prev));
 if(prev.day<day||replaced)return {data:prev,credit:0,restored:true};
 const repeated=prev.day>day,atLimit=day===MAX_DAY;
 // Only these two endings pay the magnitude of the negative daily score.
 // The report, rank and personal best still use the signed score.
 const reward=score===DEVIL_SCORE||score===GHOST_SCORE?-score:score;
 // The compact format cannot advance past MAX_DAY. Keep this final
 // challenge replayable for personal bests without repeated payouts.
 const credit=repeated||atLimit?0:Math.max(-prev.cash,Math.min(reward,MAX_BALANCE-prev.cash));
 const data={...prev,cash:prev.cash+credit,bestV2:Math.max(prev.bestV2,score),
  day:Math.min(MAX_DAY,Math.max(prev.day,day+1))};
 if(!repeated&&!prev.clearDay&&ghostUsed&&score===GHOST_SCORE&&start?.owned.includes(GHOST)){
  data.clearDay=-day;
 }
 return {data,credit,repeated,atLimit,capped:!repeated&&!atLimit&&credit<reward};
}
