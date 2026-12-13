// Build-only. Run makeSheets() on the local project origin, with WebGL2.
// Each tile is a real 3D pose, seen from the door through its own sub-frustum.
// The phone only has to composite the projected poses, not skin 20 rigs.
import * as T from '../vendor/three/three.module.min.js';
import {loadElevatorBody} from '../src/render/elevator-rig.mjs';
import {dress} from '../src/render/wardrobe.mjs';
import {parcelModel} from '../src/render/props.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {CAM,VIEW,project} from '../src/render/doorcam.mjs';
import {cast,formation,smooth,sheetFrames,firstTurn,fps,route,framing} from '../src/game/ending.mjs';

const columns=5;
const lerp=(a,b,u)=>a+(b-a)*u;
function gait(phase){
 // The planted shoe travels backwards relative to the hips at ground
 // speed. The heel folds up, the knee drives through and the shoe drops.
 const keys=[[0,.37,.08,-.16],[.13,0,.078,0],[.26,-.37,.112,.44],
  [.42,-.66,.42,1.22],[.59,-.39,.61,1.3],[.74,.12,.49,.63],
  [.90,.48,.24,-.02],[1,.37,.08,-.16]];
 const j=keys.findIndex(([time])=>time>phase),a=keys[j-1],b=keys[j];
 const u=(phase-a[0])/(b[0]-a[0]);
 return [1,2,3].map(k=>lerp(a[k],b[k],u));
}
function pose(i,frame,path){
 const p=samplePose({id:'runner',local:1.3,route:0},0,{empty:true});
 const {row,side}=formation[i],time=(frame-firstTurn)/fps;
 const pivot=smooth((time+.035)/.32),rise=smooth(time/.34),running=smooth((time-.13)/.32);
 const point=frame<firstTurn?[0,.26,.58,.83,1,.975][frame]:1-smooth((time+.045)/.18);
 const yaw=lerp(path.startYaw,path.yaw,pivot);
 const angle=path.travel*Math.PI*2/2.84;
 const step=(path.travel/2.84+(i%2?.5:0))%1;
 const drive=Math.cos(2*Math.PI*(step-.13)),lean=lerp([.012,.14,.26][row]+point*.084,.233,rise);
 const bend=[0,.174,.422][row];
 const height=lerp(.946-bend-(row===2?.006:.024)*point,.847-.046*Math.cos(2*angle-1.6),rise);
 const twist=lerp(-.09*point,.23*drive,running);
 const head=lerp(path.startYaw,path.yaw,smooth(time/.215));
 const pos=(x,y,z)=>[x*Math.cos(yaw)+z*Math.sin(yaw),y,z*Math.cos(yaw)-x*Math.sin(yaw)];
 Object.assign(p,{yaw,look:[Math.sin(head),lerp(.02+bend*.26,.035,rise),Math.cos(head)],
  hips:pos(0,height,0),shoulder:pos(0,height+.47,lean),
  hipTurn:-.11*drive*running,twist,weight:0,beats:drive*running,
  handGrips:[0,0],gestures:[point,0],shield:0,point,crouch:0,
  expression:{anger:.38+.6*point,open:[0,.15,.32,.58,.97,.23][frame]??.31,blink:0},
  support:[],feet:[],footYaw:[],footPitch:[],hands:[]});
 for(const k of [-1,1]){
  const phi=(step+(k>0?.5:0))%1;
  const [stride,lift,pitch]=gait(phi);
  const push=Math.sin(Math.PI*pivot)*(k===side?.16:.035);
  // The back foot of the kneeling row rests on its toe.
  const kneel=row===2&&k===-1?1-rise:0;
  const ankle=lerp(.079,lift,running)+push+.097*kneel;
  const reach=lerp([.025,.082,.218][row]*k,stride,running)-.17*kneel;
  const spread=lerp([.17,.204,.237][row],.104,running)-.061*kneel;
  p.feet.push(pos(k*spread,ankle,reach));
  p.support.push(1-smooth((ankle-.09)/.085));
  p.footPitch.push(pitch*running+1.13*kneel);
  p.footYaw.push(yaw+k*lerp([.09,.24,.39][row],.035,running)-k*.34*kneel);
  const swing=k*drive;
  const arm=[k*(.244-.08*swing),height+.234+.221*swing,.299+.32*swing];
  const rest=[k*(.287+.045*bend),height-.106+.44*bend,.066+.68*bend];
  const target=k<0?[-.168,height+.617+.21*bend,lean+.666]:[.316,height+.008+.22*bend,.184+.42*bend];
  const hand=rest.map((v,j)=>lerp(lerp(v,target[j],point),arm[j],running));
  hand[2]+=.16*Math.sin(Math.PI*point);
  p.hands.push(pos(...hand));
 }
 return p;
}
// Keep one transparent texel around each pose. Store the original offsets
// so trimming never moves the projected joints or the contact shadow.
function pack(sheet,w,h,count){
 const data=sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height).data;
 const boxes=[];
 for(let f=0;f<count;f++){
  const ox=f%columns*w,oy=Math.floor(f/columns)*h;
  let l=w,t=h,r=-1,b=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(data[4*((oy+y)*sheet.width+ox+x)+3]<3)continue;
   l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
  }
  if(r<l)throw Error('Missing pose '+f);
  boxes.push({f,l,t,width:r-l+1,height:b-t+1,ox,oy});
 }
 boxes.sort((a,b)=>b.height-a.height);
 let best;
 for(let width=w*2;width<=w*6;width+=12){
  const rects=[];
  let x=1,y=1,row=0;
  for(const box of boxes){
   if(x+box.width>=width){y+=row+2;x=1;row=0}
   rects[box.f]=[x,y,box.width,box.height,box.l,box.t];
   x+=box.width+2;row=Math.max(row,box.height);
  }
  const height=y+row+1;
  if(!best||width*height<best.width*best.height)best={width,height,rects};
 }
 const output=document.createElement('canvas');
 output.width=best.width;output.height=best.height;
 const g=output.getContext('2d');
 for(const box of boxes){
  const [x,y,dw,dh,l,t]=best.rects[box.f];
  g.drawImage(sheet,box.ox+l,box.oy+t,dw,dh,x,y,dw,dh);
 }
 return {frames:{w,h,...best},webp:output.toDataURL('image/webp',.87)};
}

export async function makeSheets(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),key=new T.DirectionalLight(0xffecd4,2.5),rim=new T.DirectionalLight(0xfff8e9,2);
 key.position.set(-2.15,6,1.5);rim.position.set(2,3,-4);
 key.castShadow=true;key.shadow.mapSize.set(512,512);
 Object.assign(key.shadow.camera,{left:-1.7,right:1.7,top:1.7,bottom:-1.7,near:.1,far:12});
 key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.005;key.shadow.bias=-.00035;
 const floor=new T.Mesh(new T.PlaneGeometry(7,7),new T.ShadowMaterial({opacity:.34,color:0x0a0c19}));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
 scene.add(key,key.target,rim,floor,new T.HemisphereLight(0xe5f3ff,0xe7d4ab,1.73));
 const camera=new T.PerspectiveCamera(CAM.fov,1,.06,60);
 const source=await loadElevatorBody();
 const sheet=document.createElement('canvas'),g=sheet.getContext('2d');
 // Anchor soft contact shadows to the projected sole and, for kneeling
 // people, the grounded knee. The directional shadow is rendered in 3D.
 function contact(rig,rect,w,h){
  for(const side of ['r','l'])for(const joint of ['Foot','Shin']){
   const bone=rig.bone[joint+'_'+side],at=bone.getWorldPosition(new T.Vector3());
   const foot=joint==='Foot',weight=1-smooth((at.y-.095)/.18);
   if(!weight)continue;
   if(foot)at.add(new T.Vector3(0,0,.052).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion())));
   at.y=0;at.project(camera);
   const scale=w*rect.unit/rect.w;
   g.save();g.translate((.5+.5*at.x)*w,(.5-.5*at.y)*h);
   g.scale(scale*(foot?.188:.178),scale*(foot?.087:.081));
   const shadow=g.createRadialGradient(0,0,0,0,0,1);
   shadow.addColorStop(0,'#120b0df0');shadow.addColorStop(.48,'#100b1180');shadow.addColorStop(1,'#0a081a00');
   g.globalAlpha=weight;g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
  }
 }
 function actor(i){
  const rig=dress(source,cast[i],0,cast[i]);scene.add(rig.root);
  const h=[144,176,208][formation[i].row],w=h*7/8,n=sheetFrames(i);
  renderer.setSize(w*2,h*2);
  sheet.width=w*columns;sheet.height=h*Math.ceil(n/columns);
  g.imageSmoothingQuality='high';
  for(let f=0;f<n;f++){
   const path=route(i,(f-firstTurn)/fps),rect=framing(path);
   const origin=new T.Vector3(path.x,path.ground,path.z);
   camera.position.fromArray(CAM.from).sub(origin);
   camera.lookAt(new T.Vector3(...CAM.aim).sub(origin));
   camera.setViewOffset(1000,1000,rect.left,rect.top,rect.w,rect.h);
   rig.pose(pose(i,f,path));renderer.render(scene,camera);
   g.save();g.translate((f%columns)*w,Math.floor(f/columns)*h);
   g.beginPath();g.rect(0,0,w,h);g.clip();
   contact(rig,rect,w,h);g.drawImage(renderer.domElement,0,0,w,h);
   g.restore();
  }
  rig.dispose();
  return pack(sheet,w,h,n);
 }
 function box(){
  const model=parcelModel();scene.add(model.root);
  camera.clearViewOffset();
  camera.position.fromArray(CAM.from).sub(new T.Vector3(...VIEW.package));
  camera.lookAt(new T.Vector3(...CAM.aim).sub(new T.Vector3(...VIEW.package)));
  const {x,y}=project(VIEW.package,false,0);
  camera.setViewOffset(1000,1000,x*1000-86,y*1000-86,172,172);
  renderer.setSize(420,420);
  floor.position.y=-.13;
  model.update({center:[0,0,0],yaw:0},0);renderer.render(scene,camera);
  scene.remove(model.root);floor.position.y=0;
  return renderer.domElement.toDataURL('image/webp',.94);
 }
 return {cast,actor,box};
}
