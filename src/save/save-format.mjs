import {PATROL,SQUAD,GHOST,available} from '../game/patrol.mjs';
import {LOVE} from '../game/love.mjs';
import {DEVIL,devilAvailable} from '../game/devil.mjs';
import {hasColor} from '../game/palette.mjs';
// A single JSON array under the original key. No history or per-day keys.
// The low seven bits record the three optional kits, pit, guide, zoom and
// mute. The remaining integer identifies the 9 × 5 × 3 upgrade combinations.
export const FORMAT=9,MAX_DAY=100000;
// Cash is cumulative. Only enforce exact integer arithmetic for the wallet.
// A best is a single score and retains its independent corruption check.
export const MAX_BALANCE=Number.MAX_SAFE_INTEGER,MAX_SCORE=1_000_000_000;
const flagsCount=128,loads=9,signals=5,labels=3;

export function pack(d){
 const kits=[1,2,3].reduce((n,i)=>d.owned.includes(i)?n|(1<<(i-1)):n,0);
 const flags=kits|(d.pit?8:0)|(d.guide?16:0)|(d.zoom?32:0)|(d.sound?0:64);
 const upgrades=d.load-1+loads*(d.antenna+signals*d.decoy);
 // Upgrade only on purchase. Older clients protect unknown versions.
 // v6 encodes Devil implicitly. v7 carries explicit special-kit flags.
 const devil=d.owned.includes(DEVIL);
 const love=d.owned.includes(LOVE),patrol=d.owned.includes(PATROL);
 // A signed day travels with the first ghost payout. Negative until the
 // player leaves the final card. Versions 4–8 stay byte-compatible.
 const version=patrol?(d.clearDay?9:8):love?7:devil?6:d.colorMask?5:4;
 const record=[version,d.day,d.cash,d.bestV2,flags+flagsCount*upgrades];
 if(version>=5)record.push(d.colorMask,d.paint);
 if(version>=7)record.push((d.owned.includes(GHOST)?16:0)|(d.owned.includes(SQUAD)?8:0)|(patrol?4:0)|(love?2:0)|Number(devil));
 if(version===9)record.push(d.clearDay);
 // Only old saves with a distinct historical score need this final number.
 if(d.best)record.push(d.best);
 return JSON.stringify(record);
}
export function unpack(record){
 if(!Array.isArray(record))return record;
 const version=record[0],special=version===7||version===8||version===9;
 const baseLength=version===9?9:special?8:version===5||version===6?7:version===4?5:0;
 if(!baseLength||!record.every(Number.isSafeInteger)||
    ![baseLength,baseLength+1].includes(record.length))return null;
 if(version===7&&record[7]!==2&&record[7]!==3)return null;
 // Grouped bits 100, 1100, 11100 require each prerequisite purchase.
 if(version>=8&&(record[7]<0||record[7]>31||![4,12,28].includes(record[7]&28)))return null;
 const love=special&&!!(record[7]&2),patrol=version>=8;
 const devil=version===6||special&&!!(record[7]&1),withColors=version>=5;
 const [,day,cash,bestV2,code]=record,best=record[baseLength]??0;
 const colorMask=withColors?record[5]:0,paint=withColors?record[6]:0;
 const cleared=Math.abs(record[8]);
 if(version===9&&(!(record[7]&16)||!cleared||cleared>Math.min(day-1+(day===MAX_DAY?1:0),MAX_DAY)||
    (record[8]<0&&Math.min(MAX_DAY,cleared+1)!==day)))return null;
 if(devil&&!devilAvailable(day))return null;
 if(withColors&&(colorMask<(version>=6?0:1)||colorMask>127||!hasColor(colorMask,paint)))return null;
 if(day<1||day>MAX_DAY||cash<0||cash>MAX_BALANCE||[bestV2,best].some(n=>n<0||n>MAX_SCORE)||
    code<0||code>=flagsCount*loads*signals*labels)return null;
 const levels=Math.floor(code/flagsCount);
 return {v:3,...(version===9?{clearDay:record[8]}:{}),day,cash,bestV2,best,colorMask,paint,
  owned:[0,...[1,2,3].filter(i=>code&(1<<(i-1))),...(devil?[DEVIL]:[]),...(love?[LOVE]:[]),...(patrol?[PATROL]:[]),...(patrol&&record[7]&8?[SQUAD]:[]),...(patrol&&record[7]&16?[GHOST]:[])],
  pit:!!(code&8),guide:!!(code&16),zoom:!!(code&32),sound:!(code&64),
  load:1+levels%loads,antenna:Math.floor(levels/loads)%signals,decoy:Math.floor(levels/(loads*signals))};
}

// Old currency converts at ten points per coin. Refund each old v1
// purchase once, then check the converted amount before migrating a save.
export function legacyBalance(record){
 let coins=record.cash??0;
 if(record.v===1&&Array.isArray(record.owned))for(const id of new Set(record.owned)){
  if(Number.isInteger(id)&&id>=1&&id<=4)coins+=[0,350,650,900,1200][id];
 }
 return coins*10;
}

// A fallback for display is not evidence that it is safe to replace the
// original record. Old object saves may omit fields added in later versions.
export function readableSave(record){
 if(Array.isArray(record))return unpack(record)!==null;
 if(![1,2,3].includes(record?.v))return false;
 const bounds={day:[1,MAX_DAY],cash:[0,MAX_BALANCE],best:[0,MAX_SCORE],
  bestV2:[0,MAX_SCORE],load:[1,loads],antenna:[0,signals-1],decoy:[0,labels-1]};
 for(const [key,[lo,hi]] of Object.entries(bounds)){
  if(!Object.hasOwn(record,key))continue;
  const value=record[key];
  if(!Number.isSafeInteger(value)||value<lo||value>hi)return false;
 }
 if(record.v<3&&!Number.isSafeInteger(legacyBalance(record)))return false;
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
  (record.v!==3?i>=0&&i<=4:i>=0&&i<=3||[SQUAD,GHOST].includes(i)&&available(record.owned,i)||i===PATROL||i===LOVE||i===DEVIL&&devilAvailable(record.day)));
}
