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
export const isWoman=id=>['beret','wrap','courier','runner','cautious','scooter','partner','impostor','passer'].includes(id);
export const isFull=id=>['ranger','wrap','cruiser','scout','boss','impostor'].includes(id);
const beard=new Set(['ranger','retro','sprinter','car_team','boss','scout','duo','dj','cruiser']);
const bell=x=>Math.exp(-x*x);

const round=new T.SphereGeometry(1,14,9);
export {round as featuresGeometry};
function freckles(id){
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,512,512);
 g.translate(256,512);g.scale(2300,-2300);g.translate(0,-1.44);g.lineCap='round';
 const hair=beard.has(id);
 for(const k of [-1,1]){
  // Blush, eye folds, lower-lid shadow, smile lines and lip tint in skin space.
  const wash=(x,y,w,h,ink)=>{
   g.save();g.translate(x,y);g.scale(w,h);
   const gradient=g.createRadialGradient(0,0,.06,0,0,1);gradient.addColorStop(0,ink);gradient.addColorStop(1,'#ffffff00');
   g.fillStyle=gradient;g.fillRect(-1,-1,2,2);g.restore();
  };
  wash(k*.048,1.575,.036,.024,isWoman(id)?'#d974563e':'#bd594226');
  wash(k*.035,1.594,.025,.011,'#74352f2a');
  wash(k*.032,1.616,.025,.008,'#5a342a38');
  for(let j=0;j<3;j++){
   g.strokeStyle=['#4d282464','#60382a40','#481c162b'][j];g.lineWidth=.00086;
   g.beginPath();g.moveTo(k*.015,1.557-j*.00055);g.quadraticCurveTo(k*(.030+.0011*j),1.546,k*(.03+.0014*j),1.528);g.stroke();
  }
 }
 {
  g.fillStyle=isWoman(id)?'#ad444752':'#b95c5047';
  g.beginPath();g.ellipse(0,1.532,.024,.007,0,0,Math.PI*2);g.fill();
  g.lineWidth=.0013;g.strokeStyle='#692922a9';g.beginPath();g.moveTo(-.025,1.53);
  g.quadraticCurveTo(0,1.532,.025,1.53);g.stroke();
 }

 // Coordinates are projected in bind space so the stipple follows the lips
 // and jaw through the facial morphs.
 for(let i=0;i<18500;i++){
  const x=(noise(i,2)-.5)*.194,y=noise(i,13)*.22+1.44,u=Math.abs(x);
  const lip=bell((y-1.53)/.012)*bell(x/.029);
  const jaw=1.515+.036*smooth((u-.017)/.044)+.029*smooth((u-.059)/.023);
  const whisker=y>1.531+.005*bell(x/.02)&&y<1.551-.015*(u/.038)**2&&u<.036;
  const coverage=smooth((y-1.479)/.018)*smooth((.085-u)/.021);
  const strand=hair&&noise(i,49)<coverage&&(y<jaw||whisker||u<.017&&y<1.519)&&lip<.46;
  if(strand){
   g.lineWidth=.00023+.00032*noise(i,6);
   g.strokeStyle=noise(i,12)>.89?'#ffdfb686':noise(i,61)>.56?'#54372890':'#26161090';
   const d=.0013+.0031*noise(i,29);
   g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sign(x)*d*(whisker?.62:-.39)+.001*(noise(i,67)-.5),y-d);g.stroke();
  }else{
   g.fillStyle=noise(i,62)>.98?'#83322042':'#8e49221a';
   g.fillRect(x,y,.0003+noise(i,42)*.00062,.00059);
  }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;return map;
}
export function shapeSkin(o,id,skin){
 const [jaw,volume,bridge,chin]=faces[id],geom=o.geometry=o.geometry.clone();
 const {position:a,color:c}=geom.attributes,uv=new Float32Array(a.count*2);
 const tint=new T.Color(skin),base=new T.Color('#b58466'),hair=beard.has(id);
 const dark=new T.Color(faces[id][5]);
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),u=Math.abs(x),y=a.getY(i),z=a.getZ(i);
  const front=smooth((z-.052)/.058);
  const cheek=bell((u-.045)/.031)*bell((y-1.573)/.027)*front;
  const nose=bell(u/.016)*bell((y-1.572)/.031)*front;
  const eye=bell((u-.032)/.023)*bell((y-1.606)/.014)*front;
  const orbital=bell((u-.032)/.028)*bell((y-1.609)/.019)*front;
  const eyelid=bell((y-1.61)/.0027)*eye;
  const lip=bell((y-1.531)/.010)*bell((u/.026)**2)*front;
  const opening=bell((y-1.53)/.0017)*bell((u/.028)**2)*front;
  const nostril=bell((u-.010)/.0057)*bell((y-1.555)/.0034)*front;
  const crease=bell((u-.024+.49*(y-1.55))/.0038)*bell((y-1.541)/.016)*front;
  const chinWeight=bell((y-1.497)/.033)*front;
  const jawWeight=bell((y-1.514)/.047)*smooth((z-.02)/.055);
  const ridge=bell((u-.032)/.029)*bell((y-1.625)/.013)*front;
  // Widen the eye aperture around its centre and sculpt the brow, bridge,
  // cheekbone and chin without scaling the eyes out of their sockets.
  a.setXYZ(i,x*(1+(jaw-1)*jawWeight+(isFull(id)?.13:0)*bell((y-1.55)/.081)),
    y+chin*chinWeight+(y-1.605)*(isWoman(id)?.56:.33)*eye,
    z+bridge*nose+volume*cheek+.004*ridge+.003*chinWeight-.0014*eye-.0011*crease+.0011*lip);
  const ao=(1-.24*orbital-.27*eyelid)*(1-.13*crease)*(1-.72*nostril)*(1-.72*opening)*(1-.19*bell((y-1.515)/.004)*front);
  const r=c.getX(i)*tint.r/base.r*ao*(1+.045*cheek+.08*nose-.13*lip);
  const g=c.getY(i)*tint.g/base.g*ao*(1-.055*cheek-.11*nose-.20*lip);
  const b=c.getZ(i)*tint.b/base.b*ao*(1-.10*cheek-.06*nose-.14*lip);
  const line=1.515+.036*smooth((u-.017)/.044)+.029*smooth((u-.059)/.023);
  const whisker=smooth((y-1.532-.005*bell(u/.02))/.005)*smooth((1.554-.015*(u/.038)**2-y)/.005);
  const shade=hair?smooth((z-.051)/.05)*smooth((y-1.472)/.028)*(1-lip*.82)*
    Math.max(smooth((line-y+.007)/.015),whisker)*(.61+.18*noise(i,43)):0;
  c.setXYZ(i,r*(1-shade)+dark.r*shade,g*(1-shade)+dark.g*shade,b*(1-shade)+dark.b*shade);
  const arc=x+Math.sign(x)*Math.max(0,.124-z)*.53;
  uv[i*2]=Math.min(1,Math.max(0,.5+arc*2300/512));
  uv[i*2+1]=Math.min(1,Math.max(0,(y-1.44)*2300/512));
 }
 geom.setAttribute('uv',new T.BufferAttribute(uv,2));geom.computeVertexNormals();
 o.material.map=freckles(id);o.material.roughness=.79;
}
function eyebrow(color,k){
 const positions=[],index=[];
 for(let j=0;j<=16;j++){
  const u=j/16,t=Math.sin(Math.PI*u);
  const x=.011+u*.047,y=.062+.005*t-.002*u,z=.104-.004*u-.019*u**3;
  const width=.00017+.0038*(1-u)**.75*smooth(u/.105)+.0015*t;
  positions.push(k*x,y-width,z-.001,k*x,y,z+.0015,k*x,y+width,z-.001);
  if(j)for(let a=j*3-3;a<j*3-1;a++)index.push(a,a+1,a+3,a+3,a+1,a+4);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setIndex(index);g.computeVertexNormals();
 return new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.96,side:T.DoubleSide}));
}
export function features(parent,id){
 const parts=[],[, ,bridge,,iris,hair]=faces[id];
 function oval(parent,color,x,y,z,w,h,d,roughness=.76){
  const mesh=new T.Mesh(round,new T.MeshStandardMaterial({color,roughness}));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
 }
 for(const k of [-1,1]){
  const brow=eyebrow(hair,k);brow.scale.set(isWoman(id)?.94:1,1,1.025);parent.add(brow);
  const socket=new T.Group();socket.position.set(k*.032,.0457,.078);socket.rotation.y=k*.13;parent.add(socket);
  oval(socket,'#d3c8b2',0,0,0,.017,.0137,.0146,.39);
  const gaze=new T.Group();socket.add(gaze);
  oval(gaze,'#301c18',0,0,.0134,.008,.008,.0021,.38);
  oval(gaze,iris,0,0,.0144,.0064,.0064,.0016,.34);
  oval(gaze,'#100c09',0,0,.0153,.0042,.0042,.0013,.2);
  const highlight=oval(gaze,'#fffff7',-.0021,.0024,.0164,.00154,.00154,.00063,.1);
  highlight.material.emissive.set('#d4cebb');
  const nostril=oval(parent,'#51251c',k*.0095,-.0048,.104+bridge*.5,.0045,.0019,.0028);
  nostril.rotation.z=-k*.2;
  parts.push({socket,gaze,brow,k});
 }
 // Interior of the mouth behind the moving lips, visible on the startled pose.
 const mouth=oval(parent,'#321211',0,-.032,.098,.023,.003,.0065);
 const teeth=oval(parent,'#f3dfc7',0,-.032,.103,.016,.0027,.002);
 const tongue=oval(parent,'#ae524b',0,-.043,.103,.013,.003,.0018);
 const lower=oval(parent,isWoman(id)?'#a74f44':'#925541',0,-.04,.102,.017,.0032,.0034);
 return ({expression:e,recoil,check})=>{
  const grin=e.smirk||0;
  mouth.rotation.z=.139*grin;teeth.rotation.z=.139*grin;lower.rotation.z=.139*grin;
  mouth.scale.x=.023+.006*Math.abs(grin);
  for(const {socket,gaze,brow,k} of parts){
   gaze.position.set(e.gazeX*.55-.0009*k,e.gazeY+.0007,-.00095);
   socket.scale.y=(1-.986*e.blink)*(1-.23*Math.abs(grin)-.09*grin*k);
   brow.position.y=e.brow+.0014*k*check+.005*k*grin;
   brow.rotation.z=k*(-.038+.103*recoil-.09*check+.31*(e.anger||0));
  }
  mouth.visible=e.open>.2;mouth.scale.y=.0019+.0136*e.open;
  mouth.position.y=-.0306-.0071*e.open;
  lower.position.y=mouth.position.y-mouth.scale.y+.0008;
  lower.visible=e.open>.21;tongue.visible=e.open>.51;tongue.position.y=lower.position.y+.006;
  teeth.visible=e.open>.39||Math.abs(grin)>.7;
 };
}
