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
 // Duck into the forearm after the box is gone. The upper body follows
 // a beat behind the hit, while the shoes stay planted on the pit floor.
 const brace=pulse(t,plan.release+.09,plan.release+.46,plan.exit.lead-.58,plan.exit.lead-.11);
 const duck=(reduced?.28:1)*brace*(k===2?.042:.078);
 const side=(peer?1:-1)*duck*.48;
 p.shoulder=offset(p.shoulder,yaw,side,-duck*.48,duck);
 p.chest=offset(p.chest,yaw,side*.68,-duck*.32,duck*.68);
 p.head=offset(p.head,yaw,side,-duck*.76,duck*1.52);
 p.shoulders=p.shoulders.map(v=>offset(v,yaw,side,-duck*.48,duck));
 p.expression.blink=Math.max(p.expression.blink,.9*echo,k===1?.8*wipe:0);
 p.expression.open=Math.max(p.expression.open,.88*echo);
 p.recoil=Math.max(p.recoil,flinch);
 p.look=mix(p.look,look(yaw+.19*sweep,.42*echo+(k===1?-.5:.11-duck*3)),Math.max(flinch,wipe));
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

// Coordinates are relative to the rim. The body first approaches the wall,
// braces a shoe, catches with one hand, then pulls the pelvis over the lip.
// Sideways separation matters: the rim curves away from each hand.
export function climbPose(p,plan,peer,u,reduced){
 const {edge,yaw,radius}=exitSpot(plan,peer),depth=plan.depth,{tier}=plan.exit;
 const [cx,,cz,rx=radius,rz=radius]=plan.pitCenter;
 const lip=side=>{
  const across=yaw===pi?(edge[0]-cx-side)/rx:(edge[2]-cz-side)/rz;
  return (yaw===pi?rz:rx)*Math.sqrt(Math.max(0,1-across*across))-radius;
 };
 const s=(lo,hi)=>smooth((u-lo)/(hi-lo));
 const gather=s(0,.237),lift=s(.095,.35),haul=s(.44,.725),cross=s(.678,.871),stand=s(.735,1);
 const slip=tier===2?pulse(u,.342,.409,.418,.536)*(reduced?.32:1):0;
 const strain=(reduced?0:1)*Math.sin(29*u)*pulse(u,.19,.28,.49,.7);
 const side=(peer?-1:1)*(.067*Math.sin(2*pi*u)+.008*strain-.047*haul*(1-stand));
 const low=.86-depth;
 const y=lerp(lerp(low,Math.min(.74-depth,-.33),gather),-.33,lift)
  -.131*slip+.566*haul+.063*cross+.621*stand;
 // Let the pelvis counterbalance the lifting leg. In a shared pit the
 // near wrist needs extra room on the shorter side of the curved opening.
 const reachBack=(plan.pitCenter[3]?.069:0)*pulse(u,.244,.32,.55,.67);
 const z=lerp(-radius,-.61,gather)+.165*lift+.108*haul+.472*cross+.315*stand
  -.027*slip-reachBack-.066*pulse(u,.428,.51,.659,.755);
 const hips=offset(edge,yaw,side,y,z);
 const bend=.13+.28*gather+.53*haul+.14*cross-.95*stand+.053*slip;
 const shoulder=offset(hips,yaw,-side*.64,.486*Math.cos(bend),.486*Math.sin(bend));
 const head=offset(shoulder,yaw,0,.199*Math.cos(.63*bend),.199*Math.sin(.63*bend));
 const q={...p,hips,shoulder,head,chest:mix(hips,shoulder,.68),yaw,
  look:look(yaw+.063*strain,.42-.91*haul+.39*stand),forward:look(yaw,0),
  pelvisPitch:.45*bend,hipTurn:0,twist:.105*Math.sin(2*pi*u),weight:0,
  point:0,fist:0,walk:0,run:0,grip:0,shield:0,steer:0,check:0,crouch:0,recoil:0,drop:0,brace:0,
  sitting:0,faint:0,rest:0,prone:0,steps:[],support:[0,0],kneePoles:[],palmSupport:[],
  hands:[],elbows:[],shoulders:[],kneeStarts:[],knees:[],feet:[],gestures:[],handGrips:[],footPitch:[],footYaw:[],
  sink:depth*(1-s(.28,.86)),climbing:u<1,parcel:{...p.parcel,visible:false},
  expression:{...p.expression,blink:slip*.75,brow:.014,open:.16+.29*slip}};
 for(let i=0;i<2;i++){
  const k=2*i-1,lag=peer?1-i:i,first=lag===0;
  const plant=first?s(.168,.316):s(.237,.372);
  const off=first?s(.646,.829):s(.719,.888);
  const joint=offset(shoulder,yaw,k*.201,0,0);
  const searching=offset(joint,yaw,k*.083,.165+.125*plant,.292);
  const palm=offset(edge,yaw,k*.307,.077,lip(k*.307)-.018);
  const hand=mix(mix(searching,palm,plant),offset(joint,yaw,k*.08,-.54,.18),off);
  hand[1]+=.069*Math.sin(pi*plant)+.132*Math.sin(pi*off);
  q.palmSupport[i]=plant*(1-off);
  // Keep the trailing foot against the inside wall until the leading
  // knee is high enough. Lift each toe clear before advancing it.
  const step=first?s(.077,.235):s(.148,.321);
  const push=first?s(.232,.405):s(.236,.377);
  const hook=first?s(.447,.639):s(.563,.743);
  const land=first?s(.615,.819):s(.699,.945);
  const wallY=-depth+.077;
  const brace=lerp(wallY,Math.min(first?-.804:-.967,wallY+(first?.51:.37)),step);
  const ankleY=Math.max(wallY,y-.758,lerp(brace,first?-.84:-1.145,push)-slip*(first?.17:.058));
  const rear=lerp(-radius+.055,first?-.343:-.38,step);
  const ankle=offset(edge,yaw,k*(.145-.034*Math.sin(pi*hook))+side*step*(1-land),
   Math.min(y-.083,lerp(ankleY,.079,hook)+.035*Math.sin(pi*hook)+.103*Math.sin(pi*land)),
   lerp(lerp(rear,first?-.174:-.127,hook),.45+k*.097,land));
  const thigh=offset(hips,yaw,k*.119,-.018,0);
  const tuck=pulse(u,.15,.297,first?.556:.611,first?.735:.79);
  const kneeUp=first?pulse(u,.456,.557,.657,.834):pulse(u,.543,.657,.739,.903);
  const pole=offset(thigh,yaw,k*(.044+.198*tuck),-.028+(first?.66:.62)*kneeUp,.66-.423*tuck);
  q.kneePoles.push(pole);
  q.knees.push(offset(mix(ankle,thigh,.5),yaw,k*(.06+.18*tuck),hook*(1-stand)*.154,.12+.18*hook*(1-stand)));
  q.kneeStarts.push(thigh);q.feet.push(ankle);
  q.footPitch.push((first?.59:.81)*step*(1-hook));q.footYaw.push(yaw+k*(.09+.14*tuck));
  q.support[i]=Math.max(1-step,land);
  q.handGrips.push(0);q.gestures.push(1-.83*off);q.hands.push(hand);
  q.shoulders.push(joint);q.elbows.push(offset(mix(joint,hand,.47),yaw,k*.155,-.055,-.092));
 }
 const f=s(0,.235);
 if(f===1)return q;
 const merged=turnPose(p,q,f);
 merged.parcel.visible=false;merged.climbing=true;merged.support=q.support;
 merged.palmSupport=q.palmSupport;
 merged.kneeBlend=s(.01,.148);
 const leg=s(.04,.235);
 merged.kneePoles=q.kneePoles.map((v,i)=>mix(offset(merged.kneeStarts[i],merged.yaw,0,0,.68),v,leg));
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
 const slump=check*(tired?.152:.073);
 for(const joint of [q.hips,q.head,q.shoulder,q.chest,...q.kneeStarts,...q.hands,...q.elbows,...q.shoulders]){
  joint[1]-=slump;
  if(joint===q.head||joint===q.shoulder||joint===q.chest){joint[0]+=Math.sin(yaw)*slump*.88;joint[2]+=Math.cos(yaw)*slump*.88}
 }
 q.look=look(yaw+side*1.32*check,-.13-.24*check);
 q.twist=side*.44*check;
 const hand=peer?0:1;
 const palm=tired?offset(q.knees[hand],yaw,side*.012,.083,.046):offset(q.shoulder,yaw,side*.34,.08,-.22);
 q.hands[hand]=mix(q.hands[hand],palm,check);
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

// Interpolating opposite poses in world space cuts wrists and shoes through
// the torso. First rotate both sets of targets into the turning actor's frame.
function turnPose(a,b,f,raise=false){
 if(f<=0)return a;
 if(f>=1)return b;
 const yaw=a.yaw+angle(a.yaw,b.yaw)*f;
 function orient(p){
  const d=angle(p.yaw,yaw),[x,y,z]=p.hips;
  const swing=([X,Y,Z])=>offset(p.hips,d,X-x,Y-y,Z-z);
  const out={...p,yaw,expression:{...p.expression}};
  for(const k of ['shoulder','chest','head'])out[k]=swing(p[k]);
  for(const k of ['look','forward'])out[k]=offset([0,0,0],d,...p[k]);
  for(const k of ['hands','elbows','feet','knees','shoulders','kneeStarts'])out[k]=p[k].map(swing);
  out.footYaw=p.footYaw.map(v=>v+d);
  return out;
 }
 const first=orient(a),last=orient(b);
 const q=blend(first,last,f);
 if(raise)for(let i=0;i<2;i++){
  const arc=Math.sin(pi*f);
  q.hands[i]=offset(q.hands[i],yaw,(2*i-1)*.062*arc,0,.313*arc);
  q.feet[i][1]+=.075*Math.sin(pi*sat(2*f-i));
 }
 return q;
}

// Special endings still own the final pose. Keep the smoke source, the
// police destination and the ghost attached to the same performance clock.
export function stageSpecial(p,a,plan,t,reduced,peer){
 const {lead,climb,peerLead,peerSpan}=plan.exit;
 const start=peer?peerLead:lead,span=peer?peerSpan:climb;
 const yielding=plan.kit===7||plan.kit===8&&!peer;
 const recover=yielding?.67:.42;
 if(!Number.isFinite(start)||t<=start||t>=start+span+recover)return p;
 const u=sat((t-start)/span);
 const dispatch=p.dispatch,board=p.board;
 const q=climbPose(p,plan,peer,u,reduced);
 if(u<1){
  if(peer&&plan.kit!==7)q.fleeing=plan.kit!==8;
  return q;
 }
 const f=smooth((t-start-span)/recover);
 delete q.kneePoles;
 const result=turnPose(q,p,f,yielding);
 result.dispatch=dispatch;result.board=board;result.sink=0;
 result.fleeing=p.fleeing;result.concern=p.concern;
 return result;
}
