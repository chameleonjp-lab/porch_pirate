import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three/three.module.min.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {actorAt,rangeExit,TYPES,outcome,carTravel} from '../src/game/core.mjs';
import {performanceFor} from '../src/animation/performance.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {sensorSize} from '../src/ui/viewport.mjs';
import {makeScene} from '../src/render/scene.mjs';
import {convertible} from '../src/render/convertible.mjs';
import {VIEW} from '../src/render/doorcam.mjs';
import {DEVIL} from '../src/game/devil.mjs';
import {LOVE} from '../src/game/love.mjs';
import {SQUAD,PATROL,GHOST} from '../src/game/patrol.mjs';

test('reduced motion starts from the exact last tracked frame, even for special reactions',()=>{
 for(const [w,h] of [[320,568],[390,844],[402,874],[430,932],[874,402]]){
  const ui={scene:{clientWidth:w,clientHeight:h,getBoundingClientRect:()=>({width:w,height:h})},reaction:{style:{},dataset:{}}};
  for(const zoom of [true,false])for(const [id,route] of [['motorbike',2],['sprinter',1],['duo',0],['car_team',0]]){
   const a=actorAt(id,rangeExit(id,route,5)-.01,4,0,route,9);
   const before=closeup(ui,a,null,0,zoom,true)?.dx??0;
   for(const kit of [0,3,DEVIL,LOVE,PATROL,SQUAD,GHOST]){
    const plan=performanceFor(a,{kit});
    const start=closeup(ui,a,plan,0,zoom,true);
    const next=closeup(ui,a,plan,1/60,zoom,true);
    const key=[w,id,kit,zoom].join('/');
    assert.equal(start.scale,1,key);
    assert.ok(Math.abs(start.dx-before)<1e-9,key);
    assert.ok(Math.abs(next.dx-before)*sensorSize(w,h,zoom)<1,key);
   }
  }
 }
});

test('ink on the convertible stays with the seats when the driver resumes driving',()=>{
 const a=actorAt('duo',rangeExit('duo',1,5)-.01,4,0,1,9);
 const {spray}=outcome(a,3,{seed:42});
 const [hit]=spray.groups.inside;
 const {car,paint}=convertible();
 const hue='#12ffeb';
 for(const distance of [0,1.25,6]){
  const travel=carTravel(a)+distance;
  car.position.set(VIEW.lane[0]+travel,0,VIEW.lane[2]);
  paint({travel,inside:hue,hits:[hit],ms:Infinity});
  const stain=car.children.find(m=>m.visible&&m.material?.color.getHexString()===hue.slice(1));
  assert.ok(Math.abs(stain.getWorldPosition(new T.Vector3()).x-hit.x-distance)<1e-9);
 }
});

test('long sessions reuse consecutive models and release old textures, skeletons and geometry',async t=>{
 // Exercise production scene setup and posing with the original GLB. Skip rasterization.
 const save={};
 function install(key,value){save[key]=globalThis[key];globalThis[key]=value}
 t.after(()=>{for(const [k,v] of Object.entries(save))if(v===undefined)delete globalThis[k];else globalThis[k]=v});
 install('self',globalThis);
 install('createImageBitmap',async()=>({width:4,height:4,close(){}}));
 install('devicePixelRatio',1);
 install('Image',class{width=1254;height=1254;set src(_){queueMicrotask(()=>this.onload())}});
 install('document',{createElement(){
  const canvas={style:{}},noop=()=>{},gradient=()=>({addColorStop:noop});
  const ctx=new Proxy({canvas,createImageData:()=>({data:{fill:noop}}),getImageData:()=>({data:new Uint8ClampedArray(0)}),
   createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??noop});
  canvas.getContext=k=>k==='2d'?ctx:null;
  return canvas;
 }});
 const file=await readFile(new URL('../assets/models/porch-subject.glb',import.meta.url));
 const asset=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
 t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>asset);
 let world,stamp=0;
 t.mock.method(T.Scene.prototype,'traverseVisible',function(){world=this});
 const scene=makeScene({append(){},clientWidth:402,clientHeight:874});
 async function visit(id){
  scene.setup({weather:'sunny',actors:[id],crew:TYPES[id].car});
  assert.equal(await scene.ready,true);
  scene.frame([actorAt(id,TYPES[id].grab,4)],stamp++,0,0);
  const models=world.children.filter(o=>o.getObjectByName('Hips'));
  assert.equal(models.length,TYPES[id].car?2:1,id);
  return models[0];
 }
 const first=await visit('sprinter');
 const disposals=[];
 let skin;
 first.traverse(o=>{if(o.isSkinnedMesh&&/Skin/.test(o.material.name))skin=o});
 for(const resource of [skin.material.map,skin.geometry,skin.skeleton,skin.material.userData.ink.mask])
  disposals.push(t.mock.method(resource,'dispose'));
 assert.equal(await visit('sprinter'),first);
 assert.ok(disposals.every(f=>f.mock.callCount()===0));
 await visit('motorbike');
 await visit('car_team');
 assert.ok(disposals.every(f=>f.mock.callCount()===1));
 assert.notEqual(await visit('sprinter'),first);
});
