import {bodyFor,isFull} from '../game/cast.mjs';
import {exitSpot} from './pit-sequence.mjs';
import {patrolTime as cue} from '../game/patrol.mjs';
import {CAM,VIEW,PORCH,porchFloor} from '../render/doorcam.mjs';
import {angle,smooth,mix,offset,lerp} from './stride.mjs';
import {samplePose,movePose} from './pickup.mjs';
import {trackedCarX} from './knockout.mjs';

const hatHeight=id=>['motorbike','cruiser','scooter'].includes(id)?.044:0;
function base(p,a,plan,t,peer){
 if(a.inCar)movePose(p,trackedCarX(a,t));
 const [x,,z]=p.hips;
 if(plan.pitCenter&&!plan.linked){
  const [x,ground,z]=exitSpot({...plan,pitCenter:plan.site??plan.pitCenter},peer).clear;
  return {x,ground,z:z-(peer?.43:0),origin:p.parcel.center.slice(),side:1};
 }
 if(peer&&plan.partnerDispatch&&!plan.linked){
  const first=plan.partnerDispatch;
  // Stagger along the curb as well as in depth, so the second surrender
  // remains readable from the fixed porch lens.
  const otherX=first.x-1.02,otherZ=Math.max(-1.63,first.z-1.32);
  return {x:otherX,z:otherZ,ground:porchFloor(otherX,otherZ),origin:p.parcel.center.slice(),side:first.side};
 }
 const car=a.inCar||p.sitting>0;
 const bx=plan.pitCenter?.[0]??x,bz=plan.pitCenter?.[2]??z;
 const side=p.steer||p.board&&Math.hypot(bx-p.board.x,bz-p.board.z)<1.45?-1:1;
 const targetX=bx+(peer?-1.62:side*.06)-p.steer*.64;
 const destination=car?VIEW.lane[2]+2.05:Math.min(bz+1.02*p.steer,PORCH.stepOne-.71);
 const targetZ=destination+(peer?.95:0);
 const origin=p.parcel.center.slice();
 const ground=porchFloor(targetX,targetZ);
 return {x:targetX,z:targetZ,ground,origin,side};
}
// Hands rise to the temples, knees meet the ground, then the torso lowers.
// Timings are relative to the second burst when used in a pit.
export function surrender(p,a,plan,t,reduced,peer=false){
 const spot=base(p,a,plan,t,peer);
 const {x,z,ground,side}=spot;
 // Keep the original bearing through the climb's initial turn. Rotating
 // toward the officer at the same time can reverse the shortest arc by
 // half a turn in one frame. The latest handoff finishes before 1.45 s.
 const leave=plan.pitCenter?smooth((t-1.45)/.43):smooth((t-.22)/1.04),shock=smooth((t-.18)/.17)*(1-smooth((t-.43)/.7));
 const lift=smooth((t-2.23)/.81),cover=smooth((t-3.02)/.62);
 const kneel=smooth((t-3.73)/.87),lay=smooth((t-4.48)/1.06),flat=smooth((t-4.95)/.61);
 const yaw=p.yaw+angle(p.yaw,side*.91)*leave;
 const turn=yaw+angle(yaw,side*1.58)*kneel;
 const pitch=-.15*shock+.19*kneel+1.38*lay;
 const broad=isFull(bodyFor(a,peer));
 const hips=mix(p.hips,[x-side*.26*lay,ground+lerp(.965-.52*kneel,broad?.26:.19,lay),z],leave);
 const local=(dx,y,dz)=>offset(hips,turn,dx,y,dz);
 const shoulder=mix(p.shoulder,local(0,.493*Math.cos(pitch),.493*Math.sin(pitch)),leave);
 shoulder[1]=lerp(shoulder[1],ground+(broad?.262:.205),flat);
 const head=mix(p.head,offset(shoulder,turn,0,.213*Math.cos(pitch),.213*Math.sin(pitch)),leave);
 head[1]=lerp(head[1],ground+.158+hatHeight(a.id)*.4,flat);
 const gaze=turn-side*flat*.48;
 const look=mix(p.look,[Math.sin(gaze)*Math.cos(pitch),-Math.sin(pitch),Math.cos(gaze)*Math.cos(pitch)],leave);
 const parcel=p.parcel;
 parcel.visible=!peer&&t<cue.burst;
 for(let i=0;i<2;i++){
  const k=2*i-1,step=plan.pitCenter?leave:smooth((t-.22-.27*i)/.72);
  const target=local(k*(.14+.04*lay),0,-.036*k-.42*kneel-.464*lay);
  target[1]=ground+.079+.034*kneel+.123*Math.sin(Math.PI*step);
  p.feet[i]=mix(p.feet[i],target,step);
  p.footYaw[i]+=angle(p.footYaw[i],turn+k*.12)*step;
  p.footPitch[i]=lerp(p.footPitch[i],1.13*kneel,step);
  p.knees[i]=mix(p.knees[i],local(k*.135,-.41+.31*lay,.13*kneel-.52*lay),leave);
  p.kneeStarts[i]=mix(p.kneeStarts[i],local(k*.11,0,0),leave);
  p.shoulders[i]=mix(p.shoulders[i],offset(shoulder,turn,k*.2,0,0),leave);
  const idle=local(k*(.32+.18*shock),.07+.46*shock,.19);
  const up=offset(shoulder,turn,k*.35,.42,.14);
  const temple=offset(head,turn,k*(plan.linked?.024:.079),.116*Math.cos(pitch)+.116*Math.sin(pitch),
   .065*Math.sin(pitch)-(.108+hatHeight(a.id))*Math.cos(pitch));
  const hands=mix(mix(idle,up,lift),temple,cover);
  p.hands[i]=mix(p.hands[i],hands,smooth((t-.18)/.48));
  p.elbows[i]=offset(shoulder,turn,k*.42,.11*cover,.096);
  p.handGrips[i]*=1-leave;p.gestures[i]=lift;
 }
 const expression={...p.expression,blink:flat,open:shock*.85+.22*leave*(1-flat),brow:.017*leave,check:0};
 return Object.assign(p,{hips,shoulder,head,chest:mix(hips,shoulder,.68),yaw:turn,look,
  forward:[Math.sin(turn),0,Math.cos(turn)],weight:0,steps:[],run:0,walk:0,beats:0,expression,
  crouch:p.crouch*(1-leave),hipTurn:0,twist:0,grip:p.grip*(1-leave),steer:p.steer*(1-leave),
  recoil:shock*(reduced?.25:1),check:0,shield:0,brace:0,pelvisPitch:pitch,prone:flat,
  sink:(p.sink||0)*(1-leave),sitting:p.sitting*(1-leave),seated:false,dispatch:spot});
}
// Foot targets are specified in the parked bike's local coordinates.
// The supporting boot stays down while the opposite boot clears the saddle.
function through(t,keys){
 let a=keys[0];
 for(const b of keys.slice(1)){
  if(t<=b[0])return mix(a.slice(1),b.slice(1),smooth((t-a[0])/(b[0]-a[0])));
  a=b;
 }
 return a.slice(1);
}
export function officerPose(spot,t,reduced){
 const k=spot.side;
 const u=smooth((t-.48)/1.76),lift=smooth((t-2.25)/.47),stand=smooth((t-3.02)/.57);
 const step=smooth((t-3.48)/.75),pose=smooth((t-3.57)/.60);
 const x=spot.x+k*(2.01+8.3*(1-u)),z=spot.z-.92-Math.max(.8,spot.z+2.27)*(1-u*u);
 const brake=Math.sin(Math.PI*smooth((t-1.83)/.52));
 const angleIn=-k*(1.55-.36*u);
 const board={x,z,floor:porchFloor(x,z),travel:8.3*u+1.89*u*u,time:t,yaw:angleIn,reduced,lean:k*(.086*Math.sin(Math.PI*u)+.058*lift),dip:.031*brake,steerAngle:-k*.21*stand};
 const p=samplePose({id:'motorbike',local:1.5,route:2});
 const at=(side,h,fwd)=>offset([x,board.floor,z],angleIn,k*side,h,fwd);
 const turn=lerp(angleIn,-k*1.58,step);
 const rock=Math.sin(lift*Math.PI);
 const hips=at(...through(t,[[2.18,0,.846-.023*brake,-.084],[2.53,.115,.94,-.065],
  [2.91,.265,1.005,-.036],[3.25,.43,.964,-.05],[3.55,.545,.929,.105],
  [3.87,.685,.957,.414],[4.21,.704,.936,.774]]));
 const local=(a,b,c)=>offset(hips,turn,a,b,c);
 const shoulder=local(k*(.095*lift*(1-stand)+.044*rock),.486-.057*lift*(1-stand),.126*(1-stand)+.107*lift*(1-stand)+.043*pose);
 const kneePoles=[];
 for(let i=0;i<2;i++){
  const j=i*2-1,near=j===k;
  const key=near?
    [[2.07,.241,.33,.149],[2.27,.375,.239,.08],[2.47,.475,.076,.042],[3.46,.475,.076,.042],
     [3.68,.778,.192,.261],[3.88,.893,.076,.596]]:
    [[2.43,-.246,.33,.15],[2.64,-.405,.718,-.371],[2.89,-.284,1.155,-.718],
     [3.05,.038,1.226,-.781],[3.22,.456,1.064,-.652],[3.43,.527,.349,-.164],[3.56,.515,.076,.161],
     [3.83,.515,.076,.161],[4.046,.533,.19,.571],[4.235,.546,.076,.88]];
  const coord=through(t,key),foot=at(...coord);
  if(coord[1]<.20)foot[1]+=porchFloor(foot[0],foot[2])-board.floor;
  const sweep=near?0:smooth((t-2.43)/.37)*(1-smooth((t-3.17)/.34));
  // Swing the bent knee out over the seat, never through the fuel tank.
  const swing=Math.PI*smooth((t-2.77)/.56);
  const pole=near?at(.702,.65,.71):at(.128-.81*Math.cos(swing),.65+.36*sweep+.50*Math.sin(swing),.71-.659*sweep);
  kneePoles.push(mix(pole,local(j*.21,-.356,.51),step));
  p.feet[i]=foot;p.footYaw[i]=turn+j*.13-k*.65*sweep;p.footPitch[i]=.12*sweep;
  p.shoulders[i]=offset(shoulder,turn,j*.2,0,0);
  const free=smooth((t-(near?3.01:2.46))/.50);
  const h=mix(at(near?.302:-.302,1.05,.36),local(j*.283,-.31+.12*sweep,.18),free);
  h[1]+=.15*Math.sin(Math.PI*free);
  p.hands[i]=mix(h,local(j*.041,.338,.53),pose);
  p.handGrips[i]=0;p.gestures[i]=pose;
 }
 const gaze=turn+angle(turn,-k*1.51)*smooth((t-2.69)/.88);
 return Object.assign(p,{board,hips,shoulder,kneePoles,chest:mix(hips,shoulder,.68),head:offset(shoulder,turn,0,.21,.028),
  yaw:turn,look:[Math.sin(gaze),-.12-.29*pose,Math.cos(gaze)],hipTurn:0,weight:0,steer:1-lift,
  walk:0,run:0,twist:0,grip:0,beats:0,steps:[],fist:pose,guard:pose});
}
