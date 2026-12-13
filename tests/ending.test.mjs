import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {initial,fromJSON,order} from '../src/game/core.mjs';
import {GHOST,GHOST_SCORE} from '../src/game/patrol.mjs';
import {cast,cue} from '../src/game/ending.mjs';
import {looks} from '../src/render/outfits.mjs';
import {performer} from '../src/render/ending.mjs';
import {settleDay,progressStore} from '../src/save/progress.mjs';
import {pack,readableSave,MAX_DAY} from '../src/save/save-format.mjs';
import {endingSamples,sampleRate} from '../src/audio/ending.mjs';
import {languages,setLanguage} from '../src/i18n/index.mjs';
import {endingLines} from '../src/i18n/ending.mjs';
import {endingText} from '../src/ui/ending.mjs';

const start={...initial(),day:32,cash:191777,best:110,bestV2:321,owned:[0,7,8,9],pit:true,paint:1,colorMask:1};
test('only the first owned, fired, settled ghost creates a pending ending',()=>{
 const settle=(d,used=true)=>settleDay(d,start.day,GHOST_SCORE,start,used).data;
 assert.equal(settle(start,false).clearDay,undefined);
 assert.equal(settle({...start,day:33}).clearDay,undefined);
 assert.equal(settle({...start,cash:700}).clearDay,undefined);
 assert.equal(settleDay(initial(),1,GHOST_SCORE,initial(),true).data.clearDay,undefined);
 assert.equal(settleDay(start,32,900,start,true).data.clearDay,undefined);
 const receipt=settle(start);
 assert.deepEqual(receipt,{...start,day:33,cash:211777,clearDay:-32});
 assert.deepEqual(settle(receipt),receipt);
 const seen={...receipt,clearDay:32};
 const next=settleDay(seen,33,GHOST_SCORE,seen,true).data;
 assert.deepEqual(next,{...seen,day:34,cash:231777});
});
test('both receipt states survive purchases, legacy scores, reload and the last day',()=>{
 assert.equal(JSON.parse(pack(start))[0],8);
 assert.deepEqual(fromJSON(pack(start)),start);
 for(const day of [1,32,MAX_DAY-1,MAX_DAY]){
  const player={...start,day};
  const receipt=settleDay(player,day,GHOST_SCORE,player,true).data;
  assert.equal(receipt.clearDay,-day);
  for(const state of [receipt,{...receipt,clearDay:day}]){
   const purchase=order(state,'load',2),raw=pack(purchase);
   assert.ok(readableSave(JSON.parse(raw)));
   assert.deepEqual(fromJSON(raw),purchase);
   assert.ok(purchase.owned.includes(GHOST));
  }
 }
});
test('reject invalid clear receipts, keep future versions and avoid overwriting a backup',()=>{
 for(const [flag,stamp] of [[12,1],[28,0],[28,4],[28,-1],[28,-3],[28,2.4]]){
  assert.equal(readableSave([9,3,209,20,0,0,0,flag,stamp]),false);
 }
 const raw='[10,3,209,20,0,0,0,28,2]';
 const store=progressStore(()=>({getItem:()=>raw,setItem:()=>assert.fail('overwrote newer version')}));
 store.update(prev=>({...prev,sound:false}));
 assert.ok(store.warning);
});
test('all 20 thieves face the camera, point, turn, and clear the shot before the burst',()=>{
 const people=Object.keys(looks).filter(k=>!['officer','deputy','patrol','passer'].includes(k));
 assert.equal(cast.length,20);assert.deepEqual([...cast].sort(),people.sort());
 assert.equal(cue.light,5);assert.equal(cue.point-cue.assembled,2);assert.equal(cue.run-cue.point,4);
 const paths=new Set();
 for(const [i,name] of cast.entries()){
  assert.ok(statSync(new URL('../assets/ending/'+name+'.webp',import.meta.url)).size>8000);
  assert.equal(performer(i,cue.point-.001).frame,0);
  for(const sec of [.2,1.3,2.9,3.99])assert.ok([3,4].includes(performer(i,cue.point+sec).frame));
  const exit=performer(i,cue.run+.6);assert.ok(exit.frame>=6&&exit.frame<=15);
  paths.add(Math.round(exit.feet));
  const {x,h}=performer(i,cue.burst-.01);
  assert.ok(x<-.4*h||x>1000+.4*h,name+' still visible');
 }
 assert.ok(paths.size>6);
});
test('audio durations, levels and loop endpoints are bounded',()=>{
 for(const loop of [false,true]){
  const pcm=endingSamples(loop);
  assert.equal(pcm.length,(loop?32:5)*sampleRate);
  assert.ok(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
  assert.ok(pcm.slice(-sampleRate/5).some(v=>Math.abs(v)>.01));
  assert.equal(Math.abs(pcm.at(-1)),0);
 }
});
test('every locale has a shout, tap instruction and home label, with the clear day in share text',()=>{
 for(const [code] of languages){
  setLanguage(code);
  assert.equal(endingLines[code].filter(Boolean).length,3);
  assert.match(endingText(32),/32.*GAME CLEAR/);
  assert.match(endingText(32),/https:\/\/chameleonjp\.com\/porch_pirate\/$/);
 }
 setLanguage('ja');
 assert.equal(endingLines.ja[0],'もう置き配泥棒なんてやってられるか！');
});
