import * as T from '../../vendor/three/three.module.min.js';

// Half-pattern in millimetres relative to Chest. From centre back, each
// course wraps over a shoulder to the zip. The lining turns out over the
// rolled edge and drops into the gathered cloth on the back.
const courses=[
 // Neck seam and shaded lining
 [[0,202,32],[41,202,40],[62,191,58],[79,181,90],[82,159,148],[52,147,186],[9,133,206]],
 [[0,243,1],[59,240,7],[93,226,34],[103,211,86],[92,200,145],[58,177,190],[12,156,209]],
 [[0,158,-53],[63,172,-44],[106,188,0],[119,205,78],[107,203,140],[69,178,194],[13,155,217]],
 [[0,88,-97],[69,121,-92],[117,170,-32],[131,218,66],[112,213,147],[72,183,205],[13,147,226]],
 [[0,94,-127],[76,126,-113],[134,189,-43],[142,227,56],[120,221,151],[72,183,214],[8,140,234]],
 // A thick, folded binding
 [[0,128,-156],[83,163,-130],[146,212,-52],[154,239,54],[129,225,152],[75,186,221],[6,136,242]],
 [[0,130,-168],[87,166,-142],[152,213,-64],[165,234,53],[137,219,155],[79,178,229],[7,128,247]],
 [[0,112,-172],[95,148,-154],[161,196,-76],[172,218,54],[145,205,158],[86,165,235],[9,109,248]],
 [[0,102,-164],[96,137,-146],[160,181,-72],[171,203,47],[151,192,153],[86,151,229],[10,103,241]],
 // Fold below the binding, then the two sides meet in a soft point
 [[0,59,-168],[95,96,-150],[165,153,-87],[178,192,39],[163,175,143],[104,136,225],[11,93,240]],
 [[0,28,-150],[91,57,-132],[159,123,-85],[174,174,26],[154,163,124],[113,126,207],[16,80,232]],
 [[0,-13,-165],[91,16,-145],[162,90,-103],[188,156,5],[167,158,113],[117,111,208],[20,77,236]],
 [[0,-75,-154],[79,-35,-132],[149,52,-86],[185,136,-10],[160,134,103],[121,98,194],[29,70,225]],
 [[0,-124,-139],[66,-83,-120],[128,1,-76],[174,108,-9],[146,115,95],[109,90,187],[34,68,220]],
 [[0,-142,-114],[60,-107,-96],[117,-27,-63],[161,80,-12],[129,91,80],[97,85,176],[42,66,205]],
 [[0,-132,-59],[52,-98,-52],[101,-28,-28],[129,76,19],[119,94,92],[91,91,155],[43,74,176]]
];
const light=[.6,.78,.44,.26,.56,1.16,1.38,1.11,.56,1.07,.67,1.12,.95,.86,.69,.45];
const cuts={
 sprinter:[1,.88,.96,-.12],car_team:[1.025,1.02,1,.12],
 boss:[1.09,1.1,1.10,.21],cautious:[.98,1.04,1.02,-.22]
};
const curve=points=>new T.CatmullRomCurve3(points,false,'catmullrom',.5);
const across=48,down=(courses.length-1)*2;
export function foldedHood(id,cloth){
 const [width,length,depth,bias]=cuts[id];
 const rows=courses.map(line=>{
  const half=line.map(p=>new T.Vector3(...p));
  return curve([...half.slice(1).reverse().map(p=>new T.Vector3(-p.x,p.y,p.z)),...half]);
 });
 const geo=new T.BufferGeometry(),points=[],colors=[],index=[];
 const shade=curve(light.map((v,i)=>new T.Vector3(v,i,0)));
 for(let i=0;i<=across;i++){
  const u=i/across,band=curve(rows.map(row=>row.getPoint(u)));
  const side=u*2-1;
  for(let j=0;j<=down;j++){
   const v=j/down,p=band.getPoint(v),back=T.MathUtils.smoothstep(-p.z,30,115);
   const fold=back*T.MathUtils.smoothstep(v,.44,.78);
   const s=side+.018*Math.sin(v*9)+bias*.13*(v-.42);
   // Pleats converge towards the draped tip. Keep the top edge fitted to
   // the neck, and grade the chest facing for each coat.
   const ripple=Math.sin(s*42+v*7)*.38+Math.cos(s*24-v*3)*.62;
   p.x=p.x*width+bias*fold*64;
   p.y+=back*(bias*side*146+5*Math.sin(side*16+v*4));
   if(p.y<0)p.y*=length;
   if(p.z<0)p.z=p.z*depth-fold*15*ripple;
   // Trim the loose fabric around the shoulder line. Leave the neck
   // seam and the front facing (including the drawcord anchors) in place.
   const loose=T.MathUtils.smoothstep(v,.08,.36)*(1-T.MathUtils.smoothstep(p.z,60,205));
   p.x*=1-.15*loose;
   p.y+=(158-p.y)*loose*(.14+.10*back);
   if(p.z<0)p.z*=1-.15*loose;
   if(id==='cautious'){
    // Sink the lower facing into the down collar. The rolled rim crosses
    // at the zip, with clearance for a turned chin above the neckline.
    const front=T.MathUtils.smoothstep(p.z,112,213);
    const edge=T.MathUtils.smoothstep(Math.abs(side),.74,1);
    p.x*=1-.13*front;
    p.x-=Math.sign(side)*edge*8;
    p.y-=T.MathUtils.smoothstep(p.z,0,116)*(18+edge*10);
    const face=232+(135-p.y)*.59-.0012*p.x*p.x;
    const rim=15*Math.sin(v*Math.PI*1.28)-55*T.MathUtils.smoothstep(v,.5,.84);
    p.z+=front*(face+rim-p.z);
    p.y-=28*(1-front)*(1-T.MathUtils.smoothstep(v,0,.24));
   }
   points.push(p.x*.001,p.y*.001,p.z*.001);
   const brightness=shade.getPoint(v).x*(1+fold*ripple*.25+.03*Math.sin(15*i+7*j));
   colors.push(brightness,brightness,brightness);
   if(i&&j){
    const d=i*(down+1)+j,a=d-down-2,b=a+1,c=d-1;
    index.push(a,c,b,b,c,d);
   }
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(index);geo.computeVertexNormals();
 const material=new T.MeshStandardMaterial({color:cloth,vertexColors:true,side:T.DoubleSide,roughness:.95});
 const hood=new T.Mesh(geo,material);hood.name='Folded hood';
 const seam=[];
 for(let j=8*2;j<=14*2;j++){
  const p=new T.Vector3().fromBufferAttribute(geo.attributes.position,(across/2)*(down+1)+j);
  p.z-=.001;seam.push(p);
 }
 const thread=new T.MeshStandardMaterial({color:new T.Color(cloth).multiplyScalar(.62),roughness:1});
 hood.add(new T.Mesh(new T.TubeGeometry(curve(seam),20,.0022,5,false),thread));
 return hood;
}
