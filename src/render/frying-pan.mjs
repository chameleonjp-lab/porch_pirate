import {closedHand} from './passer-hand.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {mix,offset,smooth} from '../animation/stride.mjs';

const v=(...a)=>new T.Vector3(...a);
const reach=.359;
function crown(rig){
 const head=rig.bone.Head.getWorldPosition(v());
 const hat=['motorbike','cruiser','scooter','rally','courier','beret','impostor','ranger'].includes(rig.model);
 head.y+=hat?.211:.183;
 return head;
}
// Read the posed bones after foot support, torso bend and steering have
// been applied. Both the contact point and the covering palms use them.
export function coverHead(rig,p){
 if(!p.cover?.some(Boolean))return;
 const head=rig.bone.Head.getWorldPosition(v()).toArray();
 p.hands=p.hands.map((hand,i)=>mix(hand,offset(head,p.yaw,i?.132:-.132,.098+.009*i,.022),p.cover[i]));
 rig.pose(p);
}
export function makePan(){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const steel=new T.MeshStandardMaterial({color:0xd6dfed,metalness:.69,roughness:.26});
 const enamel=new T.MeshStandardMaterial({color:0x34373b,metalness:.29,roughness:.35});
 const lining=new T.MeshStandardMaterial({color:0x42454c,roughness:.64});
 const grip=new T.MeshStandardMaterial({color:0x191b20,roughness:.54});
 const piece=(geometry,material,x,y,z)=>{
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.castShadow=mesh.receiveShadow=true;body.add(mesh);
  return mesh;
 };
 const lathe=(profile,mat)=>piece(new T.LatheGeometry(profile.map(pt=>new T.Vector2(...pt)),36),mat,0,-.022,reach);
 lathe([[0,0],[.128,0],[.148,.009],[.157,.021],[.176,.065],[.175,.07],[.166,.07],[.139,.02],[0,.02]],enamel);
 lathe([[.17,.068],[.148,.029],[.135,.018],[.117,.014],[0,.014]],lining);
 const base=new T.MeshStandardMaterial({color:0xe6eaee,roughness:.37,metalness:.52});
 piece(new T.CylinderGeometry(.139,.132,.008,36),base,0,-.023,reach);
 const ridge=piece(new T.TorusGeometry(.114,.002,5,36),steel,0,-.027,reach);
 ridge.rotation.x=Math.PI/2;
 piece(new T.CylinderGeometry(.061,.060,.002,28),steel,0,-.027,reach);
 piece(new T.TorusGeometry(.173,.005,6,36),steel,0,.048,reach).rotation.x=Math.PI/2;
 piece(new T.BoxGeometry(.044,.021,.117),steel,0,.009,.163);
 piece(new T.CapsuleGeometry(.025,.176,4,10),grip,0,.006,.025).rotation.x=Math.PI/2;
 const eye=piece(new T.TorusGeometry(.018,.009,7,20),grip,0,.006,-.095);
 eye.rotation.x=Math.PI/2;
 piece(new T.CylinderGeometry(.026,.026,.017,12),steel,0,.006,.128).rotation.x=Math.PI/2;
 for(const z of [-.043,.077])piece(new T.CylinderGeometry(.007,.007,.006,8),steel,0,.03,z);
 const fist=closedHand();root.add(fist);
 const palm=v(),tip=v(),axis=v(),target=v();
 function aim(walker,thiefRig){
  const pan=walker.pan;
  if(!pan.aim){target.set(0,0,0);return}
  target.copy(crown(thiefRig));
  // Keep the remaining arc above the posed head as the grip lines up.
  target.y+=.024+pan.clearance;
  target.x-=Math.sin(walker.yaw)*pan.retreat;
  target.z-=Math.cos(walker.yaw)*pan.retreat;
  axis.fromArray(pan.axis);
  target.addScaledVector(axis,-reach);
  walker.hands[0]=mix(walker.hands[0],target.toArray(),pan.aim);
 }
 function update(walkerRig,walker){
  const p=walker.pan;
  root.visible=p.draw>0;
  if(!root.visible)return;
  const bone=walkerRig.bone;
  bone.Hand_r.getWorldPosition(palm);
  bone.Finger3_1_r.getWorldPosition(tip);
  root.position.lerpVectors(palm,tip,.54);
  if(p.grip)root.position.lerp(axis.fromArray(p.grip),p.draw);
  // The fingers are offset from the wrist. Close the remaining small
  // gap by rotating around the actual grip, never stretching the arm.
  const height=target.y+Math.sin(p.pitch)*reach;
  const pitch=Math.asin(T.MathUtils.clamp((height-root.position.y)/reach,-.97,.97));
  root.rotation.set(-T.MathUtils.lerp(p.pitch,pitch,smooth((p.aim-.67)/.33)),p.yaw,p.roll,'YXZ');
  // Reveal the prop as the hand comes out from the walker's side.
  body.scale.setScalar(p.draw);
  fist.visible=p.draw>=.58;
  if(fist.visible){
   tip.copy(palm).sub(root.position).applyQuaternion(root.quaternion.clone().invert());
   fist.rotation.z=Math.atan2(tip.x,-tip.y);
   // Keep the centre of the winding fingers on the handle while the
   // wrist changes angle, including the low reaction and the backswing.
   fist.scale.z=T.MathUtils.clamp(-tip.z/.064,.86,1.16);
  }
 }
 return {root,aim,update};
}
