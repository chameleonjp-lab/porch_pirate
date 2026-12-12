import {smooth,lerp} from '../animation/stride.mjs';

// The closed roof leaves one way out for loose material. First funnel it
// through the rear door, then let it spread on the near side of the car.
export function throughDoor(point,door,age){
 const reach=smooth(age/.23),free=smooth((age-.23)/.30);
 const dx=point.x-door.x;
 point.x=lerp(door.x+.23*Math.tanh(dx),point.x,free);
 point.y=lerp(Math.max(.57,Math.min(1.22,point.y)),point.y,free);
 point.z=lerp(door.z-.61+.69*reach,door.z+.08+Math.abs(point.z-door.z)*.78,free);
 return point;
}
