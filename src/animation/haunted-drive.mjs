import {TYPES} from '../game/cast.mjs';
import {GHOST} from '../game/patrol.mjs';
import {VIEW} from '../render/doorcam.mjs';
import {angle,smooth,mix,offset} from './stride.mjs';
import {samplePose,partnerPose,movePose} from './pickup.mjs';
import {curbPath,travelPose} from './travel.mjs';
import {trackedCarX} from './knockout.mjs';
export const hauntedDrive=plan=>plan?.kit===GHOST&&['ride','chase','backseat'].includes(plan.ghostRoute);
export const departAt=(a,plan)=>plan.ghostRoute==='chase'?9.12:a.inCar?10.18:12.76;
const drive=(a,plan,t)=>{
 const u=Math.max(0,t-departAt(a,plan));
 // Give the seated passenger time to finish the line before leaving the lens.
 const ramp=plan.ghostRoute==='chase'?1.21:1.84;
 return (a.inCar?trackedCarX(a,t):0)+(plan.direction||1)*5.7*(u<ramp?u*u/(2*ramp):u-ramp/2);
};
const thresholds=[11.02,4.52];
export function hauntedDoors(a,plan,t,doors,normal){
 const both=a.inCar,driver=a.local>=TYPES[a.id].dur-1.72;
 const chase=plan.ghostRoute==='chase';
 doors.travel=drive(a,plan,t);
 doors.front=driver?normal.front*(1-smooth(t/.55)):Math.max(normal.front*(1-smooth(t/.7)),smooth((t-4)/.62)*(1-smooth((t-5.56)/.53)));
 doors.opening=chase&&both?smooth((t-7.44)/.49)*(1-smooth((t-8.75)/.36)):
  both||chase?normal.opening*(1-smooth(t/.65)):Math.max(normal.opening*(1-smooth(t/.7)),smooth((t-10.54)/.51)*(1-smooth((t-12.07)/.48)));
 doors.reverse=t>departAt(a,plan)&&plan.direction<0;
 return doors;
}
function inSeat(a,plan,t,peer){
 const seat={...a,local:TYPES[a.id].dur,inCar:true};
 const s=peer?partnerPose(seat):samplePose(seat,0,{empty:true});
 movePose(s,drive(a,plan,t));s.parcel.visible=false;
 const glance=peer?smooth((t-1.16)/.52)*(1-smooth((t-departAt(a,plan)+.55)/.57)):smooth((t-8.02)/.67);
 const yaw=s.yaw-(peer?1.63:1.19)*glance;
 s.look=[Math.sin(yaw),-.08,Math.cos(yaw)];
 s.twist=-(peer?.46:.29)*glance;
 s.expression.open=.12+.29*glance;
 for(let i=0;i<2;i++){
  const k=i*2-1;
  s.hands[i]=offset(s.shoulder,s.yaw,k*.174,peer?-.142:-.32,peer?.366:.19);
  s.elbows[i]=offset(s.shoulder,s.yaw,k*.26,-.26,.07);
 }
 return s;
}
function board(a,plan,t,peer,from,wait,blend){
 const i=+peer,begin=peer?(plan.pitCenter?plan.exit.peerLead+plan.exit.peerSpan-plan.burstAt:1.28):8.68,end=thresholds[i];
 const seat=inSeat(a,plan,t,peer);
 if(t>=end+1.02)return seat;
 const [x,,z]=from.hips;
 const dx=seat.hips[0]-x,dz=-1.56-z;
 const heading=Math.atan2(dx,dz),len=Math.hypot(dx,dz);
 const runFor=Math.min(end-begin,Math.max(.52,len/2.64));
 const u=Math.min(1,Math.max(0,(t-begin)/runFor));
 const f=u<.15?u*u/.255:u>.85?1-(1-u)**2/.255:(u-.075)/.85;
 // A rider already beside the door has a short approach. Give that
 // turn at least a half second even if the walk itself takes only .52 s.
 const turn=Math.max(.5,runFor*.23);
 const yaw=heading+angle(heading,Math.PI)*smooth((t-begin-runFor+turn)/turn);
 const walk=travelPose(x+dx*f,z+dz*f,yaw,t-begin,true,{u:f,length:len,heading,pace:.56});
 const pull=smooth((t-end+.45)/.41);
 walk.hands[0]=mix(walk.hands[0],offset(walk.shoulder,yaw,-.25,-.14,.45),pull);
 walk.parcel.visible=false;
 if(t<begin+.32)return blend(wait,walk,smooth((t-begin)/.32),heading);
 const v=t-end,slide=smooth((v-.12)/.86);
 const step=walk.feet.map((p,i)=>mix(p,seat.feet[i],smooth((v-i*.32)/.63)));
 const p=blend(walk,seat,slide);
 p.feet=step;
 for(let j=0;j<2;j++)p.feet[j][1]+=.18*Math.sin(Math.PI*smooth((v-j*.32)/.63));
 const dip=.215*Math.sin(Math.PI*slide);
 for(const joint of [p.head,p.chest,p.shoulder,...p.shoulders,...p.hands,...p.elbows])joint[1]-=dip;
 p.parcel.visible=false;return p;
}
export function ghostDriver(a,plan,t,base,start,blend){
 const seated=a.local>=TYPES[a.id].dur-1.72;
 if(seated&&a.inCar&&t<.33)movePose(start,drive(a,plan,t));
 const q=seated?blend(start,inSeat(a,plan,t,true),smooth(t/.33)):board(a,plan,t,true,start,base,blend);
 q.fleeing=t>=departAt(a,plan);q.waiting=!q.fleeing;
 q.parcel.visible=false;q.fear=false;q.shock=0;
 return q;
}
export function ghostPassenger(a,plan,t,before,awake,q,blend){
 const chase=plan.ghostRoute==='chase',dir=plan.direction||1;
 const carX=VIEW.lane[0]+drive(a,plan,t);
 const old=q,spot=q.dispatch;
 if(chase){
  const begin=a.inCar?8.99:8.68;
  if(t>begin){
   const u=t-begin,[x,,z]=awake.hips;
   const ramp=1.76;
   const distance=3.61*(u<ramp?u*u/(2*ramp):u-ramp/2);
   const bend=Math.min(.79,Math.max(.03,z+1.71)),toRoad=Math.max(0,z+.92);
   const at=curbPath(x,z,dir,toRoad,bend),{x:X,z:Z,yaw}=at(distance);
   const run=travelPose(X,Z,yaw,u,false,{distance,at,pace:.98});
   run.hands[1]=offset(run.shoulder,yaw,.17,.06+.091*Math.sin(u*11),.53);
   run.gestures[1]=1;run.expression.open=.83;
   q=blend(q,run,smooth(u/.42),Math.PI);q.runningAfter=true;
  }
 }else if(a.inCar){
  q=blend(before,inSeat(a,plan,t,false),smooth((t-7.88)/.9));
 }else if(t>=8.68){
  q=board(a,plan,t,false,awake,q,blend);
 }
 q.dispatch=spot;q.fear=true;q.parcel.visible=old.parcel.visible;
 q.ghostCarX=carX;
 if(!chase){
  const sitting=plan.ghostRoute==='backseat';
  const pull=smooth((t-(a.inCar?8.24:11.35))/.85);
  // An occupied near seat and an offset far seat keep both faces readable.
  // During reverse travel the front bumper is the trailing edge. Stay
  // outside that bumper, and leave the convertible passenger on her seat.
  q.spiritSeat={weight:pull,x:carX-(sitting?.994:dir*2.88),facing:sitting?.74:dir*1.24,y:sitting?1.048:1.24,
   z:VIEW.lane[2]+(sitting?-.32:.54),sitting};
 }
 return q;
}
