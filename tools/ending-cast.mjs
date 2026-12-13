// Build only. Call makeSheets() in a WebGL browser on the local project
// origin. Each returned WebP is one rig, 16 poses, 4 x 4. No runtime GL work.
import * as T from '../vendor/three/three.module.min.js';
import {loadElevatorBody} from '../src/render/elevator-rig.mjs';
import {dress} from '../src/render/wardrobe.mjs';
import {parcelModel} from '../src/render/props.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {cast,exitAngle} from '../src/game/ending.mjs';

function pose(i,frame){
 const p=samplePose({id:'runner',local:1.3,route:0},0,{empty:true});
 const running=frame>=6,step=(frame-6)*Math.PI/5;
 const stride=Math.cos(step),swing=Math.sin(step);
 const point=[0,.38,.77,1,.96,.47][frame]??0;
 const turn=exitAngle(i);
 const yaw=running?turn:frame===5?turn*.43:(i%3-1)*.045;
 const pos=(x,y,z)=>[x*Math.cos(yaw)+z*Math.sin(yaw),y,z*Math.cos(yaw)-x*Math.sin(yaw)];
 const side=Math.sin(1.8*i),lift=running?.069*swing*swing:0;
 const height=running?.856+lift:.947-.043*point;
 const lean=running?.23:.023+.134*point;
 const twist=running?.25*stride:-.13*point;
 const gaze=frame===5?turn*.85:yaw;
 Object.assign(p,{yaw,look:[Math.sin(gaze),.026+.068*point,Math.cos(gaze)],
  hips:pos(0,height,0),shoulder:pos(.01*side,height+.48,lean),
  hipTurn:running?-.14*stride:0,twist,weight:0,beats:running?stride:0,
  handGrips:[0,0],gestures:[point,0],shield:0,point,crouch:0,
  expression:{anger:.35+.62*point,open:[0,.11,.35,.96,.24,.48][frame]??.38,blink:0},
  support:[1,1],feet:[],footYaw:[],footPitch:[],hands:[]});
 for(const k of [-1,1]){
  const back=Math.max(0,-swing*k),forward=Math.max(0,swing*k);
  p.feet.push(running?pos(k*.106,.078+.38*back+.104*forward,.418*stride*k-.155*back):
   pos(k*(.156+.018*side),.076,.05*k*side));
  p.footPitch.push(running?.96*back+.21*forward-.19*stride*k:0);
  p.footYaw.push(yaw+.105*k);
  const drive=-stride*k;
  if(running)p.hands.push(pos(k*(.246-.092*drive),height+.22+.226*drive,.31+.31*drive));
  else if(k===-1)p.hands.push(pos(-.297+.128*point,height-.1+.682*point,.085+.746*point+.23*Math.sin(Math.PI*point)));
  else p.hands.push(pos(.303+.024*side,height-.08+.146*point,.085+.145*point));
 }
 return p;
}

export async function makeSheets(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),key=new T.DirectionalLight(0xffedd5,2.75),rim=new T.DirectionalLight(0xfffff3,3);
 key.position.set(-4,5,4);rim.position.set(2,3,-4);
 scene.add(key,rim,new T.HemisphereLight(0xf4fbff,0xeadaa9,1.72));
 const camera=new T.OrthographicCamera(-.88,.88,1.1,-1.1,.1,20);
 camera.position.set(0,1.32,5);camera.lookAt(0,.946,0);
 const source=await loadElevatorBody();
 const sheet=document.createElement('canvas'),g=sheet.getContext('2d');
 const w=160,h=200;
 renderer.setSize(w*2,h*2);
 sheet.width=w*4;sheet.height=h*4;g.imageSmoothingQuality='high';
 function actor(i){
  const rig=dress(source,cast[i],0,cast[i]);scene.add(rig.root);
  g.clearRect(0,0,w*4,h*4);
  for(let f=0;f<16;f++){
   rig.pose(pose(i,f));renderer.render(scene,camera);
   g.drawImage(renderer.domElement,(f%4)*w,(f>>2)*h,w,h);
  }
  scene.remove(rig.root);rig.dispose();
  return sheet.toDataURL('image/webp',.89);
 }
 function box(){
  const model=parcelModel();
  scene.add(model.root);
  const camera=new T.OrthographicCamera(-.25,.25,.25,-.25,.1,20);
  renderer.setSize(500,500);
  camera.position.set(0,2.88,4);camera.lookAt(0,0,0);
  Object.assign(camera,{left:-.25,right:.25,top:.25,bottom:-.25});
  camera.updateProjectionMatrix();
  model.update({center:[0,0,0],yaw:-.11},0);
  renderer.render(scene,camera);
  scene.remove(model.root);
  const result=renderer.domElement.toDataURL('image/webp',.94);
  renderer.setSize(w*2,h*2);return result;
 }
 return {cast,actor,box};
}
