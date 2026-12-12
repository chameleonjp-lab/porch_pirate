import {DEVIL,devilAvailable} from '../game/devil.mjs';
import {hasColor} from '../game/palette.mjs';
// A single JSON array under the original key. No history or per-day keys.
// The low seven bits record the three optional kits, pit, guide, zoom and
// mute. The remaining integer identifies the 9 × 5 × 3 upgrade combinations.
export const FORMAT=6,MAX_DAY=100000,MAX_BALANCE=1_000_000_000;
const flagsCount=128,loads=9,signals=5,labels=3;

export function pack(d){
 const kits=[1,2,3].reduce((n,i)=>d.owned.includes(i)?n|(1<<(i-1)):n,0);
 const flags=kits|(d.pit?8:0)|(d.guide?16:0)|(d.zoom?32:0)|(d.sound?0:64);
 const upgrades=d.load-1+loads*(d.antenna+signals*d.decoy);
 // v6 means the special kit was bought. Leave all other records byte
 // compatible with v4 and v5. Earlier games protect unknown formats.
 const version=d.owned.includes(DEVIL)?FORMAT:d.colorMask?5:4;
 const record=[version,d.day,d.cash,d.bestV2,flags+flagsCount*upgrades];
 if(version>=5)record.push(d.colorMask,d.paint);
 // Only old saves with a distinct historical score need this final number.
 if(d.best)record.push(d.best);
 return JSON.stringify(record);
}
export function unpack(record){
 if(!Array.isArray(record))return record;
 const devil=record[0]===FORMAT,withColors=devil||record[0]===5;
 if(!record.every(Number.isSafeInteger)||
    !(withColors?[7,8].includes(record.length):record[0]===4&&[5,6].includes(record.length)))return null;
 const [,day,cash,bestV2,code]=record,best=record[withColors?7:5]??0;
 const colorMask=withColors?record[5]:0,paint=withColors?record[6]:0;
 if(devil&&!devilAvailable(day))return null;
 if(withColors&&(colorMask<(devil?0:1)||colorMask>127||!hasColor(colorMask,paint)))return null;
 if(day<1||day>MAX_DAY||[cash,bestV2,best].some(n=>n<0||n>MAX_BALANCE)||
    code<0||code>=flagsCount*loads*signals*labels)return null;
 const levels=Math.floor(code/flagsCount);
 return {v:3,day,cash,bestV2,best,colorMask,paint,
  owned:[0,...[1,2,3].filter(i=>code&(1<<(i-1))),...(devil?[DEVIL]:[])],
  pit:!!(code&8),guide:!!(code&16),zoom:!!(code&32),sound:!(code&64),
  load:1+levels%loads,antenna:Math.floor(levels/loads)%signals,decoy:Math.floor(levels/(loads*signals))};
}

// A fallback for display is not evidence that it is safe to replace the
// original record. Old object saves may omit fields added in later versions.
export function readableSave(record){
 if(Array.isArray(record))return unpack(record)!==null;
 if(![1,2,3].includes(record?.v))return false;
 const bounds={day:[1,MAX_DAY],cash:[0,MAX_BALANCE],best:[0,MAX_BALANCE],
  bestV2:[0,MAX_BALANCE],load:[1,loads],antenna:[0,signals-1],decoy:[0,labels-1]};
 for(const [key,[lo,hi]] of Object.entries(bounds)){
  if(!Object.hasOwn(record,key))continue;
  const value=record[key];
  if(!Number.isSafeInteger(value)||value<lo||value>hi)return false;
 }
 for(const key of ['guide','zoom','sound','pit']){
  if(Object.hasOwn(record,key)&&typeof record[key]!=='boolean')return false;
 }
 if(record.v===3&&(Object.hasOwn(record,'paint')||Object.hasOwn(record,'colorMask'))){
  if(!Number.isInteger(record.colorMask)||record.colorMask<0||record.colorMask>127||
     !hasColor(record.colorMask,record.paint))return false;
 }
 if(!Object.hasOwn(record,'owned'))return true;
 // Earlier objects had a fourth kit. In v3 the pit has its own flag.
 return Array.isArray(record.owned)&&record.owned.every(i=>Number.isSafeInteger(i)&&
  (record.v!==3?i>=0&&i<=4:i>=0&&i<=3||i===DEVIL&&devilAvailable(record.day)));
}
