import {gripVariant} from './passer-hand.mjs';
import {features} from './expression.mjs';
import {leanWithVehicle} from './rider-fit.mjs';
import {TYPES} from '../game/cast.mjs';
import {fluorescent} from '../game/palette.mjs';
import {foldedHood} from './hood.mjs';
import {shapeSkin,isWoman,isFull,faceProfile} from './portrait.mjs';
import * as T from '../../vendor/three/three.module.min.js';
import {createElevatorRig} from './elevator-rig.mjs';
import {noise} from './realism.mjs';

import {outfit} from './outfits.mjs';
import {helmetPaint,styleHead,styleFabric} from './styles.mjs';
import {quilt,collar,fitBack,fitWaist} from './jacket.mjs';
export {looks} from './outfits.mjs';

const col=x=>new T.Color(x);
const rect=new T.BoxGeometry(1,1,1),round=new T.SphereGeometry(1,16,10);
function mount(joint){
 const socket=new T.Group();socket.quaternion.copy(joint.getWorldQuaternion(new T.Quaternion()).invert());
 joint.add(socket);return socket;
}
// A single small fibre map for every colour of hair. Tube U follows
// the lock, V wraps around it. The map lives with the shared primitives.
let fibres;
function hairMap(){
 if(fibres)return fibres;
 const c=document.createElement('canvas');c.width=128;c.height=256;
 const g=c.getContext('2d');
 g.fillStyle='#f7f4f2';g.fillRect(0,0,128,256);
 for(let i=0;i<165;i++){
  const y=256*noise(i,27),drift=4*(noise(i,48)-.5);
  g.strokeStyle=i%3?'#4b34303f':'#80635c69';
  g.lineWidth=.36+1.25*noise(i,61);
  g.beginPath();g.moveTo(0,y);
  g.bezierCurveTo(40,y+drift,85,y-drift,128,y+drift);
  g.stroke();
 }
 fibres=new T.CanvasTexture(c);fibres.colorSpace=T.SRGBColorSpace;
 return fibres;
}
function accessory(parent){
 const colors=new Map();
 function put(geo,color,x,y,z,w,h,d,rough=.82){
  const key=color+':'+rough;
  if(!colors.has(key))colors.set(key,new T.MeshStandardMaterial({color,roughness:rough}));
  const m=new T.Mesh(geo,colors.get(key));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
 }
 const bulb=(...args)=>put(round,...args),box=(...args)=>put(rect,...args);
 function cord(points,r,color){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return put(new T.TubeGeometry(curve,12,r,5,false),color,0,0,0,1,1,1);
 }
 // Vary width and shade along each lock. The tip folds back toward
 // the head instead of leaving an open cross-section at the ends.
 function lock(points,r,color){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const steps=18,sides=12,geo=new T.TubeGeometry(curve,steps,r,sides,false);
  const a=geo.attributes.position,tint=new T.BufferAttribute(new Float32Array(3*a.count),3);
  const center=new T.Vector3(),v=new T.Vector3();
  for(let j=0;j<=steps;j++){
   const u=j/steps,tip=T.MathUtils.smoothstep(u,.69,1);
   const size=(Math.sqrt(1-.997*tip*tip))*(.60+.4*T.MathUtils.smoothstep(u,0,.22));
   curve.getPointAt(u,center);
   for(let i=0;i<=sides;i++){
    const index=j*(sides+1)+i;
    v.fromBufferAttribute(a,index).sub(center).multiplyScalar(size).add(center);
    a.setXYZ(index,v.x,v.y,v.z);
    const glint=.76+.58*Math.sin(Math.PI*u)+.15*Math.cos(i*Math.PI*2/3+u);
    tint.setXYZ(index,glint,glint,glint);
   }
  }
  geo.setAttribute('color',tint);geo.computeVertexNormals();
  const m=put(geo,color,0,0,0,1,1,1,.69);
  m.material.vertexColors=true;
  if(r>.006)m.material.map=hairMap();
  return m;
 }
 function eyewear(){
  const frame=new T.Group();frame.name='Eyewear';parent.add(frame);
  return accessory(frame);
 }
 return {put,bulb,box,cord,lock,eyewear};
}
// One continuous strap. Fit the sides to the jaw width, then carry the
// bottom with the jaw morph. The two attachments stay inside the shell.
function chinStrap(parent,id,color){
 const f=faceProfile(id);
 const width=(f.jaw-1)*30+(f.heavy?3:0)+(f.width-1)*42;
 const cheek=(f.width-1)*66+(f.heavy?4.4:0);
 const drop=f.chin*420;
 const side=[
  [99,68,5],[80+cheek,30,20],[74+cheek+width*.2,6,31],[67+width,-22,42],
  [54+width*.86,-43,52],[36+width*.43,-61+drop*.4,61],[20+width*.2,-72+drop,65]
 ];
 const points=[...side,[0,-79+drop,66],...side.slice().reverse().map(([x,y,z])=>[-x,y,z])];
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p).multiplyScalar(.001)));
 const geometry=new T.TubeGeometry(curve,44,.0046,8,false);
 const p=geometry.attributes.position,delta=new T.BufferAttribute(new Float32Array(p.count*3),3);
 for(let i=0;i<p.count;i++){
  const weight=Math.abs(p.getX(i))<.012?1:T.MathUtils.smoothstep(-p.getY(i),.014,.076);
  // The skin moves down fastest next to the mouth. Follow the curve
  // outwards by up to 2.3 mm here so the lower cheek stays inside.
  const outward=Math.sign(p.getX(i))*.0023*Math.sin(Math.PI*weight);
  delta.setXYZ(i,outward,-.0135*weight,-.0038*weight);
 }
 geometry.morphTargetsRelative=true;
 geometry.morphAttributes.position=[delta];
 const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.84}));
 m.name='Chin strap';parent.add(m);
}
function headwear(parent,id,look,route){
 if(styleHead(id,look,{...accessory(parent),strap:color=>chinStrap(parent,id,color)},route))return;
 const [, ,cap,trim,hat]=look,{put,bulb,box,cord,lock}=accessory(parent);
 const helmet=hat==='helmet';
 if(id==='runner'){
  bulb(cap,0,.102,-.031,.105,.088,.126);
  const band=put(new T.TorusGeometry(.103,.013,8,32),trim,0,.093,-.007,1,1.19,1.31);
  band.rotation.x=Math.PI*.5;
  for(const k of [-1,1]){
   bulb('#e9f5ee',k*.096,.019,.002,.009,.012,.008);
   cord([[k*.091,.012,.004],[k*.098,.023,.023],[k*.084,.045,.033]],.004,'#f8fff8');
  }
  const puff=new T.Group();puff.name='Ponytail';puff.position.set(0,.16,-.105);parent.add(puff);
  const hair=accessory(puff);
  hair.bulb(cap,0,0,-.03,.095,.087,.083);
  for(let j=0;j<17;j++){
   const t=2.4*j,x=.071*Math.sin(t),y=.058*Math.cos(t);
   hair.bulb(j%3?'#271819':'#412629',x,y,-.045-.043*Math.sin(4*t),.039,.042,.035);
  }
  for(const k of [-1,1]){
   bulb('#edb654',k*.085,.003,.009,.006,.006,.006);
   put(new T.TorusGeometry(.019,.0024,8,24),'#edb654',k*.085,-.016,.009,1,1,1,.31).rotation.y=k*.68;
  }
  return;
 }
 if(id==='cautious'){
  // A tucked bob leaves clearance for the collar even on a shoulder check.
  const brown='#693723';
  // Taper the upper bob under the folded edge of the knit cap.
  const bob=put(new T.SphereGeometry(1,32,24),brown,0,.034,-.061,.097,.119,.087);
  bob.name='Bob';
  const hair=bob.geometry.attributes.position;
  for(let i=0;i<hair.count;i++){
   const tuck=T.MathUtils.smoothstep(hair.getY(i),.12,.42);
   hair.setX(i,hair.getX(i)*(1-.18*tuck));
   hair.setZ(i,hair.getZ(i)*(1-.17*tuck)+.12*tuck);
  }
  bob.geometry.computeVertexNormals();
  for(const k of [-1,1]){
   for(let j=0;j<6;j++){
    const u=j/5,z=.047-.123*u;
    lock([[k*.063,.083,z*.64],[k*(.081-.006*u),.047,z],[k*.086,.006,z-.012],
     [k*(.064-.024*u),-.059+.019*u+.008*Math.sin(j*1.5),z-.021]],.017+.003*u,j%3?brown:'#723f2b');
   }
   for(let j=0;j<5;j++){
    const z=.045-.021*j;
    lock([[k*.076,.08,z],[k*.096,.043,z-.006],[k*.102,.012,z-.012],
     [k*.091,-.029,z-.018],[k*(.068-.003*j),-.056+.004*j,z-.025]],.0019,j%2?'#8e5236':'#995f41');
   }
  }
 }else if(isWoman(id)){
  const base=id==='impostor'?'#482120':'#2d1b18';
  const light='#583326';
  // Layered locks and a tied back section follow the head, with side wisps.
  const long=id==='impostor';
  if(hat==='hair'){
   bulb(base,0,.074,-.042,.102,.119,.105);
   for(const k of [-1,1])bulb(base,k*.067,.063,-.033,.044,.098,.096);
  }
  for(const k of [-1,1]){
   for(let j=0;j<6;j++){
    const u=j/5;
    const z=.046-(helmet?.120:.136)*u;
    lock([[k*.056,.121,z*.73],[k*(.082+(helmet?-.015:.008)*u),.065,z],[k*(.083+(helmet?.004:.017)*u),-.017,z-.014],
      [k*(.073+.024*u),long?-.115:-.047,z-.048],[k*(.098-.038*u),long?-.178+.025*Math.sin(j*1.39):-.066+.017*Math.cos(j*1.57),z-.034]],.019+u*.006,base);
   }
   for(let j=0;j<5;j++){
    const z=.057-j*.015;
    lock([[k*.061,.111,z],[k*.086,.048,z],[k*.091,-.031,z-.028],[k*.085,long?-.142:-.068,z-.049]],.0024,j%2?base:light);
   }
   if(hat==='hair')lock([[k*.003,.150,.04],[k*.042,.119,.088],[k*.067,.076,.069],[k*.082,.028,.029]],.021,base);
  }
  if(!long){
   bulb(base,0,helmet?-.009:.020,helmet?-.133:-.142,.058,helmet?.052:.076,.067);
   lock([[0,.013,-.144],[.009,-.05,-.176],[.003,-.144,-.185],[.033,-.196,-.156]],.032,base);
   bulb(trim,0,-.026,-.162,.045,.012,.046);
  }else bulb(base,0,-.021,-.11,.11,.144,.058);
  if(hat==='hair')return;
 }
 if(hat==='phones'){
  cord([[-.095,0,0],[-.074,.16,0],[0,.203,0],[.074,.16,0],[.095,0,0]],.013,cap);
  for(const k of [-1,1])bulb(cap,k*.095,.018,-.015,.025,.055,.047,.35);
  return;
 }
 if(hat==='shades'||id==='car_team'||id==='patrol'){
  const frame=accessory(parent).eyewear();
  for(const k of [-1,1]){
   const lens=frame.bulb('#111d25',k*.036,.046,.099,.039,.023,.010,.12);lens.rotation.y=k*.30;
   frame.cord([[k*.072,.044,.086],[k*.081,.042,.066],[k*.09,.047,-.009]],.005,'#201c20');
  }
  frame.box('#2d2b2d',0,.049,.107,.027,.006,.008);
 }
 if(id==='officer'||id==='deputy'){
  cord([[-.113,.113,0],[-.083,.106,.107],[0,.104,.134],[.083,.106,.107],[.113,.113,0]],.005,trim);
  // Seat the existing visor, braid and badge on the cap band.
  put(new T.CylinderGeometry(.112,.10,.038,40),cap,0,.106,-.003,1,1,1.25);
  bulb(cap,0,.147,-.012,.129,.058,.143);
  bulb('#151622',0,.092,.097,.113,.013,.095);
  bulb(trim,0,.137,.13,.023,.026,.009);
  box(trim,0,.106,.119,.143,.007,.009);
  return;
 }
 if(id==='dj'){
  for(let j=0;j<14;j++){
   const t=j*2.4;
   lock([[0,.164,-.018],[.083*Math.cos(t),.134,.08*Math.sin(t)],
    [.094*Math.cos(t),.084,.104*Math.sin(t)],[.092*Math.cos(t+.1),.053+.016*Math.sin(t*3)+.015*Math.sin(t),.103*Math.sin(t+.1)]],.014,'#25191b');
  }
  bulb(cap,0,.138,-.024,.11,.064,.117);return;
 }
 const levels=hat==='knit'?[[.082,.066],[.09,.06],[.10,.07],[.102,.108],[.097,.117],[.094,.15],[.076,.18],[.04,.198],[0,.2]]:
  helmet?[[.107,.05],[.115,.055],[.117,.119],[.09,.167],[.062,.19],[0,.20]]:
  [[.09,.066],[.094,.068],[.095,.109],[.083,.145],[.04,.17],[0,.18]];
 const crown=new T.LatheGeometry(levels.map(a=>new T.Vector2(...a)),40);
 if(hat==='knit'){
  const p=crown.attributes.position;
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),z=p.getZ(j);
   p.setY(j,p.getY(j)+Math.sin(Math.atan2(x,z)*8)*.002);
  }
  crown.computeVertexNormals();
 }
 const shell=put(crown,cap,0,.012,-.005,.995,.985,1.24,helmet?.26:.85);
 shell.name='Crown';shell.rotation.x=-.105;
 // Cut the detail from the same lathe section, keeping the angular grid,
 // taper, scale and tilt. Flat badges hovered above the sides of the cap.
 function band(name,color,bottom,top,segments){
  const [,[a,y0],[b,y1]]=levels;
  const point=y=>new T.Vector2(a+(b-a)*(y-y0)/(y1-y0)+.00065,y);
  const arc=segments*Math.PI/20;
  const geo=new T.LatheGeometry([point(bottom),point(top)],segments,-arc/2,arc);
  const detail=put(geo,color,0,0,0,1,1,1);
  detail.name=name;
  detail.position.copy(shell.position);detail.scale.copy(shell.scale);detail.rotation.copy(shell.rotation);
 }
 if(hat==='knit'){
  const cuff=new T.CylinderGeometry(.105,.105,.045,144,1,true);
  const p=cuff.attributes.position;
  for(let i=0;i<p.count;i++)if(i%145%2===0){p.setX(i,p.getX(i)*1.039);p.setZ(i,p.getZ(i)*1.039)}
  cuff.computeVertexNormals();
  const fold=put(cuff,'#'+col(cap).multiplyScalar(id==='cautious'?.77:1.5).getHexString(),0,.096,-.017,.962,1,1.24);
  fold.name='Knit cuff';fold.rotation.x=-.105;
  // Follow the outer tips of the ribs with a label sewn onto the fold.
  const patch=new T.LatheGeometry([new T.Vector2(.1096,-.011),new T.Vector2(.1096,.011)],6,Math.PI/12,Math.PI/12);
  const label=put(patch,trim,0,0,0,1,1,1);
  label.name='Knit label';label.position.copy(fold.position);
  label.scale.copy(fold.scale);label.rotation.copy(fold.rotation);
 }else if(helmet){
  if(id==='patrol'){
   for(const k of [-1,1]){
    bulb('#172431',k*.104,.042,-.011,.027,.052,.057);
    bulb('#fafaff',k*.119,.046,-.008,.018,.045,.049);
   }
   cord([[.111,.028,-.02],[.108,-.016,.024],[.06,-.028,.103],[.02,-.031,.117]],.004,'#16191f');
   bulb('#13191f',.021,-.031,.117,.014,.009,.007);
   bulb('#101924',0,.094,.104,.096,.011,.078);
   band('Patrol band','#172333',.075,.089,40);
   const badge=bulb(trim,0,.126,.131,.022,.027,.009);
   badge.name='Patrol badge';badge.rotation.x=-.09;
  }
  else helmetPaint(shell,cap,trim,[-.041,0,.041],.008);
  chinStrap(parent,id,cap);
 }else{
  const brim=bulb(cap,id==='duo'?-.053:0,.085,.109,.10,.008,.085);brim.rotation.x=.10;
  if(id==='duo'){
   brim.rotation.y=-.48;
   cord([[-.134,.086,.087],[-.096,.081,.174],[-.021,.081,.183],[.025,.085,.154]],.0039,trim);
   for(const k of [-1,1])bulb(trim,k*.087,.005,.012,.007,.007,.007,.23);
  }
  bulb(cap,0,.19,-.025,.011,.009,.01);
  band('Cap patch',trim,.088,.106,4);
 }
}
function outerwear(parent,id,look,bag){
 const [cloth,,cap,trim]=look,{box,bulb,cord}=accessory(parent);
 if(id==='duo'||id==='dj'){
  const edge=id==='duo'?'#3b1921':'#e5effa';
  for(const k of [-1,1]){
   cord([[k*.074,.17,.065],[k*.096,.155,.158],[k*.09,.118,.223],[k*.019,.073,.261]],.012,edge);
   // Pocket welts belong to the moving garment, not to a rigid chest socket.
   if(id==='dj')cord([[k*.102,.125,.179],[k*.091,.082,.256],[k*.115,-.039,.261]],.005,'#e3eaee');
  }

  const gold=id==='duo'?'#ffca39':'#ecf5ff';
  for(let i=0;i<2;i++){
   cord([[-.117,.16,.083],[-.106,.121,.224],[0,.026-.057*i,.264],[.106,.121,.224],[.117,.16,.083]],i?.0085:.0055,gold);
  }
  bulb(gold,0,-.051,.268,.028,.031,.008);
  box('#131f2a',0,-.051,.277,.01,.039,.004).rotation.z=.47;
 }
 if(['patrol','officer','deputy'].includes(id)){
  for(const k of [-1,1]){
   cord([[k*.077,.161,.129],[k*.114,.117,.206],[k*.06,.066,.249],[k*.019,.139,.219]],.014,'#0d192c');
   box('#112034',k*.157,.144,.086,.12,.025,.075,.45);
   bulb(trim,k*.135,.162,.111,.009,.006,.009);
   box('#0c1527',k*.114,-.227,.202,.076,.082,.052);
   box('#45506a',k*.104,-.209,.235,.076,.023,.015);
  }
  box('#090e1a',-.138,.086,.225,.064,.092,.035);
  for(let j=0;j<4;j++)box('#444e62',-.138,.074+j*.011,.245,.05,.004,.004);
  cord([[-.133,.048,.229],[-.161,-.011,.222],[-.138,-.126,.242],[-.16,-.211,.188]],.006,'#0a0e17');
  bulb(trim,.093,.06,.259,.029,.032,.012);box(trim,-.091,.062,.263,.071,.013,.009);
  for(const k of [-1,1])box('#172646',k*.093,.012,.251,.085,.039,.018);
 }
 if(id==='cruiser'){
  for(const k of [-1,1]){
   cord([[k*.091,.143,.16],[k*.065,.092,.237],[k*.029,.064,.288],[k*.022,-.062,.335],[k*.021,-.193,.34]],.006,'#dbba95');
   box('#d6b476',k*.109,.005,.314,.094,.011,.014).rotation.z=k*.25;
  }
  bulb('#eac158',-.118,.061,.284,.029,.037,.012);
 }
 if(['sprinter','boss','car_team','cautious'].includes(id)){
  const hood=id==='cautious'?trim:cloth;
  parent.add(foldedHood(id,hood));
  if(id==='cautious')return collar(parent,look,accessory(parent));
  const full=isFull(id);
  for(const k of [-1,1]){
   const x=k*.062,top=.242,mid=full?.281:.259,end=full?.312:.261;
   bulb(trim,x,.149,top,.010,.010,.004,.44);
   cord([[x,.149,top],[x*.93,.118,top+.014],[x*1.13,.042,mid],[x*1.07,-.038,end],[x*1.21,-.085+k*.014,end+(full?.008:-.004)]],.0045,'#ddd5c1');
   box(trim,x*1.21,-.091+k*.014,end+(full?.008:-.004),.009,.022,.009,.4).rotation.z=k*.14;
  }
 }
 if(bag){
  if(id==='courier'){
   // A flat outside pocket and webbing sit on the pack, not behind it.
   const panel=col(cap).multiplyScalar(.55);
   box(cap,0,-.032,-.124,.277,.341,.145);
   bulb(cap,0,-.019,-.129,.143,.197,.086);
   box('#'+panel.getHexString(),0,-.078,-.205,.218,.125,.035);
   box(trim,0,-.041,-.225,.213,.012,.007);
   for(const k of [-1,1])cord([[k*.103,.07,-.151],[k*.12,.165,.018],[k*.128,.173,.114],[k*.14,.13,.155]],.014,cap);
   return;
  }
  bulb(cap,0,-.028,-.123,.164,.249,.109);
  box(cap,0,-.044,-.124,.285,.38,.155);
  box(trim,0,-.069,-.207,.25,.023,.01);
  for(const k of [-1,1])cord([[k*.133,-.156,-.112],[k*.123,.141,-.008],[k*.135,.174,.086],[k*.136,.013,.186],[k*.16,-.11,.105]],.021,cap);
 }

}
function suitMap(id,look){
 const [cloth,pants,,trim]=look;
 const canvas=document.createElement('canvas');canvas.width=544;canvas.height=640;
 const g=canvas.getContext('2d'),y=h=>(1.8-h)*640/1.8;
 g.fillStyle=cloth;g.fillRect(0,0,canvas.width,640);
 g.fillStyle=pants;g.fillRect(0,y(.875),384,330);
 if(id==='cautious'){
  quilt(g,y);
  g.fillStyle=trim;
  // Taper the inset along the V. A rectangle exposes two corners below it.
  g.beginPath();g.moveTo(154,y(1.49));g.lineTo(230,y(1.49));
  g.lineTo(222,y(1.422));g.lineTo(192,y(1.345));g.lineTo(162,y(1.422));g.fill();
  g.fillRect(434,y(1.49),60,24);
 }
 const seam=id==='cautious'?trim:'rgba(0,0,0,.43)';
 for(const x of [190,194]){g.fillStyle=seam;g.fillRect(x,y(1.45),1.5,y(.86)-y(1.45))}
 g.fillStyle='#ffffff24';g.fillRect(192,y(1.43),1,203);
 for(const h of [.9,1.24]){g.fillStyle='#0002';g.fillRect(0,y(h),384,2)}
 for(const k of [-1,1]){
  if(id==='runner'||id==='duo'){
   g.fillStyle=id==='runner'?'#181c29':'#ffe6c2';g.fillRect(192+k*69,y(1.51),k*122,218);
  }
  if(id==='cruiser'){
   g.fillStyle=trim;g.fillRect(192+k*65,y(1.46),k*121,12);
   g.fillRect(192+k*69,y(1.41),k*120,5);
  }
  if(['runner','patrol','officer','deputy'].includes(id)){
   g.fillStyle=id==='runner'?cloth:trim;g.fillRect(192+k*54,y(.869),k*7,279);
   if(id!=='runner'){g.fillStyle='#131821';g.fillRect(0,y(.41),384,165)}
  }
 }
 if(['patrol','officer','deputy'].includes(id)){
  g.fillStyle='#11151b';g.fillRect(0,y(.955),384,27);
  g.fillStyle=trim;g.fillRect(181,y(.95),22,16);
  g.fillStyle='#eff2ed';g.font='bold 19px sans-serif';g.fillText('POLICE',160,y(1.31));
 }else if(id==='duo'||id==='dj'){
  g.fillStyle=id==='duo'?'#633021':'#f3eacf';g.font='bold 54px sans-serif';
  g.fillText(id==='duo'?'24':'08',160,y(1.115));
  for(const h of [.96,.938,1.415,1.395])g.fillRect(0,y(h),384,3);
 }
 if(id==='duo'||id==='dj'){
  const color=id==='duo'?'#4a1523':'#b8eff3';
  for(const k of [-1,1]){
   g.fillStyle=color;
   for(let j=0;j<3;j++)g.fillRect(192+70*k,y(1.335-j*.019),120*k,3);
   g.fillRect(192+51*k,y(.856),5*k,262);
   g.strokeStyle=color;g.lineWidth=3;
   g.beginPath();g.moveTo(192+k*49,y(1.112));g.lineTo(192+k*26,y(1.022));g.stroke();
   if(id==='duo')for(let j=0;j<5;j++){
    g.fillStyle='#efe1bc';g.beginPath();g.arc(192,y(1.381-.081*j),2,0,Math.PI*2);g.fill();
   }
  }
  g.fillStyle=color;g.font='bold 11px sans-serif';g.textAlign='center';
  g.fillText(id==='duo'?'WEST SIDE':'NORTH',192,y(1.273));
 }
 if(id==='cruiser'){
  g.fillStyle='#241f24';g.fillRect(126,y(1.459),132,201);
  g.fillStyle='#a5282b';g.beginPath();g.moveTo(160,y(1.459));g.lineTo(224,y(1.459));g.lineTo(192,y(1.271));g.fill();
  for(const h of [1.12,.97,.952]){g.fillStyle='#947561';g.fillRect(125,y(h),134,2)}
  for(const k of [-1,1]){g.fillStyle='#584038';g.fillRect(192+k*53,y(1.37),k*5,151)}
 }
 if(id==='runner'){
  g.fillStyle='#0c3747';g.fillRect(0,y(.98),384,43);
  g.fillStyle='#f74988';g.fillRect(0,y(.958),384,6);
  for(const k of [-1,1]){
   g.fillStyle='#1c5266';g.beginPath();g.moveTo(192+62*k,y(1.39));g.lineTo(192+55*k,y(.984));g.lineTo(192+24*k,y(1.012));g.fill();
   g.fillStyle='#d5fff8';g.fillRect(192+k*48,y(.841),k*4,103);
   g.fillStyle='#fe498e';g.fillRect(192+k*39,y(.536),k*33,6);
  }
  g.fillStyle='#edf8ec';g.fillRect(165,y(1.29),54,39);
  g.fillStyle='#092032';g.font='900 italic 22px sans-serif';g.fillText('315',171,y(1.211));
  g.fillStyle='#ff4087';g.fillRect(165,y(1.29),54,6);
 }
 styleFabric(g,y,id,look);
 const px=g.getImageData(0,0,canvas.width,640);
 for(let i=0;i<px.data.length;i+=4){
  const v=i/4,x=v%canvas.width,b=v/canvas.width|0;
  const weave=.96+noise(x,b)*.12+Math.sin(x*2+b)*.046;
  const crease=Math.sin(.235*b+.07*x+Math.sin(.07*b-.10*x)*2);
  const m=weave*(1+(.054+Math.abs(x>384?x-464:x-192)*.0003)*crease);
  for(let j=i;j<i+3;j++)px.data[j]*=m;
 }
 g.putImageData(px,0,0);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
// A separate texture for each actor. The rest-pose front mask follows
// the skeleton as it turns. Only newly arrived drops change the texture.
function clothFilm(){
 const c=document.createElement('canvas');c.width=384;c.height=640;
 const g=c.getContext('2d'),mask=new T.CanvasTexture(c);
 mask.generateMipmaps=false;mask.minFilter=T.LinearFilter;
 const ink={mask,texture:{value:mask},color:col('#37d8ff'),strength:{value:0},glow:{value:0}};
 let list,count=0;
 ink.apply=(color,amount,level,hits,ms=Infinity)=>{
  ink.strength.value=0;
  if(!color||!hits?.length)return;
  if(list!==hits||count&&hits[count-1].hitMs>ms){
   list=hits;count=0;g.clearRect(0,0,c.width,c.height);
  }
  const before=count;
  for(;count<hits.length&&hits[count].hitMs<=ms;count++){
   const m=hits[count],x=m.u*c.width,y=m.v*c.height;
   const r=Math.min(m.face?16:34,3+260*m.w);
   g.save();g.translate(x,y);
   if(m.powder){
    const cloud=g.createRadialGradient(0,0,0,0,0,r*1.45);
    cloud.addColorStop(0,'#ffffffc0');cloud.addColorStop(1,'#ffffff00');
    g.fillStyle=cloud;g.fillRect(-r*1.5,-r*1.5,3*r,3*r);
   }else{
    g.fillStyle='white';g.beginPath();g.ellipse(0,0,r,r*.69,m.phi,0,Math.PI*2);g.fill();
    if(!m.face&&m.id%3===0){
     g.lineCap='round';g.lineWidth=r*.28;g.strokeStyle='white';
     g.beginPath();g.moveTo(0,0);g.lineTo(2,r*(1+m.phi*.54));g.stroke();
    }
   }
   g.restore();
  }
  if(before!==count)mask.needsUpdate=true;
  ink.color.set(color);ink.glow.value=fluorescent(color)?.46:0;ink.strength.value=count?amount:0;
 };
 return ink;
}
function paintable(mat,shared){
 mat.userData.ink=shared;
 mat.onBeforeCompile=s=>{
  s.uniforms.inkMask=shared.texture;s.uniforms.inkTone={value:shared.color};s.uniforms.inkLoad=shared.strength;s.uniforms.inkGlow=shared.glow;
  s.vertexShader='varying vec2 vCloth; varying float vFront;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCloth=vec2(position.x/1.22+.5,position.y/1.8);vFront=smoothstep(.0,.036,position.z)*smoothstep(-.22,.20,normal.z);');
  s.fragmentShader='uniform sampler2D inkMask; uniform vec3 inkTone; uniform float inkLoad; uniform float inkGlow; varying vec2 vCloth; varying float vFront;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float wetInk=texture2D(inkMask,vCloth).a*inkLoad*vFront;
  diffuseColor.rgb=mix(diffuseColor.rgb,inkTone,wetInk);`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=inkTone*inkGlow*wetInk;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.21,wetInk);');
 };
 mat.customProgramCacheKey=()=> 'fabric-v3';
}

export function dress(source,id,color=0,route=id){
 const look=outfit(id,color);
 const [cloth,pants,,trim,hat,build,skin]=look;
 const rig=createElevatorRig(source,cloth),{root,bone}=rig;
 const ink=clothFilm();
 const textile=suitMap(id,look);let jaw;
 root.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material,name=m.name;
  if(/necktie|lapel|buttons|Eye/i.test(name)||(/Hair highlights/.test(name)&&hat!=='phones')){o.visible=false;return}
  if(/Hair/.test(name)&&!/highlights/.test(name)){
   o.geometry=o.geometry.clone();const a=o.geometry.attributes.position;
   // Both GLBs keep two fixed brows inside the main hair mesh. Drop
   // their disconnected triangles, including on the headphone wearer.
   const src=o.geometry.index.array,keep=[];
   const brow=j=>a.getY(j)<1.635&&a.getZ(j)>.125;
   for(let i=0;i<src.length;i+=3){
    if(!brow(src[i])||!brow(src[i+1])||!brow(src[i+2]))keep.push(src[i],src[i+1],src[i+2]);
   }
   o.geometry.setIndex(keep);
   if(hat==='phones')return;
   // Fit the original hairline to the cap, retaining short sideburns.
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    a.setXYZ(i,x*1.025,hat==='hair'?y:y-.56*Math.max(0,y-1.65),z*.958);
   }
   o.geometry.computeVertexNormals();m.color.set(id==='retro'?'#bdb5a6':id==='cautious'?'#693723':'#352320');
  }else if(/wool|cotton/i.test(name)){
   const geom=o.geometry=o.geometry.clone(),a=geom.attributes.position;
   const uv=new Float32Array(a.count*2);
   const shirt=/cotton/i.test(name);
   if(!shirt)fitWaist(geom,o.skeleton);
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    uv[2*i]=(192+320*x)/544;uv[2*i+1]=y/1.8;
    // Grade each garment panel around its own bone instead of widening the
    // skeleton globally. Cuffs, shoe openings, and the neck seam stay fitted.
    const u=Math.abs(x),side=Math.sign(x),full=+isFull(id),woman=+isWoman(id);
    const band=(center,width)=>Math.exp(-(((y-center)/width)**2));
    const torso=1-Math.min(1,Math.max(0,(u-.165)/.074));
    const waist=band(1.05,.21),bust=band(1.27,.112),hips=band(.83,.163);
    const round=band(1.045,.251),crease=Math.sin(68*y+12*x)*.010;
    const leg=band(.667,.247),thigh=Math.min(1,Math.max(0,(.86-y)/.14));
    const profile=woman*(.139*hips-.124*waist-.041*bust)+full*(.43*round+.151*hips+.082*bust);
    const padding=id==='cautious'?T.MathUtils.smoothstep(y,.86,.94)*(1-T.MathUtils.smoothstep(y,1.32,1.42))*
     (.061-.033*Math.cos((1.38-y)*Math.PI*2/.096)):0;
    const scale=1+((['duo','dj'].includes(id)?.096*waist:0)+(build-1)*.48+profile+crease+padding)*torso*(1-thigh);
    const sleeve=(full+(['duo','dj'].includes(id)?.63:0))*(1-torso)*band(1.20,.14);
    const forward=Math.max(0,Math.min(1,(z+.03)*6));
    const extra=torso*(full*(.108*round+.05*hips)+woman*(.056*bust-.022*waist))*forward;
    const volume=(.29*full+.085*woman)*leg*thigh;
    // Keep the undershirt beneath the quilted panel, including at full
    // bend. Otherwise the two projections give the moving zip a step.
    const inset=id==='cautious'&&shirt&&u<.12&&z>0?.042*(1-T.MathUtils.smoothstep(y,1.37,1.415)):0;
    a.setXYZ(i,x*scale+(x-side*.105)*volume+side*sleeve*.027,
      y,z*(1+volume+padding+full*torso*(.22*round+.18*hips)+crease+sleeve*.26)+extra-inset);
   }
   geom.setAttribute('uv',new T.BufferAttribute(uv,2));geom.computeVertexNormals();
   fitBack(geom);
   m.map=textile;m.color.set(0xffffff);m.roughness=.91;m.side=T.DoubleSide;
   paintable(m,ink);
  }else if(/Skin/.test(name)){
   jaw=shapeSkin(o,id,skin);
   paintable(m,ink);
  }else if(/Hands/.test(name)){m.color.set(['partner','passer','cautious','duo','dj','runner'].includes(id)?skin:'#292931');paintable(m,ink)}
  else if(/outsole/i.test(name))m.color.set(id==='runner'?trim:['patrol','officer','deputy','cruiser'].includes(id)?'#161927':'#e4e3d8');
  else if(/calfskin/.test(name)){m.color.set(id==='runner'?'#eeeccf':id==='dj'?'#9b1829':id==='duo'?'#fff0ce':pants);m.roughness=.74;}
 });
 const head=mount(bone.Head),emote=features(head,id,skin,jaw);
 const bag=id==='scooter'||id==='scout'||id==='courier'&&!TYPES[route]?.car;
 rig.face=head;
 const gear=new T.Group();gear.name='Headwear';head.add(gear);
 headwear(gear,id,look,route);
 const strap=gear.getObjectByName('Chin strap');
 const pony=head.getObjectByName('Ponytail');
 const jacket=mount(bone.Chest);
 outerwear(jacket,id,look,bag);
 for(const s of ['l','r']){
  const k=s==='l'?1:-1;
  if(['officer','patrol','deputy'].includes(id)){
   const a=accessory(mount(bone['UpperArm_'+s]));
   a.bulb('#d2a754',k*.071,-.092,.017,.012,.051,.04);
   a.bulb('#283661',k*.077,-.088,.017,.012,.043,.034);
   a.bulb('#ffd65c',k*.085,-.089,.017,.009,.021,.014);
  }
  if(['duo','dj','runner'].includes(id)){
   const a=accessory(mount(bone['Hand_'+s]));
   a.bulb(trim,0,.014,-.01,.054,.023,.043,.33);
   if(s==='l'){a.bulb('#232230',k*.041,.014,.004,.013,.023,.022);a.bulb('#a5ece6',k*.051,.014,.004,.006,.018,.016)}
  }
 }
 const hood=jacket.getObjectByName('Folded hood');
 const grip=id==='passer'?gripVariant(root):null;
 const move=rig.pose;
 rig.pose=p=>{
  // Compress soft material between the shoulder blades and the ground.
  // Recompute from rest every frame, including a seek back to walking.
  if(pony){pony.rotation.x=.28*p.beats+.4*p.crouch;pony.scale.z=1-.65*(p.rest||0)}
  const pressure=p.rest||0;
  if(hood)hood.scale.z=1-(id==='cautious'?.11:.15)*pressure;
  if(bag)jacket.scale.z=1-.25*pressure;
  grip?.use(p.pan?.draw>=.58);
  move(p,id!=='patrol');emote(p);
  if(strap)strap.morphTargetInfluences[0]=T.MathUtils.clamp(p.expression?.open||0,0,1);
  if(id!=='patrol')leanWithVehicle(root,p.board,p.steer);
 };
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 rig.paint=ink.apply;
 rig.model=id;rig.color=color;
 // Geometry from the GLB and the primitive meshes is shared. Release only
 // the actor's copies, textures, materials and bone textures on replacement.
 const shared=new Set([rect,round]);
 source.traverse(o=>{if(o.isMesh)shared.add(o.geometry)});
 rig.dispose=()=>{
  grip?.dispose();
  const owned=new Set([ink.mask,textile]);
  root.traverse(o=>{
   if(!o.isMesh)return;
   if(!shared.has(o.geometry))owned.add(o.geometry);
   if(o.isSkinnedMesh)owned.add(o.skeleton);
   if(o.material.map&&(/Skin/.test(o.material.name)||o.name==='Eye opening'||o.material.map.name==='Helmet paint'))owned.add(o.material.map);
   owned.add(o.material);
  });
  for(const item of owned)item.dispose();
  root.removeFromParent();
 };
 return rig;
}
