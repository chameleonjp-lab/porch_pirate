import * as T from '../../vendor/three/three.module.min.js';
import {smooth,lerp} from '../animation/stride.mjs';
import {ghostTime} from '../game/patrol.mjs';

export function makeSpirit(){
 const root=new T.Group(),body=new T.Group(),face=new T.Group();root.add(body);body.add(face);
 const sphere=new T.SphereGeometry(1,16,12),fabric=(color,opacity=1)=>new T.MeshStandardMaterial({
  color,roughness:.55,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1});
 const white=fabric('#e9f6ef'),silk=fabric('#9acdc8'),gold=fabric('#f6c159'),sash=fabric('#af1835');
 const skin=fabric('#eeeee8'),hair=fabric('#151327'),glint=fabric('#313052');
 const piece=(g,m,x,y,z,a,b,c,geo=sphere)=>{
  const o=new T.Mesh(geo,m);o.scale.set(a,b,c);o.position.set(x,y,z);g.add(o);return o;
 };
 const ring=(g,m,x,y,z,r,w)=>piece(g,m,x,y,z,1,1,1,new T.TorusGeometry(r,w,6,20));
 face.position.set(0,.574,.102);
 piece(face,skin,0,0,0,.117,.144,.109);
 piece(face,hair,0,.057,-.037,.144,.134,.145);
 piece(face,sash,0,-.066,.097,.026,.006,.008);
 for(const k of [-1,1]){
  piece(face,hair,k*.041,.002,.101,.026,.006,.007);
  piece(face,gold,k*.041,.002,.108,.006,.006,.004);
 }
 const flower=new T.Group();flower.position.set(.114,.102,.109);face.add(flower);
 for(let j=0;j<5;j++){
  const q=2*Math.PI*j/5;
  piece(flower,sash,.023*Math.sin(q),.023*Math.cos(q),0,.016,.021,.01).rotation.z=-q;
 }
 piece(flower,gold,0,0,.012,.011,.011,.005);
 ring(flower,gold,-.038,.034,-.012,.036,.005);
 piece(body,white,0,.266,0,.198,.257,.135);
 for(const k of [-1,1])piece(body,silk,.042*k,.31,.115,.029,.172,.023).rotation.z=-.47*k;
 piece(body,sash,0,.134,0,.196,.074,.148);
 piece(body,gold,0,.132,0,.20,.012,.149);
 const sleeves=[],locks=[],hem=[];
 // Continuous seams between pleats: adjacent rings evaluate the very
 // same height and phase. Opacity fades gently from sash to loose hem.
 function robe(n,y0,y1,front,back){
  const shape=new T.CylinderGeometry(front,back,y0-y1,n,4,true);
  const v=shape.attributes.position;
  for(let i=0;i<v.count;i++){
   const a=(i%(n+1))*Math.PI*2/n;
   const f=1+.056*Math.cos(9*a)+.025*Math.cos(15*a);
   v.setXYZ(i,v.getX(i)*f,v.getY(i)+(y0+y1)*.5,v.getZ(i)*f*.78);
  }
  shape.computeVertexNormals();return shape;
 }
 const bodice=piece(body,white,0,0,0,1,1,1,robe(36,.42,.126,.221,.189));
 for(const k of [-1,1]){
  const ribbon=piece(body,silk,k*.047,.297,.163,.025,.163,.01);
  ribbon.rotation.z=-k*.49;
 }
 piece(body,sash,0,.132,0,1,1,1,new T.CylinderGeometry(.207,.201,.115,32)).scale.z=.824;
 piece(body,gold,0,.145,0,1,1,.831,new T.CylinderGeometry(.208,.208,.009,32));
 piece(body,sash,0,.154,-.169,.146,.094,.051);
 for(const k of [-1,1]){
  const arm=new T.Group();body.add(arm);arm.position.set(.167*k,.39,.052);
  piece(arm,white,0,-.026,0,.101,.112,.098);
  const sleeve=piece(arm,white,0,0,0,1,1,1,robe(30,0,-.407,.097,.151));
  const v=sleeve.geometry.attributes.position;
  for(let j=0;j<v.count;j++){
   const s=-v.getY(j)/.407,drop=Math.max(0,-v.getZ(j));
   v.setZ(j,v.getZ(j)-drop*s*s*2.43);
  }
  sleeve.geometry.computeVertexNormals();
  piece(arm,silk,0,-.407,-.137,.162,.014,.259);
  piece(arm,fabric('#57777c'),0,-.411,-.143,.135,.017,.236);
  piece(arm,skin,0,-.473,0,.048,.116,.04);
  for(let j=0;j<4;j++)piece(arm,skin,(j-1.5)*.019,-.57,.018,.008,.052,.01);
  sleeves.push(arm);
 }
 for(let i=0;i<36;i++){
  const theta=(i/35-.5)*6.16+.22;
  const lock=new T.Group();face.add(lock);
  lock.position.set(.119*Math.sin(theta),.116,.126*Math.cos(theta)-.024);
  const length=.76+.31*(1-Math.cos(theta))+.21*Math.sin(i*1.78);
  const geo=new T.CylinderGeometry(.036,.001,length,5,13);
  const fringe=geo.attributes.position;
  for(let j=0;j<fringe.count;j++){
   const u=.5-fringe.getY(j)/length,wide=1+.41*Math.sin(u*Math.PI);
   fringe.setX(j,fringe.getX(j)*wide);
   fringe.setZ(j,fringe.getZ(j)*.68);
  }
  geo.computeVertexNormals();
  const o=piece(lock,i%8?hair:glint,0,-length*.5,0,1,1,1,geo);
  locks.push({o,theta,length,base:geo.attributes.position.array.slice()});
 }
 for(let j=0;j<18;j++){
  const u=j/18,mat=fabric('#c8efed',.9*(1-u)**1.32);
  const part=piece(body,mat,0,0,0,1,1,1,robe(36,.098-j*.057,.098-(j+1)*.057,.19+j*.005,.195+j*.005));
  part.renderOrder=20-j;hem.push({part,base:part.geometry.attributes.position.array.slice()});
 }
 function update(p,t,reduced){
  const pace=reduced?.25:1,appear=smooth((t-.23)/.86),chase=smooth((t-ghostTime.wake+.32)/1.1);
  const reach=smooth((t-1)/.87),orbit=pace*1.89*Math.sin((t-3.24)*1.62)*(1-chase);
  root.visible=t>.22;
  const r=.64+.09*chase,theta=p.yaw+Math.PI+orbit+.14*(1-chase);
  const [x,y,z]=p.hips;
  root.position.set(x+r*Math.sin(theta),Math.max(.99,y+.16)+.085*Math.sin(t*4)*pace,z+r*Math.cos(theta));
  if(appear<1)root.position.lerp(new T.Vector3(...p.dispatch.origin),1-appear);
  root.scale.setScalar(.92*appear);
  root.rotation.y=theta+Math.PI;
  const seat=p.spiritSeat;
  if(seat?.weight){
   const v=seat.weight;
   root.position.lerp(new T.Vector3(seat.x,seat.y+.023*Math.sin(t*5),seat.z),v);
   const facing=seat.facing??.74;
   root.rotation.y+=Math.atan2(Math.sin(facing-root.rotation.y),Math.cos(facing-root.rotation.y))*v;
   root.scale.multiplyScalar(1-(seat.sitting?.19:.08)*v);
  }
  body.rotation.x=.16+reach*.115+.04*Math.sin(t*3);face.rotation.y=.77*Math.sin(theta)+.16*Math.sin(t*2.5);face.rotation.z=.17+.13*Math.cos(2*t);
  for(const [i,arm] of sleeves.entries()){
   arm.rotation.x=-.32-1.04*reach+.19*pace*Math.cos(4*t+i);
   arm.rotation.z=(i*2-1)*(.58-.46*reach+.11*Math.sin(t*3+i));
  }
  for(const {o,theta:a,length,base} of locks){
   const pos=o.geometry.attributes.position;
   for(let j=0;j<pos.count;j++){
    const u=.5-base[3*j+1]/length;
    const fan=Math.sin(a)*u*(.18+.043*Math.sin(4*u+t*1.56+a));
    pos.setXYZ(j,base[j*3]+fan+u*.056*Math.sin(u*7+a+t*3)*pace+.013*u*Math.sin(17*u+2*t+a*5),base[j*3+1],
     base[j*3+2]+u*(.161*Math.cos(a)+.12)-u*u*(.21+.28*chase)+.052*u*Math.cos(t*4+u*7+a));
   }
   pos.needsUpdate=true;
  }
  for(const {part,base} of hem){
   const v=part.geometry.attributes.position;
   for(let j=0;j<v.count;j++){
    const u=.098-base[3*j+1],a=2*Math.PI*(j%37)/36;
    const drift=Math.sin(6*u-t*2.2)+.33*Math.cos(a*4+t*1.5-u*4);
    v.setXYZ(j,base[j*3]+.097*u*drift*pace,base[j*3+1]+.041*u*Math.sin(5*a-t*2)+.15*chase*u*u,
     base[j*3+2]-(.18+.56*chase)*u*u+.039*u*Math.sin(3*a+t*2+4*u));
   }
   v.needsUpdate=true;
  }
 }
 return {root,update};
}
