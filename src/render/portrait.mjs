import {isWoman,isFull} from '../game/cast.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {noise} from './realism.mjs';
import {smooth} from '../animation/stride.mjs';

// Jaw width, cheek volume, nose projection, chin height, iris and eyebrows.
// All dimensions use the original face's rest space (metres).
const faces={
 varsity:[1.21,.006,.001,-.004,'#563720','#23181a'],
 beret:[.95,.005,.002,.002,'#465c70','#301f22'],
 ranger:[1.18,.009,.003,-.001,'#47342a','#372427'],
 wrap:[1.04,.012,-.002,.004,'#422414','#28191b'],
 retro:[.97,.001,.012,.006,'#507976','#827971'],
 courier:[.91,.007,-.003,.004,'#77502c','#362322'],
 rally:[1.22,.002,.005,-.003,'#375552','#562e24'],
 officer:[1.07,.003,.006,.003,'#6d5732','#412924'],
 deputy:[1.15,.006,.004,.005,'#412a1e','#21171b'],
 cruiser:[1.32,.015,.006,-.002,'#7a9167','#904426'],
 runner:[.89,.004,.003,.001,'#291710','#201518'],
 duo:[1.06,.003,.004,.004,'#593325','#231a21'],
 dj:[.95,.003,.005,.006,'#3f281e','#180f18'],
 patrol:[1.13,.001,.009,.003,'#426782','#382921'],
 sprinter:[1.09,.002,.009,-.002,'#8d6630','#392319'],
 car_team:[1.16,.005,.005,.004,'#764c36','#2a1811'],
 cautious:[.82,.007,-.004,.006,'#697157','#74462f'],
 motorbike:[1.04,.003,.008,.001,'#4e3126','#221e1c'],
 scooter:[.90,.004,.001,.006,'#563528','#39221b'],
 impostor:[1.18,.009,-.006,.006,'#6f4b39','#302017'],
 scout:[1.28,.011,.007,-.005,'#513524','#291c19'],
 boss:[1.24,.007,.012,-.005,'#634634','#30221f'],
 partner:[.88,.006,-.002,.004,'#775035','#271b16'],
 passer:[.86,.005,.001,.003,'#678179','#48271b']
};
export {isWoman,isFull} from '../game/cast.mjs';
const beard=new Set(['ranger','retro','sprinter','car_team','boss','scout','duo','dj','cruiser']);
const bell=x=>Math.exp(-x*x);

// Width across one eye, canthal tilt, brow arch, lip span, lip fullness,
// brow thickness, temple width. Measurements use head-local millimetres.
const profiles={
 cautious:[35,1.9,4.9,52,1.05,4.6,.98],beret:[33,2.4,3.6,54,1.10,4.2,.95],
 varsity:[34,.4,2.7,59,1.34,6.2,1.04],ranger:[32,-1,3.7,57,.93,6.4,1.05],
 wrap:[36,2.7,5.3,60,1.4,5.3,1.03],retro:[31,-1.2,4,51,.78,5.6,.95],
 courier:[34,2.9,3.1,51,1.05,4.8,.97],rally:[32,.6,2.6,57,.86,6.3,1.05],
 officer:[32,.5,2.3,52,.93,6.1,1.01],deputy:[34,-.3,4.2,59,1.22,6.4,1.04],
 cruiser:[31,-1.3,3.6,56,1.03,6.5,1.05],runner:[36,2.2,5.4,56,1.28,4.7,.99],
 duo:[33,1.3,2.6,58,1.11,5.9,1.01],dj:[35,1.6,3.1,56,1.32,5.8,.98],
 patrol:[32,-.5,2.8,54,.88,5.6,1.02],sprinter:[32,-.2,3.6,56,.98,6.6,1.01],
 car_team:[34,.6,3.1,58,1.18,6.1,1.04],motorbike:[33,1,3.5,54,.96,5.6,.98],
 scooter:[35,1.8,4.6,53,1.12,4.3,.96],impostor:[34,1.6,4.5,57,1.08,5,1.03],
 scout:[31,-1.1,3,58,.94,6,1.03],boss:[32,-.4,2.8,57,1.02,6.8,1.04],
 partner:[35,2.2,4.8,55,1.16,4.8,.98],passer:[34,1.2,3.8,52,1.15,4.4,.96]
};
// White edges keep the neck and back of the skull free of pigment.
function complexion(f){
 const c=document.createElement('canvas');c.width=512;c.height=512;
 const g=c.getContext('2d');
 g.fillStyle='#fff';g.fillRect(0,0,512,512);
 g.translate(256,256);g.scale(2.45,-2.45);g.translate(0,-14);
 const wash=(x,y,w,h,tone)=>{
  g.save();g.translate(x,y);g.scale(w,h);
  const gradient=g.createRadialGradient(0,0,.02,0,0,1);
  gradient.addColorStop(0,tone);gradient.addColorStop(1,'#ffffff00');
  g.fillStyle=gradient;g.fillRect(-1,-1,2,2);g.restore();
 };
 for(const k of [-1,1]){
  wash(k*46,15,29,21,f.woman?'#cf5e4d34':'#ac4c3628');
  wash(k*32,48,29,17,'#602e2050');
  wash(k*31,37,22,8,f.mature?'#59332732':'#58344119');
  wash(k*9.5,-4.4,4.8,2.1,'#30090ccb');
  wash(k*15,0,4.7,6,'#8443334d');
  wash(k*11,16,8,20,'#72362728');
  wash(k*34,58,25,8,'#642e2330');
  wash(k*60,-8,17,30,'#8b46331e');
  wash(k*20,-14,6,13,f.mature?'#743a302b':'#81342713');
  wash(k*57,46,9,11,f.mature?'#613b322a':'#753f3314');
  if(f.mature)for(let line=0;line<3;line++){
   g.lineWidth=.44;g.strokeStyle='#552d2526';g.beginPath();g.moveTo(k*52,44-line*1.2);
   g.quadraticCurveTo(k*56,45-2*line,k*60,46-4*line);g.stroke();
  }
 }
 wash(0,-45,20,4,'#56271c34');wash(0,-6,14,6,'#80342532');
 g.lineCap='round';
 for(let j=0;j<(f.bearded?14500:5800);j++){
  const x=noise(j,3)*172-86,y=noise(j,6)*163-72,t=Math.abs(x);
  const jaw=y< -51+.018*sq(t-7)+(f.bearded?8:0)&&y< -3;
  const upper=y< -10-.009*t*t&&y> -20-.005*t*t&&t<(f.bearded||f.silver?28:21);
  if(f.stubble&&(jaw||upper)&&t<74&&noise(j,4)>.14){
   const gray=f.silver&&upper,long=gray||f.bearded;
   g.strokeStyle=gray?(noise(j,23)<.56?'#f9f6eac2':'#c6beadbf'):
    noise(j,23)<.88?'#2417195e':'#f6c49e51';
   g.lineWidth=long?.65:.38;
   g.beginPath();g.moveTo(x,y);
   g.lineTo(x+Math.sign(x)*(upper&&long?3:.34)+.42*noise(j,14),y-(long?2:1)*(.85+.88*noise(j,8)));g.stroke();
  }else{
   g.fillStyle='#874a3720';g.fillRect(x,y,.39,.43);
  }
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const sq=x=>x*x;
const headY=1.56028,headZ=.04952;
const blend=(a,b,t)=>a+(b-a)*t;
export const orbitalDepth=(x,y)=>98.6-9.2*(x/51)**2-5.5*(x/64)**6+
 3.6*bell((y-67)/10)-2.9*bell((y-45)/12);
export const lipDepth=x=>97.5-5.5*(x/28)**2;
export function faceProfile(id){
 const [eye,tilt,arch,span,fullness,thickness,width]=profiles[id];
 const [jaw,volume,bridge,chin,iris,hair]=faces[id];
 return {eye,tilt,arch,span,fullness,thickness,width,jaw,volume,bridge,chin,iris,hair,
  bearded:id==='cruiser'||id==='ranger',silver:id==='retro',woman:isWoman(id),heavy:isFull(id),stubble:beard.has(id),mature:id==='retro'||id==='ranger'||id==='boss'};
}
// Bind small moving details to this actor's actual forehead and cheeks.
// These regions move rigidly with Head except for jaw and smile offsets.
// Bucket projected triangles once, including their full range of movement.
// Queries stay in local millimetres and never raycast the posed body.
function skinSurface(g,drop,smile){
 const a=g.attributes.position,index=g.index.array;
 const cells=new Map(),bin=x=>Math.floor(x/8);
 const vertices=[];
 function vertex(i){
  if(vertices[i])return vertices[i];
  const x=1000*a.getX(i),y=1000*(a.getY(i)-headY),z=1000*(a.getZ(i)-headZ);
  const dx=1000*(smile?.getX(i)||0),dy=1000*(smile?.getY(i)||0),dz=1000*(smile?.getZ(i)||0);
  const down=1000*(drop?.getY(i)||0),back=1000*(drop?.getZ(i)||0);
  return vertices[i]={x,y,z,dx,dy,dz,down,back};
 }
 for(let i=0;i<index.length;i+=3){
  const l=index[i],m=index[i+1],n=index[i+2];
  if(Math.max(a.getZ(l),a.getZ(m),a.getZ(n))<headZ+.05)continue;
  const tri=[vertex(l),vertex(m),vertex(n)];
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const v of tri){
   x0=Math.min(x0,v.x,v.x+v.dx);x1=Math.max(x1,v.x,v.x+v.dx);
   y0=Math.min(y0,v.y+v.down);y1=Math.max(y1,v.y+v.dy);
  }
  if(y1< -70||y0>84||y0>0&&y1<29)continue;
  for(let row=bin(y0);row<=bin(y1);row++)for(let col=bin(x0);col<=bin(x1);col++){
   const key=row*64+col;
   if(!cells.has(key))cells.set(key,[]);
   cells.get(key).push(tri);
  }
 }
 return (x,y,{open,grin},fallback)=>{
  let z=-Infinity;
  const cell=cells.get(bin(y)*64+bin(x));
  if(cell)for(const [a,b,c] of cell){
   const ax=a.x+grin*a.dx,ay=a.y+grin*a.dy+open*a.down;
   const ux=b.x+grin*b.dx-ax,uy=b.y+grin*b.dy+open*b.down-ay;
   const vx=c.x+grin*c.dx-ax,vy=c.y+grin*c.dy+open*c.down-ay;
   const d=ux*vy-uy*vx;
   if(d<1e-8)continue;
   const u=((x-ax)*vy-(y-ay)*vx)/d,v=((y-ay)*ux-(x-ax)*uy)/d;
   if(u<0||v<0||u+v>1)continue;
   const az=a.z+grin*a.dz+open*a.back;
   z=Math.max(z,az+(b.z+grin*b.dz+open*b.back-az)*u+(c.z+grin*c.dz+open*c.back-az)*v);
  }
  return Number.isFinite(z)?z:fallback;
 };
}
// The old mesh had a separate painted lip line, fixed smile creases and
// a beard projection that wrapped around the neck. Use the surface itself
// for pigmentation, and reserve the moving edges for the expression rig.
export function shapeSkin(o,id,skin){
 const f=faceProfile(id),g=o.geometry=o.geometry.clone();
 const {position:a,color:c,skinIndex:indices,skinWeight:weights}=g.attributes;
 const tint=new T.Color(skin),base=new T.Color('#b58466'),hair=new T.Color(f.hair);
 const skull=o.skeleton.bones.findIndex(b=>b.name==='Head');
 // Keep the rest of the shared body intact. Replace only the face's baked
 // offsets with a jaw hinge and a smile that use the same lip coordinates.
 const uv=new T.BufferAttribute(new Float32Array(a.count*2),2);
 const shapes=g.morphAttributes.position??[];
 for(const shape of shapes)shape.array.fill(0);
 for(const normal of g.morphAttributes.normal??[])normal.array.fill(0);
 const drop=shapes[o.morphTargetDictionary?.Fear],smile=shapes[o.morphTargetDictionary?.Relief];
 for(let i=0;i<a.count;i++){
  const x0=a.getX(i)*1000,y0=(a.getY(i)-headY)*1000,z0=(a.getZ(i)-headZ)*1000;
  const front=smooth((z0-3)/44),abs=Math.abs(x0);
  const cheek=bell((abs-46)/24)*bell((y0-18)/22)*front;
  const cheekHollow=bell((abs-56)/20)*bell((y0+12)/21)*front;
  const chin=bell((y0+61)/18)*bell(x0/29)*front;
  const angle=bell((y0+47)/26)*smooth((abs-30)/33)*smooth((z0+6)/48);
  const jaw=bell((y0+41)/36)*smooth((z0+17)/56)*smooth((abs-17)/27);
  const neck=smooth((-y0-52)/35)*(1-smooth((-y0-104)/51));
  // Keep the original mouth seam inside the narrowest moving lip span.
  // Its old corners otherwise show through the cheeks during a shout.
  const seam=smooth((z0-55)/20)*bell((y0+31)/8)*(1-smooth((abs-21)/17));
  const x=x0*(1-.39*seam+(f.width-1)*bell((y0-29)/83)+(f.jaw-1)*.58*jaw-.037*angle+
    (f.heavy?.054:0)*bell((y0+5)/56)-neck*(f.woman?.21:.11)-.085*bell((y0+123)/19));
  const u=Math.abs(x),y=y0+chin*f.chin*800;
  const orbital=bell((u-32)/24)*bell((y-47)/15)*front;
  const nose=bell(x/(f.heavy?14.8:f.woman?11.2:13))*bell((y-7)/20)*front;
  const bridge=bell(x/9.4)*bell((y-25)/22)*front;
  const tip=bell(x/8.4)*bell((y-4.8)/6)*front;
  const wing=bell((u-12)/6)*bell(y/7)*front;
  const nostril=bell((u-9)/4.4)*bell((y+4.7)/2.5)*front;
  const philtrum=bell(x/3.5)*bell((y+13)/6)*front;
  // Soften the protruding dental arch, bring out the cheek planes and
  // keep the bridge and nasal wings distinct under a profile light.
  let z=z0+(.53*f.volume*1000+1)*cheek-(f.heavy?1.7:3.6)*cheekHollow+
   (f.bridge*525+2.7)*nose+2.2*tip+(3.7+f.bridge*230)*bridge+
   (f.heavy?3.3:2.7)*wing-2.1*nostril-1.2*philtrum+3.7*chin;
  const mask=smooth((u-6)/8)*(1-smooth((u-53)/14))*smooth((y-20)/15)*
   (1-smooth((y-74)/13))*smooth((z0-27)/28);
  // Recess the original socket lining behind the movable lids.
  const socket=orbitalDepth(u,y);
  const lining=Math.min(0,z0-socket+1.5);
  z=blend(z,socket+.17*lining,mask);
  const zone=(1-smooth((u-27)/13))*smooth((y+65)/17)*(1-smooth((y+17)/11))*smooth((z0-32)/28);
  // The source mesh has a closed oral cavity behind the old lips.
  // Flattening both sides to exactly the same depth lets the back wall
  // win the depth test on alternate pixels. Keep the original depth
  // order, with less relief on the surface just under the moving lips.
  const crest=95.5+11*bell((y+23)/11)+6.6*bell((y+38)/7)-.007*x*x;
  const offset=z0-crest;
  z=blend(z,lipDepth(x)+Math.min(0,offset)*.38+Math.max(0,offset)*.064,zone);
  // Roll the chin into the lower lip. Keep the centre of the moving
  // mouth unobstructed when the jaw drops.
  z+=front*(1.38*bell((y+61)/8)-1.28*bell((y+48)/6))*bell(u/21);
  const lower=smooth((-y-23)/24)*smooth((z0-6)/60);
  const corner=bell((u-26)/17)*bell((y+30)/17)*front;
  if(drop)drop.setXYZ(i,0,-.0135*lower,-.0038*lower);
  if(smile)smile.setXYZ(i,Math.sign(x)*.002*corner,.0055*corner+.0025*cheek,-.001*corner);
  a.setXYZ(i,x*.001,headY+y*.001,headZ+z*.001);
  // A jaw is part of the skull. Blending it into the neck made the chin
  // stretch sideways at a shoulder check. Only blend below the mandible.
  // Include the underside of the chin as well. The partial neck blend
  // used to drag one side beyond the strap when looking over a shoulder.
  const solid=front*smooth((y+102)/22);
  if(skull>=0&&solid>0){
   let h=-1;
   for(let j=0;j<4;j++)if(indices.getComponent(i,j)===skull)h=j;
   if(h>=0)for(let j=0;j<4;j++)weights.setComponent(i,j,blend(weights.getComponent(i,j),+(j===h),solid));
  }
  // Unwrap the visible half of the face once. Keep an empty margin
  // around the projected features at both ears and below the chin.
  const side=1-smooth((z0-6)/42);
  const arc=x+Math.sign(x)*side*32;
  uv.setXY(i,Math.min(1,Math.max(0,.5+arc*2.45/512)),z0<0||y< -85?0:Math.min(1,Math.max(0,.5+(y-14)*2.45/512)));
  const grain=noise(i,13)-.5;
  // Diffuse shadow where the jaw turns underneath the chin.
  const underChin=bell((y+72)/14)*smooth((z0-24)/32);
  const ear=smooth((u-75)/12)*bell((y-23)/19)*bell((z0-6)/15);
  const temple=bell((u-69)/15)*bell((y-54)/26)*front;
  const ao=(1-.30*ear)*(1-.13*temple)*(1-.23*orbital)*(1-.56*nostril)*(1-.072*philtrum)*
   (1-.13*bell((y+48)/4.8)*bell(u/24)*front)*(1-.08*cheekHollow)*(1-.18*underChin);
  const warmth=cheek*.074+wing*.055+nose*.052+ear*.11;
  const jawline=-48+.021*(Math.min(u,59)-10)**2+(f.bearded?9:0);
  const hairline=smooth((jawline-y)/(f.bearded?12:21))*smooth((-y+4)/19);
  const philtrumHair=bell((y+16+.007*u*u)/6)*bell((u-6)/20);
  const beard=f.stubble?smooth((z0+12)/59)*smooth((y+82)/14)*
   Math.max(hairline,(f.bearded||f.silver?1:.63)*philtrumHair)*((f.bearded?.88:.46)+grain*.12):0;
  const colorScale=(v,b)=>blend(1,v/b,.36)*ao*(1+grain*.026);
  c.setXYZ(i,
   blend(tint.r*colorScale(c.getX(i),base.r)*(1+warmth),hair.r,beard),
   blend(tint.g*colorScale(c.getY(i),base.g)*(1-warmth*.52),hair.g,beard),
   blend(tint.b*colorScale(c.getZ(i),base.b)*(1-warmth*.4),hair.b,beard));
 }
 g.setAttribute('uv',uv);g.computeVertexNormals();o.material.map=complexion(f);o.material.roughness=.77;
 const apply=({open,grin})=>{
  const m=o.morphTargetDictionary,v=o.morphTargetInfluences;
  if(!m||!v)return;
  for(const key of ['Blink','Effort','Pain'])if(m[key]!=null)v[m[key]]=0;
  if(m.Fear!=null)v[m.Fear]=open;
  if(m.Relief!=null)v[m.Relief]=grin;
 };
 return {apply,surface:skinSurface(g,drop,smile)};
}
