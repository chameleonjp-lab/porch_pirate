import {isKnockout,loveTime} from '../game/love.mjs';
import {DEVIL,devilTime} from '../game/devil.mjs';
import {sensorSize} from "./viewport.mjs";
import {carTravel} from '../game/core.mjs';
import {project,VIEW} from '../render/doorcam.mjs';
import {trajectory,tossed} from '../animation/discard.mjs';
import {smooth,mix,lerp} from '../animation/stride.mjs';
import {act,caption} from '../animation/performance.mjs';
import {samplePose} from '../animation/pickup.mjs';
const clamp=(x,limit)=>Math.min(limit,Math.max(-limit,x));
// Transform the paint, ground, and figure as one optical image. The caption
// stays at screen resolution. Re-evaluate geometry on orientation changes.
export function closeup(ui,a,plan,time,zoom,reduced,review=false){
 const label=ui.reaction;
 // When extra range lets the departing car reach the cropped edge on a
 // portrait screen, pan the same optical image, including the paint layer.
 const driving=a?.inCar&&carTravel(a)>.001;
 let follow=0,sizeBefore=1;
 if(driving){
  const width=ui.scene.clientWidth||1,height=ui.scene.clientHeight||1;
  sizeBefore=sensorSize(width,height,zoom,review);
  const x=project([VIEW.lane[0]+carTravel(a),1,VIEW.lane[2]],zoom)?.x??.5;
  follow=-Math.min(Math.max(0,(sizeBefore-width)*.5),Math.max(0,(x-.5)*sizeBefore-width*.29));
 }
 if(!a||!plan||time>=plan.duration){
  if(follow){
   const track='translateX('+follow+'px)';
   ui.scene.style.setProperty?.('--optics',track);ui.colorLayer.style.transform=track;
   label.hidden=true;return {scale:1,dx:follow/sizeBefore,dy:0};
  }
  ui.scene.style.removeProperty?.('--optics');ui.colorLayer.style.transform='';
  label.hidden=true;return;
 }
 const {width:w,height:h}=ui.scene.getBoundingClientRect();
 // Width and height of the untransformed feed, independent of prior zoom.
 const width=ui.scene.clientWidth||w,height=ui.scene.clientHeight||h;
 const size=sensorSize(width,height,zoom,review);
 const p=act(samplePose(a),a,plan,time,reduced);
 const devil=plan.kit===DEVIL,ko=isKnockout(plan),cabin=a.inCar&&!devil&&!ko;
 const subject=cabin?[VIEW.lane[0]+carTravel(a)-.38,1.46,VIEW.lane[2]]:p.head;
 const age=time-(plan.burstAt??0);
 const wide=ko?smooth((age-loveTime.fall+.47)/.95):devil?smooth((age-devilTime.fall+.4)/.83):0;
 const center=cabin?[VIEW.lane[0]+carTravel(a),.89,VIEW.lane[2]]:mix(p.hips,p.head,ko?.56-.41*wide:devil?.77-.60*wide:.56);
 const head=project(subject,zoom),f=project(center,zoom);
 if(!head||!f)return;
 const slope=smooth((time-.075)/.61)*(devil||ko?1:1-smooth((time-plan.duration+.68)/.68));
 const factor=reduced?0:slope;
 const fit=cabin?Math.min(.65*height,.21*width):Math.min((review?.465:.51)*height,.90*width);
 const lens=zoom?1.35:2.035;
 let enlargement=Math.min(4.55,fit*f.depth*lens/size/1.52);
 // Pull back briefly to include the dropping box on narrow screens, then
 // ease the lens back to the face. Leave the ground and paint in register.
 if(devil){
  const span=lerp(1.18,2.24,wide);
  enlargement=Math.min(11,Math.min(width*.89,height*.69)*lens*f.depth/(size*span));
 }
 if(ko){
  const span=lerp(1.54,plan.pit?1.78:2.32,wide);
  enlargement=Math.min(12,Math.min(width*.88,height*.78)*lens*f.depth/(size*span));
 }
 if(!devil&&!ko&&!reduced&&Number.isFinite(plan.release)&&time>plan.release-.34&&time<plan.release+1.66){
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
 const scale=1+factor*Math.max(0,enlargement-1);
 const targetY=review?.51:height<500?.53:.458;
 const dx=clamp(follow*(1-factor)-size*(f.x-.5)*scale*factor,Math.max(0,(size*scale-width)*.5));
 const dy=clamp(((targetY-.5)*height-size*(f.y-.5)*scale)*factor,Math.max(0,(size*scale-height)*.5));
 const lensTransform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
 // Only magnify the background paint layers. Render the model through a
 // matching off-axis camera so a face far down the path keeps its detail.
 ui.scene.style.setProperty?.('--optics',lensTransform);
 ui.colorLayer.style.transform=lensTransform;
 const optical={scale,dx:dx/size,dy:dy/size};
 const text=caption(plan,time);
 label.hidden=!text;
 if(!text)return optical;
 if(label.textContent!==text)label.textContent=text;
 const x=width/2+dx+(head.x-.5)*size*scale;
 const y=height/2+dy+(head.y-.5)*size*scale;
 const half=label.offsetWidth/2||100;
 label.style.left=Math.min(width-half-7,Math.max(half+7,x))+'px';
 const space=review?9:height<500?16:58;
 const top=space+(label.offsetHeight||39);
 label.style.top=Math.max(top,Math.min(height*.69,y-13-.21*size*scale/(lens*head.depth)))+'px';
 label.dataset.inside=String(a.inCar);
 return optical;
}
