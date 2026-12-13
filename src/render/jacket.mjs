import * as T from '../../vendor/three/three.module.min.js';

// Back panels have their own 160px strip beside the 384px front projection.
// Split the seam only. Retain the original normals, weights and bone indices.
export function fitBack(geo){
 const pos=geo.attributes.position,index=geo.index,duplicates=new Map();
 if(!index)return;
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
  if(pos.getY(a)+pos.getY(b)+pos.getY(c)<2.64||
     pos.getZ(a)+pos.getZ(b)+pos.getZ(c)>.03||
     Math.abs(pos.getX(a)+pos.getX(b)+pos.getX(c))>.675)continue;
  for(let j=i;j<i+3;j++){
   const v=index.getX(j);
   if(!duplicates.has(v))duplicates.set(v,pos.count+duplicates.size);
   index.setX(j,duplicates.get(v));
  }
 }
 if(!duplicates.size)return;
 for(const [name,attr] of Object.entries(geo.attributes)){
  const {array,itemSize,normalized}=attr;
  const copy=new array.constructor(array.length+duplicates.size*itemSize);
  copy.set(array);
  for(const [src,dst] of duplicates){
   for(let i=0;i<itemSize;i++)copy[dst*itemSize+i]=array[src*itemSize+i];
   if(name==='uv')copy[dst*2]=(464+T.MathUtils.clamp(pos.getX(src)*300,-78,78))/544;
  }
  geo.setAttribute(name,new T.BufferAttribute(copy,itemSize,normalized));
 }
}

// Blend the top of the trouser leg into the belt, which is held by the
// pelvis. A raised knee should not bring the waistband through the coat.
export function fitWaist(geo,skeleton){
 const {position,skinIndex,skinWeight}=geo.attributes;
 const hips=skeleton.bones.findIndex(b=>b.name==='Hips');
 if(hips<0)return;
 for(let i=0;i<position.count;i++){
  const y=position.getY(i);
  if(y<.74||y>.99)continue;
  let belt=-1;
  for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===hips)belt=j;
  if(belt<0)continue;
  for(let j=0;j<4;j++){
   const name=skeleton.bones[skinIndex.getComponent(i,j)].name;
   if(!name.startsWith('Thigh_'))continue;
   const w=skinWeight.getComponent(i,j),hold=w*T.MathUtils.smoothstep(y,.74,.854);
   skinWeight.setComponent(i,j,w-hold);
   skinWeight.setComponent(i,belt,skinWeight.getComponent(i,belt)+hold);
  }
 }
}

export function quilt(g,y){
 for(let i=0;i<=5;i++){
  const seam=y(1.38-i*.096);
  const shading=g.createLinearGradient(0,seam,0,seam+34);
  shading.addColorStop(0,'#10142766');shading.addColorStop(.08,'#12172d32');
  shading.addColorStop(.24,'#ffffff1f');shading.addColorStop(.68,'#ffffff03');
  shading.addColorStop(1,'#08132c42');
  g.fillStyle=shading;g.fillRect(0,seam,544,34.2);
 }
}

// Two padded lapels run from the shoulder into the zip below the hoodie.
// Coordinates are in Chest space, sampled along the model's front profile.
export function collar(parent,[cloth,pants,,trim],{bulb,cord,box}){
 for(const k of [-1,1]){
  const at=(x,y,z)=>[k*x,y,z];
  const roll=cord([at(.121,.149,.034),at(.153,.157,.114),at(.14,.148,.183),
   at(.106,.123,.221),at(.057,.095,.248),at(.009,.074,.262)],.025,cloth);
  roll.name='Down collar';
  cord([at(.145,.17,.126),at(.133,.16,.203),at(.099,.135,.243),
   at(.057,.107,.268),at(.012,.084,.285)],.002,pants);
  const eye=bulb(pants,k*.055,.139,.244,.009,.009,.004,.36);
  eye.name='Hood eyelet';
  const end=.018+k*.009;
  const lace=cord([at(.055,.139,.244),at(.053,.122,.259),at(.051,.092,.277),
   at(.055,.061,.286),at(.057,end,.29)],.0037,'#f6ebd8');
  lace.name='Hood lace';
  box(trim,k*.057,end-.008,.29,.008,.018,.008,.35);
 }
 box(pants,0,.07,.283,.016,.025,.008,.36);
 box(trim,0,.056,.289,.009,.026,.006,.42);
}
