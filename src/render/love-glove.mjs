import * as T from '../../vendor/three/three.module.min.js';
import {loveTime as cue} from '../game/love.mjs';
import {smooth} from '../animation/stride.mjs';
import {CAM} from './doorcam.mjs';
import {makeStreamers} from './streamers.mjs';

const v=(...args)=>new T.Vector3(...args);
const tau=Math.PI*2;
const material=(color,roughness=.43,metalness=.04)=>new T.MeshStandardMaterial({color,roughness,metalness});
function piece(parent,geometry,mat,x=0,y=0,z=0){
 const o=new T.Mesh(geometry,mat);
 o.position.set(x,y,z);parent.add(o);
 return o;
}
function emblem(kind){
 const s=new T.Shape();
 if(kind==='heart'){
  s.moveTo(0,-.91);
  s.bezierCurveTo(-.17,-.71,-1,-.12,-1,.37);
  s.bezierCurveTo(-1,.93,-.37,1.07,0,.56);
  s.bezierCurveTo(.37,1.07,1,.93,1,.37);
  s.bezierCurveTo(1,-.12,.17,-.71,0,-.91);
 }else{
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5,r=i%2?.46:1;
   s[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a));
  }
  s.closePath();
 }
 return new T.ExtrudeGeometry(s,{depth:.08,bevelSegments:2,bevelThickness:.03,bevelSize:.04,curveSegments:8});
}
// The glove's +Y axis follows the spring. Sewn piping, a rolled cuff,
// the thumb and the palm pad have separate silhouettes.
function makeGlove(){
 const glove=new T.Group();
 const red=material(0xe30727,.28),dark=material(0x860b24,.38),cream=material(0xfff6d8);
 const gold=material(0xffbc30,.31,.42),pad=material(0xaf1029,.36);
 const leather=new T.SphereGeometry(1,24,16);
 const palm=piece(glove,leather,pad,0,.158,-.014);
 palm.scale.set(.114,.096,.094);
 const thumb=piece(glove,leather,red,.112,.163,.015);
 thumb.scale.set(.051,.088,.060);thumb.rotation.z=-.41;
 const profile=[[.001,.062],[.065,.065],[.085,.083],[.097,.125],[.122,.166],
  [.142,.196],[.149,.236],[.14,.269],[.115,.299],[.074,.317],[.025,.323],[0,.324]];
 const shell=piece(glove,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),32),red);
 shell.scale.z=.81;
 // A curved two-tone badge sits flush with the knuckle leather.
 const badge=emblem('heart');
 for(const [scale,z,mat] of [[.065,.123,dark],[.057,.126,cream]]){
  const geo=badge.clone(),a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
   const x=a.getX(i)*scale,y=a.getY(i)*scale;
   a.setXYZ(i,x,y,a.getZ(i)*scale-x*x*2.85-y*y*4.8);
  }
  geo.computeVertexNormals();piece(glove,geo,mat,0,.229,z);
 }
 const cuff=piece(glove,new T.CylinderGeometry(.092,.088,.081,28),dark,0,.046);
 cuff.scale.z=.87;
 piece(glove,new T.CylinderGeometry(.094,.092,.051,28),cream,0,.045).scale.z=.87;
 for(const y of [.009,.082]){
  const seam=piece(glove,new T.TorusGeometry(.091,.006,7,28),gold,0,y);
  seam.rotation.x=Math.PI/2;seam.scale.y=.87;
 }
 const mark=piece(glove,badge,red,0,.045,.082);mark.scale.setScalar(.022);
 return glove;
}
function makeCoil(){
 const path=[];
 for(let i=0;i<=96;i++){
  const a=tau*i/16;
  path.push(v(.057*Math.cos(a),.26*i/96,.057*Math.sin(a)));
 }
 const curve=new T.CatmullRomCurve3(path);
 return new T.TubeGeometry(curve,112,.010,7,false);
}
export function makeLoveGlove(){
 const root=new T.Group(),stem=new T.Group(),glove=makeGlove();
 root.add(stem);stem.add(glove);
 const spring=piece(stem,makeCoil(),material(0xb3d6ed,.25,.65));
 const stars=piece(root,emblem('star'),material(0xffc319,.31,.21));
 stars.material.emissive.setHex(0xe18605);stars.material.emissiveIntensity=.53;
 const sparks=[stars,...Array.from({length:4},()=>{const s=stars.clone();root.add(s);return s})];
 const tape=makeStreamers();root.add(tape);
 const viewer=v(...CAM.from),oy=v(),ox=v(),oz=v(),target=v(),mat=new T.Matrix4(),head=v(),box=v();
 function update(rig,p,a,t,reduced){
  root.visible=true;
  const age=t-cue.hit;
  // Use the current skull transform, including the IK adjustment at the feet.
  rig.bone.Head.getWorldPosition(head);
  box.fromArray(p.parcel.center);box.y+=.126;
  const extend=smooth((t-cue.launch)/(cue.hit-cue.launch));
  const retract=smooth((age-.13)/.19);
  const reach=extend*(1-retract);
  stem.visible=reach>.001;
  if(stem.visible){
   target.copy(head).addScaledVector(oy.fromArray(p.look),.085);
   target.y+=.046;
   const length=oy.subVectors(target,box).length();
   oy.normalize();
   ox.crossVectors(oy,oz.subVectors(viewer,box)).normalize();
   oz.crossVectors(ox,oy).normalize();
   stem.quaternion.setFromRotationMatrix(mat.makeBasis(ox,oy,oz));
   stem.position.copy(box);
   // Compress the padding for a readable contact frame, then wind back.
   const squash=age<0?0:Math.sin(Math.PI*Math.min(1,age/.17))*(reduced?.045:.145);
   // Shorten the spring assembly to fit between a seated face and lap.
   const size=smooth(reach/.56)*Math.min(1,Math.max(.28,(length-.069)/.324)),height=size*(1-squash);
   glove.scale.set(size*(1+squash*.46),height,size*(1+squash*.46));
   const remaining=Math.max(.031,length-.075-.324*height);
   const span=remaining*reach;
   glove.position.y=span-.12*(1-reach);
   glove.rotation.y=-.36*(1-reach);
   spring.scale.y=span/.26;spring.visible=reach>.22;
  }
  for(const [i,s] of sparks.entries()){
   const fade=smooth(age/.075)*(1-smooth((age-1.44)/.64));
   s.visible=fade>0&&(!reduced||i<3);
   if(!s.visible)continue;
   const theta=i*tau/(reduced?3:5)+(reduced?0:age*3.4);
   const radius=.205+.11*smooth(age/.26);
   s.position.copy(head);s.position.x+=radius*Math.sin(theta);
   s.position.y+=.29+.061*Math.cos(2*theta);s.position.z+=radius*.74*Math.cos(theta);
   s.lookAt(viewer);s.rotateZ(theta*.64);
   s.scale.setScalar((.046+i%2*.014)*fade);
  }
  tape.update(rig,p,a,t,reduced);
 }
 return {root,update};
}
