import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import {makeStartCounter} from '../src/play-start.mjs';

const origin='https://chameleonjp.com';
function makeEnv(url) {
  const store=new Map();
  return Object.assign(new EventTarget(),{location:new URL(url),crypto,store,
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
}
test('only the new game URL counts, including shared and bookmarked links',async()=>{
  for (const suffix of ['', 'index.html?lang=ja#start','play.html']) {
    const calls=[];
    const begin=makeStartCounter(makeEnv(origin+'/porch_pirate/'+suffix),
      async()=>({recordPlayStart:(...args)=>{calls.push(args);return true}}));
    await tick();
    assert.equal(calls.length,0);
    begin();begin();
    assert.deepEqual(calls.map(c=>c[0]),['porch_pirate','porch_pirate']);
    assert.notEqual(calls[0][1].id,calls[1][1].id);
    assert.deepEqual(Object.keys(calls[0][1]).sort(),['id','startedAt']);
  }
  let requests=0;
  for (const url of ['https://chameleonjp-lab.github.io/porch_pirate/',origin+'/porch_pirate/review/',
    'https://chameleonjp.com.example/porch_pirate/','http://localhost/porch_pirate/']) {
    const env=makeEnv(url);
    makeStartCounter(env,()=>requests++)();
    assert.equal(env.store.size,0);
  }
  await tick();assert.equal(requests,0);
});
test('a slow or failed module does not block a day or assign a second ID',async()=>{
  const env=makeEnv(origin+'/porch_pirate/');
  const calls=[];
  let attempts=0;
  const begin=makeStartCounter(env,async()=>{
    if (++attempts===1) throw new Error('offline');
    return {recordPlayStart:(...args)=>{calls.push(args);return true}};
  });
  begin();await tick();
  assert.equal(env.store.size,1);
  const {id,time,slug}=JSON.parse([...env.store.values()][0]);
  assert.ok(env.store.has('chameleonjp-lab:play-start:v1:'+id));
  env.dispatchEvent(new Event('online'));await tick();
  assert.deepEqual(calls,[[slug,{id,startedAt:time}]]);
});
test('negative handoff acknowledgement keeps the same start until recovery',async()=>{
 const env=makeEnv(origin+'/porch_pirate/'), calls=[];
 const start=makeStartCounter(env,async()=>({recordPlayStart:(slug,options)=>{
  calls.push({slug,...options});return calls.length>1;
 }}));
 await tick();start();await tick();
 assert.equal(calls.length,1);
 assert.equal(env.store.size,1);
 env.dispatchEvent(new Event('online'));await tick();
 env.dispatchEvent(new Event('online'));await tick();
 assert.equal(calls.length,2);assert.deepEqual(calls[1],calls[0]);
});

test('cold reopen hands the original IDB-only start to the durable collector once',async()=>{
  const journal=new Map(), attempted=[];
  const backup={
    async list(){return [...journal.values()]},
    async save(row){if(!journal.has(row.id))journal.set(row.id,row);return true},
    async remove(row){if(journal.get(row.id)===row)journal.delete(row.id)}
  };
  const before=Date.parse('2026-12-12T14:59:59.000Z');
  const after=before+2000;
  const fixed='ba667d93-b41a-4b17-8dbd-a2838608f513';
  const make=(time)=>Object.assign(makeEnv(origin+'/porch_pirate/'),{
    crypto:{randomUUID:()=>fixed}, Date:{now:()=>time},
    localStorage:{getItem(){throw Error('storage denied')},setItem(){throw Error('storage denied')}}
  });
  const first=make(before);
  makeStartCounter(first,async()=>{throw Error('shared module offline')},backup)();
  await tick();
  assert.deepEqual([...journal.values()],[{id:fixed,startedAt:before}]);

  const second=make(after);let ack=false;
  const send=()=>assert.fail('IDB-only receipt must use the durable handoff');
  send.durable=async (name,receipt)=>{attempted.push([name,receipt]);return ack};
  makeStartCounter(second,async()=>({recordPlayStart:send}),backup);
  await tick();
  assert.equal(journal.size,1);
  ack=true;
  second.dispatchEvent(new Event('online'));await tick();
  second.dispatchEvent(new Event('online'));await tick();
  assert.deepEqual(attempted,[
    ['porch_pirate',{id:fixed,startedAt:before}],
    ['porch_pirate',{id:fixed,startedAt:before}]
  ]);
  assert.equal(journal.size,0);
});

test('a new start during an in-flight durable handoff is not lost behind the older snapshot',async()=>{
  const journal=new Map(), handed=[];
  const backup={
    async list(){return [...journal.values()]},
    async save(row){journal.set(row.id,row);return true},
    async remove(row){if(journal.get(row.id)?.startedAt===row.startedAt)journal.delete(row.id)}
  };
  const env=makeEnv(origin+'/porch_pirate/');
  env.localStorage={getItem(){throw Error('storage denied')}};
  const base=Date.parse('2026-12-12T14:59:59Z');
  let clock=base;
  env.Date={now:()=>clock};
  let release;
  const delayed=new Promise(resolve=>{release=resolve});
  const send=()=>false;
  send.durable=async (name,row)=>{
    handed.push([name,row]);
    if(handed.length===1) await delayed;
    return true;
  };
  const start=makeStartCounter(env,async()=>({recordPlayStart:send}),backup);
  await tick();start();await tick();
  assert.equal(handed.length,1);
  const first=handed[0][1];
  clock+=2000;start();await tick();
  const second=[...journal.values()].find(row=>row.id!==first.id);
  assert.equal(second?.startedAt,base+2000);
  assert.deepEqual(handed,[['porch_pirate',first]]);
  release();await tick();await tick();
  assert.deepEqual(handed,[['porch_pirate',first],['porch_pirate',second]]);
  assert.equal(journal.size,0);
});

test('a start made while both stores are blocked reaches the recovered collector with its original time and id',async()=>{
 const env=makeEnv(origin+'/porch_pirate/'),calls=[];
 const id='6cd33333-4709-40e0-8194-269707890ed0';
 env.crypto={randomUUID:()=>id};
 let now=Date.parse('2026-12-12T14:59:59Z'),online=false;
 env.Date={now:()=>now};
 env.localStorage={getItem(){throw Error('denied')}};
 const backup={list:async()=>{throw Error('blocked')},save:async()=>false};
 const start=makeStartCounter(env,async()=>{
  if(!online)throw Error('offline');
  return {recordPlayStart:(slug,row)=>{calls.push([slug,row]);return true}};
 },backup);
 const original=now;
 start();await tick();
 assert.equal(calls.length,0);
 now+=2000;online=true;
 env.dispatchEvent(new Event('online'));await tick();
 env.dispatchEvent(new Event('pageshow'));await tick();
 assert.deepEqual(calls,[['porch_pirate',{id,startedAt:original}]]);
});

test('denied database and local storage getters never break recovery or duplicate the start',async()=>{
 const env=makeEnv(origin+'/porch_pirate/'),calls=[];
 for(const name of ['localStorage','indexedDB']){
  Object.defineProperty(env,name,{get(){throw new Error('storage access blocked')}});
 }
 let online=false;
 const begin=makeStartCounter(env,async()=>{
  if(!online)throw Error('offline');
  return {recordPlayStart:(_,row)=>{calls.push(row);return true}};
 });
 begin();await tick();
 online=true;env.dispatchEvent(new Event('online'));await tick();
 env.dispatchEvent(new Event('pageshow'));await tick();
 assert.equal(calls.length,1);
});
