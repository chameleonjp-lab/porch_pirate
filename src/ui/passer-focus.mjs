import {CAM,project} from '../render/doorcam.mjs';
import {lerp,mix,smooth} from '../animation/stride.mjs';
import {sensorSize} from './viewport.mjs';

// The whole scene, including wet ground, vehicles and particles, follows
// one view. Fit both people and leave room above the raised pan.
function framing(ui,frame,view,zoom,reduced){
 if(!frame?.thief)return view;
 ui.reaction.hidden=true;
 const {walker,thief,elapsed,runAge,marks,age}=frame;
 const width=ui.scene.clientWidth,height=ui.scene.clientHeight;
 if(!(width&&height))return view;
 const lens=view?.lensZoom??zoom,size=sensorSize(width,height,zoom);
 // Ease onto a fixed two-person shot before the swing. Reframe when
 // the thief gets up, keeping the same scene transform for all layers.
 const hold=marks?smooth((age+.75)/.34)*(1-smooth((age-.23)/.42)):0;
 const hero=hold?mix(walker.head,marks.walker,hold):walker.head;
 const other=hold?mix(thief.head,marks.thief,hold):thief.head;
 const depart=smooth((runAge-.73)/1.31);
 const head=mix(other,hero,depart);
 const raised=hold?mix(hero,marks.raised,hold):hero;
 const rebound=hold&&marks.rebound?mix(head,marks.rebound,hold):head;
 const pts=[hero,head,raised,rebound,[hero[0],hero[1]+.81,hero[2]],...walker.feet,
  ...thief.feet.map(pt=>mix(pt,walker.feet[0],depart))].map(p=>project(p,lens)).filter(Boolean);
 if(!pts.length)return view;
 const bounds=k=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))];
 const [x0,x1]=bounds('x'),[y0,y1]=bounds('y');
 const escape=smooth((runAge+.11)/.54);
 const fit=Math.min(.64*width/(size*(x1-x0||1e-4)),.67*height/(size*(y1-y0||1e-4)));
 const s=Math.max(1,Math.min(reduced?1:4.4-1.18*escape,fit));
 const f=smooth(elapsed/.43);
 const scale=lerp(view?.scale??1,s,f);
 const dx=lerp(view?.dx??0,(.5-(x0+x1)/2)*s,f);
 const bound=Math.max(0,(s-height/size)*.5);
 const dy=lerp(view?.dy??0,Math.max(-bound,Math.min(bound,(.5-(y0+y1)/2)*s)),f);
 return {...view,scale,dx,dy,clearDriveway:lerp(view?.clearDriveway??0,1,f),street:lerp(view?.street??0,1,f)};
}

export function responseView(ui,frame,view,zoom,reduced){
 const focus=framing(ui,frame,view,zoom,reduced);
 if(!frame?.speech)return focus;
 const label=ui.reaction,lens=focus?.lensZoom??zoom;
 const head=project(frame.walker.head,lens);
 if(!head)return focus;
 const w=ui.scene.clientWidth,h=ui.scene.clientHeight,size=sensorSize(w,h,zoom);
 const scale=focus?.scale??1;
 const x=w*.5+size*((head.x-.5)*scale+(focus?.dx||0));
 const y=h*.5+size*((head.y-.5)*scale+(focus?.dy||0));
 if(x<0||x>w)return focus;
 label.hidden=false;
 label.dataset.tone='passer';label.dataset.inside='false';
 if(label.textContent!==frame.speech.text)label.textContent=frame.speech.text;
 const half=(label.offsetWidth||100)*.5;
 const center=Math.max(half+6,Math.min(w-half-6,x));
 const above=frame.speech.group==='shout'?.71:.27;
 const lensFactor=2*Math.tan((lens?CAM.zoomFov:CAM.fov)*Math.PI/360);
 const top=Math.max((h<500?14:56)+(label.offsetHeight||36),y-12-above*size*scale/(head.depth*lensFactor));
 label.style.left=center+'px';
 label.style.top=Math.min(h*.69,top)+'px';
 label.style.setProperty?.('--tail',Math.max(12,Math.min(half*2-12,half+x-center))+'px');
 return focus;
}
