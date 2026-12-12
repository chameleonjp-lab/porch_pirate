import * as T from '../../vendor/three/three.module.min.js';
import {CAM,OWN_CAR,PORCH,porchFloor} from './doorcam.mjs';
import {smooth} from '../animation/stride.mjs';
import {noise} from './realism.mjs';
export const RADIUS=1.08,DEPTH=.96;
export const pitDepth=(level=1)=>(96+13*(Math.max(1,Math.min(9,level))-1))/100;
export const pitExtra=(level=1)=>(level-1)*.2;
// The outer soil lip needs a little more room than the opening. Keep the
// approach to the steps and the edge of the parking bay intact.
export function pitOrigin([x,,z],parked,board,partner){
 if(partner){
  // One opening along the escape lane. The long axis fits both torsos
  // without widening into the SUV or undercutting the porch.
  const rx=1.72,rz=1.29;
  x=(x+partner[0])*.5;z=(z+partner[2])*.5;
  if(parked)x=Math.max(x,OWN_CAR[0]+.96+rx*1.16);
  z=Math.max(.16,Math.min(z,PORCH.stepOne-rz*1.16));
  return [x,porchFloor(x,z),z,rx,rz];
 }
 const lip=RADIUS*1.16;
 if(board)x=Math.min(x,board.x-(board.motor?.94:.72)-lip);
 if(parked)x=Math.max(x,OWN_CAR[0]+.96+lip);
 z=Math.min(z,PORCH.stepOne-lip);
 return [x,porchFloor(x,z),z];
}
export const windowStart=plan=>Math.max(.6,.095+Math.sqrt(2*(plan.depth??DEPTH)/9.81));
export const windowEnd=plan=>4.14+pitExtra(plan.load??1);
export const canBurst=(plan,t)=>!!plan?.pit&&plan.burstAt==null&&t>=windowStart(plan)&&t<windowEnd(plan);
export function sinkAt(t,duration,depth=DEPTH){
 const down=Math.max(0,t-.095),land=Math.sqrt(2*depth/9.81);
 const impact=Math.max(0,down-land);
 const rebound=.035*Math.sin(Math.PI*Math.min(1,impact/.155));
 return Math.min(depth,4.905*down**2)-rebound;
}
export const insidePit=(pit,x,z)=>!!pit&&Math.hypot((x-pit[0])/(pit[3]??RADIUS),(z-pit[2])/(pit[4]??RADIUS))<1;
export function excavation(){
 // Ring sections have a raised rim, cut soil layers, taper and a bottom face.
 // They share the world depth buffer with the character and the box.
 const rings=[[1.073,0,0x554335],[1.022,.031,0x816342],[.996,.017,0x49311e],
  [.988,-.048,0x5f4126],[.982,-.088,0x89623c],[.966,-.157,0x5a3922],
  [.956,-.225,0x4c301e],[.932,-.332,0x39231a],[.90,-.49,0x251612],
  [.854,-.69,0x1a1010],[.77,-DEPTH,0x100a0b],[0,-DEPTH,0x0d0708]];
 const points=[],colors=[],faces=[],n=72;
 for(let j=0;j<rings.length;j++){
  const [radius,y,tone]=rings[j];
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n;
   const r=RADIUS*radius*(1+(noise(i,83)-.5)*.038+(noise(i,j)-.5)*(j<3?.04:.014));
   const height=y+((j>0&&j<10)?(noise(i,84)+noise(i,j+44)-1)*(j<3?.014:.046):0);
   points.push(r*Math.sin(a),height,r*Math.cos(a));
   const col=new T.Color(tone).multiplyScalar(.68+.58*noise(i,j+5));
   colors.push(...col.toArray());
   if(j){
    const q=j*n+i,k=j*n+(i+1)%n;
    faces.push(q-n,k-n,q,k-n,k,q);
   }
  }
 }
 const mesh=new T.BufferGeometry();
 mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));
 mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 mesh.setIndex(faces);mesh.computeVertexNormals();
 const shell=new T.Mesh(mesh,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:1}));
 // The photo has no depth. Give it a permanent depth-only surface so that
 // only geometry above the yard can appear, including on the share passes.
 // Cover the projection of the deepest floor towards the camera as well.
 const ground=new T.Mesh(new T.CircleGeometry(1,48),
  new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide}));
 ground.rotation.x=-Math.PI/2;ground.renderOrder=-50;
 // The mouth is a thin gradient under the broken edge. Its apparent size
 // depends on the lens and ground plane, never on the depth or scene time.
 const shade=new T.RingGeometry(0,RADIUS*1.025,n,8);
 const tint=[],vertex=shade.attributes.position;
 for(let i=0;i<vertex.count;i++){
  const radius=Math.hypot(vertex.getX(i),vertex.getY(i))/RADIUS;
  const color=new T.Color(0x09070a).lerp(new T.Color(0x392619),smooth((radius-.62)/.42));
  tint.push(...color.toArray());
 }
 shade.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 const mouth=new T.Mesh(shade,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 mouth.rotation.x=-Math.PI/2;mouth.position.y=.002;
 const hole=new T.Group();hole.add(ground,shell,mouth);
 hole.visible=false;shell.receiveShadow=true;
 // Deeper upgrades change the floor but leave the handholds at grade.
 let lastDepth;
 function setDepth(depth){
  if(depth===lastDepth)return;
  lastDepth=depth;
  shell.scale.y=depth/DEPTH;
  const position=mesh.attributes.position;
  for(let i=0;i<n*3;i++)position.setY(i,points[3*i+1]/shell.scale.y);
  position.needsUpdate=true;mesh.computeVertexNormals();
 }
 return {hole,ground,update(center,age,duration,depth=DEPTH){
  const open=smooth(age/.154);
  hole.visible=open>.01;
  if(!hole.visible)return;
  const [x,y,z,rx=RADIUS,rz=RADIUS]=center;
  hole.position.set(x,y,z);hole.scale.set(open*rx/RADIUS,open,open*rz/RADIUS);
  setDepth(depth);
  // The footprint of a submerged point lies between its vertical projection
  // and the camera. Bound that distance in the local ellipse coordinates.
  const range=Math.hypot((CAM.from[0]-x)/rx,(CAM.from[2]-z)/rz);
  const behind=depth/(CAM.from[1]-y+depth*open);
  ground.scale.setScalar(RADIUS*(1.16+range*behind));
 }};
}
