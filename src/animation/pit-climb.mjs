import {angle,lerp,mix,offset,sat,smooth} from './stride.mjs';
import {travelPose} from './encounters.mjs';
import {samplePose,partnerPose} from './pickup.mjs';
import {blend} from './vehicle-reactions.mjs';
import {TYPES,isRider} from '../game/cast.mjs';
import {exitSpot} from './pit-sequence.mjs';

const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
const pi=Math.PI;
const look=(yaw,tilt)=>[Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)];

// Before the climb, free hands react to the actual contents. Do not move
// the throwing wrist or the held carton during the contact frames.
export function aftermath(p,plan,t,reduced,peer){
 const k=plan.kit,u=t-(plan.burstAt??0);
 if(k>=4||u<0)return p;
 const echo=k===3?pulse(t,plan.release-.55,plan.release-.43,plan.release-.32,plan.release-.06):0;
 const wipe=pulse(t,plan.release+.06,plan.release+.38,plan.exit.lead-.42,plan.exit.lead-.04);
 const flinch=echo*(reduced?.24:1);
 const sweep=Math.sin(6*u),yaw=p.yaw;
 p.expression.blink=Math.max(p.expression.blink,.9*echo,k===1?.8*wipe:0);
 p.expression.open=Math.max(p.expression.open,.88*echo);
 p.recoil=Math.max(p.recoil,flinch);
 p.look=mix(p.look,look(yaw+.19*sweep,.42*echo+(k===1?-.5:.11)),Math.max(flinch,wipe));
 for(let i=0;i<2;i++){
  const s=2*i-1;
  const ear=offset(p.head,yaw,s*.149,-.018,.015);
  const eyes=offset(p.head,yaw,s*(.062+.075*sweep),.033,.148);
  const dust=offset(p.shoulder,yaw,s*.32,.051+.18*sweep,.32);
  const cover=k===2?ear:k===1?dust:eyes;
  const weight=wipe*(k===2||i===(peer?1:0)?1:0);
  p.hands[i]=mix(p.hands[i],cover,weight);
  if(i===0)p.hands[i]=mix(p.hands[i],ear,flinch);
  p.gestures[i]=Math.max(p.gestures[i],weight);
 }
 return p;
}

// Normalized climb. Coordinates are relative to the lip, in metres.
// Reach with one hand, pin both palms, lift the near knee, then transfer
// support from the palms to the leading sole before lifting the other leg.
export function climbPose(p,plan,peer,u,reduced){
 const {edge,yaw,radius}=exitSpot(plan,peer),depth=plan.depth,{tier}=plan.exit;
 const s=(lo,hi)=>smooth((u-lo)/(hi-lo));
 // A shallow step clears the lip in one push. In a deep hole the
 // first pull stalls, a shoe loses purchase and the palms take the load.
 const gather=s(0,.24),reach=s(.18,tier===2?.341:.48);
 const haul=s(.45,.74),stand=s(tier===0?.65:.72,1);
 const slip=tier===2?pulse(u,.343,.406,.411,.53)*(reduced?.32:1):0;
 const strain=(reduced?0:1)*Math.sin(31*u)*pulse(u,.17,.26,.54,.72);
 const side=(peer?-1:1)*(.064*Math.sin(2*pi*u)+.008*strain);
 const y=lerp(lerp(.88-depth,Math.min(.78-depth,-.33),gather),-.18,reach)+.48*haul+.62*stand-.18*slip;
 const z=lerp(-radius,-.52,gather)+.17*reach+.43*haul+.37*stand-.09*slip;
 const hips=offset(edge,yaw,side,y,z);
 const bend=.11+.23*gather+.64*haul-.83*stand+.09*slip;
 const shoulder=offset(hips,yaw,-side*.64,.486*Math.cos(bend),.486*Math.sin(bend));
 const head=offset(shoulder,yaw,0,.199*Math.cos(.63*bend),.199*Math.sin(.63*bend));
 const q={...p,hips,shoulder,head,chest:mix(hips,shoulder,.68),yaw,
  look:look(yaw+.063*strain,.46-.83*haul+.32*stand),forward:look(yaw,0),
  pelvisPitch:.36*bend,hipTurn:0,twist:.08*Math.sin(2*pi*u),weight:0,
  point:0,fist:0,walk:0,run:0,grip:0,shield:0,steer:0,check:0,crouch:0,recoil:0,drop:0,brace:0,
  sitting:0,faint:0,rest:0,prone:0,steps:[],support:[0,0],kneePoles:[],
  hands:[],elbows:[],shoulders:[],kneeStarts:[],knees:[],feet:[],gestures:[],handGrips:[],footPitch:[],footYaw:[],
  sink:depth*(1-s(.28,.83)),climbing:u<1,parcel:{...p.parcel,visible:false},
  expression:{...p.expression,blink:slip*.75,brow:.014,open:.16+.29*slip}};
 for(let i=0;i<2;i++){
  const k=2*i-1,lag=peer?1-i:i,plant=s(.12+.071*lag,.35+.07*lag);
  const off=s(.63+.061*lag,.83+.057*lag);
  const shoulderJoint=offset(shoulder,yaw,k*.201,0,0);
  const searching=offset(shoulderJoint,yaw,k*.063,.17+.21*plant,.42);
  const palm=offset(edge,yaw,k*.267,.07,.104+.048*lag);
  const hand=mix(mix(searching,palm,plant),offset(shoulderJoint,yaw,k*.08,-.54,.18),off);
  hand[1]+=.12*Math.sin(pi*off);
  const first=lag===0,hook=first?s(.42,.675):s(tier===0?.53:.558,.849);
  const land=first?s(.65,.844):s(.793,.974);
  const lift=s(.12+.045*lag,.33+.014*lag);
  const ankleY=lerp(-depth+.077,first?-.66:-.87,lift)-slip*(first?.29:.15);
  const rear=lerp(-radius+.09,first?-.21:-.32,lift);
  const ankle=offset(edge,yaw,k*(.138+.084*Math.sin(pi*hook)),
   lerp(ankleY,.077,hook)+.109*Math.sin(pi*hook)+.095*Math.sin(pi*land),
   lerp(lerp(rear,first?.037:-.10,hook),.45+k*.097,land));
  const thigh=offset(hips,yaw,k*.119,-.018,0);
  const knee=offset(thigh,yaw,k*.21,-.125,.62);
  q.kneePoles.push(knee);
  q.knees.push(offset(mix(ankle,thigh,.5),yaw,k*.06,hook*(1-stand)*.154,.12+.18*hook*(1-stand)));
  q.kneeStarts.push(thigh);q.feet.push(ankle);
  q.footPitch.push((first?.69:1.04)*lift*(1-land));q.footYaw.push(yaw+k*.12);
  q.support[i]=Math.max(1-lift,land);
  q.handGrips.push(0);q.gestures.push(1-.83*off);q.hands.push(hand);
  q.shoulders.push(shoulderJoint);q.elbows.push(offset(mix(shoulderJoint,hand,.47),yaw,k*.155,-.055,-.092));
 }
 const f=s(0,.23);
 if(f===1)return q;
 const merged=blend(p,q,f);
 merged.parcel.visible=false;merged.climbing=true;merged.support=q.support;
 merged.sink=lerp(p.sink??depth,q.sink,f);
 return merged;
}

// Rejoin the normal gait only after both shoes have cleared the opening.
// Restore that exact route sample when the result strip appears.
export function rejoinTime(a,plan){
 if(TYPES[a.id].car){
  // A late opening can extend past the usual boarding approach. Resume
  // on the curb side of the rim, before the passenger sits down.
  const curb=plan.pitCenter[2]-(plan.pitCenter[4]??1.29)-.34;
  let local=TYPES[a.id].dur-2.31;
  while(local<TYPES[a.id].dur-1.93&&samplePose({...a,local}).hips[2]>curb)local+=.05;
  return local;
 }
 if(isRider(a.id))return 5.96;
 const z=exitSpot(plan).clear[2]-1.54;
 let local=a.local;
 while(local<TYPES[a.id].dur+1&&samplePose({...a,local}).hips[2]>z)local+=.08;
 return local;
}
export function leavePit(p,a,plan,t,reduced,peer){
 const {lead,climb,peerLead,peerSpan}=plan.exit;
 const start=peer?peerLead:lead,span=peer?peerSpan:climb;
 if(t<=start)return aftermath(p,plan,t,reduced,peer);
 const u=sat((t-start)/span);
 const q=climbPose(p,plan,peer,u,reduced);
 if(u<1)return q;
 const {clear,yaw}=exitSpot(plan,peer),age=t-start-span;
 const tired=plan.exit.tier===2,rest=tired?.83:.59;
 const check=pulse(age,0,.26,rest-.17,rest+.22);
 const side=peer?-1:1;
 const slump=check*(tired?.206:.073);
 for(const joint of [q.hips,q.head,q.shoulder,q.chest,...q.kneeStarts,...q.hands,...q.elbows,...q.shoulders]){
  joint[1]-=slump;
  if(joint===q.head||joint===q.shoulder||joint===q.chest)joint[2]-=slump*.88;
 }
 q.look=look(yaw+side*1.32*check,-.13-.24*check);
 q.twist=side*.44*check;
 const hand=peer?0:1;
 q.hands[hand]=mix(q.hands[hand],tired?q.knees[hand]:offset(q.shoulder,yaw,side*.34,.08,-.22),check);
 q.gestures[hand]=Math.max(q.gestures[hand],check);
 if(age<=rest)return q;
 const next={...a,local:plan.resumeAt??rejoinTime(a,plan)};
 const target=peer?partnerPose(next):samplePose(next,0,{empty:true});
 const dx=target.hips[0]-clear[0],dz=target.hips[2]-clear[2];
 const length=Math.hypot(dx,dz),heading=Math.atan2(dx,dz);
 const f=sat((age-rest)/(plan.duration-start-span-rest));
 const v=f<.2?f*f/.36:(f-.10)/.90;
 const turn=yaw+angle(yaw,heading)*smooth(f/.31);
 const stride=travelPose(clear[0]+dx*v,clear[2]+dz*v,turn,age-rest,true,{length,u:v,heading,pace:.49});
 stride.run=smooth(f/.38);stride.parcel.visible=false;stride.board=q.board;
 delete q.kneePoles;
 const gait=blend(q,stride,smooth(f/.28));
 const result=blend(gait,target,smooth((f-.68)/.32));
 result.parcel.visible=false;result.fleeing=true;result.sink=0;
 return result;
}

// Special endings still own the final pose. Keep the smoke source, the
// police destination and the ghost attached to the same performance clock.
export function stageSpecial(p,a,plan,t,reduced,peer){
 const {lead,climb,peerLead,peerSpan}=plan.exit;
 const start=peer?peerLead:lead,span=peer?peerSpan:climb;
 if(!Number.isFinite(start)||t<=start||t>=start+span+.42)return p;
 const u=sat((t-start)/span);
 const dispatch=p.dispatch,board=p.board;
 const q=climbPose(p,plan,peer,u,reduced);
 if(u<1){
  if(peer&&plan.kit!==7)q.fleeing=plan.kit!==8;
  return q;
 }
 const f=smooth((t-start-span)/.42);
 delete q.kneePoles;
 const result=blend(q,p,f);
 result.dispatch=dispatch;result.board=board;result.sink=0;
 result.fleeing=p.fleeing;result.concern=p.concern;
 return result;
}
