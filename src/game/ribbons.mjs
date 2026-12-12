import {smooth,lerp} from '../animation/stride.mjs';
import {randomStream} from './paint-contact.mjs';
import {DOOR,porchFloor} from '../render/doorcam.mjs';
import {insidePit} from '../render/excavation.mjs';

const tau=2*Math.PI;
export const maxCaught=10,maxLoose=56;
export const looseCount=(level=1)=>Math.min(maxLoose,29+3*Math.max(1,level));
const palette=[0xff1a62,0x05e1ff,0xffc300,0x69ed18,0xa56aff,0xff652c];
// Draw once per impact, never once per frame. A slow replay or a photo
// samples exactly the same paths as the corresponding instant of play.
export function streamerLayout(seed){
 const roll=randomStream(seed),between=(a,b)=>lerp(a,b,roll()),sign=()=>roll()<.5?-1:1;
 const colors=[...palette];
 for(let i=colors.length-1;i>0;i--){
  const j=Math.floor(roll()*(i+1));
  [colors[i],colors[j]]=[colors[j],colors[i]];
 }
 const caught=[],loose=[],leading=sign(),bias=between(-.12,.12);
 const body=4+Math.floor(roll()*3),arms=2+Math.floor(roll()*3);
 for(let i=0;i<body+arms;i++){
  const arm=i>=body,s=arm?(i===body||roll()<.44?leading:-leading):0;
  const rollUp=arm&&roll()<.45;
  const direction=sign(),phase=between(0,tau);
  const centre=arm?between(.29,.71):i===0?.51+bias:i===1?.42-bias:between(.22,.76);
  const slope=sign()*(arm?between(.15,.68):i===0?between(.45,.76):between(.24,.65));
  const arc=arm?between(.42,1.21):i===0?between(.46,.71):between(.39,.96);
  caught.push({
   s,rollUp,phase,centre,slope,snag:i===body,span:direction*tau*arc,
   angle:arm?between(0,tau):between(-.48,1.06),
   turn:between(.055,.24),bend:between(.072,.175),crease:between(.17,.81),
   // A short snag at one end and a much longer, unsupported end.
   left:between(.055,.20),right:between(.105,.29),drop:between(.22,.465),
   slack:between(.012,.055),lift:between(.24,.52),start:i?between(-.07,.082):-.07,
   unwind:between(.22,.39),curl:between(6,13),twist:between(-4.2,4.2),
   width:arm?between(.012,.017):between(.014,.021)
  });
 }
 const burst=between(0,tau);
 for(let i=0;i<maxLoose;i++)loose.push({
  // Golden angle plus jitter avoids a regular fan at every load level.
  theta:burst+i*2.4+between(-.52,.52),vel:between(1.52,4.55),climb:between(1.36,4.57),
  wind:between(-.49,.49),phase:between(0,tau),unwind:between(.21,.44),
  spin:sign()*between(4.2,8.7),curl:between(6.2,15.3),start:between(-.155,-.015),width:between(.013,.024),spread:between(.55,1.19)
 });
 return {colors,caught,loose};
}


// All points of a strip share the same impact time, delayed towards the
// trailing end as it unwinds. Freeze its curl progressively on the floor.
const softenAtDoor=z=>{
 const limit=DOOR.z-1.55;
 return z<=limit?z:limit+.65*Math.tanh((z-limit)/.65);
};
export function ribbonFlight([x,y,z],d){
 const dx=Math.cos(d.theta),dz=Math.sin(d.theta);
 let land=0;
 for(let i=0;i<2;i++){
  const reach=d.vel*land/(1+.52*land);
  const surface=porchFloor(x+reach*dx+d.wind*land*land*.42,softenAtDoor(z+reach*dz));
  land=(d.climb+Math.sqrt(d.climb*d.climb+15.36*Math.max(0,y-surface)))/7.68;
 }
 return {dx,dz,land,x,y,z};
}
export function sampleRibbon(out,d,f,life,u,slow=false){
 const age=Math.min(f.land,Math.max(0,life-d.unwind*u));
 const falling=smooth(age/f.land),flat=smooth((age/f.land-.68)/.32);
 const reach=d.vel*age/(1+.52*age)+d.spread*(.5-u)*falling;
 const curl=(.034+.062*u)*smooth(age/.19);
 const wave=d.phase+age*d.spin*(slow?.32+.68*flat:1)+u*d.curl;
 const lateral=curl*Math.sin(wave);
 out.x=f.x+reach*f.dx-lateral*f.dz+d.wind*age*age*.42;
 out.z=softenAtDoor(f.z+reach*f.dz+lateral*f.dx);
 const floor=porchFloor(out.x,out.z)+.012;
 out.y=Math.max(floor,lerp(f.y+d.climb*age-3.84*age*age+curl*Math.cos(wave),floor,flat));
 return flat;
}

export function ribbonLitter(origin,seed,level,pit){
 const deck=[],yard=[];
 for(const d of streamerLayout(seed).loose.slice(0,looseCount(level))){
  const q={};
  sampleRibbon(q,d,ribbonFlight(origin,d),3,.5);
  if(q.z<=-.29||insidePit(pit,q.x,q.z))continue;
  (q.z>3.58?deck:yard).push(q);
 }
 return {deck,yard};
}
