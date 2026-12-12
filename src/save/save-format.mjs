// A single JSON array under the original key. No history or per-day keys.
// The low seven bits record the three optional kits, pit, guide, zoom and
// mute. The remaining integer identifies the 9 × 5 × 3 upgrade combinations.
export const FORMAT=4,MAX_DAY=100000,MAX_BALANCE=1_000_000_000;
const flagsCount=128,loads=9,signals=5,labels=3;

export function pack(d){
 const kits=[1,2,3].reduce((n,i)=>d.owned.includes(i)?n|(1<<(i-1)):n,0);
 const flags=kits|(d.pit?8:0)|(d.guide?16:0)|(d.zoom?32:0)|(d.sound?0:64);
 const upgrades=d.load-1+loads*(d.antenna+signals*d.decoy);
 const record=[FORMAT,d.day,d.cash,d.bestV2,flags+flagsCount*upgrades];
 // Only old saves with a distinct historical score need the sixth number.
 if(d.best)record.push(d.best);
 return JSON.stringify(record);
}
export function unpack(record){
 if(!Array.isArray(record))return record;
 if(record[0]!==FORMAT||![5,6].includes(record.length)||!record.every(Number.isSafeInteger))return null;
 const [,day,cash,bestV2,code,best=0]=record;
 if(day<1||day>MAX_DAY||[cash,bestV2,best].some(n=>n<0||n>MAX_BALANCE)||
    code<0||code>=flagsCount*loads*signals*labels)return null;
 const levels=Math.floor(code/flagsCount);
 return {v:3,day,cash,bestV2,best,
  owned:[0,...[1,2,3].filter(i=>code&(1<<(i-1)))],
  pit:!!(code&8),guide:!!(code&16),zoom:!!(code&32),sound:!(code&64),
  load:1+levels%loads,antenna:Math.floor(levels/loads)%signals,decoy:Math.floor(levels/(loads*signals))};
}
