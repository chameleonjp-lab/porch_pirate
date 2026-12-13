import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,TYPES,carTravel,rangeExit,canPit,outcome} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {routesFor} from '../src/audio/story.mjs';
import {act,performanceFor,burstInPit} from '../src/animation/performance.mjs';
import {samplePose,partnerPose,movePose} from '../src/animation/pickup.mjs';
import {angle} from '../src/animation/stride.mjs';
import {trajectory} from '../src/animation/discard.mjs';
const bikes=['motorbike','cruiser','scooter'],cars=['duo','boss','car_team'];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const lead=(a,b,t)=>act(samplePose(a),a,b,t);
function peer(a,b,t){
 const carrier=lead(a,b,t);
 return act(partnerPose(a),a,{...b,carrier,partnerDispatch:carrier.dispatch},t,false,true);
}
function followUp(a,kit){
 assert.ok(canPit(a));
 const first=performanceFor(a,{kit:4,take:72});
 const event={actors:[a.id],crew:TYPES[a.id].car,delay:0};
 first.pitCenter=outcome(a,4,impactContext(a,0,event,a.local,{},4,first)).spray.at;
 return burstInPit(first,kit,1.46);
}
test('all special stops coast forward in both lanes, never rolling backwards or drifting while parked',()=>{
 for(const id of bikes)for(const route of [0,1,2,3,4]){
  for(const local of [6.24,6.45,7.24,TYPES[id].dur-.2,rangeExit(id,route,5)-.01]){
   const a=actorAt(id,local,4,0,route,9),start=samplePose(a).board;
   assert.ok(a.active);
   for(const kit of [5,6,7,8,9]){
    const b=performanceFor(a,{kit,ghostRoute:'remount'});
    let previous=0;
    for(const t of [.2,.51,.85,1.6]){
     const board=lead(a,b,t).board;
     const dx=board.x-start.x,dz=board.z-start.z;
     const forward=dx*Math.sin(start.yaw)+dz*Math.cos(start.yaw);
     assert.ok(forward>=previous-1e-9,[id,route,local,kit,t,forward]);
     assert.ok(Math.abs(forward-(board.travel-(start.travel||0)))<1e-8);
     if(local<=6.45)assert.ok(Math.hypot(dx,dz)<1e-9);
     previous=forward;
    }
    if(local>6.45)assert.ok(previous>.4);
   }
  }
 }
});
test('boarding reactions begin at both actual door poses and preserve the carton handoff',()=>{
 for(const id of cars){
  const end=TYPES[id].dur;
  for(const local of [end-2.32,end-1.92,end-1.71,end-1.45,end-1.13,rangeExit(id,1,5)-.01]){
   const a=actorAt(id,local,4,0,1,9);
   for(const kit of [5,6,7,8,9])for(const route of kit===9?routesFor(id):['foot']){
    const b=performanceFor(a,{kit,ghostRoute:route,direction:1});
    for(const fn of [lead,peer]){
     const p=movePose(fn(a,b,0),carTravel(a)),q=fn(a,b,1/60);
     const msg=[id,local,kit,route,fn.name].join('/');
     assert.ok(distance(p.hips,q.hips)<.05&&distance(p.head,q.head)<.05,msg);
     assert.ok(Math.abs(angle(p.yaw,q.yaw))<.12,msg);
     for(let i=0;i<2;i++)assert.ok(distance(p.hands[i],q.hands[i])<.09,msg);
     if(fn===lead&&!a.inCar){
      assert.ok(distance(p.parcel.center,q.parcel.center)<.04,msg);
      assert.ok(distance(lead(a,b,b.release-.0001).parcel.center,trajectory(a,b).center)<.01,msg);
     }
    }
   }
  }
 }
});
test('the witness who already climbed out stays above ground when switching to the escort',()=>{
 for(const id of cars)for(const load of [1,6,9]){
  const a=actorAt(id,TYPES[id].grab+1.84,4,0,1,load),b=followUp(a,8);
  let last=peer(a,b,b.burstAt+5.32);
  for(let f=1;f<=48;f++){
   const p=peer(a,b,b.burstAt+5.32+f/60);
   assert.ok(p.hips[1]>.81&&distance(p.hips,last.hips)<.09,[id,load,f]);
   assert.ok(distance(p.head,last.head)<.09&&Math.abs(angle(last.yaw,p.yaw))<.23);
   last=p;
  }
 }
});
test('the initial patrol climb keeps a consistent turning arc and continuous wrists',()=>{
 for(const [id,local,route] of [['sprinter',4.25,1],['cruiser',5.46,2]]){
  const a=actorAt(id,local,4,0,route,9),b=followUp(a,7);
  let last=lead(a,b,b.burstAt);
  for(let f=1;f<=88;f++){
   const p=lead(a,b,b.burstAt+f/60);
   assert.ok(Math.abs(angle(last.yaw,p.yaw))<.26,[id,f]);
   for(let i=0;i<2;i++)assert.ok(distance(p.hands[i],last.hands[i])<.18,[id,f,i]);
   last=p;
  }
 }
});
test('turning past the open door never flips the torso when the getaway heads round the curb',()=>{
 const id='duo',dur=TYPES[id].dur;
 for(const [kit,route,beforeEnd,from,to,who] of [
  [5,'',1.92,.83,1.07,peer],[9,'foot',1.13,1.55,1.91,peer],
  [9,'foot',-.18,8.73,9.1,lead],[9,'chase',1.92,8.65,9.1,lead],
  [9,'ride',1.92,1.25,1.94,peer],[9,'backseat',1.92,8.64,9.37,lead]
 ])for(const direction of [-1,1]){
  const a=actorAt(id,dur-beforeEnd,4,0,1,9);
  const b=performanceFor(a,{kit,ghostRoute:route,direction});
  assert.ok(a.active);
  let last=who(a,b,from);
  for(let t=from+1/60;t<to;t+=1/60){
   const p=who(a,b,t);
   assert.ok(Math.abs(angle(last.yaw,p.yaw))<.45,[kit,route,direction,t]);
   last=p;
  }
 }
});
test('a driver partway into the front seat turns the head continuously, even across opposite bearings',()=>{
 for(const [id,route] of [['boss',4],['car_team',0],['duo',0]]){
  const a=actorAt(id,TYPES[id].dur-1.938,4,0,route,9);
  for(const kit of [5,8]){
   const b=performanceFor(a,{kit});
   let last;
   for(let i=0;i<=15;i++){
    const p=peer(a,b,i/60);
    const yaw=Math.atan2(p.look[0],p.look[2]);
    if(i)assert.ok(Math.abs(angle(last,yaw))<.5,[id,kit,i]);
    assert.ok(Math.hypot(p.look[0],p.look[2])>.85,[id,kit,i]);
    last=yaw;
   }
  }
 }
});

test('the passenger keeps looking along the turn while getting out or chasing the car',()=>{
 for(const [id,local,route] of [['boss',7.68,'chase'],['car_team',8.68,'foot']]){
  const a=actorAt(id,local,4,0,0,9);
  for(const direction of [1,-1]){
   const b=performanceFor(a,{kit:9,ghostRoute:route,direction});
   let last;
   for(let frame=516;frame<=561;frame++){
    const p=lead(a,b,frame/60);
    const yaw=Math.atan2(p.look[0],p.look[2]);
    if(last!==undefined)assert.ok(Math.abs(angle(last,yaw))<.45,[id,direction,frame]);
    last=yaw;
   }
  }
 }
});

test('a witness on foot can turn to the carrier without losing the direction of the face',()=>{
 for(const id of cars)for(const route of [0,1,2,3,4]){
  for(const sec of [.75,1.34]){
   const a=actorAt(id,TYPES[id].grab+sec,4,0,route,9);
   for(const kit of [5,6,8,9]){
    const b=performanceFor(a,{kit,ghostRoute:'chase'});
    let last;
    for(let i=0;i<20;i++){
     const p=peer(a,b,i/60),yaw=Math.atan2(p.look[0],p.look[2]);
     const key=[id,route,sec,kit,i];
     if(i)assert.ok(Math.abs(angle(last,yaw))<.48,key);
     assert.ok(Math.hypot(p.look[0],p.look[2])>.8,key);
     last=yaw;
    }
   }
  }
 }
});
