import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initial,fromJSON,order,LOAD_COST,PIT_COST,TYPES,daySpec,actorAt,canPit,outcome,pitCombo} from '../src/game/core.mjs';
import {impactContext,passerAt,passerStart,passerEnd} from '../src/game/play-rules.mjs';
import {samplePose,partnerPose,bystanderPose} from '../src/animation/pickup.mjs';
import {performanceFor,act,reactions,burstInPit} from '../src/animation/performance.mjs';
import {OWN_CAR,VIEW,porchFloor} from '../src/render/doorcam.mjs';
import {vehicleProfiles} from '../src/render/realism.mjs';
import {launch,tossed} from '../src/animation/discard.mjs';
import {canBurst,RADIUS,DEPTH,insidePit,sinkAt,excavation} from '../src/render/excavation.mjs';
import {SECOND_BURST} from '../src/game/paint-contact.mjs';

test('morning, noon and night share a porch, including after the fourth day',async()=>{
 for(let i=1;i<=24;i++){
  const day=daySpec(i);if(i<15)assert.equal(day.location,(i-1)%4);else assert.equal(day.location,daySpec(i).location);
  assert.deepEqual(day.events.map(e=>e.period),['朝','昼','夜']);
 }
 const files=['sunny','coast','alpine','maple','camera-frame','cover-1','cover-2','cover-3'];
 const images=await Promise.all(files.map(name=>readFile(new URL('../assets/art/'+name+'.webp',import.meta.url))));
 assert.equal(new Set(images.map(buf=>buf.length)).size,8);
 for(const buf of images)assert.equal(buf.toString('ascii',8,12),'WEBP');
});
test('wallet migrations and permanent upgrades keep records and never charge twice',()=>{
 const migrated=fromJSON(JSON.stringify({v:2,day:8,antenna:2,owned:[0,1,2,3],cash:887,guide:true,bestV2:5314}));
 assert.equal(migrated.load,7);assert.equal(migrated.cash,8870);
 assert.equal(migrated.guide,true);assert.equal(migrated.bestV2,5314);
 assert.deepEqual(migrated.owned,[0]);assert.equal(migrated.pit,false);
 assert.deepEqual(fromJSON(JSON.stringify(migrated)),migrated);
 let d={...initial(),bestV2:5607,cash:180000};
 for(const [key,id,cost] of [['kit',1,1250],['kit',2,1700],['kit',3,4250],['pit',0,PIT_COST],['guide',0,3600],['zoom',0,3200],['antenna',1,4200],['decoy',1,3000]]){
  const poor={...d,cash:cost-1};
  assert.equal(order(poor,key,id),poor);
  const paid=order(d,key,id);assert.equal(paid.cash,d.cash-cost);assert.equal(paid.bestV2,d.bestV2);
  assert.equal(order(paid,key,id),paid);
  d=fromJSON(JSON.stringify(paid));
 }
 assert.ok(d.pit&&d.guide&&d.zoom);assert.equal(d.load,1);assert.deepEqual(d.owned,[0,1,2,3]);
});
test('load buys more actual droplets at nine successive levels separately from range',()=>{
 const day=daySpec(7),e=day.events[0],a=actorAt('sprinter',4,4,0,1,9);
 let d={...initial(),cash:150000};
 for(let i=1;i<=9;i++){
  assert.equal(d.load,i);
  const ctx=impactContext({...a,load:i},0,e,6,day);
  const r=outcome(a,0,{...ctx,seed:821},day);
  assert.equal(r.spray.particles.length,240+90*(i-1));
  assert.equal(a.limit,12.7);
  assert.equal(order(d,'load',i+2),d);assert.equal(order(d,'load',i),d);
  if(i<9){
   const b=order(d,'load',i+1);assert.equal(b.cash,d.cash-LOAD_COST[i+1]);d=b;
  }
 }
 assert.equal(order(d,'load',10),d);
});
function inCar([x,,z],center,profile,pad=.07){
 const {length,width}=vehicleProfiles[profile],own=profile==='suv';
 return Math.abs(x-center[0])<(own?width:length)*.5+pad&&Math.abs(z-center[2])<(own?length:width)*.5+pad;
}
function points(p){return [p.hips,p.head,...p.shoulders,...p.elbows,...p.hands,...p.knees,...p.feet]}
test('all five approaches keep the body, swinging limbs, lookout and passers clear of both parked cars',()=>{
 for(const [id,b] of Object.entries(TYPES))for(let route=0;route<5;route++){
  const type=id==='boss'?'minivan':'sedan';
  for(let t=id==='scooter'?0:-1.52;t<b.dur+.55;t+=.04){
   const a={...actorAt(id,t,4,0,route),local:t};
   for(const p of [samplePose(a),...(b.car?[partnerPose(a)]:[])])for(const point of points(p)){
    assert.ok(!inCar(point,OWN_CAR,'suv'),id+' driveway route '+route+' t='+t);
    if(b.car&&!p.sitting)assert.ok(!inCar(point,VIEW.lane,type),id+' street route '+route+' t='+t);
   }
  }
 }
 for(const id of ['sprinter','boss']){
  const e={actors:[id],delay:0,bystander:true};
  for(let t=passerStart(e);t<passerEnd(e);t+=.05){
   for(const point of points(bystanderPose(passerAt(e,t)))){
    assert.ok(!inCar(point,OWN_CAR,'suv'));assert.ok(!inCar(point,VIEW.lane,'minivan'));
   }
  }
 }
});
test('one carton leaves the hands after the final burst, tumbles and rests while the escape continues',()=>{
 for(const id of Object.keys(TYPES))for(const role of reactions)for(const kit of [0,1,2,3]){
  const a=actorAt(id,id==='scooter'?7.03:TYPES[id].grab+1.2);
  const plan=performanceFor(a,{kit},0,role),q=launch(a,plan);
  assert.ok(q);assert.equal(q.at,(kit===3?SECOND_BURST:0)+.55);
  const held=act(samplePose(a),a,plan,q.at-.00001),flying=tossed(q,q.at);
  assert.ok(held.parcel.visible);
  assert.ok(Math.hypot(...flying.center.map((v,i)=>v-held.parcel.center[i]))<.001);
  const free=act(samplePose(a),a,plan,q.at+.6);
  assert.equal(free.parcel.visible,false);assert.ok(free.handGrips.every(x=>x===0));
  const landing=tossed(q,Infinity);
  assert.ok(Math.abs(landing.center[1]-porchFloor(landing.center[0],landing.center[2])-.13)<1e-6);
  assert.deepEqual(landing,tossed(q,q.at+3.2));assert.ok(Math.abs(landing.roll)>3);
  const escape=samplePose({...a,local:a.local+.52},0,{empty:true});
  assert.equal(escape.grip,0);assert.equal(escape.parcel.visible,false);
 }
});
test('cartons cleared before boarding avoid the car and never eject from the cabin',()=>{
 for(const id of ['boss','car_team']){
  const b=TYPES[id];
  for(const kit of [0,3])for(const role of reactions){
   for(let t=b.dur-2.6;t<b.dur-.42;t+=.038){
    const a=actorAt(id,t),plan=performanceFor(a,{kit},0,role),q=launch(a,plan);
    if(a.inCar||plan.kind==='cabin'){assert.equal(q,null);continue}
    assert.ok(q);
    for(let age=0;age<1.4;age+=.09){
     const p=tossed(q,q.at+age).center;
     assert.ok(!inCar(p,VIEW.lane,id==='boss'?'minivan':'sedan',.23));
     assert.ok(!inCar(p,OWN_CAR,'suv',.23));
    }
   }
  }
 }
});
test('physical opening, free fall, one follow-up from below grade and one combo award for each loadout',()=>{
 const a=actorAt('sprinter',4.32,0,0,3),day=daySpec(4),e=day.events[0];
 assert.ok(canPit(a));assert.ok(RADIUS>=1&&DEPTH>.9);assert.ok(sinkAt(.21,5.52)<.1);
 assert.equal(sinkAt(1.2,5.52),DEPTH);assert.equal(sinkAt(5.52,5.52),DEPTH);
 const pit=outcome(a,4,{seed:128},day);
 const plan=performanceFor(a,{kit:4,pitCenter:pit.spray.at},0,'shout');
 assert.ok(launch(a,plan).at>4.14);assert.equal(canBurst(plan,.5),false);
 assert.equal(canBurst(plan,1.3),true);assert.equal(canBurst(plan,4.15),false);
 const mesh=excavation();mesh.update(plan.pitCenter,1,plan.duration);assert.ok(mesh.hole.visible);
 const surface=mesh.hole.children.find(k=>k.material.vertexColors);surface.geometry.computeBoundingBox();
 assert.ok(surface.geometry.boundingBox.min.y<-.9);assert.ok(surface.geometry.boundingBox.max.y>0);
 mesh.update(plan.pitCenter,plan.duration+3,plan.duration);assert.equal(mesh.hole.visible,true);
 assert.deepEqual(mesh.hole.scale.toArray(),[1,1,1]);
 for(const kit of [0,1,2,3]){
  const next=burstInPit(plan,kit,1.3);assert.ok(!canBurst(next,1.32));
  const ctx=impactContext(a,0,e,a.local+e.delay+1.3,day,kit,next);
  assert.equal(ctx.pose.sink,DEPTH);assert.ok(ctx.pose.hips[1]<.20);
  const box=outcome(a,kit,{...ctx,seed:377},day);
  assert.ok(box.spray.at[1]<.65);
  for(const h of box.spray.floor)assert.ok(!insidePit(plan.pitCenter,h.x,h.z));
  const both=pitCombo(pit,box);assert.equal(pitCombo(both,box),both);
  assert.equal(both.parts.filter(p=>p.key==='timing').length,1);
  assert.equal(both.parts.find(p=>p.key==='combo').value,450);
  const q=launch(a,next),landing=tossed(q,Infinity).center;
  assert.equal(insidePit(plan.pitCenter,landing[0],landing[2]),false);
 }
});
test('pit lip misses the stairs and the SUV, even along the far left exit',()=>{
 const day=daySpec(10);
 for(const route of [0,1,2,3,4])for(let t=3.8;t<5.11;t+=.07){
  const a=actorAt('sprinter',t,0,0,route);
  if(!canPit(a))continue;
  const pit=outcome(a,4,{seed:15},day),origin=pit.spray.at;
  assert.ok(origin[2]+RADIUS*1.15<3.55);
  assert.ok(origin[0]-RADIUS*1.15>OWN_CAR[0]+.96);
  const plan=burstInPit(performanceFor(a,{kit:4,pitCenter:origin},0,'panic'),0,1.41);
  const q=launch(a,plan),p=act(samplePose(a),a,plan,q.at);
  for(let age=q.at;age<q.at+1.4;age+=.041){
   const box=tossed(q,age).center;
   assert.ok(!inCar(box,OWN_CAR,'suv',.23));
   assert.ok(Math.hypot(...box.map((v,i)=>v-p.head[i]))>.24);
  }
 }
});
test('a quiet landing sound happens once at ground contact and never in the car',async()=>{
 const {landingSound}=await import('../src/audio/game-audio.mjs');
 const played=[],speaker={play:(name,opts)=>played.push([name,opts])};
 const actor=actorAt('sprinter',4.45),plan=performanceFor(actor,{kit:3});
 const q=launch(actor,plan);
 landingSound(speaker,actor,plan,q.at+q.flight-.005);
 assert.equal(played.length,0);
 for(const t of [.01,.15,1])landingSound(speaker,actor,plan,q.at+q.flight+t);
 assert.equal(played.length,1);assert.equal(played[0][0],'cardboard');assert.ok(played[0][1].level<.08);
 const b=actorAt('car_team',7.78);
 landingSound(speaker,b,performanceFor(b,{kit:0}),2);assert.equal(played.length,1);
});
