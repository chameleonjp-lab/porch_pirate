import test from 'node:test';
import assert from 'node:assert/strict';
import {LOVE,loveTime as cue} from '../src/game/love.mjs';
import {DEVIL,dailyScore} from '../src/game/devil.mjs';
import {actorAt,TYPES,initial,order,fromJSON,KITS,outcome,pitCombo,paintColor} from '../src/game/core.mjs';
import {pack,readableSave} from '../src/save/save-format.mjs';
import {performanceFor,burstInPit,act,caption} from '../src/animation/performance.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {trajectory} from '../src/animation/discard.mjs';
import {canBurst} from '../src/render/excavation.mjs';
import {photoTime,shareMessage} from '../src/ui/share.mjs';
import {reactionSound,spokenLine} from '../src/audio/game-audio.mjs';

test('50,000 buys Love Tap once, at any day, alongside either existing special-kit state',()=>{
 assert.equal(KITS[LOVE].name,'愛の手');assert.equal(KITS[LOVE].price,50000);
 const poor={...initial(),cash:49999};assert.equal(order(poor,'kit',LOVE),poor);
 for(const day of [1,11,12,100000])for(const have of [false,true])for(const colorMask of [0,127]){
  if(have&&day<12)continue;
  const prev={...initial(),day,owned:have?[0,1,2,3,DEVIL]:[0,1,2,3],cash:50000,
   load:9,antenna:4,decoy:2,pit:true,guide:true,zoom:true,best:247,bestV2:4261,sound:false,colorMask,paint:colorMask?7:0};
  const next=order(fromJSON(pack(prev)),'kit',LOVE);
  assert.deepEqual(next,{...prev,cash:0,owned:[...prev.owned,LOVE]});
  assert.equal(order(next,'kit',LOVE),next);
  assert.deepEqual(fromJSON(pack(next)),next);
  assert.equal(paintColor(next,LOVE),KITS[LOVE].color);
  if(day>=12&&!have){
   const both=order({...next,cash:100000},'kit',DEVIL);
   assert.deepEqual(fromJSON(pack(both)).owned,[0,1,2,3,DEVIL,LOVE]);
  }
 }
 for(const flags of [-1,0,1,3,4,7])assert.equal(readableSave([7,1,1,2,0,0,0,flags]),false);
});

test('all couriers get one clean knockout, with contact audio, camera timing and a grounded finish',()=>{
 for(const [id,b] of Object.entries(TYPES))for(const local of [b.grab+.45,b.dur-.18]){
  const a=actorAt(id,local,4,0,3,6);
  const plan=performanceFor(a,{kit:LOVE});
  const pose=t=>act(samplePose(a),a,plan,t);
  const result=outcome(a,LOVE);
  assert.ok(a.active,id);
  assert.ok(result.penalty>=0&&result.penalty<=200&&result.penalty%10===0);
  if(a.inCar)assert.equal(result.penalty,0);
  assert.equal(result.parts.find(p=>p.key==='knockout').value,560);
  assert.equal(result.spray.particles.length,0);
  assert.equal(dailyScore([result]),result.score);
  assert.equal(photoTime(plan),cue.photo);
  assert.equal(caption(plan,.2),'');assert.match(caption(plan,1.1),/ノックアウト/);
  assert.ok(pose(cue.hit).parcel.visible);assert.ok(!pose(cue.release).parcel.visible);
  assert.deepEqual(trajectory(a,plan).center,pose(cue.release).parcel.center);
  const rest=pose(plan.duration-.01);
  assert.equal(rest.expression.blink,1);assert.equal(rest.rest,1);
  assert.ok(Math.abs(rest.head[1]-rest.hips[1])<.1);
  const played=[],sound={play:name=>played.push(name)};
  reactionSound(sound,plan,{},id);spokenLine(sound,plan,{},id);
  assert.deepEqual(played.slice(0,3),['cardboard','earth','pops']);
  assert.match(played[3],/^reaction-[mf]2$/);
 }
 assert.equal(outcome(actorAt('sprinter',1),LOVE).score,0);
 const {body}=shareMessage('https://chameleonjp.com/porch_pirate/',{day:1,period:'朝',kit:LOVE,rank:'C',score:'1500'});
 assert.match(body,/愛の手/);
});

test('a pit can trigger Love Tap only once and retains the current pose at the transition',()=>{
 const a=actorAt('sprinter',4.32,4,0,3,9);
 const pit=outcome(a,4),line=performanceFor(a,{kit:4});line.pitCenter=pit.spray.at;
 for(const at of [.75,2.26,5.63]){
  assert.ok(canBurst(line,at));
  const combo=burstInPit(line,LOVE,at);
  assert.ok(!canBurst(combo,at+.1));
  assert.deepEqual(act(samplePose(a),a,line,at),act(samplePose(a),a,combo,at));
  assert.equal(photoTime(combo),at+cue.photo);
  const end=act(samplePose(a),a,combo,combo.duration-.01);
  assert.equal(end.expression.blink,1);assert.ok(end.sink>0);
  const floor=line.pitCenter[1]-line.depth;
  assert.equal(end.sink,line.depth);assert.ok(end.head[1]>floor+.1&&end.head[1]<floor+.65);
 }
 const box=outcome(a,LOVE),total=pitCombo(pit,box);
 assert.equal(total.score,pit.score+box.parts.filter(x=>x.key!=='timing').reduce((n,p)=>n+p.value,0)+450);
 assert.equal(pitCombo(total,box),total);
});

test('contact, share frame and landing stay visible even at the limit of an upgraded signal',async()=>{
 const {rangeExit}=await import('../src/game/core.mjs');
 const {project}=await import('../src/render/doorcam.mjs');
 const {sensorSize}=await import('../src/ui/viewport.mjs');
 const {closeup}=await import('../src/ui/closeup.mjs');
 for(const [width,height] of [[320,568],[390,844],[402,874],[430,932],[874,402]]){
  const ui={scene:{clientWidth:width,clientHeight:height,style:{},getBoundingClientRect:()=>({width,height})},
   reaction:{style:{},dataset:{}},colorLayer:{style:{}}};
  for(const zoom of [false,true])for(const reduced of [false,true]){
   const size=sensorSize(width,height,zoom);
   for(const id of Object.keys(TYPES))for(let route=0;route<5;route++){
    for(const local of [TYPES[id].grab+.42,TYPES[id].grab+1.59,rangeExit(id,route,5)-.02]){
     const actor=actorAt(id,local,4,0,route,9),plan=performanceFor(actor,{kit:LOVE});
     for(const age of [cue.hit,cue.photo,1.42,2.5]){
      const pose=act(samplePose(actor),actor,plan,age,reduced);
      const view=closeup(ui,actor,plan,age,zoom,reduced);
      for(const point of [pose.head,pose.chest,...(age<=cue.photo?[pose.parcel.center]:[])]){
       const {x,y}=project(point,zoom);
       const dx=((x-.5)*view.scale+view.dx)*size,dy=((y-.5)*view.scale+view.dy)*size;
       assert.ok(Math.abs(dx)<width/2&&Math.abs(dy)<height/2,[id,route,local,age,zoom,reduced,width,height].join('/'));
      }
     }
    }
   }
  }
 }
});

test('each burst draws its own colours, loose ends, left/right catches and folds',async t=>{
 const {streamerLayout}=await import('../src/render/streamers.mjs');
 const a=actorAt('sprinter',3.52,4,0,3,5);
 const pit=performanceFor(a,{kit:4});
 const samples=[.125,.375,.75];
 t.mock.method(Math,'random',()=>samples.shift());
 const first=performanceFor(a,{kit:LOVE}),second=performanceFor(a,{kit:LOVE});
 const combo=burstInPit(pit,LOVE,1.63);
 assert.equal(new Set([first,second,combo].map(plan=>plan.streamerSeed)).size,3);
 for(const plan of [first,second,combo]){
  for(const age of [cue.photo,1.41,2.72]){
   const pose=act(samplePose(a),a,plan,(plan.burstAt||0)+age);
   assert.equal(pose.streamerSeed,plan.streamerSeed);
  }
 }
 const sizes=new Set(),sides=new Set(),colors=new Set(),sleeves=new Set();
 for(let i=0;i<128;i++){
  const {caught,colors:order}=streamerLayout(i);
  assert.deepEqual(streamerLayout(i).caught,caught);
  assert.equal(caught.filter(x=>x.snag).length,1);
  assert.ok(caught.filter(x=>!x.s).length>=2);
  assert.equal(new Set(order).size,6);
  sizes.add(caught.length);colors.add(order[0]);
  sides.add(caught.find(x=>x.snag).s);
  sleeves.add(new Set(caught.filter(x=>x.s).map(x=>x.s)).size);
 }
 assert.deepEqual([...sizes].sort((a,b)=>a-b),[6,7,8,9,10]);assert.equal(colors.size,6);
 assert.deepEqual([...sides].sort(),[-1,1]);assert.deepEqual([...sleeves].sort(),[1,2]);
});

test('ribbons follow the 3D body, settle, and leave no stale strips after replay',async()=>{
 const {makeStreamers,streamerLayout}=await import('../src/render/streamers.mjs');
 const {createElevatorRig}=await import('../src/render/elevator-rig.mjs');
 const {readFile}=await import('node:fs/promises');
 const {GLTFLoader}=await import('../vendor/three/GLTFLoader.js');
 const loader=new GLTFLoader();
 loader.register(()=>({name:'SkipTextures',loadTexture:()=>Promise.resolve(null)}));
 const data=await readFile(new URL('../assets/models/porch-subject.glb',import.meta.url));
 const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const rig=createElevatorRig(scene,'#ffffff'),tape=makeStreamers(),geo=tape.geometry;
 for(const id of Object.keys(TYPES))for(const reduced of [false,true]){
  const a=actorAt(id,TYPES[id].grab+.88,4,0,3,9);
  const plan=performanceFor(a,{kit:LOVE});
  function render(t,seed){
   plan.streamerSeed=seed;
   const p=act(samplePose(a),a,plan,t,reduced);
   rig.pose(p);rig.root.updateMatrixWorld(true);
   tape.update(rig,p,a,t,reduced);
   const pos=geo.attributes.position.array;
   assert.ok(pos.every(Number.isFinite));
   const end=(geo.index.getX(geo.drawRange.count-1)+1)*3;
   assert.ok(pos.subarray(end).every(x=>x===0));
   return pos.slice(0,end);
  }
  const photo=render(cue.photo,1147);
  render(1.12,2854);
  const caught=render(1.47,1147),down=render(3.08,1147);
  assert.equal(down.length,caught.length);
  assert.equal(down.length,(streamerLayout(1147).caught.length+56)*49*6);
  assert.ok(down.some(x=>x!==0));
  assert.deepEqual(down,render(3.5,1147));
  assert.notDeepEqual(down,render(3.08,3317));
  assert.deepEqual(photo,render(cue.photo,1147));
 }
});
