import {passerCue} from '../audio/passer.mjs';
import {angle,offset,smooth,sat,lerp,mix} from './stride.mjs';
import {travelPose,curbPath} from './travel.mjs';
import {blend} from './vehicle-reactions.mjs';
import {act} from './performance.mjs';
import {samplePose,bystanderPose,movePose} from './pickup.mjs';
import {TYPES,isRider} from '../game/cast.mjs';
import {carTravel} from '../game/core.mjs';
import {OWN_CAR,VIEW,porchFloor} from '../render/doorcam.mjs';
import {insidePit} from '../render/excavation.mjs';

const pi=Math.PI;
const face=(yaw,tilt=0)=>[Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)];
const ease=(t,start,span)=>smooth((t-start)/span);
const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const facing=(a,b)=>Math.atan2(b[0]-a[0],b[2]-a[2]);
const home=c=>[c.person.x,0,c.person.z];
const basePose=(a,plan,t,reduced)=>{
 const p=act(samplePose(a,0,{empty:t>=plan.duration}),a,plan,t,reduced);
 if(a.inCar)movePose(p,carTravel(a));
 return p;
};

// Choose the blocking once, before either person moves. Keep the side with
// the clearest view, avoiding parked vehicles and the lip of the excavation.
function place(origin,head,pose,board,plan,car){
 const {hips,feet}=pose;
 // A splayed leg can reach much farther than the pelvis. Leave room
 // for the kneeling leg and the forward foot beside a fallen visitor.
 function nearLeg(foot,point){
  const dx=foot[0]-hips[0],dz=foot[2]-hips[2];
  const u=sat(((point[0]-hips[0])*dx+(point[2]-hips[2])*dz)/Math.max(.001,dx*dx+dz*dz));
  return flat(point,mix(hips,foot,u))<.36;
 }
 let best=Infinity,chosen;
 for(const side of [-1,1])for(const arc of [0,.38,-.38,.82,-.82,1.23,-1.23]){
  const yaw=side*pi/2+arc;
  const goal=offset(head,yaw,.19,0,-.84);
  const [x,,z]=goal;
  const obstacle=(x<OWN_CAR[0]+1.32&&z>-.83)||car&&z<VIEW.lane[2]+1.27||
   (board&&Math.hypot(x-board.x,z-board.z)<.64)||insidePit(plan.pitCenter,x,z)||
   flat(goal,hips)<.61;
  const crowding=pose.head[1]<1.1&&feet.some(foot=>
   nearLeg(foot,offset(goal,yaw,.21,0,.40))||nearLeg(foot,offset(goal,yaw,-.29,0,.21)));
  const score=flat(origin,goal)*.64+Math.abs(arc)*1.34+(obstacle?30:0)+(crowding?6:0);
  if(score<best){best=score;chosen={goal,yaw,side}}
 }
 return chosen;
}
function anchor(a,plan,p){
 const rider=isRider(a.id)&&p.board&&a.local>5.69&&!plan.pit;
 const car=TYPES[a.id].car;
 if(!rider&&!car)return null;
 if(rider){
  const b=p.board,side=Math.cos(b.yaw)>0?-1:1;
  const [x,,z]=offset([b.x,0,b.z],b.yaw,.70*side,0,-.04);
  return {x,z,yaw:b.yaw-.35*side,side};
 }
 if(a.inCar||p.hips[2]<VIEW.lane[2]+1.64)
  return {x:VIEW.lane[0]+carTravel(a)-.64,z:VIEW.lane[2]+1.78,yaw:-.7};
 return null;
}

// Stop on a readable reaction pose. Finish the existing throw or climb
// first. A late press can catch the thief already on the way back up.
export function beginResponse(c,a,plan,now,reduced=false){
 const hold=Math.max(now,plan.exit?.out!=null?plan.exit.out+.16:
  Math.max(Number.isFinite(plan.release)?plan.release+.18:0,plan.kind==='duck'?1.25:.71));
 const p=basePose(a,plan,hold,reduced),step=anchor(a,plan,p);
 const settled=step?travelPose(step.x,step.z,step.yaw,0):p;
 const low=sat((1.53-settled.head[1])/1.16);
 const target=offset(settled.head,settled.yaw,0,0,.1-.32*low);
 const {goal,yaw,side}=place(home(c),target,settled,p.board,plan,TYPES[a.id].car);
 const length=flat(goal,home(c));
 // Short corrective steps are a shuffle, not a U-turn and a second
 // reversal. Ease into a full travelling stride only on longer approaches.
 const tangent=facing(home(c),goal);
 const heading=yaw+angle(yaw,tangent)*smooth((length-.66)/1.28);
 const approach=Math.max(.40,length/2.56+.15);
 const ready=hold+(step ? (step.side ? .84 : .91) : .05);
 const hit=Math.max(c.at+1.68,ready+.74,now+.22+approach+.83);
 const run=hit+.60+.76*low;
 const x=settled.hips[0],z=settled.hips[2];
 const endZ=Math.min(z,-1.43);
 const lane=TYPES[a.id].car?Math.max(-1.69,endZ):endZ;
 const away=side*pi/2;
 const obstacle=step?.side&&side*(p.board.x-x)>.05;
 // A rider who stepped off beside a wheel must clear it before turning
 // across the lane. This path also defines each foot placement.
 const detour=obstacle?curbPath(x,z,side,p.board.motor?1.23:.77,.82):null;
 const sweep=lerp(.165,.215,low);
 // Frame the two marks once. The camera should not counteract the flinch.
 const walker=[goal[0],porchFloor(goal[0],goal[2])+1.65-.16*low,goal[2]];
 // Leave room on both sides for the wind-up and the immediate rebound.
 const marks={walker,thief:settled.head,raised:offset(walker,yaw,-.34,.32,-.47),
  rebound:offset(settled.head,yaw,0,.26,.19)};
 return {now,hold,step,hit,run,goal,yaw,side,length,heading,approach,low,x,z,lane,away,sweep,marks,
  start:hit-.83-approach,finish:run+2.39+(detour ? .52 : 0),board:p.board,detour,target};
}

function startled(c,age,lookAt,reduced){
 const p=bystanderPose(c.person),h=home(c);
 const yaw=p.yaw+angle(p.yaw,facing(h,lookAt))*ease(age,.03,.38);
 const stop=travelPose(h[0],h[2],yaw,age);
 const q=blend(p,stop,ease(age,0,.26),undefined,true);
 const flinch=Math.sin(pi*sat(age/.41))*(reduced?.35:1);
 q.look=face(yaw,-.12+.29*flinch);
 q.expression.anger=ease(age,.12,.25);
 q.expression.brow=-.012*q.expression.anger;
 q.expression.open=.12+.56*flinch;
 q.expression.blink=flinch;
 for(let i=0;i<2;i++){
  const k=2*i-1;
  q.hands[i]=mix(q.hands[i],offset(q.shoulder,yaw,k*.27,-.19+.23*flinch,.28),ease(age,0,.15));
  q.gestures[i]=ease(age,0,.19);
 }
 return q;
}
function attacker(c,b,t,subject,reduced){
 const h=home(c),age=t-b.hit;
 const wait=startled(c,t-c.at,c.target??b.target,reduced);
 const walk=t-b.start,u=sat(walk/b.approach);
 // A short ease at each end leaves the middle of a long approach at an
 // even cadence. Footfalls use the distance travelled, not the frame rate.
 const f=(u<.15?u*u/.30:u>.85?.85-(1-u)**2/.30:u-.075)/.85;
 const tip=mix(h,b.goal,f),turn=ease(walk,-.17,.32);
 const yaw=b.heading+angle(b.heading,b.yaw)*ease(u,.58,.42);
 const at=d=>{
  const u=sat(d/Math.max(.001,b.length)),point=mix(h,b.goal,u);
  return {x:point[0],z:point[2],yaw:b.heading+angle(b.heading,b.yaw)*ease(u,.58,.42)};
 };
 const next=travelPose(tip[0],tip[2],yaw,t,b.length<1.1,{length:b.length,u:f,heading:b.heading,finish:b.yaw,at,pace:.50});
 const p=blend(wait,next,turn,undefined,true);
 const anger=ease(t-b.now,0,.17);
 // The feet settle first. Lead the hand with the hips, then the chest.
 // Keep a non-zero slope right up to contact. Easing to rest at the
 // dressed head used to put the prop there several frames before the cue.
 const plant=ease(age,-.99,.40),lower=b.low*ease(age,-.38,.38)*(1-ease(age,.18,.56));
 const wind=ease(age,-.91,.44),power=reduced?.36:1;
 const phase=sat(1+age/b.sweep),swing=phase*phase*(1.55-.55*phase);
 const drive=ease(age,-b.sweep-.075,b.sweep+.075);
 const coil=ease(age,-.48,.23)*(1-drive)*power;
 const follow=ease(age,0,.067)*(1-ease(age,.067,.195))*power*(1-.88*b.low);
 const set=wind*(1-swing);
 const bounce=Math.sin(pi*.5*sat(age/.092))*(1-ease(age,.092,.22));
 const reset=ease(age,.31,.56);
 const action=wind*(1-reset);
 const tilt=.035+.73*lower+(.058-.104*(1-drive))*action-.11*coil+.092*follow;
 const twist=(-.16+.25*drive)*action-.20*coil+.13*follow;
 p.hipTurn+=-.095*coil+.07*follow;
 p.hips[1]-=.426*lower+.046*set+.026*coil+.032*follow;
 p.hips=offset(p.hips,p.yaw,-.043*set,0,action*lerp(-.082,.052,drive)-.036*coil+.028*follow);
 p.shoulder=mix(p.shoulder,offset(p.hips,p.yaw,0,.49*Math.cos(tilt),.49*Math.sin(tilt)),plant);
 p.chest=mix(p.hips,p.shoulder,.68);
 p.head=mix(p.head,offset(p.shoulder,p.yaw,0,.209,.105*lower),plant);
 p.twist+=twist;
 p.look=face(p.yaw+sat(turn)*Math.max(-.88,Math.min(.88,angle(p.yaw,facing(p.head,subject.head)))),-.10-.57*lower);
 p.expression={...p.expression,anger,brow:-.012*anger,open:anger*(.28+.49*action),blink:.44*bounce*power};
 p.fist=anger;
 p.shoulders=[-1,1].map(k=>offset(p.shoulder,p.yaw+p.twist,k*.205,0,0));
 for(let i=0;i<2;i++){
  const k=2*i-1;
  const stance=ease(age,-1.01+.07*i,.31)*(1-ease(age,.5+.08*i,.36));
  p.feet[i]=offset(p.feet[i],p.yaw,k*.156*stance,.042*Math.sin(pi*stance),k*.187*stance);
  p.footYaw[i]+=k*.13*stance;
  p.knees[i]=offset(p.knees[i],p.yaw,k*.06*lower,-.13*lower,.276*lower);
  p.gestures[i]=Math.max(p.gestures[i],anger);
 }
 const draw=ease(t-b.now,0,.26);
 const ready=offset(p.shoulder,p.yaw,-.325,-.34+.055*p.beats,.018);
 // Lift clear of the temple before turning the bowl in toward the ear.
 const outside=Math.sin(pi*wind);
 const high=offset(p.shoulder,p.yaw,-.516,.181+.047*coil,-.078-.086*coil);
 p.hands[0]=mix(p.hands[0],offset(mix(ready,high,wind),p.yaw,-.206*outside,0,-.127*outside),draw);
 const balance=offset(p.shoulder,p.yaw,.29+.054*action,-.38+.18*set+.077*action+.05*coil,
  .17+.24*set+.15*swing*action+.09*coil-.21*drive*action*power-.08*follow);
 p.hands[1]=mix(p.hands[1],balance,anger);
 // At contact the renderer adjusts this target against the dressed rig.
 const lift=ease(age,.012,.136+.09*b.low)*(1-ease(age,.31,.44));
 // The bowl is vertical beside the head in the ready pose. Sweep it
 // over the raised wrist before levelling it at the contact frame.
 const pitch=lerp(lerp(-.56,.98,wind),.63*lift,swing)+.36*Math.sin(pi*swing)-.56*reset;
 // The underside faces forward. The same orientation is retained when
 // viewed edge-on from either side. Only the camera changes in a turntable.
 // After the bounce, lead the pan to the side before lowering it.
 // In particular a dismounted rider can step toward the passer here.
 const retract=ease(age,.08,.33)*(1-ease(age,.64+.26*b.low,.43));
 const crouched=b.low*(1-ease(age,.56,.2));
 const outward=.69*(1-ease(wind,.155,.42));
 const across=(1.45*ease(wind,.43,.57)-outward)*(1-swing)-lerp(1.18,.83,crouched)*retract;
 const roll=-Math.atan2(Math.sin(across)*Math.sin(pitch),Math.cos(across));
 const aim=smooth(swing)*(1-ease(age,.076,.20));
 // Let the prop disengage as a standing character staggers away.
 const retreat=.093*(1-b.low)*subject.recoil*sat(age/.024);
 const clearance=(.49+.25*b.low)*(1-swing)+(.16+.10*power)*bounce;
 const axis=face(p.yaw+across,pitch);
 const rest=offset(p.shoulder,p.yaw,-.20,.41-.68*lower+.065*bounce,.46-.13*lift);
 const arc=Math.sin(pi*swing);
 p.hands[0]=offset(mix(p.hands[0],mix(rest,ready,reset),swing),p.yaw,
  -.044*arc-.211*retract,.278*arc,.072*arc-lerp(.15,.094,crouched)*retract);
 p.pan={axis,aim,clearance,retreat,retract,swing:swing*action,raised:set,low:lower,pitch,yaw:p.yaw+across,roll,bounce,draw,age};
 return p;
}

function guardHead(p,age,b,reduced){
 const {low,side,yaw}=b;
 // The blink leads the shoulders. Knees give a moment later, with the
 // feet still planted. A folded visitor recoils sideways above the floor.
 const power=reduced?.33:1;
 const blink=ease(age,0,.028)*(1-ease(age,.098,.104));
 const shock=ease(age,0,.063)*(1-ease(age,.077,.22))*power;
 const sink=ease(age,.019,.084)*(1-ease(age,.116,.232))*power*(1-low);
 const guard=ease(age,.049,.19);
 const running=ease(age,.73+.76*low,.35);
 // Both palms land before the turn. Pick the camera-side hand once,
 // so the thief cannot switch hands mid-stride while going around a bike.
 const keep=side>0?0:1;
 const away=shock*lerp(.15,.13,low),dip=.142*sink+.029*shock;
 p.hips=offset(p.hips,yaw,0,-.132*sink,.036*sink+.026*low*shock);
 p.shoulder=offset(p.shoulder,yaw,0,-dip,away);
 p.head=offset(p.head,yaw,0,-dip-.037*shock,away*1.21);
 p.twist+=side*.18*shock;
 p.chest=mix(p.hips,p.shoulder,.68);
 const nod=ease(age,0,.066);
 p.look=mix(p.look,face(p.yaw+side*.24*shock,-.27-.48*shock),nod*lerp(1,ease(age,.12,.32),low));
 p.expression={...p.expression,open:lerp(p.expression.open,(.79+.19*Math.sin(age*29))*(1-.74*ease(age,.93,.52)),nod),blink:Math.max(p.expression.blink,blink),brow:.012*nod,anger:0};
 p.recoil=shock;p.fist=0;p.point=0;
 for(let i=0;i<2;i++){
  const k=i*2-1,w=guard*(i===keep?1:1-running);
  const aim=offset(p.head,p.yaw,k*.128,.062+.021*i,.077);
  const startle=shock*(1-guard);
  p.hands[i]=offset(mix(p.hands[i],aim,w),p.yaw,k*(.11*Math.sin(pi*w)+.094*startle),.078*startle,.079*Math.sin(pi*w));
  p.handGrips[i]*=1-w;
  p.gestures[i]=lerp(p.gestures[i],1,w);
 }
 p.cover=keep?[guard*(1-running),guard]:[guard,guard*(1-running)];
 return p;
}
function victim(a,plan,b,t,reduced){
 const p=basePose(a,plan,Math.min(t,b.hold),reduced);
 if(t<=b.hold)return p;
 const age=t-b.hit,step=b.step;
 let q=p;
 if(step){
  const u=ease(t,b.hold,step.side ? .84 : .91);
  const dst=travelPose(step.x,step.z,step.yaw,t);
  q=blend(p,dst,u,undefined,true);
  q.steer*=1-u;
  if(u<1){
   const i=step.side===1?0:1;
   q.feet[i][1]+=(step.side&&b.board?.motor ? .64 : .21)*Math.sin(pi*u);
   q.hips[1]+=.054*Math.sin(pi*u);
  }
  q.parcel.visible=false;
 }
 const rise=ease(age,.25,b.run-b.hit-.25);
 const run=Math.max(0,t-b.run);
 const distance=3.85*(run<.32?run*run/.64:run-.16);
 if(rise>0){
  const bend=Math.min(1.3,Math.max(0,b.z-b.lane));
  const route=b.detour??(d=>{
   const u=sat(d/Math.max(.34,bend+.48)),z=b.z+(b.lane-b.z)*smooth(u);
   return {x:b.x+b.side*d,z,yaw:b.away+b.side*Math.atan2((b.z-b.lane)*6*u*(1-u),bend+.48)};
  });
  const {x,z,yaw}=route(distance);
  const sprint=travelPose(x,z,yaw,run,false,{distance,at:route,heading:yaw,pace:.74});
  q=blend(q,sprint,rise,undefined,true);
  q.drop=(1-rise)*b.low;
  if(rise<1){
   const tuck=Math.sin(pi*rise);
   q.hips[1]-=.094*tuck;
   q.feet[1][1]+=.105*tuck;
   q.shoulder=offset(q.shoulder,q.yaw,0,-.07*tuck,.12*tuck);
   q.head=offset(q.head,q.yaw,0,-.07*tuck,.12*tuck);
  }
 }
 // Anticipate with the eyes and then turn the face. Release the glance
 // before running. A low visitor stays folded until the feet tuck in.
 const watching=ease(t,b.hold,.37)*(1-ease(age,0,.21))*(1-b.low);
 if(watching){
  const delta=angle(q.yaw,facing(q.head,b.goal));
  const toward=face(q.yaw+Math.max(-1.08,Math.min(1.08,delta)),.17);
  q.look=mix(q.look,toward,watching);
  q.expression.brow=lerp(q.expression.brow,.009,watching);
  q.expression.open=lerp(q.expression.open,.29+.055*Math.sin(t*16),watching);
  // Release a raised protest gesture before the incoming pan crosses
  // the face. Let both hands rise again with the post-contact reflex.
  for(const hand of q.hands)hand[1]-=Math.max(0,hand[1]-q.head[1]+.17)*watching;
 }
 if(b.board)q.board=b.board;
 q.parcel.visible=false;
 if(age>=0)guardHead(q,age,b,reduced);
 return q;
}

// Render the instant of contact at least once, even on a slow display.
// Do not change the wall-clock two-second input deadline.
export function responseStep(action,now,delta){
 if(!action||now>=action.hit)return delta;
 const left=action.hit-now;
 // Even at 8 fps, show at least one intermediate pose on the arc.
 if(left>action.sweep*.64&&left-delta<action.sweep*.22)return left-action.sweep*.42;
 return Math.min(left,delta);
}

function poseFrame(c,a,plan,t,reduced,cross){
 if(!c||t<c.at)return null;
 if(c.expired){
  if(!cross||c.resume==null)return null;
  if(t>=c.resume+.38)return passerCue(c,t)?{walker:bystanderPose(cross)}:null;
  const from=startled(c,c.resume-c.at,c.target,reduced);
  return {walker:blend(from,bystanderPose(cross),ease(t,c.resume,.38),undefined,true)};
 }
 const b=c.action;
 if(!b||t<b.now){
  const aim=c.target??plan.pitCenter??basePose(a,plan,t,reduced).head;
  return {walker:startled(c,t-c.at,aim,reduced)};
 }
 // responseStep already presents the contact frame, even on slow screens.
 // Let the two characters separate on the very next frame.
 const elapsed=t-b.hit;
 const thief=victim(a,plan,b,t,reduced);
 return {walker:attacker(c,b,t,thief,reduced),thief,marks:b.marks,age:elapsed,elapsed:t-b.now,
  runAge:t-b.run,door:a.inCar?ease(t,b.hold-.22,.33)*(1-ease(t,b.hold+.84,.40)):0};
}

export function responseFrame(c,a,plan,t,reduced=false,cross=null){
 const frame=poseFrame(c,a,plan,t,reduced,cross);
 if(!frame)return null;
 const cue=passerCue(c,t);
 if(cue){
  const e=frame.walker.expression;
  e.open=cue.open;
  e.anger=cue.group==='scream'?0:1;
  e.brow=cue.group==='scream'?.012:-.012;
  frame.speech=cue;
 }
 return frame;
}
