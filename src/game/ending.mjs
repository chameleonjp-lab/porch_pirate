// Back row first. Include both getaway drivers.
export const lineup=[
 ['cruiser','wrap','dj','rally','impostor','scout','partner','motorbike'],
 ['retro','scooter','boss','courier','car_team','ranger','duo'],
 ['varsity','runner','sprinter','cautious','beret']
];
export const cast=lineup.flat();
export const cue={light:5,assembled:6.4,point:8.4,run:12.4,burst:15.25,gather:16.8,clear:19.4};
export const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function exitAngle(i){
 const row=i<8?0:i<15?1:2;
 const index=i-[0,8,15][row],mid=(lineup[row].length-1)/2;
 return (index<mid?-1:1)*([2.31,1.68,.92][row]+.16*Math.sin(i*2.35));
}
