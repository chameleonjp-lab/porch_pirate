import * as T from '../../vendor/three/three.module.min.js';
import {randomStream} from '../game/paint-contact.mjs';
import {mix,offset,smooth} from '../animation/stride.mjs';
import {CAM} from './doorcam.mjs';

// One pool of camera-facing segments. A dim outer penumbra surrounds the
// fine white channel. Keep depth testing so branches can pass behind a limb.
export function makeCurrent(){
 const root=new T.Group(),capacity=540;
 const keyLight=new T.PointLight(0x77bdff,0,2.5,1.74);root.add(keyLight);
 const layers=[[0x4324ec,10,.139],[0x367dff,4.1,.425],[0xd9fdff,1,1]].map(([color,scale,power],index)=>{
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
  const ix=[];
  for(let j=0;j<capacity;j++){const v=4*j;ix.push(v,v+1,v+2,v+1,v+2,v+3)}
  geo.setIndex(ix);geo.setAttribute('position',pos);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide,
   blending:index===2?T.NormalBlending:T.AdditiveBlending,toneMapped:false}));
  mesh.frustumCulled=false;mesh.renderOrder=25+index;root.add(mesh);
  return {mesh,scale,power,pos};
 });
 const left=new T.Vector3(),right=new T.Vector3(),view=new T.Vector3(),axis=new T.Vector3(),edge=new T.Vector3();
 let used=0;
 function strip(a,b,w,h){
  if(used>=capacity)return;
  left.fromArray(a);right.fromArray(b);axis.subVectors(right,left);
  view.fromArray(CAM.from).sub(left);edge.crossVectors(axis,view).normalize();
  axis.normalize().multiplyScalar(w*.45);left.sub(axis);right.add(axis);
  for(const {scale,pos} of layers){
   const n=used*4;
   for(let s=0;s<2;s++){
    const r=scale*(s?1:-1);
    pos.setXYZ(n+s,left.x+w*r*edge.x,left.y+w*r*edge.y,left.z+w*r*edge.z);
    pos.setXYZ(n+2+s,right.x+h*r*edge.x,right.y+h*r*edge.y,right.z+h*r*edge.z);
   }
  }
  used++;
 }
 function update(p,t,reduced){
  root.visible=p.shock>.018;
  if(!root.visible)return;
  used=0;
  const seed=Math.floor((reduced?0:t)*18);
  const random=randomStream((seed+31)*9173),jitter=()=>(random()-.5)*2;
  const intensity=p.shock*(reduced?.54:.83+.115*Math.sin(t*22)+.05*Math.cos(t*45));
  const front=(v,d,side=0)=>offset(v,p.yaw,side,0,d);
  const source=mix(p.dispatch.origin,front(p.shoulder,.315),smooth((t-.29)/.28));
  keyLight.position.fromArray(source);keyLight.position.z+=.195;keyLight.intensity=intensity*(reduced?.16:.85);
  function arc(a,b,r,depth=0){
   const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
   if(length<.025)return;
   const n=depth?5:Math.min(17,Math.max(6,Math.ceil(length/.036)));
   const bend=Math.min(.085,length*.153)*(depth?.56:1),bow=jitter()*bend;
   let prev=a;
   for(let j=1;j<=n;j++){
    const u=j/n,s=Math.sin(Math.PI*u),end=j===n;
    const q=mix(a,b,u);
    if(!end){
     q[0]+=s*bow+jitter()*bend*.55;
     q[1]+=jitter()*bend*.47;
     q[2]+=s*bend*.61+jitter()*bend*.41;
    }
    const w=r*(depth?1-.87*u:.85+.32*random());
    strip(prev,q,w,w*.88);
    if(!depth&&!reduced&&j>1&&j<n-1&&random()<.135){
     const tip=mix(q,b,.24);
     tip[0]+=.136*jitter();tip[1]+=.124*jitter();tip[2]+=.086*jitter();
     arc(q,tip,w*.51,1);
    }
    prev=q;
   }
  }
  for(let j=0;j<2;j++){
   const k=2*j-1;
   const w=(.0054+.0026*random())*(reduced?.82:1);
   const palm=front(p.hands[j],.055),elbow=front(p.elbows[j],.109,k*.055);
   const arm=front(p.shoulders[j],.132,k*.061),ribs=front(p.chest,.211,k*.183);
   const belt=front(p.hips,.166,k*.158),leg=front(p.knees[j],.142,k*.067);
   const ankle=front(p.feet[j],.127,k*.056);
   arc(source,palm,w);arc(palm,elbow,w*.82);arc(elbow,arm,w*.9);
   arc(arm,ribs,w);arc(ribs,belt,w*.77);
   if(!reduced&&t>.26+j*.083){arc(belt,leg,w*.66);arc(leg,ankle,w*.68)}
   if(!reduced&&random()>.41)arc(arm,front(p.head,.015,k*.165),w*.46);
  }
  if(!reduced)for(let i=0;i<14;i++){
   const age=(t*3.9+i*.618)%1;
   const r=randomStream(3691*i+81),d=[(r()-.5)*1.44,r()*1.17-.31,r()*.56];
   const point=u=>[source[0]+u*d[0],source[1]+u*d[1]-.76*u*u,source[2]+u*d[2]];
   strip(point(age),point(age+.046),.0037*(1-age),.0004);
  }
  for(const {mesh,power,pos} of layers){
   mesh.material.opacity=Math.min(1,intensity*power*1.21);
   mesh.geometry.setDrawRange(0,used*6);pos.array.fill(0,used*12);pos.needsUpdate=true;
  }
 }
 return {root,update};
}
