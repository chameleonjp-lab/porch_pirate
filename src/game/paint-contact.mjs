import {porchFloor,DOOR,VIEW,OWN_CAR} from '../render/doorcam.mjs';
import {insidePit,pitDepth,pitOrigin} from '../render/excavation.mjs';
import {vehicleProfiles} from '../render/realism.mjs';

// These are the very same centre coordinates and orientation as the parked
// car in scene.mjs. Dimensions and roof contours come from the vehicle mesh.
export {OWN_CAR};
export const SECOND_BURST=.81;
// The first eight accents are already in pops.wav (tools/trap-sounds.py).
export const popTrack=[0,.062,.12,.256,.297,.36,.52,.61];
export const popTimes=(level=1)=>popTrack.concat(
 Array.from({length:2*(level-1)},(_,i)=>popTrack.at(-1)+.055*(i+1))
);
const TAU=Math.PI*2;
export const newSeed=()=>Math.floor(Math.random()*4294967296)>>>0;
export function randomStream(seed){
 let state=seed>>>0;
 return ()=>{
  state=(state+0x6D2B79F5)>>>0;
  let x=Math.imul(state^state>>>15,1|state);
  x^=x+Math.imul(x^x>>>7,61|x);
  return ((x^x>>>14)>>>0)/4294967296;
 };
}
export function chargedCount(kit,level){
 return [240+90*(level-1),188+80*(level-1),54+30*(level-1),161+60*(level-1),26+10*(level-1)][kit];
}
export function flightPoint(p,t){
 const f=(1-Math.exp(-p.drag*t))/p.drag;
 return [p.x+p.vx*f+p.wind*(t-f),p.y+p.vy*f-p.gravity*(t-f)/p.drag,p.z+p.vz*f];
}
const lerp=(a,b,f)=>a+(b-a)*f;
function balls(pose,owner,open=false,travel=0){
 if(!pose||pose.seated&&!open)return [];
 const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
 const list=[],sphere=(point,r,h,y,face=false,hand=0)=>{
  if(travel)point=[point[0]+travel,point[1],point[2]];
  if(face&&pose.look){
   const yaw=Math.atan2(pose.look[0],pose.look[2]);
   list.push({point,r,h,y,face,hand,owner,c:Math.cos(yaw),s:Math.sin(yaw)});
  }else list.push({point,r,h,y,face,hand,owner,c,s});
 };
 sphere(pose.head,.141,.163,1.598,true);
 sphere(pose.shoulder,.211,.168,1.34);
 sphere(pose.chest,.204,.215,1.224);
 sphere(pose.hips,.192,.259,.902);
 for(const i of [0,1]){
  sphere(pose.hands[i],.09,.10,.98,false,i?1:-1);
  sphere(pose.elbows[i],.083,.127,1.127,false,i?1:-1);
  sphere(pose.knees[i],.095,.19,.48);
 }
 return list;
}
// First segment intersection against an ellipsoid. The CPU colour layer,
// stained garment mask and score all use this one impact record.
function crossBall(a,b,o){
 const x=(a[0]-o.point[0])/o.r,y=(a[1]-o.point[1])/o.h,z=(a[2]-o.point[2])/o.r;
 if(Math.abs(x)>3||Math.abs(y)>3||Math.abs(z)>3)return 2;
 const dx=(b[0]-a[0])/o.r,dy=(b[1]-a[1])/o.h,dz=(b[2]-a[2])/o.r;
 const n=x*x+y*y+z*z-1,k=x*dx+y*dy+z*dz,l=dx*dx+dy*dy+dz*dz;
 if(n<=0)return 0;
 const disc=k*k-l*n;
 if(disc<0||k>=0||l<1e-10)return 2;
 return (-k-Math.sqrt(disc))/l;
}
function vehicle(key,type,origin,turned){
 const {length,width,deck,height}=vehicleProfiles[type];
 return {key,type,origin,turned,length,width,deck,height};
}
function carCoords(o,[x,y,z]){
 const dx=x-o.origin[0],dz=z-o.origin[2];
 return [o.turned?-dz:dx,y-o.origin[1],o.turned?dx:dz];
}
function inCar(o,[u,y,v]){
 if(Math.abs(u)>o.length/2||Math.abs(v)>o.width/2||y<.19||y>o.height)return false;
 // Low door, open seats, raised windscreen, hood and luggage deck.
 if(o.softTop){
  if(u>1.04&&u<1.17&&y<1.2)return true;
  if(u< -1||u>1.04)return y<.83;
  return y<(Math.abs(v)>.79?.85:.56);
 }
 let roof=o.deck.at(-1)[1];
 for(let j=1;j<o.deck.length;j++){
  const [x0,y0]=o.deck[j-1],[x1,y1]=o.deck[j];
  if(u<=x1){roof=lerp(y0,y1,Math.max(0,(u-x0)/(x1-x0)));break}
 }
 const half=o.width*.5*(1-.085*(u*2/o.length)**6)*(1-.19*Math.max(0,(y-.79)/(o.height-.79)));
 return Math.abs(v)<=half&&y<=roof;
}
function detect(flight,field,rnd){
 const {people,cars,inside,powder,peopleAt}=field;
 const dt=1/52,limit=powder?1.54:1.21;
 let a=[flight.x,flight.y,flight.z];
 for(let j=1;j*dt<limit;j++){
  const b=flightPoint(flight,j*dt);
  let first=1.0001,key,who,body,car;
  if(inside){
   if(Math.abs(b[2]-VIEW.lane[2])>.75||b[1]>1.31||b[1]<.42||Math.abs(b[0]-VIEW.lane[0])>1.28){
    key='inside';first=1;
   }
  }else{
   const below=insidePit(field.hole,b[0],b[2]);
   const floor=below?field.hole[1]-field.depth:porchFloor(b[0],b[2]);
   if(!below&&field.hole&&b[1]<floor&&insidePit(field.hole,a[0],a[2])){
    flight.stop=j*dt;return null;
   }
   if(b[1]<=floor){if(below){flight.stop=j*dt;return null}key=b[2]>3.58?'deck':b[2]>-.29?'yard':'street';first=Math.max(0,Math.min(1,(a[1]-floor)/(a[1]-b[1]||1)))}
   if(b[2]>=DOOR.z-.075){key='wall';first=1}
   for(const o of cars){
    if(!inCar(o,carCoords(o,b)))continue;
    let lo=0,hi=1;
    for(let k=0;k<6;k++){
     const m=(lo+hi)/2;
     if(inCar(o,carCoords(o,a.map((v,i)=>lerp(v,b[i],m)))))hi=m;else lo=m;
    }
    if(hi<=first){first=hi;key=o.softTop&&Math.abs(b[0]-o.origin[0])<1.07&&Math.abs(b[2]-o.origin[2])<.812?'inside':o.key;car=o}
   }
   for(const target of (peopleAt?peopleAt(j+Math.round(flight.start/dt)):people)){
    const u=crossBall(a,b,target);
    if(u<first&&u<=1){
     first=u;body=target;who=target.owner;key=who==='carrier'?(target.face?'face':'body'):who;car=null;
    }
   }
  }
  if(key){
   const [x,y,z]=a.map((v,i)=>lerp(v,b[i],first));
   const t=(j-1+first)*dt;
   flight.stop=t;
   const mark={key,x,y,z,hitMs:1000*(flight.start+t),powder,phi:rnd()*TAU,w:flight.size*1.85,d:flight.size*(.58+rnd()),id:flight.id};
   if(body){
    const dx=x-body.point[0],dz=z-body.point[2],front=dx*body.s+dz*body.c;
    if(front<0&&!body.hand)return null; // an occluded surface, never print through the torso
    mark.u=body.hand?(.5+body.hand*.355):.5+(dx*body.c-dz*body.s)/1.22;
    mark.v=1-(body.y+(y-body.point[1])*.87)/1.8;
    mark.face=body.face;mark.hand=!!body.hand;
   }
   if(car){
    const [u,h,v]=carCoords(car,[x,y,z]);
    if(car.softTop)mark.carX=u;
    mark.side=v<0?-1:1;mark.along=u/car.length+.5;mark.height=h/car.height;
   }
   return mark;
  }
  a=b;
 }
 flight.stop=limit;return null;
}
export function simulate({pose,convertible=false,travel=0,partner=null,passer=null,car=null,own=false,inside=false,kit=0,level=1,seed=newSeed(),movingPose=null,pit:hole=null,depth=pitDepth(level),secondPose=null,secondPasser=passer,secondPartner=partner}){
 const rnd=randomStream(seed),particles=[],contacts=[],bursts=[];
 const powder=kit===1,pop=kit===2,pit=kit===4;
 const cars=[];
 const openTop=inside&&convertible;
 if(car)cars.push({...vehicle('outside',car,[VIEW.lane[0]+travel,0,VIEW.lane[2]],false),softTop:convertible});
 if(own)cars.push(vehicle('mycar','suv',OWN_CAR,true));
 // Sample moving body, companion and pedestrian on the same clock as the
 // scene. Cache across flights and both waves to bound work on phones.
 const frameCache=[];
 const peopleAt=movingPose&&!inside&&!pop&&!pit?tick=>{
  if(!frameCache[tick]){
   const p=movingPose(tick/52);
   frameCache[tick]=[...balls(p.pose,'carrier'),...balls(p.partner,'accomplice'),...balls(p.passer,'passer')];
  }
  return frameCache[tick];
 }:null;
 const count=chargedCount(kit,level),extra=level-1;
 const pops=pop?popTimes(level):null;
 for(let wave=0;wave<(kit===3?2:1);wave++){
  const p=wave&&secondPose?secondPose:pose;
  const people=inside&&!openTop?[]:[...balls(p,'carrier',openTop,travel),...balls(wave?secondPartner:partner,'accomplice',openTop,travel),...balls(wave?secondPasser:passer,'passer')];
  const field={people,cars,inside:inside&&!openTop,powder,peopleAt,hole,depth};
  const at=openTop?[VIEW.lane[0]+travel-.24,.991,VIEW.lane[2]+.33]:inside?[VIEW.lane[0]-.50,1.04,VIEW.lane[2]]:pit?pitOrigin(p.hips,own,p.board,partner?.hips):p.parcel.center.slice();
  if(!pit&&!inside)at[1]+=.132;
  const delay=wave?SECOND_BURST:0,wind=(rnd()-.5)*1.48;
  const jets=Array.from({length:4+Math.floor(4*rnd())},()=>rnd()*TAU);
  bursts.push({at,delay,wind,seed:rnd()*TAU});
  for(let i=0;i<count;i++){
   // Jet direction, speed, wind and onset are re-sampled for each discharge.
   const aimed=i%3===0&&!pit&&!pop;
   const az=aimed?p.yaw+Math.PI+(rnd()-.5)*1.20:rnd()<.58?jets[i%jets.length]+(rnd()-.5)*.72:rnd()*TAU;
   const radius=rnd()*(pit?.36:.108),sx=Math.sin(az),sz=Math.cos(az);
   const power=(1+.052*extra)*(wave?1.09:1);
   const speed=(pit?.86:powder?3.32:2.65)*(.25+.91*rnd())*power;
   const f={id:particles.length,x:at[0]+sx*radius,y:at[1]+.014,z:at[2]+sz*radius,
    start:delay+(pop?pops[i%pops.length]+rnd()*.023:rnd()*(powder?.195:.07)),vx:sx*speed,vz:sz*speed,
    vy:(pit?1.34:powder?1.58:pop?2.1:2.62)*(.19+1.12*rnd())*Math.sqrt(power),
    size:(powder?.059:pop||pit?.022:.026)*(.43+1.54*rnd()**2)*(1+.055*extra),
    gravity:powder?3.23:9.81,drag:powder?1.84:pop?1.6:.63,wind,spin:rnd()*TAU,wave};
   // The upward fan clears the shoulder line. Lower jets still meet
   // occupants, upholstery and the nearest door instead of crossing them.
   if(openTop&&i%3!==0){
    f.vy+=(powder?1.6:2.25)*(.5+rnd())*power;
    f.vx*=1.29;f.vz*=1.29;
   }
   if(!pit&&!pop){
    const hit=detect(f,field,rnd);
    if(hit)contacts.push(hit);
   }else f.stop=pit?.39:.36+.39*rnd();
   particles.push(f);
  }
 }
 contacts.sort((a,b)=>a.hitMs-b.hitMs);
 const groups={};
 for(const hit of contacts)(groups[hit.key]??=[]).push(hit);
 const floor=contacts.filter(q=>['deck','yard','street'].includes(q.key));
 return {particles,contacts,bursts,groups,floor,kit,level,seed,inside,openTop,hole,depth,at:bursts[0].at};
}
