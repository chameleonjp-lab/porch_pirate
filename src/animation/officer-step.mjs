import {angle,lerp,mix,offset,smooth} from './stride.mjs';
import {porchFloor} from '../render/doorcam.mjs';
import {travelPose} from './travel.mjs';

// Both the police bubble and the stance use the same stopping point.
export function post(r,i,j){
 const sign=i?1:-1;
 return [r.x+sign*(r.pair?(j?2.06:.56):j?1.48:.844),r.z+(j?.22:-.87)];
}
export function exitPose(door,goal,t,side,seat,face){
 const [ax,az]=door,[bx,bz]=goal;
 const first=side>0?1:0,hip=smooth((t-.11)/.38),stand=smooth((t-.21)/.39);
 const [x,z]=[ax,az+.58],heading=Math.atan2(bx-x,bz-z);
 // Cover the same distance and stop at the same instant, without
 // compressing a long walk into a flurry of short steps after standing.
 const length=Math.hypot(bx-x,bz-z),jog=length>1.45;
 const f=Math.max(0,Math.min(1,(t-.56)/1.02));
 const walk=(f<.2?2.5*f*f:f>.8?.8-2.5*(1-f)**2:f-.1)/.8;
 const turn=smooth((t-.34)/.49),settle=smooth((walk-.74)/.26);
 const start=side*(seat?.21:-.19);
 const stance=start+angle(start,heading)*.48;
 const strideYaw=start+angle(start,heading)*turn;
 const yaw=strideYaw+angle(strideYaw,face)*settle;
 const pt=travelPose(lerp(x,bx,walk),lerp(z,bz,walk),yaw,t,!jog,{u:walk,length,heading,start:stance,finish:face,mirror:side>0,width:.125,pace:jog?.81:.415});
 const low=.405*(1-stand),lean=.127*Math.sin(Math.PI*hip);
 const dz=-.81*(1-hip);
 for(const v of [pt.hips,pt.shoulder,pt.chest,pt.head,...pt.shoulders,...pt.hands,...pt.elbows]){
  v[1]-=low;v[2]+=dz+(v===pt.hips?0:lean);
 }
 for(let i=0;i<2;i++){
  const k=i*2-1,step=smooth((t-(first===i?0:.25))/.31);
  // Land at the first planned footprint, not beside it. The second
  // boot takes the first step out, mirrored for the opposite door.
  const landing=offset([ax,0,z],stance,k*.139,0,0);
  landing[1]=porchFloor(landing[0],landing[2])+.0755;
  if(t<.56){
   pt.feet[i]=mix([ax+.16*k,porchFloor(ax,z)+.366,az+.14],landing,step);
   pt.feet[i][1]+=.146*Math.sin(Math.PI*step);
   pt.contact[i]=pt.planted[i]=step===1;
   pt.support[i]=smooth((step-.76)/.24);
  }
  pt.footPitch[i]=lerp(-.12*Math.sin(Math.PI*step),pt.footPitch[i],walk);
  pt.footYaw[i]=yaw+angle(yaw,pt.footYaw[i])*walk;
 }
 return pt;
}
// Constrain both legs in pelvis space through the turn, crouch and escort.
// Keep a forward knee target across the -pi/pi wrap of the two shoes.
export function supportOfficer(p){
 p.kneePoles=[];
 const yaw=p.yaw+p.hipTurn,s=Math.sin(yaw),c=Math.cos(yaw);
 const f=p.hips[1]-porchFloor(p.hips[0],p.hips[2]);
 const flex=smooth((.91-f)/.38);
 for(let i=0;i<2;i++){
  const k=i*2-1,foot=p.feet[i],x=foot[0]-p.hips[0],z=foot[2]-p.hips[2];
  const side=k*Math.min(.265,Math.max(.068,k*(x*c-z*s)));
  const stride=Math.min(.36,Math.max(-.34,x*s+z*c));
  const local=offset(p.hips,yaw,side,0,stride);
  foot[0]=local[0];foot[2]=local[2];foot[1]=Math.max(foot[1],porchFloor(local[0],local[2])+.075);
  const turn=Math.max(-.42,Math.min(.42,angle(yaw,p.footYaw[i])));
  p.footYaw[i]=yaw+turn*(1-.55*flex)+k*.047;
  p.kneeStarts[i]=offset(p.hips,yaw,.11*k,0,0);
  p.kneePoles[i]=offset(p.hips,yaw+turn*.32,k*(.18+.045*flex),-.15,.91);
  p.knees[i]=offset(p.hips,yaw+turn*.32,.146*k,-.408+.158*flex,.129+.22*flex+.33*stride);
 }
 return p;
}
