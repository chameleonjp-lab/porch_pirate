import {VIEW} from './doorcam.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {vehicleProfiles,noise} from './realism.mjs';

// Digitized side and rear profiles; all contour, belt and hub coordinates
// refer to the same 1254px atlas. The mesh narrows at the sills and pillars.
const bodywork={
 sedan:{roof:[[18,249],[35,173],[37,123],[70,114],[156,103],[288,56],[400,27],[490,19],[609,16],[684,20],[740,31],[809,59],[918,130],[1014,141],[1115,154],[1188,179],[1227,201],[1234,265]],
 belt:139,floor:404,sill:347,hubs:[[286,313,94],[1027,313,94]],
 glass:[[258,101],[384,40],[528,27],[679,28],[769,48],[873,134],[297,114]],door:[325,599,32,332]},
 minivan:{roof:[[18,715],[27,578],[54,500],[76,451],[89,430],[267,426],[592,424],[749,431],[789,442],[885,490],[1013,563],[1107,579],[1180,601],[1223,622],[1232,698]],
 belt:574,floor:843,sill:785,hubs:[[280,758,86],[1045,758,86]],
 glass:[[48,550],[86,453],[625,440],[765,446],[975,566]],door:[347,669,439,783]},
 suv:{roof:[[24,1100],[35,995],[94,888],[132,877],[338,871],[632,869],[701,876],[761,899],[883,983],[992,994],[1119,1012],[1216,1042],[1230,1116]],
 belt:981,floor:1269,sill:1194,hubs:[[289,1180,88],[1030,1180,88]],
 glass:[[141,958],[213,894],[683,887],[751,904],[863,984]],door:null}
};
let atlas,rear,ready,wheelMap;
export function loadGarage(){
 const image=file=>new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=new URL('../../assets/art/'+file+'.webp',import.meta.url).href;
 });
 return ready??=Promise.all([image('coachwork'),image('tail')]).then(images=>{[atlas,rear]=images});
}
const poly=(g,points)=>{g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath()};
const material=(color,roughness=.5,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function panels(parent,rows,mat){
 const verts=[],uv=[],faces=[],n=rows[0].length;
 for(let i=0;i<rows.length;i++)for(let k=0;k<n;k++){
  const [x,y,z,u,v]=rows[i][k];verts.push(x,y,z);uv.push(u,1-v);
  if(i&&k){const j=i*n+k;faces.push(j-n-1,j-1,j,j-n-1,j,j-n)}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(faces);geo.computeVertexNormals();
 const obj=new T.Mesh(geo,mat);mat.side=T.DoubleSide;parent.add(obj);return obj;
}
function pathAt(points,x){
 let k=1;while(k<points.length-1&&points[k][0]<x)k++;
 const [a,b]=points[k-1],[c,d]=points[k];return b+(d-b)*(x-a)/(c-a);
}
export function garageLoaded(){return !!atlas}
function squadColors(g,top,flip){
 const layer=g.getImageData(0,0,1254,g.canvas.height),s=layer.data;
 for(let i=0;i<s.length;i+=4){
  const r=s[i],b=s[i+2],y=top+Math.floor(i/5016),x=(i/4)%1254;
  if((x<145&&y<171)||(x>1060&&y<203)||r<Math.max(s[i+1],b)+6)continue;
  const v=.16*r+.47*s[i+1]+.28*b;
  s[i]=v*.69;s[i+1]=v*.86+4;s[i+2]=v+12;
 }
 g.putImageData(layer,0,0);
 g.save();
 poly(g,[[315,133],[881,143],[868,324],[396,324],[389,272],[360,226]]);g.clip();
 const tone=g.createLinearGradient(0,134,0,322);
 for(const [pos,c] of [[0,'#b7c7cf'],[.18,'#ffffff'],[.72,'#d9e3e7'],[1,'#7185a0']])tone.addColorStop(pos,c);
 g.fillStyle=tone;g.fillRect(288,125,620,210);
 g.fillStyle='#122746';g.fillRect(285,257,614,32);g.fillRect(288,297,600,7);
 g.fillStyle='#faac29';g.fillRect(305,260,597,5);
 for(const x of [406,673]){
  g.fillStyle='#616879';g.fillRect(x-8,154,64,13);g.fillStyle='#171e2d';g.fillRect(x,155,51,7);
 }
 g.save();g.translate(625,0);g.scale(flip,1);g.textAlign='center';
 g.fillStyle='#142948';g.font='900 italic 86px sans-serif';g.fillText('POLICE',2,246,309);
 g.fillStyle='white';g.font='bold 20px sans-serif';g.fillText('CITY   PATROL',0,284);
 g.restore();g.fillStyle='#38425d';g.fillRect(599,134,4,190);
 g.restore();
 g.save();g.translate(220,197);g.scale(flip,1);
 g.font='italic bold 39px sans-serif';g.textAlign='center';g.fillStyle='#f5f6fa';g.fillText('911',0,0);
 g.restore();g.save();g.translate(flip===1?443:823,210);
 g.beginPath();for(let j=0;j<14;j++){
  const r=j%2?22:39,a=j*Math.PI/7;g.lineTo(r*Math.sin(a),-r*Math.cos(a));
 }
 g.closePath();g.fillStyle='#edb348';g.fill();g.lineWidth=4;g.strokeStyle='#795328';g.stroke();
 g.fillStyle='#163d62';g.beginPath();g.arc(0,0,15,0,7);g.fill();g.restore();
}
export function roadVehicle(type,police=0){
 const flip=police||1,wheels=[];
 const {length:l,width:w,height:h}=vehicleProfiles[type],{roof,belt,floor,sill,hubs,glass,door}=bodywork[type];
 const car=new T.Group(),canvas=document.createElement('canvas');
 const lo=roof[0][0],hi=roof.at(-1)[0],top=Math.min(...roof.map(r=>r[1])),bottom=sill+16;
 const X=x=>l*((x-lo)/(hi-lo)-.5),Y=y=>h*(floor-y)/(floor-top);
 canvas.width=1254;canvas.height=bottom-top;const g=canvas.getContext('2d');
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const body=material('#ffffff',.39,.06);body.map=tex;
 const rubber=material('#13151b',.78),dark=material('#273342',.26,.47);
 const paint=material({suv:'#152f54',sedan:'#772a2b',minivan:'#9b9fa3'}[type],.23,.65);
 if(police)paint.color.set('#162134');
 const lamp=material('#f2e7cc',.19);lamp.emissive.set('#fff4db');
 const frontRange=type==='sedan'?[604,872,48,332]:[674,946,456,783];
 const apertures=door&&!police?[door,frontRange]:[];
 const sidePanels=[];
 const coords=[...new Set([...roof.map(v=>v[0]),...apertures.flatMap(r=>r.slice(0,2)),...Array.from({length:80},(_,i)=>lo+(hi-lo)*i/79)])].sort((a,b)=>a-b);
 const sideUV=(x,y,z)=>[X(x),Y(y),z,x/1254,(y-top+Math.max(0,1-(y-top)/155)*4)/(bottom-top)];
 function wall(x){
  const ry=pathAt(roof,x),shoulder=Math.max(ry+5,belt);
  let sy=sill-21*Math.pow(Math.abs(X(x)*2/l),4);
  for(const [cx,cy,r] of hubs)if(Math.abs(x-cx)<r*1.10)sy=Math.min(sy,cy-Math.sqrt((r*1.1)**2-(x-cx)**2));
  const by=Math.min(shoulder,sy-5),taper=1-.085*Math.pow(Math.abs(X(x)*2/l),6);
  const z=taper*w*.5;
  return [[ry,z*.795],[ry+(by-ry)*.13,z*.855],[by,z*.975],[by+(sy-by)*.31,z],[sy,z*.97]];
 }
 for(const k of [-1,1]){
  const side=xs=>panels(car,xs.map(x=>wall(x).map(([y,z])=>sideUV(x,y,k*z))),body);
  if(k===1&&apertures.length){
   // Remove the original opaque side at a working door. Keep the roof,
   // pillars and floor in the depth buffer while a leg crosses the sill.
   let first=lo;
   for(const [a,b] of apertures){
    side(coords.filter(x=>x>=first&&x<=a));
    const strip=coords.filter(x=>x>=a&&x<=b);
    const full=side(strip),lower=panels(car,strip.map(x=>wall(x).slice(2).map(([y,z])=>sideUV(x,y,z))),body);
    lower.visible=false;
    sidePanels.push({full,lower});first=b;
   }
   side(coords.filter(x=>x>=first));
  }else side(coords);
  for(const [cx,cy,r] of hubs){
   const radius=Y(cy),z=k*(w/2-.053);
   const tyre=new T.Mesh(new T.CylinderGeometry(radius,radius,.184,40),rubber);
   tyre.position.set(X(cx),radius,z);tyre.rotation.x=Math.PI/2;car.add(tyre);
   const geo=new T.CircleGeometry(radius*.969,42),p=geo.attributes.position,uv=geo.attributes.uv;
   for(let i=0;i<p.count;i++)uv.setXY(i,(cx+p.getX(i)*r/radius)/1254,1-(cy-p.getY(i)*r/radius)/1254);
   const wheel=new T.Mesh(geo,material('#ffffff',.39,.12));
   wheel.position.set(X(cx),radius,z+k*.095);wheel.material.side=T.DoubleSide;car.add(wheel);
   if(!wheelMap){wheelMap=new T.Texture(atlas);wheelMap.colorSpace=T.SRGBColorSpace;wheelMap.needsUpdate=true}
   wheel.material.map=wheelMap;wheels.push(wheel);
   if(type==='suv'&&cy+r>=1253)for(let i=0;i<p.count;i++)uv.setY(i,1-(cy-Math.abs(p.getY(i))*r/radius)/1254);
  }
  function part(mat,x,y,z,a,b,c){
   const m=new T.Mesh(new T.BoxGeometry(a,b,c),mat);m.position.set(x,y,k*z);car.add(m);return m;
  }
  part(paint,X(839),Y(belt)+.054,w*.521,.147,.078,.128);
  part(dark,X(834),Y(belt)+.041,w*.517,.155,.043,.139);
  part(lamp,l*.483,Y(belt+67),w*.352,.047,.046,.33);
  if(type!=='sedan')part(dark,-.31,h+.015,w*.313,2.32,.035,.038);
 }
 const hood=coords.map(x=>{
  const [y,z]=wall(x)[0];
  return [[X(x),Y(y),-z,0,0],[X(x),Y(y)+.028,0,0,0],[X(x),Y(y),z,0,0]];
 });
 panels(car,hood,paint);
 const ends=[lo,hi];for(const x of ends){
  const ring=wall(x);
  panels(car,ring.map(([y,z])=>[sideUV(x,y,-z),sideUV(x,y,z)]),paint);
 }
 if(type==='suv'){
  const tail=material('#ffffff',.36,.08),map=new T.Texture(rear);
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;tail.map=map;
  const rows=[[0,895,.972],[.12,794,.978],[.53,414,.982],[.93,118,.79],[1,67,.72]];
  panels(car,rows.map(([u,v,a])=>[-1,0,1].map(k=>[-l*.505+.224*u**3,Y(sill)+(h-Y(sill))*u,k*w*.5*a,.5+.455*k*a,v/1254])),tail);
  // Enclose the hatch between the tailgate and the side contours.
  for(const k of [-1,1])panels(car,rows.map(([u,v,a])=>{
   const y=Y(sill)+(h-Y(sill))*u;
   return [[-l*.505+.224*u**3,y,k*w*.5*a,.5+.455*k*a,v/1254],[-l*.405,y,k*w*.46*a,.5+.444*k*a,v/1254]];
  }),paint);
 }
 const underbody=new T.Mesh(new T.BoxGeometry(l*.96,.099,w*.91),rubber);
 underbody.position.y=Y(sill);car.add(underbody);
 function port([a,b,c,d],slide){
  const pivot=new T.Group();car.add(pivot);
  const grid=[a,a+24,b-12,b].map(x=>[Math.max(pathAt(roof,x)+14,c),belt,belt+34,d].map(y=>sideUV(x,y,y<belt?-.095*flip:0)));
  for(const row of grid)for(const point of row)point[0]-=X(b);
  panels(pivot,grid,body);
  const cabin=new T.Mesh(new T.PlaneGeometry(X(b)-X(a),Y(c)-Y(d)),rubber);
  cabin.position.set((X(a)+X(b))*.5,(Y(c)+Y(d))*.5,flip*w*.51);cabin.rotation.y=flip<0?Math.PI:0;car.add(cabin);
  return (opening,live)=>{
   pivot.visible=opening>.02;cabin.visible=pivot.visible&&!live;
   pivot.position.set(X(b)-(slide?opening*1.23:0),0,flip*(w*.515+opening*.095));
   pivot.rotation.y=slide?0:flip*opening*1.12;
  };
 }
 const rearDoor=door&&port(door,type==='minivan');
 const frontDoor=door&&port(frontRange,false);
 let last='';
 function update({travel=0,live=false,inside=null,outside=null,hits=[],ms=Infinity,seed,night=false,opening=0,front=0,driver=false,rearSeat=false,level=1,shock=0,knock=0}={}){
  for(const wheel of wheels)wheel.rotation.z=-travel/wheel.position.y;
  if(door){
   rearDoor(opening,live);frontDoor(front,live);
   for(const [i,p] of sidePanels.entries()){
    p.full.visible=!live;p.lower.visible=live&&(i?front:opening)<=.02;
   }
  }
  const jump=Math.round(shock*5+knock*3),palm=Math.round(knock*8);
  const key=[inside,outside,seed,hits.filter(m=>m.hitMs<=ms).length,night,driver,rearSeat,level,jump,palm].join('/');if(key===last)return;last=key;
  lamp.emissiveIntensity=night?1.7:.35;
  g.save();g.translate(0,-top);g.drawImage(atlas,0,0,1254,1254);
  if(police)squadColors(g,top,flip);
  if(driver||rearSeat){
   g.save();poly(g,glass);g.clip();
   for(const [visible,x] of [[driver,type==='sedan'?732:780],[rearSeat,type==='sedan'?463:512]]){
    if(!visible)continue;
    const y=belt-47-jump*3;
    g.fillStyle='#101524d1';g.beginPath();g.ellipse(x-8,y+59,57,52,0,0,Math.PI*2);g.fill();
    g.beginPath();g.ellipse(x,y,28,34,-.14,0,Math.PI*2);g.fill();
    g.fillStyle='#967662aa';g.beginPath();g.ellipse(x+16,y+5,14,21,.09,0,Math.PI*2);g.fill();
   }
   g.restore();
  }
  if(inside||outside){
   g.save();
   if(inside){poly(g,glass);g.clip()}
   g.fillStyle=inside||outside;if(inside)g.globalAlpha=.75;
   for(const m of hits){
    if(m.hitMs>ms)break;
    if(!inside&&m.side<0)continue;
    const x=lo+(hi-lo)*(inside?.5+(m.x-VIEW.lane[0])/l:m.along);
    const y=floor-(floor-top)*(inside?m.y/h:m.height);
    const r=Math.min(48,m.w*(hi-lo)/l*1.55);
    g.save();g.translate(x,y);
    if(m.powder){
     const dust=g.createRadialGradient(0,0,0,0,0,r*1.8);
     dust.addColorStop(0,(inside||outside)+'ab');dust.addColorStop(1,(inside||outside)+'00');
     g.fillStyle=dust;g.fillRect(-2*r,-2*r,4*r,4*r);
    }else{
     g.beginPath();g.ellipse(0,0,r,r*.76,m.phi,0,Math.PI*2);g.fill();
     if(m.id%4===0)g.fillRect(0,0,r*.27,r*(1+m.phi*.58));
    }
    g.restore();
   }
   if(inside){
    g.globalAlpha=1;
    if(palm>0){
     // Fingers pressing against the inside of the glass as the car rocks.
     for(const [x,h,s] of [[type==='sedan'?480:535,1,1],[type==='sedan'?758:806,.78,-1]]){
      g.save();g.translate(x,belt+12-palm*11*h);g.rotate(s*.32);g.scale(s*h,h);
      g.fillStyle='#2c2730';g.beginPath();g.ellipse(0,0,20,26,0,0,Math.PI*2);g.fill();
      g.fillRect(-13,9,25,115);
      for(let j=-2;j<=2;j++){
       g.save();g.rotate(.24*j);g.beginPath();g.roundRect(j*5-4,-55+3*j*j,9,45,4);g.fill();g.restore();
      }
      g.restore();
     }
    }
    g.fillStyle='#bcdcff38';g.beginPath();g.moveTo(180,belt-200);g.lineTo(375,belt-200);g.lineTo(247,belt);g.lineTo(85,belt);g.fill();
    g.fillStyle='#101624';g.fillRect(type==='sedan'?578:655,belt-153,17,157);
    if(type==='minivan')g.fillRect(333,belt-144,12,155);
   }
   g.restore();
  }
  g.restore();tex.needsUpdate=true;
 }
 update();return {car,paint:update};
}
