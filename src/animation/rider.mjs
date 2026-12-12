import {TYPES} from '../game/cast.mjs';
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
 const t=a.local,[x,,z]=park,go=6.45,motor=a.id==='motorbike',end=TYPES[a.id].dur;
 const u=sat(t/1.68),v=sat((t-go)/(end-go));
 const into=u<=.7?u/.85:1-(1-u)**2/.51;
 const out=v<.24?v*v/(.48*.88):(v-.12)/.88;
 const board=t<go?curve([[x+2.64,-.64],[x+1.97,1.63],[x+1.53,z],[x,z]],into):
    curve([[x,z],[x-1.13,z],[x-1.28,1.01],[x-.45,-3.21]],out);
 const speed=Math.hypot(.83,4.22)*3/((end-go)*.88);
 if(t>end){board.x+=(t-end)*Math.sin(board.yaw)*speed;board.z+=(t-end)*Math.cos(board.yaw)*speed}
 if(motor){
  board.motor=true;
  board.travel=t<go?4.08*into:4.08+5.57*out+Math.max(0,t-end)*speed;
 }
 board.floor=porchFloor(board.x,board.z);
 const dismount=smooth((t-1.60)/.54),mount=smooth((t-5.84)/.61);
 const steer=1-dismount+mount;
 const push=Math.sin(t*7.05)*.5+.5;
 const kick=motor?0:(1-smooth((t-1.03)/.47)+smooth((t-go)/.4))*(1-smooth((t-go-1.47)/.37));
 const load=smooth((t-5.69)/.63);
 return {board,steer,kick,push,load};
}
