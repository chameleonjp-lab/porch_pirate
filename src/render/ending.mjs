import {drawPorchPlate} from './location.mjs';
export {performer} from '../game/ending.mjs';
import {cast,clamp,smooth,performer,sheetFrames,onCamera,cue} from '../game/ending.mjs';
import {VIEW,project,lensOffsets} from './doorcam.mjs';
import {randomStream} from '../game/paint-contact.mjs';

// The same door camera and home artwork as the day the player finished.
const locations=['sunny','coast','alpine','maple','mesa','snow','orleans'];
export async function endingArt(site){
 const map={};
 function load(key,path){
  return new Promise((resolve,reject)=>{
   const img=new Image();
   img.onload=()=>{map[key]=img;resolve()};
   img.onerror=()=>reject(Error(key));
   img.src=new URL('../../assets/'+path,import.meta.url).href;
  });
 }
 await Promise.all([
  fetch(new URL('../../assets/ending/frames.json',import.meta.url)).then(async response=>{
   if(!response.ok)throw Error('Missing frame layout');
   map.frames=await response.json();
  }),
  load('yard','art/'+locations[site]+'.webp'),
  load('cover','art/'+(site?'cover-'+site:'camera-frame')+'.webp'),
  load('title','art/wordmark.svg?v=2'),
  ...[...cast,'box'].map(key=>load(key,'ending/'+key+'.webp?v=2'))
 ]);
 for(const [i,name] of cast.entries()){
  const {width,height,rects}=map.frames[name];
  if(map[name].naturalWidth!==width||map[name].naturalHeight!==height||rects.length!==sheetFrames(i)){
   throw Error('Inconsistent artwork: '+name);
  }
 }
 return map;
}
function surface(width,height=width){
 const c=document.createElement('canvas');c.width=width;c.height=height;
 return c.getContext('2d',{alpha:true});
}
function ellipse(g,x,y,w,h,fill,angle=0){
 g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fillStyle=fill;g.fill();
}
function inkText(g,w,y,size){
 g.textAlign='center';g.lineJoin='round';
 g.font='1000 '+size+'px "Arial Black",system-ui,sans-serif';
 for(const [i,line] of ['GAME','CLEAR'].entries()){
  const base=y+i*size*.86;
  const color=g.createLinearGradient(0,base-size*.8,0,base);
  color.addColorStop(0,'#eaffff');color.addColorStop(.35,'#69f5ff');color.addColorStop(1,'#08b4fa');
  g.strokeStyle='#04213c';g.lineWidth=size*.115;g.strokeText(line,w/2,base+size*.046,w*.86);
  g.strokeStyle='#d4ffff';g.lineWidth=size*.038;g.strokeText(line,w/2,base,w*.86);
  g.fillStyle=color;g.fillText(line,w/2,base,w*.86);
 }
}
function letterDrops(){
 const layer=surface(1000);
 inkText(layer,1000,440,236);
 const pixels=layer.getImageData(0,0,1000,1000).data,targets=[];
 for(let y=212;y<720;y+=11)for(let x=38;x<966;x+=11){
  const index=4*(1000*y+x);
  if(pixels[index+1]>100&&pixels[index+3]>125)targets.push([x,y]);
 }
 return {targets,layer:layer.canvas};
}

// The same calibrated yard, curb and pillar outlines as normal gameplay.
// Actors never run through the front posts or out onto the wooden deck.
function yardLayers(image,site){
 const yard=surface(1000),posts=surface(1000);
 const edges=drawPorchPlate(yard,image,site,1000);
 posts.beginPath();
 for(const [start,...points] of edges){
  posts.moveTo(...start);
  for(const p of points)posts.lineTo(...p);
  posts.closePath();
 }
 posts.clip();posts.drawImage(yard.canvas,0,0);
 return {yard:yard.canvas,posts:posts.canvas};
}
function drawCast(g,art,t){
 // Painter's order is stable across rows. Within a row, the person who
 // has run farther towards the road can pass behind their neighbour.
 const visible=[];
 for(const [i,name] of cast.entries()){
  const rect=performer(i,t);
  if(onCamera(rect)&&rect.frame<art.frames[name].rects.length)visible.push({...rect,name});
 }
 visible.sort((a,b)=>b.path.depth-a.path.depth);
 for(const {x,feet,unit} of visible){
  g.save();g.translate(x,feet);g.scale(.44*unit,.091*unit);
  const shade=g.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#0a07106e');shade.addColorStop(1,'#0a071000');
  g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
 }
 for(const {name,frame,left,top,w,h} of visible){
  const sheet=art.frames[name],sx=w/sheet.w,sy=h/sheet.h;
  const [u,v,width,height,dx,dy]=sheet.rects[frame];
  g.drawImage(art[name],u,v,width,height,left+dx*sx,top+dy*sy,width*sx,height*sy);
 }
}
export function endingRenderer(canvas,art,site,reduced){
 const g=canvas.getContext('2d');
 const {yard,posts}=yardLayers(art.yard,site);
 const {x,y}=project(VIEW.package,false,lensOffsets[site]);
 const bx=1000*x,by=1000*y;
 const random=randomStream(8843),{targets,layer}=letterDrops();
 const magnification=reduced?1.24:1.46;
 const ox=500+(bx-500)*magnification,oy=500+(by-500)*magnification;
 // Group nearby splashes into irregular pools and short gravity streaks.
 const pools=Array.from({length:113},()=>({
  x:random()*1000,y:random()*1020,size:17+random()*65,
  shade:Math.floor(random()*4)
 }));
 const drops=targets.map(([tx,ty],i)=>{
  const pool=pools[i%pools.length],a=random()*2*Math.PI,r=random()**1.34;
  const ground=pool.y>632;
  const x=pool.x+r*pool.size*Math.sin(a)*1.95;
  const y=pool.y+r*pool.size*Math.cos(a)*(ground?.79:1.13);
  return {tx,ty,x,y,size:(1-r)*pool.size*.66+5,arc:125+random()*235,
   delay:random()*.13,duration:.34+random()*.59,angle:a,shade:pool.shade};
 });
 const colors=['#48e4fe','#0abdfa','#22d3fc','#7aecff'];
 // All droplets take off from the same carton, land, then converge from
 // their own stain. Cache the wet ground during the hold.
 let still;
 let lastPaint=-1;
 function splash(t){
  const age=t-cue.burst,collect=t-cue.gather;
  if(t>=cue.clear)return;
  if(still&&collect<0){g.drawImage(still,0,0);return}
  const dest=age>1.09&&collect<0?surface(1000):g;
  if(dest!==g)still=dest.canvas;
  const fade=1-smooth((t-cue.clear+.36)/.36);
  dest.globalAlpha=fade;
  for(const d of drops){
   const fly=clamp((age-d.delay)/d.duration);
   if(!fly)continue;
   const u=smooth((collect-d.delay*3)/2.18),wave=Math.sin(u*Math.PI);
   const sx=ox+(d.x-ox)*fly,sy=oy+(d.y-oy)*fly-4*d.arc*fly*(1-fly);
   const x=sx+(d.tx-sx)*u+wave*(500-sx)*.48;
   const y=sy+(d.ty-sy)*u-wave*d.arc*.68;
   const land=fly===1;
   const size=(land?d.size:Math.min(13,d.size))*(1-u)**1.8+7.6*u;
   const ratio=d.y>632?.52:.88;
   const thick=land?ratio+u*(1-ratio):.29;
   if(land&&d.y<632&&size>31&&d.delay<.04){
    const tail=size*clamp((age-d.duration)*2)*(1-u);
    ellipse(dest,x,y+tail,size*.12,tail*1.4,colors[d.shade]);
   }
   ellipse(dest,x,y,size,size*thick,colors[d.shade],land?d.angle*.095:1.57-d.angle);
   if(size>36&&d.delay<.025)ellipse(dest,x-size*.18,y-size*.29,size*.35,size*.074,'#ebffffaf',-.1);
  }
  dest.globalAlpha=1;
  if(dest!==g)g.drawImage(still,0,0);
  if(age<.96){
   for(let i=0;i<16;i++){
    const a=i*2.4;
    g.save();g.translate(ox+Math.sin(a)*840*age,oy-(460+Math.cos(a)*580)*age+1060*age**2);
    g.rotate(i+age*(i%2?-8:7));g.globalAlpha=1-smooth((age-.46)/.42);
    g.fillStyle=i%3?'#b97c41':'#e6b57c';g.fillRect(-24,-15,48,32*Math.cos(age*8+i));
    g.restore();
   }
  }
 }
 return time=>{
  // The assembled cast stands still for two seconds. Do not redraw the
  // yard on each display refresh while the player is reading the title.
  if(time>=cue.assembled&&time<cue.point&&lastPaint>=cue.assembled)return;
  if(time>=cue.clear&&time-lastPaint<1/24&&lastPaint>=cue.clear)return;
  lastPaint=time;
  g.fillStyle='#000';g.fillRect(0,0,1000,1000);
  if(time<cue.light)return;
  const light=smooth((time-cue.light)/(cue.assembled-cue.light));
  const zoom=reduced?magnification:1.24+.22*smooth((time-cue.run-1.65)/1.2);
  g.save();g.translate(500,500);g.scale(zoom,zoom);g.translate(-500,-500);
  g.drawImage(yard,0,0);
  if(time<cue.burst){
   drawCast(g,art,time);
   g.drawImage(posts,0,0);
   ellipse(g,bx,by+48,59,8,'#21130552');
   g.drawImage(art.box,bx-86,by-86,172,172);
  }
  g.restore();
  const dark=smooth((time-cue.gather)/2);
  g.fillStyle='rgba(3,14,34,'+dark*.67+')';g.fillRect(0,0,1000,1000);
  if(time>=cue.burst)splash(time);
  if(time>=cue.clear-.36){
   const dy=reduced?0:10*Math.sin((time-cue.clear)*2.1);
   g.globalAlpha=smooth((time-cue.clear+.36)/.36);
   ellipse(g,500,790,291,24,'#00112282');
   g.drawImage(layer,0,dy);g.globalAlpha=1;
  }
  if(light<1){g.fillStyle='rgba(0,0,0,'+(1-light)+')';g.fillRect(0,0,1000,1000)}
 };
}

// A single canvas is both the visible result and the file passed to Share.
export function clearCard(art,label){
 const g=surface(1200,800),random=randomStream(713);
 g.fillStyle='#03132b';g.fillRect(0,0,1200,800);
 const glow=g.createRadialGradient(289,384,0,289,384,540);
 glow.addColorStop(0,'#07597f');glow.addColorStop(1,'#001126');
 g.fillStyle=glow;g.fillRect(0,0,1200,800);
 g.save();
 g.beginPath();g.moveTo(731,0);g.lineTo(1200,0);g.lineTo(1200,800);g.lineTo(584,800);g.closePath();
 g.clip();
 const width=art.cover.naturalWidth;
 g.drawImage(art.cover,width*.361,width*.041,width*.28,width*.36,585,197,615,791);
 const shade=g.createLinearGradient(0,0,0,800);
 shade.addColorStop(0,'#04263a');shade.addColorStop(.29,'#08445e');shade.addColorStop(.47,'#01242d00');shade.addColorStop(.87,'#05193200');shade.addColorStop(1,'#061223c9');
 g.fillStyle=shade;g.fillRect(580,0,620,800);g.restore();
 for(let i=0;i<145;i++){
  const side=i%3===0,x=side?635+random()*90:random()*620;
  const y=side?random()*800:random()**2*118+(i%2?0:682);
  ellipse(g,x-y*.07,y,3+random()**3*21,3+random()**3*24,i%2?'#2adaff':'#07a1ee',-.45);
 }
 g.save();g.translate(17,0);g.rotate(-.045);inkText(g,650,345,183);g.restore();
 g.save();g.translate(332,613);g.rotate(-.045);
 g.fillStyle='#ffda51';g.fillRect(-226,-63,452,126);
 g.fillStyle='#07192d';g.font='1000 84px system-ui,sans-serif';g.textAlign='center';
 g.textBaseline='middle';g.fillText(label,0,-4,404);g.restore();
 g.drawImage(art.title,672,5,510,343);
 return g.canvas;
}
