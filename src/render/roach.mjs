import * as T from '../../vendor/three/three.module.min.js';

// Model space: +Y is the head, +Z is the top of the shell. The whole
// cockroach (including feet, feelers and two wing covers) uses one material.
export function roachGeometry(phase,air){
 const positions=[],colors=[],indices=[];
 function vertex(x,y,z,color){
  positions.push(x,y,z);colors.push(...new T.Color(color).toArray());
 }
 function oval(x,y,z,w,h,d,tone,spread=0){
  const base=positions.length/3;
  for(let j=0;j<=4;j++){
   const theta=Math.PI*(j/4-.5),r=Math.cos(theta),dy=h*Math.sin(theta);
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    vertex(x+w*r*Math.cos(a)+spread*dy,y+dy,z+d*r*Math.sin(a),tone);
    if(j){
     const p=base+(j-1)*8+i,q=base+(j-1)*8+(i+1)%8;
     indices.push(p,p+8,q,q,p+8,q+8);
    }
   }
  }
 }
 function wire(path,width,color){
  let prev;
  for(let i=0;i<path.length;i++){
   const [x,y,z]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)];
   const k=width*(1-.74*i/(path.length-1))/Math.hypot(b[0]-a[0],b[1]-a[1]);
   const u=(a[1]-b[1])*k,v=(b[0]-a[0])*k;
   const p=positions.length/3;
   vertex(x+u,y+v,z,color);vertex(x-u,y-v,z,color);vertex(x,y,z+width,color);
   if(i)for(let j=0;j<3;j++){
    const l=(j+1)%3;
    indices.push(prev+j,p+j,p+l,prev+j,p+l,prev+l);
   }
   prev=p;
  }
 }
 oval(0,-.096,.062,.208,.418,.117,0x0d090a);
 oval(0,.245,.097,.179,.17,.112,0x161115);
 oval(0,.39,.063,.119,.106,.078,0x09080a);
 const swing=Math.sin(phase*Math.PI/2);
 for(const k of [-1,1]){
  oval(k*.083,-.142,.126,.102,.36,.072,0x211619,-.046*k);
  wire([[k*.078,.41,.09],[k*.21,.59,.09],[k*(.39+.04*swing),.79,.08],[k*(.51+.11*swing),.99-.08*k*swing,.016]],.016,0x0a0706);
  for(let j=0;j<3;j++){
   const y=.207-.186*j,sweep=.13*swing*k*(j===1?-1:1),slope=.22-.246*j;
   wire([[.101*k,y,.049],[k*(.273+.033*j),y+slope*.34+sweep,.077],
    [k*(.36+.043*j),y+slope+sweep,-.051],[k*(.41+.044*j),y+slope*1.22+sweep,-.055]],.033,0x120b0b);
  }
  if(air){
   const tip=k*(.73+.24*swing),z=.28-.44*swing;
   const a=positions.length/3;
   for(const [u,v,w] of [[.076*k,.19,.17],[tip*.86,.08,z],[tip,-.22,z],[tip*.69,-.43,z],[.16*k,-.27,.15]]){
    vertex(u,v,w,0x493332);
   }
   indices.push(a,a+1,a+2,a,a+2,a+3,a,a+3,a+4);
   wire([[.076*k,.19,.17],[tip*.86,.08,z],[tip,-.22,z]],.022,0x150c0b);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeVertexNormals();return g;
}
