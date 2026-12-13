import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three/three.module.min.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {alternatives} from '../src/render/outfits.mjs';
import {looks,dress} from '../src/render/wardrobe.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {TYPES,actorAt,daySpec,outcome} from '../src/game/core.mjs';
import {loadGarage,roadVehicle} from '../src/render/traffic.mjs';
import {vehicleProfiles} from '../src/render/realism.mjs';
import {parcelModel,motorbikeModel} from '../src/render/props.mjs';
import {createColorPop} from '../src/render/color-pop.mjs';
import {VIEW,porchFloor} from '../src/render/doorcam.mjs';

// Test full model traversal and the shader inputs without requiring a GPU.
// The drawing context here checks numeric inputs only, not raster quality.
let draws=0;
const methods={
 getImageData:()=>({data:new Uint8ClampedArray(0)}),
 createRadialGradient:()=>({addColorStop(){}}),
 createLinearGradient:()=>({addColorStop(){}})
};
const ctx=new Proxy(methods,{get(obj,key){
 return key in obj?obj[key]:(...args)=>{
  for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),key);
  draws++;
 };
}});
globalThis.document={createElement:()=>({getContext:()=>ctx,setAttribute(){}})};
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
globalThis.Image=class {set src(x){queueMicrotask(()=>this.onload())}};
const read=path=>readFile(new URL('../'+path,import.meta.url));
const file=await read('assets/models/elevator-subject-low.glb');
const src=(await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
function checkMesh(o){
 if(!o.isMesh)return;
 for(const attr of ['position','normal','uv']){
  const a=o.geometry.attributes[attr];
  if(a)assert.ok(a.array.every(Number.isFinite),attr);
 }
 assert.ok(o.matrixWorld.elements.every(Number.isFinite));
}
test('each role has its own outfit, pose and local paint uniform on skin and fabric',()=>{
 const colors=new Set();
 for(const id of [...Object.keys(TYPES),'passer']){
  const role=id==='passer'?'sprinter':id;
  const a=dress(src,id);colors.add(looks[id][0]);
  const p=samplePose(actorAt(role,TYPES[role].grab+.42));
  a.pose(p);a.paint('#ff3355',1,1,[{hitMs:4,u:.5,v:.35,phi:1,w:.05,id:1}],23);let count=0;
  a.root.traverseVisible(o=>{
   checkMesh(o);const m=o.material;if(!m?.userData.ink)return;
   const shader={...T.ShaderLib.standard,uniforms:{}};
   m.onBeforeCompile(shader);
   assert.ok(shader.vertexShader.includes('vCloth=vec2('));
   assert.ok(shader.fragmentShader.includes('float wetInk=')&&shader.fragmentShader.includes('inkLoad*vFront'));
   assert.ok(shader.fragmentShader.includes('roughnessFactor=mix('));
   assert.equal(shader.uniforms.inkLoad.value,1);count++;
  });
  assert.ok(count>=3);a.paint(null);
  a.root.traverseVisible(o=>{if(o.material?.userData.ink)assert.equal(o.material.userData.ink.strength.value,0)});
 }
 assert.equal(colors.size,Object.keys(TYPES).length+1);
});
test('all seasons and the local vehicle texture sheets ship with the game',async()=>{
 const names=new Set(Array.from({length:16},(_,i)=>daySpec(i+1).events.map(v=>v.weather)).flat());
 for(const name of [...names,'coachwork','tail','camera-frame']){
  const f=await read('assets/art/'+name+'.webp');
  assert.equal(f.toString('ascii',8,12),'WEBP');
 }
});
test('new vehicle meshes have finite UVs, full width, ground contact and movable doors',async()=>{
 await loadGarage();
 for(const [id,profile] of Object.entries(vehicleProfiles)){
  const {car,paint}=roadVehicle(id),bounds=new T.Box3().setFromObject(car);
  const size=bounds.getSize(new T.Vector3());
  assert.ok(Math.abs(size.x-profile.length)<.1);
  assert.ok(Math.abs(bounds.min.y)<.007);
  assert.ok(Math.abs(size.z-profile.width)<.30);
  const door=car.children.find(x=>x.isGroup);
  paint({opening:.82,outside:'#3abcde'});car.updateMatrixWorld(true);
  if(id!=='suv')assert.equal(door.visible,true);
  car.traverse(checkMesh);paint({inside:'#39eeff'});
  if(id!=='suv')assert.equal(door.visible,false);
 }
});
test('parcel skins, late paint cleanup and a projected splash are independent',()=>{
 const p=parcelModel(),pos={center:VIEW.package,yaw:.13},maps=new Set();
 for(let i=0;i<3;i++){p.update(pos,i,'#55deff');maps.add(p.root.children[0].material.map);p.root.traverse(checkMesh)}
 assert.equal(maps.size,3);p.update(pos,0,null);assert.equal(p.root.children.at(-1).visible,false);
 const begin=draws,pop=createColorPop({append(){}});
 for(const kit of [0,1,2,3,4]){
  const {spray}=outcome(actorAt('sprinter',4.2),kit);
  for(const zoom of [true,false])for(const time of [.01,.06,.13,.175,.25,.49,.92])pop.draw(spray,time,zoom,'#55deff');
 }
 assert.ok(draws>begin);pop.clear();
 const end=draws;pop.draw(null,3,false,'#55deff');assert.equal(draws,end);
});
test('the latest weather wins even when older background images load later',async()=>{
 const {locationArt}=await import('../src/render/location.mjs');
 const prev={Image:globalThis.Image,document:globalThis.document},files={},rendered=[];
 globalThis.Image=class{
  width=1254;height=1254;complete=true;
  set src(url){this.key=url.split('/').at(-1);files[this.key]=this}
 };
 globalThis.document={createElement(){
  const canvas={style:{}};
  canvas.getContext=()=>({...ctx,canvas,save(){},restore(){},translate(){},scale(){},
   clearRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},
   drawImage(img){if(img.key)rendered.push(img.key)}
  });
  return canvas;
 }};
 try{
  const stage=locationArt({append(){}});
  const one=stage.setup({weather:'sunny'}),two=stage.setup({weather:'rain'});
  assert.deepEqual(rendered,[]);
  files['rain.webp'].onload();assert.equal(await two,true);
  files['sunny.webp'].onload();await one;
  assert.deepEqual([...new Set(rendered)],['rain.webp']);
  await stage.setup({weather:'sunny'});assert.equal(rendered.at(-1),'sunny.webp');
  const failed=stage.setup({weather:'night'});files['night.webp'].onerror();
  assert.equal(await failed,false);
  const retry=stage.setup({weather:'night'});files['night.webp'].onload();
  assert.equal(await retry,true);assert.equal(rendered.at(-1),'night.webp');
  const day={weather:'sunny',events:[{weather:'sunny'},{weather:'evening'},{weather:'night'}]};
  const warm=stage.setup(day);
  files['evening.webp'].onerror();assert.equal(await warm,false);
  const fresh=stage.setup(day);files['evening.webp'].onload();assert.equal(await fresh,true);
 }finally{Object.assign(globalThis,prev)}
});

test('all four hooded jackets carry a lined, draped mesh on the chest',()=>{
 for(const id of ['sprinter','boss','car_team','cautious']){
  const rig=dress(src,id),hood=rig.root.getObjectByName('Folded hood');
  assert.equal(hood.parent.parent,rig.bone.Chest);
  assert.equal(hood.geometry.type,'BufferGeometry');
  const {position,color}=hood.geometry.attributes;
  assert.equal(position.count,color.count);
  assert.ok(Math.max(...color.array)>1&&Math.min(...color.array)<.4);
  hood.geometry.computeBoundingBox();
  const {min,max}=hood.geometry.boundingBox;
  assert.ok(max.x-min.x>.30&&max.x-min.x<.35,id+' shoulder width');
  assert.ok(max.y-min.y>.30&&max.y-min.y<.345,id+' hood height');
  assert.ok(min.z>-.165&&min.z<-.135,id+' back profile');
  // Compare the last 4 cm of each hem to the wider folded fabric above.
  const widths=[0,0];
  for(let i=0;i<position.count;i++){
   const y=position.getY(i);
   if(position.getZ(i)>-.04)continue;
   const band=y<min.y+.04?0:1;
   widths[band]=Math.max(widths[band],Math.abs(position.getX(i)));
  }
  assert.ok(widths[0]>.02&&widths[0]<widths[1]*.75);
  for(const time of [1,TYPES[id].grab,4.85]){
   rig.pose(samplePose(actorAt(id,time)));rig.root.updateMatrixWorld(true);
   hood.traverse(checkMesh);
  }
 }
});
test('motorbike wheels turn with travel and remain level when parked',()=>{
 const bike=motorbikeModel(),pose=t=>samplePose(actorAt('motorbike',t)).board;
 const wheels=bike.root.children.filter(c=>c.isGroup);
 assert.equal(wheels.length,2);
 for(const time of [1,2.5,6.2,7.6]){
  const b=pose(time);bike.update(b);bike.root.updateMatrixWorld(true);
  assert.deepEqual(bike.root.position.toArray(),[b.x,b.floor,b.z]);
  for(const w of wheels)assert.equal(w.rotation.x,b.travel/.27);
  bike.root.traverse(checkMesh);
 }
});

test('the swarm follows moving clothes on both rigs and produces foam only after the cry',async()=>{
 const {makeSwarm,swarmCount}=await import('../src/render/swarm.mjs');
 const {DEVIL,devilTime}=await import('../src/game/devil.mjs');
 const {act,performanceFor}=await import('../src/animation/performance.mjs');
 const detailed=await read('assets/models/porch-subject.glb');
 const source=(await new GLTFLoader().parseAsync(detailed.buffer.slice(detailed.byteOffset,detailed.byteOffset+detailed.byteLength),'')).scene;
 for(const rig of [dress(src,'sprinter'),dress(source,'cautious')]){
  const swarm=makeSwarm(),a=actorAt('sprinter',3.4),plan=performanceFor(a,{kit:DEVIL});
  const at=samplePose(a).parcel.center;
  function render(t){
   const pose=act(samplePose(a),a,plan,t);
   rig.pose(pose);swarm.update(rig,pose,at,t,false);
   const objects=swarm.root.children.slice(0,8);
   let n=0,flyers=0;
   for(const [i,o] of objects.entries()){
    assert.ok(o.isInstancedMesh);checkMesh(o);
    const data=o.instanceMatrix.array.subarray(0,o.count*16);
    assert.ok(data.every(Number.isFinite));
    n+=o.count;if(i>=4)flyers+=o.count;
   }
   const bubbles=swarm.root.children.at(-1).count;
   return [n,flyers,bubbles];
  }
  assert.deepEqual(render(0),[0,0,0]);
  assert.deepEqual(render(devilTime.photo),[144,swarmCount.flight,0]);
  assert.deepEqual(render(3.8),[144,36,32]);
  assert.deepEqual(render(5),[144,36,32]);
  assert.deepEqual(render(.001).slice(-1),[0]);
 }
});

test('the waist follows the spine through a faint and both knees bend upward on landing',async()=>{
 const {act,performanceFor}=await import('../src/animation/performance.mjs');
 const {DEVIL,devilTime}=await import('../src/game/devil.mjs');
 const bytes=await read('assets/models/porch-subject.glb');
 const detailed=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 for(const [source,id] of [[src,'sprinter'],[detailed,'cautious'],[detailed,'motorbike'],[src,'boss']]){
  const actor=actorAt(id,id==='motorbike'?7.5:id==='boss'?9.35:3.4,4,0,0);
  const plan=performanceFor(actor,{kit:DEVIL});
  const rig=dress(source,id),world=name=>rig.bone[name].getWorldPosition(new T.Vector3());
  for(let i=-2;i<=60;i++){
   const pose=act(samplePose(actor),actor,plan,devilTime.fall+i/60);
   rig.pose(pose);rig.root.updateMatrixWorld(true);
   const waist=world('Spine').sub(world('Hips')).normalize();
   const spine=world('Chest').sub(world('Spine')).normalize();
   assert.ok(waist.dot(spine)>.94,id+' bent at waist on frame '+i);
   if(i<50)continue;
   assert.ok(Math.abs(waist.y)<.13);
   for(const side of ['l','r']){
    const knee=world('Shin_'+side),thigh=world('Thigh_'+side),foot=world('Foot_'+side);
    assert.ok(knee.y>Math.max(thigh.y,foot.y),id+' reversed knee '+side);
    assert.ok(foot.distanceTo(thigh)>.77,id+' folded leg '+side);
   }
  }
 }
});

test('all dressed models settle on one level with head, waist, hands and heels supported',async()=>{
 const {act,performanceFor}=await import('../src/animation/performance.mjs');
 const {DEVIL}=await import('../src/game/devil.mjs');
 const bytes=await read('assets/models/porch-subject.glb');
 const detailed=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 for(const [id,model] of [...Object.keys(TYPES).map(id=>[id,id]),...Object.entries(alternatives)]){
  const actor={...actorAt(id,TYPES[id].grab+.69,4),model},rig=dress(detailed,model);
  const pose=act(samplePose(actor),actor,performanceFor(actor,{kit:DEVIL}),id==='cautious'?4.85:5.15);
  rig.pose(pose);rig.root.updateMatrixWorld(true);
  const [x,,z]=pose.hips,ground=porchFloor(x,z);
  const pos=name=>rig.bone[name].getWorldPosition(new T.Vector3());
  for(const name of ['Hips','Chest','Neck','Head','Foot_l','Foot_r']){
   const p=pos(name);
   assert.equal(porchFloor(p.x,p.z),ground,id+' on a stair at '+name);
   assert.ok(p.y-ground<.25,id+' raised '+name);
  }
  assert.ok(Math.abs(pos('Head').y-pos('Hips').y)<.10,id+' arched back');
  // Skin, hair, shoes and accessories are the actual surfaces the viewer sees.
  // The suit includes the thighs, so split it along the long axis of the body.
  const gap={waist:Infinity,back:Infinity,head:Infinity,
   handsL:Infinity,handsR:Infinity,heelsL:Infinity,heelsR:Infinity};
  const v=new T.Vector3();
  rig.root.traverseVisible(mesh=>{
   if(!mesh.isMesh)return;
   let parent=mesh;
   while(parent&&!parent.isBone)parent=parent.parent;
   const m=mesh.material.name;
   const part=m==='Hands'?'hands':m==='Black outsole'?'heels':
    parent?.name==='Head'?'head':parent?.name==='Chest'?'back':null;
   if(!part&&m!=='Suit wool')return;
   for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld);
    let key=part;
    if(part==='hands'||part==='heels'){
     const side=(v.x-x)*Math.cos(pose.yaw)-(v.z-z)*Math.sin(pose.yaw);
     key+=side>0?'L':'R';
    }
    if(m==='Suit wool'){
     const along=(v.x-x)*Math.sin(pose.yaw)+(v.z-z)*Math.cos(pose.yaw);
     if(along>=.17)continue;
     key=along<-.18?'back':'waist';
    }
    gap[key]=Math.min(gap[key],v.y-porchFloor(v.x,v.z));
   }
  });
  for(const [part,metres] of Object.entries(gap)){
   assert.ok(metres>-.015&&metres<(part==='back'?.036:.015),model+' '+part+' gap: '+metres);
  }
  rig.pose(samplePose(actor));
  const hood=rig.root.getObjectByName('Folded hood');
  if(hood)assert.equal(hood.scale.z,1);
 }
});

test('wrists sweep clear of shoulders and knees keep the same bend plane throughout a faint',async()=>{
 const {act,performanceFor}=await import('../src/animation/performance.mjs');
 const {DEVIL,devilTime}=await import('../src/game/devil.mjs');
 const joints=['Forearm_l','Forearm_r','Hand_l','Hand_r','Shin_l','Shin_r'];
 for(const id of ['sprinter','cautious','scooter','motorbike']){
  const rig=dress(src,id);
  for(const local of [TYPES[id].grab+.69,TYPES[id].dur-.1]){
   const actor=actorAt(id,local,4,0,0,9),plan=performanceFor(actor,{kit:DEVIL});
   const prev={};
   for(let frame=-36;frame<=50;frame++){
    const t=devilTime.fall+frame/60;
    rig.pose(act(samplePose(actor),actor,plan,t));
    rig.root.updateMatrixWorld(true);
    for(const name of joints){
     const point=rig.bone[name].getWorldPosition(new T.Vector3());
     const q=rig.bone[name].getWorldQuaternion(new T.Quaternion());
     if(prev[name]){
      const label=id+' '+name+' at '+t;
      assert.ok(q.angleTo(prev[name].q)<.35,label+' sudden rotation');
      assert.ok(point.distanceTo(prev[name].point)<.135,label+' sudden displacement');
     }
     prev[name]={q,point};
    }
   }
  }
 }
});

test('Love Tap coil and streamers track all dressed actors through contact and landing',async()=>{
 const {makeLoveGlove}=await import('../src/render/love-glove.mjs');
 const {act,performanceFor}=await import('../src/animation/performance.mjs');
 const {LOVE,loveTime:cue}=await import('../src/game/love.mjs');
 const bytes=await read('assets/models/porch-subject.glb');
 const detailed=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 const fx=makeLoveGlove(),coil=fx.root.children[0],tape=fx.root.children.at(-1);
 for(const id of Object.keys(TYPES)){
  const actor=actorAt(id,TYPES[id].dur-.18,4,0,2,9),rig=dress(detailed,id),plan=performanceFor(actor,{kit:LOVE});
  const pos=name=>rig.bone[name].getWorldPosition(new T.Vector3());
  let initial;
  for(const time of [.22,cue.hit,cue.photo,1.45,1.8,2.1,3.52]){
   const pose=act(samplePose(actor),actor,plan,time);rig.pose(pose);
   fx.update(rig,pose,actor,time,false);fx.root.updateMatrixWorld(true);fx.root.traverseVisible(checkMesh);
   assert.equal(coil.visible,time>=cue.hit&&time<=cue.photo);
   assert.equal(tape.visible,time>=cue.hit);
   if(time===cue.hit){
    const glove=coil.children[0],tip=glove.localToWorld(new T.Vector3(0,.324,0));
    assert.ok(tip.distanceTo(pos('Head'))<.19);
   }
   // The two loose tips can now hang off a sleeve. Inspect the centre
   // of the first caught strip against the entire torso, not the free tip.
   const middle=()=>{const pos=tape.geometry.attributes.position;return new T.Vector3().fromBufferAttribute(pos,48).lerp(new T.Vector3().fromBufferAttribute(pos,49),.5)};
   if(time===1.45)initial=middle();
   if(time>2.6){
    const v=middle(),axis=new T.Line3(pos('Hips'),pos('Neck'));
    assert.ok(v.distanceTo(initial)>.4);
    assert.ok(axis.closestPointToPoint(v,true,new T.Vector3()).distanceTo(v)<.45);
    assert.ok(pos('Head').y<.33);
    for(const side of ['l','r'])assert.ok(pos('Shin_'+side).y>pos('Foot_'+side).y);
   }
  }
 }
});
test('all four new secondary costumes have a face, wearable geometry and finite joint transforms',()=>{
 for(const id of ['patrol','officer','deputy','dj']){
  const figure=dress(src,id);
  figure.pose(samplePose(actorAt('sprinter',3.5)));
  figure.root.updateMatrixWorld(true);
  figure.root.traverseVisible(checkMesh);
  assert.ok(figure.face.children.length>1,id);
 }
});

test('dressed visitors keep both hands on the box and follow all six vehicles, including banked turns',async()=>{
 const file=await read('assets/models/porch-subject.glb');
 const source=(await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
 for(const id of ['scooter','motorbike','cruiser','duo','car_team','boss']){
  const {grab,dur,car}=TYPES[id];
  for(const [i,model] of Object.values(alternatives).entries()){
   const rig=dress(source,model,i%4,id);
   const joint=name=>rig.bone[name].getWorldPosition(new T.Vector3());
   const times=car?[grab-.4,grab,grab+.43,dur-2.1,dur-1.48,dur-.68]:
    [.34,1.86,grab,grab+.43,5.72,6.18,6.56,8.34,8.78];
   for(const time of times){
    const a={...actorAt(id,time,4),model};
    const p=samplePose(a),snapshot=JSON.stringify(p);
    rig.pose(p);
    assert.equal(JSON.stringify(p),snapshot,'drawing must not modify the physical pose');
    for(const name of ['Head','Hips','Hand_r','Hand_l','Foot_r','Foot_l']){
     assert.ok(joint(name).toArray().every(Number.isFinite),model+' '+id+' '+name);
    }
    if(time===grab||time===grab+.43)for(let j=0;j<2;j++)assert.deepEqual(p.hands[j],p.parcel.grips[j]);
    if(car&&time===dur-.68){
     assert.ok(p.seated);assert.ok(Math.abs(joint('Hips').y-.52)<.04);
    }
    if(!p.board||p.steer<.9999)continue;
    const b=p.board,origin=new T.Vector3(b.x,b.floor,b.z);
    const local=new T.Quaternion().setFromEuler(new T.Euler(b.dip||0,b.yaw,b.lean||0,'YXZ')).invert();
    for(const k of [-1,1]){
     const side=k<0?'r':'l',label=[id,model,time,k].join('/');
     const hand=joint('Hand_'+side).lerp(joint('Finger3_1_'+side),.72).sub(origin).applyQuaternion(local);
     const grip=new T.Vector3(k*(b.motor?.302:.191),1.05,b.motor?.36:.275);
     assert.ok(hand.distanceTo(grip)<.012,label+' palm');
     const foot=joint('Foot_'+side).sub(origin).applyQuaternion(local);
     if(b.motor)assert.ok(foot.distanceTo(new T.Vector3(k*.208,.339,.153))<.003,label+' peg');
     else if(k===1)assert.ok(foot.distanceTo(new T.Vector3(.033,.183,.128))<.003,label+' deck');
    }
   }
   rig.dispose();
  }
 }
});

test('changing outfit releases only owned resources, never a shared body or another actor’s ink',()=>{
 const disposed=new Set();
 src.traverse(o=>o.geometry?.addEventListener('dispose',()=>disposed.add(o.geometry)));
 const a=dress(src,'cautious',0),b=dress(src,'cautious',3);
 const scene=new T.Scene();scene.add(a.root,b.root);
 const cloth=rig=>rig.root.getObjectByProperty('isSkinnedMesh',true);
 const wool=rig=>{let fabric;rig.root.traverse(o=>{if(o.material?.name==='Suit wool')fabric=o});return fabric};
 const original=wool(a),fresh=wool(b);
 assert.notEqual(original.material.map,fresh.material.map);
 assert.notEqual(original.material.userData.ink,fresh.material.userData.ink);
 a.paint('#f11266',1,1,[{hitMs:0,u:.5,v:.45,w:.01,id:1,phi:0}],100);
 assert.equal(original.material.userData.ink.strength.value,1);
 assert.equal(fresh.material.userData.ink.strength.value,0);
 let freed=0;
 for(const resource of [original.geometry,original.material.map,original.material.userData.ink.mask])
  resource.addEventListener('dispose',()=>freed++);
 a.dispose();assert.equal(freed,3);assert.equal(disposed.size,0);
 assert.equal(scene.children.length,1);
 b.pose(samplePose(actorAt('cautious',2.51)));b.root.traverseVisible(checkMesh);
 assert.ok(cloth(b).skeleton.bones.includes(b.bone.Head));
 b.dispose();
});

test('all 24 faces on both body meshes close the lids, hinge the jaw and rewind cleanly',async()=>{
 const bytes=await read('assets/models/porch-subject.glb');
 const detailed=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 const skinOf=root=>root.getObjectsByProperty('isMesh',true).find(o=>/^Skin/.test(o.material.name));
 const pose=samplePose(actorAt('cautious',1.68));
 assert.equal(Object.keys(looks).length,24);
 for(const source of [src,detailed]){
  const original=skinOf(source).geometry;
  const before=original.morphAttributes.position.map(a=>a.array.slice());
  const faces=new Set();
  for(const id of Object.keys(looks)){
   const rig=dress(source,id),skin=skinOf(rig.root);
   const mesh=name=>rig.face.getObjectByName(name).geometry.attributes.position;
   const hair=rig.root.getObjectsByProperty('isMesh',true).find(o=>/espresso/.test(o.material.name)).geometry;
   const points=hair.attributes.position;
   assert.ok(hair.index.count>300,id+' scalp preserved');
   assert.ok(!hair.index.array.some(j=>points.getY(j)<1.635&&points.getZ(j)>.125),id+' baked brows');
   const eyes=rig.face.getObjectsByProperty('name','Eye opening');
   const brows=rig.face.getObjectsByProperty('name','Eyebrow');
   const motion=expression=>{
    rig.pose({...pose,expression:{open:0,brow:0,blink:0,gazeX:0,gazeY:0,...expression}});
    rig.root.updateMatrixWorld(true);
    rig.face.traverse(checkMesh);
    const cavity=mesh('Mouth opening'),teeth=mesh('Upper teeth');
    // A shout must not split the corners in profile. Check all three
    // coordinates rather than relying on a frontal view.
    const upper=mesh('Upper lip'),lower=mesh('Lower lip');
    for(const i of [0,upper.count-4]){
     const edge=new T.Vector3().fromBufferAttribute(upper,i);
     assert.ok(edge.distanceTo(new T.Vector3().fromBufferAttribute(lower,i+3))<1e-7,id);
    }
    for(let j=0;j<teeth.count/3;j++){
     assert.ok(teeth.getY(3*j)>=cavity.getY(6*j)-1e-7,id);
     assert.ok(teeth.getY(3*j+2)<=cavity.getY(6*j+5)+1e-7,id);
    }
    for(const b of brows){
     const a=b.geometry.attributes.position;
     for(let i=0;i<a.count;i++)assert.ok(a.getX(i)*a.getX(0)>0,id);
    }
    return eyes.map(m=>{
     const a=m.geometry.attributes.position,i=(a.count-5)/2;
     return a.getY(i+4)-a.getY(i);
    });
   };
   assert.equal(eyes.length,2);assert.equal(brows.length,2);
   assert.ok(motion({}).every(h=>h>.009),id);
   const rest=mesh('Lower lip').array.slice(),edge=mesh('Lower lip').getY(67);
   faces.add([mesh('Eye opening').getX(0),mesh('Eye opening').getY(0),mesh('Upper lip').getX(0),mesh('Eyebrow').getY(49)].join());
   assert.ok(motion({blink:.5}).every(h=>h>.004&&h<.006),id);
   assert.ok(motion({blink:1,anger:1}).every(h=>Math.abs(h)<1e-7),id);
   motion({brow:.013,open:1});
   assert.ok(mesh('Lower lip').getY(67)<edge-.016,id);
   const jaw=skin.morphTargetDictionary.Fear;
   assert.equal(skin.morphTargetInfluences[jaw],1);
   assert.ok(skin.geometry.morphAttributes.position[jaw].array.some(v=>v<-.012),id);
   for(const open of [.02,.25,.55,.85,1])motion({open,anger:1,brow:-.008,gazeX:.004});
   motion({open:.14,smirk:-1});
   assert.equal(skin.morphTargetInfluences[skin.morphTargetDictionary.Relief],1);
   motion({});motion({});
   assert.deepEqual(mesh('Lower lip').array,rest,id);
   assert.equal(skin.morphTargetInfluences[jaw],0);
   rig.dispose();
  }
  assert.equal(faces.size,24);
  before.forEach((a,i)=>assert.deepEqual(original.morphAttributes.position[i].array,a));
 }
});

test('speaking does not trigger surprise and a blink closes during a simultaneous smile and scowl',()=>{
 const p=samplePose(actorAt('cautious',1.68));
 for(const id of Object.keys(looks)){
  const rig=dress(src,id),eyes=rig.face.getObjectsByProperty('name','Eye opening');
  const measure=expression=>{
   rig.pose({...p,recoil:0,check:0,expression});
   return eyes.map(m=>{
    const a=m.geometry.attributes.position;
    let span=0;
    for(let j=0;j<a.count;j+=5){
     assert.ok(a.getY(j+4)>=a.getY(j),id);
     span=Math.max(span,a.getY(j+4)-a.getY(j));
    }
    return span;
   });
  };
  const calm=measure({}),word=measure({open:.5}),shock=measure({open:.95,brow:.012});
  for(const i of [0,1]){
   assert.ok(Math.abs(word[i]-calm[i])<.00055,id);
   assert.ok(shock[i]>word[i]+.002,id);
  }
  for(const blink of [0,.45,.9,1]){
   const width=measure({blink,smirk:.85,brow:-.006,anger:.68,open:.57,gazeX:.005});
   if(blink===1)assert.ok(width.every(v=>v===0),id);
   else assert.ok(width.every(v=>v>0),id);
  }
  assert.deepEqual(measure({}),calm);
  rig.dispose();
 }
});

test('helmet straps follow both cheeks and the moving chin on each fitted rider',async()=>{
 const bytes=await read('assets/models/porch-subject.glb');
 const full=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 const p=samplePose(actorAt('cautious',1.68));
 const riders=['cruiser','patrol','motorbike','scooter','courier','ranger','wrap','varsity','beret','retro'];
 for(const source of [src,full])for(const id of riders){
  const rig=dress(source,id,0,riders.indexOf(id)<5?id:'motorbike');
  const skin=rig.root.getObjectsByProperty('isMesh',true).find(o=>/^Skin/.test(o.material.name));
  const strap=rig.face.getObjectByName('Chin strap');
  assert.ok(strap,id);
  const vector=()=>new T.Vector3();
  // The centre of each tube ring is halfway between opposite vertices.
  const center=i=>strap.getVertexPosition(i*9,vector()).lerp(strap.getVertexPosition(i*9+4,vector()),.5);
  const left=center(0),right=center(44),middle=center(22);
  for(const open of [0,.5,1]){
   rig.pose({...p,expression:{open}});
   rig.root.updateMatrixWorld(true);
   assert.deepEqual(center(0),left);assert.deepEqual(center(44),right);
   assert.ok(Math.abs(middle.y-center(22).y-.0135*open)<1e-6);
   const q=rig.face.getWorldQuaternion(new T.Quaternion());
   for(let i=8;i<=36;i+=2){
    const point=center(i);
    const dir=vector().set(point.x,Math.min(0,point.y+.02),0).normalize().applyQuaternion(q);
    const origin=rig.face.localToWorld(point).addScaledVector(dir,.025);
    const hit=new T.Raycaster(origin,dir.negate()).intersectObject(skin)[0];
    assert.ok(hit&&hit.distance>.025&&hit.distance<.034,id+' opening '+open+' segment '+i+' depth '+hit?.distance);
   }
  }
  rig.dispose();
 }
});

test('brow tips and mouth corners meet the moving skin on both head meshes',async()=>{
 const bytes=await read('assets/models/porch-subject.glb');
 const full=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 const p=samplePose(actorAt('cautious',1.68));
 const expressions=[{}, {open:1,brow:.013}, {smirk:-1,open:.12}, {anger:1,brow:-.008,open:.48,blink:.6}];
 for(const source of [src,full])for(const id of Object.keys(looks)){
  const rig=dress(source,id),face=rig.face;
  const skin=rig.root.getObjectsByProperty('isMesh',true).find(o=>/^Skin/.test(o.material.name));
  const lips=face.getObjectByName('Upper lip').geometry.attributes.position;
  const brows=face.getObjectsByProperty('name','Eyebrow');
  // Freeze the actual deformed, skinned vertices in head space. Probe the
  // visible surface independently of the local fit used in the renderer.
  const g=new T.BufferGeometry(),points=skin.geometry.attributes.position.clone();
  g.setIndex(skin.geometry.index);g.setAttribute('position',points);
  const copy=new T.Mesh(g,new T.MeshBasicMaterial()),v=new T.Vector3();
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
  const clearance=(a,i)=>{
   ray.ray.origin.set(a.getX(i),a.getY(i),.16);
   const hit=ray.intersectObject(copy)[0];
   assert.ok(hit,id+' missing facial surface');
   return (a.getZ(i)-hit.point.z)*1000;
  };
  for(const expression of expressions){
   rig.pose({...p,expression});
   rig.root.updateMatrixWorld(true);
   const local=face.matrixWorld.clone().invert().multiply(skin.matrixWorld);
   for(let i=0;i<points.count;i++){
    skin.getVertexPosition(i,v).applyMatrix4(local);
    points.setXYZ(i,v.x,v.y,v.z);
   }
   g.computeBoundingSphere();
   for(const i of [0,lips.count-4]){
    const d=clearance(lips,i);
    assert.ok(d>-.7&&d<0,id+' corner gap in mm '+d);
   }
   for(const brow of brows){
    const a=brow.geometry.attributes.position;
    for(const i of [1,49,a.count-3]){
     const d=clearance(a,i);
     assert.ok(d>.04&&d<1,id+' brow gap in mm '+d);
    }
   }
  }
  copy.material.dispose();g.dispose();rig.dispose();
 }
});

test('cap patches and patrol band follow the crown all the way round',()=>{
 for(const id of ['duo','car_team','scout','boss','patrol']){
  const rig=dress(src,id),shell=rig.face.getObjectByName('Crown');
  const trim=rig.face.getObjectByName(id==='patrol'?'Patrol band':'Cap patch');
  assert.ok(shell&&trim,id);
  rig.root.updateMatrixWorld(true);
  const points=trim.geometry.attributes.position;
  const q=shell.getWorldQuaternion(new T.Quaternion());
  // Probe both edges in the middle of each panel. A ray exactly on
  // the lathe's 0/2π seam can pass between two nearly equal vertices.
  for(let i=0;i<points.count-2;i++){
   const v=new T.Vector3().fromBufferAttribute(points,i).lerp(new T.Vector3().fromBufferAttribute(points,i+2),.5);
   const direction=new T.Vector3(-v.x,0,-v.z).normalize().applyQuaternion(q);
   const hit=new T.Raycaster(trim.localToWorld(v),direction).intersectObject(shell)[0];
   assert.ok(hit&&hit.distance>.0002&&hit.distance<.0013,id+' trim segment '+i);
  }
  rig.dispose();
 }
});

test('a simultaneous blink, shout and smile does not catch the recessed eye or mouth lining',async()=>{
 const bytes=await read('assets/models/porch-subject.glb');
 const full=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 const p=samplePose(actorAt('cautious',1.68));
 // The thin outer upper lid on cruiser and the narrow brow on retro
 // pass over the socket wall at different times on the two meshes.
 for(const source of [src,full])for(const id of ['cruiser','retro','cautious']){
  const rig=dress(source,id),parts=rig.face.children.filter(o=>o.isMesh);
  const previous=new Map();
  for(let i=0;i<=180;i++){
   const t=i*Math.PI/90;
   rig.pose({...p,expression:{open:.5-.5*Math.cos(t),smirk:Math.sin(t),
    anger:Math.max(0,-Math.sin(2*t)),blink:.5-.5*Math.cos(4*t),brow:.012*Math.sin(2*t)}});
   for(const part of parts){
    const a=part.geometry.attributes.position.array,b=previous.get(part);
    if(!b){previous.set(part,a.slice());continue}
    let largest=0;
    for(let j=2;j<a.length;j+=3)largest=Math.max(largest,Math.abs(a[j]-b[j]));
    assert.ok(largest<.001,id+' '+part.name+' depth jump at frame '+i);
    b.set(a);
   }
  }
  rig.dispose();
 }
});

test('the full-face guard is solid across the chin and its vents touch the shell',()=>{
 const rig=dress(src,'rally'),gear=rig.face.getObjectByName('Eyewear');
 const guard=gear.getObjectByName('Chin guard');
 const vents=gear.getObjectsByProperty('name','Guard vent');
 assert.equal(vents.length,3);
 rig.root.updateMatrixWorld(true);
 const direction=new T.Vector3(0,0,-1).applyQuaternion(gear.getWorldQuaternion(new T.Quaternion()));
 const surface=(x,y)=>{
  const origin=gear.localToWorld(new T.Vector3(x,y,.20));
  const hit=new T.Raycaster(origin,direction).intersectObject(guard)[0];
  assert.ok(hit,'guard opening at '+x);
  return gear.worldToLocal(hit.point).z;
 };
 for(let i=-60;i<=60;i++)assert.ok(surface(i*.001,-.044)>.14);
 for(const vent of vents){
  const {x,y,z}=vent.position;
  assert.ok(Math.abs(z-surface(x,y))<vent.scale.z);
 }
 rig.dispose();
});

test('helmet paint stays on the shell through the pole and is released on an outfit change',()=>{
 for(const id of ['cruiser','motorbike','scooter','courier','rally']){
  for(let k=0;k<4;k++){
   const rig=dress(src,id,k),shell=rig.face.getObjectByName('Crown');
   const paint=shell.material.map;
   assert.equal(paint.name,'Helmet paint');
   const {position,uv}=shell.geometry.attributes;
   for(let i=0;i<position.count;i++){
    assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1);
    assert.ok(Math.abs((uv.getX(i)-.5)*.256-position.getX(i))<1e-6);
   }
   let released=0;
   paint.addEventListener('dispose',()=>released++);
   rig.dispose();assert.equal(released,1);
  }
 }
});

test('hair stays under the knitted fold and the label rests on the tips of the ribs',()=>{
 for(const id of ['cautious','sprinter']){
  const rig=dress(src,id),gear=rig.face.getObjectByName('Headwear');
  const fold=gear.getObjectByName('Knit cuff'),patch=gear.getObjectByName('Knit label');
  rig.root.updateMatrixWorld(true);
  const radius=(mesh,check)=>{
   const p=mesh.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    const v=fold.worldToLocal(mesh.localToWorld(new T.Vector3().fromBufferAttribute(p,i)));
    check(Math.hypot(v.x,v.z),v.y);
   }
  };
  radius(patch,(r,y)=>assert.ok(r>.1091&&r<.110&&Math.abs(y)<.0225));
  if(id==='cautious'){
   const hair=gear.children.filter(o=>o.name==='Bob'||o.geometry?.type==='TubeGeometry');
   assert.ok(hair.length>1);
   for(const mesh of hair)radius(mesh,(r,y)=>{
    if(Math.abs(y)<.0225)assert.ok(r<.105,'hair through folded edge');
   });
  }
  rig.dispose();
 }
});

test('the beret pin and four studs on the brimmed hat are seated in the fabric',()=>{
 for(const [id,name,count] of [['beret','Beret pin',1],['ranger','Hat stud',4]]){
  const rig=dress(src,id),gear=rig.face.getObjectByName('Headwear');
  rig.root.updateMatrixWorld(true);
  const fittings=gear.getObjectsByProperty('name',name);
  assert.equal(fittings.length,count);
  const fabric=gear.children.filter(o=>o.geometry?.type==='LatheGeometry'||(o.isMesh&&o.scale.x>.12));
  for(const piece of fittings){
   const pin=id==='beret';
   const d=pin?new T.Vector3(0,0,-1).applyQuaternion(piece.quaternion):new T.Vector3(-Math.sign(piece.position.x),0,0);
   d.applyQuaternion(gear.getWorldQuaternion(new T.Quaternion()));
   const origin=piece.getWorldPosition(new T.Vector3()).addScaledVector(d,-.03);
   const hit=new T.Raycaster(origin,d).intersectObjects(fabric)[0];
   assert.ok(hit&&Math.abs(hit.distance-.03)<(pin?piece.scale.z:piece.scale.x),name);
  }
  rig.dispose();
 }
});

test('the full-face guard covers the lowered chin on both meshes without moving with the jaw',async()=>{
 const bytes=await read('assets/models/porch-subject.glb');
 const full=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 for(const source of [src,full]){
  const rig=dress(source,'rally'),guard=rig.face.getObjectByName('Chin guard');
  const skin=rig.root.getObjectsByProperty('isMesh',true).find(o=>/^Skin/.test(o.material.name));
  const pose=samplePose(actorAt('cautious',1.68));
  const bottom=(mesh,z)=>{
   const local=rig.face.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
   const v=new T.Vector3();
   let y=Infinity;
   for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,v).applyMatrix4(local);
    if(Math.abs(v.x)<.018&&v.z>z&&v.y>-.12)y=Math.min(y,v.y);
   }
   assert.ok(Number.isFinite(y));
   return y;
  };
  let rest;
  for(const open of [0,.55,1,0]){
   rig.pose({...pose,expression:{open}});rig.root.updateMatrixWorld(true);
   const lip=bottom(guard,.11),chin=bottom(skin,.060);
   rest??=lip;
   assert.ok(Math.abs(lip-rest)<.00001);
   assert.ok(chin-lip>.002&&chin-lip<.025,'chin clearance '+(chin-lip));
  }
  rig.dispose();
 }
});
