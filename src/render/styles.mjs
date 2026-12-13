import {isRider,TYPES} from '../game/cast.mjs';
import * as T from '../../vendor/three/three.module.min.js';

// Project the paint across the shell by lateral distance. A separate
// curved tube can sink into the corners, or lift off above the crown.
export function helmetPaint(shell,base,accent,centres,width){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=1;
 const ink=canvas.getContext('2d');
 ink.fillStyle=base;ink.fillRect(0,0,512,1);
 ink.fillStyle=accent;
 for(const x of centres)ink.fillRect(256+2000*(x-width/2),0,width*2000,1);
 const paint=new T.CanvasTexture(canvas);paint.colorSpace=T.SRGBColorSpace;
 paint.name='Helmet paint';
 const {position,uv}=shell.geometry.attributes;
 for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/.256,.5);
 // The ear pads can share the original solid material.
 shell.material=shell.material.clone();
 shell.material.color.set(0xffffff);shell.material.map=paint;
}

// All pieces are in head space. Keep the lower lip and eyes free to move.
export function styleHead(id,look,{put,bulb,cord,lock,eyewear,strap},route){
 const [cloth,pants,cap,trim]=look;
 const sides=[-1,1],tau=Math.PI*2;
 function crown(profile,color,depth,gloss=.85){
  const shell=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),36);
  const m=put(shell,color,0,0,-.007,1,1,depth,gloss);
  m.material.side=T.DoubleSide;
  return m;
 }
 // Swap loose hats and high hair for a fitted shell on all two-wheel
 // routes. Keep facial details that fit below the rim.
 const helmet=isRider(route)&&['varsity','beret','ranger','wrap','retro'].includes(id);
 if(helmet){
  crown([[.112,.078],[.121,.085],[.123,.108],[.108,.149],[.081,.184],[.055,.20],[0,.208]],cap,1.245,.33);
  crown([[.115,.078],[.124,.085],[.124,.094]],trim,1.25,.44);
  for(const k of sides){
   bulb(cap,k*.102,.033,-.027,.024,.054,.074,.34);
   bulb(trim,k*.124,.037,-.007,.006,.016,.016,.32);
  }
  strap(pants);
  if(id==='retro')glasses();
  return true;
 }
 if(TYPES[route]?.car&&id==='courier'){
  bulb('#342223',0,.092,-.036,.108,.106,.127);
  for(const k of sides){
   bulb('#342223',k*.081,.045,-.022,.028,.073,.079);
   braid(k);
  }
  return true;
 }
 if(TYPES[route]?.car&&id==='rally'){
  bulb('#4c2923',0,.132,-.028,.098,.065,.119);
  const frame=eyewear();
  for(const k of sides)frame.bulb('#152434',k*.037,.046,.099,.039,.024,.009,.17).rotation.y=k*.29;
  frame.cord([[-.01,.048,.108],[0,.053,.112],[.01,.048,.108]],.004,pants);
  return true;
 }
 function glasses(){
  const {put,cord}=eyewear();
  for(const k of sides){
   put(new T.TorusGeometry(.03,.0036,6,22),'#332328',k*.035,.045,.103,1,.92,1,.35).rotation.y=k*.22;
   cord([[k*.064,.049,.096],[k*.083,.047,.067],[k*.093,.042,-.012]],.0038,'#332328');
  }
  cord([[-.007,.047,.11],[0,.05,.113],[.007,.047,.11]],.003,'#332328');
 }
 function braid(k){
  for(let j=0;j<7;j++)bulb('#342223',k*(.064+.004*Math.cos(j*3)),-.007-j*.018,-.082-j*.009,.023-.001*j,.025,.022);
  bulb(trim,k*.064,-.114,-.136,.016,.009,.018);
 }
 if(id==='varsity'){
  const hair='#21181a';
  bulb(hair,0,.129,-.016,.108,.084,.125);
  for(let j=0;j<22;j++){
   const t=j*2.4,r=Math.sqrt((j+1)/22),x=.092*r*Math.cos(t),z=.115*r*Math.sin(t);
   bulb(j%4?hair:'#362121',x,.187-.061*r*r,-.015+z,.036,.035+.007*Math.sin(j),.036);
  }
  for(const k of sides)bulb(trim,k*.09,.005,.01,.007,.007,.008,.23);
 }else if(id==='beret'){
  const hair='#281c20';
  bulb(hair,0,.04,-.078,.112,.131,.09);
  for(const k of sides){
   for(let j=0;j<5;j++){
    const z=.049-.031*j;
    lock([[k*.071,.112,z*.54],[k*.088,.055,z],[k*.093,-.01,z-.004],[k*.068,-.081+.008*j,z-.022]],.021,hair);
   }
   bulb(trim,k*.097,-.013,.032,.008,.013,.008,.36);
  }
  crown([[.107,.077],[.109,.09],[.104,.107],[.078,.16],[0,.17]],cap,1.23);
  bulb(cap,-.02,.141,-.019,.143,.071,.16).rotation.z=.18;
  bulb(cap,-.033,.207,-.025,.009,.016,.009);
  const pin=bulb(trim,.065,.126,.093,.015,.015,.008,.32);
  pin.name='Beret pin';pin.rotation.y=.66;
 }else if(id==='ranger'){
  const brim=crown([[.151,.076],[.155,.08],[.15,.083],[.112,.092],[.111,.116],[.099,.182],[.093,.19],[0,.196]],cap,1.18);
  const p=brim.geometry.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)<.09)p.setY(i,p.getY(i)+.008*Math.sin(3*Math.atan2(p.getX(i),p.getZ(i))));
  brim.geometry.computeVertexNormals();
  crown([[.113,.092],[.11,.118]],pants,1.19);
  for(const k of sides)for(const y of [.106,.149]){
   const stud=bulb(trim,k*(y>.12?.104:.110),y,.015,.004,.006,.006,.43);
   stud.name='Hat stud';
  }
 }else if(id==='wrap'){
  const hair='#25191b';
  bulb(hair,0,.108,-.02,.104,.094,.127);
  bulb(hair,0,.046,-.079,.102,.106,.079);
  bulb(trim,0,.169,-.096,.068,.023,.062);
  bulb(hair,0,.207,-.106,.085,.075,.079);
  for(let j=0;j<8;j++){
   const t=j*tau/8;
   bulb(j%2?hair:'#382322',.057*Math.cos(t),.209,-.106+.052*Math.sin(t),.035,.053,.037);
  }
  for(const k of sides){
   bulb(trim,k*.089,.004,.007,.006,.006,.006,.34);
   put(new T.TorusGeometry(.022,.0029,8,24),trim,k*.089,-.018,.007,.91,1,1,.26).rotation.y=k*.55;
   lock([[0,.14,.074],[k*.055,.105,.087],[k*.086,.063,.039],[k*.088,.017,.022]],.009,hair);
  }
 }else if(id==='retro'){
  const hair='#bdb5a6';
  bulb(hair,0,.126,-.023,.099,.062,.126);
  for(let j=0;j<13;j++){
   const u=j/12,x=-.071+.142*u,z=.08-.037*(2*u-1)**2;
   const arc=.04*Math.sin(Math.PI*u),height=.14+arc;
   lock([[x,.086+.014*Math.sin(5*u),z-.019],[x-.014,height-.026,z],
    [x+.004,height,.01],[x+.029,height-.028,-.07],[x*.76+.009,.099,-.107]],.018,j%3?hair:'#d1c9bd');
  }
  for(const k of sides){
   for(let j=0;j<5;j++){
    const y=.091-.007*j;
    lock([[k*.07,y+.024,.052],[k*.082,y,.022],[k*.084,y-.002,-.036],
     [k*.058,y-.018,-.081]],.012,j%2?hair:'#afa795');
   }
  }
  glasses();
 }else if(id==='courier'||id==='rally'){
  const full=id==='rally';
  const profile=[[.116,.078],[.125,.085],[.126,.108],[.112,.149],[.082,.185],[.052,.2],[0,.208]];
  const shell=crown(profile,cap,1.24,.31);
  shell.name='Crown';
  helmetPaint(shell,cap,full?cloth:trim,[-.043,.043],.009);
  const glass='#162a39';
  for(const k of sides){
   bulb(cap,k*.105,.02,-.022,.028,.084,.086,.32);
   bulb(trim,k*.132,.053,.003,.006,.022,.022,.35);
   if(!full)braid(k);
  }
  if(full){
   const shield=eyewear();
   // Sweep one continuous guard from ear to ear. Joining two open
   // half-tubes left a view through the front when the head turned.
   const side=[[.111,.005,-.011],[.096,-.031,.073],[.061,-.046,.126]];
   const path=[...side,[0,-.044,.140],...side.slice().reverse().map(([x,y,z])=>[-x,y,z])];
   const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
   const bar=new T.TubeGeometry(curve,32,.027,16,false);
   // A rigid shell must clear the jaw even at maximum opening. Deepen
   // the lower edge towards the chin, preserving the visor and ear joins.
   const vertices=bar.attributes.position;
   for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i),z=vertices.getZ(i);
    const front=T.MathUtils.smoothstep(z,.025,.112);
    vertices.setY(i,y-.024*front*T.MathUtils.smoothstep(-y,.022,.071));
    vertices.setZ(i,z-.012*front*T.MathUtils.smoothstep(-y,.048,.071));
   }
   bar.computeVertexNormals();
   const guard=shield.put(bar,cap,0,0,0,1,1,1,.52);
   guard.name='Chin guard';
   const visor=shield.bulb(glass,0,.028,.063,.126,.072,.095,.13);
   visor.rotation.x=-.12;visor.name='Visor';
   for(const x of [-.019,0,.019]){
    const vent=shield.bulb(glass,x,-.056,.166-3*x*x,.005,.011,.003);
    vent.rotation.y=x*6;vent.name='Guard vent';
   }
  }else{
   strap(pants);
   bulb(trim,0,.099,.119,.118,.009,.083).rotation.x=-.06;
  }
 }else return false;
 return true;
}

// Tailored details are printed on the skinned surface, so that seams,
// pockets and diagonal bands bend with the torso when the box is lifted.
export function styleFabric(g,y,id,[cloth,pants,cap,trim]){
 const panel=(color,...points)=>{
  g.fillStyle=color;g.beginPath();
  for(const [x,h] of points)g.lineTo(x,y(h));
  g.closePath();g.fill();
 };
 const bar=(c,x,w,h,d)=>{g.fillStyle=c;g.fillRect(x,y(h),w,d)};
 const stud=(x,h,r)=>{g.fillStyle=trim;g.beginPath();g.arc(x,y(h),r,0,Math.PI*2);g.fill()};
 for(const k of [-1,1]){
  const side=(x,h)=>[192+k*x,h];
  if(id==='varsity'){
   bar(trim,192+k*65,126*k,1.49,216);
   for(const h of [1.32,1.293,1.06,1.035])bar(cloth,192+66*k,125*k,h,5);
   for(const h of [.938,.912,1.429])bar(trim,192,67*k,h,4);
   panel(trim,side(51,1.106),side(54,1.099),side(29,1.022),side(26,1.031));
  }else if(id==='beret'){
   panel(cap,side(23,1.456),side(42,1.388),side(28,1.375),side(37,1.338),side(0,1.194));
   for(const h of [1.197,1.094,.991])stud(192+k*15,h,3.4);
   bar(pants,192,77*k,1.046,9);
  }else if(id==='ranger'){
   bar(pants,192+k*64,128*k,1.475,220);
   bar(cap,192+k*9,48*k,1.32,39);
   bar(trim,192+k*8,50*k,1.32,10);stud(192+k*35,1.272,2.3);
   bar(cap,192+k*13,47*k,1.096,50);
   bar(pants,192+k*12,49*k,1.096,12);
   bar(cap,192+k*65,22*k,.711,48);
   bar(trim,192+k*65,22*k,.711,6);
  }else if(id==='wrap'){
   bar(pants,192+k*76,116*k,1.138,14);
   bar(trim,192+k*76,116*k,1.093,4);
  }else if(id==='retro'||id==='rally'){
   for(const [dh,color] of [[0,trim],[.067,pants]]){
    panel(color,side(0,1.22-dh),side(70,1.377-dh),side(185,1.31-dh),side(185,1.26-dh),side(70,1.327-dh),side(0,1.17-dh));
   }
   if(id==='rally'){
    bar(cap,192+65*k,120*k,1.143,91);
    bar(trim,192+52*k,10*k,.872,241);
    panel(cap,side(13,.891),side(64,1.169),side(72,.891));
   }else for(const h of [.93,.904])bar(trim,192,70*k,h,5);
  }else if(id==='courier'){
   bar(cap,192+k*59,k*133,1.465,214);
   for(const h of [1.28,1.24,1.053])bar(trim,192+k*59,132*k,h,6);
   bar(trim,192+k*62,6*k,.866,270);
  }
 }
 if(id==='varsity'){
  for(let i=0;i<6;i++)stud(192,1.38-.079*i,2.6);
  g.fillStyle=trim;g.font='900 34px serif';g.fillText('P',210,y(1.228));
 }else if(id==='wrap'){
  panel(pants,[158,1.46],[219,1.46],[204,1.246]);
  panel(cap,[212,1.461],[226,1.449],[157,1.019],[137,1.019]);
  panel(trim,[215,1.46],[218,1.46],[149,1.019],[146,1.019]);
  bar(cap,109,166,1.034,20);bar(trim,109,166,1.015,4);
 }else if(id==='courier'){
  panel(pants,[225,1.463],[239,1.429],[145,.928],[135,.97]);
  bar(trim,184,18,1.24,11);bar(cap,187,12,1.235,7);
 }
}
