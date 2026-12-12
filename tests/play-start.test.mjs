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
