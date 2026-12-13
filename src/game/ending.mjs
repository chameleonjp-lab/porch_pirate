import {CAM,porchFloor,project} from '../render/doorcam.mjs';

// Back row first. Include both getaway drivers.
export const lineup=[
 ['cruiser','wrap','dj','rally','impostor','scout','partner','motorbike'],
 ['retro','scooter','boss','courier','car_team','ranger','duo'],
 ['varsity','runner','sprinter','cautious','beret']
];
export const cast=lineup.flat();
export const cue={light:5,assembled:6.4,point:8.4,run:12.4,push:14.05,burst:15.25,gather:16.8,clear:19.4};
export const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const fps=24,firstTurn=6;

// Metres from the lens, across the lawn and towards the road. The rows
// interleave and the closest people crouch, as in a large group photo.
const lanes=[
 {depth:5.65,spacing:.96,speed:5.85,away:3.95,bend:.175},
 {depth:4.26,spacing:.72,speed:4.95,away:1.56,bend:.28},
 {depth:3.09,spacing:.815,speed:4.22,away:.51,bend:.31}
];
export const formation=lineup.flatMap((row,r)=>row.map((name,col)=>{
 const lane=lanes[r],place=col-(row.length-1)/2;
 const side=place<0?-1:1;
 const order=Math.floor(row.length/2-Math.abs(place));
 const speed=lane.speed+.12*Math.abs(place);
 return {name,row:r,x:place*lane.spacing,side,speed,delay:.052*order,
  depth:lane.depth,away:lane.away+.044*Math.abs(place),bend:lane.bend};
}));

// A short turn, acceleration from rest, then a curved path away from the
// porch. Each lane separates from its neighbour as it approaches the street.
export function route(i,seconds){
 const lane=formation[i],t=Math.max(0,seconds-.18),ramp=.49;
 const travel=lane.speed*(t<ramp?t*t/(2*ramp):t-ramp/2);
 const slope=lane.away*lane.bend*Math.exp(-lane.bend*travel);
 const lateral=lane.x+lane.side*travel;
 const depth=lane.depth+lane.away*(1-Math.exp(-lane.bend*travel));
 const z=CAM.from[2]-depth,x=CAM.from[0]+lateral;
 const ground=porchFloor(x,z);
 return {x,z,ground,depth,travel,yaw:Math.atan2(lane.side,-slope),
  startYaw:Math.atan2(-lane.x,lane.depth),speed:lane.speed*Math.min(1,t/ramp)};
}

// World coordinates and the original lens determine both size and contact.
// This exact rectangle also selects the sub-frustum in the offline 3D render.
// The group is centered on each site's lens. The carton stays on the doorstep.
export function framing(path){
 const {x,z,ground}=path;
 const foot=project([x,ground,z],false,0);
 const center=1000*project([x,ground+.95,z],false,0).x;
 const unit=1000*project([x+1,ground+.95,z],false,0).x-center;
 const h=2.4*unit,w=h*7/8;
 return {x:center,feet:foot.y*1000,left:center-w/2,top:foot.y*1000-2.06*unit,w,h,unit};
}
export function onCamera(rect){
 return rect.left<1000&&rect.left+rect.w>0;
}
export function sheetFrames(i){
 let n=0;
 while(n<Math.ceil((cue.burst-cue.run)*fps)&&onCamera(framing(route(i,n/fps))))n++;
 return firstTurn+n;
}
export function performer(i,time){
 const elapsed=time-cue.run-formation[i].delay;
 let frame=0;
 if(elapsed>=0)frame=firstTurn+Math.round(elapsed*fps);
 else if(time>=cue.point){
  const t=time-cue.point;
  frame=t<.055?1:t<.11?2:t<.17?3:Math.sin(t*29+i*.71)>.04?4:5;
 }
 // The same instant drives the bones, contact shadow and ground position.
 // Sliding the whole sprite between poses would drag the planted shoe.
 const path=route(i,(frame-firstTurn)/fps);
 return {...framing(path),frame,path};
}

// Drive the crop, lens and splash origin from the same camera move.
const pushIn=time=>smooth((time-cue.push)/(cue.burst-cue.push));
export const filmZoom=(time,reduced=false)=>reduced?1.24:1.24+.22*pushIn(time);
export function filmFocus(time,reduced=false){
 if(reduced)return .522;
 const box=.067*pushIn(time);
 const rise=smooth((time-cue.gather)/(cue.clear-cue.gather));
 return (.54+box)*(1-rise)+.47*rise;
}
