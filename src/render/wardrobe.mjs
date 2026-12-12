import {fluorescent} from '../game/palette.mjs';
import {foldedHood} from './hood.mjs';
import {shapeSkin,features,isWoman,isFull} from './portrait.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {createElevatorRig} from './elevator-rig.mjs';
import {noise} from './realism.mjs';

// Shell, trousers, cap, trim, headwear, build, complexion.
export const looks={
 sprinter:['#263446','#222636','#191b23','#eba13d','knit',1.10,'#d69972'],
 car_team:['#783c32','#27323c','#242329','#e09c52','cap',1.05,'#996044'],
 cautious:['#426487','#483b32','#b77940','#e6cba6','knit',.99,'#ecc197'],
 motorbike:['#137d85','#192534','#ebf2df','#fb8d32','helmet',1.07,'#b97850'],
 scooter:['#db6334','#263444','#19252e','#ffb849','helmet',.94,'#d19167'],
 impostor:['#913955','#222a36','#40221d','#f4b680','hair',1.08,'#b87d5f'],
 scout:['#6f8050','#353645','#5d392d','#e0ae66','cap',1.03,'#c18a60'],
 boss:['#3d303e','#1d212b','#241d2a','#dcab59','shades',1.18,'#965d42'],
 partner:['#298886','#282f41','#472825','#edcf89','hair',1,'#b97850'],
 passer:['#d95069','#373346','#ffebd6','#f0efe8','phones',.95,'#d68c67']
};
const col=x=>new T.Color(x);
const rect=new T.BoxGeometry(1,1,1),round=new T.SphereGeometry(1,16,10);
function mount(joint){
 const socket=new T.Group();socket.quaternion.copy(joint.getWorldQuaternion(new T.Quaternion()).invert());
 joint.add(socket);return socket;
}
function accessory(parent){
 const colors=new Map();
 function put(geo,color,x,y,z,w,h,d,rough=.82){
  const key=color+':'+rough;
  if(!colors.has(key))colors.set(key,new T.MeshStandardMaterial({color,roughness:rough}));
  const m=new T.Mesh(geo,colors.get(key));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
 }
 const bulb=(...args)=>put(round,...args),box=(...args)=>put(rect,...args);
 function cord(points,r,color){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return put(new T.TubeGeometry(curve,12,r,5,false),color,0,0,0,1,1,1);
 }
 return {put,bulb,box,cord};
}
function headwear(parent,id){
 const [, ,cap,trim,hat]=looks[id],{put,bulb,box,cord}=accessory(parent);
 const helmet=hat==='helmet';
 if(isWoman(id)){
  const base=id==='cautious'?'#693723':id==='impostor'?'#482120':'#2d1b18';
  const light=id==='cautious'?'#935837':'#583326';
  // Layered locks and a tied back section follow the head, with side wisps.
  const long=id==='cautious'||id==='impostor';
  if(hat==='hair'){
   bulb(base,0,.074,-.042,.102,.119,.105);
   for(const k of [-1,1])bulb(base,k*.067,.063,-.033,.044,.098,.096);
  }
  for(const k of [-1,1]){
   for(let j=0;j<6;j++){
    const u=j/5;
    const z=.046-.136*u;
    cord([[k*.056,.121,z*.73],[k*(.082+.008*u),.065,z],[k*(.083+.017*u),-.017,z-.014],
      [k*(.073+.024*u),long?-.115:-.047,z-.048],[k*(.098-.038*u),long?-.178+.025*Math.sin(j*1.39):-.066+.017*Math.cos(j*1.57),z-.034]],.019+u*.006,base);
   }
   for(let j=0;j<5;j++){
    const z=.057-j*.015;
    cord([[k*.061,.111,z],[k*.086,.048,z],[k*.091,-.031,z-.028],[k*.085,long?-.142:-.068,z-.049]],.0024,j%2?base:light);
   }
   if(hat==='hair')cord([[k*.005,.144,.031],[k*.042,.119,.088],[k*.067,.076,.069],[k*.082,.028,.029]],.021,base);
  }
  if(!long){
   bulb(base,0,.020,-.142,.058,.076,.067);
   cord([[0,.013,-.144],[.009,-.05,-.176],[.003,-.144,-.185],[.043,-.214,-.182]],.032,base);
   bulb(trim,0,-.026,-.162,.045,.012,.046);
  }else bulb(base,0,-.021,-.11,.11,.144,.058);
  if(hat==='hair')return;
 }
 if(hat==='phones'){
  cord([[-.095,0,0],[-.074,.16,0],[0,.203,0],[.074,.16,0],[.095,0,0]],.013,cap);
  for(const k of [-1,1])bulb(cap,k*.095,.018,-.015,.025,.055,.047,.35);
  return;
 }
 if(hat==='shades'||id==='car_team'){
  for(const k of [-1,1]){
   const lens=bulb('#111d25',k*.036,.046,.099,.039,.023,.010,.12);lens.rotation.y=k*.30;
   cord([[k*.072,.044,.086],[k*.081,.042,.066],[k*.09,.047,-.009]],.005,'#201c20');
  }
  box('#2d2b2d',0,.049,.107,.027,.006,.008);
 }
 const levels=hat==='knit'?[[.082,.066],[.09,.06],[.10,.07],[.102,.108],[.097,.117],[.094,.15],[.076,.18],[.04,.198],[0,.2]]:
  helmet?[[.107,.05],[.115,.055],[.117,.119],[.09,.167],[.062,.19],[0,.20]]:
  [[.09,.066],[.094,.068],[.095,.109],[.083,.145],[.04,.17],[0,.18]];
 const crown=new T.LatheGeometry(levels.map(a=>new T.Vector2(...a)),40);
 if(hat==='knit'){
  const p=crown.attributes.position;
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),z=p.getZ(j);
   p.setY(j,p.getY(j)+Math.sin(Math.atan2(x,z)*8)*.002);
  }
  crown.computeVertexNormals();
 }
 put(crown,cap,0,.012,-.005,.995,.985,1.24,helmet?.26:.85).rotation.x=-.105;
 if(hat==='knit'){
  const cuff=new T.CylinderGeometry(.105,.105,.045,144,1,true);
  const p=cuff.attributes.position;
  for(let i=0;i<p.count;i++)if(i%145%2===0){p.setX(i,p.getX(i)*1.039);p.setZ(i,p.getZ(i)*1.039)}
  cuff.computeVertexNormals();put(cuff,id==='cautious'?'#996536':'#30343d',0,.096,-.017,.962,1,1.24).rotation.x=-.105;
  const label=box(trim,.038,.10,.111,.026,.022,.004);label.rotation.y=.40;
 }else if(helmet){
  for(const k of [-1,0,1])cord([[k*.043,.103,.115],[k*.056,.166,.053],[k*.051,.185,-.04],[k*.04,.114,-.14]],.007,trim);
  for(const k of [-1,1])cord([[k*.099,.067,-.024],[k*.075,-.039,.023],[k*.035,-.071,.052]],.006,cap);
 }else{
  bulb(cap,0,.085,.109,.10,.008,.085).rotation.x=.10;
  bulb(cap,0,.19,-.025,.011,.009,.01);
  box(trim,0,.134,.106,.045,.018,.005).rotation.x=-.3;
 }
}
function outerwear(parent,id){
 const [cloth,,cap,trim]=looks[id],{box,bulb,cord}=accessory(parent);
 if(['sprinter','boss','car_team','cautious'].includes(id)){
  const hood=id==='cautious'?'#d0ae87':cloth;
  parent.add(foldedHood(id,hood));
  const full=isFull(id),offset=id==='cautious'?.046:0;
  for(const k of [-1,1]){
   const x=k*.062,top=.242+offset*.26,mid=full?.281:.259+offset,end=full?.312:.261+offset;
   bulb(trim,x,.149,top,.010,.010,.004,.44);
   cord([[x,.149,top],[x*.93,.118,top+.014],[x*1.13,.042,mid],[x*1.07,-.038,end],[x*1.21,-.085+k*.014,end+(full?.008:-.004)]],.0045,'#ddd5c1');
   box(trim,x*1.21,-.091+k*.014,end+(full?.008:-.004),.009,.022,.009,.4).rotation.z=k*.14;
  }
 }
 if(id==='scooter'||id==='scout'){
  bulb(cap,0,-.028,-.123,.164,.249,.109);
  box(cap,0,-.044,-.124,.285,.38,.155);
  box(trim,0,-.069,-.207,.25,.023,.01);
  for(const k of [-1,1])cord([[k*.133,-.156,-.112],[k*.123,.141,-.008],[k*.135,.174,.086],[k*.136,.013,.186],[k*.16,-.11,.105]],.021,cap);
 }

}
function suitMap(id){
 const [cloth,pants,,trim]=looks[id];
 const canvas=document.createElement('canvas');canvas.width=384;canvas.height=640;
 const g=canvas.getContext('2d'),y=h=>(1.8-h)*640/1.8;
 g.fillStyle=cloth;g.fillRect(0,0,384,640);
 g.fillStyle=pants;g.fillRect(0,y(.875),384,330);
 const seam=id==='cautious'?'#c49b68':'rgba(0,0,0,.43)';
 for(const x of [190,194]){g.fillStyle=seam;g.fillRect(x,y(1.45),1.5,y(.86)-y(1.45))}
 g.fillStyle='#ffffff24';g.fillRect(192,y(1.43),1,203);
 for(const h of [.9,1.24]){g.fillStyle='#0002';g.fillRect(0,y(h),384,2)}
 const px=g.getImageData(0,0,384,640);
 for(let i=0;i<px.data.length;i+=4){
  const v=i/4,x=v%384,b=v/384|0;
  const weave=.96+noise(x,b)*.12+Math.sin(x*2+b)*.046;
  const crease=Math.sin(.235*b+.07*x+Math.sin(.07*b-.10*x)*2);
  const m=weave*(1+(.054+Math.abs(x-192)*.0003)*crease);
  for(let j=i;j<i+3;j++)px.data[j]*=m;
 }
 g.putImageData(px,0,0);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
// A separate texture for each actor. The rest-pose front mask follows
// the skeleton as it turns. Only newly arrived drops change the texture.
function clothFilm(){
 const c=document.createElement('canvas');c.width=384;c.height=640;
 const g=c.getContext('2d'),mask=new T.CanvasTexture(c);
 mask.generateMipmaps=false;mask.minFilter=T.LinearFilter;
 const ink={mask,texture:{value:mask},color:col('#37d8ff'),strength:{value:0},glow:{value:0}};
 let list,count=0;
 ink.apply=(color,amount,level,hits,ms=Infinity)=>{
  ink.strength.value=0;
  if(!color||!hits?.length)return;
  if(list!==hits||count&&hits[count-1].hitMs>ms){
   list=hits;count=0;g.clearRect(0,0,c.width,c.height);
  }
  const before=count;
  for(;count<hits.length&&hits[count].hitMs<=ms;count++){
   const m=hits[count],x=m.u*c.width,y=m.v*c.height;
   const r=Math.min(m.face?16:34,3+260*m.w);
   g.save();g.translate(x,y);
   if(m.powder){
    const cloud=g.createRadialGradient(0,0,0,0,0,r*1.45);
    cloud.addColorStop(0,'#ffffffc0');cloud.addColorStop(1,'#ffffff00');
    g.fillStyle=cloud;g.fillRect(-r*1.5,-r*1.5,3*r,3*r);
   }else{
    g.fillStyle='white';g.beginPath();g.ellipse(0,0,r,r*.69,m.phi,0,Math.PI*2);g.fill();
    if(!m.face&&m.id%3===0){
     g.lineCap='round';g.lineWidth=r*.28;g.strokeStyle='white';
     g.beginPath();g.moveTo(0,0);g.lineTo(2,r*(1+m.phi*.54));g.stroke();
    }
   }
   g.restore();
  }
  if(before!==count)mask.needsUpdate=true;
  ink.color.set(color);ink.glow.value=fluorescent(color)?.46:0;ink.strength.value=count?amount:0;
 };
 return ink;
}
function paintable(mat,shared){
 mat.userData.ink=shared;
 mat.onBeforeCompile=s=>{
  s.uniforms.inkMask=shared.texture;s.uniforms.inkTone={value:shared.color};s.uniforms.inkLoad=shared.strength;s.uniforms.inkGlow=shared.glow;
  s.vertexShader='varying vec2 vCloth; varying float vFront;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCloth=vec2(position.x/1.22+.5,position.y/1.8);vFront=smoothstep(.0,.036,position.z)*smoothstep(-.22,.20,normal.z);');
  s.fragmentShader='uniform sampler2D inkMask; uniform vec3 inkTone; uniform float inkLoad; uniform float inkGlow; varying vec2 vCloth; varying float vFront;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float wetInk=texture2D(inkMask,vCloth).a*inkLoad*vFront;
  diffuseColor.rgb=mix(diffuseColor.rgb,inkTone,wetInk);`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=inkTone*inkGlow*wetInk;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.21,wetInk);');
 };
 mat.customProgramCacheKey=()=> 'fabric-v3';
}

export function dress(source,id){
 const [cloth,pants,cap,trim,hat,build,skin]=looks[id];
 const rig=createElevatorRig(source,cloth),{root,bone}=rig;
 const ink=clothFilm();
 const textile=suitMap(id);
 root.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material,name=m.name;
  if(/necktie|lapel|buttons|Eye/i.test(name)||(/Hair highlights/.test(name)&&hat!=='phones')){o.visible=false;return}
  if(/Hair/.test(name)&&hat!=='phones'){
   // Fit the original hairline to the cap, retaining short sideburns.
   o.geometry=o.geometry.clone();const a=o.geometry.attributes.position;
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    a.setXYZ(i,x*1.025,hat==='hair'?y:Math.min(y,1.696),z*.958);
   }
   o.geometry.computeVertexNormals();m.color.set('#352320');
  }else if(/wool|cotton/i.test(name)){
   const geom=o.geometry=o.geometry.clone(),a=geom.attributes.position;
   const uv=new Float32Array(a.count*2);
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    uv[2*i]=.5+x/1.2;uv[2*i+1]=y/1.8;
    // Grade each garment panel around its own bone instead of widening the
    // skeleton globally. Cuffs, shoe openings, and the neck seam stay fitted.
    const u=Math.abs(x),side=Math.sign(x),full=+isFull(id),woman=+isWoman(id);
    const band=(center,width)=>Math.exp(-(((y-center)/width)**2));
    const torso=1-Math.min(1,Math.max(0,(u-.165)/.074));
    const waist=band(1.05,.21),bust=band(1.27,.112),hips=band(.83,.163);
    const round=band(1.045,.251),crease=Math.sin(68*y+12*x)*.010;
    const leg=band(.667,.247),thigh=Math.min(1,Math.max(0,(.86-y)/.14));
    const profile=woman*(.139*hips-.124*waist-.041*bust)+full*(.43*round+.151*hips+.082*bust);
    const scale=1+((build-1)*.48+profile+crease)*torso*(1-thigh);
    const sleeve=full*(1-torso)*band(1.20,.14);
    const forward=Math.max(0,Math.min(1,(z+.03)*6));
    const extra=torso*(full*(.108*round+.05*hips)+woman*(.056*bust-.022*waist))*forward;
    const volume=(.29*full+.085*woman)*leg*thigh;
    a.setXYZ(i,x*scale+(x-side*.105)*volume+side*sleeve*.027,
      y,z*(1+volume+full*torso*(.22*round+.18*hips)+crease+sleeve*.26)+extra);
   }
   geom.setAttribute('uv',new T.BufferAttribute(uv,2));geom.computeVertexNormals();
   m.map=textile;m.color.set(0xffffff);m.roughness=.91;m.side=T.DoubleSide;
   paintable(m,ink);
  }else if(/Skin/.test(name)){
   shapeSkin(o,id,skin);
   paintable(m,ink);
  }else if(/Hands/.test(name)){m.color.set(['partner','passer','cautious'].includes(id)?skin:'#292931');paintable(m,ink)}
  else if(/outsole/i.test(name))m.color.set('#c4bcaa');
  else if(/calfskin/.test(name)){m.color.set(pants);m.roughness=.74;}
 });
 const head=mount(bone.Head),emote=features(head,id);
 rig.face=head;headwear(head,id);
 const jacket=mount(bone.Chest);
 outerwear(jacket,id);
 const hood=jacket.getObjectByName('Folded hood');
 const bag=id==='scooter'||id==='scout';
 const move=rig.pose;
 rig.pose=p=>{
  // Compress soft material between the shoulder blades and the ground.
  // Recompute from rest every frame, including a seek back to walking.
  const pressure=p.rest||0;
  if(hood)hood.scale.z=1-.15*pressure;
  if(bag)jacket.scale.z=1-.25*pressure;
  move(p);emote(p);
 };
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 rig.paint=ink.apply;
 return rig;
}
