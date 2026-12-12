import {insidePit} from './excavation.mjs';
import {CAM,project} from './doorcam.mjs';
import {flightPoint} from '../game/paint-contact.mjs';
const step=t=>Math.max(0,Math.min(1,t));
const tint=(color,amount)=>'#'+[1,3,5].map(n=>{
 const v=parseInt(color.slice(n,n+2),16);
 return Math.round(amount>0?v+(255-v)*amount:v*(1+amount)).toString(16).padStart(2,'0');
}).join('');
export function createColorPop(root){
 const c=document.createElement('canvas');c.width=c.height=1152;c.setAttribute('aria-hidden','true');root.append(c);
 const g=c.getContext('2d'),W=c.width;
 let visible=false;
 function clear(){if(visible&&g)g.clearRect(0,0,W,W);visible=false}
 // Use the same clock as the reaction, including when paused or previewing.
 // Droplets stop at their first contact; their stains are drawn on that surface.
 function draw(spray,t,zoom,hue,reduced=false,travel=0){
  clear();if(!spray||!g||t<0||t>2.4)return;
  const powder=spray.kit===1,pop=spray.kit===2,pit=spray.kit===4;
  if(spray.inside&&!spray.openTop&&!pop)return;
  visible=true;
  const shades=[-.28,-.08,.05,.23,.45].map(x=>tint(hue,x));
  const focal=W/(zoom?1.35:2.035);
  for(const f of spray.particles){
   const age=t-f.start;
   if(age<0||age>f.stop||reduced&&f.id%3)continue;
   const point=flightPoint(f,age);
   if(spray.inside&&!spray.openTop){
    for(const j of [0,1,2])point[j]=spray.at[j]+.28*(point[j]-spray.at[j]);
    point[0]+=travel;
   }
   const hole=spray.hole;
   if(hole&&point[1]<hole[1]&&!insidePit(hole,point[0],point[2])){
    const t=(hole[1]-point[1])/(CAM.from[1]-point[1]);
    if(!insidePit(hole,point[0]+(CAM.from[0]-point[0])*t,point[2]+(CAM.from[2]-point[2])*t))continue;
   }
   const p=project(point,zoom);if(!p||p.depth<.5)continue;
   const x=p.x*W,y=p.y*W,scale=focal/p.depth,r=Math.max(.86,scale*f.size);
   if(x<-W*.3||y<-W*.3||x>W*1.3||y>W*1.3)continue;
   g.save();g.translate(x,y);
   if(powder){
    const R=r*(1.25+3.8*step(age*1.67));
    const fog=g.createRadialGradient(0,0,0,0,0,R);
    fog.addColorStop(0,shades[(f.id*7)%5]+'bc');fog.addColorStop(.58,shades[f.id%4]+'61');fog.addColorStop(1,hue+'00');
    g.globalAlpha=.84*step(age*9+.16)*step((f.stop-age)*3);
    g.fillStyle=fog;g.fillRect(-R,-R,R*2,R*2);
    g.fillStyle=shades[(f.id+1)%5];g.fillRect(-1,-1,2,2);
   }else if(pop||pit){
    g.rotate(f.spin+age*12);g.globalAlpha=step((f.stop-age)*7);
    g.fillStyle=(pit?['#8e6735','#583423','#947544']:['#fff2b8','#ec3831','#ffb228'])[f.id%3];
    if(pop&&age<.13&&f.id%4===0){
     const spike=scale*.135*(1-age/.13);
     g.beginPath();
     for(let j=0;j<12;j++){
      const l=j%2?spike*.22:spike;
      g.lineTo(l*Math.cos(j*Math.PI/6),l*Math.sin(j*Math.PI/6));
     }
     g.closePath();g.fill();
    }else g.fillRect(-r,-.5*r,2.6*r,r);
   }else{
    const q=project(flightPoint(f,Math.max(0,age-.029)),zoom)||p;
    const dx=x-q.x*W,dy=y-q.y*W;
    g.rotate(Math.atan2(dy,dx));
    const width=r*(1.23-.42*step(age*2.6))*(.9+.31*Math.cos(f.spin*4));
    const tail=Math.min(width*4.7,Math.hypot(dx,dy)*(.64+.63*Math.sin(f.spin))+width);
    g.fillStyle=shades[f.id%4];g.globalAlpha=.95;
    if(width>2.2){
     const shine=g.createLinearGradient(0,-width,0,width);
     shine.addColorStop(0,shades[0]);shine.addColorStop(.25,shades[4]);shine.addColorStop(.56,shades[2]);shine.addColorStop(1,shades[0]);
     g.fillStyle=shine;
    }
    const bend=width*.28*Math.sin(f.spin*3+age*7);
    g.beginPath();g.moveTo(-tail,bend);
    g.bezierCurveTo(-.73*tail,bend-.61*width,-.34*width,-1.18*width,.6*width,-.73*width);
    g.bezierCurveTo(1.25*width,-.32*width,width,1.12*width,-.21*width,.81*width);
    g.quadraticCurveTo(-tail,.62*width+bend,-tail,bend);g.closePath();g.fill();
    if(f.id%4===0){
     g.beginPath();g.ellipse(-1.53*tail,bend*2,width*.40,width*.26,bend*.08,0,Math.PI*2);g.fill();
    }
    if(width>2.2){g.fillStyle='#ffffffcb';g.beginPath();g.ellipse(0,-width*.49,width*.46,width*.126,-.23,0,6.284);g.fill()}
   }
   g.restore();
  }
 }
 return {draw,clear};
}
