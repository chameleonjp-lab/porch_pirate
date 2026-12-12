import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,lowSignal,daySpec,rank,nextGrade,preciseAim,TYPES,outcome} from '../src/game/core.mjs';
import {renderFanfare,musicRate} from '../src/audio/fanfare.mjs';
import {createGameAudio} from '../src/audio/game-audio.mjs';

test('new travel modes first arrive in the morning and stay in rotation',()=>{
 const first=new Map(),later=new Set();
 for(let n=1;n<=50;n++){
  const day=daySpec(n);
  assert.equal(day.myCar,n>=10);
  for(const e of day.events){
   const id=e.actors[0];
   if(!first.has(id))first.set(id,[n,e.period]);
   if(n>10)later.add(id);
   assert.equal(e.crew,TYPES[id].car);
   if(n<=3)assert.ok(['sprinter','cautious','scout','impostor'].includes(id));
   if(n<7)assert.notEqual(id,'motorbike');
   if(n<10)assert.ok(!e.crew);
  }
 }
 for(const [id,n] of [['scooter',4],['motorbike',7],['car_team',10]])assert.deepEqual(first.get(id),[n,'朝']);
 assert.deepEqual(first.get('boss'),[10,'夜']);
 assert.deepEqual(later,new Set(Object.keys(TYPES)));
});

test('next target and report agree exactly at all cutoffs',()=>{
 const levels=[['F',0],['C',1500],['B',2900],['A',4400],['S',6300]];
 for(const [i,[grade,min]] of levels.entries()){
  assert.equal(rank(min),grade);
  if(i){
   assert.equal(rank(min-1),levels[i-1][0]);
   assert.deepEqual(nextGrade(min-1),{rank:grade,min});
  }
  assert.equal(nextGrade(min)?.rank,levels[i+1]?.[0]);
 }
});

test('early, precise and late sprinter shots keep their respective multipliers',()=>{
 const end=actorAt('sprinter',0,3).end;
 for(const [t,mult] of [[2.56,.55],[6.5,1.32],[end-.001,1.12]]){
  const a=actorAt('sprinter',t,3,0,3),r=outcome(a,0,{seed:13});
  assert.equal(preciseAim(a),mult===1.32);assert.equal(lowSignal(a),mult===1.12);
  assert.deepEqual(r.bonuses.map(b=>b.x),[mult]);
  assert.equal(r.score,Math.max(0,Math.round(r.base*mult)-r.penalty));
 }
 assert.equal(outcome(actorAt('sprinter',end,3)).score,0);
});

test('both riders have one usable green interval for each route and signal level',()=>{
 for(const id of ['scooter','motorbike'])for(let antenna=0;antenna<5;antenna++)for(let route=0;route<5;route++){
  let prev=false,changes=0,count=0;
  const end=actorAt(id,0,antenna,0,route).end;
  for(let t=TYPES[id].grab;t<=end;t+=1/60){
   const green=preciseAim(actorAt(id,t,antenna,0,route));
   if(green&&!prev)changes++;
   if(green)count++;
   prev=green;
  }
  assert.equal(changes,1);assert.ok(count>=18);
 }
});

test('all five arrangements are distinct, audible and end without clipping',()=>{
 const intros=new Set();
 for(const grade of 'FCBAS'){
  const a=renderFanfare(grade);
  assert.ok(a.length>musicRate&&a.length<3*musicRate);
  assert.ok(a.every(x=>Math.abs(x)<=.73));
  assert.ok(a.reduce((v,x)=>v+x*x,0)/a.length>.005);
  assert.equal(Math.abs(a[0])+Math.abs(a.at(-1)),0);
  intros.add(a.slice(800,824).join());
 }
 assert.equal(intros.size,5);
});
test('a fanfare uses one stoppable buffer, is cached and respects mute and background',t=>{
 let buffers=0,starts=0,stops=0;
 const originals=['document','window','fetch'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
 t.after(()=>{for(const [k,d] of originals)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]});
 globalThis.document={hidden:false};
 globalThis.fetch=async()=>({ok:false});
 globalThis.window={AudioContext:class{
  state='running';
  createGain(){return {gain:{},connect(){}}}
  createBuffer(ch,length,hz){buffers++;return {getChannelData:()=>new Float32Array(length)}}
  createBufferSource(){return {start(){starts++},stop(){stops++;this.onended()},connect(){},disconnect(){}}}
 }};
 const audio=createGameAudio();
 assert.equal(audio.fanfare('B'),false);
 audio.enable(true);assert.ok(audio.fanfare('B'));audio.stop();
 assert.ok(audio.fanfare('B'));audio.enable(false);
 assert.equal(audio.fanfare('S'),false);
 audio.enable(true);document.hidden=true;
 assert.equal(audio.fanfare('A'),false);
 assert.deepEqual([buffers,starts,stops],[1,2,2]);
});
