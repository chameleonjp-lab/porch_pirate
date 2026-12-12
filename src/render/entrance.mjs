import * as T from '../../vendor/three/three.module.min.js';
import {DOOR} from './doorcam.mjs';

// Keep the centre clear for the delivery, the two visitors and the pit.
// The physical returns of the porch, including the rail posts, are drawn
// in the same depth buffer as the cast and the parcel.
export function entrance(which){
 const group=new T.Group(),mats=new Map();
 if(!which)return group;
 const shape=new T.BoxGeometry(1,1,1);
 function part(color,x,y,z,w,h,d,geo=shape){
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.79}));
  const m=new T.Mesh(geo,mats.get(color));
  m.position.set(DOOR.x+x,.21+y,z);m.scale.set(w,h,d);group.add(m);return m;
 }
 const pale=0xf0e6ce,iron=0x233035,brass=0xc89654,cedar=0x754534;
 const snow=which===5;
 function rail(side,x,z,length,wood,cap,style){
  const end=z+length;
  for(const zz of [z,end]){
   part(wood,side*x,.365,zz,.111,.73,.111);
   part(cap,side*x,.747,zz,.155,.046,.155);
   part(wood,side*x,.076,zz,.149,.152,.149);
   part(cap,side*x,.665,zz,.125,.044,.125);
  }
  part(wood,x*side,.129,z+length/2,.061,.061,length);
  part(cap,x*side,.692,z+length/2,.084,.067,length);
  if(snow)part(0xfcffff,x*side,.747,z+length/2,.105,.044,length+.085);
  if(style==='beach'){
   for(const d of [-1,1]){
    const beam=part(wood,x*side+.022*d,.41,z+length/2,.043,.061,Math.hypot(.46,length-.12));
    beam.rotation.x=d*Math.atan2(.46,length-.12);
   }
  }else if(style==='slats'){
   for(let i=0;i<3;i++)part(wood,side*x,.255+i*.139,z+length/2,.037,.094,length-.11);
  }else{
   for(let j=1;j<7;j++){
    const zz=z+length*j/7;
    part(wood,side*x,.391,zz,.029,.527,.029);
    if(style==='iron'){
     part(cap,side*x,.402,zz,.049,.049,.049).rotation.x=Math.PI/4;
    }
   }
  }
 }
 function wall(side,x,length,color,top){
  const z=4.18+length/2;
  part(color,side*x,.221,z,.305,.442,length);
  part(top,side*x,.47,z,.356,.059,length+.053);
  part(top,side*x,.072,z,.334,.144,length+.073);
  const a=side*x;
  part(color,a,.309,4.29,.378,.619,.376);
  part(top,a,.626,4.29,.424,.062,.416);
  const base=.662;
  part(iron,a,base+.018,4.29,.21,.036,.21);
  part(0xffcc78,a,base+.148,4.29,.159,.249,.159).material.emissive.set(0x87531a);
  for(const i of [-1,1])for(const j of [-1,1])part(iron,a+i*.085,base+.15,4.29+j*.085,.014,.272,.014);
  part(iron,a,base+.318,4.29,.197,.111,.197,new T.CylinderGeometry(.19,.83,1,4)).rotation.y=.785;
 }
 if(which===1){rail(-1,1.38,4.24,1.13,pale,0x6b999b,'beach');rail(1,1.41,4.21,.86,pale,0x6b999b,'beach')}
 if(which===2){rail(1,1.23,4.24,1.39,cedar,0xb07a4a,'slats');rail(-1,1.54,4.26,.68,cedar,0xb07a4a,'slats')}
 if(which===3){wall(-1,1.41,1.31,0x8c8071,0x4a4746);rail(1,1.47,4.19,.97,0x762e21,0x352824,'posts')}
 if(which===4){wall(1,1.34,1.29,0xcf9264,0xb4744f);wall(-1,1.53,.83,0xd5a175,0xb9784f)}
 if(which===5){rail(-1,1.22,4.18,1.29,0x344251,pale,'posts');rail(1,1.34,4.17,1.1,0x344251,pale,'posts')}
 if(which===6){rail(-1,1.46,4.21,1.34,iron,brass,'iron');wall(1,1.47,.88,0xe0d7c7,0x988d7b)}
 return group;
}
