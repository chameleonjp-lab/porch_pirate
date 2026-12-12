import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {actorAt,daySpec,TYPES,outcome} from '../src/game/core.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {shoeSurface} from '../src/animation/stride.mjs';
import {passerStart,passerAt,passerEnd,impactContext} from '../src/game/play-rules.mjs';
import {act,performanceFor,reactions,caption} from '../src/animation/performance.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {movementCues,spokenLine} from '../src/audio/game-audio.mjs';
import {readings} from '../src/audio/dialogue.mjs';
import {DOOR,project} from '../src/render/doorcam.mjs';
const frame=(a,plan,t)=>act(samplePose(a),a,plan,t);
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

test('all six reactions stop locomotion, use distinct poses and return to the same step',()=>{
 const a={...actorAt('sprinter',4.94),route:3},p=samplePose(a);
 const lines=reactions.map((_,i)=>performanceFor(a,{},i));
 assert.deepEqual(lines.map(x=>x.kind),['protest','panic','duck','stare','curse','shout']);
 for(const plan of lines){
  assert.ok(plan.duration>3);
  assert.deepEqual(frame(a,plan,0),p);
  assert.deepEqual(frame(a,plan,plan.duration),p);
  const h=frame(a,plan,1.2);
  assert.equal(h.run,0);assert.equal(h.walk,0);assert.deepEqual(h.steps,[]);
  assert.ok(Math.hypot(h.hips[0]-p.hips[0],h.hips[2]-p.hips[2])<.4);
  assert.equal(caption(plan,plan.delay+.02),plan.text);
  assert.ok(h.parcel.visible);
  if(plan.kind==='protest')assert.ok(h.look[2]>.87&&h.point>.99);
  if(plan.kind==='duck')assert.ok(h.head[1]<.53&&h.hips[1]<.35&&h.drop>.98);
  if(plan.kind==='curse')assert.ok(h.expression.anger===1&&h.fist>.98);
  if(plan.kind==='panic')assert.ok(dist(h.hands[0],frame(a,plan,1.42).hands[0])>.29);
  if(plan.kind==='stare')assert.ok(h.look[1]<-.4&&plan.delay>1.7);
  if(plan.kind==='shout')assert.ok(h.expression.open>.7&&h.hands[0][1]>h.shoulder[1]);
 }
});
test('a new reaction shot never causes an extra box, a moving scooter or an inappropriate prone pose',()=>{
 const a=actorAt('scooter',7.12),ref=samplePose(a);
 const plan=performanceFor(a,{},2);
 assert.equal(plan.kind,'panic');
 for(const t of [.18,.9,1.5,2.81]){
  const h=frame(a,plan,t);assert.deepEqual(h.board,ref.board);
  assert.ok(dist(h.parcel.center,ref.parcel.center)<1e-6);
 }
 assert.equal(performanceFor(actorAt('car_team',7.95),{},2).kind,'cabin');
});
test('Japanese subtitles, amplitude traces and forty non-silent WAVs agree in length and playback',async()=>{
 const files=Object.keys(readings);assert.equal(files.length,40);
 for(const key of files){
  const [text,mouth]=readings[key];
  const data=await readFile(new URL('../assets/sound/say-'+key+'.wav',import.meta.url));
  const seconds=(data.length-44)/48000;
  assert.equal(data.readUInt32LE(24),24000);assert.ok(Math.abs(seconds-mouth.length*.05)<.051);
  assert.ok(text&&/[7-9]/.test(mouth)&&/[0-4]/.test(mouth));
  let rms=0;for(let i=44;i<data.length;i+=2)rms+=(data.readInt16LE(i)/32768)**2;
  assert.ok(Math.sqrt(rms*2/(data.length-44))>.1);
  const sounds=[];spokenLine({play:name=>sounds.push(name)},{key},{},'sprinter');
  assert.deepEqual(sounds,['say-'+key]);
 }
});
test('pedestrian clock starts after the visitor has lifted the package, even on long pickup routes',()=>{
 for(let day=1;day<=29;day++)for(const e of daySpec(day).events){
  const grab=TYPES[e.actors[0]].grab;
  for(const age of [-1.2,-.1,0,.22,.42]){
   const t=e.delay+grab+age;
   assert.equal(passerAt(e,t),null);
   if(age>0)assert.equal(impactContext(actorAt(e.actors[0],grab+age),0,e,t,daySpec(day)).passer,null);
  }
  if(e.bystander){
   const from=passerStart(e),to=passerEnd(e);
   assert.ok(from>e.delay+grab+.42);
   assert.ok(passerAt(e,from+.2)&&passerAt(e,to-.2));
   assert.equal(passerAt(e,to+.01),null);
   const x=t=>project([passerAt(e,t).x,1.62,-.76]).x;
   assert.ok(Math.min(x(from),x(to))<0&&Math.max(x(from),x(to))>1);
  }
 }
});
test('only quiet grass samples play over the grass on either side of the path, and one very quiet paper rub on pickup',()=>{
 for(const sign of [-1,1]){
  for(const z of [-1.35,.3,2.65,3.4])assert.equal(shoeSurface([DOOR.x+sign*1.1,.047,z]),'grass');
  assert.equal(shoeSurface([DOOR.x+sign*.71,.047,3.22]),'grass');
 }
 assert.equal(shoeSurface([DOOR.x,.047,2.8]),'path');
 assert.equal(shoeSurface([DOOR.x+1.8,.047,-2.7]),'path');
 assert.equal(shoeSurface([DOOR.x,.21,4.2]),'deck');
 const cues=[];
 for(let tick=-80;tick<390;tick++){
  const a={...actorAt('sprinter',tick/60),local:tick/60,route:4};
  cues.push(...movementCues(a,samplePose(a),a.local-1/60));
 }
 const grass=cues.filter(x=>x.name.startsWith('shoe-grass')),box=cues.filter(x=>x.name==='cardboard');
 assert.equal(box.length,1);assert.ok(box[0].level<=.05);
 assert.ok(grass.length>4&&grass.every(x=>x.level<.20));
});
test('a close-up uses the 3D camera, keeps captions visible, and restores the original framing',()=>{
 const make=()=>({clientWidth:402,clientHeight:700,style:{},dataset:{},getBoundingClientRect:()=>({width:402,height:700})});
 const ui={scene:make(),reaction:make(),colorLayer:make()};
 const a=actorAt('sprinter',5.84),plan=performanceFor(a,{},0);
 const lens=closeup(ui,a,plan,1.44,false,false);
 assert.ok(lens.scale>2&&ui.reaction.hidden===false&&ui.reaction.textContent===plan.text);
 assert.equal(closeup(ui,a,plan,1.44,false,true).scale,1);
 assert.equal(closeup(ui,a,plan,plan.duration,false,false),undefined);
 assert.equal(ui.reaction.hidden,true);
});
