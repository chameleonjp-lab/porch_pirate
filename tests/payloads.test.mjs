import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,daySpec,outcome,PIT,canPit,KITS,TYPES,preciseAim,initial,fromJSON,rangeExit,rangeFor,rank} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {act,performanceFor} from '../src/animation/performance.mjs';
import {flightPoint,chargedCount,SECOND_BURST,OWN_CAR} from '../src/game/paint-contact.mjs';
import {vehicleProfiles} from '../src/render/realism.mjs';
import {VIEW} from '../src/render/doorcam.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
function shot(a,kit,seed,own=false){
 const day={n:3,myCar:own},event={delay:0,actors:[a.id],crew:TYPES[a.id].car};
 const plan=performanceFor(a,{take:2,kit});
 return outcome(a,kit,{...impactContext(a,0,event,a.local,day,kit,plan),seed},day);
}
test('exactly three daylight periods and one starter ink and eight unlockable choices, one-time conversion of purchased colors',()=>{
 for(let n=1;n<150;n++){
  const e=daySpec(n).events;
  assert.deepEqual(e.map(x=>x.period),['朝','昼','夜']);
  assert.equal(e[2].weather,'night');assert.equal(new Set(e.map(x=>x.weather)).size,3);
 }
 assert.deepEqual(initial().owned,[0]);assert.deepEqual(Object.keys(KITS),['0','1','2','3','5','6','7','8','9']);
 const d=fromJSON(JSON.stringify({v:1,day:8,owned:[0,2,2,3,4,-1],cash:91,zoom:true,antenna:3}));
 assert.equal(d.cash,10*(91+650+900+1200));assert.equal(d.day,8);assert.equal(d.zoom,true);assert.equal(d.antenna,3);
 assert.deepEqual(fromJSON(JSON.stringify(d)),d);
});
test('every upgrade adds usable distance on all five paths without slowing the subject or authorizing earlier',()=>{
 for(const id of Object.keys(TYPES))for(let route=0;route<5;route++){
  let last=0;
  for(let lv=1;lv<=5;lv++){
   const end=rangeExit(id,route,lv),a=actorAt(id,end-.001,lv-1,0,route);
   assert.ok(end>last&&a.active&&Math.abs(a.distance-rangeFor(lv))<.035,id+' '+lv);
   assert.equal(actorAt(id,end,lv-1,0,route).active,false);
   assert.equal(actorAt(id,TYPES[id].grab-.001,lv-1,0,route).active,false);last=end;
  }
 }
 assert.equal(rangeFor(1),5.5);assert.equal(rangeFor(5),12.7);
 for(let kit=0;kit<4;kit++)for(let lv=2;lv<=9;lv++)assert.ok(chargedCount(kit,lv)>chargedCount(kit,lv-1));
});
test('one ordered contact per droplet with consistent clock and ballistic position; new seeds change the pattern',()=>{
 const a=actorAt('cautious',4.65);
 for(const kit of [0,1,3]){
  const first=shot(a,kit,923).spray,other=shot(a,kit,924).spray;
  assert.notDeepEqual(first.floor,other.floor);
  assert.deepEqual(first.contacts,shot(a,kit,923).spray.contacts);
  const seen=new Set();let last=-1;
  for(const h of first.contacts){
   const p=first.particles[h.id],end=flightPoint(p,p.stop);
   assert.ok(Math.hypot(h.x-end[0],h.y-end[1],h.z-end[2])<.002);
   assert.ok(!seen.has(h.id)&&h.hitMs>=last);last=h.hitMs;seen.add(h.id);
   assert.ok(Math.abs(h.hitMs-1000*(p.start+p.stop))<1e-6);
  }
 }
});
test('no automatic car stains at a distance, even when the actor is flagged at the curb',()=>{
 for(const id of ['car_team','boss']){
  for(const kit of [0,1,3]){
   const far={...actorAt(id,3.37,0,0,3,9),zone:'C'};
   for(let seed=0;seed<5;seed++){
    const r=shot(far,kit,seed);
    assert.equal(r.spray.groups.outside,undefined);
    assert.equal(r.parts.some(x=>x.key==='outside'),false);
   }
   const near=actorAt(id,TYPES[id].dur-1.76,3,0,2,5);
   const r=shot(near,kit,248),profile=vehicleProfiles[id==='boss'?'minivan':'sedan'];
   assert.ok(r.spray.groups.outside?.length>0);
   for(const h of r.spray.groups.outside){
    assert.ok(Math.abs(h.z-VIEW.lane[2])<=profile.width/2);
    assert.ok(h.along>=0&&h.along<=1&&h.height>0&&h.height<=1);
   }
   const enclosed=shot(actorAt(id,TYPES[id].dur-.56,3),kit,1,true);
   assert.deepEqual(Object.keys(enclosed.spray.groups),['inside']);
  }
 }
 const r=shot(actorAt('sprinter',4.65,0,0,2,9),3,9,true);
 assert.ok(r.spray.groups.mycar?.length>0);
 for(const h of r.spray.groups.mycar)assert.ok(Math.abs(h.x-OWN_CAR[0])<=vehicleProfiles.suv.width/2);
});
test('two-stage emission follows the turning parcel; powder clouds linger; pops cannot paint',()=>{
 const a=actorAt('sprinter',4.5);
 const double=shot(a,3,1),spray=double.spray;
 assert.equal(spray.bursts[1].delay,SECOND_BURST);
 assert.notDeepEqual(spray.bursts[1].at,spray.bursts[0].at);
 assert.ok(double.parts.some(x=>x.key==='chain'));
 assert.equal(spray.particles.length,chargedCount(3,a.load)*2);
 const ink=shot(a,0,1).spray,powder=shot(a,1,1).spray;
 assert.ok(powder.contacts.every(h=>h.powder)&&powder.contacts.length);
 assert.ok(powder.particles[0].gravity<ink.particles[0].gravity);
 assert.ok(powder.particles[0].drag>ink.particles[0].drag);
 const pop=shot(a,2,1,true);
 assert.equal(pop.penalty,0);assert.equal(pop.spray.contacts.length,0);assert.ok(pop.parts.some(p=>p.key==='noise'));
});
test('pit is on foot in the yard only; all of the pose descends and returns, with no ink',()=>{
 for(const a of [actorAt('sprinter',2.55),actorAt('sprinter',6.15),actorAt('scooter',7.2),actorAt('car_team',8)]){
  assert.ok(!canPit(a));assert.ok(outcome(a,PIT).miss);
 }
 const a=actorAt('sprinter',4.38),plan=performanceFor(a,{kit:PIT,take:2});
 const low=act(samplePose(a),a,plan,1.28),p=samplePose(a);
 assert.ok(canPit(a)&&low.hips[1]<p.hips[1]-.58&&low.feet[0][1]<0);
 assert.deepEqual(act(samplePose(a),a,plan,plan.duration),p);
 assert.equal(shot(a,PIT,21).spray.contacts.length,0);
});
test('Lv 4 allows a cabin cue only after both doors close, and a fully upgraded double can reach S on the first schedule',()=>{
 for(const id of ['boss','car_team'])for(let t=4;t<9.9;t+=.025){
  const a=actorAt(id,t,3);if(preciseAim(a))assert.ok(a.enclosed);
 }
 assert.equal(rank(4100),'B');assert.equal(rank(4399),'B');assert.equal(rank(2199),'C');
 const total=daySpec(1).events.reduce((sum,e,i)=>{
  const a=actorAt(e.actors[0],[6.5,8.02,6.21][i],3,0,(13+7*i)%5,9);
  assert.ok(preciseAim(a));return sum+shot(a,3,34+i).score;
 },0);
 assert.equal(rank(total),'S');
});
test('interior effects start exactly on the visible rear seat transition',async()=>{
 const {vehicleState}=await import('../src/render/scene.mjs');
 for(const id of ['car_team','boss'])for(let t=6.8;t<10;t+=.013){
  const a=actorAt(id,t);assert.equal(a.inCar,vehicleState(a).rearSeat);
 }
});
