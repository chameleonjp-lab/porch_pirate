import {writeFileSync} from 'node:fs';
import * as T from '../vendor/three/three.module.min.js';
import {makeVehicle} from '../src/render/realism.mjs';
function pack(root){
 root.updateMatrixWorld(true);const result=[];
 root.traverse(m=>{
  if(!m.isMesh)return;const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry,v=g.getAttribute('position'),p=[];
  for(let i=0;i<v.count;i++)p.push(...new T.Vector3().fromBufferAttribute(v,i).applyMatrix4(m.matrixWorld).toArray());
  const a=m.material;result.push({p,color:a.color.toArray(),rough:a.roughness,metal:a.metalness??0});
 });return result;
}
function old(){
 const g=new T.Group();const b=(color,x,y,z,w,h,d)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.79}));m.position.set(x,y,z);g.add(m);};
 const color=0x616f76,l=4.1,w=1.82;
 b(color,0,.54,0,l,.56,w);b(color,0,.98,0,l*.6,.61,w*.88);b(0x31464a,0,1.05,0,l*.56,.37,w*.89);b(color,0,1.31,0,l*.54,.11,w*.9);
 for(const x of [-l*.34,l*.34])for(const z of [-w*.475,w*.475]){
  for(const [radius,c] of [[.31,0x18242b],[.15,0xb9bdb2]]){
   const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,radius===.31?.15:.164,12),new T.MeshStandardMaterial({color:c,roughness:.79}));mesh.rotation.x=Math.PI/2;mesh.position.set(x,.34,z);g.add(mesh);
  }
 }
 b(0xffdbc5,l/2,.54,0,.031,.13,w*.68);b(0xd74846,-l/2,.56,0,.031,.12,w*.68);return g;
}
writeFileSync(process.argv[2],JSON.stringify({before:pack(old()),after:pack(makeVehicle('sedan','#6a7276'))}));
