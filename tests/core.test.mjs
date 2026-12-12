import assert from 'node:assert/strict';
import test from 'node:test';
import {actorAt,daySpec,outcome,rank,initial,order,fromJSON} from '../src/game/core.mjs';
test('crowded and endless schedule',()=>{assert.equal(daySpec(1).events.length,3);assert.equal(daySpec(7).events[1].actors.length,1);assert.equal(daySpec(7).events[1].crew,false);assert.equal(daySpec(10).events.at(-1).actors[0],'boss');assert.ok(daySpec(15).events.some(e=>e.actors[0]==='boss'));});
test('repeated splashes on the same front patch count once',()=>{
 const r=outcome(actorAt('sprinter',4.12),3,{seed:29});
 const hits=r.spray.groups.body;
 const cells=new Set(hits.map(m=>Math.floor(m.u*28)+'/'+Math.floor(m.v*36)));
 const body=r.parts.find(p=>p.key==='body');
 assert.equal(body.cells,cells.size);assert.ok(cells.size<hits.length);assert.ok(body.value<=342);
});
test('early paint lower than clear and enclosed; penalties not multiplied',()=>{const a=outcome(actorAt('sprinter',2.56)),b=outcome(actorAt('sprinter',6.0,3)),c=outcome(actorAt('car_team',7.9,3));assert.ok(a.score<200);assert.ok(a.penalty>0&&b.score>a.score&&c.score>b.score);assert.ok(c.score<4000);assert.equal(c.score,Math.round(c.base*c.bonuses.reduce((v,x)=>v*x.x,1)-c.penalty));});
test('ready and no-signal boundaries; scout keeps carrying',()=>{assert.equal(actorAt('sprinter',2.549).active,false);assert.equal(actorAt('sprinter',2.55).active,true);assert.equal(actorAt('sprinter',actorAt('sprinter',0).end).active,false);assert.equal(outcome(actorAt('sprinter',actorAt('sprinter',0).end)).score,0);assert.equal(actorAt('scout',4.8,1).active,true);});
test('purchase cannot repeat or skip levels',()=>{
 const d={...initial(),cash:2200};
 const x=order(d,'antenna',1);
 assert.equal(x.cash,900);
 assert.deepEqual(x.owned,[0]);
 assert.equal(order(x,'antenna',1),x);
 assert.equal(order(x,'kit',1),x);
 const rich={...d,cash:2400};
 assert.equal(order(rich,'antenna',2),rich);
 assert.equal(order(initial(),'kit',1).cash,0);
});
test('broken save is restored, values bounded and rank boundaries fixed',()=>{assert.deepEqual(fromJSON('bad'),initial());assert.equal(fromJSON('{"v":1,"day":-1}').day,1);assert.deepEqual(fromJSON('{"v":1,"owned":[-1,1,1,8]}').owned,[0]);assert.equal(rank(4500),'A');assert.equal(rank(799),'F');});
test('ordinary clean shots are reduced; enclosed shots cannot score paint outside; last frame is not optimal',()=>{
 const clear=outcome(actorAt('sprinter',4.5,3));
 const open=outcome(actorAt('car_team',7.42,3));
 const middle=outcome(actorAt('car_team',8.10,3));
 const tooLate=outcome(actorAt('car_team',8.46,3));
 assert.ok(clear.score<1100&&clear.score>0);
 for(const r of [open,middle,tooLate])assert.ok(!r.parts.some(p=>['outside','yard','wall','mycar'].includes(p.key)));
 assert.ok(middle.score>open.score&&middle.score>tooLate.score);
});
test('inactive starts cannot score; cue windows are possible for an unupgraded sprinter',()=>{
 assert.equal(outcome(actorAt('sprinter',0)).score,0);
 const t=Array.from({length:299},(_,i)=>2.55+i*.013);
 assert.ok(t.some(local=>outcome(actorAt('sprinter',local)).bonuses.some(x=>x.label==='狙いどころ')));
});
test('related cleanup is determined by physical contact, not a bystander flag alone',()=>{
 const a=actorAt('sprinter',5.1,3);
 assert.ok(!outcome(a,0,{bystander:true}).parts.some(x=>x.key==='passer'));
 assert.ok(!outcome(a,0,{bystanderTouched:true}).parts.some(x=>x.key==='passer'));
 const b=actorAt('sprinter',2.7);
 assert.ok(!outcome(b,0,{ownCarTouched:true,seed:2}, {myCar:true}).parts.some(x=>x.key==='mycar'));
});
test('motorbike is out of range just beyond 12.7 m, including all five routes',()=>{
 for(let route=0;route<5;route++){
  const a=actorAt('motorbike',actorAt('motorbike',0,4,0,route).end+.01,4,0,route);
  assert.ok(a.distance>a.limit);
  assert.equal(a.active,false);assert.equal(a.signal,0);assert.equal(a.stage,'escape');
 }
});
