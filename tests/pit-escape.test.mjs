import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,TYPES,canPit} from '../src/game/core.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {act,performanceFor,burstInPit,caption} from '../src/animation/performance.mjs';
import {rejoinTime} from '../src/animation/pit-climb.mjs';
import {pitOrigin,windowEnd,insidePit} from '../src/render/excavation.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {languages,setLanguage,words} from '../src/i18n/index.mjs';
import {dialogueFor} from '../src/i18n/dialogue.mjs';

function drop(id,level,late=false,take=51){
 const type=TYPES[id];
 let a;
 for(let local=type.grab;local<type.dur;local+=.068){
  const actor=actorAt(id,local,4,0,3,level);
  if(!canPit(actor))continue;
  a=actor;if(!late)break;
 }
 assert.ok(a,id);
 const q=samplePose(a);
 const plan=performanceFor(a,{kit:4,take,ghostRoute:'ride',direction:1});
 plan.pitCenter=pitOrigin(q.hips,true,q.board,type.car?partnerPose(a).hips:null);
 plan.resumeAt=rejoinTime(a,plan);
 return [a,plan];
}
const pose=(a,b,t,peer=false)=>act(peer?partnerPose(a):samplePose(a),a,b,t,false,peer);
test('every localized deck has every phrase, including the 41 new pit reactions',()=>{
 const ja=dialogueFor('ja'),en=dialogueFor('en');
 assert.equal(languages.length,15);
 const seen=new Set();
 try{
  for(const [code] of languages){
   setLanguage(code);
   assert.deepEqual(Object.keys(words).sort(),Object.keys(ja).sort());
   let count=0;
   for(const [id,lines] of Object.entries(words)){
    assert.equal(lines.length,ja[id].length,code+'/'+id);
    assert.equal(new Set(lines).size,lines.length,code+'/'+id);
    for(const [i,line] of lines.entries()){
     assert.ok(line.trim()&&!/undefined|\uFFFD/.test(line));
     if(id==='tabs')continue; // e.g. Garage and Police are also French
     if(code!=='ja')assert.notEqual(line,ja[id][i],code+'/'+id+'/'+i);
     if(code!=='en')assert.notEqual(line,en[id][i],code+'/'+id+'/'+i);
    }
    if(/^pit[A-Z]/.test(id)&&id!=='pitRide')count+=lines.length;
   }
   assert.equal(count,41);
   for(const id of ['sprinter','duo'])for(const level of [1,5,9])for(const take of [6,7,8,9,10,11]){
    const [,p]=drop(id,level,false,take);
    for(let kit=0;kit<10;kit++){
     const b=kit===4?p:burstInPit(p,kit,1.35);
     for(const c of b.exit.cues){
      assert.ok(c.end>c.start&&c.end<=b.duration);
      assert.equal(caption(b,(c.start+c.end)/2),words[c.group][c.n]);
      seen.add(c.group+'/'+c.n);
     }
    }
   }
  }
  assert.equal(seen.size,41);
 }finally{setLanguage('ja')}
});
test('depth sets the climb duration, handholds and slip before clearing the rim',()=>{
 let previous=0;
 for(let level=1;level<=9;level++){
  const [a,p]=drop('sprinter',level),{lead,climb,out}=p.exit;
  assert.ok(lead>p.release&&p.release>windowEnd(p)&&climb>previous);
  previous=climb;
  const sample=u=>pose(a,p,lead+u*climb);
  const planted=sample(.46);
  assert.deepEqual(planted.hands,sample(.59).hands);
  assert.equal(planted.parcel.visible,false);
  assert.equal(sample(.41).hips[1]<sample(.34).hips[1],level>=7);
  const clear=pose(a,p,out+.04);
  assert.ok(clear.feet.every(([x,y,z])=>y>.07&&!insidePit(p.pitCenter,x,z)));
  assert.ok(pose(a,p,out+1.36).fleeing);
  assert.ok(pose(a,p,lead-.01).hips[1]<1.17-p.depth);
 }
});
test('all escape routes stay outside the opening, even for last-moment drops',()=>{
 for(const id of Object.keys(TYPES))for(const late of [false,true]){
  const [a,p]=drop(id,9,late);
  for(const b of [p,burstInPit(p,3,windowEnd(p)-.01)]){
   for(const peer of TYPES[id].car?[true,false]:[false]){
    for(let t=b.exit.out+.18;t<b.duration;t+=.04){
     const v=pose(a,b,t,peer);
     assert.ok(v.hips.every(Number.isFinite));
     assert.equal(insidePit(p.pitCenter,v.hips[0],v.hips[2]),false,id+' '+t);
    }
    const end=pose(a,b,b.duration-.0001,peer);
    const next={...a,local:b.resumeAt};
    const target=peer?partnerPose(next):samplePose(next,0,{empty:true});
    assert.ok(Math.hypot(...end.hips.map((x,i)=>x-target.hips[i]))<.002);
   }
  }
 }
});
test('paired pit camera stays finite across ordinary, unconscious and scripted endings',()=>{
 const [a,p]=drop('duo',9);
 const style={setProperty(){}};
 const ui={scene:{style,clientWidth:320,clientHeight:568,getBoundingClientRect:()=>({width:320,height:568})},
  reaction:{dataset:{},style:{}},colorLayer:{style:{}}};
 for(let k=0;k<=9;k++){
  const b=k===4?p:burstInPit(p,k,1.6);
  for(const t of [1.7,2.38,b.duration-.63])for(const reduced of [false,true]){
   const lens=closeup(ui,a,b,t,false,reduced);
   assert.ok([lens.scale,lens.dx,lens.dy].every(Number.isFinite),k+' '+t);
  }
  if(k===5||k===6){
   assert.equal(b.exit.out,Infinity);
   assert.ok(pose(a,b,b.duration-.01).hips[1]<0);
  }
 }
});
