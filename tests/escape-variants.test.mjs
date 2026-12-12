import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three/three.module.min.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';
import {actorAt,TYPES,canPit,outcome} from '../src/game/core.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {act,performanceFor,burstInPit,caption} from '../src/animation/performance.mjs';
import {trajectory,tossed} from '../src/animation/discard.mjs';
import {makeSquad} from '../src/render/squad.mjs';
import {doorState} from '../src/animation/vehicle-reactions.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {routesFor,sentence} from '../src/audio/story.mjs';
import {scripts} from '../src/audio/story-lines.mjs';
import {companionReply} from '../src/audio/partner.mjs';
import {playStory} from '../src/audio/game-audio.mjs';
import {project,selectLens,VIEW,porchFloor} from '../src/render/doorcam.mjs';
const lead=(a,b,t)=>act(samplePose(a),a,b,t);
const other=(a,b,t,p)=>act(partnerPose(a),a,{...b,carrier:p,partnerDispatch:p.dispatch},t,false,true);
const cars=['duo','car_team','boss'],bikes=['cruiser','motorbike','scooter'];
const use=(id,t)=>actorAt(id,t,4,0,3,6);
const cast=(a,k,options={},pit=false)=>{
 if(!pit)return performanceFor(a,{kit:k,...options});
 assert.ok(canPit(a));
 const first=performanceFor(a,{kit:4,...options});
 first.pitCenter=outcome(a,4,impactContext(a,0,{crew:TYPES[a.id].car,actors:[a.id]},a.local,{},4,first)).spray.at;
 return burstInPit(first,k,1.48);
};
test('the arrest and the objection have different speakers and ten distinct shuffled lines each',()=>{
 for(const [key,entries] of Object.entries(scripts))assert.equal(new Set(entries).size,10,key);
 for(const id of ['sprinter','duo','boss','scooter'])for(const kit of [7,8]){
  const a=use(id,TYPES[id].grab+1);
  const orders=new Set(),objections=new Set();
  for(let run=0;run<10;run++){
   const b=cast(a,kit);
   const time=kit===7?5.04:8.43;
   const cmd=sentence(b,time),reply=sentence(b,time+1.58);
   assert.equal(cmd.who,'police');assert.equal(reply.who,'thief');
   assert.equal(caption(b,time),cmd.text);assert.equal(caption(b,time+1.58),reply.text);
   assert.doesNotMatch(reply.text,/確保|逮捕|連行/);
   orders.add(cmd.text);objections.add(reply.text);
  }
  assert.equal(orders.size,10);assert.equal(objections.size,10);
  if(TYPES[id].car)assert.ok(objections.has('俺らは被害者だ！'));
 }
});
test('both voices have ten alternatives for each pair reaction',()=>{
 for(let kit=0;kit<=9;kit++){
  const a=use('duo',8.8),replies=new Set();
  for(let run=0;run<10;run++){
   const b=cast(a,kit,{ghostRoute:'foot'});
   const s=companionReply(b,[.45,.45,.45,1,.6,.8,1.4,2.4,3,1][kit]);
   assert.ok(s&&s!==b.text&&s!==b.cry);replies.add(s);
  }
  assert.equal(replies.size,10);
 }
});
test('all ghost endings, both directions at six trigger times; escape aligns with the seat or the street',()=>{
 for(const id of [...cars,...bikes]){
  const {grab,dur,car}=TYPES[id],times=car?[grab+.92,grab+1.84,dur-1.6,dur-1.24,dur-.84,dur+.19]:[grab+.64,5.46,5.85,6.17,6.46,dur-.81];
  for(const [idx,trigger] of times.entries())for(const route of routesFor(id))for(const direction of [1,-1]){
   const a=use(id,trigger),b=cast(a,9,{ghostRoute:route,direction},idx===1);
   const at=b.burstAt??0;
   assert.equal(b.ghostRoute,route);
   const sample=t=>lead(a,b,t+at);
   const path=trajectory(a,b);
   if(!a.inCar){
    assert.ok(path);
    assert.deepEqual(tossed(path,path.at+3),tossed(path,path.at+11));
   }
   for(let t=.1;t<b.duration-at;t+=.185){
    const p=sample(t),q=car?other(a,b,t+at,p):null;
    if(car&&a.inCar&&route!=='foot'&&t<.33){
     const travel=doorState(a,b,t,{opening:0,front:0}).travel;
     assert.ok(Math.abs(q.hips[0]-VIEW.lane[0]-travel-.54)<.13);
    }
    if(car)assert.ok(!q.fear&&!q.shock);
    else assert.ok(p.board&&Number.isFinite(p.board.yaw));
    for(const s of q?[p,q]:[p])assert.ok([s.head,s.hips,...s.feet,...s.hands].flat().every(Number.isFinite),id+'/'+route);
   }
   const end=b.duration-at-.16,late=sample(end),earlier=sample(end-.85);
   assert.ok((late.hips[0]-earlier.hips[0])*direction>.5,[id,trigger,route,direction].join('/'));
   if(car&&route!=='foot'){
    const state=doorState(a,b,end,{opening:0,front:0});
    const q=other(a,b,end+at,late);
    assert.ok(Math.abs(q.hips[0]-(VIEW.lane[0]+state.travel+.54))<.13);
    assert.ok(state.front<.01&&state.opening<.01);
    if(route==='chase')assert.ok(late.runningAfter&&direction*(q.hips[0]-late.hips[0])>2);
    else{
     assert.ok(late.sitting>.9&&late.spiritSeat.weight===1);
     assert.equal(late.spiritSeat.sitting,route==='backseat');
     assert.ok(Math.abs(late.hips[0]-late.ghostCarX+.59)<.12);
    }
   }else if(!car){
    if(route==='remount')assert.ok(late.rolling&&Math.abs(late.hips[0]-late.board.x)<.22);
    else assert.ok(!late.rolling&&Math.abs(late.hips[0]-late.board.x)>2);
   }
  }
 }
});
test('riders keep all vehicles, persistent parcels, ten lines per trigger, and playable local sound clips',async()=>{
 const names=new Set();
 for(const id of bikes)for(let k=0;k<=9;k++){
  const a=use(id,k===4?5.46:7.3),set=new Set();
  // Earlier cases may have consumed part of this shuffle. Cross a
  // complete refill, checking that adjacent lines also differ.
  let previous;
  for(let run=0;run<20;run++){
   const b=cast(a,k,{ghostRoute:'remount'});
   const speech=b.script.find(c=>c.group===(id==='motorbike'?'rider':id)+k);
   assert.notEqual(previous,speech.text);previous=speech.text;set.add(speech.text);
   const p=lead(a,b,b.duration-.08);assert.ok(p.board);
   if(k!==4)assert.ok(trajectory(a,b));
   const log=[],sound={play:name=>log.push(name)};
   for(let t=0;t<b.duration;t+=.1){playStory(sound,b,{},t);playStory(sound,b,{},t)}
   assert.equal(log.length,b.effects.length);
   for(const name of log)names.add(name);
  }
  assert.equal(set.size,10);
 }
 for(const name of names){
  const buf=await readFile(new URL('../assets/sound/'+name+'.wav',import.meta.url));
  assert.equal(buf.subarray(0,4).toString(),'RIFF');
  assert.ok(buf.length>4400&&buf.subarray(48).some(v=>v>30),name);
 }
});
test('all four officers keep forward knee bends and stable left/right boot ordering',async()=>{
 globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:2,height:2,close(){}});
 const bin=await readFile(new URL('../assets/models/porch-subject.glb',import.meta.url));
 const scene=(await new GLTFLoader().parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'')).scene;
 const rig=createElevatorRig(scene,'#624837'),fx=makeSquad();
 const world=n=>rig.bone[n].getWorldPosition(new T.Vector3());
 for(const id of ['sprinter','duo']){
  const a=use(id,TYPES[id].dur-.84),b=cast(a,8);
  const seen=new Set();
  for(let t=6.34;t<19.03;t+=.092){
   const p=lead(a,b,t);
   fx.update(p,t,false,(k,q)=>{
    seen.add(k);rig.pose(q);
    const yaw=q.yaw+q.hipTurn;
    for(const [i,s] of ['r','l'].entries()){
     const hip=world('Thigh_'+s),knee=world('Shin_'+s),foot=world('Foot_'+s);
     const v=foot.clone().sub(hip).normalize(),bend=knee.clone().sub(hip);
     bend.addScaledVector(v,-bend.dot(v));
     const forward=bend.x*Math.sin(yaw)+bend.z*Math.cos(yaw);
     assert.ok(forward>-.002,[id,k,s,t,forward].join('/'));
     assert.ok(foot.y>porchFloor(foot.x,foot.z)-.015);
     const side=(foot.x-q.hips[0])*Math.cos(yaw)-(foot.z-q.hips[2])*Math.sin(yaw);
     assert.ok((i*2-1)*side>.038);
    }
   },null,id==='duo'?other(a,b,t,p):null);
  }
  assert.equal(seen.size,4);
 }
});
test('porch lens positions maintain visible delivery and align with the 3D view',()=>{
 const xs=new Set();
 for(let i=0;i<7;i++){
  const eye=selectLens(i),box=project(VIEW.package);
  xs.add(eye[0]);assert.ok(box.x>.37&&box.x<.63&&box.y>.59&&box.y<.86);
 }
 selectLens(0);assert.equal(xs.size,7);
});
test('vehicle reactions use their own script even after a fall, and only ask the passenger to board when outside',()=>{
 for(const id of bikes)for(let k=0;k<10;k++){
  const a=use(id,5.46),b=cast(a,k,{},k!==4),t=(b.burstAt??0)+(k===6?1.61:k===3?1.09:.55);
  const speech=sentence(b,t);
  assert.equal(speech.group,(id==='motorbike'?'rider':id)+k);
  assert.equal(caption(b,t),speech.text);
  if(id==='scooter')for(const line of scripts[speech.group])assert.doesNotMatch(line,/座席|シート|エンジン|タンク/);
 }
 for(const id of cars)for(const route of ['ride','chase'])for(const seated of [false,true]){
  const a=use(id,TYPES[id].dur-(seated?.8:2.53)),b=cast(a,9,{ghostRoute:route});
  const cue=b.script.find(s=>s.who==='companion');
  assert.equal(cue.group,route==='ride'?(seated?'driverSeated':'driverRide'):(seated?'driverEject':'driverChase'));
  assert.equal(sentence(b,cue.start+.2),cue);
 }
});
