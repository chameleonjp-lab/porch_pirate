import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {samplePose} from '../src/animation/pickup.mjs';
import {angle,offset,stride} from '../src/animation/stride.mjs';
import {travelPose,curbPath} from '../src/animation/travel.mjs';
import {stopZ} from '../src/animation/encounters.mjs';
import {exitPose,supportOfficer,post} from '../src/animation/officer-step.mjs';
import {porchFloor} from '../src/render/doorcam.mjs';
import {TYPES} from '../src/game/cast.mjs';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';

const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function checkSides(p,tag){
 const yaw=p.yaw+p.hipTurn;
 for(const [i,[x,y,z]] of p.feet.entries()){
  const lateral=(x-p.hips[0])*Math.cos(yaw)-(z-p.hips[2])*Math.sin(yaw);
  assert.ok(lateral*(2*i-1)>.01,tag+' crossed foot '+i);
  assert.ok(y>=porchFloor(x,z)+.074,tag+' low ankle '+i);
 }
}

test('both ankles stay on their own side and above the steps along all five routes',()=>{
 for(const [id,b] of Object.entries(TYPES))for(const partner of b.car?[false,true]:[false])for(let route=0;route<5;route++){
  for(let frame=0;frame<60*b.dur;frame++){
   const p=samplePose({id,partner,route,local:frame/60});
   if(!p.sitting&&!p.steer)checkSides(p,[id,partner,route,frame].join('/'));
  }
 }
});

test('officers take alternating steps from either door and settle at the same time',()=>{
 for(const side of [-1,1]){
  const landings=[],goal=[-side*1.26,.64];
  let old,stopped;
  for(let frame=34;frame<=120;frame++){
   const p=supportOfficer(exitPose([0,-1.82],goal,frame/60,side,0,-side*1.46));
   checkSides(p,'exit '+side+'/'+frame);
   for(const [i,down] of p.contact.entries())if(old&&down&&!old.contact[i])landings.push(i);
   if(frame>=95){
    assert.deepEqual(p.contact,[true,true]);
    assert.ok(Math.hypot(p.hips[0]-goal[0],p.hips[2]-goal[1])<1e-6);
    if(stopped)assert.deepEqual(p.feet,stopped);
    stopped=p.feet;
   }
   old=p;
  }
  assert.ok(landings.length>=3&&landings.length<=4);
  assert.ok(landings.every((v,i)=>!i||v!==landings[i-1]));
 }
});

test('the four patrol doors lead to stationary foot contacts through the final turn',()=>{
 for(const pair of [true,false])for(const z of pair?[.4,1,1.35,1.68]:[-.46,0,1.5,2.5]){
  const r={pair,x:-2,z};
  for(const i of [0,1])for(const seat of [0,1]){
   const side=i?1:-1,door=[r.x+side*(2.58+(seat?.58:-.41)),stopZ(r)-.21*i+.79];
   const goal=post(r,i,seat),face=Math.atan2(r.x-goal[0],r.z-goal[1]);
   let old,held=0;
   for(let frame=34;frame<=96;frame++){
    const p=supportOfficer(exitPose(door,goal,frame/60,side,seat,face));
    for(let j=0;j<2;j++)if(p.contact[j]&&old?.contact[j]){
     assert.ok(gap(p.feet[j],old.feet[j])<.004,[pair,z,i,seat,frame,j].join('/'));
     held++;
    }
    old=p;
   }
   assert.ok(held>16);
  }
 }
});

test('both feet turn around fixed heel or toe contacts without twisting or crossing at pickup',()=>{
 let pivots=0;
 for(const [id,b] of Object.entries(TYPES))for(const partner of b.car?[false,true]:[false])for(let route=0;route<5;route++){
  const go=b.grab+(partner?-.31:.34);
  for(let frame=0;frame<90;frame++){
   const p=samplePose({id,partner,route,local:go+frame/120}),yaw=p.yaw+p.hipTurn;
   for(const [i,foot] of p.feet.entries()){
    if(!p.contact[i])continue;
    const s=p.steps[i],turn=p.footYaw[i],pitch=p.footPitch[i],tag=[id,partner,route,frame,i].join('/');
    assert.ok(Math.abs(angle(yaw,turn))<.72,tag);
    assert.ok(((foot[0]-p.hips[0])*Math.cos(yaw)-(foot[2]-p.hips[2])*Math.sin(yaw))*(i*2-1)>.018,tag);
    if(!s.swivel||Math.abs(pitch)<.001)continue;
    const end=s.heel?-.09:.20;
    const contact=offset(foot,turn,0,-.0755*Math.cos(pitch)-end*Math.sin(pitch),end*Math.cos(pitch)-.0755*Math.sin(pitch));
    assert.ok(gap(contact,offset(s.at,s.yaw,0,0,end))<1e-6,tag);
    pivots++;
   }
  }
 }
 assert.ok(pivots>1800);
});

test('driveway clearance joins the turn into the street without jumping sideways',()=>{
 for(const id of ['sprinter','scout','runner','cautious','impostor'])for(let route=0;route<5;route++){
  const {path}=stride({id,route,local:0}).info;
  let old=path(TYPES[id].dur-1.1);
  for(let i=1;i<195;i++){
   const p=path(TYPES[id].dur-1.1+i/120);
   assert.ok(gap(p.root,old.root)<.034,id+'/'+route);
   assert.ok(Math.abs(angle(p.yaw,old.yaw))<.043,id+'/'+route);
   old=p;
  }
 }
});

test('the same distance gives the same joints on replay and planted shoes stay on a curve',()=>{
 for(const sign of [-1,1]){
  const at=curbPath(-3,1,sign,1.74,.86);
  let old,held=0,flight=0;
  for(let frame=0;frame<160;frame++){
   const distance=frame*.04,{x,z,yaw}=at(distance);
   const pose=t=>travelPose(x,z,yaw,t,false,{distance,at,pace:.99});
   const p=pose(frame/60);
   assert.deepEqual(p.feet,pose(13-frame/30).feet);
   checkSides(p,'curve '+sign+'/'+frame);
   if(!p.contact.some(Boolean))flight++;
   for(let i=0;i<2;i++)if(p.contact[i]&&old?.contact[i]){
    assert.ok(gap(p.feet[i],old.feet[i])<1e-8);
    held++;
   }
   old=p;
  }
  assert.ok(held>80&&flight>25);
 }
});

test('the real knee bends in the same plane when equivalent shoe angles straddle pi',async()=>{
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>({width:2,height:2,close(){}});
 const file=await readFile(new URL('../assets/models/porch-subject.glb',import.meta.url));
 const gltf=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
 const rig=createElevatorRig(gltf.scene,'#263446');
 const knees=p=>{
  rig.pose(p);
  return ['r','l'].map(s=>rig.bone['Shin_'+s].getWorldPosition(rig.root.position.clone()).toArray());
 };
 const p=samplePose({id:'runner',local:5.5,route:2});
 const a=knees(p),b=knees({...p,footYaw:p.footYaw.map((v,i)=>v+(2*i-1)*Math.PI*2)});
 for(let i=0;i<2;i++)assert.ok(gap(a[i],b[i])<1e-6);
});
