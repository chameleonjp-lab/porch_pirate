import test from 'node:test';
import assert from 'node:assert/strict';
import {fromJSON,initial,order} from '../src/game/core.mjs';
import {DEVIL_SCORE} from '../src/game/devil.mjs';
import {GHOST_SCORE} from '../src/game/patrol.mjs';
import {pack,readableSave} from '../src/save/save-format.mjs';
import {progressStore,sameRun,settleDay} from '../src/save/progress.mjs';

test('wallet crosses one billion with a full payout, then another tab can purchase and settle once',()=>{
 for(const cash of [999_999_999,1_000_000_000,2_147_483_647,4_294_967_295]){
  for(const score of [3333,DEVIL_SCORE,GHOST_SCORE]){
   let raw=pack({...initial(),day:12,cash,bestV2:4321,owned:[0,5,7,8,9]});
   const storage={getItem:()=>raw,setItem:(_,s)=>raw=s};
   const open=()=>progressStore(()=>storage);
   const first=open(),second=open(),start=first.read();
   assert.equal(start.cash,cash);
   const purchase=second.update(d=>order(d,'antenna',1));
   assert.ok(sameRun(start,purchase));
   const end=first.update(d=>{
    const payout=settleDay(d,12,score,start);
    assert.equal(payout.credit,Math.abs(score));
    return payout.data;
   });
   assert.equal(end.cash,cash-1300+Math.abs(score));
   assert.equal(end.bestV2,4321);
   assert.equal(end.day,13);
   assert.deepEqual(open().read(),end);
   second.update(d=>{
    const retry=settleDay(d,12,score,purchase);
    assert.equal(retry.credit,0);
    assert.equal(retry.repeated,true);
    return retry.data;
   });
   assert.deepEqual(open().read(),end);
   const changed=second.update(d=>order(d,'kit',1));
   assert.equal(changed.cash,end.cash-1250);
   assert.deepEqual(open().read(),changed);
  }
 }
});

test('old coin conversions and all compact wallet layouts retain their full balance',()=>{
 for(const v of [1,2,3]){
  const save={v,cash:v<3?500_000_000:5_000_000_000,owned:[0,1,1,2,3,4]};
  if(v===3)save.owned.pop();
  assert.ok(readableSave(save));
  const d=fromJSON(JSON.stringify(save));
  assert.equal(d.cash,5_000_000_000+(v===1?31_000:0));
  assert.deepEqual(fromJSON(pack(d)),d);
 }
 for(const owned of [[0],[0,1],[0,5],[0,6],[0,7,8,9]]){
  const d={...initial(),day:18,cash:5_000_000_000,owned,best:123,bestV2:456};
  if(owned.includes(1)){d.colorMask=3;d.paint=2}
  assert.deepEqual(fromJSON(pack(d)),d);
 }
});

test('unsafe or damaged wallets cannot overwrite local progress, and score limits are independent',()=>{
 for(const bad of [-1,1.5,'7000000000',Number.MAX_SAFE_INTEGER+1]){
  for(const record of [[4,1,bad,0,0],{v:3,cash:bad}]){
   assert.equal(readableSave(record),false);
   const store=progressStore(()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('damaged wallet overwritten')}));
   store.update(d=>({...d,sound:false}));assert.ok(store.warning);
  }
 }
 assert.equal(readableSave({v:1,cash:Number.MAX_SAFE_INTEGER}),false);
 assert.equal(readableSave([4,10,1_000_000_001,1_000_000_001,0]),false);
 const d={...initial(),cash:Number.MAX_SAFE_INTEGER-1};
 const payout=settleDay(d,1,5000);
 assert.ok(Number.isSafeInteger(payout.data.cash));
 assert.equal(payout.credit,payout.data.cash-d.cash);
 assert.deepEqual(fromJSON(pack(payout.data)),payout.data);
});
