import * as T from '../../vendor/three/three.module.min.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import {clone} from '../../vendor/three/SkeletonUtils.js';
const modelUrl=new URL('../../assets/models/porch-subject.glb',import.meta.url);
const lowUrl=new URL('../../assets/models/elevator-subject-low.glb',import.meta.url);
export async function loadElevatorBody(software=false){
 // Both assets have the same skeleton. CPU rendering transforms every
 // vertex in JavaScript, so start with the compact mesh in that mode.
 const [primary,backup]=software?[lowUrl,modelUrl]:[modelUrl,lowUrl];
 const model=await new GLTFLoader().loadAsync(primary.href)
  .catch(()=>new GLTFLoader().loadAsync(backup.href));
 return model.scene;
}
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const pos=b=>b.getWorldPosition(v());
const Xaxis=v(1),Y=v(0,1,0),Z=v(0,0,1);
const qu=()=>new T.Quaternion();
const unit=(q)=>q.normalize();
// World position/quaternion queries refresh the required parent chain.
// Defer the full traversal of clothing, face and fingers until pose end.
const qWorld=(bone,q)=>{bone.quaternion.copy(bone.parent.getWorldQuaternion(qu()).invert().multiply(q));};
const pointTo=(bone,child,to)=>{
 const a=pos(bone), axis=unit(pos(child).sub(a)), delta=unit(to.clone().sub(a));
 if(axis.lengthSq()<.01||delta.lengthSq()<.01)return;
 qWorld(bone,qu().setFromUnitVectors(axis,delta).multiply(bone.getWorldQuaternion(qu())));
};
function solve(a,b,end,target,pole){
 const orig=pos(a), u=pos(b), w=pos(end);
 const l1=u.distanceTo(orig),l2=w.distanceTo(u),dir=target.clone().sub(orig);
 if(l1<.01||l2<.01||dir.lengthSq()<.0001)return;
 const d=T.MathUtils.clamp(dir.length(),Math.abs(l1-l2)+.0005,l1+l2-.001);dir.normalize();
 const k=pole.clone().sub(orig);
 k.addScaledVector(dir,-k.dot(dir));
 if(k.lengthSq()<.0001)k.crossVectors(dir,Z);
 if(k.lengthSq()<.0001)k.crossVectors(dir,Y);
 k.normalize();
 const c=(l1*l1+d*d-l2*l2)/(2*d),bend=Math.sqrt(Math.max(0,l1*l1-c*c));
 pointTo(a,b,orig.clone().addScaledVector(dir,c).addScaledVector(k,bend));
 pointTo(b,end,orig.addScaledVector(dir,d));
}
// A two-axis frame preserves the bend plane as well as the bone direction.
// Both segments share one hinge, so the elbow cannot roll back through itself.
function frame(axis,along){
 const z=along.clone().normalize(),y=z.clone().cross(axis).normalize();
 return qu().setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z),y,z));
}
function bindArm(bone,s){
 const a=bone['UpperArm_'+s],b=bone['Forearm_'+s],c=bone['Hand_'+s];
 const upper=pos(b).sub(pos(a)),lower=pos(c).sub(pos(b)),hinge=lower.clone().cross(upper).normalize();
 const rest=(joint,boneDir)=>frame(hinge,boneDir).invert().multiply(joint.getWorldQuaternion(qu()));
 return {a,b,c,first:rest(a,upper),second:rest(b,lower),l1:upper.length(),l2:lower.length()};
}
function poseArm(arm,hand,yaw,side,grip,reach,rest=0,pan=null){
 const {a,b,l1,l2}=arm,dir=hand.clone().sub(pos(a));
 const d=T.MathUtils.clamp(dir.length(),.182,l1+l2-.007);
 dir.normalize();
 // Keep the hinge across the chest even when the wrist passes directly
 // beneath the shoulder. Let it turn out a little for a two-handed grip.
 const hint=v(1,side*(-.125-.35*grip-.19*reach),side*(-.18-.21*grip)).applyQuaternion(yaw);
 if(rest)hint.lerp(v(0,-side,-.24*side).applyQuaternion(yaw),rest);
 const bend=hint.cross(dir).normalize();
 if(pan?.draw){
  // When a raised hand comes back beside the ear, the normal forward
  // reach places the elbow above the wrist. Keep it outside the ribs.
  const lift=pan.swing*(1-pan.low);
  const pole=v(-.72-.32*lift,-1+1.43*lift,-.47-.23*lift).applyQuaternion(yaw);
  pole.addScaledVector(dir,-dir.dot(pole)).normalize();
  bend.lerp(pole,Math.max(pan.raised,lift)).normalize();
  if(pan.retract){
   // Guide the elbow out as the wrist drops past the shoulder.
   const back=v().fromArray(pan.axis).negate().add(v(-.42,0,0).applyQuaternion(yaw));
   back.addScaledVector(dir,-dir.dot(back));
   bend.lerp(back.multiplyScalar(1.5),pan.retract*.86).normalize();
  }
 }
 const hinge=dir.clone().cross(bend).normalize();
 const x=(l1*l1-l2*l2+d*d)/(2*d);
 const up=dir.clone().multiplyScalar(x).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-x*x)));
 const forearm=dir.clone().multiplyScalar(d).sub(up);
 qWorld(a,frame(hinge,up).multiply(arm.first));
 qWorld(b,frame(hinge,forearm).multiply(arm.second));
 return {hinge,forearm:forearm.normalize()};
}
export function createElevatorRig(source,color){
 const root=clone(source),bone={}, morph=[],rest=new Map();
 root.traverse(o=>{
  if(o.isBone){bone[o.name]=o;rest.set(o,o.quaternion.clone());}
  if(o.morphTargetDictionary)morph.push(o);
  if(!o.isMesh)return;
  o.frustumCulled=false;
  const palette=m=>{
   m=m.clone();
   if(/jacket|wool|suit|tie/i.test(m.name)){m.color.lerp(new T.Color(color),.52);}
   return m;
  };
  o.material=Array.isArray(o.material)?o.material.map(palette):palette(o.material);
 });
 for(const n of ['Hips','Spine','Ribcage','Chest','Neck','Head',...['r','l'].flatMap(s=>['UpperArm','Forearm','Hand','Thigh','Shin','Foot'].map(n=>n+'_'+s))]){
  if(!bone[n])throw new Error('Missing character joint: '+n);
 }
 root.scale.setScalar(1.075);root.updateMatrixWorld(true);
 const origin=pos(bone.Hips),feet=['r','l'].map(s=>bone['Foot_'+s].getWorldQuaternion(qu()));
 // Bind the palm using the wrist, middle knuckle and thumb-side knuckle.
 // This aligns the fingers along the outside of a carried parcel.
 const palms=['r','l'].map(s=>{
  const wrist=bone['Hand_'+s],at=pos(wrist);
  const z=pos(bone['Finger3_1_'+s]).sub(at).normalize();
  const y=pos(bone['Finger2_1_'+s]).sub(pos(bone['Finger5_1_'+s])).normalize();
  const x=y.clone().cross(z).normalize();y.crossVectors(z,x);
  return qu().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)).invert().multiply(wrist.getWorldQuaternion(qu()));
 });
 const arms=['r','l'].map(s=>bindArm(bone,s));
 const headNeutral=bone.Head.getWorldQuaternion(qu()), neckNeutral=bone.Neck.getWorldQuaternion(qu());
 const faceIndex=(mesh,key)=>mesh.morphTargetDictionary[key];
 return {root,bone,pose(p,fitGrips=false){
  for(const [joint,base] of rest)joint.quaternion.copy(base);
  const yaw=qu().setFromAxisAngle(Y,p.yaw);
  const pelvis=qu().setFromAxisAngle(Y,p.yaw+p.hipTurn);
  // Rotate about the actual hip pivot. Bending only Spine leaves the
  // pelvis upright under a horizontal torso and folds the jacket inward.
  if(p.pelvisPitch)pelvis.multiply(qu().setFromAxisAngle(Xaxis,p.pelvisPitch));
  root.quaternion.copy(pelvis);root.position.set(...p.hips).sub(origin.clone().applyQuaternion(pelvis));
  // Seat/stand offset preserves the original rig proportions (no length changes).
  root.position.y-=p.crouch*.055;
  const lean=v().fromArray(p.shoulder).sub(v().fromArray(p.hips)).normalize();
  const afterSpine=pos(bone.Spine).add(lean);
  pointTo(bone.Spine,bone.Ribcage,afterSpine);
  pointTo(bone.Ribcage,bone.Chest,pos(bone.Ribcage).add(lean));
  const twist=qu().setFromAxisAngle(lean,p.twist-p.hipTurn);
  qWorld(bone.Ribcage,twist.multiply(bone.Ribcage.getWorldQuaternion(qu())));
  // The bind pose carries a forward offset at both the neck and the
  // skull. Rotating the hips alone stacks these offsets above the ground.
  const down=p.rest||0;
  let along;
  if(down){
   const chest=pos(bone.Chest),neck=pos(bone.Neck);
   const reach=neck.distanceTo(chest)+pos(bone.Head).distanceTo(neck);
   const dy=(p.headSupport-chest.y)/reach;
   along=v(-Math.sin(p.yaw),dy,-Math.cos(p.yaw));
   const line=neck.sub(chest).normalize().lerp(along,down);
   pointTo(bone.Chest,bone.Neck,pos(bone.Chest).add(line));
  }
  const facing=v().fromArray(p.look).normalize();
  const faceYaw=Math.atan2(facing.x,facing.z);
  const pitch=-Math.asin(T.MathUtils.clamp(facing.y,-.70-.22*(p.drop||0),.7+.30*(p.faint||0)));
  const turn=qu().setFromEuler(new T.Euler(pitch,faceYaw,.024*p.weight-.12*p.recoil,'YXZ'));
  const half=(p.pelvisPitch?pelvis:yaw).clone().slerp(turn,.30);
  qWorld(bone.Neck,half.multiply(neckNeutral));
  if(down){
   const line=pos(bone.Head).sub(pos(bone.Neck)).normalize().lerp(along,down);
   pointTo(bone.Neck,bone.Head,pos(bone.Neck).add(line));
   turn.multiply(qu().setFromAxisAngle(Y,.39*down));
  }
  qWorld(bone.Head,turn.multiply(headNeutral));
  // Lower the pelvis only enough for the real skinned model to reach its
  // supporting ankle. An immovable foot target alone still permits skating
  // when the knees are fully extended.
  let settle=0;
  for(let i=0;i<2;i++){
   // Blend into the landing before the foot is flat. A recovering heel
   // should never pull the pelvis down on the opposite leg.
   const support=p.support?.[i]??1;
   if(!support)continue;

   const s=i===0?'r':'l',a=pos(bone['Thigh_'+s]),b=pos(bone['Shin_'+s]),c=pos(bone['Foot_'+s]);
   const f=v().fromArray(p.feet[i]);
   const radius=a.distanceTo(b)+b.distanceTo(c)-.002;
   const horizontal=Math.hypot(a.x-f.x,a.z-f.z);
   const vertical=Math.sqrt(Math.max(.001,radius*radius-horizontal*horizontal));
   settle=Math.max(settle,(a.y-f.y-vertical)*support);
  }
  if(settle>0)root.position.y-=Math.min(.185,settle)*(1-(p.prone||0));
  for(let i=0;i<2;i++){
   const s=i===0?'r':'l';
   const footTarget=v().fromArray(p.feet[i]);
   const delta=p.footYaw[i]-p.yaw;
   // Interpolating raw angles can send a knee backwards across ±pi.
   const kneeYaw=p.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*.53;
   // In a supine pose the bend plane faces up, away from the ankle.
   const bend=p.pelvisPitch??0;
   const kneecap=v(Math.sin(kneeYaw)*Math.cos(bend),-Math.sin(bend),Math.cos(kneeYaw)*Math.cos(bend)).add(pos(bone['Thigh_'+s]));
   if(p.kneePoles?.[i])kneecap.lerp(v().fromArray(p.kneePoles[i]),p.kneeBlend??1);
   solve(bone['Thigh_'+s],bone['Shin_'+s],bone['Foot_'+s],footTarget,kneecap);
   const shoe=qu().setFromAxisAngle(Y,p.footYaw[i]).multiply(qu().setFromAxisAngle(Xaxis,p.footPitch[i]));
   if(down)shoe.multiply(qu().setFromAxisAngle(Z,(i?.34:-.49)*down));
   qWorld(bone['Foot_'+s],shoe.multiply(feet[i]));
   const grip=p.handGrips[i],side=i===0?1:-1;
   const boxYaw=qu().setFromAxisAngle(Y,p.parcel.yaw);
   const hand=v().fromArray(p.hands[i]);
   const shoulder=pos(bone['UpperArm_'+s]);
   const straight=hand.clone().sub(shoulder).normalize();
   const grasp=v(-side*.012,.012,-.051).applyQuaternion(boxYaw).add(hand);
   // At the lip the target is the fixed wrist, not the extended fingers.
   const support=p.palmSupport?.[i]??0;
   hand.addScaledVector(straight,-.062*(1-support)).lerp(grasp,grip);
   const aim=qu().setFromAxisAngle(Y,p.yaw+p.twist*.62);
   // Place the middle of the palm on the grip. The relaxed hand offset
   // along the forearm misses the handle when the elbow bends.
   const steering=fitGrips&&p.board?p.steer:0;
   const handle=qu().setFromAxisAngle(Y,p.yaw).multiply(qu().setFromAxisAngle(Xaxis,.69));
   if(steering)hand.lerp(v(0,0,-.081).applyQuaternion(handle).add(v().fromArray(p.hands[i])),steering);
   const pan=i===0?p.pan:null;
   let hold;
   if(pan){
    const along=v().fromArray(pan.axis);
    const upward=v(0,1,0).applyQuaternion(qu().setFromEuler(new T.Euler(-pan.pitch,pan.yaw,pan.roll,'YXZ')));
    upward.applyAxisAngle(along,Math.PI+.30+1.22*pan.swing-.44*pan.low);
    // Keep the wrist on the butt side of the grip in every pose.
    // The palm runs diagonally across the handle, never straight up
    // from under it. The forefinger stays closer to the bowl.
    const knuckles=upward.clone().multiplyScalar(.449).addScaledVector(along,.894);
    hold=frame(along.clone().cross(upward),knuckles);
    const wrist=v(.022,0,-.082).applyQuaternion(hold).add(v().fromArray(p.hands[i]));
    hand.lerp(wrist,pan.draw);
   }
   const {hinge,forearm}=poseArm(arms[i],hand,aim,side,grip,p.gestures[i]+(i?0:p.shield),down,i===0?p.pan:null);
   const palm=frame(hinge,forearm);
   const goal=boxYaw.multiply(qu().setFromAxisAngle(Xaxis,.12+p.parcel.tilt));
   // Wrist follows the forearm. Limit its local deviation even when a box
   // briefly lies outside the arm's reach during the head-covering reflex.
   const target=palm.clone().slerp(goal,grip).slerp(handle,p.steer);
   if(i===0&&p.point)target.slerp(aim,p.point*.96);
   palm.rotateTowards(target,.73);
   if(steering)palm.slerp(handle,steering);
   const relaxed=aim.clone().multiply(qu().setFromAxisAngle(Xaxis,1.39-.32*p.run+side*.205*p.beats));
   const hanging=1-Math.max(grip,p.steer,p.gestures[i],i?0:p.shield);
   palm.rotateTowards(relaxed,.34*hanging);
   if(down){
    // Once the forearm settles the wrist uncurls. Keep fingers running
    // along the floor instead of dangling through it.
    const flat=forearm.clone().setY(-.035).normalize();
    palm.slerp(frame(v(0,-side,0),flat),down);
   }
   if(support){
    // Both palms face the soil, fingers pointing away from the opening.
    const flat=yaw.clone().multiply(qu().setFromAxisAngle(Xaxis,.112))
     .multiply(qu().setFromAxisAngle(Z,-side*Math.PI/2));
    palm.slerp(flat,support);
   }
   if(hold)palm.slerp(hold,pan.draw);
   qWorld(bone['Hand_'+s],palm.multiply(palms[i]));
   for(let f=2;f<=5;f++){
    for(let j=1;j<=3;j++){
     const finger=bone[`Finger${f}_${j}_${s}`];
     if(finger)finger.rotateX(.24+.46*steering-.19*support-.169*grip+(i===0?.72*(p.fist||0)+(f===2?-.21:.68)*(p.point||0):0));
    }
   }
   if(hold&&pan.draw){
    // Keep the closed palm anchored to the actual wrist after IK.
    const wrist=pos(bone.Hand_r),across=v(1,0,0).applyQuaternion(hold);
    const tip=v(0,0,1).applyQuaternion(hold);
    const gripPoint=wrist.clone().addScaledVector(tip,.082).addScaledVector(across,-.022);
    pan.grip=gripPoint.toArray();
   }
   const cap=bone['SleeveCap_'+s];if(cap)cap.quaternion.copy(bone['UpperArm_'+s].quaternion);
  }
  for(const m of morph){
   for(const [k,amount] of [['Fear',Math.max(.97*p.recoil,.64*p.expression.open)],['Effort',.17*p.grip+.25*p.brace],['Blink',p.expression.blink],['Relief',.17*p.check]]){
    const i=faceIndex(m,k);if(i!==undefined)m.morphTargetInfluences[i]=amount;
   }
  }
  root.updateMatrixWorld(true);
 }};
}
