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
 const rings=[[1.11,0,0x816138],[1.025,.052,0xb18a53],[.995,.024,0x81613e],
  [.988,-.048,0x5f4126],[.982,-.088,0x89623c],[.966,-.157,0x5a3922],
  [.956,-.225,0x4c301e],[.932,-.332,0x39231a],[.90,-.49,0x251612],
  [.854,-.69,0x1a1010],[.77,-DEPTH,0x100a0b],[0,-DEPTH,0x0d0708]];
 const points=[],colors=[],faces=[],n=72;
 for(let j=0;j<rings.length;j++){
  const [radius,y,tone]=rings[j];
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n;
   const r=RADIUS*radius*(1+(noise(i,83)-.5)*.038+(noise(i,j)-.5)*(j<3?.04:.014));
   const height=y+((j>0&&j<10)?(noise(i,84)+noise(i,j+44)-1)*.046:0);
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
 // The photographic ground has no geometry of its own. Give it a depth-only
 // surface with a central opening, so the wall facing the lens stays buried.
 const ground=new T.Mesh(new T.RingGeometry(RADIUS*1.042,3.10,n),
  new T.MeshStandardMaterial({colorWrite:false,side:T.DoubleSide}));
 ground.rotation.x=-Math.PI/2;ground.renderOrder=-50;
 const hole=new T.Group();hole.add(ground,shell);
 hole.visible=false;shell.receiveShadow=true;
 // A cutaway in the near soil wall reveals the reaction below ground.
 // Keep the far rim, floor, physics and handholds in world space.
 let lastCut=-1,lastBearing=0,lastDepth=0;
 function section(center,cut,depth){
  const bearing=Math.atan2((CAM.from[0]-center[0])/(center[3]??RADIUS),(CAM.from[2]-center[2])/(center[4]??RADIUS));
  if(lastCut===cut&&lastBearing===bearing&&lastDepth===depth)return;
  lastCut=cut;lastBearing=bearing;lastDepth=depth;
  const pos=mesh.attributes.position;
  for(let i=0;i<n;i++){
   const near=smooth((Math.cos(2*Math.PI*i/n-bearing)-.18)/.49);
   for(let j=0;j<rings.length;j++){
    // Only deepen the soil below the opening. The rim supports the same
    // hands at every upgrade, so the top must stay at the same height.
    const k=j*n+i,base=points[3*k+1];
    const y=base>0?base*DEPTH/depth:base;
    pos.setY(k,y-(y+DEPTH)*near*cut*.89);
   }
  }
  pos.needsUpdate=true;mesh.computeVertexNormals();
  ground.visible=cut<.001;
 }
 return {hole,update(center,age,duration,depth=DEPTH,cut=0){
  const open=smooth(age/.154);
  hole.visible=open>.01;
  if(hole.visible){
   hole.position.fromArray(center);hole.scale.set(open*(center[3]??RADIUS)/RADIUS,open,open*(center[4]??RADIUS)/RADIUS);
   shell.scale.y=depth/DEPTH;section(center,cut,depth);
  }
 }};
}
