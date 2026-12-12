import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,outcome,cleanupCharge} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {squadTime,SQUAD} from '../src/game/patrol.mjs';
import {LOVE} from '../src/game/love.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {officerPose} from '../src/animation/patrol.mjs';
import {escortPath,escortPose,arrestRoute} from '../src/animation/encounters.mjs';
import {performanceFor,act} from '../src/animation/performance.mjs';
import {makeCurrent} from '../src/render/current.mjs';
import {looseCount,ribbonFlight,streamerLayout,sampleRibbon} from '../src/game/ribbons.mjs';

test('motor officer plants one boot and sweeps the far boot above and behind the seat on both sides',()=>{
 for(const side of [-1,1]){
  const pose=t=>officerPose({x:-3,z:1.1,side},t,false);
  const near=side>0?1:0,plant=pose(2.48).feet[near];
  let crossed=0;
  for(let i=0;i<=98;i++){
   const p=pose(2.48+i/100),{x,z,floor,yaw}=p.board;
   const lateral=f=>side*((f[0]-x)*Math.cos(yaw)-(f[2]-z)*Math.sin(yaw));
   assert.deepEqual(p.feet[near],plant);
   assert.ok(lateral(plant)>.44);
   const far=p.feet[1-near];
   if(Math.abs(lateral(far))<.22){
    crossed++;
    assert.ok(far[1]-floor>1.1);
    assert.ok((far[0]-x)*Math.sin(yaw)+(far[2]-z)*Math.cos(yaw)<-.6);
   }
   if(i===98)assert.ok(lateral(far)>.45);
  }
  assert.ok(crossed>8);
 }
});

test('both escort routes keep the hands together, slow near the rear door, then duck and sit before departure',()=>{
 for(const peer of [true,false])for(const z of [4,.25,-2]){
  const r=arrestRoute({x:-3.15,z});
  let prev=escortPath(r,squadTime.walk,peer);
  for(let i=1;i<208;i++){
   const time=squadTime.walk+i/60,p=escortPose(r,time,peer),q=escortPath(r,time,peer);
   assert.equal(p.run,0);
   assert.ok(q.u>=prev.u&&Math.hypot(q.x-prev.x,q.z-prev.z)*60<1.5);
   assert.ok(Math.hypot(...p.hands[0].map((v,j)=>v-p.hands[1][j]))<.10);
   assert.ok(!p.boarded);prev=q;
  }
  const stand=escortPose(r,squadTime.door,peer),seat=escortPose(r,squadTime.boarded,peer);
  assert.ok(stand.head[1]-seat.head[1]>.27&&seat.boarded&&squadTime.depart>squadTime.boarded+1);
 }
});

test('jogger moves across the lens with a forward landing and a trailing heel in every route',()=>{
 for(let r=0;r<5;r++){
  let min=0,max=0,start;
  for(let i=0;i<=42;i++){
   const p=samplePose(actorAt('runner',i/60,4,0,r));
   if(!i)start=p.hips;
   if(i===42)assert.ok(start[0]-p.hips[0]>.77);
   for(const [x,,z] of p.feet){
    const stride=(x-p.hips[0])*Math.sin(p.yaw)+(z-p.hips[2])*Math.cos(p.yaw);
    min=Math.min(min,stride);max=Math.max(max,stride);
   }
  }
  assert.ok(max>.57&&min<-.53);
 }
});

test('arc layers follow the actor, replay deterministically, reduce motion and stop after contact',()=>{
 const a=actorAt('sprinter',3.52,4,0,3),plan=performanceFor(a,{kit:SQUAD});
 const fx=makeCurrent(),layers=fx.root.children.filter(x=>x.isMesh);
 assert.equal(layers.length,3);
 function frame(t,reduced){
  const p=act(samplePose(a),a,plan,t,reduced);
  fx.update(p,t,reduced);
  const g=layers[0].geometry;
  assert.ok(layers.every(x=>x.geometry.drawRange.count===g.drawRange.count));
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  return g.attributes.position.array.slice(0,g.drawRange.count*2);
 }
 const hit=frame(.62,false);
 assert.ok(fx.root.visible&&hit.length>180);
 assert.notDeepEqual(frame(.71,false),hit);
 assert.deepEqual(frame(.62,false),hit);
 assert.ok(frame(.62,true).length<hit.length);
 frame(3.05,false);assert.ok(!fx.root.visible);
});

test('the same settled strips drive the half-price cleanup bill in play and reduced motion',()=>{
 const cells=q=>new Set(q.map(v=>[v.x,v.y,v.z].map(x=>Math.floor(x*6)).join('/'))).size;
 for(const level of [1,5,9])for(const local of [2.56,3.52,5.41,6.48]){
  const a=actorAt('sprinter',local,4,0,3,level);
  const plan=performanceFor(a,{kit:LOVE});plan.streamerSeed=1147;
  const pattern=streamerLayout(plan.streamerSeed),deck=[],yard=[];
  const ctx=impactContext(a,0,{},local,{},LOVE,plan);
  assert.equal(looseCount(level),29+3*level);
  for(const d of pattern.loose.slice(0,looseCount(level))){
   const f=ribbonFlight(ctx.streamerOrigin,d),q={},slow={};
   sampleRibbon(q,d,f,3,.5);sampleRibbon(slow,d,f,2.7,.5,true);
   assert.deepEqual(slow,q);
   assert.ok(q.z<5.59);
   if(q.z>-.29)(q.z>3.58?deck:yard).push(q);
  }
  const normal=cleanupCharge(Math.min(360,cells(deck)*19)+Math.min(210,cells(yard)*7));
  const result=outcome(a,LOVE,ctx);
  assert.equal(result.penalty,10*Math.round(normal/20));
  if(local<4)assert.ok(normal>0);
  assert.equal(result.spray.particles.length,0);
 }
});

test('partners are led to different seats with two escorts each, using the same parked cars',()=>{
 for(const [id,local] of [['duo',8.41],['car_team',3.78],['boss',8.9]]){
  const a=actorAt(id,local,4),plan=performanceFor(a,{kit:SQUAD});
  for(const t of [11.99,13.75,15.51,17.2]){
   const main=act(samplePose(a),a,plan,t,false);
   const peer=act(partnerPose(a),a,{...plan,partnerDispatch:main.dispatch},t,false,true);
   const r=arrestRoute(main.dispatch);
   assert.ok(r.pair);
   assert.ok(peer.hips[0]-main.hips[0]>2.1);
   assert.equal(!!main.boarded,!!peer.boarded);
   for(const [person,other] of [[main,false],[peer,true]]){
    const path=escortPath(r,t,other);
    assert.ok(Math.abs(person.hips[0]-path.x)<.02);
    assert.ok(Math.abs(person.hips[2]-path.z)<.02);
   }
  }
 }
});
