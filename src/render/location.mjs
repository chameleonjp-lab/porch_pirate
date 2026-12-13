import {CAM,canvasView,project,porchFloor,lensOffsets} from './doorcam.mjs';
import {noise} from './realism.mjs';
const ratio=angle=>Math.tan(angle*Math.PI/360);
const lens=ratio(CAM.fov)/ratio(CAM.zoomFov);
const plates=new Map();
function loadPlate(name){
 if(!plates.has(name)){
  const task=new Promise(resolve=>{
   const img=new Image();
   img.onload=()=>resolve(img);
   img.onerror=()=>{if(plates.get(name)===task)plates.delete(name);resolve(null)};
   img.src=new URL('../../assets/art/'+name+'.webp',import.meta.url).href;
  });
  plates.set(name,task);
 }else{
  const hit=plates.get(name);plates.delete(name);plates.set(name,hit);
 }
 return plates.get(name);
}
// Distance from each plate edge, in the calibrated 310-unit square.
export const porchEdges=[
 [[[36,0],[35,15],[32,19],[35,129],[44,133],[44,146],[43,183],[49,197],[49,204],[33,221],[32,233],[0,251]],
  [[36,0],[35,15],[32,19],[35,129],[43,134],[43,148],[44,183],[49,198],[49,206],[33,221],[31,233],[0,249]]],
 [[[34,0],[37,12],[32,19],[32,129],[41,133],[42,141],[41,202],[45,210],[29,219],[21,235],[0,237]],
  [[34,0],[37,12],[32,19],[32,129],[41,133],[42,141],[41,202],[45,210],[29,219],[21,235],[0,237]]],
 [[[34,0],[35,13],[32,23],[32,128],[45,133],[46,142],[45,197],[50,207],[34,218],[25,226],[23,249],[0,254]],
  [[34,0],[35,13],[32,23],[32,128],[45,133],[46,142],[45,197],[50,207],[34,218],[25,226],[23,249],[0,254]]],
 [[[27,0],[27,186],[32,191],[33,220],[21,222],[17,238],[0,244]],
  [[27,0],[27,186],[32,191],[33,220],[21,222],[17,238],[0,244]]],
 [[[37,0],[36,15],[33,28],[35,131],[40,134],[40,144],[38,189],[41,197],[41,205],[32,214],[0,214]],
  [[37,0],[36,15],[33,28],[35,131],[40,134],[40,144],[38,189],[41,197],[41,205],[32,214],[0,214]]],
 [[[29,0],[30,21],[26,30],[31,134],[40,137],[40,143],[36,148],[36,195],[39,199],[39,205],[29,214],[0,215]],
  [[29,0],[30,21],[26,30],[31,134],[40,137],[40,143],[36,148],[36,195],[39,199],[39,205],[29,214],[0,215]]],
 [[[27,0],[24,29],[24,126],[29,131],[30,143],[29,196],[34,204],[27,217],[16,221],[0,226]],
  [[27,0],[24,29],[24,126],[29,131],[30,143],[29,196],[34,204],[27,217],[16,221],[0,226]]]
];
export function drawPorchPlate(plate,image,location,W){
  // A shallow reprojection of the still plate: near planks shift more
  // than the opposite kerb. Extend the side border outside the new crop.
  const mount=lensOffsets[location]||0;
  const drift=y=>-mount*(.048+.216*Math.max(0,Math.min(1,(y-.345)/.32)));
  const pad=Math.abs(mount)*.278;
  const align=(x,y)=>x*(1+pad*2)-pad+drift(y);
  // Match the wooden threshold at v=.649 and near curb at v=.457.
  const curb=[.5,.504,.503,.523,.505,.505,.53][location],threshold=[.692,.692,.693,.700,.694,.695,.723][location];
  const sections=[[0,-.042],[curb,.457],[threshold,.649],[1,1]];
  for(let i=1;i<sections.length;i++){
   const [a,b]=sections[i-1],[c,d]=sections[i];
   const steps=mount?Math.ceil((d-b)*128):1;
   for(let j=0;j<steps;j++){
    const top=b+(d-b)*j/steps;
    plate.drawImage(image,0,(a+(c-a)*j/steps)*image.height,image.width,(c-a)/steps*image.height,
     W*align(0,top),top*W-1,W*(1+pad*2),(d-b)*W/steps+1);
   }
  }
  const contours=[];
  for(const [k,edge] of porchEdges[location].entries()){
   const x=(u,v=0)=>W*align(k?1-u/310:u/310,v/310);
   contours.push([[x(0),0],...edge.map(([u,v])=>[x(u+.35,v),W*v/310]),[x(0),W*edge.at(-1)[1]/310]]);
  }
  return contours;
}
export function locationArt(root){
 function layer(label,sz){
  const c=document.createElement('canvas');c.width=c.height=sz;c.className=label;root.append(c);return c.getContext('2d');
 }
 const W=1254,background=layer('background',W),ctx=layer('ground',W);
 const source=document.createElement('canvas');source.width=source.height=W;
 const plate=source.getContext('2d');
 // Thin foreground mask puts the nearer porch column in front of the SUV.
 const trim=layer('column',W);trim.canvas.style.zIndex='1';
 trim.canvas.style.pointerEvents='none';
 let weather='sunny',location=0,request=0,lastView=null,wet=[],image=null,zoom=false;
 async function setup(day){
  wet=[];const ticket=++request,which=day.location??0;
  const period=day.weather||'sunny';
  // Resolve the entire day's backgrounds before starting the clock.
  // The three non-residential locations share a single relit plate.
  const file=weather=>[weather,'coast','alpine','maple','mesa','snow','orleans'][which]||weather;
  const names=new Set([file(period),...(day.events??[]).map(event=>file(event.weather))]);
  const images=await Promise.all(Array.from(names,loadPlate));
  if(images.some(image=>!image))return false;
  // Bound decoded background references to a single day of distinct skies.
  if(ticket===request)while(plates.size>3)plates.delete(plates.keys().next().value);
  const [next]=images;
  if(ticket===request&&(image!==next||weather!==period||location!==which)){
   image=next;location=which;weather=period;lastView=null;prepare();redraw();
  }
  return true;
 }
 function light(x,y,r,color){
  const glow=plate.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color+'c2');glow.addColorStop(.27,color+'54');glow.addColorStop(1,color+'00');
  plate.fillStyle=glow;plate.fillRect(x-r,y-r,r*2,r*2);
 }
 function daylight(){
  if(!location||weather==='sunny')return;
  const night=weather==='night',rain=weather==='rain';
  plate.save();plate.globalCompositeOperation='multiply';
  plate.fillStyle=night?'#314271':rain?'#889cb3':'#ffce9d';plate.fillRect(0,0,W,W);
  plate.globalCompositeOperation='source-over';
  const veil=plate.createLinearGradient(0,0,0,W);
  veil.addColorStop(0,night?'#041027b5':rain?'#52668953':'#9f49243a');
  veil.addColorStop(.44,night?'#0c244755':rain?'#aac6e845':'#ffd39554');
  veil.addColorStop(1,night?'#12133068':rain?'#6685b920':'#7c341936');
  plate.fillStyle=veil;plate.fillRect(0,0,W,W);
  if(!rain){
   plate.globalCompositeOperation='screen';
   if(night){
    const spots=[[],[[.15,.35],[.88,.36]],[[.513,.30],[.557,.32],[.43,.355],[.57,.356]],[[.48,.374],[.523,.374],[.675,.311]],[[.443,.362],[.60,.364]],[[.48,.31],[.514,.31],[.72,.328]],[[.46,.313],[.577,.314],[.734,.383]]][location];
    for(const [x,y] of spots)light(W*x,W*y,W*.038,'#ffb651');
    light(.5*W,.094*W,.121*W,'#ffd588');
    light(.48*W,.79*W,.399*W,'#ac672e');
   }else light(.25*W,.32*W,W*.44,'#ffba55');
  }
  plate.restore();
 }
 // Cache the calibrated, lit image. A moving camera must not repeat
 // the terrain reprojection or lighting on each frame.
 const contours=[];
 // Keep one fixed strip of the street behind the foreground. Blend its
 // edges once per location so the houses never mirror when we pan.
 const edge=Math.round(W*.19),blend=Math.round(W*.045);
 let road;
 function streetPattern(){
  if(road)return road;
  const tile=document.createElement('canvas');
  tile.width=W-2*edge-blend;tile.height=W;
  const g=tile.getContext('2d');
  g.drawImage(source,-edge,0);
  const ramp=g.createLinearGradient(0,0,blend,0);
  ramp.addColorStop(0,'transparent');ramp.addColorStop(1,'black');
  g.globalCompositeOperation='destination-in';g.fillStyle=ramp;g.fillRect(0,0,tile.width,W);
  g.globalCompositeOperation='destination-over';
  g.drawImage(source,edge+tile.width,0,blend,W,0,0,blend,W);
  road=background.createPattern(tile,'repeat-x');
  return road;
 }
 function prepare(){
  const next=drawPorchPlate(plate,image,location,W);
  daylight();
  road=null;contours.length=0;contours.push(...next);
 }
 function redraw(view){
  const {scale=1,dx=0,dy=0,street=0}=view??{};
  const key=[zoom,scale,dx,dy,street].join('|');
  if(!image||key===lastView)return;
  lastView=key;
  const magnification=zoom?lens:1;
  const g=background;g.clearRect(0,0,W,W);
  g.save();
  if(view||zoom)canvasView(g,W,view,magnification);
  // Continue the road beyond the photographed porch. The joins stay at
  // fixed world positions, independent of pan, crop and zoom.
  if(street||Math.abs(dx)>(scale*magnification-1)*.5){
   g.save();g.translate(edge,0);g.fillStyle=streetPattern();
   const left=W*(.5-(.5+dx)/(scale*magnification))-edge;
   g.fillRect(left-1,0,W/(scale*magnification)+2,W);
   g.restore();
   g.globalAlpha=1-street;
  }
  if(street<1)g.drawImage(source,0,0);
  g.restore();
  trim.clearRect(0,0,W,W);
  if(street===1)return;
  trim.save();
  if(view||zoom)canvasView(trim,W,view,magnification);
  trim.beginPath();
  for(const [start,...edge] of contours){
   trim.moveTo(...start);
   for(const point of edge)trim.lineTo(...point);
   trim.closePath();
  }
  trim.globalAlpha=1-street;
  trim.clip();trim.drawImage(source,0,0);trim.restore();
 }
 const pt=v=>{const p=project(v,zoom);return [p.x*W,p.y*W,W/2/ratio(zoom?CAM.zoomFov:CAM.fov)/p.depth]};
 function pool(x,y,w,h,opacity){
  ctx.save();ctx.translate(x,y);ctx.scale(w,h);
  const fill=ctx.createRadialGradient(0,0,0,0,0,1);
  fill.addColorStop(0,'rgba(14,11,15,'+opacity+')');fill.addColorStop(.55,'rgba(15,9,12,'+(opacity*.6)+')');fill.addColorStop(1,'#170f1100');
  ctx.fillStyle=fill;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 function shade(v,w,d,strength,offX=0,offZ=0,floor=porchFloor(v[0],v[2])){
  const [x,y,f]=pt([v[0]+offX,floor,v[2]+offZ]);
  pool(x,y,w*f,d*f,strength);
 }
 function person(p,guide){
  if(p.sink)return;
  shade(p.hips,.44,.117,.29);
  if(p.faint){
   // Project contact shadows under the length of the body. Don't cast
   // a dark silhouette from a raised arm before it gets near the floor.
   const contact=(a,b,t,size)=>{
    const point=a.map((v,i)=>v+(b[i]-v)*t);
    const h=point[1]-porchFloor(point[0],point[2]);
    const opacity=Math.max(0,Math.min(.7,1.12-2.8*h))*p.faint;
    if(opacity)shade(point,size,size*.62,opacity);
   };
   contact(p.hips,p.shoulder,.12,.36);
   contact(p.hips,p.shoulder,.77,.38);
   contact(p.shoulder,p.head,1,.235);
   for(let i=0;i<2;i++){
    contact(p.shoulders[i],p.hands[i],.62,.225);
    contact(p.shoulders[i],p.hands[i],1,.162);
    contact(p.kneeStarts[i],p.knees[i],.52,.28);
    contact(p.knees[i],p.feet[i],.56,.245);
   }
  }
  for(const foot of p.feet){
   if(foot[1]-porchFloor(foot[0],foot[2])<.135)shade(foot,.118,.067,.81,p.forward[0]*.046,p.forward[2]*.058);
   const h=foot[1]-porchFloor(foot[0],foot[2]);
   shade(foot,.183,.093,Math.max(.11,.97-3.7*h),p.forward[0]*.063,p.forward[2]*.079);
   shade(foot,.108,.069,Math.max(0,1-5.2*h),p.forward[0]*.103,p.forward[2]*.128);
  }
  if(guide){
   const [x,y,s]=pt([p.hips[0],porchFloor(p.hips[0],p.hips[2]),p.hips[2]]);
   ctx.strokeStyle='#a7ffff';ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(x,y,.49*s,.135*s,0,0,Math.PI*2);ctx.stroke();
  }
  const light=weather==='sunny'?.52:weather==='evening'?.96:0;
  if(!light)return;
  const shadow=v=>pt([v[0]+v[1]*light,porchFloor(v[0],v[2]),v[2]+v[1]*.18]);
  ctx.save();ctx.globalAlpha=.26;ctx.fillStyle='#100f1a';ctx.beginPath();
  const [x,y,r]=shadow(p.head);ctx.moveTo(x+r*.14,y);ctx.ellipse(x,y,.14*r,.069*r,0,0,Math.PI*2);
  function segment(a,b,d){
   const [x,y,s]=shadow(a),[ex,ey]=shadow(b);
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(ey-y,ex-x));
   const w=d*s,len=Math.hypot(ex-x,ey-y);ctx.roundRect(-w*.25,-w*.45,len+w*.5,w*.9,w*.38);
   ctx.restore();
  }
  segment(p.hips,p.head,.237);
  for(let j=0;j<2;j++){segment(p.hips,p.knees[j],.13);segment(p.knees[j],p.feet[j],.089);segment(p.shoulder,p.hands[j],.097)}
  ctx.fill();ctx.restore();
 }
 function parcel(p){
  const v=p.center,floor=porchFloor(v[0],v[2]);
  if(v[1]<floor)return;
  const h=Math.max(0,v[1]-floor-.13);
  shade(v,.36+h*.1,.184,.55/(1+3*h),.035,.034);
  if(h>.08)return;
  ctx.save();ctx.fillStyle='#150c0e60';ctx.beginPath();
  for(const [x,z] of [[-.184,-.15],[.20,-.15],[.246,.18],[-.18,.18]]){
   const a=pt([v[0]+x,v[1]-.129,v[2]+z]);ctx.lineTo(a[0],a[1]);
  }
  ctx.fill();ctx.restore();
 }
 function board(v,yaw,motor=false){
  if(motor){
   shade(v,.56,.23,.63);
   for(let j=-2;j<=2;j++)shade(v,.296,.127,.38,Math.sin(yaw)*j*.23,Math.cos(yaw)*j*.23);
  }
  for(const k of motor?[-.63,.63]:[-.435,.435])shade(v,motor?.16:.095,.048,.84,Math.sin(yaw)*k,Math.cos(yaw)*k);
 }
 function car(v,own,opacity=1){
  ctx.save();ctx.globalAlpha=opacity;
  shade(v,own?2.10:3.18,own?.98:.305,.92,0,0,.035);
  if(own)shade(v,1.51,.43,.82,-.04,1.87,.04);
  for(const k of [-1,1])shade(v,own?.4:.57,own?.097:.091,.81,own?.84:1.48*k,own?1.50*k:.90,.035);
  ctx.restore();
 }
 // A mark's outline and lens projection stay fixed while the camera moves.
 // Cache vector paths, never the clipped screen, so edge hits survive a pan.
 function splash(color,contacts,visual){
  wet.push({color,contacts,visual,paths:[],wide:[],narrow:[]});
 }
 function outline(path,i){
  for(let k=0;k<21;k++){
   const a=k*2*Math.PI/21,r=.79+noise(k,i)*.58;
   path.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
 }
 function begin(optical,ms,reduced,view){
  zoom=optical;redraw(view);
  ctx.resetTransform();ctx.clearRect(0,0,W,W);
  if(view)canvasView(ctx,W,view);
  if(weather==='rain'&&!reduced){
   ctx.lineWidth=1.25;ctx.strokeStyle='#e4f6ff59';ctx.beginPath();
   for(let j=0;j<180;j++){
    const y=(noise(j,2)*820+ms*(.52+noise(j,3)*.51))%820;
    const x=noise(j,11)*W-y*.121;
    ctx.moveTo(x,y);ctx.lineTo(x-2,y+12*noise(j,14)+5);
   }
   ctx.stroke();
  }
  for(const {color,contacts,visual,paths,wide,narrow} of wet){
   const positions=zoom?narrow:wide;
   for(let i=0;i<contacts.length;i++){
    const m=contacts[i],elapsed=ms-visual-m.hitMs;if(elapsed<0)continue;
    const [x,y,s]=positions[i]??=pt([m.x,m.y,m.z]),q=Math.min(1,elapsed/95);
    ctx.save();ctx.translate(x,y);ctx.scale(s*m.w*q*1.33,s*m.d*q*.74);
    if(m.powder){
     const cloud=ctx.createRadialGradient(0,0,0,0,0,1.7);
     cloud.addColorStop(0,color+'b0');cloud.addColorStop(1,color+'00');ctx.fillStyle=cloud;ctx.fillRect(-2,-2,4,4);
     ctx.restore();continue;
    }
    ctx.rotate(m.phi);ctx.fillStyle=color;ctx.globalAlpha=.88;
    if(typeof Path2D==='function'){
     if(!paths[i]){paths[i]=new Path2D();outline(paths[i],i)}
     ctx.fill(paths[i]);
    }else{
     ctx.beginPath();outline(ctx,i);ctx.fill();
    }
    ctx.fillStyle='#ffffffaa';ctx.beginPath();ctx.ellipse(-.32,-.55,.32,.084,-.42,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }
 }
 return {setup,begin,person,car,board,parcel,splash};
}
