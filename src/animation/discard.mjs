import {isKnockout} from '../game/love.mjs';
import {porchFloor,OWN_CAR} from '../render/doorcam.mjs';
import {smooth,lerp} from './stride.mjs';
import {samplePose} from './pickup.mjs';
import {act} from './performance.mjs';
import {insidePit,DEPTH} from '../render/excavation.mjs';
import {TYPES,isRider} from '../game/cast.mjs';

const cache=new WeakMap();
export function trajectory(actor,plan,reduced=false){
 if(!Number.isFinite(plan?.release)||(actor.inCar&&!isKnockout(plan)))return null;
 if(!cache.has(plan))cache.set(plan,launch(actor,plan,reduced));
 return cache.get(plan);
}
// Capture the exact grip transform once, then run an independent ballistic
// trajectory. The same carton stays where it landed during the escape.
export function launch(a,plan,reduced=false){
 if(a.inCar&&!isKnockout(plan)||!Number.isFinite(plan?.release))return null;
 const at=plan.release,b={...a,local:Math.min(a.local+at,Math.max(a.local,TYPES[a.id].grab+.42))};
 const p=act(samplePose(b),b,plan,at,reduced);
 const {center,yaw,roll,tilt}=p.parcel;
 const [x,y,z]=center;
 const pit=plan.pitCenter;
 if(a.inCar){
  // The box drops off the passenger's lap into the footwell.
  const surface=.537,flight=Math.sqrt(2*Math.max(.01,y-surface)/9.81);
  return {at,center,yaw,roll,tilt,tx:x+.052,tz:z+.08,surface,vy:0,flight,sign:1,cabin:true};
 }
 const reach=x-p.head[0],front=z-p.head[2];
 // Continue the throwing arm's sweep instead of reversing across the face.
 // If the driveway is occupied, deflect along its edge.
 const sign=Math.abs(reach)>.1?Math.sign(reach):Math.cos(p.yaw)<0?-1:1;
 const bound=OWN_CAR[0]+1.40;
 let tx,tz;
 if(pit){
  if(pit[3]){
   // Land beside the far handhold. A carton on the camera side of the
   // cutaway would cover the person below it throughout the climb.
   tx=Math.max(bound,pit[0]-1.51);
   tz=pit[2]-pit[4]-.37;
  }else if(isRider(a.id)){
   // Riders climb towards the parked bike. Clear both wheels and the
   // mounting path by tossing the carton past the opposite shoulder.
   tx=Math.max(bound,pit[0]+sign*.52);
   tz=pit[2]-1.75;
  }else{
  const angle=Math.atan2(front,Math.abs(reach)+.18);
  tx=Math.max(bound,pit[0]+1.72*Math.cos(angle)*sign);
  const along=Math.sqrt(Math.max(0,1.72**2-(tx-pit[0])**2));
  tz=pit[2]+(front<-.12?-1:1)*along;
  }
 }else{
  tx=x+sign*1.18;
  // Also clear the bumper if the throw starts on the road and heads
  // back toward the driveway.
  if(z+.93+.06>OWN_CAR[2]-2.75)tx=Math.max(bound,tx);
  const forward=z<-.86||Math.abs(tx-x)<.91?.93:.48;
  tz=Math.min(5.66,z+(z>-.73&&front<-.14?-1:1)*forward);
 }
 const surface=porchFloor(tx,tz)+.13;
 // Keep the apex clear of the rim for a release lower down in the pit.
 const depth=plan.depth??DEPTH;
 const vy=pit?Math.sqrt(4.05**2+19.62*(depth-DEPTH)):1.66;
 const flight=(vy+Math.sqrt(Math.max(.01,vy*vy+19.62*(y-surface))))/9.81;
 return {at,pit,depth,center,yaw,roll,tilt,tx,tz,surface,vy,flight,sign};
}
export function tossed(q,t){
 const age=Math.min(3,Math.max(0,t-q.at));
 const [x,y,z]=q.center;
 const f=Math.min(1,age/q.flight),after=Math.max(0,age-q.flight);
 const slide=1-(1-Math.min(1,after/.32))**2;
 const X=lerp(x,q.tx,f)+slide*q.sign*.095,Z=lerp(z,q.tz,f)+slide*.06;
 const bounce=Math.max(0,after*(.84-4.905*after));
 const u=1-smooth(after/.22);
 const angle=f*(q.cabin?.08:Math.PI)*q.sign;
 const floor=q.cabin?q.surface:porchFloor(X,Z)+.13-(insidePit(q.pit,X,Z)?q.depth:0);
 const height=f<1?y+q.vy*age-4.905*age*age:floor+bounce;
 const roll=(1-f)*q.roll+angle+.25*u*Math.sin(after*19);
 const tilt=q.tilt*(1-f)+.56*Math.sin(Math.PI*f);
 const clearance=Math.cos(tilt)*(.205*Math.abs(Math.sin(roll))+.13*Math.abs(Math.cos(roll)))+.161*Math.abs(Math.sin(tilt));
 return {visible:true,center:[X,Math.max(height,floor+clearance-.13),Z],
  yaw:q.yaw+q.sign*(1.25*f+.18*slide),roll,tilt};
}
