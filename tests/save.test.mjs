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

test('a previous tab cannot spend or overwrite a restored earlier day',()=>{
 for(const score of [9300,-10000]){
  let raw='[4,13,730,533,0]';
  const store=progressStore(()=>({getItem:()=>raw,setItem:()=>assert.fail('restored save overwritten')}));
  assert.equal(store.read().day,13);
  raw='[4,2,8900,333,64]';
  store.update(d=>{
   const result=settleDay(d,13,score);
   assert.equal(result.credit,0);assert.equal(result.restored,true);
   return result.data;
  });
  assert.equal(store.read().cash,8900);
  assert.equal(store.read().bestV2,333);
  assert.equal(store.read().day,2);
 }
});
test('out of bounds old records stay recoverable even after a preference change',()=>{
 for(const data of [{day:0},{day:100001},{load:99},{cash:-1},{bestV2:1e9+1},
  {antenna:-1},{decoy:3},{owned:[0,4]},{owned:[0,5],day:11},{owned:[-1]},
  {paint:3,colorMask:1},{paint:0,colorMask:128},{paint:1}]){
  const raw=JSON.stringify({v:3,...data});
  const store=progressStore(()=>({getItem:()=>raw,setItem:()=>assert.fail('replaced malformed legacy record')}));
  store.update(d=>({...d,sound:false}));
  assert.match(store.warning,/元の記録を保護/);
 }
});
test('at the day limit, replays can improve the best but do not repeatedly pay or drain the balance',()=>{
 const day=100000,prev=settleDay({...initial(),day:day-1},day-1,250).data;
 const first=settleDay(prev,day,500),second=settleDay(fromJSON(pack(first.data)),day,-10000);
 assert.ok(first.atLimit&&second.atLimit);
 assert.equal(second.data.day,day);assert.equal(second.data.cash,250);
 assert.equal(second.data.bestV2,500);
});

test('keep legitimate same-day upgrades but never charge a replacement save',()=>{
 const start={...initial(),day:12,cash:12000,load:4,antenna:1,pit:true,guide:true,zoom:true,decoy:1,owned:[0,5],colorMask:3};
 for(const change of [{load:3},{antenna:0},{decoy:0},{pit:false},{guide:false},{zoom:false},
  {owned:[0]},{colorMask:1},{cash:2500}]){
  const restored={...start,...change};
  const result=settleDay(restored,12,-10000,start);
  assert.equal(result.restored,true,JSON.stringify(change));assert.equal(result.data,restored);
 }
 const bought=order(start,'kit',1);
 const result=settleDay({...bought,paint:2,sound:false},12,1700,start);
 assert.equal(result.data.cash,12450);
 assert.equal(result.data.day,13);assert.equal(result.data.paint,2);
 assert.deepEqual(result.data.owned,[0,1,5]);
});

test('a later restored record without the starting equipment must not inherit the stale best',()=>{
 const start={...initial(),day:12,cash:9000,owned:[0,1,3],load:3,pit:true,colorMask:2};
 const other={...initial(),day:16,cash:8800,bestV2:250};
 const blocked=settleDay(other,12,6700,start);
 assert.equal(blocked.data,other);
 assert.equal(blocked.restored,true);
 // A real second finish in another tab may raise the best, without extra credit.
 const finished=settleDay(start,12,250,start).data;
 const again=settleDay(order(finished,'kit',2),12,6700,start);
 assert.equal(again.credit,0);assert.equal(again.data.bestV2,6700);
 assert.equal(again.data.cash,7550);assert.ok(again.repeated);
});

test('all compact wallets carry a full award across one billion, including purchases and reopens',()=>{
 for(const changes of [{},{colorMask:1,paint:1},{owned:[0,5]},{owned:[0,6]},{owned:[0,5,6,7,8,9]}]){
  const start={...initial(),...changes,day:21,cash:999_999_999};
  let raw=pack(start);
  const storage=()=>({getItem:()=>raw,setItem:(_,v)=>raw=v});
  for(const [day,score] of [[21,3456],[22,-10000],[23,-20000]]){
   const game=progressStore(storage),before=game.read();
   assert.equal(before.day,day);
   game.update(d=>settleDay(d,day,score,before).data);
   const saved=progressStore(storage).read();
   assert.equal(saved.cash,before.cash+Math.abs(score));
   assert.deepEqual(saved.owned,start.owned);
   assert.equal(settleDay(saved,day,score,before).credit,0);
  }
  progressStore(storage).update(d=>order(d,'antenna',1));
  assert.equal(progressStore(storage).read().cash,1_000_032_155);
 }
 assert.equal(fromJSON(JSON.stringify({v:2,cash:200_000_001})).cash,2_000_000_010);
});
test('pending progress retries only against the saved record it originally read',()=>{
 for(const conflict of [false,true]){
  let raw='[4,10,1500,0,0]',full=true,writes=0;
  const store=progressStore(()=>({getItem:()=>raw,setItem:(_,v)=>{if(full)throw Error('full');writes++;raw=v}}));
  store.update(d=>settleDay(d,10,3100).data);
  assert.ok(store.warning);full=false;
  if(conflict)raw='[4,40,200,0,0]';
  store.retry();store.retry();
  assert.equal(writes,conflict?0:1);
  assert.equal(raw,conflict?'[4,40,200,0,0]':'[4,11,4600,3100,0]');
  assert.equal(!!store.warning,conflict);
 }
});

test('the first offline day can recover to an empty store, never across another observed record',()=>{
 for(const prior of [undefined,null,'bad','[4,12,999,31,0]','{"v":999}']){
  let blocked=true,raw=null,writes=0;
  const store=progressStore(()=>({
   getItem(){if(blocked)throw Error('blocked');return raw},
   setItem(_,s){writes++;raw=s}
  }));
  store.update(d=>settleDay(d,1,1450).data);
  assert.ok(store.warning);
  blocked=false;
  if(prior!==undefined){
   raw=prior;store.retry();
   if(prior!==null){assert.equal(raw,prior);assert.equal(writes,0);raw=null}
  }
  store.retry();store.retry();
  assert.equal(store.read().cash,1450);
  if(prior==null){
   assert.equal(fromJSON(raw).cash,1450);
   assert.equal(fromJSON(raw).day,2);assert.equal(writes,1);assert.equal(store.warning,'');
  }else{
   assert.equal(writes,0);assert.equal(raw,null);assert.ok(store.warning);
  }
 }
});
