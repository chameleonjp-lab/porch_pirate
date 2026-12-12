import * as T from '../../vendor/three/three.module.min.js';
import {smooth} from '../animation/stride.mjs';
import {loveTime as cue} from '../game/love.mjs';
import {isFull,isWoman} from './portrait.mjs';
import {porchFloor} from './doorcam.mjs';

const tau=2*Math.PI,steps=48,wraps=5,count=wraps+14;
const palette=[0xff1a62,0x05e1ff,0xffc300,0x69ed18,0xa56aff,0xff652c];
const V=()=>new T.Vector3();
const at=(bone,out)=>out.setFromMatrixPosition(bone.matrixWorld);
const seed=i=>.5+.5*Math.sin(83.617*i+4.83);

// All ribbons share a two-sided mesh. Each pair of vertices is one
// twisted strip cross-section, so the strips stay flat as the body rolls.
export function makeStreamers(){
 const geo=new T.BufferGeometry(),indices=[],rgb=[];
 const positions=new T.BufferAttribute(new Float32Array(count*(steps+1)*6),3).setUsage(T.DynamicDrawUsage);
 for(let i=0;i<count;i++){
  const base=i*(steps+1)*2;
  const color=new T.Color(palette[i%palette.length]);
  for(let j=0;j<=steps;j++){
   const n=base+j*2;
   if(j)indices.push(n-2,n-1,n,n,n-1,n+1);
   const sheen=.89+.10*Math.sin(j*.58+i);
   rgb.push(color.r*sheen,color.g*sheen,color.b*sheen,color.r,color.g,color.b);
  }
 }
 geo.setAttribute('position',positions);
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(indices);
 const foil=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.36,metalness:.08});
 const tape=new T.Mesh(geo,foil);tape.frustumCulled=false;
 const bottom=V(),top=V(),axis=V(),front=V(),side=V(),hint=V(),point=V(),width=V(),start=V();
 const path=Array.from({length:steps+1},V);
 const edge=V(),tangent=V(),normal=V();
 function put(i,j,c,w,half,floor){
  const index=(i*(steps+1)+j)*2;
  positions.setXYZ(index,c.x-w.x*half,Math.max(floor,c.y-w.y*half),c.z-w.z*half);
  positions.setXYZ(index+1,c.x+w.x*half,Math.max(floor,c.y+w.y*half),c.z+w.z*half);
 }
 function frame(b,from,to,dir){
  at(b[from],bottom);at(b[to],top);
  axis.subVectors(top,bottom).normalize();
  // The heading is nearly parallel to the spine when lying down. Use
  // the lateral axis, which stays perpendicular through the whole fall.
  if(from==='Hips'){
   side.set(dir.z,0,-dir.x);
   front.crossVectors(side,axis).normalize();
   side.crossVectors(axis,front).normalize();
  }else{
   side.set(1,0,0).transformDirection(b[from].matrixWorld);
   front.crossVectors(side,axis).normalize();
   side.crossVectors(axis,front).normalize();
  }
 }
 tape.update=(rig,p,a,box,t,reduced)=>{
  const time=t-cue.hit;
  tape.visible=time>-.08;
  if(!tape.visible)return;
  const b=rig.bone,wide=isFull(a.id);
  // Measured change in the front of the jacket relative to Hips → Neck
  // as the spine settles against each model's hood or backpack.
  const shift={sprinter:.078,car_team:.092,cautious:.073,scooter:.073,
   motorbike:.034,impostor:.023,scout:.089,boss:.067}[a.id]??.07;
  const settle=shift*(p.rest||0)+.035*(p.sink?p.faint:0);
  const floor=porchFloor(p.hips[0],p.hips[2])+.006-(p.sink||0);
  hint.set(Math.sin(p.yaw),0,Math.cos(p.yaw));
  // Lock to the post-IK bones. The two end coils use the forearms' own
  // axes, independent of the torso and the original release point.
  for(let i=0;i<wraps;i++){
   const sleeve=i>=3,sign=i%2?1:-1;
   if(i===0)frame(b,'Hips','Neck',hint);
   if(sleeve){
    const suffix=i===3?'_r':'_l';
    frame(b,'Forearm'+suffix,'Hand'+suffix,hint);
   }
   const life=time+.058-.039*i;
   const radiusX=sleeve?.078:wide?.264:.209;
   const radiusZ=sleeve?.08:wide?.259:isWoman(a.id)?.202:.179;
   const flutter=(reduced?.018:.066)*(1-smooth(life/.86));
   for(let j=0;j<=steps;j++){
    const u=j/steps;
    const flight=smooth((life-u*.32)/.36);
    const theta=sign*(u*tau*(sleeve?1.6:1.27)+.42+i*.75);
    const tail=smooth((u-.83)/.17);
    const x=Math.sin(theta),z=Math.cos(theta);
    const height=sleeve?.11+.68*u:i===0?.095+.38*u:i===1?.72-.38*u:.42+.42*u;
    const depth=sleeve?0:(wide?.084:isWoman(a.id)?.026:.013)+settle*Math.sin(Math.PI*height);
    const slack=flutter+.018*tail+.006*Math.sin(12*u+i);
    point.lerpVectors(bottom,top,height);
    point.addScaledVector(side,x*(radiusX+slack+(sleeve?0:.03*height))).addScaledVector(front,z*(radiusZ+slack)+depth);
    point.addScaledVector(axis,-.079*tail);
    // Unspool from the opening in order. A short outward arc keeps the
    // leading edge readable before it settles against the garment.
    const arc=4*flight*(1-flight);
    const open=smooth((life+.15)/.54);
    start.copy(box).lerp(bottom,open);
    point.lerp(start,1-flight).addScaledVector(side,sign*.33*arc);
    point.y+=arc*(.29+.10*Math.cos(5*u+i));
    width.copy(axis).addScaledVector(side,.17*Math.sin(14*u+i+t*6)*(1-flight)).normalize();
    put(i,j,point,width,(sleeve?.015:.021)*smooth(life/.13),floor);
   }
  }
  // Loose streamers fan away from the same opening, then unroll and sink.
  const loose=reduced?4:Math.min(14,6+(a.load||1)-1);
  const size=smooth((time+.08)/.15)*(1-smooth((time-.86)/.58));
  for(let i=wraps;i<count;i++){
   if(i>=wraps+loose||size<=0){
    for(let j=0;j<=steps;j++)put(i,j,box,width,0,floor);
    continue;
   }
   const theta=tau*(i-wraps)/loose,vel=(reduced?.6:1)*(1.07+seed(i)*.93);
   const climb=2.15+1.8*seed(i+60);
   for(let j=0;j<=steps;j++){
    const u=j/steps,age=Math.max(0,time+.075-.28*u);
    const reach=vel*age/(1+.57*age);
    const curl=(.027+.035*u)*smooth(age/.21);
    const wave=theta+age*7+u*10.5;
    path[j].fromArray(p.streamerOrigin);
    path[j].x+=reach*Math.cos(theta)+curl*Math.sin(wave);
    path[j].y+=climb*age-3.84*age*age+curl*Math.cos(wave);
    path[j].z+=reach*Math.sin(theta)+curl*Math.sin(wave+.7);
   }
   for(let j=0;j<=steps;j++){
    tangent.subVectors(path[Math.min(steps,j+1)],path[Math.max(j-1,0)]).normalize();
    normal.set(Math.cos(theta),.35,Math.sin(theta)).applyAxisAngle(tangent,time*6+j*.14+i);
    edge.crossVectors(tangent,normal).normalize();
    put(i,j,path[j],edge,.014*size,floor);
   }
  }
  positions.needsUpdate=true;geo.computeVertexNormals();
 };
 return tape;
}
