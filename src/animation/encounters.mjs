import {hauntedDrive} from './haunted-drive.mjs';
import {exitSpot} from './pit-sequence.mjs';
import {PATROL,SQUAD,GHOST,timeFor,squadTime} from '../game/patrol.mjs';
import {TYPES} from '../game/cast.mjs';
import {sceneLines} from '../audio/reactions.mjs';
import {knockout,trackedCarX} from './knockout.mjs';
import {surrender} from './patrol.mjs';
import {curbPath,travelPose,followRoute} from './travel.mjs';
import {smooth,angle,mix,lerp,offset} from './stride.mjs';
import {porchFloor} from '../render/doorcam.mjs';

export {travelPose};
export function encounterPlan(kit,sex,at=0){
 const words=sceneLines(kit,sex),cue=timeFor(kit);
 return {kit,kind:'encounter',key:sex+'-'+kit,delay:at+words.second,
  duration:at+cue.end,release:at+(kit===PATROL?.29:kit===SQUAD?.34:.46),rate:1,said:false,cry:words.first.text,text:words.last.text,
  mouth:words.last.mouth,words};
}
export function encounterCaption(plan,age){
 const t=age-(plan.burstAt??0),{first,last,second}=plan.words;
 const when=plan.kit===SQUAD?.14:plan.kit===GHOST?.32:.22;
 if(t>when&&t<Math.min(second-.2,when+Math.max(1.6,first.mouth.length*.05+.16)))return first.text;
 // A numbered passenger reply is timed by the story, including its end.
 // Do not redisplay the same text through the generic wake-up caption.
 if(plan.script?.some(c=>c.who==='thief'&&c.start===second))return '';
 if(t>second&&t<second+Math.max(1.58,last.mouth.length*.05+.23))return last.text;
 return '';
}
function blend(p,b,u){
 for(const key of ['head','hips','shoulder','chest','look','forward'])p[key]=mix(p[key],b[key],u);
 for(const key of ['hands','elbows','shoulders','feet','kneeStarts','knees'])p[key]=p[key].map((v,i)=>mix(v,b[key][i],u));
 for(const key of ['gestures','footYaw','handGrips','footPitch'])p[key]=p[key].map((v,i)=>v+u*angle(v,b[key][i]));
 for(const key of ['yaw','run','walk','beats','prone','pelvisPitch','hipTurn','twist','weight','rest','faint'])p[key]=(p[key]||0)+u*angle(p[key]||0,b[key]||0);
 if(u===1)for(const key of ['support','contact','planted'])p[key]=b[key];
 return p;
}
export const stopZ=r=>r.pair?-1.22:Math.min(-2.49,r.z-2.51);
export function arrestRoute(spot){
 const x=spot.x,z=Math.min(spot.z,2.5);
 if(spot.outside)return {x:x+(spot.pair?.61:0),z,dir:1,pair:spot.pair};
 const dir=x< -3?1:-1;
 if(spot.pair){
  // Keep the escort, the police cars and the camera around the actual
  // stopping place, even when the vehicle has left the original crop.
  const dx=spot.travel??0;
  return {x:dx+Math.max(-2.22,Math.min(-1.94,x-dx)),z:Math.max(1,Math.min(1.68,z-.68)),dir,pair:true};
 }
 return {x:x+dir*1.66,z:Math.max(-.46,z-.96),dir};
}
// A single walking path drives the carrier, both escorts and the follow camera.
// Slow into a pause outside the rear door, turn, then sit. Do not run aboard.
export function escortPath(r,t,peer=false){
 const k=peer?1:-1, endX=r.x+k*3.62,endZ=stopZ(r)+(peer?1.94:2.15);
 const startX=r.x+(r.pair?k*1.15:0);
 const dx=endX-startX,dz=endZ-r.z,length=Math.hypot(dx,dz),heading=Math.atan2(dx,dz);
 const {walk,door,boarded}=squadTime;
 const f=Math.max(0,Math.min(1,(t-walk)/(door-walk)));
 const u=(f<.125?4*f*f:f>.875?.875-4*(1-f)**2:f-.0625)/.875;
 const sit=smooth((t-door-.12)/(boarded-door-.12)),turn=smooth((t-door+.32)/.53);
 const x=startX+dx*u-k*.426*sit,z=r.z+dz*u-1.69*sit;
 const yaw=heading+angle(heading,k*Math.PI)*turn+angle(k*Math.PI,-k*1.57)*smooth((sit-.55)/.45);
 return {x,z,yaw,heading,u,turn,length,sit};
}
export function escortPose(r,t,peer){
 const {x,z,yaw,heading,u,turn,length,sit}=escortPath(r,t,peer);
 const rise=smooth((t-11.36)/.93);
 const bearing=1.58+angle(1.58,yaw)*smooth((t-11.52)/.97);
 const p=travelPose(x,z,bearing,t-squadTime.walk,true,{length,u,heading,pace:.445});
 const ground=porchFloor(x,z),sway=.014*Math.sin(u*length*7);
 const duck=smooth((t-15.89)/.47)*(1-smooth((t-16.72)/.46));
 const bend=.27+.39*(1-rise)+.55*duck;
 const hips=[x,ground+.49+.411*rise-.379*sit+sway,z];
 const local=(a,b,c)=>offset(hips,bearing,a,b,c);
 const shoulder=local(0,.49*Math.cos(bend),.49*Math.sin(bend));
 const head=offset(shoulder,bearing,0,.187-.067*duck,.087+.083*duck);
 Object.assign(p,{hips,shoulder,head,chest:mix(hips,shoulder,.675),pelvisPitch:.17+.26*duck,
  yaw:bearing,look:[Math.sin(bearing)*.69,-.68-.14*duck,Math.cos(bearing)*.69],
  forward:[Math.sin(bearing),0,Math.cos(bearing)],run:0,walk:Math.sin(u*Math.PI),grip:0,
  boarded:t>=squadTime.boarded,beats:0,twist:sway,crouch:0,prone:0,rest:0,faint:0});
 for(let i=0;i<2;i++){
  const k=2*i-1;
  p.shoulders[i]=offset(shoulder,bearing,k*.202,0,0);
  const gathered=local(k*.047,.052,-.214);
  const toBack=smooth((t-10.88-i*.09)/.69);
  p.hands[i]=mix(offset(head,bearing,k*.042,.03,-.146),gathered,toBack);
  p.hands[i]=offset(p.hands[i],bearing,k*.33*Math.sin(Math.PI*toBack),0,-.10*Math.sin(Math.PI*toBack));
  p.handGrips[i]=0;p.gestures[i]=1;
  p.elbows[i]=local(k*.226,.248,-.14);
  const ready=smooth((t-11.18-i*.31)/.57);
  const folded=offset([x,ground+.105,z],bearing,k*.159,0,i?-.54:.226);
  p.feet[i]=mix(folded,p.feet[i],ready);
  p.feet[i][1]+=.083*Math.sin(Math.PI*ready);
  const onSeat=offset(hips,bearing,k*.124,-.336,.32);
  p.feet[i]=mix(p.feet[i],onSeat,smooth((sit-i*.21)/.76));
  p.footPitch[i]=lerp(i?1.22:.24,p.footPitch[i],ready)*(1-sit);
  p.footYaw[i]+=angle(p.footYaw[i],bearing)*Math.max(1-rise,turn);
  p.kneeStarts[i]=local(.107*k,0,0);
 }
 return p;
}
function chase(p,a,plan,t,reduced,peer){
 const ghost=plan.kit===GHOST,cue=timeFor(plan.kit);
 const hit=ghost?0:smooth((t-.08)/.16)*(1-smooth((t-1.07)/.32));
 const fall=smooth((t-cue.fall+1.08)/1.08),wake=smooth((t-cue.wake)/.95);
 const ride=p.steer,opening=p.parcel.center.slice();
 let q=knockout(p,a,plan,Math.min(.57,t)+1.72*fall*(1-wake),reduced);
 const pit=plan.site??plan.pitCenter;
 const end=pit?exitSpot({...plan,pitCenter:pit},peer).clear:null;
 const x=end?end[0]:q.hips[0]-.45*fall*(1-wake),z=end?end[2]:Math.min(q.hips[2],2.5);
 const spot={x,z,side:1,ground:porchFloor(x,z),origin:opening,pair:!ghost&&!!TYPES[a.id].car,outside:!!pit};
 if(spot.pair&&!pit)spot.travel=trackedCarX(a,t);
 // A haunted scene holds the wake frame for the whole climb. Converting
 // that frame back to seconds since the burst can add a fraction of a tick.
 // Keep the prone source pose until the scene clock has really advanced.
 const stoodUp=ghost?t-cue.wake>1e-8:t>cue.wake+.25*(plan.exit?.climb??0);
 // In a shared pit the witness climbed out before the carrier woke.
 // Start that witness's escort from the rim, facing the waiting officers,
 // never from the submerged wake pose of the other person.
 const witnessReady=peer&&!ghost&&t>cue.wake;
 if(end&&(stoodUp||witnessReady)){
  const board=q.board;
  q=travelPose(x,z,witnessReady?.91:Math.PI,0,true);
  q.board=board;q.parcel.visible=false;q.steer=0;
 }
 q.parcel.visible=!peer&&t<cue.burst;q.sitting=0;q.seated=false;
 q.expression.blink=fall*(1-smooth((t-cue.wake)/.21));
 const jit=hit*(reduced?.12:1)*(.68*Math.sin(54*t)+.32*Math.sin(79*t+.71));
 const reach=smooth((t-.14)/.46)*(1-fall);
 if(!ghost&&hit>0){
  q.parcel.visible=!peer&&t<.32;
  const tremor=hit*(reduced?.12:1);
  q.head[1]+=.029*tremor*Math.sin(58*t+.26);
  q.hips[0]+=.026*jit;q.hips[1]-=.041*hit;
  q.shoulder[0]-=.04*jit;q.chest[0]-=.029*jit;
  q.twist+=.132*jit;q.hipTurn-=.076*jit;
  q.head[0]+=.038*tremor*Math.sin(61*t);q.look[1]+=.19*jit;
  for(let j=0;j<2;j++){
   const k=j*2-1;
   q.elbows[j][0]+=.068*tremor*Math.sin(52*t+k);
   q.shoulders[j][1]+=.039*tremor*Math.sin(51*t+k);
   q.knees[j][0]-=k*.057*jit;q.footPitch[j]+=.077*jit*k;
  }
 }
 for(let i=0;i<2;i++){
  const k=i*2-1;
  q.hands[i]=mix(q.hands[i],offset(q.head,q.yaw,k*(.314+.054*jit),k*.083*jit-.12,.19+.036*jit),reach);
  q.handGrips[i]*=1-reach;q.gestures[i]=reach;
 }
 q.expression.open=(ghost?.58:.89)*reach;
 // The driving endings have their own approach and chase paths. A second
 // generic sprint here would turn the rider twice in the same frame.
 if(t>cue.run-.22&&!hauntedDrive(plan)){
  const u=Math.max(0,t-cue.run+.22),dir=ghost&&plan.direction?plan.direction:x< -3?1:-1;
  const r=arrestRoute(peer&&plan.partnerDispatch||spot);
  const stageX=r.x+(r.pair?(peer?1.15:-1.15):0);
  // Round the curb, then keep the spirit immediately behind the runner.
  // With the getaway car parked in the lane, run along the near
  // sidewalk rather than cutting through the passenger compartment.
  const paired=spot.pair||TYPES[a.id]?.car;
  const toCurb=Math.max(0,z+(paired?.84:1.96));
  // At the curb the runner takes a few hesitant steps, looks back
  // while shouting and then sprints out. Never freeze the running pose.
  const onFoot=ghost&&['foot','abandon'].includes(plan.ghostRoute);
  const strideTime=3.28,walk=Math.min(1,u/strideTime);
  const pace=toCurb+1.46;
  const go=Math.max(0,u-strideTime);
  const escape=go<.45?go*go/.90:go-.225;
  const distance=onFoot?pace*smooth(walk)+4.48*escape:2.7*u;
  const along=Math.min(toCurb,distance);
  const radius=paired?Math.max(.035,Math.min(.67,z+1.82)):1.04,corner=Math.min(Math.PI*.5,Math.max(0,distance-along)/radius);
  const run=dist=>Math.min(1,Math.max(0,dist));
  const fraction=ghost?0:run(u/(cue.stop-cue.run+.22));
  const X=ghost?x+dir*(radius*(1-Math.cos(corner))+Math.max(0,distance-along-radius*corner)):lerp(x,stageX,fraction);
  const Z=ghost?z-along-radius*Math.sin(corner):lerp(z,r.z,fraction);
  const yaw=ghost?dir*(Math.PI-corner):spot.outside?.91:Math.atan2(stageX-x,r.z-z);
  let sprint=travelPose(X,Z,yaw,onFoot?go:u);
  const at=curbPath(x,z,dir,toCurb,radius);
  if(!ghost){
   // A short sideways shuffle can keep facing the officers. Compute
   // footprints on the actual line even when it differs from the gaze.
   const dx=stageX-x,dz=r.z-z,length=Math.hypot(dx,dz);
   const lateral=dx*Math.cos(yaw)-dz*Math.sin(yaw);
   const line=d=>({x:x+dx*d/(length||1),z:z+dz*d/(length||1),yaw});
   const shuffle=Math.abs(lateral)>.12;
   followRoute(sprint,{length,u:fraction,at:line,heading:yaw,mirror:shuffle&&lateral<0,pace:shuffle?.21:.55},true);
  }else if(onFoot&&u<strideTime){
   followRoute(sprint,{length:pace,u:smooth(walk),heading:yaw,pace:.47,at},true);
  }else{
   const dash=onFoot?{distance:4.48*escape,at:d=>at(pace+d),pace:1.08}:
    {distance,at,pace:.82};
   followRoute(sprint,dash);
  }
  if(onFoot&&go<.47){
   const glance=smooth((u-1.28)/.44)*(1-smooth((u-3.01)/.56));
   const gaze=yaw+dir*1.12;
   sprint.look=mix(sprint.look,[Math.sin(gaze),.08*glance,Math.cos(gaze)],glance);
   sprint.twist+=dir*.27*glance;
   const arm=dir>0?0:1;
   sprint.hands[arm]=mix(sprint.hands[arm],offset(sprint.shoulder,yaw,-dir*.33,.16,.20),glance);
   sprint.gestures[arm]=glance;
  }
  blend(q,sprint,smooth(u/.32));q.expression.blink=0;
  if(!ghost&&t>cue.stop-.22){
   const held=surrender(travelPose(stageX,r.z,yaw,0),{...a,inCar:false},{linked:true},t-4.64,reduced);
   blend(q,held,smooth((t-cue.stop+.22)/.50));
   if(t>cue.escort){
    const guided=escortPose(r,t,peer);
    blend(q,guided,smooth((t-cue.escort)/.58));
    q.boarded=guided.boarded;
    q.escortProgress=escortPath(r,t,peer).u;q.crouch=0;
    if(t>11.31){q.look=guided.look;q.forward=guided.forward}

   }
  }
 }
 q.dispatch=spot;q.shock=hit;q.fear=ghost;q.rideStart=ride;
 return q;
}
export function encounter(p,a,plan,t,reduced,peer){
 const q=plan.kit===PATROL?surrender(p,a,plan,t-1.02*smooth((t-1.18)/2.12),reduced,peer):chase(p,a,plan,t,reduced,peer);
 const {first,last,second}=plan.words;
 const line=t>=second?last:first;
 const dt=t-(t>=second?second:plan.kit===SQUAD?.14:plan.kit===GHOST?.32:.22);
 if(!peer&&dt>=0&&dt<line.mouth.length*.05)q.expression.open=.1+.88*Number(line.mouth[Math.floor(dt*20)])/9;
 return q;
}
