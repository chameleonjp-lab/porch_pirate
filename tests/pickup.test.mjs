import test from 'node:test';
import assert from 'node:assert/strict';
import {CAM,DOOR,parcelAt,project} from '../src/render/doorcam.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {actorAt,TYPES} from '../src/game/core.mjs';

const close=(a,b,t=.00001)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<t,JSON.stringify({a,b,t}));
const angle=(a,b,c)=>{const x=a.map((v,i)=>v-b[i]), y=c.map((v,i)=>v-b[i]);return Math.acos(x.reduce((s,v,i)=>s+v*y[i],0)/Math.hypot(...x)/Math.hypot(...y))};
test('lens is centered on the established front door and pickup stays inside aperture',()=>{
 assert.equal(CAM.from[0],DOOR.x); assert.match(CAM.label,/覗き穴/);
 const g=TYPES.sprinter.grab;
 for(const time of [g-.4,g,g+.41]) {
  const a=samplePose(actorAt('sprinter',time));
  for(const point of [a.head,...a.hands,a.parcel.center]){
   const {x,y}=project(point);
   assert.ok(Math.hypot((x-.5),y-.5)<.46,JSON.stringify({point,x,y}));
  }
 }
});
test('plant, crouch, grasp and carry have connected joints and constant grip offsets',()=>{
 for(const [id,{grab}] of Object.entries(TYPES)){

  for(const slot of [0,1]){
   const at=t=>samplePose(actorAt(id,grab+t),slot);
   const before=at(-.9), grasp=at(0), carry=at(.43);
   assert.ok(before.hips[1]-grasp.hips[1]>.30);
   for(let j=0;j<2;j++){
    close(grasp.feet[j],at(.26).feet[j]);close(grasp.hands[j],grasp.parcel.grips[j]);close(carry.hands[j],carry.parcel.grips[j]);
    assert.ok(angle(grasp.hips,grasp.knees[j],grasp.feet[j])<2.7);
    assert.ok(angle(carry.shoulders[j],carry.elbows[j],carry.hands[j])<2.3);
   }
   close(grasp.parcel.center,parcelAt(slot));
   assert.ok(carry.parcel.center[1]-grasp.parcel.center[1]>.58);
   const face=grasp.parcel.center.map((v,i)=>v-grasp.head[i]);
   assert.ok(face.reduce((sum,v,i)=>sum+v*grasp.look[i],0)/Math.hypot(...face)>.96);
  }
 }
});
test('single parcel stays in the carrier hands through the old release time',()=>{
 const {grab}=TYPES.scout;
 close(parcelAt(0),parcelAt(1));
 for(let t=grab+.43;t<6.3;t+=.02){
  const p=samplePose(actorAt('scout',t));
  assert.ok(!p.parcel.placed&&p.parcel.center[1]>.83);
  close(p.hands[0],p.parcel.grips[0]); close(p.hands[1],p.parcel.grips[1]);
 }
});
test('car entry has no frame teleport and hands stay in reach',()=>{
 for(const id of ['cautious','scout','car_team','boss']){
  const b=TYPES[id];
  for(const slot of [0,1]){
   let prev=null;
   for(let frame=0;frame<b.dur*60;frame++){
    const p=samplePose(actorAt(id,frame/60),slot);
    const mag=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
    for(let j=0;j<2;j++)assert.ok(mag(p.hands[j],p.shoulders[j])<=.70,`arm: ${id}, ${frame}, ${slot}`);
    if(prev)assert.ok(mag(p.parcel.center,prev.parcel.center)<.22,`parcel jump: ${id}, ${frame}, ${slot}`);
    prev=p;
   }
  }
 }
});
test('the camera is on the door normal and the key pose stays in the enlarged phone frame',()=>{
 const at=samplePose(actorAt('sprinter',2.97),0);
 assert.equal(CAM.from[0],CAM.aim[0]);
 for(const slot of [0,1]){
  const p=samplePose(actorAt('sprinter',2.97),slot);
  for(const point of [p.head,p.parcel.center])assert.ok(Math.abs(project(point).x-.5)<.27,JSON.stringify({slot,point}));
 }
 assert.ok(Math.abs(project(at.parcel.center).x-.5)<.13);
});
test('upright walk keeps pelvis above knees, one heel planted and paint provokes a separate recoil',()=>{
 for(let i=8;i<48;i++){
  const a=actorAt('sprinter',i/60), p=samplePose(a);
  assert.ok(p.hips[1]-Math.min(...p.feet.map(v=>v[1]))>.85);
  assert.ok(Math.min(...p.feet.map(v=>v[1]))<=.14);
 }
 const a=actorAt('sprinter',3.11);
 const n=samplePose(a),p=samplePose(a,0,{reactionAge:.22});
 assert.ok(Math.hypot(...p.head.map((v,i)=>v-n.head[i]))>.08);
 close(p.hands[1],p.parcel.grips[1]);assert.ok(p.shield>0);
});
test('world-space planted foot stays put at 60 Hz while a fast runner changes direction',()=>{
 let previous,held=0,max=0;
 for(let k=1;k<380;k++){
  const p=samplePose({...actorAt('scooter',k/60),route:2});
  if(previous)for(let i=0;i<2;i++)if(p.planted?.[i]&&previous.planted?.[i]){
   max=Math.max(max,Math.hypot(p.feet[i][0]-previous.feet[i][0],p.feet[i][2]-previous.feet[i][2]));held++;
  }
  previous=p;
 }
 assert.ok(held>80);
 assert.ok(max<.01,`stance displacement: ${max}`);
});
test('pickup framing survives 402x700 and 700x402: both actor slots, all five routes',()=>{
 for(const [w,h] of [[402,700],[700,402]])for(let route=0;route<5;route++)for(let slot=0;slot<2;slot++){
  const b=TYPES.car_team,extent=Math.max(w,h);
  for(const t of [b.grab-.17,b.grab,b.grab+.33,b.grab+.65]){
   const p=samplePose({...actorAt('car_team',t),route},slot);
   for(const pt of [p.head,p.parcel.center,...p.hands,...p.feet]){
    const a=project(pt);
    const x=w/2+(a.x-.5)*extent,y=h/2+(a.y-.5)*extent;
    assert.ok(x>12&&x<w-12&&y>8&&y<h-39,JSON.stringify({w,h,t,slot,route,x,y}));
   }
  }
 }
});
test('last steps into a parked vehicle and sit transition are continuous',()=>{
 for(const id of ['car_team','boss'])for(const slot of [0,1]){
  const entry=TYPES[id].dur-1.48;
  let last;
  for(let f=-48;f<54;f++){
   const p=samplePose({...actorAt(id,entry+f/60),route:3},slot);
   if(last)assert.ok(Math.hypot(...p.hips.map((x,i)=>x-last[i]))<.075);
   last=p.hips;
  }
 }
});
