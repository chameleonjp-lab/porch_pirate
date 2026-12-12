import {words} from '../i18n/index.mjs';
import {LOVE,loveTime as cue} from '../game/love.mjs';
import {newSeed} from '../game/paint-contact.mjs';
import {carTravel} from '../game/core.mjs';
import {CAM,PORCH,VIEW,porchFloor} from '../render/doorcam.mjs';
import {angle,lerp,mix,offset,smooth} from './stride.mjs';
import {supports} from './faint.mjs';

export function knockoutPlan(sex,at=0){
 return {kit:LOVE,streamerSeed:newSeed(),kind:'knockout',key:sex+'-ko',rate:1,delay:at+cue.hit,
  duration:at+cue.end,release:at+cue.release,cry:words.tabs[7],text:words.tabs[7],mouth:'',said:false};
}

// Follow the last stretch of the lane in the reaction shot. Keep the
// car, passenger, dropped carton and shadows in one camera-relative frame.
// Radio range and timing still use the full distance along the route.
export function trackedCarX(a,t){
 const travel=carTravel(a);
 return travel-Math.max(0,travel-1.18)*smooth(t/.51);
}

// Anticipate, hold contact, buckle, then settle. Derive each pose from the
// route sample so pausing, slow playback and the share camera agree.
export function knockout(p,a,plan,t,reduced){
 const rise=smooth(t/.51),snap=smooth((t-cue.hit)/.145);
 const letGo=smooth((t-cue.hit-.09)/.28),fallAge=t-cue.fall;
 const lean=smooth((fallAge+.14)/.75),fold=smooth(fallAge/.58);
 const land=smooth((fallAge-.34)/.34),slide=smooth((fallAge+.01)/.75);
 const kick=snap*(1-smooth((t-.89)/.44))*(reduced?.28:1);
 const spring=Math.sin(Math.PI*fold);
 const pit=!!plan.pit,car=a.inCar||p.sitting>0;
 if(a.inCar){
  const travel=trackedCarX(a,t);
  for(const v of [p.hips,p.head,p.shoulder,p.parcel.center,...p.feet,...p.hands,...p.shoulders,...p.knees,...p.kneeStarts,...p.elbows])v[0]+=travel;
 }
 const start=p.hips;
 const x=plan.pitCenter?.[0]??(start[0]-.73*p.steer);
 const z=plan.pitCenter?.[2]??(car?Math.max(start[2],VIEW.lane[2]+1.82):start[2]+.84*p.steer);
 // Move off the steps in two foot plants before the back touches down.
 const step=smooth((t-.86)/.92),travel=pit?0:Math.max(0,z-PORCH.stepOne+.63);
 const endZ=z-travel;
 const floor=lerp(porchFloor(x,z),porchFloor(x,endZ),step);
 const face=Math.atan2(CAM.from[0]-x,CAM.from[2]-z);
 const yaw=p.yaw+angle(p.yaw,face-1.03)*rise;
 const turn=yaw+angle(yaw,-1.57)*step;
 const [waist,back,skull]=supports[a.model]??supports[a.id]??supports.sprinter;
 const sink=pit?plan.depth:0;
 const lift=.036*kick-.049*Math.sin(Math.PI*step);
 const height=lerp(.963+lift,pit?.32:waist,fold);
 const hips=mix(start,[x+(pit?.12:.23)*snap+(pit?.24:.22)*fold,floor+height-sink,z-travel*step],rise);
 const local=(side,y,fwd)=>offset(hips,turn,side,y,fwd);
 const slope=pit?0:Math.asin((waist-back)/.378)*land;
 const pitch=lerp(-.075+.34*kick+.12*snap,pit?1.31:1.564,lean);
 const up=(side,y,fwd)=>local(side,y*Math.cos(pitch)+fwd*Math.sin(pitch)-y*Math.sin(slope),fwd*Math.cos(pitch)-y*Math.sin(pitch));
 const shoulder=mix(p.shoulder,up(0,.49,0),rise);
 const head=mix(p.head,up(0,.71,.014),rise);
 const rest=pit?0:land;
 head[1]=lerp(head[1],floor+skull,rest);
 const tilt=lerp(-.54+.67*snap+.47*kick,pit?1.22:1.54,lean);
 const gaze=turn+.19*(1-lean);
 const look=mix(p.look,[Math.sin(gaze)*Math.cos(tilt),Math.sin(tilt),Math.cos(gaze)*Math.cos(tilt)],rise);
 const box=p.parcel;
 const reach=['boss','scout','impostor','cruiser'].includes(a.id)?.50:.445;
 // After launch, the loose ends do not chase the dropped parcel.
 const streamerOrigin=offset([x,porchFloor(x,z)+.963-(pit?plan.depth:0),z],face-1.03,-.025,.291,reach);
 box.center=mix(box.center,local(-.025,.165-.105*letGo,reach+.065*letGo),rise);
 box.yaw+=angle(box.yaw,turn)*rise;
 box.tilt=lerp(box.tilt,-.13-.12*letGo,rise);
 box.roll*=1-rise;
 box.visible=t<cue.release;
 box.grips=[-1,1].map(k=>offset(box.center,box.yaw,k*.204,-.019,0));
 for(let i=0;i<2;i++){
  const k=2*i-1,plant=smooth((t-.86-.25*i)/.61);
  const foot=local(k*(.133+.076*slide),0,k*.06*(1-slide)+(pit?.44:i?.88:.854)*slide);
  foot[2]+=travel*(step-plant);
  foot[1]=lerp(porchFloor(x,z),porchFloor(x,endZ),plant)+.078+.032*slide+
    .105*Math.sin(Math.PI*plant)+.034*spring-(pit?sink:0);
  p.feet[i]=mix(p.feet[i],foot,rise);
  p.footYaw[i]+=angle(p.footYaw[i],turn+k*(.12+.1*slide))*rise;
  p.footPitch[i]=lerp(p.footPitch[i],pit?0:-(i?1.33:1.21)*slide,rise);
  p.kneeStarts[i]=mix(p.kneeStarts[i],up(k*.116,-.005,-.012),rise);
  p.knees[i]=mix(p.knees[i],local(k*.167,-.42+.49*fold+.22*spring,.08+.37*slide),rise);
  p.shoulders[i]=mix(p.shoulders[i],up(k*.2,.49,.01),rise);
  // Wrists flare out as the carton drops. Land palms beside the torso.
  const fling=up(k*(.48+.06*kick),.68+.15*kick+.068*k,.27);
  const resting=pit?local(k*.34,.06,.24):local(k*(i?.51:.57),.061-height,i?.028:-.04);
  const hand=mix(fling,resting,lean);
  hand[2]+=.20*Math.sin(Math.PI*lean);
  p.hands[i]=mix(p.hands[i],mix(box.grips[i],hand,letGo),rise);
  p.elbows[i]=mix(p.elbows[i],mix(p.shoulders[i],p.hands[i],.5),rise);
  p.handGrips[i]=lerp(p.handGrips[i],1-letGo,rise);
  p.gestures[i]=letGo*(1-lean);
 }
 const expression={blink:snap,gazeX:0,gazeY:-.003*(1-snap),brow:.01*rise*(1-snap),
  open:rise*(.11+.64*kick+.2*(1-snap)),anger:0,check:0};
 return Object.assign(p,{streamerOrigin,streamerSeed:plan.streamerSeed,hips,head,shoulder,chest:mix(hips,shoulder,.68),look,yaw:turn,sink,expression,
  forward:[Math.sin(turn),0,Math.cos(turn)],steps:[],faint:pit?.82*lean:lean,rest,
  pelvisPitch:pit?-.87*lean:-1.418*lean-slope,headSupport:floor+skull,grip:rise*(1-letGo),
  twist:0,hipTurn:0,walk:0,run:0,beats:0,weight:0,crouch:p.crouch*(1-rise),
  recoil:kick,check:0,brace:0,shield:0,steer:p.steer*(1-rise)});
}
