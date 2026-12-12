import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,daySpec,outcome} from '../src/game/core.mjs';
import {actorsAt,expireShots,impactContext,passerAt,shotAction} from '../src/game/play-rules.mjs';
import {bystanderPose} from '../src/animation/pickup.mjs';

test('crew has one parcel, one usable stamp and two bursts in one evaluation',()=>{
 const day=daySpec(10),event=day.events[0];
 assert.equal(event.crew,true);
 assert.equal(actorsAt(event,event.delay+.18,day.n,0).length,1);
 const [a]=actorsAt(event,event.delay+3.1,day.n,0);
 assert.equal(shotAction(a,3,true),'none');
 assert.equal(shotAction(a,3,false),'score');
 assert.equal(shotAction(a,0,true),'none');
 const spray=outcome(a,3).spray;
 assert.equal(spray.bursts.length,2);
 assert.ok(spray.bursts[1].delay>0);
});
test('no deliveries, second parcels or dropped packages, including endless days',()=>{
 for(let n=1;n<=255;n++)for(const e of daySpec(n).events){
  assert.equal(e.actors.length,1);
  const [id]=e.actors;assert.ok(!['courier','pro_dropper'].includes(id));
  const a=actorAt(id,0);assert.ok(actorAt(id,a.end-.01).active);
 }
});
test('low FPS cannot register an escape as a new hit after a double',()=>{
 const event={delay:0,actors:['scout']},day={n:8},common={event,day,index:0,now:9.98,antenna:0,decoy:0,spent:[]};
 assert.equal(expireShots(common)[0].result.miss,true);
 assert.deepEqual(expireShots({...common,spent:[true]}),[]);
});
test('cleanup uses the same bystander coordinates as render, and nothing outside the car',()=>{
 const event={delay:2,actors:['sprinter'],bystander:true},day={n:1,myCar:false};
 let touched=0,clean=0;
 for(let t=5;t<8.4;t+=.025){
  const a=actorsAt(event,t,day.n,0,3)[0],state=impactContext(a,0,event,t,day),cross=passerAt(event,t);
  if(cross){const p=bystanderPose(cross);assert.equal(p.hips[0],cross.x);assert.equal(p.hips[2],cross.z);}
  if(outcome(a,0,{...state,seed:12}).spray.groups.passer)touched++;else clean++;
 }
 assert.ok(touched>0&&clean>0,`touch=${touched} clean=${clean}`);
 const a=actorAt('car_team',8,3);
 assert.deepEqual(Object.keys(outcome(a,0,impactContext(a,0,event,8,day)).spray.groups),['inside']);
});
