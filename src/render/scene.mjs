import {L} from '../i18n/index.mjs';
import {isKnockout,loveTime} from '../game/love.mjs';
import {makeLoveGlove} from './love-glove.mjs';
import {smooth} from '../animation/stride.mjs';
import {DEVIL} from '../game/devil.mjs';
import {makeSwarm} from './swarm.mjs';
import {sensorSize} from "../ui/viewport.mjs";
import * as T from '../../vendor/three/three.module.min.js';
import {CAM,VIEW,parcelAt,porchFloor} from './doorcam.mjs';
import {loadElevatorBody} from './elevator-rig.mjs';
import {dress} from './wardrobe.mjs';
import {OWN_CAR} from '../game/play-rules.mjs';
import {samplePose,bystanderPose,partnerPose} from '../animation/pickup.mjs';
import {makeVehicle} from './realism.mjs';
import {roadVehicle,loadGarage} from './traffic.mjs';
import {locationArt} from './location.mjs';
import {parcelModel,scooterModel,motorbikeModel} from './props.mjs';
import {softwareRenderer} from './fallback.mjs';
import {trajectory,tossed} from '../animation/discard.mjs';
import {excavation} from './excavation.mjs';
import {act} from '../animation/performance.mjs';
import {TYPES,carTravel,driverSeatAt,rearSeatAt} from '../game/core.mjs';

export function vehicleState(a){
 const entry=TYPES[a.id].dur-1.48,t=a.local;
 const open=e=>sat((t-e+.78)/.42)*sat((e+.50-t)/.29);
 const driver=t>=driverSeatAt(a.id),rearSeat=t>=rearSeatAt(a.id);
 const travel=carTravel(a);
 return {opening:open(entry),front:open(entry-.6),driver,rearSeat,travel:rearSeat&&driver?travel:0};
}
const empty={ready:Promise.resolve(false),setup(){},frame(){},splash(){},resize(){}};
const sat=x=>Math.min(1,Math.max(0,x));
export function makeScene(root,onDisplayChange){
 let canvas=document.createElement('canvas');
 let gpu;
 try{
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(context)gpu=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
 }catch{canvas=document.createElement('canvas')}
 canvas.className='models';
 const render=gpu||softwareRenderer(canvas);
 if(!render){root.textContent=L.videoError;return empty}
 const stage=locationArt(root);root.append(canvas);
 const world=new T.Scene(),cam=new T.PerspectiveCamera(CAM.fov,1,.06,60);
 cam.position.fromArray(CAM.from);cam.lookAt(...CAM.aim);
 const sun=new T.DirectionalLight(0xffe5bd,2.3),sky=new T.HemisphereLight(0xe3f4ff,0xb59889,1.62),fill=new T.DirectionalLight(0xffeedc,1.1);
 sun.position.set(-8,7,-1);sun.target.position.set(-3,0,3);fill.position.set(2,3,5);
 world.add(sun,sun.target,sky,fill);
 if(gpu){
  gpu.setClearColor(0,0);gpu.toneMapping=T.ACESFilmicToneMapping;gpu.toneMappingExposure=1.02;
  gpu.outputColorSpace=T.SRGBColorSpace;gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.006;sun.shadow.bias=-.00022;
  Object.assign(sun.shadow.camera,{left:-3.3,right:3.3,top:3.4,bottom:-3.4,near:.15,far:19});sun.shadow.camera.updateProjectionMatrix();
  const env=new T.TextureLoader().load(new URL('../../assets/art/sunny.webp',import.meta.url).href);
  env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping;
  world.environment=env;world.environmentIntensity=.35;
 }
 const packageBox=parcelModel(),scooter=scooterModel(),pit=excavation();
 world.add(pit.hole);
 world.add(packageBox.root,scooter);
 let bike,swarm,subject,love;
 const garage={};
 let source,day={},zoom=false,redraw=true,marks=[],lastKey='';
 const avatars=new Map();
 const bodyReady=loadElevatorBody().then(model=>{source=model;redraw=true;return true}).catch(e=>{
  console.warn('Character asset unavailable',e.message);return false;
 });
 const garageReady=loadGarage().then(()=>true,()=>false).then(detailed=>{
  for(const [type,color] of [['sedan','#934436'],['minivan','#87949c'],['suv','#345b70']]){
   garage[type]=detailed?roadVehicle(type):{car:makeVehicle(type,color),paint(){}};
   const car=garage[type].car;car.visible=false;world.add(car);
  }
  // Leave enough room beside the mirrored door and across the sidewalk.
  garage.suv.car.position.fromArray(OWN_CAR);
  garage.suv.car.rotation.y=Math.PI/2;
  redraw=true;
 });
 let ready;
 function actorModel(id){
  if(!source)return;
  let rig=avatars.get(id);
  if(!rig){rig=dress(source,id);avatars.set(id,rig);world.add(rig.root)}
  return rig;
 }
 function setup(info){
  day=info;marks=[];redraw=true;
  ready=Promise.all([bodyReady,stage.setup(day),garageReady]).then(([body,plate])=>body&&plate,()=>false);
  const night=day.weather==='night',rain=day.weather==='rain',sunset=day.weather==='evening';
  sun.intensity=night?1.23:rain?.83:sunset?2.6:2.2;
  sky.intensity=night?.93:rain?2.06:1.63;
  sun.color.set(night?0x9ecaff:sunset?0xffb155:rain?0xdce8ff:0xffe2b7);
  sky.color.set(night?0x92b3ee:0xebf3ff);fill.intensity=night?1.23:.81;
  fill.color.set(night?0xffbd74:0xffead8);world.environmentIntensity=night?.14:.37;

  canvas.style.filter=gpu?'none':night?'brightness(.77) saturate(.9)':sunset?'sepia(.16) saturate(1.2)':rain?'saturate(.78)':'none';
 }
 let lastPixels=0,needsResize=true;
 if(gpu){
  canvas.addEventListener('webglcontextlost',event=>{
   event.preventDefault();
   onDisplayChange?.(false);
  });
  // Three restores the renderer first. Repaint even if the game clock
  // is still on the same pose when the player returns.
  canvas.addEventListener('webglcontextrestored',()=>{
   needsResize=redraw=true;
   onDisplayChange?.(true);
  });
 }
 const feed=root.closest?.('.feed');
 function resize(){
  const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;
  needsResize=false;
  const sensor=sensorSize(w,h,zoom,!feed);
  feed?.style.setProperty('--sensor',sensor+'px');
  const pixels=Math.min(1850,Math.ceil(sensor*Math.min(devicePixelRatio||1,1.85)));
  const size=gpu?pixels:Math.min(1200,Math.max(pixels,800));
  if(lastPixels===size)return;
  lastPixels=size;
  if(gpu)gpu.setSize(size,size,false);else render.resize(Math.max(size,800));
  redraw=true;
 }
 function frame(actors,t,select,fx,params={}){
  if(!root.clientWidth||!garage.suv)return;
  if(needsResize)resize();
  const key=[t,!!params.zoom,select,actors[0]?.id,params.waiting,params.passer?.local,params.decoy,!!params.guide,params.impact?.[0],params.actTime,params.plan?.kind,params.plan?.kit,params.focus?.scale,params.focus?.dx,params.focus?.dy,params.level].join('|');
  if(!redraw&&key===lastKey&&(day.weather!=='rain'||params.reduced))return;
  lastKey=key;redraw=false;
  const ms=params.visual??performance.now(),night=day.weather==='night';
  if(zoom!==!!params.zoom){zoom=!!params.zoom;resize();cam.fov=zoom?CAM.zoomFov:CAM.fov;cam.updateProjectionMatrix()}
  const view=params.focus;
  if(view){
   const {dx,dy,scale}=view;
   cam.setViewOffset(1,1,.5-(.5+dx)/scale,.5-(.5+dy)/scale,1/scale,1/scale);
  }else if(cam.view?.enabled)cam.clearViewOffset();
  stage.begin(zoom,ms,params.reduced);
  for(const h of avatars.values())h.root.visible=false;
  garage.sedan.car.visible=garage.minivan.car.visible=scooter.visible=false;
  const mark=marks[0],spray=mark?.spray,groups=spray?.groups??{};
  const elapsed=params.plan?(params.actTime-(params.plan.burstAt??0))*1000:Infinity;
  subject=null;
  if(swarm)swarm.root.visible=false;
  if(love)love.root.visible=false;
  const ko=isKnockout(params.plan)&&elapsed>=0;
  pit.hole.visible=false;
  if(params.plan?.pit&&params.actTime<params.plan.duration){
   pit.update(params.plan.pitCenter??spray.at,ko?Math.min(params.actTime,params.plan.duration-.5):params.actTime,params.plan.duration,params.plan.depth);
  }
  if(bike)bike.root.visible=false;
  const own=garage.suv.car;own.visible=!!day.myCar;
  if(own.visible){
   garage.suv.paint({outside:groups.mycar&&mark.color,hits:groups.mycar,seed:spray?.seed,ms:elapsed,night});
   stage.car(own.position.toArray(),true);
  }
  const showBox=(p,shade)=>{
   const time=elapsed/1000;
   const opening=ko?smooth((time-loveTime.open)/.22)*(1-smooth((time-loveTime.release)/.34)):0;
   packageBox.root.visible=true;packageBox.update(p,params.decoy||0,shade,opening);
   stage.parcel(p);
  };
  packageBox.root.visible=false;
  if(!actors.length){
   showBox({center:parcelAt(0),yaw:0});
   if(TYPES[params.waiting]?.car){
    const v=garage[params.waiting==='boss'?'minivan':'sedan'];
    v.car.visible=true;v.car.rotation.z=0;v.car.position.set(VIEW.lane[0],0,VIEW.lane[2]);v.paint({night});stage.car(v.car.position.toArray(),false);
   }
  }
  function placeActor(id,p,hits,guide,amount){
   const h=actorModel(id);if(!h)return;
   h.root.visible=true;h.pose(p);h.paint(mark?.color,amount,params.level??1,hits,elapsed);stage.person(p,guide);
  }
  if(params.passer)placeActor('passer',bystanderPose(params.passer),groups.passer,false,1);
  for(let i=0;i<Math.min(1,actors.length);i++){
   const a=actors[i];if(a.entered===false)continue;
   const age=params.plan?params.actTime:Infinity;
   if(mark&&!mark.toss&&Number.isFinite(params.plan?.release))mark.toss=trajectory(a,params.plan,params.reduced);
   const empty=!!mark?.toss&&age>=mark.toss.at;
   const p=act(samplePose(a,i,{empty:empty&&(!params.plan||age>=params.plan.duration)}),a,params.plan,age,params.reduced);
   const terror=params.plan?.kit===DEVIL&&elapsed>=0;
   const shade=spray?.contacts.length?mark.color:null;
   if(a.id==='car_team'||a.id==='boss'){
    const {car,paint}=garage[a.id==='boss'?'minivan':'sedan'];
    const carState=vehicleState(a);
    if((terror||ko)&&a.inCar){
     carState.rearSeat=false;
     carState.opening=sat(age/.17)*(1-sat((age-.61)/.37));
    }
    car.visible=true;car.position.set(VIEW.lane[0]+carState.travel,0,VIEW.lane[2]);
    const shock=(a.inCar||groups.outside?.[0]?.hitMs<=elapsed)&&age>0&&age<.8?Math.sin(age*Math.PI/.8):0;
    const knock=params.plan?.kind==='cabin'&&age>.62&&age<2.72?Math.sin((age-.62)*Math.PI/2.1)*(.66-.34*Math.cos(age*14)):0;
    car.rotation.z=params.reduced?0:shock*.024+knock*.018;
    paint({inside:groups.inside&&shade,outside:groups.outside&&shade,hits:groups.inside||groups.outside,seed:spray?.seed,ms:elapsed,...carState,shock,knock,level:params.level||1,night});
    stage.car(car.position.toArray(),false);
    if(!carState.driver){
     const peer=act(partnerPose(a),a,params.plan,age-.07,params.reduced,true);
     placeActor('partner',peer,groups.accomplice,false,sat((age-.05)/.2));
    }
   }
   if(p.board){
    const {x,z,yaw,floor}=p.board;
    if(p.board.motor){
     if(!bike){bike=motorbikeModel();world.add(bike.root)}
     bike.root.visible=true;bike.update(p.board);
    }else{
     scooter.visible=true;scooter.position.set(x,floor,z);scooter.rotation.y=yaw;
    }
    stage.board([x,floor,z],yaw,p.board.motor);
   }
   if(terror||ko||!a.inCar||!vehicleState(a).rearSeat)placeActor(a.id,p,mark?.carrier,!!params.guide&&select===i,sat(age/.115));
   if(ko){
    const rig=actorModel(a.id);
    if(rig){
     if(!love){love=makeLoveGlove();world.add(love.root)}
     love.update(rig,p,a,elapsed/1000,params.reduced);
    }
   }
   if(terror){
    if(!swarm){swarm=makeSwarm();world.add(swarm.root)}
    const rig=actorModel(a.id);
    subject=rig.root;
    swarm.update(rig,p,spray?.at??p.parcel.center,elapsed/1000,params.reduced);
   }
   if(empty)showBox(tossed(mark.toss,age),shade);
   else if(p.parcel.visible&&(ko||!a.inCar||!vehicleState(a).rearSeat))showBox(p.parcel,shade);
  }
  render.render(world,cam);
 }
 // Only for the one share frame. Never hand out an unmasked full scene.
 // Isolate the skinned silhouette, then use it as a depth occluder so
 // insects on the far side of a sleeve do not show through the mosaic.
 function devilLayers(copy){
  if(!subject||!swarm?.root.visible)return false;
  const hidden=world.children.filter(o=>o.visible&&!o.isLight&&o!==subject&&o!==swarm.root);
  const opaque=new Set();
  try{
   subject.visible=swarm.root.visible=false;
   render.render(world,cam);copy('set',canvas);
   for(const o of hidden)o.visible=false;
   subject.visible=true;
   render.render(world,cam);copy('silhouette',canvas);
   subject.traverseVisible(o=>{
    if(o.isMesh&&o.material.colorWrite){opaque.add(o.material);o.material.colorWrite=false}
   });
   swarm.root.visible=true;
   render.render(world,cam);copy('swarm',canvas);
   return true;
  }finally{
   for(const material of opaque)material.colorWrite=true;
   for(const o of hidden)o.visible=true;
   subject.visible=swarm.root.visible=true;
   render.render(world,cam);
  }
 }
 function splash(t,color,i,result,at,{inside=false,level=1,visual=performance.now()}={}){
  const spray=result?.spray;if(!spray)return;
  marks[i]={color,spray,carrier:spray.contacts.filter(h=>h.key==='face'||h.key==='body')};
  if(spray.floor.length)stage.splash(color,spray.floor,visual);
  redraw=true;
 }
 // Resize the drawing buffer only at the next rendered frame. A hidden
 // home or paused scene must not allocate new buffers during window drags.
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{needsResize=true}).observe(root);
 else globalThis.addEventListener?.('resize',()=>{needsResize=true});
 return {setup,frame,splash,resize,devilLayers,get ready(){return ready}};
}
