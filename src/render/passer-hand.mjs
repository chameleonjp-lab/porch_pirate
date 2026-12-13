import * as T from '../../vendor/three/three.module.min.js';

// The open hand and the closed grip have different silhouettes. Keep the
// original left hand and the shared source geometry untouched.
export function gripVariant(avatar){
 let hands;
 avatar.traverse(o=>{if(o.isSkinnedMesh&&o.material.name==='Hands')hands=o});
 if(!hands)return null;
 const original=hands.geometry;
 let left;
 return {
  use(closed){
   if(closed&&!left){
    left=original.clone();
    const vertices=left.attributes.position,triangles=left.index.array,kept=[];
    for(let i=0;i<triangles.length;i+=3){
     if(vertices.getX(triangles[i])>0)kept.push(triangles[i],triangles[i+1],triangles[i+2]);
    }
    left.setIndex(kept);
   }
   hands.geometry=closed?left:original;
  },
  dispose(){left?.dispose();hands.geometry=original}
 };
}

// A single lightweight mesh in handle coordinates. +Z runs from the
// hanging loop toward the bowl. The palm and thumb straddle the grip,
// with four successive knuckles along the cylinder.
export function closedHand(){
 const xyz=[],faces=[],tint=[];
 function add(g,color){
  const start=xyz.length/3,p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   xyz.push(p.getX(i),p.getY(i),p.getZ(i));
   tint.push(color,color,color);
  }
  for(const i of g.index.array)faces.push(start+i);
  g.dispose();
 }
 function cushion(x,y,z,w,h,d,rx,rz,shade=1){
  add(new T.SphereGeometry(1,16,10).scale(w,h,d).rotateX(rx).rotateZ(rz).translate(x,y,z),shade);
 }
 function curve(points,radius,shade){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const g=new T.TubeGeometry(path,18,radius,10,false);
  add(g,shade);
  for(const p of [points[0],points.at(-1)])cushion(...p,radius,radius,radius,0,0,shade);
 }
 // Wrist tapers into the sleeve. Leave the space inside the grip hollow.
 cushion(0,-.044,-.052,.035,.027,.044,-.20,0);
 cushion(.007,-.038,-.013,.046,.022,.065,-.18,.09);
 cushion(.028,-.019,.009,.022,.027,.051,.06,.25);
 for(let i=0;i<4;i++){
  const z=.046-.022*i,r=.0119-i*.00052,s=i===3?.84:1;
  curve([[.026,-.027,z-.01],[.036,-.005,z-.005],[.031,.019,z],
    [.014,.039,z-.002],[-.009,.041,z-.004],[-.026*s,.031,z-.007],[-.032*s,.018,z-.008]],r,1-i*.022);
 }
 cushion(-.023,-.029,.002,.022,.020,.043,-.25,-.34);
 curve([[-.019,-.038,-.016],[-.036,-.022,.003],[-.04,-.005,.021],
  [-.038,.013,.031],[-.031,.028,.033],[-.020,.039,.029]],.0145,1.04);
 cushion(-.026,.046,.029,.010,.0035,.008,0,.57,1.16);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 geometry.setIndex(faces);geometry.computeVertexNormals();
 const hand=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xd68c67,vertexColors:true,roughness:.78}));
 hand.name='Closed right hand';hand.castShadow=true;
 return hand;
}
