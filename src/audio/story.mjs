import {scripts} from './story-lines.mjs';
import {shuffledTakes} from './reactions.mjs';
import {locale} from '../i18n/index.mjs';
import {isRider,TYPES} from '../game/cast.mjs';
import {departAt} from '../animation/haunted-drive.mjs';
import {withCompanion} from './partner.mjs';
const pools=new Map();
const draw=(key,n)=>{
 if(!pools.has(key))pools.set(key,shuffledTakes(Math.random,n));
 return pools.get(key)();
};
const alternate={
 driverSeated:'Time to go!|What happened?!|Wake up!|Cold back there?!|The mirror!|Ready to go?!|Talk to me!|The window is closed!|We should get out of here!|Stay in!',
 driverEject:'Get out for a second!|Take her outside!|Opening the door!|I cannot drive her!|Who is with you?!|Step outside!|Get away from her!|Get her out!|Open your door!|Not in the car!',
 bikeOrder:'Stop right there!|Show me your hands!|Step away from the box!|Do not move!|Police! Stop!|Hands behind your head!|Get on the ground!|No more running!|We got a call!|Hands up!',
 arrest:'You are under arrest!|Police! You are under arrest!|You are under arrest for theft!|You are coming with us!|End of the road!|Taking you into custody!|Suspect in custody!|We have the suspect!|Under arrest. Stay still!|We have them!',
 protest:'I am the victim!|Check the box first!|Prove it!|It looked lost!|I should file a report!|They left it outside!|I was helping!|That box cheated!|Call the owner!|I was returning it!',
 pairProtest:'We are the victims!|What about our injuries?!|We want to report this!|We just picked it up!|It is not our fault!|We were helping!|Let my friend go!|They owe us an apology!|Pay for our clothes!|What did we do?!',
 ride:'Go, go!|Shut the door!|We can outrun her!|She is outside!|Did we lose her?|Do not turn around!|Forget the mirror!|All the way home?!|Keep going!|Why is she so close?!',
 chase:'Wait for me!|I am not in!|Hit the brakes!|I cannot run that fast!|Save my seat!|Open the door!|Come back!|Give me the keys!|Do not leave me!|She is faster!',
 backseat:'She got in!|Who is in the back?!|Nobody invited her!|Who pays her fare?|Cold back here!|Hair on the seat!|In the mirror!|Only two seats!|Please get out!|Should have got a roof!',
 driverRide:'Get in!|Door is open!|Come on!|Can you run?|I am waiting!|Back to the car!|We have to go!|Back seat!|Watch your step!|We go together!',
 driverChase:'Sorry, bye!|See you later!|Leave her behind!|You love running!|Meet me there!|Not me too!|Car is full!|No ghosts allowed!|I am out!|I have the keys!',
 driverBack:'That seat was empty!|Door was closed!|Who got in?|The seat moved!|More weight?!|Someone back there!|Whose hair?!|No mirrors!|Three of us?!|I hear breathing!',
 remount:'She is on board!|So heavy!|Already?!|That hair!|Let go!|Just one seat!|She is still there!|Just fly!|Get off me!|Still there!',
 abandon:'I will walk!|Keep it!|Back tomorrow!|I have to run!|Call a cab!|No more!|Go after that!|Faster on foot!|It is yours!|Stay away!'
};
export function routesFor(id){
 return id==='duo'?['foot','ride','chase','backseat']:TYPES[id]?.car?['foot','ride','chase']:isRider(id)?['abandon','remount']:['foot'];
}
export function withStory(a,b){
 const id=a.id,k=b.kit,crew=TYPES[id]?.car,rider=isRider(id);
 b.actorId=id;b.trigger=a.local;b.inCar=!!a.inCar;
 b.script=[];b.effects=[];
 const stage=a.inCar?'seat':b.pit?'pit':rider&&a.local>5.69?'moving':'walk';
 const at=b.burstAt??0;
 if(k===9){
  const options=routesFor(id);
  if(!options.includes(b.ghostRoute))b.ghostRoute=options[draw('route-'+id+stage,options.length)];
  if(![-1,1].includes(b.direction))b.direction=draw('exit-'+id+b.ghostRoute,2)?1:-1;
  if(['backseat','ride'].includes(b.ghostRoute))b.duration=at+(a.inCar?13.38:15.98);
  if(b.ghostRoute==='remount')b.duration=at+16.88;
 }
 const pool=[id,stage,k,b.ghostRoute].join('.');
 const effect=(time,name,level,pan=0,rate=1)=>b.effects.push({time,name,level,pan,rate});
 const cue=(group,who,start,end)=>{
  const n=draw(pool+group,10);
  const text=locale==='ja'?scripts[group][n]:alternate[group]?.split('|')[n];
  if(text)b.script.push({who,start,end,text,n,group});
  return n;
 };
 if(k===7||k===8){
  const time=k===7?4.65:8.29;
  const order=cue(k===7?'bikeOrder':'arrest','police',time,time+1.46);
  const reply=cue(crew?'pairProtest':'protest','thief',time+1.53,time+(k===7?2.65:3.33));
  effect(time,'order-'+order,.78,k===7?.42:-.22);
  effect(time+1.53,'cue-extra-'+b.key[0]+reply,.8,.08);
 }
 if((k===5||k===6)&&!rider){
  const n=cue(k===6?'glove':'bugs','thief',k===6?(crew?2.02:1.44):crew?1.34:.42,k===6?3.04:3.19);
  if(k===6)effect(1.43,'cue-extra-'+b.key[0]+n,.63,-.07);
 }
 if(k===9){
  const route=b.ghostRoute,seat=route==='backseat';
  if(crew&&route!=='foot'){
   const ev=departAt(a,b);
   const start=seat?ev-1.57:route==='chase'?6.59:a.inCar?6.88:7.04;
   const key=seat?'driverBack':route==='chase'?(a.inCar?'driverEject':'driverChase'):(a.inCar?'driverSeated':'driverRide');
   const n=cue(key,'companion',start,start+1.39);
   effect(start,'cue-extra-'+(id==='duo'?'m':'f')+n,.77,.28);
   effect(ev-.23,'car-away',.59,.12,b.direction===1?1:.87);
   if(!a.inCar)effect(5.97,'door',.34,.28);
   if(route!=='chase'&&!a.inCar)effect(12.36,'door',.37,.1);
  }
  const when=route==='chase'?9.38:crew&&route!=='foot'?departAt(a,b)-.12:10.49;
  const voice=cue(route,'thief',when,when+(route==='chase'?1.27:1.49));
  if(when>=10.24)effect(when,'cue-ghost-'+b.key[0]+voice,.73);
 }
 if(rider&&k!=null){
  const motor=id!=='scooter';
  const start=k===6?1.44:k===5?.21:k===9?.34:k===3?.83:.1;
  cue((id==='motorbike'?'rider':id)+k,'thief',start,k===3?1.98:k<=4?Math.min(1.21,b.delay):k===6?3.04:k===5?1.8:1.94);
  if(k===6)effect(1.46,'cue-extra-'+b.key[0]+draw(pool+'.voice',10),.63,-.08);
  if(k<=4){
   const time=Math.max(2.23,Math.min(b.duration-at-1.24,b.delay-at+1.38));
   const voice=cue(b.pit?'pitRide':motor?'motor':'kick','thief',time,time+1.19);
   effect(time,'reaction-'+b.key[0]+(voice%3+1),.48,0,.9+.024*voice);
  }
  if(!b.pit&&a.local>5.69){
   effect(.02,motor?'bike-brake':'wheel-brake',.48,.19,id==='cruiser'?.77:1);
   if([5,6,7,8,9].includes(k))effect(k===6?1.13:.79,motor?'bike-rest':'wheel-rest',.52,.22,id==='cruiser'?.81:1);
  }
  if(k===9&&b.ghostRoute==='remount')effect(11.94,motor?'bike-away':'wheel-away',.55,.05,id==='cruiser'?.81:1);
  if(k<=4)effect(b.duration-at-.31,motor?'bike-away':'wheel-away',.31,.04,id==='cruiser'?.81:1);
 }
 return withCompanion(a,b);
}
export function sentence(b,time){
 if(!b?.script)return;
 const t=time-(b.burstAt??0);
 if(t<0)return sentence(b.prior,time);
 return b.script.findLast(c=>t>=c.start&&t<c.end);
}
