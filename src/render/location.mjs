import {CAM,project,porchFloor} from './doorcam.mjs';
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
export function locationArt(root){
 function layer(label,sz){
  const c=document.createElement('canvas');c.width=c.height=sz;c.className=label;root.append(c);return c.getContext('2d');
 }
 const W=1254,plate=layer('background',W),ctx=layer('ground',W);
 // Thin foreground mask puts the nearer porch column in front of the SUV.
 const trim=layer('column',W);trim.canvas.style.zIndex='1';
 trim.canvas.style.pointerEvents='none';
 let weather='sunny',location=0,request=0,lastZoom=null,wet=[],image=null,zoom=false;
 async function setup(day){
  wet=[];const ticket=++request,which=day.location??0;
  const period=day.weather||'sunny';
  // Resolve the entire day's backgrounds before starting the clock.
  // The three non-residential locations share a single relit plate.
  const file=weather=>[weather,'coast','alpine','maple'][which]||weather;
  const names=new Set([file(period),...(day.events??[]).map(event=>file(event.weather))]);
  const images=await Promise.all(Array.from(names,loadPlate));
  if(images.some(image=>!image))return false;
  // Bound decoded background references to a single day of distinct skies.
  if(ticket===request)while(plates.size>3)plates.delete(plates.keys().next().value);
  const [next]=images;
  if(ticket===request&&(image!==next||weather!==period||location!==which)){
   image=next;location=which;weather=period;lastZoom=null;redraw();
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
    const spots=[[],[[.15,.35],[.88,.36]],[[.513,.30],[.557,.32],[.43,.355],[.57,.356]],[[.48,.374],[.523,.374],[.675,.311]]][location];
    for(const [x,y] of spots)light(W*x,W*y,W*.038,'#ffb651');
    light(.5*W,.094*W,.121*W,'#ffd588');
    light(.48*W,.79*W,.399*W,'#ac672e');
   }else light(.25*W,.32*W,W*.44,'#ffba55');
  }
  plate.restore();
 }
 function redraw(){
  if(!image||zoom===lastZoom)return;
  lastZoom=zoom;
  const scale=zoom?lens:1,offset=W*(1-scale)*.5;
  plate.save();plate.translate(offset,offset);plate.scale(scale,scale);
  // Match the wooden threshold at v=.649 and near curb at v=.457.
  const curb=[.5,.504,.503,.523][location],threshold=[.692,.692,.693,.700][location];
  const sections=[[0,-.042],[curb,.457],[threshold,.649],[1,1]];
  for(let i=1;i<sections.length;i++){
   const [a,b]=sections[i-1],[c,d]=sections[i];
   plate.drawImage(image,0,a*image.height,image.width,(c-a)*image.height,0,b*W-1,W,(d-b)*W+1);
  }
  daylight();
  plate.restore();
  trim.clearRect(0,0,W,W);
  if(!zoom){
   trim.save();trim.beginPath();
   const post=[null,[[0,0],[120,0],[140,98],[127,140],[127,587],[175,613],[153,757],[172,887],[130,934],[0,1010]],
    [[0,0],[155,0],[149,112],[141,579],[184,596],[198,868],[167,947],[0,1010]],
    [[0,0],[120,0],[109,92],[109,786],[174,795],[179,868],[96,934],[0,1010]]][location];
   for(const [x,y] of post??[[0,0],[119,0],[152,70],[139,113],[151,573],[197,600],[197,632],[178,639],[188,834],[210,877],[178,929],[0,1010]])trim.lineTo(x,y-53);
   trim.closePath();trim.clip();trim.drawImage(plate.canvas,0,0);trim.restore();
  }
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
  if(motor)shade(v,.56,.23,.63);
  for(const k of motor?[-.63,.63]:[-.435,.435])shade(v,motor?.16:.095,.048,.84,Math.sin(yaw)*k,Math.cos(yaw)*k);
 }
 function car(v,own){
  shade(v,own?2.10:3.18,own?.98:.305,.92,0,0,.035);
  if(own)shade(v,1.51,.43,.82,-.04,1.87,.04);
  for(const k of [-1,1])shade(v,own?.4:.57,own?.097:.091,.81,own?.84:1.48*k,own?1.50*k:.90,.035);
 }
 function splash(color,contacts,visual){wet.push({color,contacts,visual})}
 function begin(optical,ms,reduced){
  zoom=optical;redraw();ctx.clearRect(0,0,W,W);
  if(weather==='rain'&&!reduced){
   ctx.lineWidth=1.25;ctx.strokeStyle='#e4f6ff59';ctx.beginPath();
   for(let j=0;j<180;j++){
    const y=(noise(j,2)*820+ms*(.52+noise(j,3)*.51))%820;
    const x=noise(j,11)*W-y*.121;
    ctx.moveTo(x,y);ctx.lineTo(x-2,y+12*noise(j,14)+5);
   }
   ctx.stroke();
  }
  for(const {color,contacts,visual} of wet){
   for(let i=0;i<contacts.length;i++){
    const m=contacts[i],elapsed=ms-visual-m.hitMs;if(elapsed<0)continue;
    const [x,y,s]=pt([m.x,m.y,m.z]),q=Math.min(1,elapsed/95);
    ctx.save();ctx.translate(x,y);ctx.scale(s*m.w*q*1.33,s*m.d*q*.74);
    if(m.powder){
     const cloud=ctx.createRadialGradient(0,0,0,0,0,1.7);
     cloud.addColorStop(0,color+'b0');cloud.addColorStop(1,color+'00');ctx.fillStyle=cloud;ctx.fillRect(-2,-2,4,4);
     ctx.restore();continue;
    }
    ctx.rotate(m.phi);ctx.fillStyle=color;ctx.globalAlpha=.88;ctx.beginPath();
    for(let k=0;k<21;k++){
     const a=k*2*Math.PI/21,r=.79+noise(k,i)*.58;ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    ctx.fill();ctx.fillStyle='#ffffffaa';ctx.beginPath();ctx.ellipse(-.32,-.55,.32,.084,-.42,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }
 }
 return {setup,begin,person,car,board,parcel,splash};
}
