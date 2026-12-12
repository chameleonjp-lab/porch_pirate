import * as T from '../../vendor/three/three.module.min.js';
// Procedural original materials. Small recycled textures; no remote media.
const BASE={
 grass:{rgb:[83,114,65],rough:.98,n:31}, asphalt:{rgb:[71,76,73],rough:.92,n:28},
 stone:{rgb:[143,145,133],rough:.88,n:26}, wood:{rgb:[173,154,131],rough:.79,n:15},
 fabric:{rgb:[180,181,169],rough:.94,n:23}, skin:{rgb:[227,190,162],rough:.61,n:10},
 carton:{rgb:[193,155,111],rough:.84,n:24}
};
export function materials(){
 const cache=new Map();
 for(const [name,p] of Object.entries(BASE)){
  const dim=128,c=document.createElement('canvas');c.width=c.height=dim;const ctx=c.getContext('2d');if(!ctx)continue;
  const img=ctx.createImageData(dim,dim);
  for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
   const f=noise(x,y),micro=(f-.5)*p.n;
   const broad=(Math.sin(x*.13+y*.087)+Math.sin(y*.23-x*.056))*p.n*.14;
   const grain=name==='wood'?(Math.sin(y*.79+Math.sin(x*.038)*4)+Math.sin(y*1.75-x*.07))*3:name==='fabric'?(((x&1)+(y&1))-1)*3:0;
   const speck=(name==='asphalt'&&f>.970?18:0)+(name==='grass'&&f>.95?14:0);
   const i=(y*dim+x)*4;for(let k=0;k<3;k++)img.data[i+k]=p.rgb[k]+micro+broad+grain+speck;img.data[i+3]=255;
  }
  ctx.putImageData(img,0,0);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=2;
  map.repeat.set(name==='grass'?6:name==='asphalt'?8:name==='wood'?2:1,name==='grass'?6:name==='asphalt'?3:name==='wood'?2:1);
  cache.set(name,{map,roughness:p.rough});
 }
 return cache;
}
export function noise(x,y){
 let q=Math.imul(x+11,1597334677)^Math.imul(y+19,3812015801);q=Math.imul(q^(q>>>16),2246822519);return ((q^(q>>>13))>>>0)/4294967296;
}
export const vehicleProfiles={
 sedan:{length:4.65,width:1.8,height:1.44,deck:[[-2.30,.38],[-2.27,.59],[-2.05,.78],[-1.35,.82],[-.95,1.03],[-.55,1.37],[.55,1.39],[1.08,1.00],[1.5,.84],[2.05,.77],[2.27,.64],[2.30,.43]]},
 minivan:{length:5.1,width:1.98,height:1.75,deck:[[-2.50,.40],[-2.47,1.23],[-2.31,1.61],[-1.72,1.70],[.84,1.71],[1.30,1.64],[1.65,1.38],[1.96,1.11],[2.31,.94],[2.48,.75],[2.5,.43]]},
 suv:{length:4.85,width:1.92,height:1.72,deck:[[-2.39,.41],[-2.33,1.17],[-2.18,1.56],[-1.78,1.67],[.70,1.65],[1.30,1.40],[1.51,1.10],[2.17,.90],[2.38,.64],[2.39,.43]]}
};
export function bodyGeometry(p){
 const shape=new T.Shape();shape.moveTo(p.deck[0][0],p.deck[0][1]);
 p.deck.slice(1).forEach(([x,y])=>shape.lineTo(x,y));shape.closePath();
 const g=new T.ExtrudeGeometry(shape,{depth:p.width-.16,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.064,bevelThickness:.075,curveSegments:3});
 g.translate(0,0,-(p.width-.16)/2);g.computeBoundingBox();return g;
}
export function makeVehicle(type,color){
 const p=vehicleProfiles[type],g=new T.Group(),w=p.width,l=p.length;
 const trim=new T.MeshStandardMaterial({color:'#272724',roughness:.81});
 const paint=new T.MeshPhysicalMaterial({color,metalness:.45,roughness:.35,clearcoat:.66,clearcoatRoughness:.34});
 const glass=new T.MeshPhysicalMaterial({name:"Cabin glazing",color:'#37494c',metalness:.3,roughness:.29,clearcoat:.73});
 const bumper=new T.MeshStandardMaterial({color:'#2d302d',roughness:.82});
 const lens=new T.MeshStandardMaterial({color:'#eadaca',roughness:.23,emissive:'#956c47',emissiveIntensity:.18});
 const tailLamp=new T.MeshStandardMaterial({color:'#a53631',roughness:.35,emissive:'#75251d',emissiveIntensity:.34});
 const metal=new T.MeshStandardMaterial({color:'#a8aca7',metalness:.66,roughness:.31});
 const rubber=new T.MeshStandardMaterial({color:'#252522',roughness:.97});
 const body=new T.Mesh(bodyGeometry(p),paint);g.add(body);
 function box(mat,x,y,z,a,b,c){const m=new T.Mesh(new T.BoxGeometry(a,b,c),mat);m.position.set(x,y,z);g.add(m);return m}
 function panel(poly,z,mat){
  const shape=new T.Shape(poly.map(([x,y])=>new T.Vector2(x,y)));
  const m=new T.Mesh(new T.ShapeGeometry(shape),mat.clone());m.material.side=T.DoubleSide;m.position.z=z;g.add(m);
 }
 for(const sign of [-1,1]){
  const side=sign*(w*.5+.011);
  if(type==='sedan'){
   panel([[-1.16,.90],[-.53,1.32],[-.07,1.32],[-.08,.92]],side,glass);
   panel([[.0,.91],[.03,1.32],[.56,1.31],[1.01,.95]],side,glass);
  }else {
   panel([[-2.03,1.18],[-1.94,p.height-.1],[-.7,p.height-.1],[-.72,1.17]],side,glass);
   panel([[-.63,1.14],[-.6,p.height-.1],[.55,p.height-.12],[.56,1.13]],side,glass);
   panel([[.67,1.14],[.66,p.height-.15],[1.42,1.24],[1.39,1.12]],side,glass);
  }
  for(const x of [-.91,.25])box(metal,x,.84,side,.18,.027,.02);
  box(trim,-.16,.52,side,l*.71,.041,.025);
  box(paint,1.01,type==='sedan'?1.05:1.25,sign*(w*.58),.21,.105,.16);
  box(lens,l*.485,.67,sign*w*.35,.065,.116,.24);
  box(tailLamp,-l*.485,.65,sign*w*.34,.08,.14,.23);
  for(const x of [-l*.314,l*.315]){
   const rim=new T.Mesh(new T.CylinderGeometry(.178,.178,.19,18),metal);
   const tire=new T.Mesh(new T.TorusGeometry(.247,.073,9,24),rubber);
   tire.position.set(x,.313,sign*(w*.475));g.add(tire);
   rim.rotation.x=Math.PI/2;rim.position.set(x,.312,sign*(w*.489));g.add(rim);
   for(let i=0;i<6;i++){const a=i*Math.PI/3;const bar=box(trim,x+Math.cos(a)*.102,.312+Math.sin(a)*.102,sign*w*.54,.027,.11,.014);bar.rotation.z=a-Math.PI/2;}
  }
 }
 function slopedGlass(a,b,front){
  const dx=b[0]-a[0],dy=b[1]-a[1],m=Math.hypot(dx,dy),nx=(front?-dy:dy)/m,ny=(front?dx:-dx)/m,off=.082;
  const x1=a[0]+nx*off,y1=a[1]+ny*off,x2=b[0]+nx*off,y2=b[1]+ny*off,z=w*.422;
  const d=new T.BufferGeometry();d.setAttribute('position',new T.Float32BufferAttribute([x1,y1,-z,x2,y2,-z*.97,x2,y2,z*.97,x1,y1,-z,x2,y2,z*.97,x1,y1,z],3));d.computeVertexNormals();
  const mtl=glass.clone();mtl.side=T.DoubleSide;g.add(new T.Mesh(d,mtl));
 }
 if(type==='sedan'){slopedGlass([.59,1.375],[1.056,1.018],true);slopedGlass([-1.26,.87],[-.60,1.33],false)}
 else {slopedGlass([1.33,1.60],[1.92,1.13],true)}
 for(const x of [-l*.485,l*.485]){box(bumper,x,.43,0,.088,.115,w*.93);box(metal,x,.565,0,.065,.055,.36)}
 box(trim,l*.485,.68,0,.065,.142,w*.43);
 for(let i=0;i<5;i++)box(metal,l*.5,.628+i*.024,0,.014,.007,w*.405);
 for(const z of [-w*.35,w*.35]){box(lens,l*.497,.679,z,.025,.065,.23);box(tailLamp,-l*.497,.658,z,.024,.075,.23)}
 g.userData.surface=body;
 return g;
}
