import {fluorescent} from '../game/palette.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {noise} from './realism.mjs';
const boxGeo=new T.BoxGeometry(1,1,1);
function solid(parent,mat,x,y,z,w,h,d,geo=boxGeo){
 const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);
 o.castShadow=o.receiveShadow=true;return o;
}
function mat(color,roughness=.76,metalness=0){return new T.MeshStandardMaterial({color,roughness,metalness})}
const logo='Chameleon.JP';
// Printed ink has the same paper grain as the unprinted portions of the carton.
function imprint(g){
 const ink='#19191c';
 g.save();g.translate(256,0);g.fillStyle=ink;g.textAlign='center';
 g.font='900 70px Arial, sans-serif';g.fillText(logo,0,207,471);
 // Underline rolls upward on the right. The inner turn stays open at thumbnail size.
 g.beginPath();g.moveTo(-173,225);
 g.bezierCurveTo(-81,285,35,301,126,293);
 g.bezierCurveTo(188,288,192,217,142,217);
 g.bezierCurveTo(99,217,94,270,132,270);
 g.bezierCurveTo(159,270,160,237,139,237);
 g.bezierCurveTo(129,237,129,248,137,248);
 g.bezierCurveTo(151,248,139,265,125,255);
 g.bezierCurveTo(107,243,134,219,153,236);
 g.bezierCurveTo(171,251,155,275,125,276);
 g.bezierCurveTo(29,280,-82,249,-170,219);
 g.quadraticCurveTo(-178,216,-173,225);g.fill();g.restore();
}
function bars(g,x,y,w,h){
 g.fillStyle='#19191b';
 for(let i=0;i<w-4;i+=4)g.fillRect(x+i,y,1+noise(i,11)*2.6,h);
}
function shipping(g,top,kind){
 const n=top?384:98;
 g.fillStyle='#161517';g.fillRect(213,0,86,n);
 g.fillStyle='#13141b';g.fillRect(254,0,4,n);
 for(const x of [214,226,258,262,295]){g.fillStyle='#ffffff19';g.fillRect(x,0,1.8,n)}
 if(top){
  g.save();g.translate(21,21);g.scale(.87,.80);g.rotate(-.042);
  g.fillStyle='#faf8f2';g.fillRect(0,0,201,246);g.fillStyle='#202026';
  g.fillRect(10,10,49,42);g.font='900 30px Arial';g.fillText('JP 07',73,42);
  g.fillStyle='#fff';g.fillText('P',24,41);g.fillStyle='#161616';
  for(let i=0;i<5;i++)g.fillRect(12,64+10*i,65+noise(i,2)*99,3);
  g.fillRect(0,123,201,2);bars(g,12,135,179,54);
  g.font='bold 21px monospace';g.fillText(logo,12,221);g.restore();
  g.save();g.translate(341,34);g.rotate(.04);g.fillStyle=['#edb83f','#72edce','#f58b62'][kind];g.fillRect(0,0,116,73);
  g.fillStyle='#241f21';g.font='bold 43px monospace';g.fillText(['B07','P12','EX1'][kind],18,52);g.restore();
  g.save();g.translate(0,132);g.scale(1,.78);g.fillStyle='#c08e5a';g.fillRect(208,112,96,211);imprint(g);g.restore();
 }else{
  imprint(g);bars(g,384,311,98,47);
  g.font='bold 24px monospace';g.fillText('B07',26,351);
  for(const x of [36,64]){
   g.fillRect(x,42,5,38);g.beginPath();g.moveTo(x-9,43);g.lineTo(x+3,25);g.lineTo(x+14,43);g.fill();
  }
 }
}
function cartonMap(kind,face){
 const c=document.createElement('canvas');c.width=512;c.height=384;
 const g=c.getContext('2d');
 g.fillStyle='#c08e5a';g.fillRect(0,0,512,384);
 shipping(g,face,kind);
 const data=g.getImageData(0,0,512,384);
 for(let i=0;i<data.data.length;i+=4){
  const x=(i/4)%512,y=i/2048|0;
  const q=((noise(x,y)-.5)*32+Math.cos(x*.68)*2+(noise(x>>4,y>>4)-.5)*5)*(data.data[i]<80?.38:1);
  for(let j=0;j<3;j++)data.data[i+j]+=q;
 }
 g.putImageData(data,0,0);
 g.strokeStyle='#2b170f6b';g.lineWidth=5;g.strokeRect(1,1,510,382);
 g.strokeStyle='#fffadb49';g.lineWidth=2;g.strokeRect(5,5,502,374);
 // Compressed fibres along the cut edges and a folded corner.
 for(let side of [0,1]){
  g.save();if(side){g.translate(512,384);g.rotate(Math.PI)}
  g.fillStyle='#6e401b85';g.beginPath();g.moveTo(0,0);g.lineTo(29,0);g.lineTo(0,23);g.fill();
  g.strokeStyle='#f4cb9280';g.lineWidth=2.3;g.beginPath();g.moveTo(0,26);g.lineTo(31,0);g.stroke();
  for(let i=0;i<512;i+=7){g.fillStyle=i%2?'#eed2a264':'#4f280b71';g.fillRect(i,3,4,3)}
  g.restore();
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const paper=new Map();
export function parcelModel(){
 const root=new T.Group(),base=mat('#ffffff'),top=mat('#ffffff'),tape=mat('#24252a',.40);
 solid(root,base,0,-.004,0,.41,.251,.322);
 const kraft=mat('#a76f40',.97),rim=mat('#d6a772',.96);
 for(const k of [-1,1]){
  solid(root,kraft,0,.113,k*.1615,.41,.006,.002);
  solid(root,rim,k*.203,-.003,0,.004,.25,.325);
  solid(root,kraft,k*.206,.111,0,.003,.008,.322);
  solid(root,tape,k*.206,.088,0,.002,.079,.065);
 }
 const lid=solid(root,top,0,.125,0,.414,.011,.327);
 // The label separates along the centre seam. Reuse the shipping texture
 // and move the hinges with the package as it tumbles.
 const inside=solid(root,mat('#392133'),0,.123,0,.399,.006,.31);
 const flaps=[-1,1].map(side=>{
  const hinge=new T.Group();root.add(hinge);hinge.position.set(side*.206,.125,0);
  const geo=new T.BoxGeometry(1,1,1),uv=geo.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setX(j,uv.getX(j)*.5+(side>0?.5:0));
  solid(hinge,top,-side*.103,0,0,.206,.011,.327,geo);
  return {hinge,side};
 });
 const strip=solid(root,tape,0,.131,-.056,.067,.0018,.213);
 const pigment=mat('#51dbfa',.21),ink=new T.Group();root.add(ink);
 const sphere=new T.SphereGeometry(1,10,6);
 for(let i=0;i<28;i++){
  const x=-.125+noise(i,6)*.26,z=-.13+noise(i,7)*.27;
  const r=.008+noise(i,18)**2*.066;
  solid(ink,pigment,x,.13,z,r,.005,Math.min(.15-Math.abs(z),r*.88),sphere);
  if(i%4===0){
   const d=noise(i,101)*.135+.014;
   solid(ink,pigment,x,.13-d/2,.151,r*.32,d*.61,.004,sphere);
  }
 }
 return {root,update(p,kind,color,opening=0){
  if(!paper.has(kind))paper.set(kind,[cartonMap(kind,false),cartonMap(kind,true)]);
  const [a,b]=paper.get(kind);
  if(base.map!==a){base.map=a;top.map=b;base.needsUpdate=top.needsUpdate=true}
  strip.visible=lid.visible=opening<=0;
  inside.visible=opening>0;
  for(const {hinge,side} of flaps){
   hinge.visible=opening>0;
   hinge.rotation.z=-side*opening*2.71;
  }
  ink.visible=!!color;if(color){pigment.color.set(color);pigment.emissive.set(fluorescent(color)?color:0);pigment.emissiveIntensity=.35}
  root.position.fromArray(p.center);root.rotation.set(p.tilt||0,p.yaw,p.roll||0,'YXZ');
 }};
}
export function scooterModel(){
 const root=new T.Group(),dark=mat('#20252d',.47,.5),steel=mat('#8697a1',.26,.73),red=mat('#ed5229',.33),light=mat('#ffffdf');
 light.emissive.set('#fff6dc');
 solid(root,dark,0,.085,0,.16,.041,.82);
 solid(root,red,0,.068,0,.161,.015,.8);
 solid(root,dark,0,.56,.344,.044,.99,.044).rotation.x=-.14;
 solid(root,steel,0,.62,.336,.047,.42,.047).rotation.x=-.14;
 solid(root,dark,0,1.05,.275,.49,.037,.04);
 solid(root,light,0,1.01,.308,.058,.042,.028);
 for(const k of [-1,1]){
  const wheel=solid(root,dark,0,.104,k*.435,1,1,1,new T.TorusGeometry(.078,.025,9,22));
  wheel.rotation.y=Math.PI/2;
  solid(root,steel,0,.104,k*.435,1,1,1,new T.CylinderGeometry(.055,.055,.046,20)).rotation.z=Math.PI/2;
  solid(root,red,.22*k,1.05,.275,.099,.043,.043);
 }
 // Shallow metal carrier fixed to the steering post.
 solid(root,dark,0,.758,.512,.47,.022,.37);
 for(const k of [-1,1]){
  solid(root,steel,k*.229,.824,.51,.012,.011,.373);
  solid(root,dark,0,.824,.51+k*.18,.47,.012,.013);
  for(let j=-3;j<=3;j++)solid(root,dark,j*.073,.794,.51+k*.18,.009,.07,.009);
  solid(root,steel,k*.154,.758,.345,.016,.021,.14);
 }
 return root;
}

// A compact step-through motorcycle. Its grips, pegs and rack match the
// rider's contact points in pickup.mjs. The local +Z axis points forward.
export function motorbikeModel(){
 const root=new T.Group(),wheels=[];
 const rubber=mat('#16191e'),paint=mat('#db3525',.26,.24),trim=mat('#ffc754',.33,.28);
 const seat=mat('#29232b',.62),frame=mat('#26313d',.38,.54),steel=mat('#acb9bd',.3,.72);
 const lamp=mat('#fffad1'),tail=mat('#fc2614'),glass=mat('#80b7ca',.18,.56);
 lamp.emissive.set('#ffe7ab');tail.emissive.set('#b41506');
 const oval=new T.SphereGeometry(1,18,12);
 const bulb=(...args)=>solid(root,...args,oval);
 const beam=(material,a,b,r)=>{
  const from=new T.Vector3(...a),to=new T.Vector3(...b),axis=to.clone().sub(from);
  const part=solid(root,material,...from.lerp(to,.5).toArray(),1,1,1,new T.CylinderGeometry(r,r,axis.length(),10));
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
 };
 for(const k of [-1,1]){
  const wheel=new T.Group();root.add(wheel);wheels.push(wheel);
  wheel.position.set(0,.27,k*.63);
  for(const [r,t,m] of [[.212,.058,rubber],[.165,.014,steel]]){
   solid(wheel,m,0,0,0,1,1,1,new T.TorusGeometry(r,t,9,32)).rotation.y=Math.PI/2;
  }
  for(let j=0;j<5;j++)solid(wheel,frame,0,0,0,.032,.34,.023).rotation.x=j*Math.PI/5;
  solid(wheel,steel,0,0,0,1,1,1,new T.CylinderGeometry(.079,.079,.14,16)).rotation.z=Math.PI/2;
  const fender=solid(root,paint,0,.27,k*.63,1,1,1,new T.TorusGeometry(.296,.019,8,28,2.38));
  fender.rotation.set(0,Math.PI/2,.38,'YXZ');fender.scale.z=4.2;
  beam(steel,[k*.09,.27,.63],[k*.085,1.04,.39],.028);
  beam(frame,[k*.086,.27,-.63],[k*.10,.39,.12],.044);
  beam(steel,[k*.09,.27,-.59],[k*.14,.65,-.36],.028);
  beam(steel,[k*.12,.72,.46],[k*.21,.86,.76],.014);
  beam(steel,[k*.23,1.05,.36],[k*.35,1.25,.39],.012);
  bulb(frame,k*.35,1.25,.39,.072,.054,.024);
  bulb(glass,k*.35,1.25,.375,.06,.044,.015);
  solid(root,rubber,k*.302,1.05,.36,.13,.042,.047);
  solid(root,frame,k*.213,.248,.18,.106,.036,.26);
  bulb(trim,k*.172,.63,.578,.035,.033,.037);
  bulb(steel,k*.134,.4,-.135,.041,.114,.122);
 }
 beam(frame,[-.31,1.05,.36],[.31,1.05,.36],.022);
 beam(steel,[.17,.29,-.12],[.17,.39,-.77],.061);
 bulb(frame,0,.40,-.10,.146,.16,.32);
 bulb(paint,0,.601,-.292,.18,.17,.51);
 bulb(trim,0,.655,-.309,.18,.075,.49);
 bulb(seat,0,.704,-.275,.183,.083,.425);
 bulb(paint,0,.632,.392,.18,.384,.128).rotation.x=-.20;
 solid(root,frame,0,.335,.20,.29,.082,.39);
 solid(root,paint,0,.743,.526,.31,.23,.13).rotation.x=-.15;
 bulb(lamp,0,.745,.59,.123,.082,.032);
 bulb(tail,0,.62,-.779,.112,.052,.037);
 solid(root,steel,0,.856,.69,.49,.026,.37);
 for(const z of [.51,.87])solid(root,frame,0,.883,z,.496,.045,.018);
 return {root,update(board){
  root.position.set(board.x,board.floor,board.z);root.rotation.y=board.yaw;
  for(const w of wheels)w.rotation.x=board.travel/.27;
 }};
}
