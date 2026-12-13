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
 for(const [w,h] of [[402,874],[320,568],[430,932],[874,402]])for(const zoom of [false,true]){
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

test('the backdrop cannot slide separately from ground paint at the edge',()=>{
 const ui=display(402,874),a=late('sprinter',1),plan=performanceFor(a,{kit:0});
 for(const time of [-1,0,.2,.4,.8,plan.duration-.2]){
  closeup(ui,a,time<0?null:plan,time,true,false);
  assert.equal(ui.scene.style['--plate'],undefined);
 }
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
 const drop={id:1,x,y,z,start:0,stop:1,vx:0,vy:0,vz:0,wind:0,gravity:0,drag:1,size:.02,spin:0};
 pop.draw({kit:2,particles:[drop]},.2,true,'#1177cc',false,0,focus);
 assert.ok(hit&&Math.abs(hit[0]/canvas.width-(.5+p.x/2))<1e-8&&Math.abs(hit[1]/canvas.height-(.5-p.y/2))<1e-8);
});
