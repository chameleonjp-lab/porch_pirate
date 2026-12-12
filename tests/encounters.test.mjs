import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initial,order,fromJSON,KITS,actorAt,daySpec,rank,outcome,pitCombo,cleanupCharge,TYPES,carTravel} from '../src/game/core.mjs';
import {pack,readableSave} from '../src/save/save-format.mjs';
import {settleDay} from '../src/save/progress.mjs';
import {dailyScore} from '../src/game/devil.mjs';
import {available,ghostTime,squadTime} from '../src/game/patrol.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {performanceFor,act,caption,burstInPit} from '../src/animation/performance.mjs';
import {makeSquad} from '../src/render/squad.mjs';
import {makeSpirit} from '../src/render/spirit.mjs';
import {pitDepth} from '../src/render/excavation.mjs';
import {achievement} from '../src/i18n/index.mjs';
import {photoTime} from '../src/ui/share.mjs';
import {shuffledTakes} from '../src/audio/reactions.mjs';
import {sceneSound,spokenLine,reactionSound} from '../src/audio/game-audio.mjs';
import {replies} from '../src/audio/replies.mjs';
const a=actorAt('sprinter',3.52,4,0,3,1);
const sample=(a,plan,t)=>act(samplePose(a),a,plan,t);
test('three sequential one-time purchases, exact balances, v7 and v8 round trip',()=>{
 let d={...initial(),cash:450000};
 assert.equal(order(d,'kit',8),d);assert.equal(order(d,'kit',9),d);
 for(const [k,cost,v] of [[6,50000,7],[7,120000,8],[8,130000,8],[9,150000,8]]){
  assert.equal(KITS[k].price,cost);assert.ok(available(d.owned,k));
  const poor={...d,cash:cost-1};assert.equal(order(poor,'kit',k),poor);
  const next=order(d,'kit',k);assert.equal(next.cash,d.cash-cost);assert.equal(order(next,'kit',k),next);
  const json=pack(next);assert.equal(JSON.parse(json)[0],v);assert.deepEqual(fromJSON(json),next);d=next;
 }
 assert.equal(d.cash,0);
 for(const k of [0,2,8,16,20,24,32])assert.equal(readableSave([8,1,100,200,0,0,0,k]),false);
});
test('cleanup equals 70 percent once, rounded to nearest 10 across the whole bill',()=>{
 assert.deepEqual([0,7,19,55,95,210,360,560,750,1880].map(cleanupCharge),[0,0,10,40,70,150,250,390,530,1320]);
 const fees={mycar:[55,560],passer:[95,750],wall:[19,360],yard:[7,210]};
 const cells=arr=>new Set((arr??[]).map(q=>q.u!=null?[Math.floor(q.u*28),Math.floor(q.v*36)].join('/'):[q.x,q.y,q.z].map(n=>Math.floor(n*6)).join('/'))).size;
 for(const kit of [0,1,3])for(let seed=0;seed<12;seed++){
  const r=outcome(a,kit,{seed,level:5},{myCar:true}),g=r.spray.groups;
  const old=Object.entries(fees).reduce((s,[k,[rate,cap]])=>s+Math.min(cap,rate*cells(k==='wall'?[...g.deck??[],...g.wall??[]]:g[k])),0);
  assert.equal(r.penalty,10*Math.round(.07*old));assert.equal(r.penalty,r.parts.reduce((s,p)=>s-Math.min(0,p.value),0));
  assert.ok(r.parts.every(p=>p.value>=0||p.value%10===0));
 }
});
test('no cleanup for smoke and shock, score and credit order, curse overrides even pit and positive scores',()=>{
 const [love,bike,cars,curse]=[6,7,8,9].map(k=>outcome(a,k));
 for(const result of [bike,cars])assert.equal(result.penalty,0);
 assert.ok(love.score<bike.score&&bike.score<cars.score);
 for(const r of [bike,cars])assert.equal(settleDay(initial(),1,r.score).credit,r.score);
 assert.equal(dailyScore([bike,cars,curse]),-20000);assert.equal(rank(-20000),'-SSS');
 assert.match(achievement('-SSS'),/人を呪わば穴2つ/);
 const pit=outcome(actorAt('sprinter',4.32,4,0,3),4);
 assert.equal(pitCombo(pit,curse).score,-20000);assert.equal(pitCombo(pit,cars).penalty,0);
 assert.equal(pitDepth(9),2);assert.equal(pitDepth(500),2);
});
test('porches and cast debut on schedule; every exit continues laterally on street',()=>{
 const places=new Set();
 for(let n=1;n<95;n++){
  const day=daySpec(n);assert.equal(day.location,daySpec(n).location);
  if(n<15)assert.ok(day.location<4);else places.add(day.location);
  for(const [age,id] of [[12,'cruiser'],[15,'runner'],[20,'duo']]){
   if(n<=age)assert.equal(day.events.some(e=>e.actors[0]===id),n===age);
  }
 }
 assert.equal(places.size,7);
 for(const [id,b] of Object.entries(TYPES)){
  const [q,r]=[1,2].map(extra=>actorAt(id,b.dur+extra,4,0,3));
  if(b.car){assert.ok(carTravel(r)>carTravel(q)+1);continue}
  const [x,,z]=samplePose(q).hips,[x2,,z2]=samplePose(r).hips;
  assert.ok(Math.abs(x-x2)>1&&Math.abs(z-z2)<.12,id);
 }
});
test('all six previous outdoor acting styles receive ten unique retorts each',()=>{
 const lines=new Set();
 for(let i=20;i<80;i++){
  const p=performanceFor(a,{kit:0,take:i});lines.add(p.text);
  assert.match(p.customVoice,/^cue-extra-m/);
 }
 assert.equal(lines.size,60);assert.equal(new Set(Array.from({length:80},shuffledTakes(Math.random,80))).size,80);
});
test('two isolated subtitle decks, masculine and feminine scene audio, no speech over the scream',()=>{
 for(const k of [7,8,9])for(const [id,sex] of [['sprinter','m'],['cautious','f']]){
  const actor=actorAt(id,3.51,4,0,2),one=new Set(),two=new Set();
  for(let i=0;i<10;i++){
   const plan=performanceFor(actor,{kit:k});one.add(caption(plan,.63));two.add(caption(plan,plan.delay+.17));
   const log=[],sound={play:(name,opt)=>log.push({name,...opt})};reactionSound(sound,plan,{},id);
   const file='scene-'+k+'-'+sex;assert.equal(log[0].name,file);assert.ok(log.every(v=>!v.name.startsWith('cue-')));
   spokenLine(sound,plan,{},id);assert.equal(log.at(-1).name,plan.words.last.file);
   for(const v of log){
    const data=readFileSync(new URL('../assets/sound/'+v.name+'.wav',import.meta.url));
    if(v.name===file){assert.equal(data.length,44+48000*[3,1,5][k-7]);assert.equal(plan.words.first.mouth.length,[60,20,100][k-7])}
   }
   log.length=0;sceneSound(sound,plan,{},.65);assert.ok(log[0].offset>0&&log[0].offset<.65);
  }
  assert.equal(one.size,10);assert.equal(two.size,10);assert.equal(new Set([...one,...two]).size,20);
 }
 assert.equal(new Set(Object.values(replies).flat().map(row=>row[0])).size,70);
});
test('surrender, wake, escort, and spirit attached behind the escapee',()=>{
 for(const cue of [squadTime,ghostTime])assert.equal(cue.wake-cue.fall,3);
 for(const k of [7,8,9]){
  const plan=performanceFor(a,{kit:k}),pose=t=>sample(a,plan,t);
  const shot=pose(photoTime(plan));assert.ok(shot.dispatch);assert.equal(shot.parcel.visible,false);
  if(k===7||k===8){assert.ok(shot.prone>.99);assert.ok(shot.head[1]<.31)}
  if(k===8){
   const fx=makeSquad(),team=new Set();fx.update(shot,10.38,false,i=>team.add(i));
   assert.equal(team.size,4);assert.equal(fx.root.children.filter(c=>c.isGroup&&c.visible).length,2);
   assert.ok(pose(.65).shock>.9);assert.ok(pose(4.43).expression.blink>.96);assert.ok(!pose(13.66).boarded);assert.ok(pose(squadTime.boarded+.1).boarded);
  }
  if(k===9){
   const ghost=makeSpirit();
   for(const t of [9.7,10.6,11.8,13.9]){
    const q=pose(t);ghost.update(q,t,false);
    const [x,,z]=q.hips,b=ghost.root.position;
    assert.ok((b.x-x)*Math.sin(q.yaw)+(b.z-z)*Math.cos(q.yaw)<-.42);
   }
  }
 }
});
test('pit follow-up and all cast variants stay finite from blast to exit',()=>{
 for(const [id,b] of Object.entries(TYPES)){
  for(const k of [7,8,9])for(const at of [b.grab+.15,b.dur-.5]){
   const actor=actorAt(id,at,4,0,3),plan=performanceFor(actor,{kit:k});
   for(const t of [.12,.69,2,photoTime(plan),plan.duration-.03]){
    const p=sample(actor,plan,t);
    for(const v of [p.hips,p.head,...p.hands,...p.feet])assert.ok(v.every(Number.isFinite),id+' '+k+' '+t);
   }
  }
 }
 for(const kit of [7,8,9]){
  const actor=actorAt('sprinter',4.32,4,0,3,9),pit=performanceFor(actor,{kit:4,take:6});
  const plan=burstInPit(pit,kit,1.49);
  assert.equal(plan.said,false);assert.equal(plan.delay,1.49+plan.words.second);
  assert.ok(sample(actor,plan,photoTime(plan)).dispatch);
 }
});
test('each current reaction resolves only to an existing non-silent local take',()=>{
 for(const id of ['sprinter','cautious']){
  const actor=actorAt(id,3.5,4,0,3);
  for(let take=0;take<80;take++){
   const sounds=[],sound={play:name=>sounds.push(name)};
   const line=performanceFor(actor,{kit:0,take});reactionSound(sound,line,{},id);spokenLine(sound,line,{},id);
   const data=readFileSync(new URL('../assets/sound/'+sounds.at(-1)+'.wav',import.meta.url));
   assert.equal(Math.ceil((data.length-44)/2400),line.mouth.length);
   assert.ok(/[6-9]/.test(line.mouth));
  }
 }
});

test('every reachable loadout survives a reload and a concurrent garage purchase',async()=>{
 const {sameRun}=await import('../src/save/progress.mjs');
 const start={...initial(),day:20,cash:1000000,bestV2:12345,best:456,load:9,antenna:4,decoy:2,guide:true};
 for(const pit of [true,false]){
  const seen=new Set();
  for(let mask=0;mask<256;mask++){
   let d=pit?order(start,'pit',0):start;
   for(const [i,id] of [1,2,3,5,6,7,8,9].entries())if(mask&(1<<i))d=order(d,'kit',id);
   const stored=pack(d);
   assert.ok(readableSave(JSON.parse(stored)));
   const copy=fromJSON(stored);
   assert.deepEqual(copy,d);
   assert.ok(sameRun(start,copy));
   assert.ok(!sameRun(start,{...copy,cash:copy.cash+1}));
   seen.add(stored);
  }
  assert.equal(seen.size,128);
 }
});
