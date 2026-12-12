import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,order,fromJSON} from '../src/game/core.mjs';
import {pack} from '../src/save/save-format.mjs';
import {progressStore,settleDay} from '../src/save/progress.mjs';

test('one bounded record for all 17,280 combinations, including retained legacy best',()=>{
 let checked=0;
 for(let flags=0;flags<128;flags++)for(let load=1;load<=9;load++)for(let antenna=0;antenna<5;antenna++)for(let decoy=0;decoy<3;decoy++){
  const d={...initial(),day:100000,cash:1e9,bestV2:1e9,best:1e9,
   owned:[0,...[1,2,3].filter(i=>flags&(1<<(i-1)))],pit:!!(flags&8),guide:!!(flags&16),zoom:!!(flags&32),sound:!(flags&64),load,antenna,decoy};
  const record=pack(d);
  assert.ok(record.length<=50);
  assert.deepEqual(fromJSON(record),d);
  checked++;
 }
 assert.equal(checked,17280);
 assert.equal(pack(initial()),'[4,1,0,0,0]');
});
test('no history, names, unused fields, repeated writes or additional storage keys',()=>{
 let raw=null,writes=0;const keys=new Set();
 const storage={getItem:key=>{keys.add(key);return raw},setItem:(key,val)=>{keys.add(key);writes++;raw=val}};
 const game=progressStore(()=>storage);
 for(let i=0;i<100;i++)game.read();
 assert.equal(writes,0);
 assert.equal(pack({...initial(),events:[{data:'private'}],history:'extra',images:[1,2,3]}),pack(initial()));
 for(let day=1;day<=1000;day++){
  game.update(d=>settleDay(d,day,3701).data);
  game.update(d=>({...d}));
  game.update(d=>order(d,'kit',0));
 }
 assert.equal(writes,1000);assert.equal(keys.size,1);
 assert.equal(raw,'[4,1001,3701000,3701,0]');
 assert.equal(progressStore(()=>storage).read().cash,3701000);
});
test('legacy data converts on the next change and can be reloaded without duplicate credits',()=>{
 for(const v of [1,2,3]){
  let raw=JSON.stringify({...initial(),v,day:6,cash:2345,owned:[0,1,2,3],load:3,antenna:2,decoy:1,best:985,bestV2:3234,guide:true});
  const before=fromJSON(raw),old=raw;
  const storage={getItem:()=>raw,setItem:(_,s)=>raw=s};
  const game=progressStore(()=>storage);
  assert.deepEqual(game.read(),before);assert.equal(raw,old);
  const next=game.update(d=>({...d,sound:false}));
  assert.equal(next.cash,before.cash);assert.ok(raw.length<old.length/3);
  assert.deepEqual(progressStore(()=>storage).read(),next);
 }
});
test('invalid records do not grant upgrades and future formats are left untouched',()=>{
 for(const bad of ['[4,1,0,0,17280]','[4,1,1,-1,45]','[4,3,0,0,1.4]','[4,1,1,1]','[4,0,1,2,127]','[4,5,1,2,0,0,1]','[4,4,"999",1,2]']){
  assert.deepEqual(fromJSON(bad),initial());
 }
 const future='[5,5,9000,502,22]';
 const game=progressStore(()=>({getItem:()=>future,setItem:()=>assert.fail('future save overwritten')}));
 game.update(d=>({...d,sound:false}));assert.ok(game.warning);
});

test('a sound change or daily payout cannot overwrite an unreadable balance or inventory',()=>{
 for(const raw of ['[4,12,9200,123,','[4,12,9200,123,17280]','null','{}','',
  '{"v":3,"day":12,"cash":"9200"}','{"v":3,"day":12,"cash":9200,"owned":{}}']){
  let writes=0;
  const store=progressStore(()=>({getItem:()=>raw,setItem:()=>writes++}));
  assert.deepEqual(store.read(),initial());
  assert.match(store.warning,/保存されません/);
  store.update(prev=>({...prev,sound:false}));
  store.update(prev=>settleDay(prev,1,1234).data);
  assert.equal(writes,0,raw);
  assert.equal(store.read().cash,1234);assert.equal(store.read().sound,false);
  assert.match(store.warning,/元の記録を保護/);
 }
});
test('bad data from another tab does not discard the last good state and a repair can be read',()=>{
 const good=pack({...initial(),day:12,cash:9200,owned:[0,1]});
 let raw=good;
 const store=progressStore(()=>({getItem:()=>raw,setItem:(k,v)=>raw=v}));
 const saved=store.read();
 raw=good.slice(0,-2);
 assert.equal(store.read(),saved);assert.ok(store.warning);
 raw=good;assert.equal(store.read().cash,9200);assert.equal(store.warning,'');
 store.update(prev=>({...prev,sound:false}));
 assert.deepEqual(fromJSON(raw),{...saved,sound:false});
});
