// One timeline for the occupants, door hinges, camera and parcel. Left/right
// are the rear passenger and driver as seen by the door camera.
import {exitSpot,sceneAge} from './pit-sequence.mjs';
import {hauntedDrive,hauntedDoors,ghostDriver,ghostPassenger} from './haunted-drive.mjs';
import {PATROL,SQUAD,GHOST} from '../game/patrol.mjs';
import {DEVIL} from '../game/devil.mjs';
import {LOVE} from '../game/love.mjs';
import {TYPES} from '../game/cast.mjs';
import {VIEW,porchFloor} from '../render/doorcam.mjs';
import {curbPath,travelPose,followRoute} from './travel.mjs';
import {angle,mix,lerp,smooth,offset} from './stride.mjs';
import {movePose,samplePose,partnerPose} from './pickup.mjs';
import {trackedCarX} from './knockout.mjs';

export const special=k=>[DEVIL,LOVE,PATROL,SQUAD,GHOST].includes(k);
const exits={
 [DEVIL]:[.22,.49],[LOVE]:[.88,.82],[PATROL]:[.58,.83],
 [SQUAD]:[4.81,.68],[GHOST]:[7.94,.76]
};
const lane=VIEW.lane[2];
const atSeat=(a,peer)=>a.local>=TYPES[a.id].dur-(peer?2.34:1.74);
const exitAt=(a,k,peer)=>!a.inCar&&(!peer||a.local<TYPES[a.id].dur-1.72)?0:exits[k][+peer];
const carX=(a,t)=>VIEW.lane[0]+(a.inCar?trackedCarX(a,t):0);
export function doorState(a,plan,t,normal){
 if(!special(plan?.kit)||t<0)return normal;
 t=sceneAge(plan,t);
 const doors={...normal,travel:carX(a,t)-VIEW.lane[0],driver:false,rearSeat:false,live:true};
 if(hauntedDrive(plan))return hauntedDoors(a,plan,t,doors,normal);
 for(const peer of [false,true]){
  const field=peer?'front':'opening';
  const when=exitAt(a,plan.kit,peer);
  // The driver reaches the rear door before the shocked passenger wakes.
  const approach=!peer&&plan.kit===SQUAD&&a.inCar?smooth((t-1.69)/.56):smooth((t-when+.39)/.39);
  doors[field]=atSeat(a,peer)?Math.max(normal[field],approach)*(1-smooth((t-when-1.37)/.48)):normal[field]*(1-smooth(t/.48));
 }
 return doors;
}
const keys=['hips','chest','shoulder','head'];
const joints=['hands','elbows','shoulders','feet','knees','kneeStarts'];
const glance=p=>angle(p.yaw,Math.atan2(p.look[0],p.look[2]));
const horizontal=p=>Math.hypot(p.look[0],p.look[2]);
export function blend(a,b,u,turnVia,gaze){
 if(u===1)return b;
 for(const k of keys)a[k]=mix(a[k],b[k],u);
 for(const k of joints)a[k]=a[k].map((v,i)=>mix(v,b[k][i],u));
 // At a reversing door or a tight curb, the moving target can pass
 // through the opposite bearing. Keep one turning arc for hips and boots.
 const delta=(x,y)=>turnVia==null?angle(x,y):angle(x,turnVia)+angle(turnVia,y);
 a.footYaw=a.footYaw.map((v,i)=>v+delta(v,b.footYaw[i])*u);
 a.footPitch=a.footPitch.map((v,i)=>v+angle(v,b.footPitch[i])*u);
 for(const k of ['handGrips','gestures'])a[k]=a[k].map((v,i)=>lerp(v,b[k][i],u));
 for(const k of ['sitting','rest','faint','prone','grip','pelvisPitch','run','walk','hipTurn','twist','weight','crouch'])a[k]=lerp(a[k]||0,b[k]||0,u);
 const yaw=gaze==='boarding'?lerp(a.yaw,b.yaw,u):a.yaw+delta(a.yaw,b.yaw)*u;
 if(turnVia!=null||gaze){
  // Opposing gaze vectors can cancel midway and snap the neck.
  // Follow the torso's turn and interpolate the gaze relative to it.
  const bearing=yaw+lerp(glance(a),glance(b),u);
  const r=lerp(horizontal(a),horizontal(b),u);
  a.look=[r*Math.sin(bearing),lerp(a.look[1],b.look[1],u),r*Math.cos(bearing)];
  a.forward=[Math.sin(yaw),0,Math.cos(yaw)];
 }else{
  a.look=mix(a.look,b.look,u);
  a.forward=mix(a.forward,b.forward,u);
 }
 a.yaw=yaw;
 a.expression.open=lerp(a.expression.open,b.expression.open,u);
 a.expression.blink=lerp(a.expression.blink,b.expression.blink,u);
 return a;
}
const person=(a,peer)=>peer?partnerPose(a):samplePose(a);
function seatOrigin(a,t,peer){
 const x=carX(a,t)+(peer?.55:-.60);
 return [x,0,lane+.28];
}
// Turn in the seat, clear the sill with the near foot, shift the hips,
// bring the other foot out, and only then straighten beneath the roof.
function leaveCar(a,plan,t,peer,reduced){
 const p=person(a,peer),k=plan.kit;
 movePose(p,carX(a,t)-VIEW.lane[0]);
 const start=exitAt(a,k,peer),age=t-start;
 const [x,,z]=seatOrigin(a,t,peer);
 const out=smooth((age-.09)/.64),up=smooth((age-.53)/.39),turn=smooth((age+.12)/.42);
 const inSeat=p.sitting,shock=smooth((t-.07)/.16)*(1-smooth((t-1.05)/.3));
 const dazed=k===LOVE?smooth((t-.72)/.2):k===SQUAD?smooth((t-.78)/.85):k===GHOST?smooth((t-4.04)/.89):0;
 const slump=peer?0:dazed*(1-smooth((age+.2)/.3));
 const worry=peer&&k===SQUAD?smooth(t/.54)*(1-smooth((age-.12)/.4)):0;
 const twitch=(reduced?.08:1)*(k===SQUAD&&!peer?.038:.006)*shock*Math.sin(57*t);
 const shudder=k===DEVIL&&!peer?smooth((t-.28)/.51):0;
 const anchor=[x-.073*out,.535+.078*out+.367*up,z+1.29*out];
 const hips=mix(p.hips,anchor,Math.max(inSeat,smooth(age/.58)));
 hips[0]+=.031*shudder*Math.sin(56*t)*(reduced?.05:1);
 const yaw=p.yaw+angle(p.yaw,peer?-.72:.18)*turn-worry*1.25;
 const bend=.08+.32*slump+.18*Math.sin(out*Math.PI)+worry*.22;
 const shoulder=offset(hips,yaw,twitch,.475-.09*slump-.13*Math.sin(out*Math.PI),bend);
 const head=offset(shoulder,yaw,-.6*twitch,.189-.118*slump,.073+.103*slump);
 const facing=yaw+(peer?-.84:0)*(1-up);
 Object.assign(p,{hips,shoulder,head,chest:mix(hips,shoulder,.67),yaw,
  forward:[Math.sin(yaw),0,Math.cos(yaw)],look:[Math.sin(facing),-.26-slump*.63,Math.cos(facing)],
  sitting:inSeat*(1-up),seated:!out,grip:0,twist:.09*shock,hipTurn:0,steps:[],walk:0,run:0,crouch:0});
 p.expression={...p.expression,open:(peer?.37:.86)*shock*(1-slump),blink:slump};
 for(let i=0;i<2;i++){
  const sign=i*2-1,step=smooth((age-i*.31)/.43),h=.08+.155*Math.sin(Math.PI*step);
  p.feet[i]=mix(p.feet[i],[x+sign*.134-.083,porchFloor(x,z+1.41)+h,z+1.47-i*.20],step);
  p.footPitch[i]=.22*Math.sin(Math.PI*step);p.footYaw[i]+=angle(p.footYaw[i],yaw)*turn;
  p.kneeStarts[i]=offset(hips,yaw,sign*.114,0,0);
  p.knees[i]=offset(hips,yaw,sign*.128,-.18-.24*up,.312-.17*up);
  p.shoulders[i]=offset(shoulder,yaw,sign*.188,0,0);
  const reach=offset(shoulder,yaw,sign*(.228+.075*shock),-.28-.119*out+.28*shock,.34-.2*out);
  p.hands[i]=mix(mix(reach,offset(head,yaw,sign*.263,.267,.15),shudder),[x-.39,1.02,z+.096],i?0:worry);
  p.elbows[i]=offset(shoulder,yaw,sign*.26,-.21,.083);
  p.handGrips[i]=0;p.gestures[i]=1;
 }
 p.parcel.center=[x+.31,.912,z+.13];p.parcel.visible=!peer;
 p.parcel.yaw=1.57;p.parcel.roll=0;p.parcel.tilt=0;
 return p;
}

function floorPose(a,t,peer){
 const [x,,z]=seatOrigin(a,t,peer);
 const p=travelPose(x-.08,z+1.31,peer?-.74:.33,0,true);
 p.sitting=0;p.seated=false;p.parcel.visible=false;
 return p;
}
// Only the parcel holder is hit. The companion reacts to the victim, then
// breaks away along the pavement or kneels beside the slumped body.
function witness(a,plan,t,carrier,reduced){
 const k=plan.kit,exit=atSeat(a,true),start=exit?floorPose(a,t,true):partnerPose(a);
 const pit=plan.pitCenter;
 const [x,,z]=pit?exitSpot(plan,true).clear:start.hips;
 const from=pit?plan.exit.peerLead+plan.exit.peerSpan-plan.burstAt:hauntedDrive(plan)?1.28:exit?exitAt(a,k,true)+.79:k===LOVE?.88:k===DEVIL?.47:.75;
 const u=Math.max(0,t-from);
 if(k===SQUAD){
  const target=pit?exitSpot(plan).edge:carrier.hips;
  // Reach the outside of the rear door, not the centre of a seated victim.
  const stepBack=smooth((t-4.13)/.82);
  const dx=pit?-.34:target[0]+(a.inCar?lerp(.73,1.24,stepBack):.79)-x;
  const dz=pit?.16:Math.max(a.inCar?-1.30:-1.53,target[2]+.175)-z;
  const d=Math.hypot(dx,dz),f=smooth(u/Math.max(.65,d/2.58));
  const bend=smooth((f-.62)/.38)*(1-smooth((t-(a.inCar?4.12:4.75))/.8));
  const heading=Math.atan2(dx,dz),posX=x+f*dx,posZ=z+f*dz;
  const yaw=heading+angle(heading,Math.atan2(target[0]-posX,target[2]-posZ))*smooth(f);
  const q=travelPose(posX,posZ,yaw,u,true,{u:f,length:d,heading,pace:.61});
  for(const v of [q.hips,q.head,q.chest,q.shoulder,...q.shoulders,...q.hands,...q.elbows])v[1]-=.398*bend;
  for(const v of [q.head,q.chest,q.shoulder,...q.shoulders]){v[0]-=.27*bend;v[1]-=.145*bend}
  q.hands[0]=mix(q.hands[0],a.inCar?[target[0]+.42,1.02,-1.91]:offset(target,0,.24,.176,.06),bend);q.gestures[0]=bend;
  q.hands[1]=mix(q.hands[1],offset(q.hips,0,-.03,-.12,.19),bend);
  q.look=[Math.sin(yaw),-.88*bend,Math.cos(yaw)];q.expression.open=.37;
  q.crouch=bend;q.concern=bend;q.parcel.visible=false;
  return q;
 }
 const speed=3.75,dist=speed*(u<.43?u*u/.86:u-.215);
 const kerb=Math.max(0,z+.74),along=Math.min(kerb,dist);
 const radius=Math.max(.045,Math.min(.86,z+1.81));
 const corner=Math.min(Math.PI/2,Math.max(0,dist-kerb)/radius);
 const side=!exit&&z>.28&&(a.route===0||a.route===2)?-1:1;
 const X=x+side*(radius*(1-Math.cos(corner))+Math.max(0,dist-kerb-radius*Math.PI/2));
 const Z=z-along-radius*Math.sin(corner);
 const turn=hauntedDrive(plan)?0:smooth((t-from+.08)/.43),heading=Math.PI-side*corner;
 const startYaw=Math.atan2(carrier.hips[0]-x,carrier.hips[2]-z);
 // Start a pit escape facing the street. Bend along the kerb without
 // recomputing a shortest turn from the tumbling companion on each frame.
 // A witness at the door already stands on the curb. Turn directly
 // toward the exit instead of tracking the tiny bend beneath one shoe.
 const yaw=pit?Math.PI-side*corner*turn:
  exit?lerp(startYaw,side*Math.PI/2,turn):startYaw+angle(startYaw,heading)*turn;
 const q=travelPose(X,Z,yaw,u+1.03);
 if(u>0)followRoute(q,{distance:dist,at:curbPath(x,z,side,kerb,radius),heading,pace:.99});
 const pace=smooth(u/.33),flinch=smooth((t-.12)/.27)*(1-turn);
 for(let i=0;i<2;i++){
  const s=i*2-1;
  q.feet[i]=mix(offset([x,porchFloor(x,z)+.076,z],yaw,s*.134,0,0),q.feet[i],pace);
  q.hands[i]=mix(offset(q.shoulder,yaw,s*.287,-.437+.54*flinch,.255),q.hands[i],pace);
  q.gestures[i]=flinch;
 }
 q.expression.open=.59;q.parcel.visible=false;q.fleeing=u>0;q.run=pace;
 return q;
}

// Preserve the carton through anticipation and hand it to the ballistic
// renderer at exactly the same instant, including after a second trigger.
export function releaseBox(q,start,a,plan,t){
 const local=t-(plan.burstAt??0),release=plan.release-(plan.burstAt??0);
 const box=q.parcel;
 if(a.inCar){
  const [origin,,z]=seatOrigin(a,local,false);
  const x=q.ghostCarX==null?origin:q.ghostCarX-.60;
  const drop=smooth((local-(plan.kit===LOVE?.93:.25))/.63);
  box.center=[x+.397,lerp(.796,.547,drop),z+.143+.05*drop];
  box.yaw=Math.PI/2;box.roll=-.35*drop;box.tilt=.22*drop;
  box.visible=local<release;q.keepCabinBox=true;
  if(plan.kit===LOVE)q.streamerOrigin=[x+.397,.928,z+.143];
  if(a.id!=='duo')q.outlet={x:x-.12,z:lane+.99};
  if(q.dispatch){
   q.dispatch.origin=[x+.274,1.04,z];
   q.dispatch.outlet=q.outlet;
  }
  return q;
 }
 if(![SQUAD,PATROL,GHOST].includes(plan.kit))return q;
 const wind=smooth((local-release+.255)/.255),after=smooth((local-release)/.28);
 box.center=offset(start.center,start.yaw,.279*wind,.133*wind,.288*wind);
 if(TYPES[a.id].car)box.center[2]=Math.max(box.center[2],lane+1.36*wind);
 box.yaw=start.yaw+.21*wind;box.tilt=start.tilt-.19*wind;box.roll=start.roll+.28*wind;
 // Keep the grip within the throwing arm's reach even as the torso
 // twists away from the direction of travel. The release uses this pose.
 const wrist=offset(box.center,box.yaw,.197,-.018,0);
 const delta=q.shoulders[1].map((v,i)=>v-wrist[i]);
 const pull=Math.max(0,1-.635/Math.max(.001,Math.hypot(...delta)))*smooth(local/.13);
 box.center=box.center.map((v,i)=>v+pull*delta[i]);
 box.visible=local<release;
 for(let i=0;i<2;i++){
  const grip=offset(box.center,box.yaw,(i*2-1)*.197,-.018,0);
  // A hand may be on the handlebar or already raised after a fall.
  // Reach back for the carton instead of snapping straight to its grip.
  q.hands[i]=mix(q.hands[i],grip,smooth(local/.115)*(1-(i?after:smooth((local-.04)/.23))));
  q.handGrips[i]*=1-(i?after:smooth((local-.04)/.23));
 }
 return q;
}

export function directPair(p,a,plan,time,reduced,peer,raw){
 const t=time-(plan.burstAt??0),k=plan.kit;
 const seated=!plan.pit&&atSeat(a,peer);
 const carrier=plan.carrier||samplePose(a);
 const pit=!!plan.pitCenter?.[3];
 const before=plan.prior?raw(p,a,plan.prior,plan.burstAt,reduced,peer):p;
 const haunt=hauntedDrive(plan);
 const start=haunt?(plan.prior?raw(person(a,peer),a,plan.prior,plan.burstAt,reduced,peer):person(a,peer)):null;
 const held={...before.parcel,center:before.parcel.center.slice()};
 const onFoot=seated?floorPose(a,t,peer):before;
 const outside={...a,inCar:false,enclosed:false};
 const stage={...plan,prior:null,site:plan.pitCenter};
 if(k===PATROL&&seated){
  // Step clear of both the door and the motorcycle before kneeling.
  const dz=-.19-onFoot.hips[2];
  for(const v of [onFoot.hips,onFoot.chest,onFoot.head,onFoot.shoulder,...joints.flatMap(key=>onFoot[key])])v[2]+=dz;
 }
 if(pit){
  stage.pitCenter=plan.pitCenter.slice();
  stage.pitCenter[0]+=peer?.574:-.574;stage.pitCenter[2]+=peer?-.14:.14;
 }
 let q;
 if(peer&&k!==PATROL&&(k!==SQUAD||t<6.04)){
  if(pit&&time<=plan.exit.peerLead+plan.exit.peerSpan)return before;
  const other=witness(a,plan,t,carrier,reduced);
  const f=smooth(t/.31);
  q=blend(before,other,f,null,'witness');
  if(k===SQUAD&&t>5.32){
   const action=raw(onFoot,outside,stage,time,reduced,true);
   q=blend(q,action,smooth((t-5.32)/.72));
  }
 }else{
  q=raw(onFoot,outside,stage,time,reduced,peer);
 }
 if(seated){
  const when=exitAt(a,k,peer),step=smooth((t-when-.62)/(k===PATROL?.83:.49));
  if(step<1){
   const seatedPose=leaveCar(a,plan,t,peer,reduced);
   // Boarding may still be in progress. Enter the reaction from the
   // exact seat/door pose displayed at the trigger, in world coordinates.
   if(t<.245){
    const from=peer?partnerPose(a):before;
    if(a.inCar)movePose(from,carX(a,t)-VIEW.lane[0]);
    // leaveCar already expresses the turn relative to this boarding pose.
    blend(seatedPose,from,1-smooth(t/.245),null,'boarding');
   }
   if(!peer&&!a.inCar&&(k===LOVE||k===DEVIL)&&t<.37){
    const box=seatedPose.parcel,v=smooth(t/.37);
    box.center=mix(held.center,box.center,v);
    box.yaw=held.yaw+angle(held.yaw,box.yaw)*v;
    box.roll=held.roll*(1-v);box.tilt=held.tilt*(1-v);
   }
   const pose=blend(seatedPose,q,step,k===GHOST&&!peer&&a.inCar&&!haunt?-Math.PI/2:null);
   for(const key of ['dispatch','shock','fear','rideStart','streamerSeed','streamerOrigin','concern'])pose[key]=q[key];
   q=pose;
  }
 }
 if(haunt&&peer){
  if(pit)start.hips=exitSpot(plan,true).clear;
  return ghostDriver(a,plan,t,q,start,blend);
 }
 if(haunt&&t>7.48){
  const awake=seated?floorPose(a,t,false):raw(start,outside,stage,(plan.burstAt??0)+8.68,reduced,false);
  const beforeRide=a.inCar?leaveCar(a,plan,Math.min(t,7.55),false,reduced):null;
  q=ghostPassenger(a,plan,t,beforeRide,awake,q,blend);
  // A box already on the floor keeps its local position and orientation,
  // even if the person gets out and the car pulls away without them.
  return a.inCar?releaseBox(q,held,a,plan,time):q;
 }
 if(peer){
  q.parcel.visible=false;
  // The second person is never the target of the shock, glove or curse.
  q.shock=0;q.fear=false;
  return q;
 }
 return releaseBox(q,held,a,plan,time);
}
