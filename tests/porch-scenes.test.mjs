import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three/three.module.min.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {actorAt,daySpec,TYPES,outcome} from '../src/game/core.mjs';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';
import {passerAt,actorsAt,impactContext} from '../src/game/play-rules.mjs';
import {project,VIEW} from '../src/render/doorcam.mjs';
import {samplePose,partnerPose,bystanderPose} from '../src/animation/pickup.mjs';
import {vehicleState} from '../src/render/scene.mjs';
import {isWoman,isFull} from '../src/render/portrait.mjs';
import {reactionSound,voices,createGameAudio} from '../src/audio/game-audio.mjs';
import {performanceFor} from '../src/animation/performance.mjs';
import {simulate} from '../src/game/paint-contact.mjs';
import {offset} from '../src/animation/stride.mjs';
const gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const read=name=>readFile(new URL('../'+name,import.meta.url));
const bin=await read('assets/models/porch-subject.glb');
const source=(await new GLTFLoader().parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'')).scene;
const rig=createElevatorRig(source,'#bc6060'),position=name=>rig.bone[name].getWorldPosition(new T.Vector3());
test('pedestrian crosses the entire camera with finite head, hands, shoes and skin transforms',()=>{
 const event=daySpec(3).events[0],names=['Head','Hand_l','Hand_r','Foot_l','Foot_r'];
 let first,last,count=0;
 for(let step=0;step<660;step++){
  const q=passerAt(event,event.delay+TYPES[event.actors[0]].grab+step/60);if(!q)continue;
  const p=bystanderPose(q);rig.pose(p);
  const screen=names.map(n=>project(position(n).toArray()));
  for(const n of Object.values(rig.bone))assert.ok(n.matrixWorld.elements.every(Number.isFinite),n.name);
  for(const pt of screen)assert.ok(pt&&Number.isFinite(pt.x)&&pt.y>.2&&pt.y<.68);
  if(screen.every(pt=>pt.x>.33&&pt.x<.67))count++;
  first??=screen[0].x;last=screen[0].x;
 }
 assert.ok(first<0&&last>1&&count>135);
});
test('different builds of men and women are playable from the early days',()=>{
 const seen=new Set();
 for(let n=1;n<=3;n++)for(const e of daySpec(n).events){
  const id=e.actors[0];seen.add([isWoman(id),isFull(id)].join('/'));
 }
 assert.equal(seen.size,4);
});
test('scooter enters with rider, parks at fixed coordinates, leaves loaded with both grips in reach',()=>{
 const pose=t=>samplePose(actorAt('scooter',t)),park=pose(3.49).board;
 for(let t=0;t<9.09;t+=1/60){
  const p=pose(t),b=p.board;
  assert.ok(b&&Number.isFinite(b.yaw));
  if(t>=1.69&&t<6.45)assert.deepEqual(b,park);
  if(t<1.55||t>=6.46){
   assert.equal(p.steer,1);
   assert.ok(Math.hypot(p.hips[0]-b.x,p.hips[2]-b.z)<.05);
   for(const [i,hand] of p.hands.entries())assert.ok(gap(hand,offset([b.x,b.floor,b.z],b.yaw,(2*i-1)*.191,1.05,.275))<.002);
  }
  if(t>6.46)assert.ok(gap(p.parcel.center,offset([b.x,b.floor,b.z],b.yaw,0,.90,.514))<1e-5);
 }
 assert.ok(pose(0).board.z<0&&pose(9).board.z<-2);
});
test('both cars load two occupants into separate doors, then depart with one package',()=>{
 for(const id of ['car_team','boss'])for(const antenna of [0,4]){
  const one=actorAt(id,0,antenna),entry=TYPES[id].dur-1.48;
  let driver=false,passenger=false,moved=false;
  for(let i=0;i<=60*(Math.max(one.end,TYPES[id].dur)+1);i++){
   const a=actorAt(id,i/60,antenna),p=samplePose(a),q=partnerPose(a),v=vehicleState(a);
   assert.equal(q.parcel.visible,false);assert.equal(q.grip,0);
   if(v.driver&&!driver){assert.ok(v.front>.35&&q.hips[2]<-2.9);driver=true}
   if(v.rearSeat&&!passenger){assert.ok(driver&&v.opening>.35&&p.hips[2]<-2.9);passenger=true}
   if(v.travel){assert.ok(v.driver&&v.rearSeat&&v.opening===0&&v.front===0);moved=true}
   if(a.local>entry+.53)assert.ok(q.seated&&p.seated&&gap(q.hips,p.hips)>.93);
  }
  assert.ok(driver&&passenger&&moved);
 }
});
test('arm joints never reverse or swivel abruptly during walking, turns, loading or a timed flinch',()=>{
 const names=['UpperArm_r','UpperArm_l','Forearm_r','Forearm_l','Hand_r','Hand_l'];
 let count=0;
 for(const [id,b] of Object.entries(TYPES))for(let route=0;route<5;route++){
  let old;
  const hit=b.grab+[0,.38,.72,1.65,b.dur-b.grab-1.8][route];
  for(let i=0;i<=60*b.dur;i++){
   const t=i/60,a={...actorAt(id,t),route};
   const p=samplePose(a,0,{reactionAge:t<hit?Infinity:(t-hit)/.38});rig.pose(p);
   const joints=names.map(n=>rig.bone[n].getWorldQuaternion(new T.Quaternion()));
   for(const k of ['r','l']){
    const elbow=position('Forearm_'+k),upper=position('UpperArm_'+k).sub(elbow),fore=position('Hand_'+k).sub(elbow);
    const bend=upper.angleTo(fore);
    assert.ok(bend>.57&&bend<2.94,id+' elbow '+bend);
   }
   if(old)joints.forEach((q,j)=>{
    const delta=old[j].angleTo(q);
    assert.ok(delta<.49,id+' '+route+' '+names[j]+' '+t+' '+delta);count++;
   });
   old=joints;
  }
 }
 assert.ok(count>80000);
});
test('all nine levels increase ink, floor coverage and actual reach while preserving the cabin boundary',()=>{
 let prior=0,radius=0,drops=0;
 for(let l=1;l<=9;l++){
  const p=samplePose(actorAt('sprinter',4.42));
  const runs=Array.from({length:8},(_,seed)=>simulate({pose:p,level:l,seed}));
  const contacts=runs.flatMap(s=>s.floor),flight=runs[0].particles;
  const max=contacts.reduce((n,h)=>n+Math.hypot(h.x-p.parcel.center[0],h.z-p.parcel.center[2]),0)/contacts.length;
  assert.ok(contacts.length>prior&&max>radius&&flight.length>drops);
  prior=contacts.length;radius=max;drops=flight.length;
  const e=daySpec(10).events[0],[a]=actorsAt(e,e.delay+7.95,10,0,3);
  const result=outcome(a,0,impactContext({...a,load:l},0,e,9.95,daySpec(10)),daySpec(10));
  assert.ok(a.enclosed&&!result.parts.some(x=>['yard','outside','passer','wall','mycar'].includes(x.key)));
 }
 const e=daySpec(3).events[1];
 let low=0,high=0;
 for(let t=2.55;t<6.6;t+=.025){
  const [a]=actorsAt(e,t+e.delay,3,1,3);
  low+=Number(!!outcome(a,0,{...impactContext({...a,load:1},0,e,e.delay+t,daySpec(3)),seed:7}).spray.groups.passer);
  high+=Number(!!outcome(a,0,{...impactContext({...a,load:9},0,e,e.delay+t,daySpec(3)),seed:7}).spray.groups.passer);
 }
 assert.ok(high>low&&low>0);
});
test('voice recordings are non-silent, and every visitor has an audible exclamation after the splash',async()=>{
 for(const name of voices){
  const b=await read('assets/sound/'+name+'.wav');assert.equal(b.readUInt32LE(24),24000);
  let rms=0;for(let i=44;i<b.length;i+=2)rms+=(b.readInt16LE(i)/32768)**2;
  assert.ok(Math.sqrt(rms/((b.length-44)/2))>.072);
 }
 for(const [id,b] of Object.entries(TYPES)){
  for(const t of [b.grab+.13,b.dur-.7]){
   const a=actorAt(id,t),all=[];
   reactionSound({play:(name,opts)=>all.push({name,...opts})},performanceFor(a,{take:7}),{inside:a.inCar,depth:9},id);
   assert.equal(all[0].name,'wet');assert.ok(voices.includes(all[1].name)&&all[1].level>.9&&all[1].delay<.13);
   assert.equal(all[1].name[9],isWoman(id)?'f':'m');
  }
 }
});
test('a voice still loading plays after decoding, but cancelling a scene prevents a late scream',async()=>{
 const played=[];let release;
 const waiting=new Promise(r=>release=r);
 globalThis.document={hidden:false};
 globalThis.fetch=async()=>({ok:true,arrayBuffer:()=>waiting});
 const node=()=>({gain:{},frequency:{},Q:{},playbackRate:{},connect(){},disconnect(){},start:()=>played.push(true),stop(){}});
 globalThis.window={AudioContext:class{state='running';currentTime=0;createGain=node;createBiquadFilter=node;createBufferSource=node;decodeAudioData=async()=>({})}};
 const sounds=createGameAudio();sounds.enable(true);
 sounds.play(voices[0]);sounds.stop();sounds.play(voices[1]);
 release();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(played.length,1);sounds.enable(false);assert.equal(sounds.play(voices[2]),false);
});
test('the preview before a scheduled paint has the same complete pose as a live visitor',()=>{
 for(const [id,b] of Object.entries(TYPES)){
  for(const age of [-Infinity,NaN,Infinity,-.012])for(const t of [.2,b.grab-.7,b.grab+.2,b.dur-.2]){
   const a=actorAt(id,t),p=samplePose(a,0,{reactionAge:age});
   assert.deepEqual(p,samplePose(a));
   rig.pose(p);
   for(const bone of Object.values(rig.bone))assert.ok(bone.matrixWorld.elements.every(Number.isFinite));
  }
 }
});
test('stationary performances keep the skinned joints continuous on pickup, in a turn and before boarding',async()=>{
 const {act,reactions,performanceFor}=await import('../src/animation/performance.mjs');
 const bones=['Hand_l','Hand_r','UpperArm_l','UpperArm_r','Forearm_l','Forearm_r','Head','Thigh_r','Thigh_l','Shin_l','Shin_r'];
 for(const [id,b] of Object.entries(TYPES)){
  for(const [index,at] of [b.grab,b.grab+.715,b.dur-1.69,b.dur-.54].entries())for(const k of reactions){
   const ref=actorAt(id,at),plan=performanceFor(ref,{},0,k);
   if(ref.inCar&&k!=='shout')continue;
   let old;
   for(let frame=0;frame<=Math.ceil(60*plan.duration);frame++){
    const t=frame/60;
    const a={...actorAt(id,at+Math.min(t,Math.max(0,b.grab+.42-at))),route:index};
    const p=act(samplePose(a),a,plan,t);rig.pose(p);
    const q=bones.map(n=>rig.bone[n].getWorldQuaternion(new T.Quaternion()));
    if(old)q.forEach((rot,j)=>{
     const delta=rot.angleTo(old[j]);
     assert.ok(delta<.49,[id,k,at,t,bones[j],delta].join(' '));
    });
    old=q;
   }
  }
 }
});

test('sound startup skips all 40 lines, fetches the selected voice once and discards stale requests',async()=>{
 const requests=[],started=[],deliver={};
 globalThis.document={hidden:false};
 globalThis.fetch=async url=>{
  const name=url.pathname.split('/').pop().replace('.wav','');
  requests.push(name);
  return {ok:true,arrayBuffer:()=>name.startsWith('say-')?new Promise(r=>{deliver[name]=()=>r(name)}):name};
 };
 const node=()=>({gain:{},frequency:{},Q:{},playbackRate:{},connect(){},disconnect(){},start(){started.push(this.buffer)},stop(){}});
 globalThis.window={AudioContext:class{state='running';currentTime=0;createGain=node;createBiquadFilter=node;createBufferSource=node;decodeAudioData=async b=>b}};
 const sound=createGameAudio(),flush=()=>new Promise(resolve=>setImmediate(resolve));
 sound.enable(false);sound.prepareLine('m01');assert.equal(requests.length,0);
 sound.enable(true);await flush();assert.equal(requests.filter(k=>k.startsWith('say-')).length,0);
 sound.prepareLine('m01');sound.play('say-m01');sound.stop();
 sound.prepareLine('f03');sound.play('say-f03');await flush();
 deliver['say-f03']();await flush();deliver['say-m01']();await flush();
 sound.enable(false);sound.enable(true);sound.play('say-f03',{offset:.4});
 assert.deepEqual(started,['say-f03','say-f03']);
 assert.deepEqual(requests.filter(k=>k.startsWith('say-')),['say-m01','say-f03']);
});

test('motorbike parks, then carries the seated rider and box on its front rack',()=>{
 const pose=t=>samplePose(actorAt('motorbike',t,4)),park=pose(3.49).board;
 for(let t=0;t<9;t+=1/60){
  const p=pose(t),b=p.board,origin=[b.x,b.floor,b.z];
  assert.ok(b.motor&&Number.isFinite(b.travel));
  if(t>=1.69&&t<6.45)assert.deepEqual(b,park);
  if(t<1.55||t>=6.46){
   assert.equal(p.steer,1);assert.ok(Math.abs(p.hips[1]-b.floor-.845)<.025);
   for(const [i,k] of [-1,1].entries()){
    assert.ok(gap(p.hands[i],offset(origin,b.yaw,k*.302,1.05,.36))<.002);
    assert.ok(gap(p.feet[i],offset(origin,b.yaw,k*.208,.339,.153))<.002);
   }
  }
  if(t>6.46)assert.ok(gap(p.parcel.center,offset(origin,b.yaw,0,1,.69))<1e-5);
 }
});
