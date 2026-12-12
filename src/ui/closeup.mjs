import {sceneAge} from '../animation/pit-sequence.mjs';
import {words} from '../i18n/index.mjs';
import {sentence} from '../audio/story.mjs';
import {post} from '../animation/officer-step.mjs';
import {officerPose} from '../animation/patrol.mjs';
import {companionReply,replyWindow} from '../audio/partner.mjs';
import {TYPES} from '../game/cast.mjs';
import {arrestRoute,escortPath} from '../animation/encounters.mjs';
import {isScene,PATROL,SQUAD,GHOST} from '../game/patrol.mjs';
import {isKnockout,loveTime} from '../game/love.mjs';
import {DEVIL,devilTime} from '../game/devil.mjs';
import {sensorSize} from "./viewport.mjs";
import {carTravel} from '../game/core.mjs';
import {CAM,project,VIEW} from '../render/doorcam.mjs';
import {trajectory,tossed} from '../animation/discard.mjs';
import {smooth,mix,lerp} from '../animation/stride.mjs';
import {act,caption} from '../animation/performance.mjs';
import {samplePose,partnerPose} from '../animation/pickup.mjs';
const clamp=(x,limit)=>Math.min(limit,Math.max(-limit,x));
// Transform the paint, ground, and figure as one optical image. The caption
// stays at screen resolution. Re-evaluate geometry on orientation changes.
export function closeup(ui,a,plan,time,zoom,reduced){
 const label=ui.reaction;
 const style=ui.scene.style;
 style.removeProperty?.('--plate');
 if(label.dataset)label.dataset.tone='';
 // When extra range lets the departing car reach the cropped edge on a
 // portrait screen, pan the same optical image, including the paint layer.
 const driving=a?.inCar&&carTravel(a)>.001;
 let follow=0,sizeBefore=1;
 if(driving){
  const width=ui.scene.clientWidth||1,height=ui.scene.clientHeight||1;
  sizeBefore=sensorSize(width,height,zoom);
  const x=project([VIEW.lane[0]+carTravel(a),1,VIEW.lane[2]],zoom)?.x??.5;
  follow=-Math.min(Math.max(0,(sizeBefore-width)*.5),Math.max(0,(x-.5)*sizeBefore-width*.29));
 }
 // Once they turn, pan to keep the carrier in reach. Stop following
 // past the radio limit so the actor actually leaves the side of the frame.
 const lane=a&&!a.inCar&&a.local>a.end-8&&a.local>0&&a.limit;
 if(lane){
  const w=ui.scene.clientWidth||1,h=ui.scene.clientHeight||1;
  const hip=samplePose(a.local>a.end?{...a,local:a.end}:a).hips;
  if(hip[2]<-1.6){
   sizeBefore=sensorSize(w,h,zoom);
   const x=(project(hip,zoom).x-.5)*sizeBefore;
   follow=-Math.sign(x)*Math.max(0,Math.abs(x)-w*.29);
  }
 }
 function backdrop(dx,dy,size,width,scale){
  const bx=clamp(dx,Math.max(0,(size*scale-width)*.5));
  if(Math.abs(dx-bx)>.01)style.setProperty?.('--plate','translate('+bx+'px,'+dy+'px) scale('+scale+')');

 }
 if(!a||!plan||time>=plan.duration){
  if(follow){
   backdrop(follow,0,sizeBefore,ui.scene.clientWidth,1);
   const track='translateX('+follow+'px)';
   ui.scene.style.setProperty?.('--optics',track);ui.colorLayer.style.transform=track;
   label.hidden=true;return {scale:1,dx:follow/sizeBefore,dy:0};
  }
  ui.scene.style.removeProperty?.('--optics');ui.colorLayer.style.transform='';
  label.hidden=!a?.taunt;
  let view;
  if(a?.id==='duo'&&!plan&&a.local>1.86&&a.local<6.76){
   const w=ui.scene.clientWidth,h=ui.scene.clientHeight,size=sensorSize(w,h,zoom);
   const slide=smooth((a.local-1.86)/1.07)*(1-smooth((a.local-5.48)/1.28));
   const dy=slide*Math.min(Math.max(0,.5-h/(2*size)),Math.max(0,.44-h/(2*size)+(zoom?.124:0)));
   if(dy){
    const move='translateY('+dy*size+'px)';
    style.setProperty?.('--optics',move);ui.colorLayer.style.transform=move;
    view={scale:1,dx:0,dy};
   }
   if(a.taunt){
    const head=project((a.taunt.partner?partnerPose(a):samplePose(a)).head,zoom);
    label.dataset.tone='taunt';label.dataset.inside='false';
    if(label.textContent!==a.taunt.text)label.textContent=a.taunt.text;
    const half=(label.offsetWidth||194)/2,tip=w/2+(head.x-.5)*size;
    const mid=Math.min(w-half-9,Math.max(half+9,w/2+(tip-w/2)*.66));
    const chin=h/2+(head.y-.5+dy)*size+size*(zoom?.17:.11);
    label.style.left=mid+'px';
    label.style.top=Math.min(h-9,chin+20+(label.offsetHeight||62))+'px';
    label.style.setProperty?.('--tail',Math.min(half*2-26,Math.max(15,half+tip-mid))+'px');
   }
  }
  return view;
 }
 const {width:w,height:h}=ui.scene.getBoundingClientRect();
 // Width and height of the untransformed feed, independent of prior zoom.
 const width=ui.scene.clientWidth||w,height=ui.scene.clientHeight||h;
 const size=sensorSize(width,height,zoom);
 // A zoomed portrait frame can be narrower than a shared opening.
 // Start from the same optical zoom on the full lens, then ease out so
 // both handholds fit. The selected zoom resumes as the camera pulls back.
 const widePit=zoom&&!reduced&&plan.pitCenter?.[3]&&size>width*1.35;
 const initial=widePit?Math.tan(CAM.fov*Math.PI/360)/Math.tan(CAM.zoomFov*Math.PI/360):1;
 if(widePit)zoom=false;
 const p=act(samplePose(a),a,plan,time,reduced);
 const arrest=isScene(plan),devil=plan.kit===DEVIL,ko=isKnockout(plan),cabin=a.inCar&&!arrest&&!devil&&!ko;
 // A submerged face speaks from the opening. Ease back to the real head
 // as it clears the edge. Neither the camera nor the caption tracks the floor.
 const pit=plan.pitCenter;
 function visibleHead(head,peer=false){
  if(!pit||head[1]>=pit[1]+.20)return head;
  const side=pit[3]?(peer?.574:-.574):0;
  return mix([pit[0]+side,pit[1]+.06,pit[2]],head,smooth((head[1]-pit[1])/.20));
 }
 const subject=cabin?[VIEW.lane[0]+carTravel(a)-.38,1.46,VIEW.lane[2]]:visibleHead(p.head);
 const age=sceneAge(plan,time-(plan.burstAt??0));
 const awaitDriver=plan.kit===GHOST&&!a.inCar&&['ride','backseat','chase'].includes(plan.ghostRoute)?
  smooth((age-5.1)/1.16)*(1-smooth((age-8.43)/1.56)):0;
 const wide=ko?smooth((age-loveTime.fall+.47)/.95):devil?smooth((age-devilTime.fall+.4)/.83):0;
 const center=cabin?[VIEW.lane[0]+carTravel(a),.89,VIEW.lane[2]]:mix(p.hips,p.head,ko?.56-.41*wide:devil?.77-.60*wide:.56);
 if(arrest&&plan.kit===GHOST){
  center[1]=Math.max(center[1]+.06,1.01);
  center[0]+=.22*smooth((age-.42)/1.2)*(1-smooth((age-8.2)/.66));
  // Let the runner and the attached spirit cross the frame edge together.
  if(awaitDriver){
   center[0]=lerp(center[0],VIEW.lane[0]+.53,.33*awaitDriver);
   center[1]=lerp(center[1],.86,awaitDriver);
   center[2]=lerp(center[2],VIEW.lane[2],.36*awaitDriver);
  }
  if(p.board&&plan.ghostRoute==='remount'){
   const show=smooth((age-8.02)/.77)*(1-smooth((age-10.72)/1.08));
   center[0]=lerp(center[0],p.board.x,.4*show);
   center[2]=lerp(center[2],p.board.z,.4*show);
  }
  if(p.ghostCarX!=null){
   const car=smooth((age-7.72)/1.54);
   const trail=p.spiritSeat&&!p.spiritSeat.sitting?.62*plan.direction*p.spiritSeat.weight:0;
   const aim=p.runningAfter?lerp(p.head[0],p.ghostCarX,.38):p.ghostCarX-trail;
   center[0]=lerp(center[0],aim,car);
   center[2]=lerp(center[2],-2.61,car*.66);
   center[1]=lerp(center[1],.91,car);
  }
  center[0]=Math.min(1.88,Math.max(-8.98,center[0]));
 }
 if(arrest&&plan.kit===SQUAD&&p.dispatch){
  const anchor=p.dispatch,progress=smooth((age-4.64)/1.64);
  const r=arrestRoute(anchor),path=escortPath(r,age);
  const track=(r.pair?0:1)*smooth((age-10.34)/1.54)*(1-smooth((age-17.05)/2.32));
  center[0]=lerp(center[0],lerp(r.x,path.x,track),progress);
  center[1]=lerp(center[1],.87+.089*track,progress);
  center[2]=lerp(center[2],lerp(r.z-.36,path.z,track),progress);
 }
 if(arrest&&plan.kit!==GHOST&&plan.kit!==SQUAD&&p.dispatch){
  const span=smooth((age-.42)/1.24);
  center[0]=lerp(center[0],p.dispatch.x+p.dispatch.side*(TYPES[a.id]?.car?.13:.69),span);
  center[1]=lerp(center[1],p.dispatch.ground+.81,span);
 }
 const paired=TYPES[a.id]?.car;
 if(paired&&plan.pitCenter?.[3]&&time<plan.exit.lead&&(!arrest||age<.27)){
  center[0]=plan.pitCenter[0];center[2]=plan.pitCenter[2];
 }else if(paired&&(arrest||ko||devil)){
  const showFriend=1-smooth((age-(plan.kit===SQUAD?4.14:plan.kit===PATROL?1.1:1.92))/.89);
  center[0]+=(a.inCar?.51:.64)*showFriend;
  center[1]-=.098*showFriend;
 }
 const head=project(subject,zoom),f=project(center,zoom);
 const patrolHead=plan.kit===PATROL&&age>3.72&&p.dispatch?
  project(officerPose(p.dispatch,age,reduced).head,zoom):null;
 // Follow the actual dismount, even when the motorcycle arrived on the
 // opposite side. Start easing before the order, keep both faces in view.
 if(patrolHead&&head&&f){
  const show=smooth((age-3.72)/.78)*(1-smooth((age-6.16)/.84));
  f.x=lerp(f.x,(patrolHead.x+head.x)/2,show);
  f.y=lerp(f.y,(patrolHead.y+head.y)/2,show*.61);
 }
 if(!head||!f)return;
 const slope=smooth((time-.075)/.61)*(arrest||devil||ko?1:1-smooth((time-plan.duration+.68)/.68));
 const factor=reduced?0:slope;
 const fit=cabin?Math.min(.65*height,.21*width):Math.min(.51*height,.90*width);
 const lens=zoom?1.35:2.035;
 let enlargement=Math.min(4.55,fit*f.depth*lens/size/1.52);
 // Pull back briefly to include the dropping box on narrow screens, then
 // ease the lens back to the face. Leave the ground and paint in register.
 if(arrest){
  const span=plan.kit===SQUAD?lerp(2.91,6.18,smooth((age-4.69)/1.47))-(p.dispatch?.pair?0:2.62*smooth((age-10.28)/1.76))*(1-smooth((age-16.84)/2.26)):
   plan.kit===GHOST?lerp(2.78,p.ghostCarX==null?(p.board?5.31:4.22):p.runningAfter?8.23:5.37+(p.spiritSeat?.sitting?-.94:.67)*(p.spiritSeat?.weight||0),smooth((age-7.73)/1.68)):lerp(1.65,3.92,smooth((age-.38)/1.17));
  enlargement=Math.min(7,Math.min(width*.94,height*1.26)*lens*f.depth/(size*span));
 }
 if(awaitDriver)enlargement=lerp(enlargement,Math.min(enlargement,width*.89*lens*f.depth/(size*5.37)),awaitDriver);
 if(devil){
  const span=lerp(1.18,2.24,wide);
  enlargement=Math.min(11,Math.min(width*.89,height*.69)*lens*f.depth/(size*span));
 }
 if(ko){
  const span=lerp(1.54,plan.pit?1.78:2.32,wide);
  enlargement=Math.min(12,Math.min(width*.88,height*.78)*lens*f.depth/(size*span));
 }
 if(paired&&plan.pitCenter?.[3]&&plan.kit===4)
  enlargement=Math.min(enlargement,width*.91*lens*f.depth/(size*4.18));
 if(paired&&(arrest||ko||devil)){
  const span=plan.kit===PATROL?lerp(3.74,5.42,smooth((age-1.28)/.96)):
   plan.kit===SQUAD?lerp(4.06,9.83,smooth((age-12.31)/3.16)):a.inCar?3.74:4.06;
  const together=plan.kit===PATROL?1:plan.kit===SQUAD?
   1-smooth((age-4.23)/.84)+smooth((age-11.84)/.76):1-smooth((age-2.39)/.84);
  enlargement=lerp(enlargement,Math.min(enlargement,width*.94*lens*f.depth/(size*span)),together);
 }
 if(!a.inCar&&!reduced&&Number.isFinite(plan.release)&&time>plan.release-.34&&time<plan.release+1.66){
  const q=trajectory(a,plan);
  const landing=q&&project(tossed(q,q.at+q.flight+.1).center,zoom);
  if(landing){
   const u=time-plan.release;
   const followBox=smooth((u+.34)/.74)*(1-smooth((u-q.flight-.08)/.68));
   const span=Math.abs(landing.x-f.x)+.7/(lens*Math.min(landing.depth,f.depth));
   enlargement=lerp(enlargement,Math.min(enlargement,width*.88/(size*span)),followBox);
   f.x=lerp(f.x,landing.x,.44*followBox);
   f.y=lerp(f.y,landing.y,.21*followBox);
  }
 }
 if(patrolHead){
  const span=Math.abs(patrolHead.x-head.x);
  enlargement=Math.min(enlargement,width*.79/(size*Math.max(.001,span)));
 }
 // Ease in before the companion speaks. A late trigger, a narrow screen,
 // or a pit can put the two faces farther apart than a single close-up.
 let friend;
 function friendHead(){
  if(friend)return friend;
  const peer=act(partnerPose(a),a,{...plan,partnerDispatch:p.dispatch,carrier:p},time,reduced,true);
  const world=visibleHead(peer.head,true).slice();
  if(cabin)world[0]+=carTravel(a);
  friend=project(world,zoom)??head;
  return friend;
 }
 const exchange=paired&&replyWindow(plan);
 const together=exchange&&(ko||plan.kit<=4)?
  smooth((age-exchange[0]+.46)/.46)*(1-smooth((age-exchange[1])/.58)):0;
 if(together){
  const span=Math.abs(head.x-friendHead().x);
  const rise=Math.abs(head.y-friend.y);
  const fit=Math.min(width*.78/(size*Math.max(.001,span)),height*.57/(size*Math.max(.001,rise)));
  enlargement=lerp(enlargement,Math.min(enlargement,fit),together);
 }
 if(plan.pitCenter){
  const {lead,out}=plan.exit;
  const display=1-smooth((time-out-.04)/1.12);
  const climb=smooth((time-lead)/plan.exit.climb);
  const top=project(pit.slice(0,3),zoom);
  const span=pit[3]?4.46:3.12;
  const framing=Math.min(width*.86/span,height*.70/3.15)*lens*top.depth/size;
  enlargement=lerp(enlargement,Math.min(2.35,framing),display);
  f.x=lerp(f.x,lerp(top.x,head.x,climb*.32),display);
  f.y=lerp(f.y,lerp(top.y,head.y,climb*.44),display);
 }
 const scale=lerp(initial,Math.max(1,enlargement),factor);
 const targetY=height<500?.53:.458;
 // With reduced motion, keep the lens fixed and pan only far enough
 // to keep the face and carton inside a narrow crop.
 const desiredX=reduced&&(ko||arrest||plan.pitCenter)?-Math.sign(f.x-.5)*Math.max(0,Math.abs(f.x-.5)*size-width*.13):
  follow*(1-factor)-size*(f.x-.5)*scale*factor;
 let dx=lane&&!arrest?desiredX:clamp(desiredX,Math.max(0,(size*scale-width)*.5));
 if((arrest&&plan.kit===GHOST)||devil){
  // A late trigger can put a rider near the edge before zoom-in finishes.
  // Track the face while speaking, then let it leave with the vehicle.
  const keep=devil?1-smooth((age-1.8)/.6):1-smooth((age-(plan.script?.find(c=>c.group===plan.ghostRoute)?.end??12))/.61);
  const offset=(head.x-.5)*size*scale;
  dx=lerp(dx,clamp(dx+offset,width*.395)-offset,keep);
 }
 if(together){
  const point=(friend.x-.5)*size*scale;
  dx=lerp(dx,clamp(dx+point,width*.397)-point,together);
 }
 if(ko){
  // The reaction of the driver is secondary to contact in a tight crop.
  const xs=[head,project(p.chest,zoom),...(age<=loveTime.photo?[project(p.parcel.center,zoom)]:[])].map(point=>(point.x-.5)*size*scale);
  const limit=width*.405;
  const allowed=Math.min(limit-Math.max(...xs),Math.max(-limit-Math.min(...xs),dx));
  dx=allowed;
 }
 let dy=clamp(((targetY-.5)*height-size*(f.y-.5)*scale)*factor,Math.max(0,(size*scale-height)*.5));
 if(together){
  const point=(friend.y-.5)*size*scale;
  const aim=clamp(dy+point,height*.275)-point;
  dy=lerp(dy,clamp(aim,Math.max(0,(size*scale-height)*.5)),together);
 }
 backdrop(dx,dy,size,width,scale);
 const lensTransform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
 // Only magnify the background paint layers. Render the model through a
 // matching off-axis camera so a face far down the path keeps its detail.
 ui.scene.style.setProperty?.('--optics',lensTransform);
 ui.colorLayer.style.transform=lensTransform;
 const optical={scale,dx:dx/size,dy:dy/size};
 if(widePit)optical.lensZoom=false;
 const line=sentence(plan,time);
 const officer=line?.who==='police'&&p.dispatch;
 const reply=paired&&(line?.who==='companion'?line.text:!line&&companionReply(plan,time));
 let speaker=head;
 if(officer){
  if(plan.kit===PATROL)speaker=patrolHead??head;
  else{
   const [x,z]=post(arrestRoute(p.dispatch),0,0);
   speaker=project([x,1.72,z],zoom)??head;
  }
 }else if(reply)speaker=friendHead();
 const text=reply||caption(plan,time);
 if(officer)label.dataset.speaker=words.tabs[6];
 label.dataset.tone=officer?'police':reply?'companion':line?.who==='thief'?'thief':'';
 label.hidden=!text;
 if(!text)return optical;
 if(label.textContent!==text)label.textContent=text;
 const x=width/2+dx+(speaker.x-.5)*size*scale;
 const y=height/2+dy+(speaker.y-.5)*size*scale;
 const half=label.offsetWidth/2||100;
 label.style.left=Math.min(width-half-7,Math.max(half+7,x))+'px';
 const space=height<500?16:58;
 const top=space+(label.offsetHeight||39);
 label.style.top=Math.max(top,Math.min(height*.69,y-13-.21*size*scale/(lens*speaker.depth)))+'px';
 label.dataset.inside=String(a.inCar);
 label.style.setProperty?.('--tail',Math.min(half*2-13,Math.max(13,half+x-parseFloat(label.style.left)))+'px');
 return optical;
}
