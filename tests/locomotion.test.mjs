import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {actorAt,TYPES} from '../src/game/core.mjs';
import {samplePose,bystanderPose} from '../src/animation/pickup.mjs';
import {movementCues,footSamples} from '../src/audio/game-audio.mjs';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';
import {createHash} from 'node:crypto';
import * as T from '../vendor/three/three.module.min.js';
const pose=(id,t,route=2,slot=0)=>samplePose({...actorAt(id,t),route},slot);
const gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const point=(rig,name)=>rig.bone[name].getWorldPosition(new T.Vector3());
test('walking has support, heel roll and opposite arm swing. Running has flight and heel recovery',()=>{
 let both=0,flight=0,high=0,heel=0,toe=0,arms=0;
 for(let f=0;f<90;f++){
  const p=pose('sprinter',f/60),q=pose('sprinter',3.98+f/60);
  assert.ok(p.contact.some(Boolean));
  if(p.contact.every(Boolean))both++;
  if(!q.contact.some(Boolean))flight++;
  if(Math.max(...q.footPitch)>.79)high++;
  for(let i=0;i<2;i++){
   if(p.contact[i]&&p.footPitch[i]<-.1)heel++;
   if(p.contact[i]&&p.footPitch[i]>.21)toe++;
   const sign=i?1:-1;
   if(f<70&&sign*p.beats>.91){
    const dist=p.hands[i].reduce((sum,v,j)=>sum+(v-p.hips[j])*p.forward[j],0);
    assert.ok(dist>.21);arms++;
   }
  }
 }
 assert.ok(arms>10&&both>6&&flight>14&&high>10&&heel>2&&toe>3);
});
test('all scheduled visitors, 5 routes and 2 slots step around the pivot without crossing ankles',()=>{
 for(const [id,b] of Object.entries(TYPES))for(let route=0;route<5;route++)for(let slot=0;slot<2;slot++){
  let last;
  for(let f=0;f<60*b.dur;f++){
   const t=f/60,p=pose(id,t,route,slot);
   const delta=t-b.grab;
   if(delta<0&&id!=='runner')assert.ok(p.contact.some(Boolean)||p.steer>0);
   if(delta>.35&&delta<.845)assert.ok(gap(...p.feet)>.155,id+' pivot '+t);
   if(delta< -1.32||delta>1.38&&delta<2.55&&id!=='scooter'){
    for(const s of p.steps)if(s.style==='walk'||s.style==='stride'){
     const [x,,z]=s.at;
     assert.ok(Number.isFinite(x+z));assert.ok(s.dt>.27&&s.dt<.68);
    }
   }
   if(last&&t<b.dur-1.48){
    assert.ok(gap(p.hips,last.hips)<.09,id+' hip jump at '+t);
    for(let i=0;i<2;i++)if(p.planted[i]&&last.planted[i])assert.ok(gap(p.feet[i],last.feet[i])<1e-6);
   }
   last=p;
  }
 }
});
test('detailed rig has an articulated face and the actual foot stays still in full stance',async()=>{
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
 const file=await readFile(new URL('../assets/models/porch-subject.glb',import.meta.url));
 assert.equal(createHash('sha256').update(file).digest('hex'),'55924bba943a1d1f63483ee270b803ef3a96c3e32dd2101601c5ba392ca9f175');
 const src=(await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
 const rig=createElevatorRig(src,'#263446'),m=rig.root.getObjectByName('Portrait');
 assert.ok(m.geometry.attributes.position.count>4000);
 let older,held=0,blinks=0,steps=0;
 for(let f=0;f<380;f++){
  const p=pose('sprinter',f/60,3);
  rig.pose(p);
  const foot=['r','l'].map(k=>point(rig,'Foot_'+k));
  if(m.morphTargetInfluences[m.morphTargetDictionary.Blink]>.8)blinks++;
  for(let i=0;i<2;i++){
   if(p.planted[i]&&older?.p.planted[i]){
    held++;assert.ok(foot[i].distanceTo(older.foot[i])<.001);
   }
   if(!older||p.steps[i].time===older.p.steps[i].time)continue;
   if(!['walk','stride'].includes(p.steps[i].style))continue;
   const [x,,z]=p.steps[i].at,side=(x-p.hips[0])*p.forward[2]-(z-p.hips[2])*p.forward[0];
   assert.ok(Math.abs(side)<.155);
   steps++;
  }
  older={p,foot};
 }
 assert.ok(held>140&&blinks>0&&steps>=9);
});
test('no gait reset for a bystander crossing the yard, and the added gestures are independent',()=>{
 let old;
 for(let f=0;f<480;f++){
  const t=f/60,p=bystanderPose({x:-12.2+1.60*t,z:-.76,local:t});
  if(old)for(let j=0;j<2;j++)if(p.planted[j]&&old.planted[j])assert.ok(gap(p.feet[j],old.feet[j])<.001);
  old=p;
 }
 const a=pose('sprinter',.71,0),b=pose('sprinter',.71,1);
 assert.ok(gap(a.hands[0],a.head)<.17&&gap(b.hands[0],b.head)>.55);
});
test('15 separate shoe recordings, no clipping or DC offset',async()=>{
 const samples=new Set();
 for(const name of footSamples){
  const data=await readFile(new URL('../assets/sound/'+name+'.wav',import.meta.url));
  samples.add(createHash('sha256').update(data).digest('hex'));
  assert.equal(data.toString('ascii',0,4),'RIFF');
  const pcm=new Int16Array(data.buffer,data.byteOffset+44,(data.length-44)/2);
  const peak=Math.max(...pcm.map(x=>Math.abs(x))),mean=pcm.reduce((s,v)=>s+v,0)/pcm.length;
  assert.ok(peak>14000&&peak<21500&&Math.abs(mean)<90);
 }
 assert.equal(samples.size,15);
});
test('each landing uses the surface under that shoe once at normal or accelerated playback',()=>{
 for(const [id,b] of Object.entries(TYPES)){
  const play=dt=>{
   const sequence=[];
   for(let j=1;j*dt<b.dur+dt;j++){
    const t=j*dt,a={...actorAt(id,t),route:3},p=samplePose(a);
    const sounds=movementCues(a,p,(j-1)*dt);
    assert.deepEqual(movementCues(a,p,t),[]);
    for(const cue of sounds){
     if(!cue.name.startsWith('shoe'))continue;
     assert.ok(!a.inCar&&!p.steer&&Math.abs(cue.pan)<=.6&&cue.level<.37);
     const step=p.steps.find(s=>s.time<=t&&s.time>(j-1)*dt);
     assert.ok(step);
     assert.equal(cue.name.replace(/\d/g,''),({deck:'shoe-deck',grass:'shoe-grass',path:'shoe'})[step.surface]);
     sequence.push(cue.name);
    }
   }
   return sequence;
  };
  const normal=play(1/60);
  assert.deepEqual(normal,play(.12));
  assert.ok(normal.length>=5);
  if(id==='sprinter')assert.ok(new Set(normal).size>=8);
 }
});
