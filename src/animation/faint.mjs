import {L} from '../i18n/index.mjs';
import {carTravel} from '../game/core.mjs';
import {CAM,VIEW,porchFloor} from '../render/doorcam.mjs';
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

// Use the same pose clock for the face, skin, foam and the share camera.
// A startled rider steps clear of the bike. At a car, fall beside the door.
export function faint(p,a,plan,t,reduced){
 const rise=smooth(t/.55),reach=smooth((t-.2)/.54);
 const fall=smooth((t-devilTime.fall)/.82),slump=smooth((t-devilTime.fall+.16)/.65);
 const shut=smooth((t-devilTime.foam-.05)/.46);
 const shake=rise*(1-slump)*(reduced?.15:1);
 const jolt=shake*(Math.sin(63*t)+.41*Math.sin(85*t));
 if(a.inCar){
  const dx=carTravel(a);
  for(const point of [p.hips,p.head,p.shoulder,...p.feet,...p.hands,...p.knees,...p.kneeStarts,...p.shoulders,...p.elbows])point[0]+=dx;
 }
 const start=p.hips,car=a.inCar||p.sitting>0;
 const x=plan.pitCenter?.[0]??(start[0]-.68*p.steer);
 const z=plan.pitCenter?.[2]??(car?Math.max(start[2],VIEW.lane[2]+1.76):start[2]+.58*p.steer);
 const sink=plan.pit?lerp(p.sink,.54,rise):0;
 const floor=porchFloor(x,z)-sink;
 const face=Math.atan2(CAM.from[0]-x,CAM.from[2]-z);
 const yaw=p.yaw+angle(p.yaw,face)*rise-(1.53+.39*p.steer)*fall;
 // Keep the waist behind the knees while the legs fold. The heels
 // slide out as the back rolls onto the floor, not after the hips land.
 const fold=smooth((t-devilTime.fall+.05)/.82);
 const h=lerp(.976+.011*jolt,.137,fold);
 const hips=mix(start,[x+.013*jolt+.17*fall,floor+h,z-.048*rise],rise);
 const local=(side,y,fwd)=>offset(hips,yaw,side,y,fwd);
 const pitch=.066*rise+.025*jolt+1.45*fall;
 // The bind pose already leans back slightly from Hips to Spine.
 const pelvisPitch=-1.37*fall;
 const up=(side,y,fwd)=>local(side,y*Math.cos(pitch)+fwd*Math.sin(pitch),fwd*Math.cos(pitch)-y*Math.sin(pitch));
 const shoulder=mix(p.shoulder,up(.017*jolt,.49,0),rise);
 const head=mix(p.head,up(.022*jolt,.712,.012),rise);
 const tilt=.12+.046*jolt+.11*shut+1.17*fall;
 const dir=yaw+.05*jolt;
 const look=mix(p.look,[Math.sin(dir)*Math.cos(tilt),Math.sin(tilt),Math.cos(dir)*Math.cos(tilt)],rise);
 const letGo=smooth((t-.21)/.23);
 const index=Math.floor((t-devilTime.scream)*20);
 const voice=Number(plan.mouth[index]??0)/9;
 const expression={blink:shut,gazeX:.002*jolt,gazeY:.003*shut,brow:.013*rise*(1-shut),
  open:rise*(.35+.65*voice)*(1-.42*shut),anger:0,check:0};
 for(let i=0;i<2;i++){
  const k=i*2-1;
  const foot=local(k*(.14+.076*fall),0,k*lerp(.067,.018,fold)+.854*fold);
  foot[1]=porchFloor(foot[0],foot[2])-sink+.079;
  p.feet[i]=mix(p.feet[i],foot,rise);
  p.footYaw[i]+=angle(p.footYaw[i],yaw+k*(.12+.28*fall))*rise;
  p.footPitch[i]=lerp(p.footPitch[i],-1.42*fall,rise);
  p.kneeStarts[i]=mix(p.kneeStarts[i],up(k*.116,-.005,-.012),rise);
  p.knees[i]=mix(p.knees[i],local(k*.132,-.44*(1-fold)+.09*fold+.23*Math.sin(Math.PI*fold),.07+.35*fold),rise);
  p.shoulders[i]=mix(p.shoulders[i],up(k*.20,.49,.01),rise);
  const arm=k*(.37+.03*jolt+.032*Math.sin(44*t+i)*shake);
  const hand=mix(up(arm,1.078+k*.025*jolt,.10),local(k*.54,.142-h,-.10+k*.18),slump);
  p.hands[i]=mix(p.hands[i],hand,reach);
  p.elbows[i]=mix(p.elbows[i],mix(p.shoulders[i],p.hands[i],.5),reach);
  p.handGrips[i]*=1-letGo;p.gestures[i]=reach*(1-slump);
 }
 p.parcel.visible=t<.42&&!a.inCar;
 return Object.assign(p,{hips,head,shoulder,chest:mix(hips,shoulder,.68),look,yaw,sink,expression,
  forward:[Math.sin(yaw),0,Math.cos(yaw)],steps:[],faint:fall,pelvisPitch,grip:p.grip*(1-letGo),
  twist:.026*jolt,hipTurn:0,walk:0,run:0,beats:0,weight:0,crouch:p.crouch*(1-rise),
  recoil:rise*(1-shut),check:0,brace:0,shield:0,steer:p.steer*(1-letGo)});
}
