// Fictional scene coordinates (metres). Both renderers use one immutable pose.
export const DOOR=Object.freeze({x:-3.55,z:6.48,eye:1.67,depth:.10});
export const CAM = Object.freeze({
  from:Object.freeze([DOOR.x,DOOR.eye,DOOR.z-DOOR.depth/2-.03]),
  aim:Object.freeze([DOOR.x,-1.36,-4.25]),
  aspect:1,
  fov:91,
  zoomFov:68,
  id:'CAM 01',
  label:'玄関の覗き穴',
});
export const PORCH=Object.freeze({x:DOOR.x,deckStart:4.13,stepOne:3.55,stepTwo:3.84,deckHeight:.21,laneHalf:.88});
export function porchFloor(x,z){
 if(z>=PORCH.deckStart&&z<=6.95&&x>=-7.1&&x<=-.1)return PORCH.deckHeight;
 if(Math.abs(x-PORCH.x)<PORCH.laneHalf&&z<PORCH.deckStart&&z>=PORCH.stepOne)return z>=PORCH.stepTwo?.145:.085;
 return .047;
}
// Shared with the driveway render, gait planner and splash field.
export const OWN_CAR=Object.freeze([DOOR.x-2.83,.03,1.98]);
export const ENTRY=Object.freeze({left:DOOR.x-1.05,right:DOOR.x+1.77,front:4.39,wallEnd:1.73,top:2.89});
export const entryArch=Array.from({length:31},(_,i)=>{
 const u=i/30;return [ENTRY.left+(ENTRY.right-ENTRY.left)*u,2.31+.24*Math.sin(Math.PI*u),ENTRY.front];
});
export const VIEW = Object.freeze({
  package:Object.freeze([DOOR.x-.04,.34,4.58]),
  threshold:Object.freeze([DOOR.x,.20,4.02]),
  court:Object.freeze([DOOR.x+.75,.03,1]),
  curb:Object.freeze([-.92,.03,-1.65]),
  lane:Object.freeze([-1.95,.6,-3.35]),
});
const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const norm=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const fwd=norm(minus(CAM.aim,CAM.from)),right=norm(cross(fwd,[0,1,0])),up=cross(right,fwd);
export function cameraBasis(){return {fwd:[...fwd],right:[...right],up:[...up]}}
// The lens is mounted left or right of the door for each porch.
export const lensOffsets=[0,-.124,.169,-.191,.222,-.156,.131];
let mount=0;
export function selectLens(location){
 mount=lensOffsets[location]??0;
 return [CAM.from[0]+mount,CAM.from[1],CAM.from[2]];
}
export function project(p,zoom=false,shift=mount){
 const d=minus(p,[CAM.from[0]+shift,CAM.from[1],CAM.from[2]]),depth=dot(d,fwd),k=Math.tan((zoom?CAM.zoomFov:CAM.fov)*Math.PI/360);
 if(depth<=.05)return null;
 return {x:.5+dot(d,right)/(2*depth*k*CAM.aspect),y:.5-dot(d,up)/(2*depth*k),depth};
}
// Match PerspectiveCamera.setViewOffset before clipping to the canvas.
// The background is calibrated to the wide lens. Projected geometry and
// paint already include the lens, so their additional magnification is 1.
export function canvasView(g,side,view,lens=1){
 const {scale=1,dx=0,dy=0}=view??{};
 const k=scale*lens;
 g.setTransform(k,0,0,k,side*(.5+dx-.5*k),side*(.5+dy-.5*k));
}
export function actorPosition(a,i=0){
 const t=a.local,base=Math.max(0,a.ratio);let x=DOOR.x-.04,z=4.3;
 if(a.stage==='approach'||a.stage==='inspect'){const f=Math.min(1,t/1.6);x=DOOR.x-.04+(.7+i)*Math.sin(f*Math.PI);z=-.8+(5.08-i*.24)*f;}
 else if(a.inCar){x=VIEW.lane[0]+(a.enclosed?Math.max(0,a.ratio-.965)*10:0);z=-3.15;}

 else{
  const vehicle=a.id==='duo'||a.id==='car_team'||a.id==='boss';
  const lane=[-.55,1.0,-1.30,.36,1.44][a.route??0];
  x=DOOR.x-.04+base*(vehicle?4.4:lane)+i*.5;z=4.17-base*7.05+i*.27;
  if(!vehicle)x+=.68*Math.sin(base*Math.PI)*(lane<0?-1:1);
 }
 return {x,z};
}

export const parcelAt=()=>[...VIEW.package];
