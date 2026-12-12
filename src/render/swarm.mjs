import {throughDoor} from './outlet.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {roachGeometry} from './roach.mjs';
import {devilTime} from '../game/devil.mjs';
import {smooth} from '../animation/stride.mjs';
import {porchFloor} from './doorcam.mjs';

const wave=(i,k)=>{const v=Math.sin(71.71*i+523.3*k)*43758.5453;return v-Math.floor(v)};
const V=(...args)=>new T.Vector3(...args);
const tau=2*Math.PI;
export const swarmCount={crawl:62,flight:36,scatter:46};

// Sample the *skinned* jacket and trousers, not the screen position of
// the actor. Cache short routes in the undeformed garment, then follow
// the corresponding vertices as the arm lifts, shakes and drops.
const routes=new WeakMap();
function garment(rig){
 if(routes.has(rig))return routes.get(rig);
 let mesh;
 rig.root.traverse(o=>{if(o.isSkinnedMesh&&/wool/i.test(o.material.name))mesh=o});
 const attr=mesh.geometry.attributes.position;
 const cells=new Map();
 const index=(x,y)=>Math.round(x*50)+100*Math.round(y*50);
 for(let i=0;i<attr.count;i++){
  const x=attr.getX(i),y=attr.getY(i),k=index(x,y);
  if(!cells.has(k)||attr.getZ(i)>attr.getZ(cells.get(k)))cells.set(k,i);
 }
 function front(x,y){
  let best=-Infinity,id=0;
  for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){
   const i=cells.get(index(x,y)+a+100*b);
   if(i===undefined)continue;
   const w=attr.getZ(i)-42*((attr.getX(i)-x)**2+(attr.getY(i)-y)**2);
   if(w>best){best=w;id=i}
  }
  return id;
 }
 const paths=Array.from({length:swarmCount.crawl},(_,i)=>{
  const side=i%2?1:-1,r=wave(i,1),q=wave(i,2);
  return Array.from({length:15},(_,j)=>{
   const u=j/14,sway=.031*Math.sin(6*u+q*tau);
   if(i<32)return front((r-.5)*.32+sway,.842+.546*u);
   if(i<46)return front(side*(.226+.239*u+.037*(r-.5)),1.397-.343*u+sway);
   return front(side*(.11+.073*(r-.5))+sway,.23+.593*u);
  });
 });
 const entry={mesh,paths};routes.set(rig,entry);return entry;
}
function clothingPoint(mesh,path,t,out,other){
 const f=t*(path.length-1),j=Math.min(path.length-2,Math.floor(f));
 mesh.getVertexPosition(path[j],out);mesh.getVertexPosition(path[j+1],other);
 return out.lerp(other,f-j).applyMatrix4(mesh.matrixWorld);
}

// Eight instanced poses share a draw call per gait / wing phase. Bubbles
// are a separate batch so the mouth stays visible until the scream ends.
export function makeSwarm(){
 const root=new T.Group(),total=Object.values(swarmCount).reduce((n,v)=>n+v,0);
 root.renderOrder=2;
 const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.14,side:T.DoubleSide});
 function batch(geometry,material,n){
  const mesh=new T.InstancedMesh(geometry,material,n);mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;root.add(mesh);return mesh;
 }
 const bugs=Array.from({length:8},(_,i)=>batch(roachGeometry(i%4,i>=4),shell,total));
 const foam=batch(new T.SphereGeometry(1,8,6),new T.MeshStandardMaterial({color:0xf1fbff,roughness:.20,emissive:0x474d55}),32);
 const body=new T.Object3D(),point=V(),temp=V(),other=V(),origin=V(),normal=V(),base=V(0,0,1);
 function update(rig,p,at,age,reduced){
  const {mesh,paths}=garment(rig);
  root.visible=true;
  for(const b of root.children)b.count=0;
  const {crawl,flight}=swarmCount,pace=reduced?.26:1;
  const time=age*pace,side=Math.sin(p.yaw),front=Math.cos(p.yaw);
  origin.fromArray(at);
  for(let i=0;i<total;i++){
   const r=wave(i,3),q=wave(i,4),u=wave(i,5);
   const life=age-.39*r;
   if(life<=0)continue;
   let air=false,heading=0,travel=1;
   const phase=q*tau;
   if(i<crawl){
    const f=phase+time*(1.24+1.3*r)+.16*Math.sin(7*time+i);
    const progress=.5+.484*Math.sin(f);
    if(i>=crawl-6){
     // Trace short paths at the temples and along the edges of the cap.
     const s=i%2?1:-1;
     point.set(s*(.065+.01*Math.sin(f)),.003+progress*.138,.083+.024*progress).applyMatrix4(rig.face.matrixWorld);
     heading=.35*s+(Math.cos(f)<0?Math.PI:0);
    }else{
     clothingPoint(mesh,paths[i],progress,point,other);
     clothingPoint(mesh,paths[i],progress+.01,temp,other);
     heading=Math.atan2(point.x-temp.x,temp.y-point.y)+(Math.cos(f)<0?Math.PI:0);
    }
    normal.set(side*(1-p.faint),p.faint,front*(1-p.faint)).normalize();
    point.addScaledVector(normal,.012);
    travel=smooth(life/(.31+.43*u));air=travel<1;
   }else if(i<crawl+flight){
    const f=phase+time*(2.7+r*2.44);
    point.fromArray(p.chest);
    point.x+=Math.cos(f)*(.37+.61*u)+.18*Math.sin(3*f);
    point.y+=.27+.57*Math.sin(1.59*f)+.15*Math.sin(7*time+phase);
    point.z+=.48*Math.sin(f)+.28+.07*Math.cos(5*f);
    point.y=Math.max(point.y,porchFloor(point.x,point.z)+.15);
    normal.set(.35*Math.sin(f),.34+.41*Math.cos(f),1).normalize();
    heading=f+Math.PI*.5;air=true;travel=smooth(life/(.28+.36*u));
   }else{
    // Fan out, pause and dart in a new direction on the paving.
    const s=Math.max(0,life-.52)*pace;
    const turn=.5*Math.sin(6*s+i)+.21*Math.sin(16*s+phase);
    const radius=.23+.62*r+s*(.44+q*.59)+.054*Math.sin(7*s+phase);
    const a=phase+.26*Math.sin(2.1*s+i);
    point.set(origin.x+radius*Math.sin(a),0,origin.z+radius*Math.cos(a));
    point.y=porchFloor(point.x,point.z)+.006;
    normal.set(0,1,0);heading=Math.PI-a+turn;
    travel=smooth(life/(.45+.24*u));air=travel<1;
   }
   if(travel<1){
    point.lerp(origin,1-travel);
    point.y+=Math.sin(Math.PI*travel)*(.26+.45*r);
    point.x+=.25*Math.sin(phase)*Math.sin(Math.PI*travel);
   }
   if(p.outlet){
    if(i>=crawl)throughDoor(point,p.outlet,life);
    else if(point.z<p.outlet.z)point.y=Math.min(point.y,1.32);
   }
   body.position.copy(point);
   body.quaternion.setFromUnitVectors(base,normal);body.rotateZ(heading);
   body.scale.setScalar((.055+.044*u)*smooth(life/.08));
   body.updateMatrix();
   const k=(air?4:0)+(Math.floor(time*(air?37:24)+q*4)%4);
   bugs[k].setMatrixAt(bugs[k].count++,body.matrix);
  }
  const froth=age-devilTime.foam;
  if(froth>0)for(let i=0;i<32;i++){
   const u=wave(i,2),r=wave(i,3),q=wave(i,4),grow=smooth((froth-.36*u)/.22);
   const drip=(froth*.94+q)%1;
   body.position.set((r-.5)*.074,-.04-.023*q,.106+.018*u).applyMatrix4(rig.face.matrixWorld);
   if(i%3===0)body.position.y-=drip*drip*.19*grow;
   body.scale.setScalar((.007+.008*r)*grow*(i%3===0?1-drip*.78:1+.16*Math.sin(18*time+i)));
   body.updateMatrix();foam.setMatrixAt(foam.count++,body.matrix);
  }
  for(const b of root.children){b.visible=b.count>0;b.instanceMatrix.needsUpdate=true}
 }
 return {root,update};
}
