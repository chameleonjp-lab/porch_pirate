import test from 'node:test';
import {progressStore,settleDay} from '../src/save/progress.mjs';
import assert from 'node:assert/strict';
import {actorAt,canPit,daySpec,fromJSON,initial,order,outcome,pitCombo,preciseAim,rangeExit,TYPES} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {act,burstInPit,performanceFor,reactions} from '../src/animation/performance.mjs';
import {vehicleState} from '../src/render/scene.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {launch,tossed} from '../src/animation/discard.mjs';
import {canBurst,insidePit} from '../src/render/excavation.mjs';
import {OWN_CAR,VIEW,porchFloor} from '../src/render/doorcam.mjs';
import {vehicleProfiles} from '../src/render/realism.mjs';

test('the rear-seat frame controls reaction, scoring and release at both car doors',()=>{
 for(const id of ['car_team','boss']){
  const boundary=TYPES[id].dur-1.48+.36;
  for(const dt of [-.62,-.25,-.16,-.01,-1e-6,0,1e-6,.29]){
   const a=actorAt(id,boundary+dt,3),seat=vehicleState(a);
   for(const kit of [0,3]){
    const line=performanceFor(a,{kit},0,'panic');
    assert.equal(line.kind==='cabin',seat.rearSeat,id+' '+dt);
    const state=impactContext(a,0,{actors:[id],crew:true},a.local,{},kit,line);
    if(seat.driver)assert.equal(state.partner,null,'driver should have left the sidewalk');
    const hit=outcome(a,kit,{...state,seed:75});
    assert.equal(hit.spray.inside,seat.rearSeat);
    const q=launch(a,line);
    if(seat.rearSeat){assert.equal(q,null);continue}
    assert.ok(q);assert.ok(q.at>hit.spray.bursts.at(-1).delay);
    const end=VIEW.lane[2]+vehicleProfiles[id==='boss'?'minivan':'sedan'].width/2;
    for(let age=0;age<1.5;age+=.04)assert.ok(tossed(q,q.at+age).center[2]>end+.23);
   }
  }
 }
});
test('full carton clears the parked SUV, including a prone second throw on the left route',()=>{
 const right=OWN_CAR[0]+vehicleProfiles.suv.width*.5,front=OWN_CAR[2]-vehicleProfiles.suv.length*.5;
 for(const id of ['sprinter','scout','cautious','impostor'])for(const role of reactions){
  for(let i=0;i<=32;i++){
   const a=actorAt(id,TYPES[id].grab+i*.1,0,0,2);
   for(const kit of [0,3]){
    const line=performanceFor(a,{kit},0,role),q=launch(a,line);
    const p=act(samplePose({...a,local:Math.max(TYPES[id].grab+.42,a.local)}),a,line,q.at);
    assert.deepEqual(q.center,p.parcel.center);
    for(let age=0;age<q.flight+.35;age+=.035){
     const [x,,z]=tossed(q,q.at+age).center;
     assert.ok(z<front-.26||x>right+.26,[id,role,a.local,kit,age,x,z].join(' '));
    }
   }
  }
 }
});
test('pit window includes landing, excludes timeout, and charges one cleanup on a late double',()=>{
 const day=daySpec(4),ev=day.events[0],a={...actorAt('sprinter',3.82,0,0,2),load:9};
 const fall=outcome(a,4,{seed:190},day);
 const line=performanceFor(a,{kit:4,pitCenter:fall.spray.at},0,'shout');
 assert.ok(!canBurst(line,.73));assert.ok(canBurst(line,.74));
 assert.ok(canBurst(line,5.73999));assert.ok(!canBurst(line,5.741));
 for(const age of [.74,5.73999])for(const kit of [0,1,2,3]){
  const next=burstInPit(line,kit,age);
  const state=impactContext(a,0,ev,ev.delay+a.local+age,day,kit,next);
  const box=outcome(a,kit,{...state,seed:766},day),result=pitCombo(fall,box);
  const hit=box.parts.filter(p=>p.key!=='timing').reduce((s,p)=>s+p.value,0);
  assert.equal(result.score,Math.max(0,fall.score+hit+450));
  assert.equal(result.penalty,box.penalty);assert.equal(pitCombo(result,box),result);
  assert.ok(!canBurst(next,age+.1));
  const q=launch(a,next);assert.ok(q.at+q.flight<next.duration);
  const [x,y,z]=tossed(q,Infinity).center;assert.ok(!insidePit(next.pitCenter,x,z));
  assert.ok(Math.abs(y-porchFloor(x,z)-.13)<1e-6);
 }
});


test('a stale garage cannot overwrite a newer purchase or pay out the same day again',()=>{
 let s=JSON.stringify({v:2,day:4,cash:505,bestV2:3820});
 const storage={getItem:()=>s,setItem:(k,v)=>s=v};
 const a=progressStore(()=>storage),b=progressStore(()=>storage);
 assert.equal(a.read().cash,5050);assert.equal(b.read().cash,5050);
 a.update(d=>order(d,'kit',1));
 b.update(d=>order(d,'pit',0));
 assert.equal(a.read().cash,1000);assert.ok(a.read().pit);
 assert.deepEqual(a.read().owned,[0,1]);
 a.update(d=>settleDay(d,4,1101).data);
 b.update(d=>settleDay(d,4,3850).data);
 assert.equal(b.read().cash,2101);assert.equal(b.read().bestV2,3850);
 assert.equal(b.read().day,5);assert.equal(a.read().cash,2101);
});
test('regular rewards continue above one billion, including subsequent days',()=>{
 const {credit,data}=settleDay({...initial(),cash:999999999},1,1131);
 assert.equal(credit,1131);assert.equal(data.cash,1000001130);assert.equal(data.bestV2,1131);
 assert.equal(settleDay(data,2,500).credit,500);
});
test('full, blocked and newer storage never become an accidental zero balance write',()=>{
 let s=JSON.stringify({...initial(),day:18,cash:5000}),full=true;
 const storage={getItem:()=>s,setItem:(k,v)=>{if(full)throw new Error('quota');s=v}};
 const game=progressStore(()=>storage);
 game.update(d=>order(d,'kit',1));
 assert.ok(game.warning);assert.equal(game.read().cash,3750);assert.equal(fromJSON(s).cash,5000);
 full=false;game.update(d=>order(d,'kit',2));
 assert.equal(game.warning,'');assert.equal(fromJSON(s).cash,2050);
 full=true;game.update(d=>({...d,sound:false}));
 const other=s=JSON.stringify({...initial(),day:20,cash:8000});
 full=false;game.update(d=>order(d,'load',2));assert.equal(s,other);assert.ok(game.warning);
 const blocked=progressStore(()=>{throw new Error('blocked')});
 assert.equal(blocked.update(d=>settleDay(d,1,120).data).cash,120);assert.ok(blocked.warning);
 const newer=s='{"v":4,"day":122,"cash":42850}';
 const old=progressStore(()=>storage);old.update(d=>({...d,sound:false}));
 assert.equal(s,newer);assert.ok(old.warning);
});

test('every route offers a yard action while on foot, and the scooter is outside the rim',()=>{
 for(const id of Object.keys(TYPES))for(let route=0;route<5;route++){
  let frames=0;
  for(let time=TYPES[id].grab;time<TYPES[id].dur;time+=1/60){
   const a=actorAt(id,time,0,0,route);
   if(!canPit(a))continue;
   frames++;assert.ok(!a.inCar);
   if(id==='scooter'){
    const pose=samplePose(a),board=pose.board;
    assert.equal(pose.steer,0);assert.ok(pose.grip>.99);
    const center=outcome(a,4,{seed:91},{myCar:true}).spray.at;
    assert.ok(center[0]+1.25<board.x-.71);
    assert.ok(center[0]-1.25>OWN_CAR[0]+.96);assert.ok(center[2]+1.25<3.55);
   }
  }
  assert.ok(frames>=18,id+' '+route+' '+frames);
 }
});

test('all signal levels, visitors and routes expose a usable green frame before range ends',()=>{
 for(const id of Object.keys(TYPES))for(let level=1;level<=5;level++)for(let route=0;route<5;route++){
  const end=rangeExit(id,route,level);
  let green=0;
  for(let at=TYPES[id].grab;at<end;at+=.04){
   const a=actorAt(id,at,level-1,0,route);
   assert.ok(a.active&&a.distance<=a.limit+.001);
   if(preciseAim(a)){
    green++;if(TYPES[id].car)assert.equal(a.enclosed,level>=4);
   }
  }
  assert.ok(green>=4,id+' '+route+' '+level);
  assert.equal(actorAt(id,end,level-1,0,route).active,false);
 }
});
