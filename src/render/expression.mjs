import * as T from '../../vendor/three/three.module.min.js';
import {faceProfile,orbitalDepth,lipDepth} from './portrait.mjs';
import {smooth} from '../animation/stride.mjs';
import {noise} from './realism.mjs';

const sat=x=>Math.min(1,Math.max(0,x||0));
const color=c=>new T.Color(c);
const mix=(a,b,t)=>a+(b-a)*t;
const gauss=x=>Math.exp(-x*x);

// Dynamic strips share their boundaries. All points are in millimetres
// relative to Head, including the corners which stay put through a blink.
function strip(parent,name,n,colors,texture=null){
 const rows=colors.length,count=(n+1)*rows;
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(count*3),3);
 const uv=new T.BufferAttribute(new Float32Array(count*2),2);
 const rgb=new T.BufferAttribute(new Float32Array(count*3),3),index=[];
 for(let i=0;i<=n;i++)for(let j=0;j<rows;j++){
  const at=i*rows+j,c=colors[j];
  rgb.setXYZ(at,c.r,c.g,c.b);
  if(i&&j)index.push(at-rows-1,at-1,at,at-rows-1,at,at-rows);
 }
 p.setUsage(T.DynamicDrawUsage);uv.setUsage(T.DynamicDrawUsage);
 g.setIndex(index);g.setAttribute('position',p);g.setAttribute('color',rgb);
 if(texture)g.setAttribute('uv',uv);
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:texture?.32:.78,map:texture});
 const mesh=new T.Mesh(g,m);mesh.name=name;mesh.frustumCulled=false;parent.add(mesh);
 return {
  point(i,j,x,y,z,u=0,v=0){
   const k=i*rows+j;
   p.setXYZ(k,.001*x,.001*y,.001*z);
   if(texture)uv.setXY(k,u,v);
  },
  finish(){
   p.needsUpdate=true;if(texture)uv.needsUpdate=true;
   g.computeVertexNormals();
  }
 };
}

function irisMap(iris){
 const c=document.createElement('canvas');c.width=256;c.height=128;
 const g=c.getContext('2d');
 g.fillStyle='#dfd5c8';g.fillRect(0,0,256,128);
 const disc=(x,y,r,fill)=>{
  g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
 };
 disc(128,64,31,'#302728');
 disc(128,64,28,iris);
 for(let i=0;i<83;i++){
  const t=2.4*i,r=16+9*noise(i,41),s=Math.sin(t),q=Math.cos(t);
  g.strokeStyle=s>0?'#ffd68b6b':'#17162988';g.lineWidth=1.2;
  g.beginPath();g.moveTo(128+14*q,64+14*s);g.lineTo(128+r*q,64+r*s);g.stroke();
 }
 disc(128,64,15,'#17151b');
 disc(119,54,5.6,'#fffef6');disc(137,73,2.7,'#c7dae4');
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
function eye(parent,k,profile,skin,texture,surface){
 const n=24,shade=s=>skin.clone().multiplyScalar(s),hair=color(profile.hair);
 const ink=hair.clone().multiplyScalar(.45),brow=hair.clone().lerp(skin,.12);
 const white=color('#f5ede3');
 const globe=strip(parent,'Eye opening',n,[color('#bc9991'),white,white,color('#d5c2b9'),color('#867170')],texture);
 const upper=strip(parent,'Upper lid',n,[ink,ink,shade(.68),shade(.78),shade(.61),shade(.71),shade(.81)]);
 const lower=strip(parent,'Lower lid',n,[shade(.82),shade(.84),shade(.83),shade(.74),shade(.56)]);
 const arch=strip(parent,'Eyebrow',n,[brow,hair,hair,brow.clone().lerp(skin,.18)]);
 const {eye:width,tilt,thickness,arch:height,woman,mature}=profile;
 return e=>{
  const {open,grin,blink,anger,surprise,lift,glanceX,glanceY}=e;
  const awake=(1-blink)*(1-.32*anger-.21*grin+.27*surprise+.075*open);
  const radius=woman?7.45:7.1;
  const irisX=k*32+glanceX,irisY=45.1+glanceY;
  for(let i=0;i<=n;i++){
   const u=i/n,t=u*2-1,arc=Math.max(.0001,Math.sin(Math.PI*u))**.76;
   const x=k*(32+width*.5*t),base=44+tilt*t+glanceY*.15;
   const squint=arc*(.98*grin+.68*anger)*(1-blink);
   const inner=anger*(1-u)**2*2;
   const fold=base-(1.45+1.22*blink)*arc+.92*grin*arc;
   const top=fold+awake*arc*(woman?8.45:7.75)*(1-.14*t)-inner;
   const bottom=fold-awake*arc*(woman?2.55:2.35)-inner+squint;
   const ridge=.56+(1.28-.44*blink)*arc;
   const z=y=>orbitalDepth(x,y)+ridge;
   for(let j=0;j<=4;j++){
    const v=j*.25,y=mix(bottom,top,v);
    globe.point(i,j,x,y,z(y)+.58*arc*awake*Math.sin(Math.PI*v),
      .5+(x-irisX)*30/(256*radius),.5+(y-irisY)*30/(128*radius));
   }
   const lash=(woman?1.42:1.01)*arc*(1+.25*t)+.055;
   // The eye socket has a second wall. Clamp the join to the eyelid
   // envelope instead of snapping back to the lining during a blink.
   const edge=y=>{
    const socket=orbitalDepth(x,y);
    return Math.max(socket-.45,surface(x,y,e,socket))-.38;
   };
   const high=(j,dy,lift)=>upper.point(i,j,x,top+dy,j===6?edge(top+dy):orbitalDepth(x,top+dy)+lift);
   high(0,-.12*arc,ridge+.16);high(1,lash,ridge+.22);
   high(2,lash+.43*arc,ridge+.06);
   high(3,(2.9+blink*3)*arc,ridge*.77);
   high(4,(4.35+blink*4.1)*arc,ridge*.53);
   high(5,(5.02+blink*4.3)*arc,ridge*.47);
   high(6,(9.7+blink*5.4)*arc);
   const low=(j,dy,lift)=>lower.point(i,j,x,bottom-dy,j===0?edge(bottom-dy):orbitalDepth(x,bottom-dy)+lift);
   low(0,(mature?8.2:7.2)*arc);low(1,3.9*arc,ridge*.42);
   low(2,1.7*arc,ridge*.73);low(3,.67*arc,ridge+.02);low(4,0,ridge+.1);
   // Pivot about the brow's own centre, never about the centre of the head.
   const bx=k*(11.2+46.2*u-2.15*anger*(1-u));
   const by=62.2+height*Math.sin(Math.PI*u)-2.8*u+lift+
    anger*(10.5*u-5.8)+grin*(k*1.9-1.1*t)+surprise*(2.1-2*u);
   const weight=.14+1.28*thickness*(1-.69*u)*smooth(u*5.6)*smooth((1-u)*4);
   for(let j=0;j<4;j++){
    const y=by+weight*(j/3-.5);
    const skinZ=surface(bx,y,e,orbitalDepth(bx,y));
    const roll=(j===1||j===2?.57:.15)*smooth(8*u)*smooth(6*(1-u));
    arch.point(i,j,bx,y,skinZ+.16+roll);
   }
  }
  for(const part of [globe,upper,lower,arch])part.finish();
 };
}

function lips(parent,f,skin,surface){
 const n=32,lip=skin.clone().lerp(color(f.woman?'#9c4345':'#824239'),f.woman?.51:.34);
 const shade=v=>lip.clone().multiplyScalar(v);
 const upper=strip(parent,'Upper lip',n,[shade(.35),shade(.67),shade(.87),skin.clone().multiplyScalar(.88)]);
 const lower=strip(parent,'Lower lip',n,[skin.clone().multiplyScalar(.88),shade(.91),shade(1.25),shade(.66)]);
 const cavity=strip(parent,'Mouth opening',n,['#411c24','#883f46','#682b36','#28151b','#21131a','#35191a'].map(color));
 const enamel=strip(parent,'Upper teeth',n,['#c0aa94','#ede0c8','#ccb7a1'].map(color));
 return pose=>{
  const {open,grin,smirk,anger}=pose;
  const half=f.span*.5+3.2*grin+2.15*anger-(3.2+3.6*open)*open*(1-.78*anger);
  const tongue=smooth((open-.22)/.5);
  const levels=[0,.10*tongue,.23*tongue,.34*tongue,.73,1];
  for(let j=0;j<=n;j++){
   const t=j*2/n-1,u=Math.abs(t),x=t*half;
   const arc=Math.max(0,1-u*u)**.69;
   const mouth=Math.max(0,1-u**2.36)**.72;
   // A raised voice still has one continuous corner on either side.
   const corner=1.1-7.75*open+(6.4*grin-3.25*anger)*(1-.52*open);
   const line=-30.6+corner*t*t-(.56+.4*open)*gauss(t/.24)+1.65*smirk*t;
   const seal=1-.73*grin*(1-smooth(open/.25));
   const gap=(.82*arc+open*(22.7-3.6*anger-2.6*grin)*mouth)*seal;
   const roof=line+open*(2.6+1.1*anger)*arc+1.5*open*gauss((u-.55)/.33)*arc,bottom=roof-gap;
   const bow=arc*(4.2+1.62*gauss((u-.27)/.18)-.62*u)*f.fullness*(1-.2*open);
   const pad=arc*5.8*f.fullness*(1-.18*grin);
   // Curl both lips, the mouth lining and teeth together into the cheek.
   // Only the outside of the mouth follows the surface. The centre spans
   // the original mesh's inset mouth and must never dip into that seam.
   const depthAt=y=>surface(x,y,pose,lipDepth(x));
   const tuck=smooth((u-.48)/.52);
   const centre=lipDepth(x)+1.25+1.02*arc;
   const base=tuck?mix(centre,depthAt(line)-.32+1.9*arc,tuck):centre;
   const depth=base+.84*arc;
   const retreat=open*3.7*arc*(1-tuck);
   const jaw=depth-retreat;
   const chin=bottom-1.38*pad;
   upper.point(j,0,x,roof-.1*arc,depth+.15*arc);
   upper.point(j,1,x,roof+bow*.29,depth+1.86*arc);
   upper.point(j,2,x,roof+bow*.77,depth+1.25*arc);
   const crest=roof+bow*1.42;
   upper.point(j,3,x,crest,Math.min(base-3.5*arc,depthAt(crest)-.32));
   lower.point(j,0,x,chin,Math.min(base-4.5*arc-retreat,depthAt(chin)-.32));
   lower.point(j,1,x,bottom-pad*.62,jaw+1.66*arc);
   lower.point(j,2,x,bottom-pad*.34,jaw+1.92*arc);
   lower.point(j,3,x,bottom+.12*arc,jaw+.21*arc);
   // Restrict teeth and tongue to the moving aperture. They close with
   // the lips and never become separate floating pieces in profile.
   for(const [r,v] of levels.entries())
    cavity.point(j,r,x,mix(bottom,roof,v),base+.38*arc-(1-v)*retreat);
   // The lower edge of the incisors stays flatter than the lip line.
   // Shorten the lateral teeth progressively towards the mouth corners.
   const incisors=Math.max(0,(4.1+1.6*anger+.6*grin)*arc**1.45-.82*gauss(t/.22));
   const show=Math.min(incisors,gap*(.41+.25*anger))*
    smooth((open-.08-.065*grin)/.15)*smooth((.89-u)/.27);
   for(let r=0;r<=2;r++)enamel.point(j,r,x,roof-show*(1-r/2),base+.75*arc);
  }
  for(const part of [cavity,enamel,upper,lower])part.finish();
 };
}
export function features(parent,id,complexion,jaw){
 const profile=faceProfile(id),skin=color(complexion),iris=irisMap(profile.iris);
 const surface=jaw?.surface??((x,y,pose,fallback)=>fallback);
 const paint=[eye(parent,-1,profile,skin,iris,surface),eye(parent,1,profile,skin,iris,surface),lips(parent,profile,skin,surface)];
 let last;
 const apply=({expression:e={},recoil=0,check=0}={})=>{
  const smirk=Math.max(-1,Math.min(1,e.smirk||0)),grin=Math.abs(smirk);
  const open=sat(e.open),anger=sat(e.anger),blink=sat(e.blink);
  // Speaking alone should not produce a startled stare on each vowel.
  const surprise=sat(Math.max(recoil,(e.brow||0)*77,.4*smooth((open-.56)/.42))*(1-anger)*(1-.8*grin));
  const pose={open,smirk,grin,anger,surprise,blink,
   lift:Math.max(-4,Math.min(8,(e.brow||0)*610+check*1.1)),
   glanceX:Math.max(-5,Math.min(5,(e.gazeX||0)*800)),
   glanceY:Math.max(-3.8,Math.min(3.8,(e.gazeY||0)*720))};
  jaw?.apply(pose);
  // The body rig writes its original jaw channels on every seek, even
  // when the eyes and lips are stationary.
  if(last&&Object.keys(pose).every(key=>pose[key]===last[key]))return;
  last=pose;
  for(const update of paint)update(pose);
 };
 apply();
 return apply;
}
