import {PATROL,SQUAD,GHOST,GHOST_RANK,GHOST_SCORE,available} from '../game/patrol.mjs';
import {LOVE} from './love.mjs';
import {ribbonLitter} from './ribbons.mjs';
import {DEVIL,DEVIL_RANK,DEVIL_SCORE,DEVIL_TITLE,devilAvailable} from './devil.mjs';
import {COLOR_COST,colors,hasColor,tintable} from './palette.mjs';
import {unpack} from '../save/save-format.mjs';
import {samplePose} from '../animation/pickup.mjs';
import {simulate,randomStream} from './paint-contact.mjs';
import {TYPES,isRider} from './cast.mjs';
import {CAM,VIEW} from '../render/doorcam.mjs';
import {stride} from '../animation/stride.mjs';
import {ride} from '../animation/rider.mjs';
export {TYPES};
export const KITS={
 0:{name:'インク',price:0,color:'#39e6ff',style:'広く飛び散る液体。服や顔に当たるほど高得点。'},
 1:{name:'色の粉',price:1250,color:'#ff75ba',style:'色の付いた煙が広がり、ゆっくり沈む。近くを巻き込みやすい。'},
 2:{name:'爆竹',price:1700,color:'#ffbc54',style:'音と紙吹雪で驚かせる。色は付かず、清掃減点なし。'},
 3:{name:'2段インク暴発',price:4250,color:'#a9ed60',style:'最初の飛沫のあと、もう一度インクが飛び出す。'},
 [LOVE]:{name:'愛の手',price:50000,color:'#ff3658',style:'箱からグローブが飛び出してノックアウト！ 大量のテープが体に絡みます。敷地に落ちた分の清掃費は通常の約半額です。'},
 [PATROL]:{name:'呼んでみた',price:120000,color:'#243552',style:'箱が爆発して黒煙が上がり、米国の白バイ隊員がサイレンを鳴らして駆けつけます。'},
 [SQUAD]:{name:'終わったね',price:130000,color:'#3965db',style:'感電のあとに逃げ出すと、パトカー2台と警官4人が到着。確保して連行します。'},
 [GHOST]:{name:'ずっと一緒',price:150000,color:'#83f3df',style:'気絶から覚めても幽霊がついてくる。その日の得点は −20,000 pt 固定。'},
 [DEVIL]:{name:'悪魔',price:100000,color:'#0a090d',style:'大量の黒いゴキブリと悲鳴。発動するとその日の得点は −10,000 pt 固定。'},
};
export const kitIds=Object.keys(KITS).map(Number);
export function paintColor(d,kit){
 const custom=tintable(kit)&&hasColor(d.colorMask,d.paint)&&d.paint;
 return custom?colors[custom].hex:KITS[kit]?.color??'#966747';
}
export const PIT=4,PIT_COST=2800;
export const LOAD_COST=[0,0,3200,5200,7800,11000,15000,20000,26000,33000];
export const loadBonus=level=>12*(level-1);
export const LOCATIONS=['緑の住宅街','海辺の家','山あいのロッジ','紅葉の和風邸宅','砂漠の邸宅','雪の街の家','南部の洋館'];
export const periods=['朝','昼','夜'];
const signalRanges=[5.5,7,8.5,10.2,12.7];
export const rangeFor=level=>signalRanges[level-1];
export const reachesCabin=limit=>limit>=signalRanges[3];
// Name, price and total bonus percent for the one label on the box.
export const DECOYS=[['Chameleon.JP 段ボール',0,0],['優先配送ラベル',3000,6],['特急配送ラベル',6500,12]];
export const ANTENNA=[0,4200,8000,14000,22000];
const S='sprinter',C='car_team',Q='cautious',K='scooter',M='motorbike',F='impostor',P='scout',B='boss';
// Each new vehicle first arrives in the morning, then joins the rotation.
const schedule=[
 [S,Q,P],[F,P,S],[[Q,1],[S,1],[F,1]],
 [K,S,[P,1]],[Q,K,[F,1]],[P,[Q,1],K],
 [M,P,[K,1]],[F,[M,1],Q],[[K,1],M,[P,1]],
 [C,[M,1],B]
];
const rotation=[S,C,Q,K,F,P,M];
const arrivals=[[12,'cruiser'],[15,'runner'],[20,'duo']];
// A stable draw per day keeps the next-day notice, reloads and all
// three visits in sync. The first new porch debuts on day 15.
export function porchForDay(n){
 if(n<15)return (n-1)%4;
 const draw=randomStream(n^0x95a21b)();
 return n===15?4+Math.floor(draw*3):Math.floor(draw*LOCATIONS.length);
}
export function daySpec(n){
 const a=schedule[n-1]??Array.from({length:3},(_,i)=>i===2&&n%5===0?B:[rotation[(n*5+i*3)%rotation.length],(n+i)%3===1]);
 if(n>10){
  for(const [day,id] of arrivals){
   if(n===day)a[0]=id;
   else if(n>day&&(n-day)%4===0)a[id==='runner'?1:id==='cruiser'?0:2]=id;
  }
 }
 const events=a.map((v,i)=>{
  const [one,cross]=Array.isArray(v)?v:[v];
  return {actors:[one],crew:TYPES[one].car,bystander:!!cross,delay:i===0?2:1.85,
   period:periods[i],weather:i===2?'night':i===0?'evening':n%5===0?'rain':'sunny'};
 });
 return {n,location:porchForDay(n),myCar:n>=10,events,weather:events[0].weather};
}
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// The rear-seat silhouette replaces the upright rig at this same instant.
export const driverSeatAt=id=>TYPES[id].dur-1.48-.24;
export const rearSeatAt=id=>TYPES[id].dur-1.48+.36;
export const carTravel=a=>3.55*Math.max(0,a.local-TYPES[a.id].dur+.24)**2;
function distanceAt(id,local,route){
 const b=TYPES[id],a={id,local,route,end:b.dur};
 if(b.car&&local>=rearSeatAt(id))return Math.hypot(VIEW.lane[0]-.59+carTravel(a)-CAM.from[0],-3.10-CAM.from[2]);
 const s=stride(a,0);let [x,,z]=s.root;
 if(isRider(id)){
  const {board,steer}=ride(a,s.info.park);
  x+=(board.x-x)*steer;z+=(board.z-z)*steer;
 }
 return Math.hypot(x-CAM.from[0],z-CAM.from[2]);
}
// Find the actual point where the route leaves radio range. Upgrades never
// stretch the gait cycle or delay the car's departure.
const cutoffs=new Map();
export function rangeExit(id,route,level){
 const key=[id,route,level].join('/');
 if(!cutoffs.has(key)){
  let lo=TYPES[id].grab+.5,hi=TYPES[id].dur+9;
  const limit=rangeFor(level);
  for(let j=0;j<48;j++){
   const m=(lo+hi)/2;
   if(distanceAt(id,m,route)<limit)lo=m;else hi=m;
  }
  cutoffs.set(key,hi);
 }
 return cutoffs.get(key);
}
export function actorAt(id,t,antenna=0,decoy=0,route=0,load=1){
 const level=antenna+1,b=TYPES[id],local=Math.max(0,t),end=rangeExit(id,route,level),active=local>=b.grab&&local<end;
 const inCar=b.car&&local>=rearSeatAt(id),enclosed=inCar&&local>=b.dur-.98;
 const ratio=clamp((local-b.grab)/(end-b.grab),0,1);
 const distance=distanceAt(id,local,route),limit=rangeFor(level);
 const signal=local>=end?0:Math.max(1,Math.min(100,Math.ceil(100*(limit-distance)/(limit-2.24))));
 // Short-range antennas give a timing opportunity in the yard, before
 // the car can be reached. The scene's physical curb stays at 6.95 m.
 const zone=local<b.grab+.26?'A':inCar?'D':distance<Math.min(6.95,limit-1.85)?'B':'C';
 return {id,local,end,route,load,limit,distance,ratio,signal,active,zone,inCar,enclosed,decoy,
  stage:local<b.grab-1.15?'approach':local<b.grab?'inspect':local>=end?'escape':inCar?'seated':'flee'};
}
export function canPit(a){
 if(!a?.active||a.inCar||isRider(a.id)&&a.local>5.63)return false;
 const [x,,z]=stride(a).root;
 return z>.23&&z<3.07&&x>CAM.from[0]-1.28&&x<CAM.from[0]+1.98;
}
// Round only after adding the original capped charges. Carry each remainder
// to the next row, so the bill and the deduction always agree to 10 pt.
export function cleanupCharge(original){return 10*Math.round(original*7/100)}
export const LABEL={timing:'発動距離',face:'顔',body:'服・手',inside:'車内',outside:'逃走車',accomplice:'同行者',wall:'玄関・外壁',yard:'庭・私道',mycar:'自家用車',passer:'通行人',noise:'驚き',pit:'落とし穴',cloud:'色の粉の広がり',chain:'2段命中',combo:'落下後に箱を発動',upgrade:'強化ボーナス',knockout:'ノックアウト',arrest:'確保',escort:'逮捕・連行'};
export function preciseAim(a){
 if(!a?.active)return false;
 const b=TYPES[a.id];
 if(b.car&&reachesCabin(a.limit))return a.enclosed&&a.local>=b.dur-.61&&a.local<=b.dur-.17;
 // The carrier stops to load the rack before accelerating. A distance
 // threshold alone can flicker on and off while they climb aboard.
 if(isRider(a.id))return a.zone==='C'&&a.end-a.local<=.51&&a.end-a.local>.10;
 const left=a.limit-a.distance;
 return a.zone==='C'&&left>=.5&&left<=Math.max(1.32,(a.limit-2.24)*.19);
}
export const timingRates={early:.55,precise:1.32,closed:1.15,low:1.12};
// Use the same integer as the meter. Zero is already out of range.
export const lowSignal=a=>!!a?.active&&a.signal>0&&a.signal<10;
// All rates are whole percentages. Multiply their integer factors first so
// a half point (e.g. 890 × 115 / 100) cannot round down to the previous point.
function applyRates(base,bonuses){
 const total=bonuses.reduce((v,b)=>v*Math.round(b.x*100),base);
 return Math.round(total/100**bonuses.length);
}
export function outcome(a,kit=0,e={},day={}){
 if(!a?.active||a.stage==='escape'||kit===PIT&&!canPit(a))return miss('範囲外');
 if(kit===GHOST){
  const at=[...(e.pose??samplePose(a)).parcel.center];
  return {ghost:true,score:GHOST_SCORE,base:0,penalty:0,parts:[],bonuses:[],fail:false,title:KITS[kit].name,
   spray:{at,kit,inside:a.inCar,groups:{},contacts:[],floor:[],particles:[]}};
 }
 if(kit===DEVIL){
  const at=[...(e.pose??samplePose(a)).parcel.center];
  if(a.inCar)at[0]+=carTravel(a);
  return {devil:true,score:DEVIL_SCORE,title:DEVIL_TITLE,base:0,penalty:0,parts:[],bonuses:[],fail:false,
   spray:{at,kit,inside:a.inCar,groups:{},contacts:[],floor:[],particles:[]}};
 }
 const level=e.level??a.load??1,pit=kit===PIT;
 const spray=kit===LOVE||kit===PATROL||kit===SQUAD?{
  at:[...(e.pose??samplePose(a)).parcel.center],kit,inside:a.inCar,groups:{},contacts:[],floor:[],particles:[]
 }:simulate({...e,pose:e.pose||samplePose(a),inside:a.inCar,kit,level,
  convertible:a.id==='duo',travel:a.inCar?carTravel(a):0,car:TYPES[a.id].car?(a.id==='boss'?'minivan':'sedan'):null,own:!!day.myCar});
 const hits=spray.groups,parts=[],bonuses=[];
 const add=(key,value,cells=1)=>{if(value)parts.push({key,value,cells})};
 // Only unique touched patches contribute. Dense discharges and a second
 // hit on the same spot cannot multiply the same points indefinitely.
 const count=arr=>new Set(arr.map(q=>q.u!=null?
  [Math.floor(q.u*28),Math.floor(q.v*36)].join('/'):
  [Math.floor(q.x*6),Math.floor(q.y*6),Math.floor(q.z*6)].join('/'))).size;
 const charge=amount=>kit===LOVE?10*Math.round(cleanupCharge(amount)/20):cleanupCharge(amount);
 let originalBill=0;
 const award=(key,arr,rate,cap)=>{
  if(!arr?.length)return;
  const cells=count(arr),value=Math.min(cap,Math.abs(rate)*cells);
  if(rate>=0){add(key,value,cells);return}
  const before=charge(originalBill);originalBill+=value;
  add(key,before-charge(originalBill),cells);
 };
 const early=a.zone==='A'||a.zone==='B';
 const precise=preciseAim(a);
 const low=lowSignal(a);
 const distance=Math.round(95+395*clamp((a.distance-2.4)/7.1,0,1));
 add('timing',pit?250:distance);
 if(pit){
  const centered=1-Math.abs(1.7-stride(a).root[2])/1.76;
  add('pit',Math.round(365+centered*300));
 }else if(kit===LOVE){
  add('knockout',560);
  if(!a.inCar){
   const {deck,yard}=ribbonLitter(e.streamerOrigin??e.pose?.streamerOrigin??spray.at,
    e.streamerSeed??e.pose?.streamerSeed??e.seed??0,level,e.pit);
   award('wall',deck,-19,360);
   award('yard',yard,-7,210);
  }
 }
 else if(kit===PATROL)add('arrest',1800);
 else if(kit===SQUAD)add('escort',2400);
 else if(kit===2)add('noise',Math.round(335+(a.inCar?65:0)));
 else{
  award('face',hits.face,kit===1?46:38,240);
  award('body',hits.body,kit===1?16:12,320);
  award('accomplice',hits.accomplice,20,135);
  award('inside',hits.inside,13,540);
  award('outside',hits.outside,15,120);
  award('mycar',hits.mycar,-55,560);
  award('passer',hits.passer,-95,750);
  award('wall',[...hits.deck||[],...hits.wall||[]],-19,360);
  award('yard',hits.yard,-7,210);
  if(kit===1&&hits.face&&hits.body)add('cloud',73);
  if(kit===3&&[0,1].every(n=>spray.contacts.some(h=>['body','face','inside'].includes(h.key)&&spray.particles[h.id].wave===n)))add('chain',92);
 }
 // Reward the effect itself once, independently of the distance and
 // cleanup. A second hit on the same patch is still only one hit.
 const effect=parts.reduce((sum,p)=>sum+(p.key==='timing'?0:Math.max(0,p.value)),0);
 add('upgrade',Math.round(effect*loadBonus(level)/100));
 if(!pit){
  if(precise)bonuses.push({label:'狙いどころ',x:timingRates.precise});
  else if(early)bonuses.push({label:'早押し',x:timingRates.early});
  if(a.enclosed)bonuses.push({label:'車のドアが閉じた後',x:timingRates.closed});
  const tag=DECOYS[a.decoy];
  if(tag?.[2])bonuses.push({label:tag[0],x:(100+tag[2])/100,delivery:true});
 }
 if(low)bonuses.push({label:'電波の残りが10%未満',x:timingRates.low});
 const base=parts.reduce((s,p)=>s+Math.max(0,p.value),0);
 const penalty=parts.reduce((s,p)=>s-Math.min(0,p.value),0);
 const score=Math.max(0,applyRates(base,bonuses)-penalty);
 return {score,base,penalty,parts,bonuses,fail:false,spray,
  title:pit?'落とし穴！':precise?'絶好のタイミング！':a.enclosed?'車内で発動':early?'早すぎた！':low?'電波の残りが10%未満':KITS[kit].name};
}
export const miss=(title)=>({title,score:0,base:0,penalty:0,parts:[],bonuses:[],fail:false,miss:true});
export const grades=[
 {rank:'F',min:0},{rank:'C',min:1500},{rank:'B',min:2900},
 {rank:'A',min:4400},{rank:'S',min:6300}
];
export const rank=score=>score===GHOST_SCORE?GHOST_RANK:score===DEVIL_SCORE?DEVIL_RANK:grades.findLast(g=>score>=g.min)?.rank??'F';
export const nextGrade=score=>score===DEVIL_SCORE||score===GHOST_SCORE?undefined:grades.find(g=>g.min>score);
export function pitCombo(pit,box){
 // One daily report entry. The timing points belong to the fall. Count the
 // second payload's actual hits once, with a separate reward for timing it.
 if(!pit?.parts.some(p=>p.key==='pit')||pit.parts.some(p=>p.key==='combo')||!box?.spray||box.spray.kit===PIT)return pit;
 if(box.devil||box.ghost){
  const {spray,...report}=box;
  return {...report,event:pit.event};
 }
 // The fall owns the signal bonus. Only the box's effects get its label
 // multiplier. Neither applies to the fixed follow-up or cleanup.
 const hits=box.parts.filter(p=>p.key!=='timing');
 const delivery=box.bonuses.filter(b=>b.delivery);
 const boxBase=hits.reduce((sum,p)=>sum+Math.max(0,p.value),0);
 const parts=[...pit.parts,...hits,{key:'combo',value:450,cells:1}];
 const base=parts.reduce((sum,p)=>sum+Math.max(0,p.value),0);
 const penalty=parts.reduce((sum,p)=>sum-Math.min(0,p.value),0);
 const score=pit.score+applyRates(boxBase,delivery)+450-box.penalty;
 return {...pit,parts,base,penalty,bonuses:[...pit.bonuses,...delivery],score:Math.max(0,score),title:'落とし穴 ＋ '+KITS[box.spray.kit].name};
}
export const initial=()=>({v:3,day:1,cash:0,best:0,bestV2:0,colorMask:0,paint:0,owned:[0],load:1,pit:false,antenna:0,decoy:0,zoom:false,guide:false,sound:true});
export function fromJSON(s){
 try{const d=unpack(JSON.parse(s)),x=initial();if(![1,2,3].includes(d?.v))return x;
  for(const [k,lo,hi] of [['day',1,100000],['cash',0,1e9],['best',0,1e9],['bestV2',0,1e9],['antenna',0,4],['decoy',0,2],['load',1,9]])if(Number.isSafeInteger(d[k]))x[k]=clamp(d[k],lo,hi);
  for(const k of ['zoom','guide','sound'])if(typeof d[k]==='boolean')x[k]=d[k];
  if(d.v===3){
   x.pit=d.pit===true;
   if(Number.isInteger(d.colorMask)&&d.colorMask>=0&&d.colorMask<128&&hasColor(d.colorMask,d.paint)){
    x.colorMask=d.colorMask;x.paint=d.paint;
   }
   if(Array.isArray(d.owned))x.owned=kitIds.filter(i=>!i||d.owned.includes(i)&&available(d.owned,i)&&(i!==GHOST||d.owned.includes(PATROL))&&(i!==DEVIL||devilAvailable(x.day)));
  }else{
   // Old G rewards were one tenth of the daily score. Preserve purchasing
   // power, earned levels and hardware. v2's freely available kits were not purchases.
   if(d.v===1&&Array.isArray(d.owned))for(const id of new Set(d.owned)){
    if(Number.isInteger(id)&&id>=1&&id<=4)x.cash+=[0,350,650,900,1200][id];
   }
   x.cash=Math.min(1e9,x.cash*10);x.load=Math.min(5,x.day)+x.antenna;
  }
  return x;
 }catch{return initial()}
}
export function order(d,kind,i){
 const t=structuredClone(d);let cost;
 if(!Number.isInteger(i)||i<0)return d;
 if(kind==='kit'&&!available(d.owned,i))return d;
 if(kind==='kit'&&i===DEVIL&&!devilAvailable(d.day))return d;
 if(kind==='kit'&&KITS[i]&&!d.owned.includes(i)){cost=KITS[i].price;t.owned.push(i);t.owned.sort((a,b)=>a-b)}
 if(kind==='color'&&i>0&&i<colors.length&&!hasColor(d.colorMask,i)){
  cost=COLOR_COST;t.colorMask=d.colorMask|(1<<(i-1));t.paint=i;
 }
 if(kind==='pit'&&!d.pit){cost=PIT_COST;t.pit=true}
 if(kind==='load'&&i===d.load+1&&i<=9){cost=LOAD_COST[i];t.load=i}
 if(kind==='decoy'&&DECOYS[i]&&i===d.decoy+1){cost=DECOYS[i][1];if(d.cash>=cost)t.decoy=i}
 if(kind==='antenna'&&ANTENNA[i]&&i===d.antenna+1){cost=ANTENNA[i];if(d.cash>=cost)t.antenna=i}
 if(kind==='zoom'&&!d.zoom){cost=3200;if(d.cash>=cost)t.zoom=true}
 if(kind==='guide'&&!d.guide){cost=3600;if(d.cash>=cost)t.guide=true}
 if(cost===undefined||d.cash<cost)return d;t.cash-=cost;return t;
}
