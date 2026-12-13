import {throughDoor} from './outlet.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {smooth,sat,lerp} from '../animation/stride.mjs';
import {loveTime as cue} from '../game/love.mjs';
import {maxCaught,maxLoose,looseCount,streamerLayout,ribbonFlight,sampleRibbon} from '../game/ribbons.mjs';
export {streamerLayout};
import {isFull,isWoman} from './portrait.mjs';
import {porchFloor} from './doorcam.mjs';

const steps=48,count=maxCaught+maxLoose;
const V=()=>new T.Vector3();
const at=(bone,out)=>out.setFromMatrixPosition(bone.matrixWorld);

// One two-sided mesh for every twisted foil strip, including the free ends.
export function makeStreamers(){
 const geo=new T.BufferGeometry(),indices=[];
 const attr=()=>new T.BufferAttribute(new Float32Array(count*(steps+1)*6),3).setUsage(T.DynamicDrawUsage);
 const positions=attr(),rgb=attr();
 for(let i=0;i<count;i++)for(let j=1;j<=steps;j++){
  const n=(i*(steps+1)+j)*2;
  indices.push(n-2,n-1,n,n,n-1,n+1);
 }
 geo.setAttribute('position',positions);
 geo.setAttribute('color',rgb);
 geo.setIndex(indices);
 const foil=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.36,metalness:.08});
 const tape=new T.Mesh(geo,foil);tape.frustumCulled=false;
 let pattern,previous;
 function prepare(seed){
  if(pattern&&seed===previous)return;
  previous=seed;pattern=streamerLayout(seed);
  const color=new T.Color();
  for(let i=0;i<count;i++){
   color.setHex(pattern.colors[i%pattern.colors.length]);
   for(let j=0;j<=steps;j++){
    const n=(i*(steps+1)+j)*2,sheen=.86+.12*Math.sin(j*.58+i);
    rgb.setXYZ(n,color.r*sheen,color.g*sheen,color.b*sheen);
    rgb.setXYZ(n+1,color.r,color.g,color.b);
   }
  }
  rgb.needsUpdate=true;
 }
 const bottom=V(),top=V(),axis=V(),front=V(),side=V(),radial=V(),across=V();
 const path=Array.from({length:steps+1},V),guide=Array.from({length:steps+1},V);
 const turns=new Float32Array(steps+1);
 const edge=V(),tangent=V(),normal=V(),origin=V();
 const anchor=V(),sleeve=V(),outside=V(),swing=V(),lead=V();
 function strip(i,half,floor){
  for(let j=0;j<=steps;j++){
   const c=path[j],index=(i*(steps+1)+j)*2;
   tangent.subVectors(path[Math.min(steps,j+1)],path[Math.max(j-1,0)]).normalize();
   edge.crossVectors(tangent,guide[j]).normalize();
   if(j&&normal.dot(edge)<0)edge.negate();
   normal.copy(edge);
   edge.applyAxisAngle(tangent,turns[j]).multiplyScalar(half);
   positions.setXYZ(index,c.x-edge.x,Math.max(floor,c.y-edge.y),c.z-edge.z);
   positions.setXYZ(index+1,c.x+edge.x,Math.max(floor,c.y+edge.y),c.z+edge.z);
  }
 }
 function frame(b,d,yaw){
  const suffix=d.s===1?'_l':'_r';
  const from=d.s?(d.rollUp?'UpperArm':'Forearm')+suffix:'Hips';
  const to=d.s?(d.rollUp?'Forearm':'Hand')+suffix:'Neck';
  at(b[from],bottom);at(b[to],top);
  axis.subVectors(top,bottom).normalize();
  if(d.s)side.set(1,0,0).transformDirection(b[from].matrixWorld);
  else side.set(Math.cos(yaw),0,-Math.sin(yaw));
  front.crossVectors(side,axis).normalize();
  side.crossVectors(axis,front).normalize();
 }
 // One strand catches at two points. As the elbow pulls away, the
 // suspended section loses slack. Its ends remain free to twist.
 function snag(b,d,yaw,rx,rz,offset,settle,sway,life){
  const k=d.s;
  frame(b,{s:0},yaw);
  const a=d.centre*.68+.13,h=d.slope*.46;
  for(let j=0;j<=16;j++){
   const u=j/16;
   const angle=k*lerp(-1.43+.32*Math.sin(d.phase),.94,u);
   const height=a+(u-.5)*h+.08*Math.sin(6*u+d.phase);
   const x=Math.sin(angle),z=Math.cos(angle);
   guide[j].copy(side).multiplyScalar(x).addScaledVector(front,z);
   path[j].lerpVectors(bottom,top,height)
    .addScaledVector(side,x*(rx+.04)).addScaledVector(front,z*(rz+.028)+offset+settle*Math.sin(Math.PI*height));
   path[j].y-=.16*(1-smooth(u/.33));
   turns[j]=.42*Math.cos(u*7+d.phase);
  }
  anchor.copy(path[16]);
  const suffix=k===1?'_l':'_r';
  at(b['Forearm'+suffix],bottom);at(b['Hand'+suffix],top);
  outside.copy(side).multiplyScalar(k);
  sleeve.lerpVectors(bottom,top,.19).addScaledVector(front,.096);
  const slack=Math.sqrt(Math.max(.01,.53**2-anchor.distanceToSquared(sleeve)))*.42;
  for(let j=17;j<=29;j++){
   const u=(j-16)/13,arc=Math.sin(Math.PI*u);
   path[j].lerpVectors(anchor,sleeve,u).addScaledVector(front,arc*(.075+sway*.058));
   path[j].y-=arc*slack;
   guide[j].lerpVectors(guide[16],front,u);
   turns[j]=arc*Math.sin(d.phase+u*5+1.4*sway*Math.sin(life*5));
  }
  // A loose turn over the sleeve with a long, curling end. Once down,
  // keep the extra length on the ground instead of shortening the tape.
  for(let j=30;j<=steps;j++){
   const u=(j-29)/(steps-29);
   const v=sat(u/.54),tail=sat((u-.54)/.46);
   const angle=v*(1.82+.54*Math.cos(d.phase));
   const wave=tail*d.curl+d.phase+1.2*sway*Math.sin(life*8);
   swing.copy(front).multiplyScalar(Math.cos(angle)).addScaledVector(outside,Math.sin(angle));
   guide[j].copy(swing);
   path[j].lerpVectors(bottom,top,.19+v*.41)
    .addScaledVector(swing,.096+.019*Math.sin(v*5))
    .addScaledVector(outside,tail*(.12+.035*Math.sin(wave)))
    .addScaledVector(axis,tail*(.12+.053*Math.cos(wave)));
   path[j].y-=tail*d.drop*(1-.35*sway);
   turns[j]=.4*Math.sin(v*5)+tail*d.twist;
  }
 }
 tape.update=(rig,p,a,t,reduced)=>{
  const time=t-cue.hit;
  tape.visible=time>-.155;
  if(!tape.visible)return;
  prepare(p.streamerSeed);
  const wide=isFull(rig.model??a.id),woman=isWoman(rig.model??a.id);
  const shift={sprinter:.078,car_team:.092,cautious:.073,scooter:.073,
   motorbike:.034,impostor:.023,scout:.089,boss:.067,varsity:.031,beret:.033,ranger:.046,retro:.029,wrap:.024,courier:.073,rally:.035}[rig.model??a.id]??.07;
  const settle=shift*(p.rest||0)+.035*(p.sink?p.faint:0);
  const floor=porchFloor(p.hips[0],p.hips[2])+.006-(p.sink||0);
  const pace=reduced?.27:1;
  origin.fromArray(p.streamerOrigin);
  let slot=0;
  for(const d of pattern.caught){
   if(!d.snag)frame(rig.bone,d,p.yaw);
   lead.set(Math.cos(p.yaw),0,-Math.sin(p.yaw)).multiplyScalar(d.s||Math.sign(d.span));
   const arm=!!d.s,life=time-d.start;
   const radiusX=arm?(d.rollUp?.093:.078):wide?.264:.209;
   const radiusZ=arm?radiusX:wide?.259:woman?.202:.179;
   const flutter=pace*(1-smooth((life-.19)/.88));
   const sway=pace*(1-smooth((life-1.31)/.72));
   const offset=wide?.084:woman?.026:.013;
   if(d.snag)snag(rig.bone,d,p.yaw,wide?.264:.209,wide?.259:woman?.202:.179,offset,settle,sway,life);
   else for(let j=0;j<=steps;j++){
    // Only the middle has caught. Outside that interval each free end
    // peels off the sleeve or jacket and hangs under gravity.
    const u=j/steps,v=sat((u-d.left)/(1-d.left-d.right));
    const tail=u<d.left?u/d.left-1:Math.max(0,(u-1+d.right)/d.right);
    const free=Math.abs(tail),sag=free*free;
    const wave=d.phase+v*d.curl;
    const kink=Math.exp(-((v-d.crease)**2)/.009);
    const theta=d.angle+d.span*(v-.5)+d.turn*Math.sin(wave)+tail*Math.sign(d.span)*.51;
    const x=Math.sin(theta),z=Math.cos(theta);
    const dip=arm?0:.17*Math.sin(theta+d.phase*.75)-.093*z*z;
    const height=Math.max(.055,Math.min(.879,d.centre+dip+d.slope*(v-.5)
     +d.bend*Math.sin(wave*.72)+.072*kink+.028*flutter*Math.cos(12*life+wave)));
    const depth=arm?0:offset+(wide?.76:1)*settle*Math.sin(Math.PI*height);
    const slack=(wide&&!arm?.64:1)*d.slack*(.48+.35*Math.sin(wave)+.54*kink)+.05*flutter;
    const drop=d.drop*(tail<0?.59:1)*(arm?.8:1);
    radial.copy(side).multiplyScalar(x).addScaledVector(front,z);
    across.copy(side).multiplyScalar(z).addScaledVector(front,-x);
    const point=path[j].lerpVectors(bottom,top,height);
    point.addScaledVector(side,x*(radiusX+slack+(arm?0:.03*height))).addScaledVector(front,z*(radiusZ+slack)+depth);
    // Flutter dies away after landing. A resting strip bends over the
    // exposed side of the jacket rather than falling through the chest.
    const curl=d.phase+free*d.curl+1.6*sway*Math.sin(life*9);
    point.addScaledVector(radial,free*(.038+.024*Math.sin(curl)+drop*.37*sway));
    if(!arm)point.addScaledVector(side,free*(.033+.18*(p.faint||0))*Math.tanh(4*x));
    point.addScaledVector(across,tail*(.067+.05*sway*Math.sin(curl*.49)));
    point.y-=drop*sag*(1-.56*sway);
    point.y+=sway*free*.048*Math.cos(curl);
    guide[j].copy(radial);
    turns[j]=.28*Math.sin(wave)+.56*kink+tail*d.twist+flutter*Math.sin(life*14+u*7);
   }
   for(let j=0;j<=steps;j++){
    const u=j/steps,flight=smooth((life-u*d.unwind)/.36),arc=4*flight*(1-flight);
    path[j].lerp(origin,1-flight).addScaledVector(lead,.31*arc);
    path[j].y+=arc*(d.lift+.067*Math.cos(5*u+d.phase));
    if(p.outlet&&path[j].z<p.outlet.z)path[j].y=Math.min(path[j].y,1.28);
   }
   strip(slot++,d.width*smooth(life/.11),floor);
  }
  // Uncaught strips unfurl in the air at different speeds and angles.
  const loose=looseCount(a.load);
  for(let i=0;i<loose;i++){
   const d=pattern.loose[i],life=time-d.start;
   const size=smooth(life/.092);
   const f=ribbonFlight(p.streamerOrigin,d);
   for(let j=0;j<=steps;j++){
    const u=j/steps;
    const flat=sampleRibbon(path[j],d,f,life,u,reduced);
    if(p.outlet)throughDoor(path[j],p.outlet,life-d.unwind*u);
    guide[j].set((1-flat)*f.dx,.35+flat,(1-flat)*f.dz);
    turns[j]=(1-flat)*(Math.min(life,f.land)*d.spin*pace+u*d.curl+d.phase);
   }
   strip(slot++,size*d.width,-Infinity);
  }
  // The software renderer visits the entire index buffer. Collapse any
  // unused strips, including those from a previous, larger burst.
  positions.array.fill(0,slot*(steps+1)*6);
  geo.setDrawRange(0,slot*steps*6);
  positions.needsUpdate=true;geo.computeVertexNormals();
 };
 return tape;
}
