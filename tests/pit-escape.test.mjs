import test from 'node:test';
import assert from 'node:assert/strict';
import {actorAt,TYPES,canPit} from '../src/game/core.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {act,performanceFor,burstInPit,caption} from '../src/animation/performance.mjs';
import {rejoinTime} from '../src/animation/pit-climb.mjs';
import {pitOrigin,windowEnd,insidePit} from '../src/render/excavation.mjs';
import {sentence} from '../src/audio/story.mjs';
import {companionReply} from '../src/audio/partner.mjs';
import {launch,tossed} from '../src/animation/discard.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {project,selectLens} from '../src/render/doorcam.mjs';
import {sensorSize} from '../src/ui/viewport.mjs';
import {subjectCrop,photoTime} from '../src/ui/share.mjs';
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
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  for(let step=24;step<=100;step+=2){
   const body=sample(step/100);
   for(let i=0;i<2;i++){
    assert.ok(distance(body.shoulders[i],body.hands[i])<.69);
    assert.ok(distance(body.kneeStarts[i],body.feet[i])<.89);
   }
  }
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

test('no one-frame flashes between the fall, passenger, rider and police captions',()=>{
 for(const id of ['sprinter','duo','scooter'])for(const level of [1,5,9]){
  const [,p]=drop(id,level);
  for(let kit=0;kit<=9;kit++)for(const at of [.77,windowEnd(p)-.01]){
   const b=kit===4?p:burstInPit(p,kit,at);
   for(const line of b.script)assert.ok(line.end>line.start);
   let prev='',start=0;
   for(let i=0;i<b.duration*60;i++){
    const t=(b.burstAt??0)+i/60;
    const line=sentence(b,t)?.text||companionReply(b,t)||caption(b,t);
    if(prev===line)continue;
    if(prev)assert.ok(t-start>=.42,[id,level,kit,prev,t-start].join('/'));
    prev=line;start=t;
   }
  }
 }
});

test('a discarded carton stays beyond the far rim of a paired pit',()=>{
 for(const id of ['duo','boss','car_team'])for(const last of [false,true]){
  const [a,p]=drop(id,9,last);
  for(const b of [p,burstInPit(p,0,.79),burstInPit(p,9,2.31)]){
   const flight=launch(a,b);
   const {center:[x,,z]}=tossed(flight,flight.at+flight.flight+.65);
   assert.ok(!insidePit(b.pitCenter,x,z)&&z<b.pitCenter[2]-b.pitCenter[4]);
  }
 }
});

test('a late ghost cue never teleports the waking actor to the exit, even at fractional frame times',()=>{
 for(const id of ['sprinter','duo','boss','motorbike'])for(const level of [1,9]){
  const [a,p]=drop(id,level,true);
  for(const at of [.79,1.48,windowEnd(p)-.01]){
   const b=burstInPit(p,9,at),{lead,climb}=b.exit;
   let prev=pose(a,b,lead-.01);
   for(const dt of [0,1e-10,.01,.02,climb*.02]){
    const v=pose(a,b,lead+dt);
    const move=Math.hypot(...v.hips.map((x,i)=>x-prev.hips[i]));
    assert.ok(move<.19,[id,level,at,dt,move].join('/'));
    assert.ok(v.hips[1]<p.pitCenter[1]+.58-p.depth);
    prev=v;
   }
  }
 }
});

test('the escaping partner turns continuously while the other person stays down',()=>{
 for(const id of ['duo','boss','car_team'])for(const level of [1,9])for(const kit of [5,6]){
  const [a,p]=drop(id,level,true);
  const b=burstInPit(p,kit,windowEnd(p)-.01);
  const out=b.exit.peerLead+b.exit.peerSpan;
  let last;
  for(let tick=-2;tick<=34;tick++){
   const t=out+tick/60,carrier=pose(a,b,t);
   const v=pose(a,{...b,carrier,partnerDispatch:carrier.dispatch},t,true);
   if(last)for(let i=0;i<2;i++){
    const move=Math.hypot(...v.hands[i].map((x,j)=>x-last.hands[i][j]));
    assert.ok(move<.165,[id,level,kit,tick,i,move].join('/'));
   }
   last=v;
  }
 }
});

test('a discarded parcel clears the rider, the exit and the parked vehicle',()=>{
 for(const id of ['scooter','motorbike','cruiser'])for(const last of [false,true]){
  const [a,p]=drop(id,9,last),{board}=samplePose(a);
  for(const b of [p,burstInPit(p,0,.79),burstInPit(p,3,windowEnd(p)-.01)]){
   const f=launch(a,b),[x,,z]=tossed(f,f.at+f.flight+.65).center;
   assert.ok(!insidePit(p.pitCenter,x,z));
   assert.ok(Math.hypot(x-board.x,z-board.z)>1.1,id);
   assert.ok(Math.abs(z-p.pitCenter[2])>1.36);
  }
 }
});

test('paired portrait zoom keeps the whole opening in view and the share crop on the surface',t=>{
 t.after(()=>selectLens(0));
 for(const [width,height] of [[320,568],[402,874]]){
  const ui={scene:{style:{setProperty(){}},clientWidth:width,clientHeight:height,getBoundingClientRect:()=>({width,height})},
   reaction:{dataset:{},style:{}},colorLayer:{style:{}}};
  const [a,base]=drop('car_team',9);
  const [x,y,z,rx,rz]=base.pitCenter;
  for(const site of [3,4])for(const zoom of [true,false]){
   selectLens(site);
   for(const kit of [0,3,4,9]){
    const plan=kit===4?base:burstInPit(base,kit,1.48);
    const age=kit===4?2.30:photoTime(plan);
    const f=closeup(ui,a,plan,age,zoom,false);
    const size=sensorSize(width,height,zoom);
    const crop=subjectCrop(a,plan,age,zoom,f,false);
    const lens=f.lensZoom??zoom;
    const pt=project([x,y,z],lens);
    for(const k of ['x','y']){
     const v=.5+(pt[k]-.5)*f.scale+f['d'+k];
     assert.ok(v>=crop[k]&&v<=crop[k]+crop.size);
    }
    if(kit!==4)continue;
    for(let i=0;i<48;i++){
     const angle=i*Math.PI/24;
     const point=project([x+rx*Math.cos(angle),y,z+rz*Math.sin(angle)],lens);
     assert.ok(Math.abs((point.x-.5)*f.scale+f.dx)*size<width/2);
     assert.ok(Math.abs((point.y-.5)*f.scale+f.dy)*size<height/2);
    }
   }
  }
 }
});
