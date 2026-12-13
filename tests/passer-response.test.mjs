import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {Vector3} from '../vendor/three/three.module.min.js';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';
import {gripVariant} from '../src/render/passer-hand.mjs';
import {makePan,coverHead} from '../src/render/frying-pan.mjs';
import {daySpec,outcome} from '../src/game/core.mjs';
import {impactContext,actorsAt,passerAt} from '../src/game/play-rules.mjs';
import {incident,accept,freeze,remaining,updateWindow,credit} from '../src/game/passer-response.mjs';
import {performanceFor,burstInPit} from '../src/animation/performance.mjs';
import {windowStart} from '../src/render/excavation.mjs';
import {beginResponse,responseFrame,responseStep} from '../src/animation/passer-response.mjs';
import {languages,setLanguage} from '../src/i18n/index.mjs';
import {passerLabel} from '../src/i18n/passer.mjs';

const cases=[
 [3,0,6.94,0,'protest'],[3,1,5.52,1,'duck'],[3,2,6.84,2,'shout'],[4,2,5.46,3,'duck'],
 [7,2,8.31,2,'panic'],[8,1,8,0,'panic'],[15,1,6.22,2,'curse'],[3,0,5.68,2,'stare',true]
];
function visit(n,i,local,kit,kind,pit=false){
 const day=daySpec(n),ev=day.events[i],t=ev.delay+local;
 const a=actorsAt(ev,t,n,i,4,0,6)[0];
 let plan=performanceFor(a,{kit:pit?4:kit},0,kind);
 if(pit){
  plan.pitCenter=outcome(a,4,{seed:1},day).spray.at;
  plan=burstInPit(plan,kit,windowStart(plan)+.12);
 }
 const street=t+(plan.burstAt??0);
 const context=impactContext(a,0,ev,street,day,kit,plan);
 const result=outcome(a,kit,{...context,seed:1},day),c=incident(ev,street,plan,result.spray);
 return {a,ev,street,plan,result,c};
}
test('first actual contact starts one window including a delayed second wave',()=>{
 const {ev,street,plan,result,c}=visit(...cases[3]);
 assert.ok(result.spray.groups.passer.length>1);
 assert.equal(c.at,result.spray.groups.passer[0].hitMs/1000);
 const spray={kit:3,groups:{passer:[{hitMs:976},{hitMs:1200}]}};
 assert.equal(incident(ev,street,plan,spray).at,.976);
 assert.equal(incident(ev,street,plan,{kit:0,groups:{}}),null);
 assert.equal(incident({...ev,bystander:false},street,plan,spray),null);
 assert.equal(incident(ev,street,plan,{...spray,inside:true}),null);
 assert.equal(incident(ev,street,plan,{...spray,kit:4}),null);
});
test('pops sample the moving passer, have finite range, and never bill them for paint',()=>{
 const {ev,street,plan,result,c}=visit(...cases[2]);
 assert.equal(c.at,0);
 assert.ok(!result.parts.some(p=>p.key==='passer'));
 const person=passerAt(ev,street);
 const spray={kit:2,level:1,at:[person.x+3.1,1.48,person.z]};
 assert.ok(incident(ev,street,plan,spray).at>0);
 assert.equal(incident(ev,street,plan,{...spray,at:[20,1,0]}),null);
 assert.equal(incident(ev,street,plan,{...spray,inside:true}),null);
});
test('deadline excludes 2000 ms and is neither reset by pauses nor stretched by a slow render',()=>{
 for(const dt of [1999.99,2000,2300]){
  const c={left:2000,at:.5};
  assert.equal(updateWindow(c,.499,0),false);
  assert.equal(updateWindow(c,.5,20),true);
  freeze(c,420);
  assert.equal(remaining(c,5000),0);
  updateWindow(c,.92,5420);
  assert.equal(remaining(c,5420),1600);
  assert.equal(accept(c,5020+dt),dt<2000);
  assert.equal(accept(c,5020+dt),false);
  assert.equal(updateWindow(c,3,8099),false);
 }
});
test('flat credit is independent of multipliers, zero clamp and cleanup, including pit combos',()=>{
 const r={score:0,base:600,penalty:980,bonuses:[{x:1.32}],parts:[]};
 assert.ok(credit(r));assert.equal(r.score,1000);
 assert.equal(r.base,600);assert.equal(r.penalty,980);assert.equal(credit(r),false);
 for(const field of ['ghost','devil','miss'])assert.equal(credit({[field]:true,score:-1}),false);
 for(const [code] of languages){setLanguage(code);assert.ok(passerLabel().length)}
 setLanguage('ja');
});
test('both meshes: contact stays on the head, both hands cover it, then one stays while running',async()=>{
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
 for(const file of ['porch-subject','elevator-subject-low']){
  const data=await readFile(new URL('../assets/models/'+file+'.glb',import.meta.url));
  const src=(await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;
  const passer=createElevatorRig(src,0x113456),actor=createElevatorRig(src,0x221939),pan=makePan();
  const grip=gripVariant(passer.root);
  let hands;
  passer.root.traverse(o=>{if(o.isSkinnedMesh&&o.material.name==='Hands')hands=o});
  const open=hands.geometry;
  grip.use(true);
  assert.notEqual(hands.geometry,open);
  assert.ok(hands.geometry.index.count>0&&hands.geometry.index.count<open.index.count);
  assert.ok(hands.geometry.index.array.every(i=>hands.geometry.attributes.position.getX(i)>0));
  grip.use(false);assert.equal(hands.geometry,open);
  grip.use(true);grip.dispose();assert.equal(hands.geometry,open);
  for(const args of cases){
   const {a,c,plan}=visit(...args);
   actor.model=a.model;
   for(const [late,reduced] of [[.18,false],[1.98,true]]){
    const b=c.action=beginResponse(c,a,plan,c.at+late,reduced);
    const at=t=>responseFrame(c,a,plan,t,reduced);
    if(plan.pit)assert.ok(b.hit>plan.exit.out);
    const contact=at(b.hit);
    const p=contact.thief,w=contact.walker;
    actor.pose(p);pan.aim(w,actor);passer.pose(w);pan.update(passer,w);
    const base=pan.root.localToWorld(new Vector3(0,-.027,.359));
    const head=actor.bone.Head.getWorldPosition(new Vector3());
    assert.ok(Math.hypot(base.x-head.x,base.z-head.z)<.13);
    assert.ok(base.y-head.y>.15&&base.y-head.y<.24);
    assert.ok(pan.root.position.distanceTo(passer.bone.Hand_r.getWorldPosition(new Vector3()))<.099);
    if(args[4]==='duck'&&late<1)assert.ok(w.hips[1]<.72);
    const fist=pan.root.getObjectByName('Closed right hand');
    for(const dt of [-.8,-.77,-.75,-.73,-.7,-.51,-.25,0,.20,.4,.46,.51,.55,.6,.68,.85]){
     const f=at(b.hit+dt);
     actor.pose(f.thief);pan.aim(f.walker,actor);passer.pose(f.walker);pan.update(passer,f.walker);
     // Distance to a cylinder enclosing the bowl, measured from the
     // centre of each head. Exclude only the deliberate contact interval.
     const clearance=rig=>{
      const center=rig.bone.Head.getWorldPosition(new Vector3());
      center.y+=.055;
      const v=pan.root.worldToLocal(center);
      return Math.hypot(Math.max(0,Math.hypot(v.x,v.z-.359)-.18),Math.max(0,Math.abs(v.y-.01)-.043));
     };
     assert.ok(clearance(passer)>.13,'bowl must clear the temple during the lift');
     if(dt>=.20)assert.ok(clearance(actor)>.13,'bowl cannot hit the head again');
     const wrist=pan.root.worldToLocal(passer.bone.Hand_r.getWorldPosition(new Vector3()));
     assert.ok(wrist.z<-.025,'wrist remains on the loop side of the fingers');
     if(!dt)assert.ok(wrist.y>0,'right hand stays over the handle at contact');
     fist.updateWorldMatrix(true,false);
     assert.ok(fist.visible&&fist.matrixWorld.elements.every(Number.isFinite));
    }
    const held=at(b.hit+.38).thief;
    assert.deepEqual(held.cover,[1,1]);assert.ok(held.expression.open>.5);
    const run=at(b.run+.55).thief;
    actor.pose(run);coverHead(actor,run);
    const near=b.side>0?0:1;
    assert.equal(run.cover[near],1);assert.equal(run.cover[1-near],0);
    const crown=actor.bone.Head.getWorldPosition(new Vector3());
    const palm=actor.bone[near?'Hand_l':'Hand_r'].getWorldPosition(new Vector3());
    assert.ok(palm.distanceTo(crown)<.245);
    assert.ok(run.run>.9);assert.equal(run.parcel.visible,false);
    assert.ok(Math.abs(at(b.finish).thief.hips[0]-p.hips[0])>6);
   }
  }
 }
});

test('the underside faces forward at rest, even when inspected from the right and left',()=>{
 const {a,plan,c}=visit(...cases[0]);
 const b=c.action=beginResponse(c,a,plan,c.at+.41);
 const w=responseFrame(c,a,plan,b.hit-.51).walker;
 const pan=makePan(),palm={getWorldPosition:pos=>pos.set(0,1.5,0)};
 pan.update({bone:{Hand_r:palm,Finger3_1_r:palm}},w);
 const bottom=new Vector3(0,-1,0).applyQuaternion(pan.root.quaternion);
 const views=Array.from({length:8},(_,i)=>{
  const yaw=w.yaw-i*Math.PI/4;
  const forward=new Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const screenRight=new Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  return {front:forward.dot(bottom),right:screenRight.dot(bottom)};
 });
 assert.ok(views[0].front>.96&&views[4].front<-.96);
 assert.ok(views[1].front>.6&&views[7].front>.6);
 assert.ok(views[3].front<-.6&&views[5].front<-.6);
 // In profile, the metal base stays on the side the actor is facing.
 assert.ok(views[2].right>.96&&views[6].right<-.96);
 assert.ok(Math.abs(views[2].front)<.04&&Math.abs(views[6].front)<.04);
});
test('a missed chance eases back into the walk and never creates a second window',()=>{
 const {ev,a,c,plan,street}=visit(...cases[0]);
 updateWindow(c,c.at,100);
 assert.equal(updateWindow(c,c.at+2,2100),false);
 const seen=t=>responseFrame(c,a,plan,c.resume+t,false,passerAt(ev,street+c.at+t));
 assert.ok(seen(.1).walker);
 assert.equal(seen(.4),null);
 assert.equal(updateWindow(c,c.resume+.45,2600),false);
});
test('the rider clears the parked wheels before running across the road',()=>{
 for(const args of cases.slice(4,6)){
  const {a,c,plan}=visit(...args);
  const b=c.action=beginResponse(c,a,plan,c.at+.21);
  const wheel=b.board;
  for(let i=0;i<=60;i++){
   const {thief}=responseFrame(c,a,plan,b.run+i/60);
   const x=thief.hips[0]-wheel.x,z=thief.hips[2]-wheel.z;
   const across=x*Math.cos(wheel.yaw)-z*Math.sin(wheel.yaw);
   const along=x*Math.sin(wheel.yaw)+z*Math.cos(wheel.yaw);
   assert.ok(Math.abs(across)>.45||Math.abs(along)>(wheel.motor?1.04:.65));
   assert.equal(thief.board,wheel);
  }
 }
});
test('the same strike and covering hand stay inside portrait and landscape frames',async()=>{
 const {responseView}=await import('../src/ui/passer-focus.mjs');
 const {sensorSize}=await import('../src/ui/viewport.mjs');
 const {project,selectLens}=await import('../src/render/doorcam.mjs');
 for(const args of cases){
  const {a,c,plan}=visit(...args);
  const b=c.action=beginResponse(c,a,plan,c.at+.39);
  for(const time of [b.hit-.51,b.hit,b.hit+.36,b.run+.36]){
   const f=responseFrame(c,a,plan,time);
   for(const [clientWidth,clientHeight] of [[320,568],[390,844],[402,874],[430,932],[844,390],[1366,768]])for(const zoom of [true,false]){
    selectLens(daySpec(args[0]).location);
    const ui={scene:{clientWidth,clientHeight},reaction:{}};
    const {scale,dx,dy}=responseView(ui,f,null,zoom,false);
    const size=sensorSize(clientWidth,clientHeight,zoom);
    for(const point of [f.thief.head,f.walker.head]){
     const {x,y}=project(point,zoom);
     assert.ok(Math.abs(((x-.5)*scale+dx)*size)<clientWidth*.48);
     assert.ok(Math.abs(((y-.5)*scale+dy)*size)<clientHeight*.48);
    }
   }
  }
 }
 selectLens(0);
});

test('a leftward escape keeps the visible hand at the head after the far hand drops',()=>{
 const {a,c,plan}=visit(...cases[6]);
 const b=c.action=beginResponse(c,a,plan,c.at+.41);
 assert.equal(b.side,-1);
 for(const dt of [.56,.8,1.1,1.54]){
  const {thief}=responseFrame(c,a,plan,b.run+dt);
  assert.deepEqual(thief.cover,[0,1]);
  let posed=0;
  const hand={bone:{Head:{getWorldPosition:v=>v.fromArray(thief.head)}},pose:()=>posed++};
  coverHead(hand,thief);
  assert.equal(posed,1);
  assert.ok(thief.hands[1][2]>thief.head[2]);
 }
});

test('a slow refresh presents the exact impact pose once without shifting the input deadline',()=>{
 const {a,c,plan}=visit(...cases[0]);
 const b=c.action=beginResponse(c,a,plan,c.at+.38);
 for(const fps of [8,12,15,24,30,60,120]){
  let t=b.now,contacts=0;
  while(t<b.hit+.21){
   const step=responseStep(b,t,1/fps);
   assert.ok(step>0&&step<=1/fps);
   t+=step;
   if(t===b.hit){
    contacts++;
    assert.equal(responseFrame(c,a,plan,t).age,0);
   }
  }
  assert.equal(contacts,1);
 }
 assert.equal(responseStep(null,.6,.125),.125);
 assert.equal(c.left,2000);
});

test('the rendered pan is still descending on the last frame and springs clear on the next',async()=>{
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
 for(const file of ['porch-subject','elevator-subject-low']){
  const data=await readFile(new URL('../assets/models/'+file+'.glb',import.meta.url));
  const src=(await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;
  const passer=createElevatorRig(src,0x113456),actor=createElevatorRig(src,0x221939),pan=makePan();
  for(const args of cases){
   const {a,c,plan}=visit(...args);
   actor.model=a.model;
   for(const reduced of [false,true]){
    const b=c.action=beginResponse(c,a,plan,c.at+.41,reduced);
    const sample=dt=>{
     const {walker:w,thief:p}=responseFrame(c,a,plan,b.hit+dt,reduced);
     actor.pose(p);coverHead(actor,p);pan.aim(w,actor);passer.pose(w);pan.update(passer,w);
     const base=pan.root.localToWorld(new Vector3(0,-.027,.359));
     const head=actor.bone.Head.getWorldPosition(new Vector3());
     return {base,head,p,w,gap:base.y-head.y};
    };
    const impact=sample(0),before=sample(-1/60),after=sample(1/60),flinch=sample(.09);
    assert.ok(before.gap>impact.gap+.045,'no early resting pose');
    assert.ok(after.gap>impact.gap+.023,'no extra contact frames');
    assert.ok(flinch.gap>impact.gap+.12,'rebound must leave the head clear');
    assert.ok(flinch.head.distanceTo(impact.head)>(reduced?.008:.03),'low poses also react');
    assert.ok(flinch.p.expression.blink>.70);
    assert.ok(flinch.p.cover.every(w=>w<.45),'the reflex leads the hands');
    assert.ok(sample(.32).p.cover.every(w=>w===1));
    assert.ok(sample(-.25).w.twist<impact.w.twist-.16);
    assert.deepEqual(impact.w.feet,flinch.w.feet);
   }
  }
 }
});

test('a slow display shows the arc before contact even if the frame phase varies',()=>{
 for(const args of [cases[0],cases[1]]){
  const {a,c,plan}=visit(...args);
  const b=c.action=beginResponse(c,a,plan,c.at+.41);
  for(const fps of [8,12,15,24,30,60,120])for(let phase=0;phase<12;phase++){
   let t=b.hit-.3-phase/(12*fps),arc=false;
   for(let i=0;t<b.hit&&i<60;i++){
    const step=responseStep(b,t,1/fps);
    assert.ok(step>0&&step<=1/fps);
    t+=step;
    const left=(b.hit-t)/b.sweep;
    if(left>.21&&left<.65)arc=true;
   }
   assert.equal(t,b.hit);
   assert.ok(arc);
  }
 }
});

test('the shot holds steady while both characters move in opposite directions',async()=>{
 const {responseView}=await import('../src/ui/passer-focus.mjs');
 const {selectLens}=await import('../src/render/doorcam.mjs');
 for(const args of cases){
  selectLens(daySpec(args[0]).location);
  const {a,c,plan}=visit(...args);
  const b=c.action=beginResponse(c,a,plan,c.at+.41);
  for(const [clientWidth,clientHeight] of [[402,874],[844,390]])for(const zoom of [true,false]){
   const ui={scene:{clientWidth,clientHeight},reaction:{}};
   const view=dt=>responseView(ui,responseFrame(c,a,plan,b.hit+dt),null,zoom,false);
   const reference=view(0);
   for(const dt of [-.24,-.075,.06,.12,.21]){
    const pose=view(dt);
    for(const key of ['dx','dy','scale'])assert.ok(Math.abs(pose[key]-reference[key])<1e-6,key);
   }
  }
 }
 selectLens(0);
});

test('the entire rim stays visible on the rebound near the street edge',async()=>{
 const {responseView}=await import('../src/ui/passer-focus.mjs');
 const {sensorSize}=await import('../src/ui/viewport.mjs');
 const {project,selectLens}=await import('../src/render/doorcam.mjs');
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
 const data=await readFile(new URL('../assets/models/porch-subject.glb',import.meta.url));
 const src=(await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;
 const passer=createElevatorRig(src,0x113456),actor=createElevatorRig(src,0x221939),pan=makePan();
 try{
  for(const [day,index,delay] of [[4,2,1.955],[8,1,.015]]){
   selectLens(daySpec(day).location);
   const {a,c,plan}=visit(day,index,8.74,2,'panic');
   actor.model=a.model;
   const b=c.action=beginResponse(c,a,plan,c.at+delay);
   for(const dt of [-.25,-.08,0,.05,.09,.14,.2]){
    const f=responseFrame(c,a,plan,b.hit+dt);
    const {walker:w,thief:p}=f;
    actor.pose(p);coverHead(actor,p);pan.aim(w,actor);passer.pose(w);pan.update(passer,w);
    for(const [clientWidth,clientHeight] of [[320,568],[402,874],[844,390]])for(const zoom of [true,false]){
     const ui={scene:{clientWidth,clientHeight},reaction:{}};
     const {scale,dx,dy}=responseView(ui,f,null,zoom,false);
     const size=sensorSize(clientWidth,clientHeight,zoom);
     for(let j=0;j<16;j++){
      const angle=j*Math.PI/8;
      const rim=pan.root.localToWorld(new Vector3(.18*Math.sin(angle),.048,.359+.18*Math.cos(angle)));
      const {x,y}=project(rim.toArray(),zoom);
      assert.ok(Math.abs(((x-.5)*scale+dx)*size)<clientWidth*.48,'rim clipped at the side');
      assert.ok(Math.abs(((y-.5)*scale+dy)*size)<clientHeight*.48,'rim clipped vertically');
     }
    }
   }
  }
 }finally{selectLens(0)}
});
