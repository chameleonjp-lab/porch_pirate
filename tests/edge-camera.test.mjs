import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.min.js';
import {actorAt,rangeExit,carTravel} from '../src/game/core.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {performanceFor} from '../src/animation/performance.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {sensorSize} from '../src/ui/viewport.mjs';
import {CAM,VIEW,project} from '../src/render/doorcam.mjs';
import {createColorPop} from '../src/render/color-pop.mjs';

function display(width,height){
 const style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};
 return {scene:{clientWidth:width,clientHeight:height,style,getBoundingClientRect:()=>({width,height})},
  reaction:{style:{},dataset:{}},colorLayer:{style:{}}};
}
const late=(id,route)=>actorAt(id,rangeExit(id,route,5)-.01,4,0,route,9);
const identity={dx:0,dy:0,scale:1};

test('the point of impact does not whip offscreen during the push in or pull back',()=>{
 for(const [w,h] of [[402,874],[390,844],[320,568],[430,932],[874,402]])for(const zoom of [false,true]){
  const ui=display(w,h),size=sensorSize(w,h,zoom);
  for(const id of ['sprinter','motorbike','duo','car_team'])for(const route of [1,2]){
   const a=late(id,route),plan=performanceFor(a,{kit:0},0,'protest');
   const anchor=a.inCar?[VIEW.lane[0]+carTravel(a),1,VIEW.lane[2]]:samplePose(a).hips;
   let last;
   for(const time of [-1,...Array.from({length:43},(_,i)=>i/60),
    ...Array.from({length:43},(_,i)=>plan.duration-(42-i)/60)]){
    const view=closeup(ui,a,time<0?null:plan,time,zoom,false)??identity;
    const x=((project(anchor,zoom).x-.5)*view.scale+view.dx)*size;
    const msg=[id,route,w,zoom,time,x].join(' / ');
    assert.ok(Math.abs(x)<w/2,msg);
    if(time<.7||time>plan.duration-.70)assert.ok(last==null||Math.abs(x-last)<w*.09,msg);
    last=x;
   }
  }
 }
});

test('the background, column and wet ground use the same camera through the entire shot',async t=>{
 const {locationArt}=await import('../src/render/location.mjs');
 const previous={document:globalThis.document,Image:globalThis.Image};
 t.after(()=>{for(const [k,v] of Object.entries(previous))if(v)globalThis[k]=v;else delete globalThis[k]});
 globalThis.Image=class{width=1254;height=1254;set src(url){this.onload()}};
 const frames={};
 globalThis.document={createElement(){
  const canvas={style:{}};
  const ctx={canvas,save(){},restore(){},resetTransform(){},clearRect(){},beginPath(){},clip(){},
   drawImage(){},moveTo(){},lineTo(){},closePath(){},translate(){},fillRect(){},
   createPattern:()=>({}),createLinearGradient:()=>({addColorStop(){}}),
   setTransform(...matrix){frames[canvas.className]=matrix}
  };
  canvas.getContext=()=>ctx;
  return canvas;
 }};
 const stage=locationArt({append(){}});await stage.setup({weather:'sunny'});

 const ui=display(402,874),a=late('sprinter',1),plan=performanceFor(a,{kit:0});
 for(const zoom of [false,true])for(const time of [-1,0,.2,.4,.8,plan.duration-.2]){
  const focus=closeup(ui,a,time<0?null:plan,time,zoom,false);
  stage.begin(zoom,100,false,focus);
  const point=samplePose(a).hips;
  const xy=(layer,z)=>{
   const [k,,,h,x,y]=frames[layer],p=project(point,z);
   return [k*p.x+x/1254,h*p.y+y/1254];
  };
  const [x,y]=xy('ground',zoom),[u,v]=xy('background',false);
  assert.ok(Math.hypot(x-u,y-v)<1e-9);
  assert.equal(ui.scene.style['--plate'],undefined);
 }
 const mid=actorAt('sprinter',4,4,0,1);
 stage.begin(true,100,false,closeup(ui,mid,performanceFor(mid,{kit:0}),.32,true,false));
 assert.deepEqual(frames.column,frames.background);
});

test('a droplet outside the original square lands at the same pixel as the 3D camera',t=>{
 const a=late('sprinter',1),plan=performanceFor(a,{kit:0});
 const focus=closeup(display(402,874),a,plan,.3,true,false);
 const [x,y,z]=samplePose(a).hips;
 assert.ok(project([x,y,z],true).x>1);
 const camera=new T.PerspectiveCamera(CAM.zoomFov,1,.06,60);
 camera.position.fromArray(CAM.from);camera.lookAt(...CAM.aim);camera.updateMatrixWorld();
 const {dx,dy,scale}=focus;
 camera.setViewOffset(1,1,.5-(.5+dx)/scale,.5-(.5+dy)/scale,1/scale,1/scale);
 const p=new T.Vector3(x,y,z).project(camera);
 let hit,transform=[1,0,0,1,0,0];
 const ctx={setTransform(...v){transform=v},save(){},restore(){},rotate(){},fillRect(){},translate(u,v){
  hit=[transform[0]*u+transform[4],transform[3]*v+transform[5]];
 }};
 const canvas={setAttribute(){},getContext:()=>ctx};
 const old=globalThis.document;
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 globalThis.document={createElement:()=>canvas};
 const pop=createColorPop({append(){}});
 Object.assign(ctx,{createLinearGradient:()=>({addColorStop(){}}),beginPath(){},moveTo(){},bezierCurveTo(){},quadraticCurveTo(){},closePath(){},fill(){},ellipse(){}});
 const drop={id:1,x,y,z,start:0,stop:1,vx:0,vy:0,vz:0,wind:0,gravity:0,drag:1,size:.02,spin:0};
 pop.draw({kit:0,particles:[drop]},.2,true,'#1177cc',false,0,focus);
 assert.ok(hit&&Math.abs(hit[0]/canvas.width-(.5+p.x/2))<1e-8&&Math.abs(hit[1]/canvas.height-(.5-p.y/2))<1e-8);
});

test('a parked vehicle clears the line of sight on the left without flickering as the shot zooms',()=>{
 const ui=display(402,874);
 for(const zoom of [false,true])for(const id of ['sprinter','motorbike']){
  const a=late(id,2),plan=performanceFor(a,{kit:3});
  for(const time of [-1,0,.25,.7,1.4,plan.duration]){
   const view=closeup(ui,a,time<0?null:plan,time,zoom,false);
   assert.equal(view.clearDriveway,1);
  }
  const right=closeup(ui,late(id,1),null,0,zoom,false);
  assert.equal(right.clearDriveway,0);
  assert.equal(closeup(ui,actorAt(id,4.4,4,0,2),null,0,zoom,false)?.clearDriveway??0,0);
 }
});

test('the camera stops following the departing vehicle at the radio limit',()=>{
 const ui=display(402,874);
 for(const zoom of [false,true])for(const id of ['duo','boss','car_team']){
  const a=late(id,1);
  const after=dt=>closeup(ui,actorAt(id,a.end+dt,4,0,1),null,0,zoom,false);
  assert.deepEqual(after(0),after(1.8));
 }
});

test('triggering at a moving car never backs it up to the old camera boundary',async()=>{
 const {doorState}=await import('../src/animation/vehicle-reactions.mjs');
 const {GHOST,SQUAD,PATROL}=await import('../src/game/patrol.mjs');
 const {DEVIL}=await import('../src/game/devil.mjs');
 const {LOVE}=await import('../src/game/love.mjs');
 for(const id of ['duo','boss','car_team']){
  const a=late(id,0),travel=carTravel(a);
  assert.ok(travel>5);
  for(const kit of [LOVE,GHOST,SQUAD,PATROL,DEVIL]){
   const plan=performanceFor(a,{kit});
   for(const t of [0,.08,.24,.51,1.12]){
    const state=doorState(a,plan,t,{travel,opening:0,front:0});
    assert.ok(Math.abs(state.travel-travel)<1e-9,[id,kit,t,travel,state.travel].join('/'));
   }
  }
 }
});

test('a special reaction starts in the departing car and the pickup point stays nearby',async()=>{
 const {GHOST,SQUAD,PATROL}=await import('../src/game/patrol.mjs');
 const {DEVIL}=await import('../src/game/devil.mjs');
 const {LOVE}=await import('../src/game/love.mjs');
 const {arrestRoute}=await import('../src/animation/encounters.mjs');
 const {act}=await import('../src/animation/performance.mjs');
 const ui=display(402,874),a=late('duo',0);
 for(const kit of [LOVE,GHOST,SQUAD,PATROL,DEVIL]){
  const plan=performanceFor(a,{kit});
  const at=t=>closeup(ui,a,plan,t,true,false);
  assert.ok(Math.abs(at(0).dx-at(1/60).dx)<.02,'first frame '+kit);
  if(kit===SQUAD){
   const pose=act(samplePose(a),a,plan,6.3);
   const pickup=arrestRoute(pose.dispatch);
   assert.ok(Math.abs(pickup.x-VIEW.lane[0]-carTravel(a))<1);
  }
 }
});
