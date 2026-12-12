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
  assert.ok(a.active,id);assert.equal(result.penalty,0);
  assert.equal(result.parts.find(p=>p.key==='knockout').value,560);
  assert.equal(result.spray.particles.length,0);
  assert.equal(dailyScore([result]),result.score);
  assert.equal(photoTime(plan),cue.photo);
  assert.equal(caption(plan,.2),'');assert.match(caption(plan,1.1),/K\.O\./);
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
  assert.ok(end.head[1]>.1);
 }
 const box=outcome(a,LOVE),total=pitCombo(pit,box);
 assert.equal(total.score,pit.score+box.parts.filter(x=>x.key!=='timing').reduce((n,p)=>n+p.value,0)+450);
 assert.equal(pitCombo(total,box),total);
});
