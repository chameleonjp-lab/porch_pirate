// All public times use the performance clock (seconds since the ground opened).
// A second trigger starts its own cues but never restarts the fall.
import {TYPES,isRider} from '../game/cast.mjs';
import {SECOND_BURST} from '../game/paint-contact.mjs';
import {PATROL,SQUAD,GHOST,ghostTime,squadTime} from '../game/patrol.mjs';
import {windowEnd,RADIUS} from '../render/excavation.mjs';
import {words} from '../i18n/index.mjs';
import {offset} from './stride.mjs';

export function pitSchedule(plan){
 if(!plan.pit)return plan;
 const k=plan.kit,at=plan.burstAt??0,depth=(plan.depth-.96)/1.04;
 const tier=plan.load<=3?0:plan.load<=6?1:2;
 const span=1.68+1.26*depth;
 const lead=k===4?windowEnd(plan)+.54:k<4?at+2.17+(k===3?SECOND_BURST:0):
  k===PATROL?at+.72:k===SQUAD?at+squadTime.wake:k===GHOST?at+ghostTime.wake:Infinity;
 // A prone actor has to roll onto a knee before the first pull.
 const climb=k===SQUAD?2.45+.77*depth:k===GHOST?span+.59:k===PATROL?.92*span:span;
 const out=lead+climb;
 const pair=TYPES[plan.actorId]?.car,rider=isRider(plan.actorId);
 const variant=(plan.take??Number(plan.key?.slice(1)))||0;
 const cues=[];
 const say=(group,n,start,end,who='thief')=>{
  cues.push({group,n,start,end,who,text:words[group][n]});
 };
 if(k===4){
  // Drop the unopened carton before reaching up with both hands.
  plan.release=windowEnd(plan)+.14;
  if(!pair&&!rider)say('pitFall',tier,.11,1.23);
  say('pitAfter',4,lead-1.02,lead-.02);
 }else if(k<4){
  const hit=at+(k===3?SECOND_BURST:0);
  if(k===3)say('pitHit',4,at,hit);
  if(!pair&&!rider)say('pitHit',k,hit,hit+1.03);
  say('pitAfter',k,hit+(rider?1.21:1.04),lead-.05);
 }else{
  // The primary character stays down after the glove or the swarm.
  // The patrol, escort and haunting keep their own scripted endings.
  if((!rider&&(!pair||k===7||k===8))||k===6){
   const length=k===7?.84:k===6?.89:k===8?1.95:1.07;
   say('pitSpecial',k-5,at+.09,at+length);
  }
  if(k===SQUAD)say('pitSpecial',pair?(variant%2?5:9):6,at+(pair?4.15:3.48),lead+.11,pair?'companion':'thief');
  if(k===PATROL)say('pitSpecial',8,at+3.32,at+4.54);
  if(k===GHOST){
   // Insert the climb after waking. Leave the first sound, picture and
   // vehicle approach on their original clocks. Shift the getaway together.
   for(const c of plan.script)if(c.start>=ghostTime.wake){c.start+=climb;c.end+=climb}
   for(const e of plan.effects)if(e.time>=ghostTime.wake){e.time+=climb;e.end+=climb}
   if(plan.words.second>=ghostTime.wake){
    plan.words={...plan.words,second:plan.words.second+climb};
    plan.delay+=climb;
   }
   plan.duration+=climb;
   say('pitSpecial',7,out-.21,out+.63);
  }
 }
 if(k<=4){
  plan.duration=out+2.28;
  if(pair)say('pitClimb',variant%2?4:5,lead,lead+.86,variant%2?'companion':'thief');
  if(tier===2)say('pitClimb',2,lead+.88,out-1);
  say('pitClimb',[0,1,3][tier],Math.max(lead+.88,out-1),out-climb*.09);
  say('pitOut',pair?3+variant%3:tier,out,out+.83,pair?'companion':'thief');
  if(!rider||k===4)say('pitRun',variant%6,out+.86,out+1.91);
  else{
   // The rider's existing farewell and sound belong to the getaway.
   const last=plan.script.at(-1);
   const sound=plan.effects.find(e=>e.time===last.start);
   last.start=out+.86-at;last.end=out+2.05-at;
   if(sound){sound.time=last.start;sound.end=last.end}
  }
 }else if(Number.isFinite(lead)){
  const driver=plan.script.find(c=>c.group==='driverRide');
  const start=driver?Math.max(lead+.12,at+driver.end):lead+.12;
  say('pitClimb',[0,1,3][tier],start,Math.min(out-.27,start+1.09));
 }
 const peerLead=k<=4?lead+.16:k===PATROL?lead+.09:at+.32;
 const peerSpan=k<=4?climb:k===PATROL?climb:span*.79;
 plan.exit={lead,out,climb,tier,variant,cues,peerLead,peerSpan};
 // Sound events are relative to the follow-up, as in playStory().
 if(Number.isFinite(lead)){
  const rustle=(time,name,level,rate)=>plan.effects.push({time:time-at,name,level,rate,pan:0,end:time-at+.29});
  rustle(lead+.26*climb,'shoe-grass',.16,.87);
  if(tier===2)rustle(lead+.39*climb,'earth',.13,1.52);
  rustle(out-.32,'shoe',.22,1.04);
  if(k<=4)for(let i=0;i<5;i++)rustle(out+.83+i*.26,'shoe'+(1+i%4),.16-i*.018,1.08);
 }
 return plan;
}
export function pitSentence(plan,time){
 if(!plan?.pitCenter)return;
 if(time<plan.burstAt)return pitSentence(plan.prior,time);
 return plan.exit?.cues.find(c=>time>=c.start&&time<c.end);
}
// Ghost motion resumes at the wake pose once the extra climb has finished.
export function sceneAge(plan,t){
 return plan?.kit===GHOST&&plan.exit&&t>ghostTime.wake?
  Math.max(ghostTime.wake,t-plan.exit.climb):t;
}
export function exitSpot(plan,peer=false){
 const [x,y,z,rx=RADIUS,rz=RADIUS]=plan.pitCenter;
 const side=plan.pitCenter[3]?(peer?.61:-.61):0;
 // Head for the curb. Riders use the edge facing their parked vehicle.
 const yaw=isRider(plan.actorId)&&plan.kit<=4?Math.PI/2:Math.PI;
 const radius=yaw===Math.PI?rz*Math.sqrt(1-(side/rx)**2):rx;
 const edge=offset([x+side,y,z],yaw,0,0,radius);
 const clear=offset(edge,yaw,0,0,.45);
 return {edge,clear,yaw,radius};
}
