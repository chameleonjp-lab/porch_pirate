import {VIEW} from './doorcam.mjs';
import * as T from '../../vendor/three/three.module.min.js';


// The car travels along the world X axis. Both seated characters retain
// their full skeletons, so their heads and hands stay above the beltline.

export function convertible(){
 const car=new T.Group(),wheels=[],doors=[],painted=[];
 const material=(color,metalness=.14)=>new T.MeshStandardMaterial({color,metalness,roughness:.29,side:T.DoubleSide});
 const violet=material('#6f2bab',.43),chrome=material('#d5e1ea',.75),tyre=material('#191824');
 const tan=material('#f0cc99'),inset=material('#2e1834'),light=material('#fff1bc'),tail=material('#e82318');
 const glass=material('#6fb9d4');glass.transparent=true;glass.opacity=.45;glass.depthWrite=false;
 light.emissive.set('#fcdfa9');tail.emissive.set('#ec1e12');
 const rect=new T.BoxGeometry(),round=new T.SphereGeometry(1,18,12);
 function piece(parent,m,x,y,z,w,h,d,g=rect){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
 }
 const box=(...args)=>piece(car,...args);
 const ring=(parent,m,x,y,z,r,w)=>piece(parent,m,x,y,z,1,1,1,new T.TorusGeometry(r,w,8,28));
 box(inset,0,.32,0,4.15,.24,1.67);
 box(violet,0,.26,0,4.47,.126,1.77);
 box(tyre,0,.45,0,2.14,.065,1.62);
 for(const k of [-1,1]){
  const end=k*1.635;
  box(violet,end,.577,0,1.267,.43,1.814);
  box(violet,end,.77,0,.687,.114,.952,round);
  box(chrome,k*2.261,.373,0,.138,.132,1.838);
  for(const lane of [-1,1]){
   const wheel=new T.Group();car.add(wheel);wheels.push(wheel);
   wheel.position.set(k*1.47,.349,lane*.916);
   ring(wheel,tyre,0,0,0,.27,.084);ring(wheel,chrome,0,0,.071*lane,.216,.018);
   piece(wheel,tyre,0,0,0,1,1,1,new T.CylinderGeometry(.233,.233,.105,24)).rotation.x=Math.PI/2;
   for(let j=0;j<6;j++)piece(wheel,chrome,0,0,lane*.074,.026,.401,.018).rotation.z=j*Math.PI/6;
   piece(wheel,chrome,0,0,lane*.087,.064,.064,.023,round);
   box(k===1?light:tail,k*2.283,.618,lane*.652,.041,.109,.329);
   box(chrome,end,.777,.911*lane,1.263,.027,.032);
  }
  const seat=k===1?.54:-.59;
  for(const z of [-.35,.25]){
   box(tan,seat-.198,.751,z,.13,.625,.495).rotation.z=.13;
   box(tan,seat-.221,1.057,z,.096,.137,.184,round);
   box(tan,seat,.504,z,.5,.125,.491);
  }
  const door=new T.Group();door.position.set(seat+.45,0,.882);car.add(door);doors.push(door);
  piece(door,violet,-.50,.572,0,1.01,.503,.082);
  piece(door,chrome,-.50,.817,0,1.01,.032,.088);
  piece(door,chrome,-.795,.731,.049,.159,.027,.038);
  box(violet,seat,.572,-.89,1.1,.50,.084);
  box(chrome,.882,1.01,k*.833,.044,.611,.04).rotation.z=.408;
  box(violet,1.01,.858,k*.936,.144,.062,.088,round);
 }
 box(glass,.88,1.01,0,.026,.60,1.656).rotation.z=.408;
 box(chrome,.761,1.278,0,.055,.039,1.70);
 box(tyre,2.284,.605,0,.043,.18,.81);
 for(let i=-6;i<=6;i++)box(chrome,2.31,.61,i*.058,.024,.164,.019);
 ring(car,tyre,.95,.93,.25,.145,.019).rotation.y=Math.PI*.5;
 // Continuous piping, flared arches and side highlights follow each door.
 const pin=material('#fac977',.44),shadow=material('#401661',.35),shine=material('#aa62d7',.33);
 const strip=(parent,points,m,r)=>piece(parent,m,0,0,0,1,1,1,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),18,r,6,false));
 for(const side of [-1,1]){
  box(shadow,0,.328,.924*side,4.34,.068,.023);
  box(chrome,0,.287,.922*side,4.38,.023,.025);
  for(const k of [-1,1]){
   for(const [r,m] of [[.391,shadow],[.427,shine]]){
    const arc=Array.from({length:13},(_,i)=>[k*1.47+r*Math.cos(i*Math.PI/12),.354+r*Math.sin(i*Math.PI/12),.929*side]);
    strip(car,arc,m,.012);
   }
   strip(car,[[1.04*k,.731,side*.924],[1.27*k,.794,side*.93],[1.731*k,.797,side*.93],[2.25*k,.671,side*.916]],pin,.01);
   box(chrome,2.316*k,.437,.762*side,.029,.028,.257);
   box(k>0?light:tail,2.194*k,.63,.909*side,.167,.087,.016);
   box(shadow,k*1.63,.81,side*.483,1.026,.032,.103);
   box(pin,k*1.63,.819,side*.416,1.026,.027,.017);
  }
 }
 for(const door of doors){
  piece(door,pin,-.497,.728,.045,.982,.016,.012);
  piece(door,shine,-.493,.678,.045,.989,.018,.011);
  piece(door,shadow,-.493,.435,.045,.989,.046,.01);
  piece(door,tan,-.50,.572,-.053,.937,.377,.037);
 }
 const reverseLamp=material('#fff8db',.2);
 for(const side of [-1,1])box(reverseLamp,-2.24,.659,side*.918,.117,.085,.025);
 const stain=material('#cc779a',0);
 for(let i=0;i<36;i++)painted.push(box(stain,0,0,0,1,1,1,round));
 function paint({reverse=false,travel=0,opening=0,front=0,night=false,hits=[],ms=0,inside,outside}={}){
  for(const w of wheels)w.rotation.z=-travel/.35;
  reverseLamp.emissive.set(reverse?0xfff6cc:0x000000);
  doors[0].rotation.y=opening*1.17;doors[1].rotation.y=front*1.26;
  light.emissiveIntensity=night?1.8:.39;
  stain.color.set(inside||outside||'#ffffff');
  for(const [i,m] of painted.entries()){
   const hit=hits[i];m.visible=!!hit&&hit.hitMs<=ms;
   if(!m.visible)continue;
   const x=T.MathUtils.clamp(((hit.along??.5)-.5)*4.35,-2.15,2.15);
   if(hit.key==='inside'||hit.y>.77&&Math.abs(hit.z-VIEW.lane[2])<.81){
    // Keep the position at contact in the moving car's coordinates.
    m.position.set(hit.carX??hit.x-VIEW.lane[0],hit.y+.016,hit.z-VIEW.lane[2]);
    m.scale.set(.066,.017,.063);
   }else{
    m.position.set(x,Math.min(.81,Math.max(.38,hit.y)),(hit.side??1)*(Math.abs(x)<1?.934:.912));
    m.scale.set(.052,.079,.012);
   }
  }
 }
 return {car,paint};
}
