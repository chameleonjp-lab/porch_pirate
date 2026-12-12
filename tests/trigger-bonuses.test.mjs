import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,canPit,kitIds,outcome,pitCombo,PIT,TYPES} from '../src/game/core.mjs';
import {vehicleState} from '../src/render/scene.mjs';
import {GHOST,GHOST_SCORE} from '../src/game/patrol.mjs';
import {DEVIL,DEVIL_SCORE} from '../src/game/devil.mjs';

const low='電波の残りが10%未満',door='車のドアが閉じた後';
const rates=(r,label)=>r.bonuses.filter(b=>b.label===label).map(b=>b.x);

test('the visible signal alone sets the 1–9% window, with no penalty in its final 5%',()=>{
 const a=actorAt('sprinter',4.63);
 for(const signal of [11,10,9,6,5,1]){
  const r=outcome({...a,signal},2);
  assert.deepEqual(r.bonuses,signal<10?[{label:low,x:1.12}]:[]);
  assert.equal(r.score,Math.round(r.base*(signal<10?1.12:1)));
 }
 const expired=actorAt('sprinter',a.end);
 assert.equal(expired.signal,0);
 assert.equal(outcome(expired,2).score,0);
 assert.deepEqual(outcome(expired,2).bonuses,[]);
 const early=outcome(actorAt('cautious',3.1),0,{seed:17});
 assert.ok(early.spray.groups.face?.length);
 assert.deepEqual(early.bonuses,[{label:'早押し',x:.55}]);
});

test('all regular traps qualify on activation, even with no face contact',()=>{
 const a=actorAt('sprinter',4.63);
 assert.ok(a.signal>0&&a.signal<10&&canPit(a));
 for(const kit of [...kitIds,PIT]){
  const r=outcome(a,kit,{seed:3});
  if(kit===GHOST||kit===DEVIL){
   assert.deepEqual(r.bonuses,[]);
   assert.equal(r.score,kit===GHOST?GHOST_SCORE:DEVIL_SCORE);
  }else assert.deepEqual(rates(r,low),[1.12]);
 }
 const pit=outcome(a,PIT),box=outcome(a,2),combined=pitCombo(pit,box);
 assert.deepEqual(rates(combined,low),[1.12]);
 assert.equal(combined.score,Math.round(pit.base*1.12)+335+450);
 assert.equal(pitCombo(combined,box),combined);
});

test('door bonus follows the rendered rear door and stacks with low signal once',()=>{
 for(const id of ['car_team','boss','duo'])for(const level of [3,4]){
  const close=TYPES[id].dur-.98;
  for(const dt of [-.01,0,.01]){
   const a=actorAt(id,close+dt,level),r=outcome(a,2);
   assert.ok(a.active&&a.inCar);
   assert.equal(vehicleState(a).opening<1e-10,dt>=0);
   assert.deepEqual(rates(r,door),dt>=0?[1.15]:[]);
   assert.deepEqual(rates(r,low),level===3?[1.12]:[]);
   assert.equal(r.score,Math.round(r.base*(dt>=0?115:100)*(level===3?112:100)/10000));
  }
 }
});

test('every route and antenna has at least one playable frame under 10%',()=>{
 for(const id of Object.keys(TYPES))for(let route=0;route<5;route++)for(let antenna=0;antenna<5;antenna++){
  const end=actorAt(id,0,antenna,0,route).end;
  const a=actorAt(id,end-1/60,antenna,0,route);
  assert.ok(a.active&&a.signal>0&&a.signal<10,id+'/'+route+'/'+antenna);
  assert.deepEqual(rates(outcome(a,2),low),[1.12]);
 }
});

test('only the top label rewards the box, never the fall, the flat 450 or cleanup',()=>{
 for(const [label,x] of [[0,1],[1,1.06],[2,1.12]]){
  const a=actorAt('sprinter',4.63,0,label);
  const pit=outcome(a,PIT),box=outcome(a,2),both=pitCombo(pit,box);
  assert.deepEqual(pit.bonuses,[{label:low,x:1.12}]);
  for(const r of [box,both])assert.deepEqual(r.bonuses.filter(b=>b.delivery).map(b=>b.x),label?[x]:[]);
  assert.equal(box.score,Math.round(box.base*x*1.12));
  assert.equal(both.score,pit.score+Math.round(335*x)+450);
  const early=outcome(actorAt('sprinter',2.56,0,label),0,{seed:11});
  assert.ok(early.penalty>0);
  assert.equal(early.score,Math.max(0,Math.round(early.base*(.55*x))-early.penalty));
 }
});

test('half points from the 15% door bonus round upward, even with a binary float just below .5',()=>{
 const r=outcome(actorAt('car_team',7.58,4),2);
 assert.equal(r.base,890);
 assert.equal(r.score,1024);
});

test('every language maps the new signal, closed door and purchased label in report order',async()=>{
 const {languages,setLanguage,resultLabel,fmt,n}=await import('../src/i18n/index.mjs');
 try{
  for(const [code,,pack] of languages){
   setLanguage(code);
   const r=outcome(actorAt('car_team',7.58,3,2),2);
   assert.deepEqual(r.bonuses.map(b=>resultLabel(b.label)),[pack.events[4],pack.decoys[1],pack.events[5]],code);
   assert.ok(pack.events[5].includes('10'),code);
   assert.ok(fmt(pack.bothApply,{n:n(28.8)}).includes(n(28.8)),code);
   for(const x of [6,12])assert.ok(fmt(pack.decoyInfo,{n:x}).includes(String(x)));
   assert.equal(r.score,Math.round(r.base*115*112*112/1000000));
  }
 }finally{setLanguage('ja')}
});
