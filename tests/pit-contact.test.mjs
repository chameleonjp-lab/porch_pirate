import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';
import {actorAt,TYPES} from '../src/game/core.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {performanceFor,burstInPit,act} from '../src/animation/performance.mjs';
import {pitOrigin,RADIUS} from '../src/render/excavation.mjs';
import {exitSpot} from '../src/animation/pit-sequence.mjs';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const file=await readFile(new URL('../assets/models/porch-subject.glb',import.meta.url));
const source=(await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
const rig=createElevatorRig(source,0xffffff);

function scenario(id,level,kit,peer=false){
 const a=actorAt(id,({sprinter:4.32,duo:9.7,cruiser:5.46,scooter:5.46})[id]??TYPES[id].grab+1.84,4,0,3,level);
 const base=performanceFor(a,{kit:4,take:31,ghostRoute:'ride'});
 const q=samplePose(a);base.pitCenter=pitOrigin(q.hips,true,q.board,TYPES[id].car?partnerPose(a).hips:null);
 const plan=kit===4?base:burstInPit(base,kit,1.48),{edge}=exitSpot(plan,peer),{lead,climb,peerLead,peerSpan}=plan.exit;
 const dur=peer?peerSpan:climb,start=peer?peerLead:lead;

 function pose(u){
  const time=start+u*dur;
  const p=act(samplePose(a),a,plan,time,false,false);
  rig.pose(peer?act(partnerPose(a),a,{...plan,carrier:p,partnerDispatch:p.dispatch},time,false,true):p);
 }
 return {pose,dur,edge,pit:plan.pitCenter};
}
 const pt=n=>rig.bone[n].getWorldPosition(rig.root.position.clone());

test('both hands stay on the curved rim as weight shifts, including the outer hand of each partner',()=>{
 for(const id of ['sprinter','duo','scooter','motorbike'])for(const level of [1,5,9]){
  for(const peer of id==='duo'?[true,false]:[false]){
   const {pose,pit}=scenario(id,level,0,peer);
   const [x,y,z,rx=RADIUS,rz=RADIUS]=pit;
   const hold={};
   for(let tick=39;tick<=64;tick++){
    pose(tick/100);
    for(const side of ['r','l']){
     const wrist=pt('Hand_'+side),finger=pt('Finger3_2_'+side);
     const radial=Math.hypot((finger.x-x)/rx,(finger.z-z)/rz);
     const where=[id,level,peer,tick,side].join('/');
     assert.ok(radial>=1&&radial<1.2,where+' palm over the opening '+radial);
     assert.ok(finger.y-y>.02&&finger.y-y<.086,where+' knuckle height '+(finger.y-y));
     hold[side]??=wrist;
     assert.ok(hold[side].distanceTo(wrist)<.022,where+' sliding wrist');
    }
   }
  }
 }
});

test('climb and turn contain no one-frame launches or arm flips on the actual rig',()=>{
 for(const kit of [0,4,7,8,9]){
  const {pose,dur,edge}=scenario('sprinter',9,kit);
  let last;
  for(let i=0;i<=(dur+.52)*60;i++){
   pose(i/(60*dur));
   const frame=['Hips','Hand_r','Hand_l','Foot_r','Foot_l'].map(pt);
   if(last){
    const dy=(frame[0].y-last[0].y)*60;
    assert.ok(dy<(kit===8?3.1:2.55),'upward speed '+[kit,i,dy]);
    for(const [j,bone] of frame.entries())
     assert.ok(bone.distanceTo(last[j])<.15,'sudden motion '+[kit,i,j,bone.distanceTo(last[j])]);
   }
   assert.ok(frame[0].y-edge[1]<1.09,'hip overshoot');
   last=frame;
  }
 }
});

test('the knees stay tucked and the leading boot clears the lip before the trailing boot',()=>{
 for(const [id,peer] of [['sprinter',false],['duo',true],['duo',false],['scooter',false]]){
  for(const level of [1,5,9]){
   const {pose,edge}=scenario(id,level,0,peer);
   const [first,last]=peer?['l','r']:['r','l'];
   pose(.45);
   assert.ok(pt('Shin_r').distanceTo(pt('Shin_l'))<.82);
   pose(.66);
   assert.ok(pt('Foot_'+first).y>edge[1]+.05);
   assert.ok(pt('Foot_'+last).y<edge[1]-.08);
   for(const t of [.86,.93,1]){
    pose(t);
    const left=pt('Foot_l'),right=pt('Foot_r');
    assert.ok(Math.min(left.y,right.y)>edge[1]+.055);
    assert.ok(Math.min(left.y,right.y)<edge[1]+.093);
   }
  }
 }
});
