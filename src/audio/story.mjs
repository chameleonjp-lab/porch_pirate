import {shuffledTakes,lineFor} from './reactions.mjs';
import {pitSentence,pitSchedule} from '../animation/pit-sequence.mjs';
import {words} from '../i18n/index.mjs';
import {isRider,TYPES} from '../game/cast.mjs';
import {departAt} from '../animation/haunted-drive.mjs';
import {withCompanion,replyWindow} from './partner.mjs';
const pools=new Map();
const draw=(key,n)=>{
 if(!pools.has(key))pools.set(key,shuffledTakes(Math.random,n));
 return pools.get(key)();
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
 const effect=(time,name,level,pan=0,rate=1)=>{
  const speech=b.script.find(item=>Math.abs(item.start-time)<.03);
  const end=speech?.end??(time+(name.endsWith('-away')?2.31:.80)/rate);
  b.effects.push({time,name,level,pan,rate,end});
 };
 const cue=(group,who,start,end)=>{
  const n=draw(pool+group,10);
  const text=words[group][n];
  b.script.push({who,start,end,text,n,group});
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
  if(k===6)effect(crew?2.02:1.44,'cue-extra-'+b.key[0]+n,.63,-.07);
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
   if(a.local<TYPES[id].dur-1.72)effect(5.97,'door',.34,.28);
   if(route==='chase'&&a.inCar)effect(9.08,'door',.37,.1);
   if(route!=='chase'&&!a.inCar)effect(12.36,'door',.37,.1);
  }
  const when=route==='chase'?9.38:crew&&route!=='foot'?departAt(a,b)-.12:route==='remount'?11.77:10.49;
  const voice=cue(route,'thief',when,when+(route==='chase'?1.27:1.49));
  if(crew&&route!=='foot'&&(a.inCar||route==='chase')){
   // The driver can still be speaking at the generic wake-up cue.
   // Use one passenger take, on the reply's clock, including after a pit.
   const reply=b.script.at(-1);
   const last={...lineFor('ghost',b.key[0],voice),text:reply.text};
   b.words={...b.words,last,second:when};
   b.delay=at+when;b.mouth=last.mouth;b.text=last.text;
  }else effect(when,'cue-ghost-'+b.key[0]+voice,.73);
 }
 if(rider&&k!=null){
  const motor=id!=='scooter';
  const start=k===6?1.44:k===5?.21:k===9?.34:k===3?.83:.1;
  const hit=cue((id==='motorbike'?'rider':id)+k,'thief',start,k===3?1.98:k<=4?(b.burstAt!=null?1.21:Math.min(1.21,b.delay)):k===6?3.04:k===5?1.8:k===7&&b.pit?.84:1.94);
  if(k===6)effect(1.46,'cue-extra-'+b.key[0] +hit,.63,-.08);
  if(k<=4){
   // A late follow-up may already have finished the first spoken line.
   // Give the reaction a full window on the second trigger's clock.
   const time=Math.max(2.23,Math.min(b.duration-at-1.24,b.delay-at+1.38));
   b.duration=Math.max(b.duration,at+time+1.19+.53);
   const voice=cue(k===4?'pitRide':motor?'motor':'kick','thief',time,time+1.19);
   effect(time,'reaction-'+b.key[0]+(voice%3+1),.48,0,.9+.024*voice);
  }
  if(k<=4&&a.local>=6.45)effect(b.duration-at-.13,motor?'bike-away':'wheel-away',.31,.04,id==='cruiser'?.81:1);
  if(!b.pit&&a.local>5.69){
   effect(.02,motor?'bike-brake':'wheel-brake',.48,.19,id==='cruiser'?.77:1);
   if([5,6,7,8,9].includes(k))effect(k===6?1.13:.79,motor?'bike-rest':'wheel-rest',.52,.22,id==='cruiser'?.81:1);
  }
  if(k===9&&b.ghostRoute==='remount')effect(11.94,motor?'bike-away':'wheel-away',.55,.05,id==='cruiser'?.81:1);
 }
 withCompanion(a,b);
 // The partner now uses the same scene clock as the reply. A second burst,
 // pause or slow preview must not leave a delayed cry from the first act.
 const reply=replyWindow(b);
 if(crew&&reply){
  const [start,end]=reply;
  const third=b.feeling==='scream'||b.pit;
  // Never give both men the same intake or the second burst's cry.
  const alternateVoice=k>=5||b.burstAt!=null?'m1':b.kind==='stare'||third?'m2':'m3';
  const voice=id==='duo'?alternateVoice:'f1';
  const when=start+Math.min(.075,(end-start)*.2);
  effect(when,'reaction-'+voice,k>=5?.45:.51,.34,k>=5?1.08:.98);
  b.effects.at(-1).end=Math.min(end,k<=4&&b.burstAt==null?b.delay:Infinity);
 }
 return pitSchedule(b);
}
export function sentence(b,time){
 if(!b?.script)return;
 const pit=pitSentence(b,time);if(pit)return pit;
 const t=time-(b.burstAt??0);
 if(t<0)return sentence(b.prior,time);
 return b.script.findLast(c=>t>=c.start&&t<c.end);
}
