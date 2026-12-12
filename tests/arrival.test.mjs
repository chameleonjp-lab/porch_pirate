import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {actorAt} from '../src/game/core.mjs';
import {actorsAt} from '../src/game/play-rules.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {syncTaunt} from '../src/audio/taunts.mjs';
import {banter} from '../src/audio/banter.mjs';
import {project} from '../src/render/doorcam.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {sensorSize} from '../src/ui/viewport.mjs';
import {porchEdges} from '../src/render/location.mjs';

test('jogging: flight, heel recovery, stride, floor contacts and continuous street entry across five routes',()=>{
 for(let r=0;r<5;r++){
  let last,air=0,plant=0,reach=0,lift=0;
  for(let i=-89;i<90;i++){
   const a=samplePose({...actorAt('runner',i/60,4,0,r),local:i/60});
   if(last){
    assert.ok(Math.hypot(...a.hips.map((v,j)=>v-last.hips[j]))<.078);
    for(let k=0;k<2;k++)if(a.planted[k]&&last.planted[k]){
     assert.deepEqual(a.feet[k],last.feet[k]);plant++;
    }
   }
   if(!a.contact.some(Boolean))air++;
   lift=Math.max(lift,...a.feet.map(q=>q[1]));
   reach=Math.max(reach,Math.abs(a.feet[0][2]-a.feet[1][2]));
   last=a;
  }
  assert.ok(air>=30&&air<72&&plant>=20&&lift>.41&&reach>.74);
 }
});
test('ten voiced exchanges without repeats, mute and resume without duplicate playback',async()=>{
 assert.equal(new Set(banter.map(b=>b.ja)).size,10);
 const seen=new Set();
 for(let i=0;i<10;i++){
  const calls=[],sound={play:(name,opts)=>calls.push([name,opts.offset])};
  let state;
  for(const [t,on] of [[2.74,true],[3.08,true],[3.5,true],[3.7,false],[4.4,true],[5.49,true]]){
   const a=actorAt('duo',t);
   state=syncTaunt(a,state,sound,on);
   assert.equal(!!a.taunt,t>=3&&t<5.42);
   if(a.taunt)assert.equal(a.taunt.partner,t>4.3);
  }
  assert.equal(calls.length,2);assert.equal(calls[0][0],calls[1][0]);assert.ok(Math.abs(calls[1][1]-1.4)<.001);
  const bytes=await readFile(new URL('../assets/sound/'+calls[0][0]+'.wav',import.meta.url));
  assert.equal(bytes.readUInt32LE(24),24000);
  const {cut,mouth}=banter[state.id];
  for(const phrase of [mouth.slice(0,cut*20),mouth.slice(Math.ceil(cut*20))])assert.ok(phrase.filter(n=>n>2).length>5);
  seen.add(state.id);
 }
 assert.equal(seen.size,10);
});
test('both heads approach the lens and the balloon tail follows the speaker at mobile and desktop sizes',()=>{
 for(const [w,h] of [[320,318],[390,549],[402,606],[430,669],[700,302],[720,396]])for(const zoom of [false,true]){
  const style={setProperty(k,v){this[k]=v}},label={style,dataset:{},offsetWidth:209,offsetHeight:68};
  const ui={scene:{style,clientWidth:w,clientHeight:h},reaction:label,colorLayer:{style:{}}};
  const s=sensorSize(w,h,zoom);
  let last=0;
  for(const partner of [false,true]){
   const a={...actorAt('duo',partner?4.3:3.69),taunt:{partner,text:'テスト'}};
   const shift=closeup(ui,a,null,0,zoom,false);
   const head=project((partner?partnerPose:samplePose)(a).head,zoom);
   assert.ok(head.depth<1.55&&head.depth>1);
   const x=w*.5+(head.x-.5)*s,y=h*.5+(head.y-.5+(shift?.dy||0))*s;
   assert.ok(x>0&&x<w&&y>0&&y<h);
   assert.equal(label.dataset.tone,'taunt');assert.equal(label.hidden,false);
   assert.ok(parseFloat(style.top)-68>y);
   const tip=parseFloat(style.left)+parseFloat(style['--tail'])-104.5;
   assert.ok(tip>last);last=tip;
  }
  closeup(ui,actorAt('duo',6.35),null,0,zoom,false);
  assert.ok(label.hidden);
 }
});
test('foreground has two independently traced columns per plate and large bike enters from road before visitor timer',()=>{
 assert.equal(porchEdges.length,7);
 for(const pair of porchEdges){
  assert.equal(pair.length,2);
  for(const line of pair){
   assert.ok(line.length>=6&&line[0][1]===0&&line.at(-1)[1]>200&&line.at(-1)[0]===0);
  }
 }
 const [a]=actorsAt({actors:['cruiser'],delay:2},.49,12,0);
 assert.ok(samplePose(a).board.z< -2.5);
});
test('a delayed frame follows the real speaker rather than restarting the line',()=>{
 let seconds=14,plays=0;
 const sound={play(){plays++},seconds:()=>seconds};
 const state=syncTaunt(actorAt('duo',3),null,sound,true);
 seconds+=1.4;
 const actor=actorAt('duo',3.58);
 syncTaunt(actor,state,sound,true);
 assert.ok(actor.taunt.partner);
 assert.equal(plays,1);
});
