// A footfall schedule is sampled in world space. Replay, slow motion, audio
// and the renderer can seek independently without advancing a second clock.
import {TYPES,isRider,onMotorbike} from '../game/cast.mjs';
import {VIEW,DOOR,PORCH,OWN_CAR,parcelAt,porchFloor,project} from '../render/doorcam.mjs';
export const sat=t=>Math.max(0,Math.min(1,t));
export const smooth=t=>sat(t)**2*(3-2*sat(t));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const yawMix=(a,b,x)=>a+angle(a,b)*x;
export const offset=([x,y,z],yaw,side,h,fwd)=>[x+Math.cos(yaw)*side+Math.sin(yaw)*fwd,y+h,z-Math.sin(yaw)*side+Math.cos(yaw)*fwd];
const PI=Math.PI,ankle=.0755;
// Steer onto the empty strip beyond the driveway before placing footsteps.
// Soft clearance includes shoulder/hand swing, not just the centreline.
const leftEdge=OWN_CAR[0]+.96+.525;
function steerClear(root,yaw){
 const d=root[0]-leftEdge,w=.44;
 // Release the driveway clearance continuously once past the bumper.
 // The street arc starts on the original tangent, outside the parked car.
 if(d>=w||root[2]<=-1.88)return {root,yaw};
 const clear=smooth((root[2]+1.88)/1.25);
 const u=Math.max(0,(d+w)/(2*w));
 root[0]=lerp(root[0],leftEdge+w*u*u,clear);
 return {root,yaw:Math.atan2(Math.sin(yaw)*lerp(1,u,clear),Math.cos(yaw))};
}
const styles={
 // step seconds in / out / running / pelvis sway / head turn / arm swing
 cruiser:[.43,.356,.70,.028,.74,.174],
 runner:[.306,.291,1,.018,.52,.276],
 duo:[.435,.366,.79,.027,.89,.21],
 sprinter:[.44,.333,1,.023,.73,.225],
 car_team:[.46,.363,.73,.021,.85,.192],
 cautious:[.50,.423,0,.026,1.11,.147],
 motorbike:[.392,.325,.92,.018,.67,.221],
 scooter:[.392,.325,.92,.018,.67,.221],
 impostor:[.512,.409,0,.026,1.02,.167],
 scout:[.42,.326,1,.019,.84,.241],
 partner:[.442,.363,0,.022,.31,.217],
 boss:[.485,.416,.34,.027,.93,.196],
 passer:[.415,.415,0,.022,.42,.19]
};
// Match the perspective of the painted plate (before optical zoom).
// The path narrows towards the porch. Sample the landing, not the pelvis.
export function shoeSurface(at){
 const {x,y}=project(at,false,0);
 if(y>=.649||at[1]>.055)return 'deck';
 const edge=.061+.36*(y-.46);
 return y>.46&&Math.abs(x-.5)>edge-.012?'grass':'path';
}
function pathFor(a,slot){
 const id=a.id,route=a.route??0,pass=id==='passer',crew=!!a.partner,rider=isRider(id);
 const b=pass?{grab:80,dur:82}:TYPES[id];
 const [cadence,exit,run,sway,scan,arm]=styles[crew?'partner':id];
 const box=parcelAt(0),stand=crew?[DOOR.x+.96,0,3.0]:[box[0]-.07,0,box[2]-.425];
 const arrive=b.grab-(id==='duo'?.79:crew?1.17:.79),go=b.grab+(crew?-.31:.34),entry=b.dur-1.48-(crew?.60:0);
 // Park on the far side of the path so the walk back crosses the yard
 // before the basket is loaded. Keep the approach clear of the parked wheels.
 const park=[DOOR.x+(onMotorbike(id)?1.84:1.58),0,1.69],walkIn=rider?1.81:0;
 const start=crew?[DOOR.x+1.73,0,.71]:rider?[park[0]-.18,0,park[2]+.04]:
  [stand[0]+(b.car?[-.73,.18,.19,-.85,.13][route]:[-1.34,1.46,.19,-1.14,1.3][route]),0,[2.41,2.43,2.12,2.55,2.36][route]];
 if(id==='duo'){
  start[0]=VIEW.lane[0]+(crew?.54:-.59);start[2]=-1.52;
 }
 const jog=id==='runner',duo=id==='duo';
 // Carry the runner's kerbside velocity through a tangent turn. From the
 // camera the approach stays diagonal, showing the trailing leg at push-off.
 const slant=[.387,.485,.352,.522,.439][route],braking=.33;
 const speedIn=4.54/(Math.cos(slant)*(arrive-braking/2));
 const near=[DOOR.x+(crew?.402:-.391),0,crew?4.87:4.98];
 const leanIn=3.13,back=5.49;
 const cautious=id==='cautious'||id==='impostor';
 const arc=crew||rider?0:[.22,-.21,0,.11,-.18][route],lane=[-.55,1,-1.3,.36,1.44][route];
 const face=crew?-.72:.151,finish=b.car?entry-.24:rider?go+1.61:b.dur,span=finish-go;
 // Ease out into the stop. The two cautious roles slow for a look before
 // taking the final steps. Approach heading follows the curve's tangent.
 function inbound(time){
  if(duo){
   const u=sat(time/leanIn),f=u<.79?u/.895:1-(1-u)**2/(.42*.895);
   const retreat=smooth((time-back)/(arrive-back));
   const root=mix(mix(start,near,f),stand,retreat);
   // Go around the parcel, then take real steps back before bending to grab it.
   root[0]+=(crew?1:-1)*(.14*Math.sin(Math.PI*f)+.157*Math.sin(Math.PI*retreat));
   const heading=Math.atan2(near[0]-start[0],near[2]-start[2]);
   const toLens=Math.atan2(DOOR.x-near[0],6.4-near[2]);
   const yaw=yawMix(yawMix(heading,toLens,smooth((u-.68)/.29)),face,retreat);
   return {root,yaw};
  }
  if(jog){
   const remaining=arrive-Math.max(time,0);
   const advance=speedIn*(remaining<braking?remaining**2/(2*braking):remaining-braking/2);
   const from=offset(stand,-slant,0,0,-advance);
   const radius=1.85/(1-Math.sin(slant)),length=speedIn*Math.max(0,-time);
   const arc=Math.min(length,(PI/2-slant)*radius),theta=slant+arc/radius;
   from[0]+=radius*(Math.cos(slant)-Math.cos(theta))+length-arc;
   from[2]-=radius*(Math.sin(theta)-Math.sin(slant));
   return {root:from,yaw:yawMix(-theta,face,smooth(1-remaining/.43))};
  }
  const u=(time-walkIn)/(arrive-walkIn);
  let f=u<.74?u/.87:1-(1-sat(u))**2/(2*.26*.87);
  if(cautious&&u>0)f+=.029*Math.sin(2*PI*f);
  const root=mix(start,stand,f);
  if(!rider&&!crew&&start[0]<leftEdge+.31){
   // Enter from the pavement and approach the house along the car's side.
   const earlier=Math.max(0,.78-u)/1.64;
   root[2]-=Math.min(1.62,1.33*earlier*earlier);
  }
  root[0]+=arc*Math.sin(PI*f);
  const yaw=Math.atan2(stand[0]-start[0]+PI*arc*Math.cos(PI*f),stand[2]-start[2]);
  if(crew&&root[2]<-1.35)root[2]=-1.35-.24*Math.tanh((-1.35-root[2])/.24);
  return steerClear(root,yawMix(yaw,face,smooth((u-.66)/.34)));
 }
 function outbound(u){
  // Start on the porch, take two turning steps, then accelerate on the path.
  const acceleration=Math.min(.70,span*.29),brake=b.car?.48:0;
  let distance=u<acceleration?u*u/(2*acceleration):u-acceleration/2;
  if(brake)distance-=Math.max(0,Math.min(brake,u-span+brake))**2/(2*brake);
  const ratio=distance/(span-(acceleration+brake)/2);
  const f=b.car||rider?sat(ratio):Math.max(0,ratio);
  const carX=VIEW.lane[0],seat=crew?.54:-.59;
  const dest=b.car?[carX+seat,0,-1.72]:rider?[park[0]-.16,0,park[2]+.08]:[DOOR.x-.04+lane,0,-2.88];
  const bend=b.car?(crew?.23:-.16):rider?-.53:.58*Math.sign(lane);
  let root=mix(stand,dest,f);root[0]+=bend*Math.sin(PI*f);
  const heading=Math.atan2(dest[0]-stand[0]+PI*bend*Math.cos(PI*f),dest[2]-stand[2]);
  const turn=smooth(u/(crew?.64:.59));
  const yaw=yawMix(face,heading,turn);
  root[0]+=Math.sign(angle(face,heading))*.097*Math.sin(PI*turn);
  const sitting=b.car?smooth((go+u-entry+.26)/.72):0;
  if(b.car)root=mix(root,[carX+seat,0,-3.10],sitting);
  // Blend into the horizontal street with a circular corner, then keep
  // moving along the curb. Matching the incoming tangent avoids a pivot.
  if(!rider&&!b.car&&root[2]<-1.88){
   const s=(stand[2]+1.88)/(stand[2]-dest[2]),k=lane>0?1:-1;
   const x0=lerp(stand[0],dest[0],s)+bend*Math.sin(PI*s);
   const slope=(dest[0]-stand[0]+PI*bend*Math.cos(PI*s))/(stand[2]-dest[2]);
   const theta=Math.atan(k*slope),r=1.11/Math.cos(theta);
   const distance=(-1.88-root[2])*Math.hypot(1,slope);
   const arc=Math.min(distance,(PI/2-theta)*r),a=theta+arc/r;
   const x=x0+k*(r*(Math.cos(theta)-Math.cos(a))+distance-arc);
   return {root:[x,0,-1.88-r*(Math.sin(a)-Math.sin(theta))],yaw:k*(PI-a),heading:k*(PI-a),sitting};
  }
  const clear=steerClear(root,yawMix(yaw,Math.PI*.5,smooth((sitting-.24)/.76)));
  return {...clear,heading,sitting};
 }
 const path=time=>pass?{root:[DOOR.x-8.65+1.60*time,0,-.76],yaw:PI/2}:
  time<arrive?inbound(time):time<=go?{root:stand,yaw:face}:outbound(time-go);
 const tracks=[[],[]],turnSign=pass?0:Math.sign(angle(face,outbound(.001).heading)),outside=turnSign>0?0:1;
 function step(i,time,dt,speed,style,ordinal){
  const k=2*i-1,walking=style==='walk',stop=style==='stop'||style==='pose',pivot=style==='pivot';
  const duration=dt*lerp(1.16,jog?.657:.706,speed);
  const {root,yaw}=path(style==='pose'?leanIn:stop?arrive:pivot?time+(time-go>.34?.125:.041):time+duration*.46);
  const wide=style==='pose'?.179:stop?.128:pivot?.112:lerp(.082,.069,speed);
  const at=offset(root,yaw,wide*k,0,style==='pose'?.018+k*(crew?-.115:.091):stop?.051+k*.024:pivot?-.004:-.011);
  if(pivot){
   at[0]+=turnSign*(time-go>.34?.029:-.104);
   if(time-go<.34)at[2]-=.035;
  }
  // Reserve space on the correct side of the pelvis through toe-off.
  // In particular the approach from a parked bike ends diagonally.
  if(!pivot&&!stop&&!pass&&time<arrive){
   for(const t of [time,Math.min(arrive,time+duration)]){
    const {root:r,yaw:h}=path(t),c=Math.cos(h),s=Math.sin(h);
    const side=k*((at[0]-r[0])*c-(at[2]-r[2])*s);
    const correction=k*Math.max(0,.073-side);
    at[0]+=correction*c;at[2]-=correction*s;
   }
  }
  // Keep the contact patch away from a riser. A heel that lands right
  // on an edge can otherwise cross it as the shoe rolls forward.
  if(!stop&&Math.abs(at[0]-PORCH.x)<PORCH.laneHalf){
   for(const z of [PORCH.stepOne,PORCH.stepTwo,PORCH.deckStart]){
    const d=at[2]-z;
    if(Math.abs(d)<.061)at[2]=z+(d<0?-.061:.061);
   }
  }
  at[1]=porchFloor(at[0],at[2]);
  const surface=shoeSurface(at);
  const pitch=stop||pivot?0:style==='backstep'?.091:lerp(-.155,-.044,speed);
  tracks[i].push({time,release:time+duration,at,yaw:yaw+.025*k,style,pitch,dt,jog,speed,surface,ordinal,i,
   weight:stop?.72:pivot?.58:walking&&cautious?.68:1});
 }
 if(pass){
  for(let j=-7;j<=30;j++)step(j&1,j*cadence,cadence,0,'walk',j+4);
 }else{
  const length=Math.hypot(stand[0]-start[0],stand[2]-start[2]);
  const n=jog?5:Math.max(3,Math.round((arrive-walkIn)/cadence)+1,Math.ceil(length/(cautious?.546:.61)+.68)),dt=(arrive-walkIn)/(n-.68);
  if(duo){
   const count=12,gap=leanIn/(count-.63);
   for(let j=-count;j<=0;j++){
    const time=leanIn+j*gap+(j===-1?.13:0);
    step((j&1)^outside,time,j===-2?.412:gap,j<-2?.28:0,j>=-1?'pose':'approach',j+count);
   }
   tracks[1-outside].at(-1).release=back-.033;
   // The companion retreats almost twice as far as the carrier.
   const backSteps=crew?6:4,interval=(arrive-back)/backSteps;
   tracks[outside].at(-1).release=back+interval*1.06;
   for(let j=0;j<backSteps;j++){
    const time=back+(j+1)*interval;
    step((1-outside)^(j&1),time,interval,0,j>=backSteps-2?'stop':'backstep',count+1+j);
   }
  }else for(let j=-n-7;j<=0;j++){
   const time=arrive+j*dt+(j===-1?dt*.34:0);
   const push=jog&&j<-1?j===-2?.83:1:0;
   step((j&1)^outside,time,j===-2&&!jog?dt*1.235:dt,push,j>=-1?'stop':jog?'jog':'walk',j+n+2);
  }
  // Keep both feet fixed from the final step throughout squat, lift and hold.
  // Lead with the inside foot, then bring the outside leg around it.
  tracks[1-outside].at(-1).release=go-.025;
  tracks[outside].at(-1).release=go+.231;
  step(1-outside,go+.207,.272,0,'pivot',n+3);
  step(outside,go+.482,.264,0,'pivot',n+4);
  tracks[1-outside].at(-1).release=go+.515;
  tracks[outside].at(-1).release=go+.752;
  let time=go+.733;
  for(let j=0;time<b.dur+12;j++){
   const before=path(time).root,after=path(time+.27).root;
   const speed=Math.hypot(after[0]-before[0],after[2]-before[2])/.27;
   const power=rider?0:run*smooth((speed-1.28)/.79);
   const dt=Math.min(jog?.37:exit,Math.max(.305,lerp(.655,jog?.991:.866,power)/Math.max(.1,speed)))*(1+.031*Math.sin(j*2.23+route*.91+slot)+.028*(j%2-.5));
   step((1-outside)^(j&1),time,dt,power,'stride',n+5+j);
   time+=dt;
  }
 }
 // Place the turning foot looking into the turn. If the body would
 // out-turn it, swivel about the inside heel or the outside toe.
 if(!pass)for(const track of tracks)for(const step of track){
  if(step.style!=='pivot'&&step.style!=='stop')continue;
  const start=path(step.time).yaw,end=path(step.release).yaw;
  if(step.style==='pivot'&&step.time<go+.34){
   step.yaw=start+angle(start,end)*.30;
   step.heel=true;
  }
  const delta=angle(step.yaw,end);
  if(Math.abs(delta)>.59){
   step.swivel=delta-Math.sign(delta)*(step.heel?.42:.56);
   step.swivelAt=Math.max(go,step.time)+.035;
  }
 }
 const all=tracks.flat().sort((a,b)=>a.time-b.time);
 return {path,tracks,all,arrive,go,entry,pass,park,run:rider?0:run,sway,scan,arm,b,route,turnSign,cautious};
}
const cache=new Map();
function trajectory(a,slot){
 const key=[a.id,a.route??0,slot,!!a.partner].join('-');
 if(!cache.has(key)){
  if(cache.size>64)cache.delete(cache.keys().next().value);
  cache.set(key,pathFor(a,slot));
 }
 return cache.get(key);
}
// A chord between distant footprints cuts across the other leg on a bend.
// Guide only the raised shoe around the hip. Leave contact points untouched.
export function guideSwing(foot,root,yaw,i,air){
 const c=Math.cos(yaw),s=Math.sin(yaw),k=2*i-1;
 const side=k*((foot[0]-root[0])*c-(foot[2]-root[2])*s);
 const shift=k*(Math.max(.107,Math.min(.166,side))-side)*smooth(air/.72);
 foot[0]+=shift*c;foot[2]-=shift*s;
 return foot;
}
function footAt(track,t,root,facing){
 const idx=Math.max(0,track.findLastIndex(e=>e.time<=t));
 const s=track[idx],n=track[idx+1]??s;
 const time=t-s.time;
 const swing=t>s.release&&n!==s;
 const roll=s.heel?-.164:s.swivel?.235:['stop','pose'].includes(s.style)?0:s.style==='pivot'?.29:lerp(.35,.58,s.speed);
 let at=s.at,yaw=s.yaw,pitch,lift=0,air=0;
 const swivel=s.swivel?smooth((t-s.swivelAt)/(s.release-s.swivelAt)):0;
 if(swivel){
  yaw+=s.swivel*swivel;
  const pivot=s.heel?-.09:.20;
  at=offset(offset(at,s.yaw,0,0,pivot),yaw,0,0,-pivot);
 }
 if(!swing){
  pitch=s.pitch*(1-smooth(time/(s.dt*.18)))+roll*(s.swivel?swivel:smooth(1-(s.release-t)/(s.dt*.31)));
 }else{
  // Start with the heel tucked up behind the body. During recovery the
  // knee leads the ankle forward, then the shoe opens to the next heel strike.
  const u=sat((t-s.release)/(n.time-s.release)),power=Math.max(s.speed,n.speed);
  const pivot=n.style==='pivot',flight=Math.sin(PI*u);
  const jogging=s.jog&&power>.25;
  if(!pivot&&s.style!=='pivot')air=flight;
  const f=jogging?smooth((u-.058)/.878):smooth(u**(1.05+power*.14));
  yaw=yawMix(yaw,n.yaw,smooth(u));
  at=mix(at,n.at,f);
  const side=(s.i*2-1)*flight*(pivot?.052:s.style==='pivot'?.053:.024);
  at=offset(at,yaw,side,0,-power*(jogging?.123:.141)*Math.sin(2*PI*u)*flight);
  if(pivot&&s.style==='stop'&&Math.abs(angle(s.yaw,n.yaw))>2.05){
   // The trailing shoe circles the pivot foot, instead of cutting through it.
   const dx=n.at[0]-s.at[0],dz=n.at[2]-s.at[2];
   const radius=(s.i?-1:1)*.216*flight**1.6/Math.max(.12,Math.hypot(dx,dz));
   at[0]-=dz*radius;at[2]+=dx*radius;
  }
  lift=flight*((pivot?.072:.066)+power*(jogging?.142+.074*Math.cos(PI*u):.163+.108*Math.cos(PI*u)));
  pitch=lerp(roll,n.pitch,smooth(u))+(pivot?.115:.265+.38*power)*Math.sin(2*PI*u)*flight*(u>.5?1-(jogging?.69:.54)*power:1);
  // Clear the risers on the porch without snapping to their discontinuous heights.
  if(n.at[1]>s.at[1])at[1]=lerp(s.at[1],n.at[1],smooth(u*1.95));
  if(n.at[1]<s.at[1])at[1]=lerp(s.at[1],n.at[1],smooth((u-.47)/.53));
 }
 const pivot=pitch<0?-.09:.20;
 const h=ankle*Math.cos(pitch)+pivot*Math.sin(pitch);
 const z=ankle*Math.sin(pitch)+pivot*(1-Math.cos(pitch));
 const foot=offset(at,yaw,0,h+lift,z);
 if(air)guideSwing(foot,root,facing,s.i,air);
 return {foot,yaw,pitch,planted:!swing&&Math.abs(pitch)<1e-6,contact:!swing,support:swing?smooth(1-(n.time-t)/.089):1,step:s};
}
export function stride(a,slot=0){
 const info=trajectory(a,slot),{path,tracks,all,pass,arrive,go,entry,b}=info;
 const t=a.local,{root,yaw,heading,sitting=0}=path(t);
 let walk=pass?1:t<arrive?1-smooth((t-arrive+.43)/.43):smooth((t-go)/.53)*(b.car?1-smooth((t-entry+.86)/.68):1);
 if(a.id==='duo'&&t<arrive)walk*=1-smooth((t-2.64)/.49)*(1-smooth((t-5.47)/.38));
 // Blend at the speed of the current route. A backward step after the
 // close-up is a walk even though the incoming pair approached at a jog.
 const ahead=path(t+.12),behind=path(t-.12);
 const speed=Math.hypot(ahead.root[0]-behind.root[0],ahead.root[2]-behind.root[2])/.24;
 const run=t<arrive?(a.id==='duo'&&t<3.13?.48*walk:a.id==='runner'?1-smooth((t-arrive+.64)/.54):0):
   info.run*smooth((speed-1.28)/.79)*smooth((t-go-.32)/.42)*(b.car?1-smooth((t-entry+.97)/.66):1);
 const legs=tracks.map(track=>footAt(track,t,root,yaw));
 // Look into a curve before the hips arrive. Only predict while travelling
 // so that a stop, a look around or a seated pose keeps its own timing.
 const lead=walk*(1-sitting)*Math.max(-.46,Math.min(.46,angle(yaw,ahead.yaw)));
 const lean=walk*(1-sitting)*Math.max(-.066,Math.min(.066,angle(behind.yaw,ahead.yaw)*speed*.044));
 const j=Math.max(0,all.findLastIndex(s=>s.time<=t)),now=all[j],next=all[j+1]??now;
 const q=sat((t-now.time)/Math.max(.001,next.time-now.time));
 const phase=PI*(now.i+q);
 // At midstance the pelvis is high in a walk and compressed in a run.
 const rise=lerp(-.019*Math.cos(2*PI*(q-.083)),-.043*Math.cos(2*PI*(q-.343)),run)*walk;
 const weight=-Math.sin(phase-.065)*walk;
 const beats=(.966*Math.cos(phase-.16)+.034*Math.cos(3*phase-.42))*walk;
 const drive=Math.cos(phase+.14)*walk;
 const transfer=now.style==='stop'&&next.style==='pivot'?smooth((t-go)/.29):
   next.at[1]>now.at[1]?smooth((q-.60)/.40):smooth((q-.15)/.85);
 let floor=lerp(now.at[1],next.at[1],transfer);
 if(t<=arrive){
  // Transfer weight onto the higher tread only once the leading heel lands.
  floor=all[0].at[1];
  for(let i=1;i<all.length&&all[i].time<=arrive;i++){
   const h=all[i].at[1]-all[i-1].at[1];
   if(h)floor+=h>0?h*smooth((t-all[i].time+.032)/.231):
    h*smooth((t-all[i].time+.225)/.25);
  }
 }
 if(b.car&&t>entry-.29)floor=lerp(floor,.047,smooth((t-entry+.29)/.32));
 return {root,yaw,heading,sitting,walk,run,legs,lead,lean,phase,rise,weight,beats,drive,floor,info};
}
