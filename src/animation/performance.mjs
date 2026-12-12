import {leavePit,stageSpecial} from './pit-climb.mjs';
import {sceneAge} from './pit-sequence.mjs';
import {riderResponse} from './rider-response.mjs';
import {withStory,sentence} from '../audio/story.mjs';
import {companionReply} from '../audio/partner.mjs';
import {directPair,releaseBox,special} from './vehicle-reactions.mjs';
import {isScene} from '../game/patrol.mjs';
import {L} from '../i18n/index.mjs';
import {LOVE,loveTime,isKnockout} from '../game/love.mjs';
import {encounter,encounterPlan,encounterCaption} from './encounters.mjs';
import {retortFor} from '../audio/reactions.mjs';
import {knockout,knockoutPlan} from './knockout.mjs';
import {DEVIL} from '../game/devil.mjs';
import {faint,terrorPlan} from './faint.mjs';
// A performance has its own clock. The route, steering and door clocks are
// stationary throughout, so the end can return to the exact departure pose.
import {sinkAt,pitDepth,pitExtra} from '../render/excavation.mjs';
import {SECOND_BURST} from '../game/paint-contact.mjs';
import {readings} from '../audio/dialogue.mjs';
import {TYPES,isRider} from '../game/cast.mjs';
import {CAM,VIEW,OWN_CAR,porchFloor} from '../render/doorcam.mjs';
import {smooth,lerp,mix,angle,offset} from './stride.mjs';

export const reactions=['protest','panic','duck','stare','curse','shout'];
const scripts={
 // Start of spoken line, end of acting, initial cry.
 protest:[1.08,3.47,0], panic:[.93,3.40,1],
 duck:[1.03,3.89,2], stare:[1.83,3.78,3],
 curse:[1.16,3.51,4], shout:[.94,3.23,5],
 cabin:[.97,3.18,6]
};
export function performanceFor(a,cue,turn=0,override){
 return withStory(a,planFor(a,cue,turn,override));
}
function planFor(a,cue,turn,override){
 const sex=['runner','impostor','cautious','scooter','partner','passer'].includes(a.id)?'f':'m';
 if(isScene(cue)){
  const plan=encounterPlan(cue.kit,sex);
  return {...cue,...plan,release:a.inCar?Infinity:plan.release,load:a.load};
 }
 if(isKnockout(cue))return {...cue,...knockoutPlan(sex),load:a.load};
 if(cue?.kit===DEVIL)return {...cue,...terrorPlan(sex),load:a.load,release:a.inCar?Infinity:.42};
 const riding=isRider(a.id)&&a.local>=5.69;
 // The outdoor rig, the hit field and the release all change on the same frame.
 const boarding=a.inCar||a.stage==='seated';
 const role=override||reactions[turn%reactions.length];
 const options=Object.keys(readings).filter(k=>k[0]===sex&&readings[k][2]===role);
 const key=Number.isInteger(cue?.take)?sex+String(cue.take).padStart(2,'0'):options[turn%options.length]||sex+'07';
 const added=cue?.take>=20&&cue.take<80;
 let kind=boarding?'cabin':override||(added?reactions[Math.floor((cue.take-20)/10)]:readings[key][2]);
 const duck=kind==='duck'&&(riding||cue?.kit===4||TYPES[a.id]?.car&&a.local>TYPES[a.id].dur-2.25);
 if(duck)kind='panic';
 const extra=added?retortFor(kind,sex,boarding||duck||override?undefined:cue.take%10):null;
 const [,mouth,,feeling,english]=extra?[null,extra.mouth,null,kind==='panic'?'scream':'angry',extra.english]:readings[key];
 const [start,min,cryIndex]=scripts[kind];
 const cry=L.cries[cryIndex],text=extra?.text??L.lines[Number(key.slice(1))];
 const rate=a.id==='scout'?.95:a.id==='boss'?.94:a.id==='scooter'?1.04:1;
 const delay=Math.max(start,cue?.kit===3?SECOND_BURST+.49:0,cue?.kit===4?1.25:0);
 const pit=cue?.kit===4;
 const depth=pit?pitDepth(a.load):undefined;
 const duration=pit?5.52+pitExtra(a.load):Math.max(min,delay+mouth.length*.05/rate+.74);
 const release=boarding||pit||cue?.kit==null?Infinity:(cue.kit===3?SECOND_BURST:0)+.55;
 return {...cue,customVoice:extra?.file,pit,depth,load:a.load,release,kind,delay,rate,duration,cry,key,text,mouth,riding,feeling,english};
}
export function burstInPit(plan,kit,age){
 const b=secondAct(plan,kit,age);
 return withStory({id:plan.actorId,local:plan.trigger,inCar:false},b);
}
function secondAct(plan,kit,age){
 if(isScene({kit}))return {...plan,...encounterPlan(kit,plan.key[0],age),burstAt:age,prior:plan};
 if(kit===LOVE)return {...plan,...knockoutPlan(plan.key[0],age),burstAt:age,prior:plan};
 if(kit===DEVIL)return {...plan,...terrorPlan(plan.key[0],age),burstAt:age,prior:plan};
 const spoken=plan.said||age>=plan.delay;
 const delay=spoken?plan.delay:Math.max(plan.delay,age+(kit===3?SECOND_BURST+.49:.89));
 return {...plan,kit,delay,burstAt:age,release:age+(kit===3?SECOND_BURST:0)+.55,
  duration:Math.max(plan.duration-pitExtra(plan.load),age+3.24,delay+plan.mouth.length*.05/plan.rate+.74)};
}
export function caption(plan,age){
 if(!plan||age<.08||age>=plan.duration)return '';
 const say=sentence(plan,age);
 if(say)return say.text;
 if(age>=plan.duration-.52)return '';
 // Keep short pauses silent between authored cues, instead of flashing
 // an old line about the initial fall between two escape captions.
 if(plan.pitCenter){
  // Only the uninterrupted main line and the late, scripted replies
  // have room between the pit, passenger and rider cues.
  if(plan.kit===4){
   if(age<plan.delay||age>=plan.exit.lead-1.02)return '';
   if(plan.script.some(c=>c.group==='pitRide'&&age>=c.start))return '';
  }else if(plan.kit===LOVE){
   if(plan.answer!=null)return '';
  }else if(plan.kit<8||age<plan.delay)return '';
 }
 if(isScene(plan))return encounterCaption(plan,age);
 if(isKnockout(plan))return age>=plan.delay+.15&&age<plan.delay+1.04?plan.text:'';
 if(plan.kit===DEVIL)return age>=plan.delay&&age<plan.delay+3?plan.cry:'';
 if(plan.pit&&age>plan.delay+plan.mouth.length*.05/plan.rate+.47)return '';
 if(age<plan.delay)return age<plan.delay-.10?plan.cry:'';
 return plan.text;
}
const bell=(x,a,b,c,d)=>smooth((x-a)/(b-a))*(1-smooth((x-c)/(d-c)));
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const headDir=(yaw,pitch)=>[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
const rotate=(v,a)=>offset([0,0,0],a,...v);
function syllable(plan,t){
 const i=20*(t-plan.delay)*(plan.rate??1),n=Math.floor(i),m=plan.mouth;
 if(i<0||n>=m.length)return 0;
 return lerp(Number(m[n]),Number(m[n+1]||0),i-n)/9;
}
// Local-space targets avoid long interpolation paths across the body when
// the hit is from behind. The lead foot takes the turn in two small steps.
export function act(p,a,plan,t,reduced=false,peer=false){
 let pose;
 if(plan?.pitCenter&&t>0&&t<plan.duration){
  if(plan.prior&&t<=plan.burstAt)return act(p,a,plan.prior,t,reduced,peer);
  const age=t-(plan.burstAt??0);
  const clock=(plan.burstAt??0)+sceneAge(plan,age);
  pose=direct(p,a,plan,clock,reduced,peer);
  pose=special(plan.kit)?stageSpecial(pose,a,plan,t,reduced,peer):leavePit(pose,a,plan,t,reduced,peer);
 }else pose=direct(p,a,plan,t,reduced,peer);
 const cue=sentence(plan,t);
 if(cue?.who==='police'||peer&&cue?.who==='thief'||!peer&&(cue?.who==='companion'||!cue&&companionReply(plan,t)))pose.expression.open=0;
 else if((peer&&companionReply(plan,t))||cue?.who===(peer?'companion':'thief'))pose.expression.open=.34+.27*Math.cos(26*t);
 return pose;
}
function direct(p,a,plan,t,reduced,peer){
 if(!plan||!Number.isFinite(t)||t<=0||t>=plan.duration)return p;
 if(!special(plan.kit)||t<=(plan.burstAt??0))return rawPose(p,a,plan,t,reduced,peer);
 if(TYPES[a.id]?.car)return directPair(p,a,plan,t,reduced,peer,rawPose);
 const before=plan.prior?rawPose(p,a,plan.prior,plan.burstAt,reduced,peer):p;
 const held={...before.parcel,center:before.parcel.center.slice()};
 let q=rawPose(before,a,plan.prior?{...plan,prior:null}:plan,t,reduced,peer);
 if(isRider(a.id))q=riderResponse(q,a,plan,t,reduced,rawPose);
 return peer?q:releaseBox(q,held,a,plan,t);
}
function rawPose(p,a,plan,t,reduced=false,peer=false){
 if(!plan||!Number.isFinite(t)||t<=0||t>=plan.duration)return p;
 if(isScene(plan)){
  const start=plan.burstAt??0;
  if(plan.prior)p=act(p,a,plan.prior,Math.min(start,t),reduced,peer);
  return t<=start?p:encounter(p,a,plan,t-start,reduced,peer);
 }
 if(isKnockout(plan)&&!peer){
  const start=plan.burstAt??0;
  if(plan.prior)p=act(p,a,plan.prior,Math.min(start,t),reduced);
  return t<=start?p:knockout(p,a,plan,t-start,reduced);
 }
 if(isKnockout(plan)&&peer){
  t-=(plan.burstAt??0)+loveTime.hit;
  if(t<=0)return p;
 }
 if(plan.kit===DEVIL&&!peer){
  const start=plan.burstAt??0;
  if(plan.prior)p=act(p,a,plan.prior,Math.min(start,t),reduced);
  return t<start?p:faint(p,a,plan,t-start,reduced);
 }
 const {duration:D,riding}=plan,kind=peer?'stare':plan.kind;
 const atDoor=!peer&&TYPES[a.id]?.car&&!a.inCar&&p.sitting>0&&Number.isFinite(plan.release);
 const cabin=kind==='cabin'||(p.sitting>.15&&!atDoor);
 const shout=kind==='shout',angry=kind==='curse',protest=kind==='protest',stare=kind==='stare',panic=kind==='panic';
 const life=bell(t,0,.32,D-.40,D);
 const move=bell(t,.035,.46,D-.52,D);
 const turn=bell(t,.17,.97,D-.78,D-.04);
 const shock=plan.burstAt==null?0:bell(t-plan.burstAt,0,.14,.22,.56);
 const react=Math.max(shock,bell(t,0,.16,.26,.63));
 const speak=bell(t,plan.delay-.25,plan.delay+.09,D-1.12,D-.61);
 const focus=bell(t,.21,.78,D-1,D-.42);
 const action=reduced?.32:1;
 const gest=bell(t,.17,.79,D-.94,D-.42);
 const drop=kind==='duck'&&!cabin&&!riding?bell(t,.19,1.14,D-1.42,D-.44):0;
 const fold=kind==='duck'&&!cabin&&!riding?bell(t,.08,.64,D-.92,D-.22):0;
 const panicWave=panic?action*gest:0,word=syllable(plan,t);
 const yell=Math.max(shock,bell(t,.036,.129,.41,.81));
 const beat=angry||protest?bell(t,.84,1.18,1.27,1.55)+bell(t,1.56,1.86,1.94,2.25):0;
 const gazeDown=stare?bell(t,.43,.87,1.48,1.96):panic?.56*focus:0;
 const baseYaw=p.yaw,oldHips=p.hips,oldYaw=p.parcel.yaw;
 const face=Math.atan2(CAM.from[0]-oldHips[0],CAM.from[2]-oldHips[2]);
 const delta=angle(baseYaw,face);
 const aim=cabin?0:riding?.08:kind==='duck'?.12:panic?.53:stare?.76:.96;
 const pivot=delta*turn*aim;
 const yaw=baseYaw+pivot;
 const turnLead=delta*aim*(bell(t,.09,.75,D-.94,D-.32)-turn);
 const floor=porchFloor(oldHips[0],oldHips[2]);
 const spin=v=>add(oldHips,rotate(sub(v,oldHips),pivot));
 const sway=action*(.069*react+.08*panicWave*Math.sin(12*t)-.055*beat);
 const stomp=panicWave*(.5+.5*Math.sin(15*t));
 const breathe=.009*Math.sin(5.7*t)*life;
 const stance=cabin||riding&&p.board?.motor?oldHips[1]:floor+.937+.062*(riding?1:0);
 const height=lerp(oldHips[1],stance,move)-.09*react+.062*stomp+breathe;
 const hipY=lerp(lerp(height,floor+.53,fold),floor+.208,drop);
 // Interrupt boarding with a step back to the open door, keeping the
 // throwing arm within reach. Ease back to the exact route before departure.
 const stepBack=atDoor?Math.max(0,VIEW.lane[2]+1.57-oldHips[2])*move:0;
 const anchor=[oldHips[0],hipY,oldHips[2]+stepBack];
 const hips=offset(anchor,yaw,sway,0,-.063*react-.154*fold-.176*drop);
 const local=(x,y,z)=>offset(hips,yaw,x,y,z);
 const upper=(protest?.16:angry?.123:shout?-.083:stare?.007:.043)*gest+.046*beat;
 const pitch=-.27*react+upper+.39*gazeDown+.68*fold+.82*drop+(cabin?.15:0);
 const shoulder=mix(spin(p.shoulder),local(.5*sway,.49*Math.cos(pitch),.49*Math.sin(pitch)),life);
 const head=mix(spin(p.head),offset(shoulder,yaw,.3*sway,.211*Math.cos(pitch*.82),.211*Math.sin(pitch*.82)),life);
 const twist=(riding?.17*Math.sign(delta):0)+.086*panicWave*Math.cos(12*t)+.087*beat-.13*react+.46*turnLead;
 const oldHead=Math.atan2(p.look[0],p.look[2]);
 const yawHead=baseYaw+lerp(angle(baseYaw,oldHead),0,move)+pivot+
   Math.max(-1.16,Math.min(1.16,turnLead+(riding?delta*.50:delta*(1-aim)*.44)*turn))+
   action*(.43*panicWave*Math.sin(10*t)-.21*(angry||protest?1:0)*Math.sin(8.3*t)*speak+.22*drop);
 const elevation=Math.atan2(CAM.from[1]-head[1],Math.hypot(CAM.from[2]-head[2],CAM.from[0]-head[0]));
 const pitchHead=lerp(Math.asin(Math.max(-1,Math.min(1,p.look[1]))),elevation,move)+.31*react+
   (shout?.146:0)*gest-.17*beat+.084*panicWave*Math.cos(16*t)-.67*gazeDown-.44*fold-.60*drop;
 const look=headDir(yawHead,Math.min(.64,Math.max(-1.15,pitchHead)));
 const widen=['scout','boss','impostor','cruiser'].includes(a.id)?.047:0;
 const free=protest||shout||panic||angry||kind==='duck';
 const boxYaw=yaw+.57*twist;
 const boxLocal=local(free?.145*gest:.014,.228-.082*gest+.048*react+.036*stomp,.384+widen+.097*upper);
 const held=mix(boxLocal,offset(anchor,yaw,.371,-.046,.32),drop);
 const sling=free?bell(t,.15,.64,D-1.03,D-.33):0;
 const basket=riding?smooth((a.local-5.69)/.46):0;
 const gripMix=move*(1-basket);
 const parcel=p.parcel;
 parcel.center=mix(mix(spin(parcel.center),held,move),parcel.center,basket);
 parcel.yaw=oldYaw+(1-basket)*pivot+gripMix*angle(oldYaw+pivot,boxYaw);
 parcel.tilt=lerp(parcel.tilt,-.19*react+.08*gest-.13*drop,gripMix);
 parcel.roll=lerp(parcel.roll,.1*gest+.09*panicWave*Math.sin(13*t),gripMix);
 // Keep the whole carton on the path when crouching beside the SUV.
 // Move its grips with it, including the wind-up for the second wave.
 if(!peer&&parcel.center[2]>OWN_CAR[2]-2.90){
  parcel.center[0]=Math.max(OWN_CAR[0]+1.28,parcel.center[0]);
 }
 parcel.grips=[-1,1].map(k=>offset(parcel.center,parcel.yaw,k*.204,-.026+k*.2*parcel.roll,0));
 for(let i=0;i<2;i++){
  const k=i*2-1,leg=bell(t,.006,.32+.067*i,D-.44-.04*i,D);
  const step=Math.sin(Math.PI*turn*2+k*.53)**2*4*turn*(1-turn);
  const foot=offset(anchor,yaw,k*(.126+.035*fold+.067*drop),0,k*.07-.32*fold-.47*drop);
  foot[1]=(drop>.001?floor:porchFloor(foot[0],foot[2]))+.076+.053*step+.107*fold+.035*drop+
    .166*panicWave*Math.max(0,k*Math.sin(15*t));
  if(!cabin&&(!riding||i===0&&!p.board?.motor)){
   p.feet[i]=mix(spin(p.feet[i]),foot,leg);
   p.footYaw[i]=yaw+lerp(angle(baseYaw,p.footYaw[i]),k*.048,leg);
   p.footPitch[i]=lerp(p.footPitch[i],1.22*fold+.19*drop,leg);
  }
  const armStart=offset(shoulder,yaw+twist,k*(.203+widen*.36),.045*react,.012);
  p.shoulders[i]=mix(spin(p.shoulders[i]),armStart,life);
  const hip=local(k*.116,-.004,-.012);
  p.kneeStarts[i]=mix(spin(p.kneeStarts[i]),hip,life);
  if(!p.board?.motor||!riding)p.knees[i]=mix(spin(p.knees[i]),mix(offset(hip,yaw,0,-.43,.11+.22*fold),offset(hip,yaw,0,-.109,-.39),drop),leg);
  // One arm supports the parcel while the other recoils, points or wipes.
  const base=spin(p.hands[i]);
  let target=peer?local(k*.315,.39+.14*gest,.28):riding&&basket>.7?p.hands[i]:parcel.grips[i];
  let reach=0;
  if(cabin)target=local(k*.21,.52+.15*react,.31);
  else if(i===0&&free){
   let palm=local(-.206,.773,.22);
   if(protest)palm=local(-.145-.095*(1-beat),.496+.091*beat+.08*Math.sin(t*6),.37+.245*beat);
   if(angry)palm=local(-.26-.09*beat,.81-.39*beat,.296+.209*beat);
   if(panic)palm=local(-.218-.136*Math.cos(13*t),.702+.269*Math.sin(13*t),.388+.047*Math.sin(17*t));
   if(shout)palm=local(-.161-.104*Math.sin(t*3.6),.759+.083*Math.cos(6*t),.19+.051*Math.sin(t*4));
   if(kind==='duck')palm=mix(offset(head,yaw,-.16,.018,.15),offset(head,yaw,-.142,.057,.058),drop);
   reach=sling;
   target=offset(mix(target,palm,reach),yaw,-.079*Math.sin(Math.PI*reach),0,.162*Math.sin(Math.PI*reach));
  }
  p.hands[i]=mix(base,target,life);
  p.handGrips[i]=lerp(p.handGrips[i],peer||cabin||riding?0:1-reach,life);
  p.gestures[i]=reach;
  p.elbows[i]=mix(spin(p.elbows[i]),offset(mix(p.shoulders[i],p.hands[i],.53),yaw,k*.067,-.139,-.058),life);
 }
 // The hand and carton share a short lateral sweep before separation.
 if(!peer&&Number.isFinite(plan.release)){
  const u=t-plan.release,wind=smooth((u+.23)/.23),flick=wind*(1-smooth((u-.03)/.25));
  const free=smooth(u/.38),recover=smooth((t-D+.48)/.48);
  const swing=offset([0,0,0],yaw,.158*flick,.122*flick,.017*flick);
  if(parcel.center[2]+swing[2]>OWN_CAR[2]-2.90)
   swing[0]=Math.max(swing[0],OWN_CAR[0]+1.28-parcel.center[0]);
  // At an open door, sweep the carton back out towards the pavement.
  if(TYPES[a.id]?.car)swing[2]+=wind*Math.max(0,VIEW.lane[2]+1.34-parcel.center[2]-swing[2]);
  parcel.center=add(parcel.center,swing);
  parcel.grips=parcel.grips.map(v=>add(v,swing));
  for(let i=0;i<2;i++){
   if(i===1){
    const bar=p.hands[i];
    const grasp=mix(bar,parcel.grips[i],wind);
    const retreat=riding?bar:local(.35,.04+.103*gest,.18-.12*beat);
    p.hands[i]=mix(grasp,retreat,free);
   }else{
    const support=add(p.hands[i],swing.map(v=>v*p.handGrips[i]));
    p.hands[i]=stare&&!riding?mix(support,local(-.32,.014,.13),free):support;
   }
   p.handGrips[i]*=1-smooth((u+.02)/.11);
   if(!riding)p.hands[i]=mix(p.hands[i],p.relaxed[i],recover);
  }
  p.grip*=1-free;
  if(u>=0)parcel.visible=false;
 }
 const old=p.expression;
 const blink=Math.max(react*.85,bell(t,1.37,1.415,1.47,1.55),fold*.84);
 const speaking=!peer&&t>=plan.delay&&t<plan.delay+plan.mouth.length*.05/plan.rate;
 const lip=Math.max(yell*(stare?.51:1),shout?.78*bell(t,plan.delay-.3,plan.delay,plan.delay+.32,plan.delay+.56):0,speaking?.12+.86*word:(shout?.72:stare?.17:panic?.42:.08)*focus);
 const expression={blink:lerp(old.blink,blink,life),gazeX:lerp(old.gazeX,.001*panicWave,life),gazeY:lerp(old.gazeY,-.003*gazeDown,life),
  brow:lerp(old.brow,.013*react+((angry||protest)?-.008:.006)*focus,life),open:lerp(old.open,lip,life),
  anger:(protest||angry)?focus:0,check:gazeDown};
 const pairPit=plan.pitCenter?.[3]>0;
 const sink=plan.pit&&(!peer||pairPit)?sinkAt(t,D,plan.depth):0;
 if(sink){
  const anchors=[hips,head,shoulder,parcel.center,...parcel.grips,...p.feet,...p.hands,...p.knees,...p.elbows,...p.kneeStarts,...p.shoulders];
  // A foot on the sloping edge slides toward the centre on the way down.
  const slide=pairPit?smooth(sink/.68):.78*smooth(sink/(plan.depth??pitDepth()));
  const dx=plan.pitCenter?(plan.pitCenter[0]+(pairPit?(peer?.574:-.574):0)-oldHips[0])*slide:0;
  const dz=plan.pitCenter?(plan.pitCenter[2]+(pairPit?(peer?-.14:.14):0)-oldHips[2])*slide:0;
  for(const part of new Set(anchors)){
   part[0]+=dx;part[1]-=sink;part[2]+=dz;
  }
 }
 return Object.assign(p,{sink,yaw,hips,chest:mix(hips,shoulder,.68),shoulder,head,look,expression,forward:headDir(yaw,0),
  hipTurn:p.hipTurn*(1-life),twist:lerp(p.twist,twist,life),run:p.run*(1-life),walk:p.walk*(1-life),beats:p.beats*(1-life),
  weight:p.weight*(1-life),crouch:p.crouch*(1-life),recoil:react,check:gazeDown,brace:fold,shield:0,drop,
  point:protest?sling:0,fist:angry?sling:0,steer:p.steer*(1-sling),steps:[]});
}
