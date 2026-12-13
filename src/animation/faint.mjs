import {isRider,TYPES} from '../game/cast.mjs';
import {L} from '../i18n/index.mjs';
import {carTravel} from '../game/core.mjs';
import {CAM,PORCH,VIEW,porchFloor} from '../render/doorcam.mjs';
import {angle,lerp,mix,offset,smooth} from './stride.mjs';
import {DEVIL,devilTime} from '../game/devil.mjs';

export function terrorPlan(sex,at=0){
 const cry=L.cries[sex==='f'?8:7];
 return {kit:DEVIL,kind:'terror',key:sex+'-terror',rate:1,delay:at+devilTime.scream,
  duration:at+devilTime.end,release:at+.42,said:false,cry,text:cry,feeling:'scream',
  // 50 ms envelopes exported from the two takes by tools/devil-audio.py.
  mouth:sex==='m'?'788999999999999999999999999999999978998635999999999997665631':
   '599899999998999999999999999999999999999836999999999999999951'};
}

// Hip, upper back and head supports in metres, measured on the dressed
// meshes. A jacket, backpack or helmet changes the resting plane.
export const supports={
 varsity:[.160,.106,.149],beret:[.160,.106,.177],ranger:[.205,.124,.196],
 wrap:[.200,.120,.195],retro:[.160,.106,.150],courier:[.160,.195,.189],rally:[.160,.106,.168],
 cruiser:[.207,.125,.167],runner:[.160,.110,.179],duo:[.160,.113,.137],
 sprinter:[.160,.166,.157],car_team:[.160,.175,.137],
 cautious:[.160,.184,.156],scooter:[.160,.195,.222],
 motorbike:[.160,.113,.167],impostor:[.200,.124,.206],
 scout:[.207,.211,.139],boss:[.207,.191,.139]
};

// The same visitor removes a loose hat on a bike or a pack in a car.
export function supportsFor(a){
 const base=supports[a.model]??supports[a.id]??supports.sprinter;
 if(isRider(a.id)&&['varsity','wrap','beret','ranger','retro'].includes(a.model))
  return [base[0],base[1],.168];
 if(TYPES[a.id]?.car){
  if(a.model==='courier')return [.160,.112,.189];
  if(a.model==='rally')return [.160,.106,.149];
 }
 return base;
}

// Use the same pose clock for the face, skin, foam and the share camera.
// A startled rider steps clear of the bike. At a car, fall beside the door.
export function faint(p,a,plan,t,reduced){
 const rise=smooth(t/.55),reach=smooth((t-.2)/.54);
 const age=t-devilTime.fall;
 // Lose balance, bend at the knees, then roll the back and head down.
 // The last small heel slide keeps the legs from locking at impact.
 const step=smooth((age+.53)/.88),turn=smooth((age+.43)/.88);
 const slump=smooth((age+.30)/.83),fold=smooth((age+.004)/.61);
 const fall=smooth((age-.063)/.69),heels=smooth((age+.025)/.83);
 const rest=smooth((age-.35)/.42);
 const shut=smooth((t-devilTime.foam-.05)/.46);
 const shake=rise*(1-smooth((age+.63)/.62))*(reduced?.15:1);
 const jolt=shake*(Math.sin(63*t)+.41*Math.sin(85*t));
 if(a.inCar){
  const dx=carTravel(a);
  for(const point of [p.hips,p.head,p.shoulder,...p.feet,...p.hands,...p.knees,...p.kneeStarts,...p.shoulders,...p.elbows])point[0]+=dx;
 }
 const start=p.hips,car=a.inCar||p.sitting>0;
 const x=plan.pitCenter?.[0]??(start[0]-.68*p.steer);
 const z=plan.pitCenter?.[2]??(car?Math.max(start[2],VIEW.lane[2]+1.76):start[2]+.58*p.steer);
 const sink=plan.pit?plan.depth:0;
 // Avoid straddling the three stair heights. Stagger back onto the
 // path before falling across it. A pit has its own fixed centre.
 const standZ=z-.048*rise;
 const landZ=plan.pit?standZ:Math.min(standZ,PORCH.stepOne-.72);
 const travel=standZ-landZ;
 const floor=lerp(porchFloor(x,standZ),porchFloor(x,landZ),step)-sink;
 const face=Math.atan2(CAM.from[0]-x,CAM.from[2]-z);
 const front=p.yaw+angle(p.yaw,face)*rise;
 const yaw=front+angle(front,-1.59-.38*p.steer)*turn;
 const [waist,backHeight,headHeight]=supportsFor(a);
 const h=lerp(.976+.011*jolt,waist,fold)-.006*Math.sin(Math.PI*rest);
 const back=plan.pit?0:(.35-.23*p.steer)*fold;
 const hips=mix(start,[x+.013*jolt+back,floor+h,lerp(standZ,landZ,step)],rise);
 const local=(side,y,fwd)=>offset(hips,yaw,side,y,fwd);
 const pitch=.066*rise+.025*jolt+1.497*fall;
 const slope=Math.asin((waist-backHeight)/.378)*rest;
 // The bind pose already leans back slightly from Hips to Spine.
 const pelvisPitch=-1.418*fall-slope;
 const up=(side,y,fwd)=>local(side,y*Math.cos(pitch)+fwd*Math.sin(pitch),fwd*Math.cos(pitch)-y*Math.sin(pitch));
 const shoulder=mix(p.shoulder,up(.017*jolt,.49,0),rise);
 const head=mix(p.head,up(.022*jolt,.712,.012),rise);
 shoulder[1]-=.49*Math.sin(slope);
 head[1]=lerp(head[1],floor+headHeight,rest);
 const tilt=.12+.046*jolt+.11*shut+1.31*fall;
 const dir=yaw+.05*jolt;
 const look=mix(p.look,[Math.sin(dir)*Math.cos(tilt),Math.sin(tilt),Math.cos(dir)*Math.cos(tilt)],rise);
 const letGo=smooth((t-.21)/.23);
 const index=Math.floor((t-devilTime.scream)*20);
 const voice=Number(plan.mouth[index]??0)/9;
 const expression={blink:shut,gazeX:.002*jolt,gazeY:.003*shut,brow:.013*rise*(1-shut),
  open:rise*(.35+.65*voice)*(1-.42*shut),anger:0,check:0};
 for(let i=0;i<2;i++){
  const k=i*2-1;
  const near=i===1;
  const slide=heels*(near?.883:.862);
  const foot=local(k*(.14+.073*heels),0,k*.067*(1-heels)+slide);
  // Stagger the two foot plants instead of skating both shoes together.
  const plant=smooth((age+(near?.56:.30))/.54);
  foot[2]+=travel*(step-plant);
  const lift=Math.sin(Math.PI*plant)*Math.min(.105,travel*.25);
  const ground=lerp(porchFloor(x,standZ),porchFloor(x,landZ),plant);
  foot[1]=ground-sink+lerp(.078,.112,heels)+lift+.024*Math.sin(Math.PI*heels);
  p.feet[i]=mix(p.feet[i],foot,rise);
  p.footYaw[i]+=angle(p.footYaw[i],yaw+k*(.12+.09*heels))*rise;
  p.footPitch[i]=lerp(p.footPitch[i],-(near?1.33:1.21)*heels,rise);
  p.kneeStarts[i]=mix(p.kneeStarts[i],up(k*.116,-.005,-.012),rise);
  p.knees[i]=mix(p.knees[i],local(k*.169,-.44*(1-fold)+.06*fold+.23*Math.sin(Math.PI*fold),.07+.37*heels),rise);
  p.shoulders[i]=mix(p.shoulders[i],up(k*.20,.49,.01),rise);
  const arm=k*(.37+.03*jolt+.032*Math.sin(44*t+i)*shake);
  const side=mix(up(k*.39,-.075,.08),local(k*(near?.51:.572),.061-h,near?.028:-.04),fall);
  // Sweep the wrist in front of the body. A straight line crosses the
  // shoulder axis and reverses the elbow during the descent.
  const arc=Math.sin(Math.PI*slump);
  const hand=offset(mix(up(arm,1.078+k*.025*jolt,.10),side,slump),yaw,k*.045*arc,0,.405*arc);
  p.hands[i]=mix(p.hands[i],hand,reach);
  p.elbows[i]=mix(p.elbows[i],mix(p.shoulders[i],p.hands[i],.5),reach);
  p.handGrips[i]*=1-letGo;p.gestures[i]=reach*(1-slump);
 }
 p.parcel.visible=t<.42&&!a.inCar;
 return Object.assign(p,{hips,head,shoulder,chest:mix(hips,shoulder,.68),look,yaw,sink,expression,
  forward:[Math.sin(yaw),0,Math.cos(yaw)],steps:[],faint:fall,rest,pelvisPitch,headSupport:floor+headHeight,grip:p.grip*(1-letGo),
  twist:.026*jolt,hipTurn:0,walk:0,run:0,beats:0,weight:0,crouch:p.crouch*(1-rise),
  recoil:rise*(1-shut),check:0,brace:0,shield:0,steer:p.steer*(1-letGo)});
}
