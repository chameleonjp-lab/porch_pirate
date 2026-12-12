import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.min.js';
import {softwareRenderer} from '../src/render/fallback.mjs';
import {CAM,project,selectLens} from '../src/render/doorcam.mjs';
import {excavation,RADIUS,pitDepth} from '../src/render/excavation.mjs';
import {createColorPop} from '../src/render/color-pop.mjs';

function view(site,zoom){
 const W=256,scene=new T.Scene(),pit=excavation();
 const camera=new T.PerspectiveCamera(zoom?CAM.zoomFov:CAM.fov,1,.06,60);
 camera.position.set(...selectLens(site));camera.lookAt(...CAM.aim);
 let image;
 const ctx={createImageData:()=>image={data:new Uint8ClampedArray(W*W*4)},putImageData(){}};
 const renderer=softwareRenderer({getContext:()=>ctx});
 renderer.resize(W);scene.add(pit.hole);
 const probe=new T.Mesh(new T.BoxGeometry(.56,.64,.4),new T.MeshBasicMaterial({color:0x00ff00}));
 scene.add(probe);
 function paint(center,age,level,height){
  const [x,y,z]=center;
  probe.visible=height!=null;
  probe.position.set(x,y+height,z);
  pit.update(center,age,11,pitDepth(level));
  renderer.render(scene,camera);
  const mask=[];
  for(let i=0;i<W*W;i++)if(image.data[i*4+3])mask.push(i);
  const greens=mask.filter(i=>image.data[i*4+1]>200);
  return {mask,greens};
 }
 return {paint,W};
}

test('the open rim stays at grade at 0.58, 2.30 and 9.17 s, including after the visit animation',()=>{
 for(const [site,zoom,center] of [[0,false,[-3.25,.047,2.29]],[4,true,[-3.25,.047,.2,1.72,1.29]]]){
  const {paint,W}=view(site,zoom);
  const [x,y,z,rx=RADIUS,rz=RADIUS]=center;
  const lower=Math.max(...Array.from({length:180},(_,i)=>{
   const t=i*Math.PI/90;
   return W*project([x+rx*1.14*Math.cos(t),y,z+rz*1.14*Math.sin(t)],zoom).y;
  }));
  const initial=paint(center,.58,1).mask;
  assert.ok(initial.length>160);
  assert.ok(Math.floor(initial.at(-1)/W)<=lower+1,'no soil below the front edge');
  for(const level of [1,5,9])for(const age of [.58,2.30,9.17,12]){
   const {mask,greens}=paint(center,age,level,.34-pitDepth(level));
   assert.equal(greens.length,0,'underground probe visible');
   assert.deepEqual(mask,initial,'the opening changed with the depth or time');
  }
  assert.ok(paint(center,8,9,.31).greens.length>20,'a climbing subject should reappear');
 }
});

test('a burst under the opaque ground emits only the particles that clear it',t=>{
 const hole=[-3,.047,2],drawn=[];
 const ctx={save(){},restore(){},rotate(){},clearRect(){},translate(x,y){drawn.push([x,y])},fillRect(){}};
 const doc=globalThis.document;
 t.after(()=>{if(doc)globalThis.document=doc;else delete globalThis.document});
 globalThis.document={createElement:()=>({setAttribute(){},getContext:()=>ctx})};
 const layer=createColorPop({append(){}});
 const particle={id:1,x:-3,y:-.22,z:2,start:0,stop:1,drag:1,wind:0,gravity:9.81,vx:0,vy:4,vz:0,size:.02,spin:0};
 const spray={kit:2,hole,particles:[particle]};
 for(const time of [0,.15,.83])layer.draw(spray,time,false,'#ffaabb');
 assert.equal(drawn.length,1);
 assert.ok(drawn[0][1]<project(hole).y*1152);
});

test('a buried double burst sends two short plumes above grade and preserves the original hits',t=>{
 const doc=globalThis.document;
 t.after(()=>{if(doc)globalThis.document=doc;else delete globalThis.document});
 const points=[];
 const ctx={translate:(x,y)=>points.push([x,y]),createLinearGradient:()=>({addColorStop(){}})};
 for(const key of ['save','restore','rotate','beginPath','moveTo','bezierCurveTo','quadraticCurveTo','closePath','fill','ellipse','clearRect'])ctx[key]=()=>{};
 globalThis.document={createElement:()=>({setAttribute(){},getContext:()=>ctx})};
 const layer=createColorPop({append(){}});
 const spray={kit:3,seed:9,hole:[-3,.047,2],particles:[],contacts:[],
  bursts:[{at:[-3,-1,2],delay:0},{at:[-3,-1,2],delay:.81}]};
 const initial=structuredClone(spray);
 function frame(time,reduced=false){
  points.length=0;
  layer.draw(spray,time,false,'#159bce',reduced);
  return points.slice();
 }
 assert.equal(frame(.04).length,0);
 const first=frame(.37);
 assert.ok(first.length>5);
 assert.equal(frame(.8).length,0);
 assert.ok(frame(1.18).length>5);
 assert.equal(frame(1.75).length,0);
 assert.deepEqual(frame(.37),first,'seeking should reproduce exactly the same spray');
 assert.ok(frame(.37,true).length<first.length);
 assert.deepEqual(spray,initial);
});
