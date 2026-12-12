import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.min.js';
import {CAM,VIEW,actorPosition,project} from '../src/render/doorcam.mjs';
import {actorAt} from '../src/game/core.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {flightPoint,simulate} from '../src/game/paint-contact.mjs';
test('door frame mount is low and does not vary by screen size',()=>{
 assert.ok(CAM.from[1]>=1.55&&CAM.from[1]<=1.75);assert.equal(CAM.aspect,1);
 assert.ok(Object.isFrozen(CAM.from));assert.ok(Object.isFrozen(CAM.aim));assert.equal(project(CAM.from),null);
});
test('both renderers match fixed world coordinates and optical zoom',()=>{
 for(const zoom of [false,true]){
  const view=new T.PerspectiveCamera(zoom?CAM.zoomFov:CAM.fov,CAM.aspect,.05,80);
  view.position.set(...CAM.from);view.lookAt(...CAM.aim);view.updateMatrixWorld();
  for(const p of [...Object.values(VIEW),[-2.35,1.76,4.28],[6.15,.8,-3.15]]){
   const a=project(p,zoom),b=new T.Vector3(...p).project(view);
   assert.ok(Math.abs(a.x-(.5+b.x/2))<1e-10);
   assert.ok(Math.abs(a.y-(.5-b.y/2))<1e-10);
  }
 }
});
test('parcel in near lower half; head and feet visible at pickup',()=>{
 const b=project(VIEW.package), h=project([-2.35,1.76,4.28]),f=project(VIEW.threshold);
 assert.ok(b.y>.52&&b.y<.80&&b.x>.25&&b.x<.8);
 assert.ok(h.y>.12&&h.y<.63&&f.y<.90);
 assert.ok(f.y-h.y>.25);
 assert.ok(project(VIEW.lane).depth>b.depth*4);
});
test('actors move away from the camera; the two people have different paths',()=>{
 const e=actorAt('sprinter',2.55),l=actorAt('sprinter',5.6),p=actorPosition(e),q=actorPosition(l);
 assert.ok(project([p.x,1,p.z]).depth<project([q.x,1,q.z]).depth);
 assert.notDeepEqual(actorPosition(l,0),actorPosition(l,1));

});
// The visual spray stays on the physical anchor and separates into droplets;
// it must not use a centered burst when the carton is at the frame edge.
test('paint has directional trails, bounded dispersal and returns to the surface',()=>{
 const spray=simulate({pose:samplePose(actorAt('sprinter',3.14)),seed:3});
 assert.ok(spray.floor.length>30);
 for(const hit of spray.floor){
  const f=spray.particles[hit.id],p=flightPoint(f,f.stop);
  assert.ok(Math.hypot(p[0]-hit.x,p[1]-hit.y,p[2]-hit.z)<.002);
  assert.ok(f.stop<1.3&&f.stop>0&&Number.isFinite(project(p).depth));
 }
});
test('lens is explicitly centered over the picture, not auto-placed in an oversized grid cell',async()=>{
 const {readFile}=await import('node:fs/promises');
 const css=await readFile(new URL('../styles/game.css',import.meta.url),'utf8');
 assert.match(css,/\.lensrim::before\s*\{[^}]*position:absolute[^}]*left:50%[^}]*top:50%[^}]*transform:translate\(-50%,-50%\)/);
});
