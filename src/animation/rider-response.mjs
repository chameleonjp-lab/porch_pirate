import {samplePose} from './pickup.mjs';
import {mix,smooth,lerp,angle,offset} from './stride.mjs';
import {porchFloor} from '../render/doorcam.mjs';
import {travelPose} from './encounters.mjs';
import {blend} from './vehicle-reactions.mjs';
import {GHOST,PATROL} from '../game/patrol.mjs';
import {LOVE} from '../game/love.mjs';

// Decouple the vehicle from the body. A kick scooter skids, then drops on
// its side. A motorcycle rolls a short distance and rests at an angle.
function coast(a,plan,src,t){
 const b={...src.board};
 const moving=smooth((a.local-5.69)/.69);
 if(!moving||plan.pit)return b;
 const onset=plan.kit===LOVE?.71:.11;
 const f=smooth((t-onset)/.78),roll=1-(1-Math.min(1,Math.max(0,t-onset)/.79))**2;
 const park=plan.ghostRoute==='remount'||plan.kit===PATROL;
 // Roll along the wheel heading, including the left lane. Deflect a
 // little away from the dismount, perpendicular to the forward roll.
 // Loading the carrier while parked can tip the bike but cannot propel it.
 const dx=Math.sin(b.yaw),dz=Math.cos(b.yaw);
 const side=dz+dx,sign=side<0?1:-1;
 const shift=smooth((a.local-6.45)/.44)*(b.motor?.49:.66)*roll;
 const skid=.34*side*shift*f;
 b.x+=shift*dx+skid*dz;b.z+=shift*dz-skid*dx;
 b.yaw+=sign*.21*f*moving;b.travel=(b.travel||0)+shift;
 b.lean=lerp(b.lean||0,sign*(b.motor?(park?.19:.65):park?.13:1.43),f*moving);
 b.dip=(b.motor?.048:.022)*Math.sin(Math.PI*roll);
 b.floor=porchFloor(b.x,b.z)+(b.motor?.091:.046)*Math.abs(Math.sin(b.lean));
 return b;
}
const points=p=>[p.hips,p.head,p.chest,p.shoulder,...p.hands,...p.feet,...p.knees,...p.elbows,...p.shoulders,...p.kneeStarts];
function onWheels(a,b,t,dir){
 const q=samplePose({...a,local:6.45+Math.min(1.52,t)*.82},0,{empty:true});
 const old=q.board,yaw0=b.yaw;
 const u=Math.max(0,t),radius=1.26;
 const speed= b.motor?5.82:4.38;
 // Start at the actual resting point, including a late stop in the road.
 const ramp=2.78;
 const dist=speed*(u<ramp?u*u/(2*ramp):u-ramp/2);
 const z0=b.z;
 const toBend=Math.max(0,z0+1.53);
 const scale=Math.min(radius,Math.max(.24,z0+2.83));
 const phase=Math.min(Math.PI*.5,Math.max(0,dist-toBend)/scale);
 const end=dist-toBend-phase*scale;
 const x=b.x+dir*(scale*(1-Math.cos(phase))+Math.max(0,end));
 const z=z0-Math.min(toBend,dist)-scale*Math.sin(phase);
 // Unwrap the starting heading once. Re-selecting the shortest turn at
 // every tick flips the handlebars during a reverse departure.
 const initial=yaw0+angle(yaw0,dir*Math.PI);
 const yaw=lerp(yaw0,initial-dir*phase,smooth(u/.8));
 const delta=yaw-old.yaw,floor=porchFloor(x,z);
 for(const v of new Set(points(q))){
  const dx=v[0]-old.x,dz=v[2]-old.z;
  v[0]=x+dx*Math.cos(delta)+dz*Math.sin(delta);
  v[2]=z+dz*Math.cos(delta)-dx*Math.sin(delta);v[1]+=floor-old.floor;
 }
 q.yaw+=delta;q.footYaw=q.footYaw.map(f=>f+delta);
 q.look=[Math.sin(yaw),-.067,Math.cos(yaw)];q.forward=q.look.slice();
 q.board={...b,x,z,travel:(b.travel||0)+dist,floor,yaw,lean:dir*.14*Math.sin(phase*2)};
 q.parcel.visible=false;q.rolling=true;
 return q;
}
export function riderResponse(q,a,b,time,reduced,raw){
 const t=time-(b.burstAt??0),src=samplePose(a),ride=coast(a,b,src,t);
 q.board=ride;
 if(b.kit===GHOST&&b.ghostRoute==='remount'&&t>8.68){
  const awake=raw(samplePose(a),a,b,(b.burstAt??0)+8.68,reduced,false);
  const [x,,z]=awake.hips;
  const dx=ride.x-.52-x,dz=ride.z+.49-z,len=Math.hypot(dx,dz);
  const dur=Math.max(.79,Math.min(2.06,len/1.82)),u=(t-8.68)/dur;
  const f=smooth(u),heading=Math.atan2(dx,dz);
  const yaw=heading+angle(heading,ride.yaw)*smooth((f-.67)/.33);
  const stride=travelPose(x+dx*f,z+dz*f,yaw,t-8.68,true,{u:f,length:len,heading,pace:.42});
  const start=8.68+dur,mount=smooth((t-start)/.91);
  const ridePose=onWheels(a,ride,Math.max(0,t-11.94),b.direction);
  const dispatch=q.dispatch;
  q=blend(awake,stride,smooth(u*4));
  q=blend(q,ridePose,mount);
  if(mount>0&&mount<1){
   const arc=Math.sin(Math.PI*mount);
   q.feet[0][1]+=arc*(ride.motor?.70:.209);
   q.feet[1][1]+=.084*arc;q.hips[1]+=.083*arc;
  }
  q.board=mount===1?ridePose.board:{...ride,lean:ride.lean*(1-mount)};
  q.rolling=t>11.94;q.dispatch=dispatch;q.fear=true;q.parcel.visible=false;
 }
 return q;
}
