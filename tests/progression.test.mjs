import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,daySpec,ANTENNA,LOAD_COST,initial,order,outcome,rangeFor,loadBonus,fromJSON} from '../src/game/core.mjs';
import {actorsAt,impactContext} from '../src/game/play-rules.mjs';
import {chargedCount,popTimes,popTrack} from '../src/game/paint-contact.mjs';
import {performanceFor,act,burstInPit} from '../src/animation/performance.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {excavation,pitDepth,windowStart,windowEnd,canBurst} from '../src/render/excavation.mjs';
import {reactionSound,repeatImpact} from '../src/audio/game-audio.mjs';
import {pack} from '../src/save/save-format.mjs';

test('days and payloads never extend the signal or grant equipment levels',()=>{
 const e=daySpec(10).events[0];
 for(const day of [1,2,5,9,37,100000])for(let antenna=0;antenna<5;antenna++){
  const [a]=actorsAt(e,e.delay+8,day,0,antenna);
  assert.equal(a.load,1);
  assert.equal(a.limit,[5.5,7,8.5,10.2,12.7][antenna]);
  assert.equal(a.active,antenna>=3);
  assert.equal(actorsAt(e,e.delay+8,day,0,antenna,0,9)[0].limit,a.limit);
 }
 assert.equal(rangeFor(1),5.5);
 assert.equal(outcome(actorAt('car_team',8),2).score,0);
});

test('pay the listed upgrade prices in sequence and preserve every purchase on reload',()=>{
 for(const [kind,prices,start] of [['antenna',ANTENNA,1],['load',LOAD_COST,2]]){
  let d={...initial(),cash:prices.reduce((sum,p)=>sum+p,0)};
  for(let i=start;i<prices.length;i++){
   assert.ok(prices[i]>prices[i-1]);
   const poor={...d,cash:prices[i]-1};
   assert.equal(order(poor,kind,i),poor);
   const next=fromJSON(pack(order(d,kind,i)));
   assert.equal(next[kind],i);
   assert.equal(next.cash,d.cash-prices[i]);
   assert.equal(order(next,kind,i),next);
   d=next;
  }
  assert.equal(d.cash,0);
 }
 assert.equal(LOAD_COST[2],3200);
 assert.deepEqual(ANTENNA,[0,1300,2400,4200,6600]);
});

test('all nine levels boost actual effects, not the distance or cleanup',()=>{
 const day=daySpec(1),e=day.events[0];
 for(let kit=0;kit<=4;kit++){
  let previous=0,starter=0;
  for(let load=1;load<=9;load++){
   const [a]=actorsAt(e,e.delay+4.28,1,0,0,0,load);
   const plan=performanceFor(a,{kit},0,'shout');
   const r=outcome(a,kit,{...impactContext(a,0,e,a.local+e.delay,day,kit,plan),seed:11},day);
   const size=r.spray.particles.length;
   assert.equal(size,chargedCount(kit,load)*(kit===3?2:1));
   assert.ok(size>previous);previous=size;
   const effect=r.parts.filter(p=>p.value>0&&!['timing','upgrade'].includes(p.key)).reduce((s,p)=>s+p.value,0);
   assert.ok(effect>0);
   assert.equal(loadBonus(load),12*(load-1));
   assert.equal(r.parts.find(p=>p.key==='upgrade')?.value??0,Math.round(effect*12*(load-1)/100));
   const mult=r.bonuses.reduce((x,b)=>x*b.x,1);
   assert.equal(r.score,Math.max(0,Math.round(r.base*mult)-r.penalty));
   if(load===1)starter=r.score;
   if(load===9)assert.ok(r.score>starter,'kit '+kit+' should reward the same shot');
  }
 }
});

test('the pit floor, body, release and follow-up window share the upgraded depth',()=>{
 const mesh=excavation(),shell=mesh.hole.children.find(o=>o.material.vertexColors);
 shell.geometry.computeBoundingBox();
 let lastSpan=0;
 for(let load=1;load<=9;load++){
  const a=actorAt('sprinter',4.32,0,0,3,load);
  const pit=outcome(a,4,{seed:33});
  const line=performanceFor(a,{kit:4,pitCenter:pit.spray.at},0,'shout');
  const depth=pitDepth(load);
  mesh.update(line.pitCenter,1.3,line.duration,line.depth);
  assert.ok(Math.abs(shell.geometry.boundingBox.min.y*shell.scale.y+depth)<1e-6);
  assert.equal(act(samplePose(a),a,line,1.3).sink,depth);
  assert.equal(pit.spray.depth,depth);
  const start=windowStart(line),end=windowEnd(line);
  assert.ok(end-start>lastSpan);lastSpan=end-start;
  assert.ok(!canBurst(line,start-.001)&&canBurst(line,start)&&!canBurst(line,end));
  const follow=burstInPit(line,0,1.3);
  assert.equal(follow.depth,depth);
  assert.equal(act(samplePose(a),a,follow,1.3).sink,depth);
  assert.ok(!canBurst(follow,1.4));
 }
 assert.equal(pitDepth(1),.96);assert.equal(pitDepth(9),2);
});

test('each new pop has matching confetti and sound, including a follow-up',()=>{
 for(const load of [1,2,5,9]){
  const a=actorAt('sprinter',4.32,0,0,3,load);
  const line=performanceFor(a,{kit:2,take:2});
  const particles=outcome(a,2,{seed:23}).spray.particles;
  const times=popTimes(load);
  assert.equal(times.length,8+2*(load-1));
  for(const t of times)assert.ok(particles.some(f=>f.start>=t&&f.start<t+.023));
  for(const follow of [false,true]){
   const sounds=[],audio={play:(name,params)=>{if(name==='pops')sounds.push(params)}};
   if(follow)repeatImpact(audio,burstInPit(performanceFor(a,{kit:4}),2,1.5),{});
   else reactionSound(audio,line,{},a.id);
   assert.equal(sounds.length,1+times.length-popTrack.length);
   for(const [i,s] of sounds.slice(1).entries()){
    assert.ok(Math.abs(s.delay+popTrack.at(-1)-s.offset-times[i+popTrack.length])<1e-6);
   }
  }
 }
});
