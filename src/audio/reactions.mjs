// Draw without replacement. Keep the bag across visits and day boundaries.
export function shuffledTakes(random=Math.random,count=20){
 let bag=[],last;
 return ()=>{
  if(!bag.length){
   bag=Array.from({length:count},(_,i)=>i);
   for(let n=bag.length-1;n>0;n--){
    const j=Math.floor(random()*(n+1));
    [bag[n],bag[j]]=[bag[j],bag[n]];
   }
   if(bag.at(-1)===last)[bag[0],bag[count-1]]=[bag[count-1],bag[0]];
  }
  last=bag.pop();return last;
 };
}
export const drawTake=shuffledTakes(Math.random,80);
import {dialogueFor} from '../i18n/dialogue.mjs';
export function retortFor(kind,sex,index){
 const pool='action-'+kind+sex;
 if(!groups.has(pool))groups.set(pool,shuffledTakes(Math.random,10));
 const n=index??groups.get(pool)(),voice=lineFor('extra',sex,n);
 const group='line_'+kind;
 return words[group]?{...voice,text:words[group][n],english:dialogueFor('en')[group][n]}:voice;
}

import {replies} from './replies.mjs';
import {words} from '../i18n/index.mjs';
import {PATROL,SQUAD} from '../game/patrol.mjs';
const groups=new Map();
export function lineFor(group,sex,index){
 const pool=group+sex;
 if(!groups.has(pool))groups.set(pool,shuffledTakes(Math.random,10));
 const n=index??groups.get(pool)();
 const [,en,m,f]=replies[group][n];
 return {text:words['line_'+group][n],english:en,mouth:sex==='m'?m:f,file:['smoke','zap','chill'].includes(group)?'scene-'+({smoke:7,zap:8,chill:9})[group]+'-'+sex:'cue-'+group+'-'+sex+n};
}
export function sceneLines(kit,sex){
 const [group,follow,second]=kit===PATROL?['smoke','bike',3.3]:
  kit===SQUAD?['zap','squad',6.31]:['chill','ghost',8.59];
 const first=lineFor(group,sex),last=lineFor(follow,sex);
 return {first,last,second};
}
