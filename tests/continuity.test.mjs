import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,TYPES} from '../src/game/core.mjs';
import {setLanguage,languages} from '../src/i18n/index.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {act,performanceFor,burstInPit,caption} from '../src/animation/performance.mjs';
import {routesFor,sentence} from '../src/audio/story.mjs';
import {scripts} from '../src/audio/story-lines.mjs';
import {companionReply} from '../src/audio/partner.mjs';
import {doorState} from '../src/animation/vehicle-reactions.mjs';
import {VIEW} from '../src/render/doorcam.mjs';
import {departAt} from '../src/animation/haunted-drive.mjs';
import {windowEnd} from '../src/render/excavation.mjs';
const bikes=['cruiser','motorbike','scooter'],cars=['duo','car_team','boss'];
const sample=(a,b,t)=>act(samplePose(a),a,b,t+(b.burstAt??0));
const create=(id,local)=>actorAt(id,local,4,0,3,6);
test('all language choices retain every story beat and ten distinct captions per speaker group',()=>{
 try{
  for(const [lang] of languages){
   setLanguage(lang);
   const groups=new Map();
   const keep=(group,line)=>{
    assert.ok(line?.trim());
    if(!groups.has(group))groups.set(group,new Set());
    groups.get(group).add(line);
   };
   for(const id of ['duo','sprinter',...bikes]){
    for(const local of [TYPES[id].grab+.8,TYPES[id].dur-.64]){
     const a=create(id,local);
     for(let kit=0;kit<=9;kit++)for(const route of kit===9?routesFor(id):[undefined]){
      for(let n=0;n<20;n++){
       const b=performanceFor(a,{kit,ghostRoute:route});
       for(const s of b.script){
        const mid=(s.start+s.end)/2;
        assert.equal(caption(b,mid),s.text,[lang,id,kit,s.group].join('/'));
        keep(s.group,s.text);
       }
       if(id==='duo')keep('companion'+kit,companionReply(b,[.45,.45,.45,1,.6,.8,1.4,2.4,3,1][kit]));
      }
     }
    }
   }
   assert.deepEqual(Object.keys(scripts).filter(k=>!groups.has(k)),[],lang);
   assert.equal(groups.size,60);
   for(const [key,lines] of groups)assert.equal(lines.size,10,lang+'/'+key);
  }
 }finally{setLanguage('ja')}
});
test('early and late follow-ups use time since the second trigger for both speakers',()=>{
 for(const id of [...cars,...bikes])for(const kit of [0,1,2,3]){
  const a=create(id,TYPES[id].car?TYPES[id].grab+1.84:5.46);
  const pit=performanceFor(a,{kit:4});
  for(const at of [.81,1.48,windowEnd(pit)-.03]){
   const b=burstInPit(pit,kit,at),t=at+(kit===3?1.04:.48);
   if(TYPES[id].car)assert.ok(companionReply(b,t),id+'/'+kit+' at '+at);
   else{
    const line=sentence(b,t);
    assert.ok(line);assert.equal(caption(b,t),line.text);
    const last=b.script.at(-1);
    assert.ok(last.end<=b.duration-at+.001);
    assert.ok(last.start>line.end);
   }
  }
 }
});
test('a ghost following the car stays behind the moving end in either direction, separate from the rear seat',()=>{
 for(const id of cars)for(const when of [TYPES[id].grab+.92,TYPES[id].dur+.19])for(const direction of [-1,1]){
  const a=create(id,when),b=performanceFor(a,{kit:9,direction,ghostRoute:'ride'});
  for(const u of [.4,1,1.6,2.7]){
   const t=departAt(a,b)+u,p=sample(a,b,t);
   const x=VIEW.lane[0]+doorState(a,b,t,{front:0,opening:0}).travel;
   assert.ok((x-p.spiritSeat.x)*direction>2.33,[id,when,direction,t]);
   assert.ok(p.spiritSeat.weight>.99&&!p.spiritSeat.sitting);
  }
 }
});
test('driver and passenger do not jump back into the pit on their way to the exit',()=>{
 for(const id of cars){
  const a=create(id,TYPES[id].grab+1.84),pit=performanceFor(a,{kit:4,ghostRoute:'ride'});
  pit.pitCenter=[-3.25,.047,1.1,1.72,1.29];
  const b=burstInPit(pit,9,1.48);
  const out=b.exit.peerLead+b.exit.peerSpan-b.burstAt;
  for(let t=out;t<4.48;t+=.05){
   const p=sample(a,b,t),peer=act(partnerPose(a),a,{...b,carrier:p,partnerDispatch:p.dispatch},t+1.48,false,true);
   assert.ok(peer.hips[1]>.65,[id,t,peer.hips]);
  }
 }
});
import {movementCues,playStory,spokenLine} from '../src/audio/game-audio.mjs';
test('resuming a police order seeks within it once, never repeating a finished command',()=>{
 for(const kit of [7,8]){
  const b=performanceFor(create('duo',8.6),{kit});
  const {start,end}=b.script.find(c=>c.who==='police');
  const calls=[],sound={play:(name,opt)=>calls.push([name,opt.offset])};
  playStory(sound,b,{},start+.03);
  playStory(sound,b,{},start+.75,true);
  playStory(sound,b,{},start+.75);
  playStory(sound,b,{},end+.01,true);
  assert.deepEqual(calls.map(([name])=>name),[b.effects[0].name,b.effects[0].name]);
  assert.ok(Math.abs(calls[1][1]-.75)<1e-6);
 }
});
test('vehicle restart is tied to departure or to resuming a moving trip, never both',()=>{
 for(const id of bikes){
  for(const time of [4.9,5.84,6.17,6.45,7.3]){
   const a=create(id,time),b=performanceFor(a,{kit:0});
   const cues=b.effects.filter(e=>e.name.endsWith('-away'));
   const riding=create(id,6.48);
   const move=movementCues(riding,samplePose(riding),time<6.45?6.42:time).filter(e=>e.name.endsWith('-away'));
   assert.equal(move.length+cues.length,1);
   assert.equal(cues.length,Number(time>=6.45));
  }
 }
});
test('driver in the convertible finishes speaking before the passenger answers',()=>{
 const a=create('duo',TYPES.duo.dur+.14);
 const b=performanceFor(a,{kit:9,ghostRoute:'backseat'});
 const [driver,passenger]=b.script;
 assert.equal(driver.who,'companion');
 assert.equal(passenger.who,'thief');
 assert.ok(b.delay>=driver.end&&Math.abs(b.delay-passenger.start)<.01);
 const log=[];
 spokenLine({play:name=>log.push(name)},b,{},a.id);
 assert.equal(log.length,1);
 assert.ok(b.effects.every(e=>e.name!==log[0]));
});
test('a cabin parcel stays fixed to the floor across the handoff, even when the passenger is left behind',()=>{
 for(const id of cars)for(const ghostRoute of routesFor(id).filter(k=>k!=='foot'))for(const direction of [-1,1]){
  const a=create(id,TYPES[id].dur+.19),b=performanceFor(a,{kit:9,direction,ghostRoute});
  const first=sample(a,b,7.47).parcel;
  for(const t of [7.481,8.44,10.4,11.42,b.duration-.4]){
   const p=sample(a,b,t),box=p.parcel;
   assert.ok(box.visible&&p.keepCabinBox);
   const travel=doorState(a,b,t,{front:0,opening:0}).travel-doorState(a,b,7.47,{front:0,opening:0}).travel;
   assert.ok(Math.abs(box.center[0]-first.center[0]-travel)<1e-6);
   assert.deepEqual(box.center.slice(1),first.center.slice(1));
   for(const key of ['yaw','tilt','roll'])assert.equal(box[key],first[key]);
  }
 }
});
test('a bike cannot jump to the lane or flip at remount, including a late stop and reverse escape',()=>{
 for(const id of bikes)for(const when of [5.85,6.46,TYPES[id].dur-.81,TYPES[id].dur+.17])for(const direction of [-1,1]){
  const a=create(id,when),b=performanceFor(a,{kit:9,direction,ghostRoute:'remount'});
  let prev=sample(a,b,8.8).board;
  for(let frame=1;frame<=300;frame++){
   const t=8.8+frame/60,board=sample(a,b,t).board;
   assert.ok(Math.hypot(board.x-prev.x,board.z-prev.z)<.11,[id,when,direction,t]);
   const turn=board.yaw-prev.yaw;
   assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<.24,[id,when,direction,t,turn]);
   prev=board;
  }
 }
});
test('partner cries stay inside their own reply, including slow playback and second triggers',()=>{
 for(const id of cars)for(let kit=0;kit<=9;kit++){
  const a=create(id,TYPES[id].grab+1.84);
  const pit=performanceFor(a,{kit:4});
  for(const b of [performanceFor(a,{kit}),...(kit===4?[]:[burstInPit(pit,kit,2.1)])]){
   const cue=b.effects.find(e=>e.name.startsWith('reaction-'));
   assert.ok(cue&&cue.time<cue.end,[id,kit]);
   assert.ok(companionReply(b,(b.burstAt??0)+cue.time));
   const events=[],sound={play:(name,opt)=>events.push({name,...opt})};
   for(const t of [cue.time-.01,cue.time+.01,cue.time+.016])playStory(sound,b,{},t);
   playStory(sound,b,{},cue.end+.01,true);
   assert.equal(events.filter(e=>e.name===cue.name).length,1);
  }
 }
});
test('a ghost passenger reply ends on its last frame, with no duplicate wake-up caption',()=>{
 for(const id of cars)for(const ghostRoute of routesFor(id).filter(k=>k!=='foot')){
  const b=performanceFor(create(id,TYPES[id].dur+.17),{kit:9,ghostRoute});
  const reply=b.script.find(s=>s.who==='thief');
  assert.equal(caption(b,reply.end-.01),reply.text);
  assert.notEqual(caption(b,reply.end+.01),reply.text);
 }
});

test('accomplice contact points follow the very same frame as the visible second burst',async()=>{
 const {impactContext}=await import('../src/game/play-rules.mjs');
 const {SECOND_BURST}=await import('../src/game/paint-contact.mjs');
 for(const id of cars)for(const reduced of [true,false]){
  const a=create(id,TYPES[id].grab+1.84);
  const event={actors:[id],crew:true,delay:0};
  const normal=performanceFor(a,{kit:3});
  const pit=performanceFor(a,{kit:4});
  pit.pitCenter=[-3.25,.047,1.1,1.72,1.29];
  for(const b of [normal,burstInPit(pit,3,1.48)]){
   const hit=impactContext(a,0,event,a.local,{},3,b,reduced);
   const t=(b.burstAt??0)+SECOND_BURST;
   const other=act(partnerPose(a),a,b,t,reduced,true);
   assert.deepEqual(hit.secondPartner.head,other.head);
   for(const dt of [.12,.37,1.16]){
    const peer=act(partnerPose(a),a,b,(b.burstAt??0)+dt,reduced,true);
    assert.deepEqual(hit.movingPose(dt).partner.hands,peer.hands);
   }
  }
 }
});
