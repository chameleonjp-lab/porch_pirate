import {appearanceFor} from './visitors.mjs';
import {isScene} from '../game/patrol.mjs';
import {LOVE,loveTime} from './love.mjs';
import {isRider} from './cast.mjs';
import {actorAt,miss,TYPES,driverSeatAt} from './core.mjs';
import {DOOR} from '../render/doorcam.mjs';
import {SECOND_BURST} from './paint-contact.mjs';
import {act} from '../animation/performance.mjs';
import {samplePose,partnerPose,bystanderPose} from '../animation/pickup.mjs';

export {OWN_CAR} from './paint-contact.mjs';
export function actorsAt(event,time,day,idx,antenna=0,decoy=0,load=1){
 if(!event)return [];
 const id=event.actors[0],local=time-event.delay;
 if(local<(isRider(id)&&id!=='cruiser'?0:-1.52))return [];
 const visit={n:day,period:event.period},model=appearanceFor(id,visit).id;
 const driverModel=event.crew?appearanceFor(id==='duo'?'dj':'partner',visit).id:undefined;
 return [{...actorAt(id,local,antenna,decoy,(day*13+idx*7)%5,load),model,driverModel,local,entered:true}];
}
// A passer starts beyond the edge, after the box has cleared the ground.
// Run their clock independently while a startled visitor has stopped.
const edge=7.84,pace=2.24,centerSpeed=1.60;
const easeAt=(edge-2.76)/pace, easedDistance=(pace+centerSpeed)*.5*.77;
function crossed(u){
 const transition=Math.min(.77,Math.max(0,u-easeAt));
 return pace*Math.min(u,easeAt)+pace*transition-(pace-centerSpeed)*transition**2/(2*.77)+centerSpeed*Math.max(0,u-easeAt-.77);
}
export const passerStart=event=>event.delay+TYPES[event.actors[0]].grab+.46;
export const passerEnd=event=>event?.bystander?passerStart(event)+easeAt+.77+(edge+2.76-easedDistance)/centerSpeed:0;
export function passerAt(event,time){
 if(!event?.bystander)return null;
 const u=time-passerStart(event);
 if(u<0||time>passerEnd(event))return null;
 const direction=event.actors[0]==='sprinter'||event.actors[0]==='car_team'?-1:1;
 return {x:DOOR.x+direction*(crossed(u)-edge),z:-1.07,local:crossed(u)/1.60,direction};
}
export function impactContext(actor,slot,event,time,day,kit=0,plan=null,reduced=false){
 if(!actor)return {};
 const at=passerAt(event,time);
 const companion=actor.id==='duo'||event.crew&&actor.local<driverSeatAt(actor.id);
 const partner=companion?partnerPose(actor):null;
 const start=plan?.burstAt??0;
 const context={level:actor.load??1,pose:act(samplePose(actor,slot),actor,plan,start,reduced),partner,passer:at&&bystanderPose(at),pit:plan?.pitCenter,depth:plan?.depth};
 if(plan?.pit&&partner)context.partner=act(partner,actor,plan,start,reduced,true);
 if(kit===LOVE&&plan){
  const b={...actor,local:Math.max(actor.local,TYPES[actor.id].grab+.42)};
  const hit=act(samplePose(b,slot),b,plan,start+loveTime.hit,reduced);
  context.streamerOrigin=hit.streamerOrigin;
  context.streamerSeed=plan.streamerSeed;
 }
 if(!isScene({kit})&&kit!==LOVE&&kit!==2&&kit!==4&&!actor.inCar){
  context.movingPose=age=>{
   const lift=Math.min(age,Math.max(0,TYPES[actor.id].grab+.42-actor.local));
   const b={...actor,local:actor.local+lift},pedestrian=passerAt(event,time+age);
   return {
    pose:act(samplePose(b,slot),b,plan,start+age,reduced),
    passer:pedestrian&&bystanderPose(pedestrian),
    partner:partner&&act(partnerPose(b),b,plan,start+age,reduced,true)
   };
  };
  if(kit===3){
   const next=context.movingPose(SECOND_BURST);
   context.secondPose=next.pose;context.secondPartner=next.partner;context.secondPasser=next.passer;
  }
 }
 return context;
}
export function shotAction(actor,kit,done){
 return !done&&actor?.active&&actor.entered!==false?'score':'none';
}
export function expireShots({event,day,index,now,antenna,decoy,spent,actors}){
 const [actor]=actors??actorsAt(event,now,day.n,index,antenna,decoy);
 return !spent[0]&&actor?.stage==='escape'?[{slot:0,actor:null,result:miss('範囲外・取り逃がし'),time:now}]:[];
}
