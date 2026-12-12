import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {actorAt} from '../src/game/core.mjs';

// Verify the real geometry and rig in Node. Image decoding, rasterization and
// real-time visuals still require the browser; the test stubs image decoding only.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const file=await readFile(new URL('../assets/models/elevator-subject-low.glb',import.meta.url));
const source=(await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
const point=(a,n)=>a.bone[n].getWorldPosition(a.root.position.clone());
test('pinned Elevator Jump asset loads the original skin and distinct actor poses',()=>{
 assert.equal(createHash('sha256').update(file).digest('hex'),'b8d1c90bceba69f17e92de1e029696bf229a1214e56d78f4cecbc72aa230cd64');
 const a=createElevatorRig(source,0x252039),b=createElevatorRig(source,0x573333);
 const idle=samplePose(actorAt('sprinter',.55)),grip=samplePose(actorAt('sprinter',2.55)),carried=samplePose(actorAt('sprinter',2.97),0,{reactionAge:.19});
 a.pose(idle);b.pose(grip);
 assert.ok(point(a,'Head').y-point(b,'Head').y>.6);
 const fixed=point(b,'Head').clone();
 a.pose(carried);assert.ok(point(b,'Head').distanceTo(fixed)<1e-8);
 for(const [i,s] of ['r','l'].entries()){
  const wrist=point(a,'Hand_'+s),target=a.root.position.clone().fromArray(carried.hands[i]);
  assert.ok(wrist.distanceTo(target)<.079);
  const shin=point(a,'Shin_'+s),ankle=point(a,'Foot_'+s);
  assert.ok(shin.distanceTo(ankle)>.43&&shin.distanceTo(ankle)<.48);
 }
 let fear=0;a.root.traverse(m=>{if(m.morphTargetDictionary)fear=Math.max(fear,m.morphTargetInfluences[m.morphTargetDictionary.Fear]??0)});
 assert.ok(fear>.4);
});
test('actual reused skeleton ankle also holds within 1 mm during consecutive planted run frames',()=>{
 const rig=createElevatorRig(source,0x252039),sameFoot=(i)=>rig.bone['Foot_'+['r','l'][i]].getWorldPosition(rig.root.position.clone());
 let old,count=0,max=0;
 for(let frame=0;frame<260;frame++){
  const p=samplePose({...actorAt('scooter',frame/60),route:2});rig.pose(p);
  const feet=[sameFoot(0),sameFoot(1)];
  if(old)for(let i=0;i<2;i++)if(p.planted[i]&&old.p.planted[i]){
   max=Math.max(max,Math.hypot(feet[i].x-old.feet[i].x,feet[i].z-old.feet[i].z));count++;
  }
  old={p,feet};
 }
 assert.ok(count>65);assert.ok(max<.001,`world-space movement: ${max}m`);
});
