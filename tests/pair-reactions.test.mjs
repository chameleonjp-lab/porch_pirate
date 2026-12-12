import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,TYPES,canPit,outcome} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {act,performanceFor,burstInPit} from '../src/animation/performance.mjs';
import {trajectory,tossed} from '../src/animation/discard.mjs';
import {insidePit} from '../src/render/excavation.mjs';
import {syncTaunt} from '../src/audio/taunts.mjs';
import {companionReply} from '../src/audio/partner.mjs';
const cars=['duo','car_team','boss'],kits=[0,1,2,3,5,6,7,8,9];
const actor=(id,t)=>actorAt(id,t,4,0,3,6);
function poses(a,b,t,reduced=false){
 const p=act(samplePose(a),a,b,t,reduced);
 const q=act(partnerPose(a),a,{...b,carrier:p,partnerDispatch:p.dispatch},t,reduced,true);
 return [p,q];
}
const dist=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));
function impact(a,b){
 const context=impactContext(a,0,{crew:true,actors:[a.id]},a.local,{},b.kit,b);
 return outcome(a,b.kit,{...context,seed:1234});
}
function pit(a){
 assert.ok(canPit(a));
 const b=performanceFor(a,{kit:4});
 b.pitCenter=impact(a,b).spray.at;
 return b;
}
test('pair review covers 3 cars × (9 payloads × 6 times + fall alone) in both motion modes',()=>{
 let count=0;
 for(const id of cars){
  const {grab,dur}=TYPES[id];
  for(const timing of ['walk','driver','door','seat','away','pit','fall']){
   const a=actor(id,{walk:grab+.92,driver:dur-1.6,door:dur-1.24,seat:dur-.84,away:dur+.19,pit:grab+1.84,fall:grab+1.84}[timing]);
   assert.ok(a.active,id+'/'+timing);
   for(const kit of timing==='fall'?[4]:kits){
    // Exercise the original on-foot ending here. The drive endings
    // have their own checks for who waits, who boards and who is chased.
    const fixed={ghostRoute:'foot'};
    const b=kit===4?pit(a):timing==='pit'?burstInPit({...pit(a),...fixed},kit,1.48):performanceFor(a,{kit,...fixed});
    const t=b.burstAt??0;
    for(const reduced of [false,true]){
     for(const u of [.04,.31,.74,1.42,2.29,3.47,5.4,6.11,6.95,9.9,11.22,15.92,17.3,b.duration-t-.02]){
      if(t+u>=b.duration)continue;
      const [p,q]=poses(a,b,t+u,reduced);
      for(const rig of [p,q])assert.ok([rig.hips,rig.chest,rig.head,...rig.hands,...rig.feet,...rig.knees,...rig.elbows].flat().every(Number.isFinite),[id,timing,kit,u].join('/'));
      if(kit>=5)assert.ok(!q.shock&&!q.fear);
      if([5,6,9].includes(kit)&&u===2.29)assert.ok(q.fleeing&&!q.faint,[id,kit,timing].join('/'));
      if(kit===8&&u===.74)assert.ok(p.shock>.8);
      if(kit===8&&u===3.47)assert.ok(q.concern>.75,[id,timing,q.concern].join('/'));
      if(kit===8&&u===17.3)assert.ok(p.boarded&&q.boarded&&dist(p.hips,q.hips)>2);
      if(kit===7&&u===6.95)assert.ok(p.prone>.9&&q.prone>.9&&dist(p.hips,q.hips)>.86);
     }
     count++;
    }
   }
  }
 }
 assert.equal(count,330);
});
test('a shared opening contains both people and a follow-up leaves the rim clear',()=>{
 for(const id of cars){
  const a=actor(id,TYPES[id].grab+1.84),b=pit(a);
  assert.deepEqual(b.pitCenter.slice(3),[1.72,1.29]);
  const [p,q]=poses(a,b,1.48);
  assert.ok(dist(p.hips,q.hips)>1);
  for(const r of [p,q]){
   assert.equal(r.sink,b.depth);
   assert.ok(insidePit(b.pitCenter,r.hips[0],r.hips[2]));
  }
  for(const kit of kits){
   const follow=burstInPit(b,kit,1.48),path=trajectory(a,follow);
   const rest=tossed(path,path.at+2);
   assert.ok(!insidePit(b.pitCenter,rest.center[0],rest.center[2]));
   assert.ok(dist(poses(a,follow,1.48)[0].hips,p.hips)<.001);
  }
 }
});
test('carton passes continuously from hands into a persistent throw, or stays in the cabin',()=>{
 for(const id of [...cars,'sprinter','runner','motorbike']){
  for(const kit of kits){
   const a=actor(id,TYPES[id].grab+.92),b=performanceFor(a,{kit}),path=trajectory(a,b);
   const left=poses(a,b,b.release-.0001)[0].parcel;
   assert.ok(left.visible,id+'/'+kit);
   assert.ok(dist(left.center,tossed(path,b.release).center)<.016,id+'/'+kit);
   assert.deepEqual(tossed(path,b.release+2),tossed(path,b.release+4));
   if(!cars.includes(id))continue;
   const c=actor(id,TYPES[id].dur+.19),cab=performanceFor(c,{kit});
   if(kit===6)assert.ok(trajectory(c,cab).cabin);
   else assert.equal(trajectory(c,cab),null);
  }
 }
});
test('only convertibles let the ordinary burst reach the street from the seats',()=>{
 for(const id of cars)for(const kit of [0,1,2,3]){
  const a=actor(id,TYPES[id].dur+.19),b=performanceFor(a,{kit}),s=impact(a,b).spray;
  assert.ok(s.inside);
  assert.equal(!!s.openTop,id==='duo');
  if(kit!==2)assert.equal(s.floor.length>0,id==='duo');
 }
});
test('taunts and reactions have different lines for each speaker',()=>{
 for(let id=0;id<10;id++){
  const a=actor('duo',3.36),b=actor('duo',4.87);
  syncTaunt(a,{id},{},false);syncTaunt(b,{id},{},false);
  assert.ok(!a.taunt.partner&&b.taunt.partner&&a.taunt.text&&b.taunt.text);
  assert.notEqual(a.taunt.text,b.taunt.text);
  assert.ok(!a.taunt.text.includes('\n')&&!b.taunt.text.includes('\n'));
 }
 for(let kit=0;kit<10;kit++){
  const b=performanceFor(actor('duo',8.64),{kit});
  for(let answer=0;answer<3;answer++){
   const reply=companionReply({...b,answer},[.45,.45,.45,1,.6,.8,1.4,2.4,3,1][kit]);
   assert.ok(reply&&reply!==b.text&&reply!==b.cry);
  }
 }
});

test('covered cars direct loose material through a door, and the driver opens the rear door before checking on the passenger',async()=>{
 const {throughDoor}=await import('../src/render/outlet.mjs');
 const {doorState}=await import('../src/animation/vehicle-reactions.mjs');
 for(const id of cars){
  const a=actor(id,TYPES[id].dur-.5);
  for(const kit of [5,6,7]){
   const [p]=poses(a,performanceFor(a,{kit}),.85);
   assert.equal(!!p.outlet,id!=='duo');
   if(!p.outlet)continue;
   const start=throughDoor({x:0,y:2.8,z:-4},p.outlet,.13);
   assert.ok(start.y<1.31&&start.z<p.outlet.z);
   const end=throughDoor({x:0,y:2.8,z:-4},p.outlet,.66);
   assert.ok(end.z>p.outlet.z);
  }
  const plan=performanceFor(a,{kit:8});
  const state=t=>doorState(a,plan,t,{opening:0,front:0});
  assert.ok(state(.78).front>.9&&state(.78).opening<.1);
  assert.ok(state(3).opening>.9&&state(3).front<.1);
  assert.ok(state(7).opening<.1&&state(7).front<.1);
 }
});

test('the two men do not replay a matching cry sample in ordinary exchanges',async()=>{
 const {reactionSound,playStory}=await import('../src/audio/game-audio.mjs');
 for(const mode of ['stare','panic','shout','protest']){
  const b=performanceFor(actor('duo',8.6),{kit:0},0,mode),calls=[];
  const sound={play:(name,opts)=>{if(name.startsWith('reaction-'))calls.push([name,opts.pan])}};
  reactionSound(sound,b,{crew:true},'duo');
  for(let t=0;t<b.duration;t+=.05)playStory(sound,b,{crew:true},t);
  assert.equal(calls.filter(([,pan])=>pan===.34).length,1);
  assert.ok(calls.some(([,pan])=>pan!==.34));
  const [other]=calls.find(([,pan])=>pan===.34);
  for(const [name,pan] of calls)if(pan!==.34)assert.notEqual(name,other);
 }
});
