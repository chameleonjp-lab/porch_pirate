import {TYPES,onMotorbike} from '../game/cast.mjs';
import {smooth,sat} from './stride.mjs';
import {porchFloor} from '../render/doorcam.mjs';

// Both riders follow the wheel path. The two joins have the same stop point,
// bearing and zero velocity. The rider steps off on the house side.
function curve(nodes,u){
 const v=1-u;
 const [x,z]=[0,1].map(i=>v**3*nodes[0][i]+3*v*v*u*nodes[1][i]+3*v*u*u*nodes[2][i]+u**3*nodes[3][i]);
 const [dx,dz]=[0,1].map(i=>v*v*(nodes[1][i]-nodes[0][i])+2*v*u*(nodes[2][i]-nodes[1][i])+u*u*(nodes[3][i]-nodes[2][i]));
 return {x,z,yaw:Math.atan2(dx,dz)};
}
export function ride(a,park){
 const t=a.local,[x,,z]=park,go=6.45,motor=onMotorbike(a.id),end=TYPES[a.id].dur;
 const u=sat(a.id==='cruiser'?(t+1.52)/3.2:t/1.68),v=sat((t-go)/(end-go));
 const into=u<=.7?u/.85:1-(1-u)**2/.51;
 const out=v<.24?v*v/(.48*.88):(v-.12)/.88;
 const cruiser=a.id==='cruiser';
 const board=cruiser&&t<go?curve([[x+9.47,-3.1],[x+4.07,-3.1],[x+3.12,z],[x,z]],into):
    t<go?curve([[x+2.64,-.64],[x+1.97,1.63],[x+1.53,z],[x,z]],into):
    curve([[x,z],[x-1.13,z],[x-1.28,1.01],[x-.45,-3.21]],out);
 const speed=Math.hypot(.83,4.22)*3/((end-go)*.88);
 // A continuous wheel path from the driveway into the near lane.
 if(t>go&&out>.82){
  const turn=curve([[x,z],[x-1.13,z],[x-1.28,1.01],[x-.45,-3.21]],.82);
  // Turn into either lane without reversing the vehicle mesh or text.
  const sign=[0,2].includes(a.route)?-1:1;
  const radius=sign<0?1.53:1.96,travel=(out-.82)*10.3+Math.max(0,t-end)*speed;
  const total=radius*(Math.PI/2+sign*(turn.yaw-Math.PI));
  const arc=Math.min(travel,total);
  board.yaw=turn.yaw-sign*arc/radius;
  board.x=turn.x+sign*(radius*(Math.cos(board.yaw)-Math.cos(turn.yaw))+travel-arc);
  board.z=turn.z+sign*radius*(Math.sin(turn.yaw)-Math.sin(board.yaw));
  board.lean=-sign*.18*Math.sin(Math.PI*arc/total);
 }
 if(motor){
  board.motor=true;
  const route=cruiser?10.98:4.08;
  board.travel=t<go?route*into:route+5.57*out+Math.max(0,t-end)*speed;
  if(cruiser&&t<go){
   board.lean=.114*Math.sin(2*Math.PI*into)-.068*smooth((t-1.67)/.5)*(1-smooth((t-5.91)/.5));
   board.dip=.034*Math.sin(Math.PI*smooth((t-1.19)/.53));
   board.steerAngle=.153*Math.sin(2*Math.PI*into);
  }
 }
 board.floor=porchFloor(board.x,board.z);
 const dismount=smooth((t-1.60)/.54),mount=smooth((t-5.84)/.61);
 const steer=1-dismount+mount;
 const push=Math.sin(t*7.05)*.5+.5;
 const kick=motor?0:(1-smooth((t-1.03)/.47)+smooth((t-go)/.4))*(1-smooth((t-go-1.47)/.37));
 const load=smooth((t-5.69)/.63);
 return {board,steer,kick,push,load};
}
