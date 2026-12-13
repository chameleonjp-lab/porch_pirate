import {project} from '../render/doorcam.mjs';
import {lerp,smooth} from '../animation/stride.mjs';
import {sensorSize} from './viewport.mjs';

// The whole scene, including wet ground, vehicles and particles, follows
// one view. Fit both people and leave room above the raised pan.
export function responseView(ui,frame,view,zoom,reduced){
 if(!frame?.thief)return view;
 ui.reaction.hidden=true;
 const {walker,thief,elapsed,runAge}=frame;
 const width=ui.scene.clientWidth,height=ui.scene.clientHeight;
 if(!(width&&height))return view;
 const lens=view?.lensZoom??zoom,size=sensorSize(width,height,zoom);
 const hero=walker.head,depart=Math.min(1,Math.max(0,(runAge-.73)/1.31));
 const head=thief.head.map((x,i)=>lerp(x,hero[i],smooth(depart)));
 const pts=[hero,head,[hero[0],hero[1]+.81,hero[2]],...walker.feet,
  ...thief.feet.map(pt=>pt.map((x,i)=>lerp(x,walker.feet[0][i],smooth(depart))))].map(p=>project(p,lens)).filter(Boolean);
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
