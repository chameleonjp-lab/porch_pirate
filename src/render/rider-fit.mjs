import * as T from '../../vendor/three/three.module.min.js';

// The gameplay pose is in a level, yaw-aligned frame. Apply the vehicle's
// pitch and roll about the wheel contact point only to the rendered model.
// Weight goes to zero as the rider steps off. Never modify the scored pose.
export function leanWithVehicle(root,board,weight){
 if(!board||!weight||!board.lean&&!board.dip)return;
 const yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),board.yaw);
 const rotation=new T.Quaternion().setFromEuler(new T.Euler(
  (board.dip||0)*weight,board.yaw,(board.lean||0)*weight,'YXZ'
 )).multiply(yaw.invert());
 const pivot=new T.Vector3(board.x,board.floor,board.z);
 root.position.sub(pivot).applyQuaternion(rotation).add(pivot);
 root.quaternion.premultiply(rotation);
 root.updateMatrixWorld(true);
}
