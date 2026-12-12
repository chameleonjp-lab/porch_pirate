import {exitPose,supportOfficer,post} from '../animation/officer-step.mjs';
import {makeCurrent} from './current.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {makeVehicle} from './realism.mjs';
import {garageLoaded,roadVehicle} from './traffic.mjs';
import {travelPose,arrestRoute,stopZ} from '../animation/encounters.mjs';
import {squadTime} from '../game/patrol.mjs';
import {smooth,lerp,offset,mix,angle} from '../animation/stride.mjs';
import {makeProp} from './patrol.mjs';

export function makeSquad(){
 const root=new T.Group(),cars=[],props=[],current=makeCurrent();
 const mat=color=>new T.MeshStandardMaterial({color,roughness:.36});
 const box=(parent,m,x,y,z,w,h,d)=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;
 };
 const silver=mat(0xdaebf8);
 const graphics=new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide});
 if(typeof document!=='undefined'){
  const plate=document.createElement('canvas');plate.width=384;plate.height=182;
  const g=plate.getContext('2d');g.fillStyle='#e8eef3';g.fillRect(0,0,384,182);
  g.fillStyle='#162446';g.fillRect(0,114,384,22);g.fillRect(0,142,384,6);
  g.font='italic bold 78px sans-serif';g.textAlign='center';g.fillText('POLICE',192,97,345);
  const map=new T.CanvasTexture(plate);map.colorSpace=T.SRGBColorSpace;graphics.map=map;
 }
 const white=mat(0xe6edf3),dark=mat(0x161929),gold=mat(0xffbf26);
 for(let i=0;i<2;i++){
  const model=garageLoaded()?roadVehicle('sedan',i?-1:1):null;
  const car=model?.car||makeVehicle('sedan','#151824'),doors=[],bars=[];
  if(!model)box(car,white,-.14,1.401,0,1.32,.056,1.31);
  box(car,dark,0,1.48,0,.26,.067,1.28);
  for(const k of [-1,1]){
   const color=mat(k>0?0xff2040:0x135bff);color.emissive.copy(color.color);
   box(car,color,0,1.55,k*.32,.348,.088,.581);bars.push(color);
   for(const s of [-1,1]){
    box(car,silver,s*.121,1.501,k*.36,.127,.021,.593);
    box(car,color,s*.182,1.552,k*.297,.027,.068,.13);
   }
   if(model){
    box(car,dark,2.354,.52,k*.274,.078,.43,.062);
    box(car,color,2.366,.664,k*.436,.047,.056,.176);
    box(car,dark,2.359,.531,0,.072,.048,.783);
    box(car,dark,-1.667,1.266,k*.436,.019,.72,.019).rotation.z=.17;
    continue;
   }
   for(const front of [true,false]){
    const pivot=new T.Group();pivot.position.set(front?.98:-.12,0,k*.925);
    car.add(pivot);box(pivot,white,-.516,.645,0,1.045,.589,.048);
    box(pivot,dark,-.516,.649,0,1.047,.118,.054);
    if(front){
     const label=new T.Mesh(new T.PlaneGeometry(1.012,.49),graphics);
     label.position.set(-.52,.625,k*.032);if(k<0)label.rotation.y=Math.PI;pivot.add(label);
    }else box(pivot,gold,-.52,.662,0,.215,.221,.065).rotation.z=.78;
    box(pivot,silver,-.874,.85,k*.033,.14,.027,.032);
    box(pivot,dark,-.52,.949,0,1.023,.033,.055);
    if(k===(i?-1:1))doors.push(pivot);
   }
  }
  root.add(car);cars.push({car,doors,bars,model});
 }
 for(let i=0;i<4;i++){const prop=makeProp();props.push(prop);root.add(prop)}
 root.add(current.root);
 function update(p,t,reduced,place,shadow,companion=null){
  const r=arrestRoute(p.dispatch);
  current.update(p,t,reduced);
  const depart=smooth((t-squadTime.depart)/1.46);
  for(let i=0;i<2;i++){
   const {car,doors,bars,model}=cars[i],side=i===0?-1:1;
   car.visible=t>4.99;
   const approach=smooth((t-4.99-i*.24)/1.51);
   const bay=r.x+side*(2.58+10*(1-approach));
   car.position.set(bay+side*9*depart,.015,stopZ(r)-i*.21);
   car.rotation.y=i===0?-.105:Math.PI+.105;
   if(car.visible)shadow?.(car.position.toArray());
   for(const [j,m] of bars.entries())m.emissiveIntensity=reduced?.46:1+.89*Math.cos(t*11+Math.PI*(i+j));
   const hinges=[];
   for(let j=0;j<2;j++){
    const k=i*2+j,at=6.32+.23*i+.14*j;

    const lead=j===0;
    const returnAt=companion?(lead?16.75:17.18):lead?16.62-.62*i:14.4+i*1.68;
    const returning=smooth((t-returnAt)/(companion?(lead?2.3:1.86):lead?2.43:2.86));
    const out=smooth((t-at+.13)/.35)*(1-smooth((t-at-1.1)/.56));
    const open=lead?17.69:13.74+.76*i,closed=lead?19.06:companion?19.07:17.14+.99*i;
    const door=Math.max(out,smooth((t-open)/.48)*(1-smooth((t-closed)/.45)));
    hinges.push(door);if(!model)doors[j].rotation.y=-side*door*1.08;
    props[k].visible=false;
    if(t<at||returning>=1)continue;
    const x0=bay+side*(j?.58:-.41),z0=car.position.z+.79;
    const [x1,z1]=post(r,i,j);
    const yaw0=Math.atan2(r.x-x1,r.z-z1);
    let pos=exitPose([x0,z0],[x1,z1],t-at,side,j,yaw0);
    const yaw=pos.yaw;
    const guard=smooth((t-at-.94)/.53)*(1-smooth((t-10.02)/.38));
    for(let h=0;h<2;h++){
     const hand=offset(pos.shoulder,yaw,(h*2-1)*.04,-.1-.2*smooth((t-8.38)/1.46),.473);
     pos.hands[h]=pos.hands[h].map((v,n)=>lerp(v,hand[n],guard));pos.gestures[h]=guard;
    }
    pos.fist=guard;
    const prop=props[k];prop.visible=guard>.2;prop.scale.setScalar(guard);
    prop.position.fromArray(pos.hands[0]);prop.position.y+=.025;
    prop.rotation.set(0,yaw-Math.PI/2,-.17-.32*smooth((t-8.4)/1.5),'YXZ');
    if(t>10.39){
     const returnZ=stopZ(r)+(i?-.21:0);
     const yaw0=Math.atan2(r.x-x1,r.z-z1);
     if(lead||companion){
      const subject=companion&&i?companion:p;
      const lane=companion?side:-1,flank=companion?(lead?-side:side):side;
      const startX=r.x+(companion?side*1.15:0);
      const dx=r.x+lane*3.62-startX,dz=stopZ(r)+(companion&&i?1.94:2.15)-r.z;
      // Approach from opposite sides. Each near hand follows a real sleeve,
      // not the root of another independent walk cycle.
      const take=smooth((t-10.39)/.89),release=smooth((t-15.46-.33*(flank<0?1:0))/.64);
      const heading=Math.atan2(dx,dz);
      const bearing=Math.atan2(-3.55-subject.hips[0],6.4-subject.hips[2]);
      const along=offset(subject.hips,bearing,flank*.526,0,flank>0?-.19:.129);
      const meet=[startX+flank*.51,0,r.z+(flank>0?-.529:.397)];
      const current=mix(meet,along,smooth((t-11.48)/.98));
      const yieldSpace=[r.x+lane*(flank===lane?4.32:2.44),0,returnZ+(flank===lane?1.96:2.32)];
      const next=mix(current,yieldSpace,release);
      const from=mix([x1,0,z1],next,take);
      const dest=[r.x+side*(lead?2.17:3.26),0,returnZ+.71];
      const location=mix(from,dest,returning);
      location[2]+=Math.sin(returning*Math.PI)*.71;
      const faceAt=Math.atan2(subject.hips[0]-from[0],subject.hips[2]-from[2]);
      let orient=yaw0+angle(yaw0,faceAt)*take;
      const underway=smooth((t-11.72)/.65)*(1-release);
      orient+=angle(orient,heading-flank*.438)*underway;
      const leaveYaw=Math.atan2(dest[0]-yieldSpace[0],dest[2]-yieldSpace[2]);
      orient+=angle(orient,leaveYaw)*smooth((t-returnAt+.1)/.42);
      const travel=Math.hypot(dx,dz);
      const progress=returning?{u:returning,length:Math.hypot(dest[0]-yieldSpace[0],dest[2]-yieldSpace[2]),heading:leaveYaw}:
       t<11.28?{u:take,length:Math.hypot(meet[0]-x1,meet[2]-z1),heading:Math.atan2(meet[0]-x1,meet[2]-z1)}:
       {u:subject.escortProgress||0,length:travel,heading,pace:.445};
      pos=travelPose(location[0],location[2],orient,t-10,true,progress);
      const bend=take*(1-smooth((t-11.12)/1.08));
      for(const v of [pos.hips,pos.shoulder,pos.chest,pos.head,...pos.hands,...pos.elbows,...pos.shoulders]){
       v[1]-=.302*bend+.355*smooth((returning-.77)/.23);
      }
      const guide=take*(1-release);
      for(const v of [pos.shoulder,pos.chest,pos.head,...pos.shoulders]){
       const l=.196*bend+.087*guide;v[0]+=l*Math.sin(orient);v[2]+=l*Math.cos(orient);
      }
      const arm=flank>0?0:1,hand=1-arm;
      const grip=mix(subject.shoulders[arm],subject.elbows[arm],.385);
      pos.hands[hand]=mix(pos.hands[hand],grip,guide);pos.gestures[hand]=guide;
      pos.look=mix(pos.look,[Math.sin(faceAt),-.43-.38*bend,Math.cos(faceAt)],guide*.83);
     }else{
      // The other officers clear the aisle and wait at the rear doors.
      const standby=smooth((t-10.55-.18*i)/2.83),front=stopZ(r)+1.43;
      const waitX=r.x+side*4.36,waitZ=front-.24*i;
      const loop=smooth((returning-.52)/.48);
      const x2=lerp(lerp(x1,waitX,standby),r.x+side*5.47,smooth(returning*2))-side*.43*loop;
      const z2=lerp(lerp(z1,waitZ,standby),returnZ-1,loop);
      const faceDoor=Math.atan2(-side,0),bearing=Math.atan2(waitX-x1,waitZ-z1);
      let orient=yaw0+angle(yaw0,bearing)*smooth(standby/.17);
      orient+=angle(orient,faceDoor)*smooth((standby-.76)/.24);
      const len=Math.hypot(waitX-x1,waitZ-z1);
      pos=travelPose(x2,z2,orient,t-10,true,{u:returning||standby,length:returning?2.97:len,heading:returning?Math.atan2(-side,-.51):bearing});
      for(const v of [pos.hips,pos.shoulder,pos.head,pos.chest,...pos.hands,...pos.elbows,...pos.shoulders])v[1]-=.352*smooth((returning-.77)/.23);
      const wait=door*(1-smooth(returning/.65));
      pos.hands[i]=mix(pos.hands[i],offset(pos.shoulder,orient,.231,.02,.433),wait);
     }
    }
    place(k,supportOfficer(pos));
   }
   if(model&&car.visible)model.paint({front:hinges[0],opening:hinges[1],travel:10*approach-9*depart,driver:t<6.5||t>19.04-.62*i,rearSeat:(i===0||!!companion)&&t>=squadTime.boarded});
  }
 }
 return {root,update};
}
