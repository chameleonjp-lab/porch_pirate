// Distances in metres. Each landing is sampled on the route, even when the
// actor rounding the kerb has already turned away from the supporting foot.
import {angle,guideSwing,lerp,mix,offset,sat,smooth} from './stride.mjs';
import {porchFloor} from '../render/doorcam.mjs';

const pi=Math.PI;
export function curbPath(x,z,sign,straight,radius){
 return distance=>{
  const bend=Math.min(pi/2,Math.max(0,distance-straight)/radius);
  const tail=Math.max(0,distance-straight-radius*bend);
  return {x:x+sign*(radius*(1-Math.cos(bend))+tail),
   z:z-Math.min(distance,straight)-radius*Math.sin(bend),yaw:sign*(pi-bend)};
 };
}

// Even and odd landings belong to opposite shoes. At either end both
// feet settle under the body. No frame history is needed for a replay.
function shoe(i,phase,last,plant,run,mirror){
 const parity=mirror?1-i:i;
 const j=2*Math.floor((phase-parity)/2)+parity;
 const a=plant(Math.max(0,j),i),b=plant(Math.min(last,j+2),i);
 const half=lerp(.575,.29,run);
 // As the body turns to stop, lift the trailing shoe a little earlier
 // and wait until the pelvis is close before setting the other shoe down.
 const from=j<0?0:j+half*(j===last-1&&run?.48:1);
 const to=j+2>last?last:j+2-half*(j+2===last?.32:1);
 const v=sat((phase-from)/(to-from)),u=smooth(v),moving=v>0&&v<1;
 const k=i*2-1,arc=moving?Math.sin(pi*v):0;
 const yaw=a.yaw+angle(a.yaw,b.yaw)*u;
 const reach=Math.min(1,Math.hypot(a.x-b.x,a.z-b.z)/.72);
 const rise=arc*reach*(.054+run*(.119+.097*Math.cos(pi*u)));
 const pitch=reach*arc*(.29+.56*run)*Math.cos(pi*u)*(1-.76*smooth((v-.4)/.22));
 const lift=rise+.0755*Math.cos(pitch)+(pitch<0?-.09:.20)*Math.sin(pitch);
 const level=b.y>a.y?smooth(u*2):smooth((u-.5)*2);
 const foot=offset([lerp(a.x,b.x,u),lerp(a.y,b.y,level),lerp(a.z,b.z,u)],yaw,
  k*.027*arc,lift,-.058*run*arc*Math.sin(2*pi*u));
 return {foot,pitch,yaw,arc,contact:!moving,support:moving?smooth((v-.72)/.28):1};
}

export function travelPose(x,z,yaw,t,walk=false,progress=null){
 // A waiting actor has a neutral stance. The expression clock may run
 // while the route is paused, but must never advance a step.
 const p={yaw,hips:[x,0,z],gestures:[0,0],handGrips:[0,0],grip:0,shield:0,crouch:0,
  recoil:0,check:0,brace:0,steer:0,sitting:0,seated:false,steps:[],
  expression:{open:0,blink:0,gazeX:0,gazeY:0,brow:0,check:0},
  parcel:{visible:false,yaw,tilt:0,roll:0,grips:[]}};
 return followRoute(p,progress,walk);
}

export function followRoute(p,progress,walk=false){
 const {yaw,hips:[x,,z]}=p;
 const {length=0,u=0,heading=yaw,pace=.55,at,start,finish,mirror=false,width:stance}=progress??{};
 const distance=progress?.distance??length*sat(u);
 const last=progress?.distance!=null?Infinity:Math.max(2,Math.round(length/pace));
 const size=last===Infinity?pace:Math.max(.001,length/last);
 const phase=Math.min(last,distance/size);
 const strength=smooth(phase/.8)*smooth((last-phase)/.8)*smooth((length||distance)/.24);
 const run=walk?0:strength;
 const route=at??(d=>({x:x+(d-distance)*Math.sin(heading),z:z+(d-distance)*Math.cos(heading),yaw:heading}));
 const lead=angle(heading,route(distance+.34).yaw)*strength;
 const bank=Math.max(-.075,Math.min(.075,.13*lead));
 const plant=(n,i)=>{
  const end=n===0||n===last,k=i*2-1;
  const point=route(n*size);
  // Set the final stance on the last two landings, independently.
  const bearing=n===last?(finish??yaw):n===0&&!at?(start??yaw):point.yaw;
  const turning=at&&!end?angle(route(Math.max(0,(n-.31)*size)).yaw,route((n+.31)*size).yaw):0;
  const width=end?.139:(stance??(walk?.107:.088))+Math.min(.079,Math.max(0,-k*turning)*.085);
  const [px,,pz]=offset([point.x,0,point.z],bearing,k*width,0,0);
  return {x:px,y:porchFloor(px,pz),z:pz,yaw:bearing+k*.046};
 };
 const legs=[0,1].map(i=>shoe(i,phase,last,plant,walk?0:1,mirror));
 const swingSign=mirror?-1:1;
 const wave=Math.cos(pi*phase)*strength*swingSign,beats=-Math.sin(pi*phase)*strength*swingSign;
 const hipTurn=.085*beats,twist=-.15*beats+.26*lead;
 const rise=(walk?.017:-.031)*Math.cos(2*pi*phase)*strength;
 const floor=legs.reduce((y,l,i)=>y+l.foot[1]*(i?1-wave:1+wave)*.5,0);
 const level=porchFloor(x,z);
 const y=lerp(level,Math.min(level+.06,floor-.0755),.25);
 const hips=offset([x,y+.94+rise-.027*run,z],yaw,-.022*wave,0,0);
 for(const [i,leg] of legs.entries())if(leg.arc)guideSwing(leg.foot,hips,yaw+hipTurn,i,leg.arc);
 const shoulder=offset(hips,yaw,.016*wave+bank,.49-.012*run,.031+.113*run);
 const head=offset(shoulder,yaw,.006*wave,.215,.016*run);
 const gaze=yaw+.72*lead;
 Object.assign(p,{hips,shoulder,chest:mix(hips,shoulder,.68),head,yaw,hipTurn,twist,weight:-wave,beats,run,walk:strength,
  look:[Math.sin(gaze),-.09,Math.cos(gaze)],forward:[Math.sin(yaw),0,Math.cos(yaw)],
  feet:legs.map(l=>l.foot),footPitch:legs.map(l=>l.pitch),footYaw:legs.map(l=>l.yaw),
  planted:legs.map(l=>l.contact),contact:legs.map(l=>l.contact),support:legs.map(l=>l.support),
  shoulders:[],hands:[],elbows:[],kneeStarts:[],knees:[]});
 p.parcel.center=offset(hips,yaw,0,.25,.39);
 for(let i=0;i<2;i++){
  const k=i*2-1,swing=beats*k;
  p.shoulders.push(offset(shoulder,yaw+twist,k*.205,0,0));
  p.hands.push(offset(shoulder,yaw,k*(.268-.042*run*swing),-.538+.26*run+.072*swing*swing+.082*swing,.057+.10*run+(.194+.074*run)*swing));
  p.elbows.push(offset(shoulder,yaw,k*.261,-.256,-.073-.11*run+.143*swing));
  const hip=offset(hips,yaw+hipTurn,k*.116,-.004,-.012);
  p.kneeStarts.push(hip);
  const ankle=p.feet[i],d=Math.hypot(...hip.map((v,j)=>v-ankle[j]));
  p.knees.push(offset(mix(hip,ankle,.5),yaw,0,0,Math.sqrt(Math.max(.001,.45**2-d*d/4))));
  p.parcel.grips[i]=offset(p.parcel.center,yaw,k*.204,-.019,0);
 }
 p.relaxed=p.hands.map(hand=>hand.slice());
 return p;
}
