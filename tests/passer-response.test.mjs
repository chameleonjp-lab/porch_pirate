import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {Vector3} from '../vendor/three/three.module.min.js';
import {createElevatorRig} from '../src/render/elevator-rig.mjs';
import {makePan,coverHead} from '../src/render/frying-pan.mjs';
import {daySpec,outcome} from '../src/game/core.mjs';
import {impactContext,actorsAt,passerAt} from '../src/game/play-rules.mjs';
import {incident,accept,freeze,remaining,updateWindow,credit} from '../src/game/passer-response.mjs';
import {performanceFor,burstInPit} from '../src/animation/performance.mjs';
import {windowStart} from '../src/render/excavation.mjs';
import {beginResponse,responseFrame} from '../src/animation/passer-response.mjs';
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
  for(const args of cases){
   const {a,c,plan}=visit(...args);
   actor.model=a.model;
   for(const [late,reduced] of [[.18,false],[1.98,true]]){
    const b=c.action=beginResponse(c,a,plan,c.at+late,reduced);
    const at=t=>responseFrame(c,a,plan,t,reduced);
    if(plan.pit)assert.ok(b.hit>plan.exit.out);
    const contact=at(b.hit);
    const p=contact.thief,w=contact.walker;
    actor.pose(p);pan.aim(w,actor,p);passer.pose(w);pan.update(passer,w);
    const base=pan.root.localToWorld(new Vector3(0,-.027,.359));
    const head=actor.bone.Head.getWorldPosition(new Vector3());
    assert.ok(Math.hypot(base.x-head.x,base.z-head.z)<.13);
    assert.ok(base.y-head.y>.15&&base.y-head.y<.24);
    assert.ok(pan.root.position.distanceTo(passer.bone.Hand_r.getWorldPosition(new Vector3()))<.099);
    if(args[4]==='duck'&&late<1)assert.ok(w.hips[1]<.72);
    const held=at(b.hit+.38).thief;
    assert.deepEqual(held.cover,[1,1]);assert.ok(held.expression.open>.5);
    const run=at(b.run+.55).thief;
    actor.pose(run);coverHead(actor,run);
    assert.equal(run.cover[0],1);assert.equal(run.cover[1],0);
    assert.ok(run.run>.9);assert.equal(run.parcel.visible,false);
    assert.ok(Math.abs(at(b.finish).thief.hips[0]-p.hips[0])>6);
   }
  }
 }
});
