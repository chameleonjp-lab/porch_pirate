import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,carTravel,outcome,rangeExit,TYPES} from '../src/game/core.mjs';
import {convertible} from '../src/render/convertible.mjs';
import {VIEW} from '../src/render/doorcam.mjs';
import {impactContext} from '../src/game/play-rules.mjs';

test('actual convertible stains stay in the seat when the car resumes, including a moving trigger',()=>{
 const {car,paint}=convertible();
 for(const when of [TYPES.duo.dur-1,rangeExit('duo',0,5)-.01]){
  const a=actorAt('duo',when,4,0,0,9),travel=carTravel(a);
  const e={actors:['duo'],crew:true,delay:0};
  const {spray}=outcome(a,3,{...impactContext(a,0,e,when,{},3),seed:31});
  const hits=spray.groups.inside;
  assert.ok(hits.length>0);
  const stain=car.children.at(-36);
  const at=distance=>{
   car.position.set(VIEW.lane[0]+distance,0,VIEW.lane[2]);
   paint({travel:distance,hits,inside:'#ef3311',ms:Infinity});
   assert.ok(stain.visible);
   return stain.position.x;
  };
  const start=at(travel);
  assert.ok(Math.abs(start-(hits[0].x-VIEW.lane[0]-travel))<1e-8);
  assert.ok(Math.abs(at(travel+3.25)-start)<1e-8,'stain left the seat as the car moved');
 }
});

test('the loaded rigs only follow active roles through 200 consecutive days',async()=>{
 const {releaseVisitors}=await import('../src/render/scene.mjs');
 const {daySpec}=await import('../src/game/core.mjs');
 const actors=new Map();
 let created=0,released=0,peak=0;
 for(let n=1;n<=200;n++)for(const event of daySpec(n).events){
  const kit=[8,7,0,8][n%4],id=event.actors[0];
  releaseVisitors(actors,{...event,kit});
  const expected=[id];
  if(event.bystander)expected.push('passer');
  if(event.crew)expected.push(id==='duo'?'dj':'partner');
  if(kit===8)expected.push('officer0','officer1','officer2','officer3');
  if(kit===7)expected.push('patrol');
  for(const key of expected)if(!actors.has(key)){
   actors.set(key,{dispose(){released++}});created++;
  }
  assert.deepEqual(new Set(actors.keys()),new Set(expected));
  peak=Math.max(peak,actors.size);
 }
 assert.ok(peak<=7);
 releaseVisitors(actors,{});
 assert.equal(created,released);
});

test('ground ink reuses the same shape across lens changes and discards it on the next visit',async t=>{
 const previous={document:globalThis.document,Path2D:globalThis.Path2D};
 t.after(()=>{for(const [k,v] of Object.entries(previous))if(v)globalThis[k]=v;else delete globalThis[k]});
 let paths=0,lines=0;
 const xs=[];
 globalThis.Path2D=class {constructor(){paths++}lineTo(){lines++}};
 globalThis.document={createElement(){
  const canvas={style:{}};
  const ctx=new Proxy({canvas,translate(x){xs.push(x)}},{get:(o,k)=>o[k]??(()=>{})});
  canvas.getContext=()=>ctx;
  return canvas;
 }};
 const {locationArt}=await import('../src/render/location.mjs');
 const stage=locationArt({append(){}});
 const hit={x:-3,y:.05,z:1,w:.1,d:.15,phi:.3,hitMs:50};
 stage.splash('#123456',[hit],100);
 stage.begin(false,149,false);
 assert.equal(paths,0);
 for(let i=0;i<240;i++)stage.begin(i===1,200+16*i,false,{dx:.1,dy:.02,scale:1.2});
 assert.equal(paths,1);assert.equal(lines,21);assert.equal(xs.length,240);
 assert.notEqual(xs[0],xs[1]);assert.equal(xs[0],xs[2]);
 // setup resets the current slate synchronously, before the background loads.
 globalThis.Image=class {set src(v){queueMicrotask(()=>this.onerror())}};
 t.after(()=>delete globalThis.Image);
 await stage.setup({weather:'unavailable'});
 stage.begin(false,5000,false);assert.equal(xs.length,240);
});

test('detailed skin for WebGL, compact skin for software, with both failure directions covered',async t=>{
 const {GLTFLoader}=await import('../vendor/three/GLTFLoader.js');
 const {loadElevatorBody}=await import('../src/render/elevator-rig.mjs');
 let urls=[],fails=0;
 t.mock.method(GLTFLoader.prototype,'loadAsync',async url=>{
  urls.push(new URL(url).pathname.split('/').at(-1));
  if(fails-->0)throw Error('unavailable');
  return {scene:'loaded'};
 });
 for(const software of [false,true]){
  const order=['porch-subject.glb','elevator-subject-low.glb'];
  if(software)order.reverse();
  for(const n of [0,1,2]){
   urls=[];fails=n;
   const loaded=loadElevatorBody(software);
   if(n===2)await assert.rejects(loaded,/unavailable/);
   else assert.equal(await loaded,'loaded');
   assert.deepEqual(urls,order.slice(0,n+1));
  }
 }
});
