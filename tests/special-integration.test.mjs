import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,order,fromJSON} from '../src/game/core.mjs';
import {pack,readableSave,MAX_BALANCE,MAX_DAY} from '../src/save/save-format.mjs';
import {progressStore,sameRun,settleDay} from '../src/save/progress.mjs';

test('formats 7 and 8 only admit complete unlock chains and round-trip every valid mask',()=>{
 for(const v of [7,8])for(let mask=0;mask<32;mask++){
  const row=[v,20,52000,5000,0,0,0,mask];
  const ids=[5,6,7,8,9].filter((_,bit)=>mask&(1<<bit));
  const valid=v===7?ids.includes(6)&&ids.every(i=>i<7):
    ids.includes(7)&&(!ids.includes(9)||ids.includes(8));
  assert.equal(readableSave(row),valid,JSON.stringify(row));
  if(valid){
   const player=fromJSON(JSON.stringify(row));
   assert.deepEqual(player.owned,[0,...ids]);
   assert.equal(pack(player),JSON.stringify(row));
  }
  assert.equal(readableSave(row.slice(0,-1)),false);
 }
});

test('a haunted day and another tab buying four kits retain all purchases, and settle exactly once',()=>{
 for(let insert=0;insert<4;insert++){
  let raw=pack({...initial(),day:20,cash:475000});
  const storage=()=>({getItem:()=>raw,setItem:(_,value)=>{raw=value}});
  const game=progressStore(storage),shop=progressStore(storage),start=game.read();
  const path=[7,8,9];path.splice(insert,0,6);
  for(const id of path)shop.update(state=>order(state,'kit',id));
  assert.equal(sameRun(start,fromJSON(raw)),true);
  assert.equal(fromJSON(raw).cash,25000);
  for(const expected of [20000,0])game.update(prev=>{
   const result=settleDay(prev,20,-20000,start);
   assert.equal(result.credit,expected);
   return result.data;
  });
  const next=shop.read();
  assert.equal(next.cash,45000);assert.equal(next.day,21);
  assert.deepEqual(next.owned,[0,6,7,8,9]);
 }
});

test('only one special reward fits per day, including at the balance and day limits',()=>{
 for(const [score,reward] of [[-10000,10000],[-20000,20000]]){
  for(const cash of [0,MAX_BALANCE-reward,MAX_BALANCE-1,MAX_BALANCE]){
   const start={...initial(),day:12,cash,owned:[0,5,7,8,9]};
   const result=settleDay(start,12,score,start);
   assert.equal(result.credit,Math.min(reward,MAX_BALANCE-cash));
   assert.equal(result.capped,cash+reward>MAX_BALANCE);
   const saved=fromJSON(pack(result.data));
   assert.equal(saved.cash,cash+result.credit);assert.equal(saved.bestV2,0);
   const replay=settleDay(saved,12,score,start);
   assert.ok(replay.repeated);assert.equal(replay.credit,0);
   assert.equal(replay.data.cash,saved.cash);
  }
  const last=settleDay({...initial(),day:MAX_DAY,cash:17},MAX_DAY,score);
  assert.equal(last.credit,0);assert.equal(last.data.cash,17);
 }
});

test('restoring another wallet or an earlier inventory protects it from a pending special result',()=>{
 const before={...initial(),day:20,cash:500000};
 const start=[7,8,9].reduce((state,id)=>order(state,'kit',id),before);
 for(const other of [before,{...start,cash:start.cash+1},{...start,day:19}]){
  for(const score of [-20000,9000]){
   const result=settleDay(other,start.day,score,start);
   assert.equal(result.restored,true);
   assert.equal(result.credit,0);
   assert.equal(result.data,other);
  }
 }
});
