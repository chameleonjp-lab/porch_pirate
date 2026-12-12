import {isRider,onMotorbike,TYPES} from '../game/cast.mjs';
import {ride} from './rider.mjs';
import {parcelAt,porchFloor} from '../render/doorcam.mjs';
import {stride,offset,sat,smooth,lerp,mix,angle} from './stride.mjs';

const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,k)=>a.map(v=>v*k);
const norm=v=>scale(v,1/(Math.hypot(...v)||1)),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const fromYaw=y=>[Math.sin(y),0,Math.cos(y)];
const pulse=(time,on,peak,off,end)=>smooth((time-on)/(peak-on))*(1-smooth((time-off)/(end-off)));
function bend(start,end,pole,l1,l2){
 const v=sub(end,start),d=Math.hypot(...v),along=norm(v);
 const perp=norm(sub(pole,scale(along,dot(pole,along))));
 const actual=Math.max(.001,Math.min(l1+l2-.001,d));
 const a=(l1*l1-l2*l2+actual*actual)/(2*actual), side=Math.sqrt(Math.max(0,l1*l1-a*a));
 return add(start,add(scale(along,d>l1+l2?d*l1/(l1+l2):a),scale(perp,d>l1+l2?0:side)));
}
function posture(a,slot,{reactionAge=Infinity,reduced=false,empty=false}={}){
 const s=stride(a,slot);
 const {sitting,legs,info}=s;
 const {b,route,pass,cautious,arm,scan,turnSign}=info;
 const crew=!!a.partner,free=pass||crew,t=a.local-b.grab,box=parcelAt(0),rider=isRider(a.id),motor=onMotorbike(a.id);
 const {board,steer,kick,push,load}=rider?ride(a,info.park):{board:null,steer:0,kick:0,push:0,load:0};
 const ground=1-steer,walk=s.walk*ground,run=s.run*ground;
 const root=board?mix(s.root,[board.x,0,board.z],steer):s.root;
 const yaw=s.yaw+(board?angle(s.yaw,board.yaw)*steer:0);
 const rise=s.rise*ground,weight=s.weight*ground,beats=s.beats*ground;
 const floor=lerp(s.floor,board?.floor??s.floor,steer);
 const lift=smooth(t/.42);
 const crouch=free?0:smooth((t+.765)/.625)*(1-smooth(t/.383));
 const grip=free||empty?0:smooth((t+.48)/.48)*(1-load);
 const age=reduced||!Number.isFinite(reactionAge)||reactionAge<0?Infinity:reactionAge;
 const recoil=pulse(age,0,.15,.30,.93);
 const check=pulse(age,.44,.80,1.34,1.88);
 const brace=pulse(age,.065,.226,.36,.78);
 const flinch=(route%2?-1:1)*recoil;
 const backLook=free||rider?0:pulse(age,.36,.83,1.08,1.64)*smooth((t-1.12)/.58)*(1-sitting);
 const shield=!rider&&!crew&&!pass?pulse(age,.095,.738,.87,1.51):0;
 const taunt=a.id==='duo'?pulse(a.local,2.86,3.37,5.08,5.62):0;
 const beat=Math.sin((a.local-3.28)*7.6+(crew?1.26:0));
 const breath=.005*Math.sin(4.7*a.local+route*.91);
 const broad=a.id==='cruiser'||a.id==='scout'||a.id==='impostor'||a.id==='boss';
 const build=broad?1:0;
 const strideSide=weight*info.sway*(1-.38*run);
 // Body accents are timed around the pickup, with the arm free of the parcel.
 const adjustHat=!['duo','runner'].includes(a.id)&&!free&&(route===0||a.id==='impostor')?pulse(t,-2.46,-1.86,-1.72,-1.10):0;
 const regrip=!free&&!rider?pulse(t,1.16,1.39,1.51,1.86):0;
 const nod=.39*smooth((sitting-.04)/.68);
 const turnAhead=s.lead*ground*(1-crouch);
 const bank=s.lean*ground*(1-crouch);
 const hipTurn=s.drive*ground*(.091+.043*run),twist=.42*turnAhead-beats*(.151-.092*grip+(a.id==='runner'?.082*run:0))+.185*flinch+turnSign*.248*backLook+
  .036*walk*weight+.051*Math.sin(3.37*a.local)*(.5-.5*walk)+.086*steer;
 const forward=fromYaw(yaw),right=fromYaw(yaw+Math.PI/2);
 const local=(x,y,z)=>offset(root,yaw,x,y,z);
 const upper=free?0:pulse(t,-.92,-.46,.14,.53);
 const hips=local((pass?0:strideSide)-.042*flinch+.015*regrip,
  floor+.959+rise-taunt*(crew?.049:.076)-.033*run-.615*crouch-.486*sitting-.077*brace-.015*upper+(motor?-.114:.059-.034*kick*push)*steer+.0028*Math.sin(a.local*5.4),
  -.12*crouch-.048*brace-(motor?.10:.038)*steer);
 const lean=(crew?.116:.158)*taunt+.018*beat*taunt+.034*walk+(a.id==='runner'?.124:.111)*run+.281*crouch-.178*recoil+.086*check+(motor?.135:.078)*steer+.142*sitting+
  breath+.015*regrip+.009*weight*walk;
 const shoulder=offset(hips,yaw,bank+.092*flinch-.62*strideSide+taunt*((crew?.033:-.038)+.018*beat)+(.022-.39*(board?.lean||0))*steer,.49-.167*crouch-.015*run+breath-.034*taunt+.026*brace,lean);
 const chest=mix(hips,shoulder,.68);
 const head=offset(shoulder,yaw,-strideSide*.4,.222-.048*crouch+.028*recoil-.076*sitting-.025*taunt+.013*beat*taunt,.057*taunt+.092*crouch-.098*recoil+.067*check);
 const carryYaw=yaw+twist*.61+.08*flinch;
 const carry=offset(hips,carryYaw,.073*flinch+.079*shield+.01*weight,.256+.056*regrip+.018*upper-.015*run+.052*brace-.060*check+.010*weight-.054*shield,.392+.058*build-.024*regrip+.082*run-.024*brace+.028*check);
 const basket=board?offset([board.x,board.floor,board.z],board.yaw,0,motor?1.00:.90,motor?.69:.514):carry;
 const tilt=(.058*weight-.175*recoil+.13*check)*(1-load)*lift;
 const roll=(.12*flinch+.029*weight+.084*shield)*(1-load)*lift;
 const parcel={center:mix(box,mix(carry,basket,load),lift**.77),
   yaw:angle(0,carryYaw)*lift+(board?angle(carryYaw,board.yaw)*load:0),tilt,roll,visible:!free&&!a.enclosed&&!empty,placed:lift===0};
 parcel.grips=[-1,1].map(k=>offset(parcel.center,parcel.yaw,k*.204,-.019+k*.20*roll,0));
 // Eyes lead the turn. Anticipation before changing direction is independent
 // of the faster shoulder motion and the follow-through of the loaded hands.
 const side=route%2?-1:1;
 const peek=pulse(t,-1.63,-1.21,-.99,-.65);
 const glance=pass?.39*Math.sin(1.89*a.local):crew?.64*Math.sin(2.44*a.local)*(1-sitting):
  side*scan*(peek-(cautious?.84:.36)*pulse(t,-2.42,-2.11,-1.94,-1.6));
 const glanceBack=free?0:side*(1-recoil)*pulse(a.local,b.look[0]-.15,b.look[0]+.15,b.look[1],b.look[1]+.34)*.52;
 const lead=pass?0:turnSign*(.60*pulse(t+(crew?.65:0),.154,.39,.49,.772)-.145*pulse(t+(crew?.65:0),.697,.86,.91,1.11));
 const headTurn=Math.max(-1.23,Math.min(1.23,(glance+glanceBack+lead+turnAhead)*(1-steer)-.34*flinch+turnSign*.956*backLook-.068*beats+.23*check*Math.sin(age===Infinity?0:age*12)));
 const down=free?0:Math.max(check*(.95-.82*backLook),pulse(t,-.91,-.46,.082,.448));
 const look=norm(mix(add(fromYaw(yaw+headTurn),[0,-.04+.29*recoil+.065*run-.215*nod,0]),norm(sub(parcel.center,head)),down));
 const blink=reduced?0:Math.max(pulse((a.local+.213*route+.087*slot)%2.81,.662,.72,.736,.827),pulse(age,0,.044,.105,.196),pulse(age,.50,.57,.60,.69));
 const expression={blink,gazeX:.004*Math.sin(headTurn*1.73),gazeY:-.0028*down+.001*recoil,
  brow:.004*peek+.012*recoil-.003*upper-.0015*run-.0035*check,open:Math.max(recoil,(.46+.16*Math.cos(Number.isFinite(age)?age*20:0))*check,.18*run,.12*upper),check};
 // Both members stop at the door before either reaches for the package.

 if(taunt){
  look.splice(0,3,...norm(mix(look,sub([-3.55,1.67,6.4],head),taunt)));
  expression.gazeX*=1-taunt;
  const speaking=crew?smooth((a.local-4.04)/.25):1-smooth((a.local-4.1)/.32);
  expression.open+=a.taunt?(a.taunt.partner===crew?.064+.68*a.taunt.open:.06):taunt*(.084+speaking*(.36+.28*Math.sin(32*a.local)+.13*beat));
  expression.smirk=taunt*(crew?-.94:1);
  expression.brow+=.005*taunt;
 }
 const gestures=[adjustHat,0],handGrips=[],relaxed=[];
 const shoulders=[],elbows=[],hands=[],kneeStarts=[],knees=[],feet=[],planted=[],footYaw=[],footPitch=[],contact=[],steps=[];
 for(let i=0;i<2;i++){
  const k=i*2-1,L=legs[i];
  const strideFoot=mix(L.foot,local(k*.112,floor+.195,.381),sitting);
  const ridingFoot=motor?local(k*.208,floor+.339,.153):local(k*.033+(i===0?-.15*kick:0),floor+.183+(i===0?kick*(.091-.156*push):0),k*.128+(i===0?kick*.28*Math.cos(a.local*7.05):0));
  const foot=mix(strideFoot,ridingFoot,steer);
  if(a.id==='cruiser'&&steer>0&&steer<1){
   const stepOver=Math.sin(Math.PI*steer);
   foot[1]+=(i===0?.61:.042)*stepOver;
   if(!i)foot[0]+=.342*stepOver;
  }
  footPitch.push(L.pitch*(1-sitting)*(1-steer));
  footYaw.push(yaw+angle(yaw,L.yaw)*(1-sitting)*(1-steer));
  feet.push(foot);planted.push(L.planted&&!sitting&&!steer);contact.push(L.contact&&!sitting&&!steer);
  steps.push(L.step);
  const start=offset(hips,yaw+hipTurn,k*.116,-.004,-.012);
  const pole=norm(add(forward,scale(right,k*(.022+.12*crouch))));
  kneeStarts.push(start);knees.push(bend(start,foot,pole,.454,.447));
  const from=offset(shoulder,yaw+twist,k*(.203+.018*build),.017*k*weight+.024*brace,.006);
  // Right foot strikes with the left arm extended and vice versa.
  const sweep=arm*k*(beats-.132*weight),ease=.5+.5*k*beats;
  const sway=k*.015*Math.sin(3.3*a.local+.54*route);
  const swing=offset(hips,yaw,k*(.243+.049*build+.015*Math.abs(beats)+.029*upper),-.124+.085*run+.087*upper+.113*ease*ease+.014*weight*k,.055+sweep+.067*run+sway);
  if(run>0){
   // Drive bent elbows behind the ribs and recover the opposite hand
   // forward, synced to the planted shoe. Carrying uses both grip points.
   const u=k*Math.cos(s.phase-.31);
   const athletic=offset(shoulder,yaw,k*(.206-.075*u),-.174+.176*u,.177+.27*u);
   swing.splice(0,3,...mix(swing,athletic,run*(a.id==='runner'?1:.79)));
  }
  // A forward arc keeps the forearm outside the chest as a hand rises.
  const touch=offset(head,yaw+headTurn*.42,-.086,.046,.136);
  const reach=(a,b,f,bow)=>offset(mix(a,b,f),yaw,k*.047*Math.sin(Math.PI*f),0,bow*Math.sin(Math.PI*f));
  const gesture=reach(swing,touch,gestures[i],.348);
  relaxed.push(gesture);
  let hand=reach(gesture,parcel.grips[i],grip,.083);
  if(taunt){
   const lead=crew?i===1:i===0;
   const wave=Math.sin((a.local-3.3)*8.8+(crew?.81:0));
   const jab=pulse(a.local,3.24,3.54,3.83,4.18)+pulse(a.local,4.34,4.61,4.88,5.24);
   const target=lead?(crew?offset(shoulder,yaw,k*(.325+.083*wave),.19+.102*beat,.256+.048*jab):
     offset(shoulder,yaw,-.239+.11*jab,.042+.069*beat,.301+.224*jab)):
    offset(shoulder,yaw,k*(.251+.032*wave),-.26+.096*wave,.194);
   hand=reach(hand,target,taunt,.26);gestures[i]=taunt;
  }
  if(crew&&a.id==='duo')hand=mix(hand,offset(shoulder,yaw,k*.181,-.059,.418),sitting);
  if(rider){
   const bar=offset([board.x,board.floor,board.z],board.yaw,k*(motor?.302:.191),1.05,motor?.36:.275);
   hand=load&&!empty?mix(mix(parcel.grips[i],bar,smooth((load-.24)/.76)),bar,steer*.26):mix(hand,bar,steer);
  }
  if(i===0&&shield)hand=reach(hand,offset(head,yaw+twist*.62,-.126,-.028,.214),shield,.134);
  handGrips.push(grip*(1-(i===0?shield:0)));
  const poleArm=add(scale(forward,-.90+.38*grip),add(scale(right,k*(.17+.16*grip)),[0,-.44-.54*grip,0]));
  shoulders.push(from);hands.push(hand);elbows.push(bend(from,hand,poleArm,.277,.319));
 }
 // Do not let a long recovery swing pull the pelvis down on the stance leg.
 const support=legs.map(leg=>lerp(leg.support,1,Math.max(steer,sitting)));
 return {support,point:taunt&&!crew?taunt:0,relaxed,hips,chest,head,shoulder,look,yaw,gestures,beats,hipTurn,twist,forward,handGrips,shield,shoulders,elbows,hands,kneeStarts,knees,feet,planted,contact,steps,
  footYaw,footPitch,parcel,crouch,recoil,check,walk,run,grip,expression,steer,weight,brace,board,sitting,seated:sitting>.985};
}
export const pullIn=time=>-9.2*(1-smooth((time+1.52)/.84));
export function movePose(p,dx){
 for(const v of [p.hips,p.chest,p.head,p.shoulder,...p.hands,...p.feet,...p.knees,...p.shoulders,...p.elbows,...p.kneeStarts,p.parcel.center,...p.parcel.grips])v[0]+=dx;
 return p;
}
function arrival(a,slot,options){
 const p=posture(a,slot,options);
 if(a.id!=='duo'||a.local>=0)return p;
 const seat=posture({...a,local:TYPES.duo.dur},slot,{empty:true});
 const u=smooth(-a.local/.60);
 for(const key of ['hips','chest','head','shoulder','look','forward'])p[key]=mix(p[key],seat[key],u);
 for(const key of ['feet','hands','knees','shoulders','elbows','kneeStarts'])p[key]=p[key].map((v,i)=>mix(v,seat[key][i],u));
 p.sitting=u;p.seated=u>.985;p.yaw+=u*angle(p.yaw,seat.yaw);
 p.footYaw=p.footYaw.map((y,i)=>y+u*angle(y,seat.footYaw[i]));
 p.planted=[false,false];
 const parked=p.parcel;
 movePose(p,pullIn(a.local));
 p.parcel=parked;p.parcel.center=parcelAt();
 return p;
}
export function samplePose(a,slot=0,options){return arrival(a,slot,options)}
export function partnerPose(a,options){return arrival({...a,partner:true},0,options)}
export function bystanderPose(cross){
 const p=posture({id:'passer',local:cross.local,route:0},0);
 // Keep coordinates identical to passerAt, including arbitrary replay offsets.
 const delta=[cross.x-p.hips[0],0,cross.z-p.hips[2]];
 for(const key of ['hips','chest','head','shoulder'])p[key]=add(p[key],delta);
 for(const key of ['shoulders','elbows','hands','kneeStarts','knees','feet'])p[key]=p[key].map(v=>add(v,delta));
 p.hips[0]=cross.x;p.hips[2]=cross.z;
 if(cross.direction===-1){
  // Mirror travel, not handedness. Rotate around the walker's own origin.
  const turn=([x,y,z])=>[2*cross.x-x,y,2*cross.z-z];
  for(const key of ['chest','head','shoulder'])p[key]=turn(p[key]);
  for(const key of ['shoulders','elbows','hands','kneeStarts','knees','feet'])p[key]=p[key].map(turn);
  p.yaw-=Math.PI;p.footYaw=p.footYaw.map(y=>y-Math.PI);
  for(const v of [p.forward,p.look]){v[0]*=-1;v[2]*=-1}
 }
 return p;
}
