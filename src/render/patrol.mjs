import {throughDoor} from './outlet.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {motorbikeModel} from './props.mjs';
import {officerPose} from '../animation/patrol.mjs';
import {smooth} from '../animation/stride.mjs';
import {patrolTime} from '../game/patrol.mjs';

export function makePatrol(){
 const root=new T.Group(),bike=motorbikeModel('patrol');
 root.add(bike.root);
 const prop=makeProp();
 root.add(prop);
 const sphere=new T.SphereGeometry(1,10,7),scrap=new T.BoxGeometry(.16,.012,.13);
 const material=(color,roughness=.82)=>new T.MeshStandardMaterial({color,roughness});
 // A billow is a cluster of overlapping, irregular lobes. Use one geometry
 // and a shared displacement field so there are no gaps at the sphere seam.
 const billow=new T.SphereGeometry(1,18,14),v=billow.attributes.position;
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
  const r=1+.14*Math.sin(x*6+y*3)*Math.sin(y*7-z*5)+.066*Math.sin(9*x+7*z+4*y);
  v.setXYZ(i,r*x,r*y,r*z);
 }
 billow.computeVertexNormals();
 const puff=typeof document!=='undefined'?document.createElement('canvas'):null;
 let smokeMap;
 if(puff){
  puff.width=puff.height=128;
  const g=puff.getContext('2d'),fog=g.createImageData(128,128);
  for(let i=0;i<128*128;i++){
   const x=(i%128-64)/64,y=((i>>7)-64)/64;
   const f=Math.sin(9*x+4*y)*Math.cos(10*y-3*x)+.4*Math.cos(22*x+19*y)+.17*Math.cos(35*y-32*x);
   const n=187+41*f;
   fog.data.set([n,n,n,248*(1-smooth((Math.hypot(x,y)+.063*f-.19)/.72))],i*4);
  }
  g.putImageData(fog,0,0);smokeMap=new T.CanvasTexture(puff);smokeMap.colorSpace=T.SRGBColorSpace;
 }
 const sprite=new T.PlaneGeometry(3.56,3.56);
 const cloud=Array.from({length:46},(_,i)=>{
  const m=new T.Mesh(puff?sprite:billow,material([0x2c2c30,0x54555b,0x14151b,0x484950][i%4]));
  if(puff)m.material.map=smokeMap;
  m.material.transparent=true;m.material.depthWrite=false;root.add(m);return m;
 });
 const pieces=Array.from({length:12},(_,i)=>{
  const m=new T.Mesh(scrap,material(i%3?0xac6b36:0xe9bf82));root.add(m);return m;
 });
 const glow=new T.Mesh(sphere,new T.MeshBasicMaterial({color:0xffc553}));root.add(glow);
 function update(spot,t,reduced){
  root.visible=true;
  const age=t-patrolTime.burst,pace=reduced?.58:1;
  const [x,y,z]=spot.origin;
  glow.visible=age>=0&&age<.19&&!reduced;
  glow.position.set(x,y,z);glow.scale.setScalar(.38*Math.max(0,1-Math.abs(age-.064)/.126));
  for(const [i,m] of pieces.entries()){
   const phi=i*2.4;
   m.visible=age>0&&age<1.09;
   if(!m.visible)continue;
   m.position.set(x+Math.cos(phi)*age*1.63*pace,Math.max(spot.ground+.02,y+age*(.9+i*.09)-age*age*4.7),z+Math.sin(phi)*age*1.24*pace);
   if(spot.outlet)throughDoor(m.position,spot.outlet,age);
   m.rotation.set(phi+age*5,phi,age*9);m.scale.setScalar(1-smooth((age-.62)/.46));
  }
  for(const [i,m] of cloud.entries()){
   const q=age-(i%7)*.034,dir=i*2.4;
   m.visible=q>0&&q<2.25;
   if(!m.visible)continue;
   const radius=(.20+.082*(i%8))*smooth(q/.54);
   const size=(.206+.051*(i%5))*smooth(q/.27)*(1+.46*q);
   m.position.set(x+radius*Math.sin(dir)+pace*q*.136,
    y+q*(.39+.15*(i%7))-.45*smooth(q/.39),z+radius*Math.cos(dir));
   if(spot.outlet)throughDoor(m.position,spot.outlet,q);
   m.rotation.z=dir+pace*q*.65;m.scale.set(size*1.18,size,size*.92);
   m.rotation.x=-.28;m.rotation.y=0;
   m.material.opacity=(.363+.078*(i%4))*(1-smooth((q-.74)/1.49));
  }
  const officer=officerPose(spot,t,reduced);
  bike.root.visible=t>.49;bike.update(officer.board);
  prop.visible=officer.guard>.32;
  prop.scale.setScalar(officer.guard);
  prop.position.fromArray(officer.hands[0]);prop.position.y+=.038;
  prop.rotation.set(0,officer.yaw-Math.PI/2,-.18-.32*smooth((t-4.04)/1.25),'YXZ');
  return officer;
 }
 return {root,update};
}

export function makeProp(){
 // A single flat, inert theatrical silhouette accompanies the final pose.
 const shape=new T.Shape();
 shape.moveTo(-.054,.037);shape.lineTo(.148,.037);shape.lineTo(.148,-.012);
 shape.lineTo(.026,-.015);shape.lineTo(-.005,-.107);shape.lineTo(-.057,-.103);shape.closePath();
 const prop=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.03,bevelSize:.004,bevelThickness:.003,bevelSegments:1}),
  new T.MeshStandardMaterial({color:0x202535}));
 return prop;
}
