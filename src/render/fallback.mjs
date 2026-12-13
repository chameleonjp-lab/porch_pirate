// For devices without WebGL2. Rasterize the same posed, textured meshes,
// including skinning, occlusion and paint. The static plate is a separate layer.
import * as T from '../../vendor/three/three.module.min.js';
const cached=new WeakMap();
function sample(tex){
 if(!tex?.image)return null;
 if(cached.get(tex)?.version===tex.version)return cached.get(tex);
 let src=tex.image,w=src.width,h=src.height;
 if(!w||!h)return null;
 if(!src.getContext){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  c.getContext('2d').drawImage(src,0,0);src=c;
 }
 const out={w,h,rgba:src.getContext('2d').getImageData(0,0,w,h).data,flip:tex.flipY};
 out.version=tex.version;cached.set(tex,out);return out;
}
const sat=x=>Math.min(1,Math.max(0,x));
const vector=new T.Vector3(),mvp=new T.Matrix4(),clip=new T.Matrix4();
const stride=14;
export function softwareRenderer(canvas){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)return null;
 let W,pixels,depth,buffer,mem=new Float32Array(0),prev=null;
 function resize(size){
  W=Math.min(size,1200);if(W===canvas.width&&depth)return;
  canvas.width=canvas.height=W;pixels=ctx.createImageData(W,W);buffer=pixels.data;
  depth=new Float32Array(W*W);prev=null;
 }
 function render(scene,camera){
  scene.updateMatrixWorld();camera.updateMatrixWorld();
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const half=W/2;
  // In a telephoto close-up, screen-space depth slopes shrink with the
  // field of view. Recover their view-space scale from the projection.
  // Leave the wide door camera and its painted lighting unchanged.
  const projection=camera.projectionMatrix.elements;
  const closeup=camera.isPerspectiveCamera&&projection[5]>2;
  let left=W,top=W,right=0,bottom=0;
  depth.fill(1e5);
  if(prev)for(let y=prev[1];y<=prev[3];y++)buffer.fill(0,(y*W+prev[0])*4,(y*W+prev[2]+1)*4);
  const instance=new T.Matrix4(),world=new T.Matrix4();
  scene.traverseVisible(obj=>{
   if(!obj.isMesh)return;
   if(!obj.isInstancedMesh)return draw(obj,obj.matrixWorld);
   for(let i=0;i<obj.count;i++){
    obj.getMatrixAt(i,instance);
    draw(obj,world.multiplyMatrices(obj.matrixWorld,instance));
   }
  });
  function draw(obj,transform){
   const g=obj.geometry,att=g.attributes,pos=att.position,uv=att.uv,colors=att.color,idx=g.index?.array;
   const mat=obj.material;if(!mat.visible)return;
   const ink=mat.userData.ink,wet=ink?.strength?.value>0?sample(ink.mask):null;
   if(mat.transparent&&mat.opacity<.045)return;const tex=sample(mat.map),base=mat.color.clone().convertLinearToSRGB(),metal=mat.metalness??0,gloss=1-(mat.roughness??1);
   const shade=wet?ink.color.clone().convertLinearToSRGB().multiplyScalar(255):null;
   const r=255*base.r,b=255*base.b,gr=255*base.g;
   if(mem.length<pos.count*stride)mem=new Float32Array(pos.count*stride);
   const M=mem;
   mvp.multiplyMatrices(clip,transform);
   let lo=W,hi=0,up=W,down=0;
   for(let i=0,j=0;i<pos.count;i++,j+=stride){
    const point=obj.getVertexPosition(i,vector).applyMatrix4(mvp);
    const x=M[j]=(point.x+1)*half,y=M[j+1]=(1-point.y)*half;
    lo=Math.min(lo,x);hi=Math.max(hi,x);up=Math.min(up,y);down=Math.max(down,y);
    M[j+2]=point.z;M[j+3]=M[j+4]=M[j+5]=0;
    M[j+6]=colors?r*Math.sqrt(colors.getX(i)):r;
    M[j+7]=colors?gr*Math.sqrt(colors.getY(i)):gr;
    M[j+8]=colors?b*Math.sqrt(colors.getZ(i)):b;
    if(tex&&uv){M[j+9]=uv.getX(i);M[j+10]=tex.flip?1-uv.getY(i):uv.getY(i)}
    if(wet){
     const x=sat(.5+pos.getX(i)/1.22),y=sat(1-pos.getY(i)/1.8);
     M[j+11]=x*(wet.w-1);M[j+12]=y*(wet.h-1);
     M[j+13]=sat(pos.getZ(i)/.036)*sat((att.normal.getZ(i)+.22)/.42);
    }
   }
   if(!Number.isFinite(hi+lo+up+down)||hi<0||lo>=W||down<0||up>=W)return;
   left=Math.min(left,lo);right=Math.max(right,hi);top=Math.min(top,up);bottom=Math.max(bottom,down);
   const n=idx?idx.length:pos.count;
   const glass=mat.name==='Cabin glazing';
   const closedSurface=closeup&&(mat.side===T.FrontSide||obj.isSkinnedMesh&&/^Skin/.test(mat.name));
   for(let i=0;i<n;i+=3){
    const a=(idx?idx[i]:i)*stride,c=(idx?idx[i+1]:i+1)*stride,d=(idx?idx[i+2]:i+2)*stride;
    const dx=M[c]-M[a],dy=M[c+1]-M[a+1],ex=M[d]-M[a],ey=M[d+1]-M[a+1];
    const scale=closeup?half*projection[5]/Math.max(.0001,-projection[10]-M[a+2]):half*42;
    const dz=(M[c+2]-M[a+2])*scale,ez=(M[d+2]-M[a+2])*scale;
    const face=dx*ey-dy*ex;
    // A fold at the jaw has neighbours facing away from the viewer.
    // Preserve the winding of a closed surface when averaging normals.
    const sign=closedSurface||face<=0?1:-1;
    const nx=(dy*ez-ey*dz)*sign,ny=(ex*dz-dx*ez)*sign,nz=face*sign;
    const q=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
    for(let j=0;j<3;j++){
     const k=j===0?a:j===1?c:d;
     M[k+3]+=nx*q;M[k+4]+=ny*q;M[k+5]+=nz*q;
    }
   }
   for(let i=0,j=0;i<pos.count;i++,j+=stride){
    const x=M[j+3],y=M[j+4],z=M[j+5],inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
    const diffuse=closeup?sat((-.49*x-.56*y-.64*z)*inv):sat((-.72*x-.62*y-.23*z)*inv);
    const shine=Math.pow(sat((-.49*x-.47*y-.73*z)*inv),14)*gloss;
    const light=mat.isMeshBasicMaterial?1:closeup?.64+.43*diffuse-.07*y*inv+.06*metal:
     .65+.55*diffuse-.14*y*inv+.06*metal;
    const spec=shine*112+(glass?Math.max(0,-y*inv)*48:0);
    M[j+3]=light;M[j+4]=spec;
   }
   for(let i=0;i<n;i+=3){
    const a=(idx?idx[i]:i)*stride,c=(idx?idx[i+1]:i+1)*stride,d=(idx?idx[i+2]:i+2)*stride;
    // Never rasterise a projected triangle spanning the eye plane.
    if(M[a+2]>1||M[c+2]>1||M[d+2]>1)continue;
    const x0=M[a],y0=M[a+1],x1=M[c],y1=M[c+1],x2=M[d],y2=M[d+1];
    const det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
    if(Math.abs(det)<.0005)continue;
    const minX=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),maxX=Math.min(W-1,Math.max(x0,x1,x2));
    const minY=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),maxY=Math.min(W-1,Math.max(y0,y1,y2));
    const da=(y2-y0)/det,db=(y0-y1)/det,ea=(x0-x2)/det,eb=(x1-x0)/det;
    for(let y=minY;y<=maxY;y++){
     let u=da*(minX-x0)+ea*(y-y0),v=db*(minX-x0)+eb*(y-y0);
     for(let x=minX,k=y*W+x;x<=maxX;x++,u+=da,v+=db,k++){
      const w=1-u-v;
      if(u<-.0001||v<-.0001||w<-.0001)continue;
      const z=M[a+2]*w+M[c+2]*u+M[d+2]*v;
      if(z>1||z<0||z>depth[k])continue;
      let mask=1;
      if(!mat.colorWrite){depth[k]=z;buffer[k*4+3]=0;continue}
      let rr=M[a+6]*w+M[c+6]*u+M[d+6]*v,gg=M[a+7]*w+M[c+7]*u+M[d+7]*v,bb=M[a+8]*w+M[c+8]*u+M[d+8]*v;
      if(tex&&uv){
       const fx=sat(M[a+9]*w+M[c+9]*u+M[d+9]*v),fy=sat(M[a+10]*w+M[c+10]*u+M[d+10]*v);
       const o=(((fx*(tex.w-1))|0)+((fy*(tex.h-1))|0)*tex.w)*4;
       if(mat.transparent)mask=tex.rgba[o+3]/255;
       rr*=tex.rgba[o]/255;gg*=tex.rgba[o+1]/255;bb*=tex.rgba[o+2]/255;
      }
      let spec=M[a+4]*w+M[c+4]*u+M[d+4]*v;
      let glow=0;
      if(wet){
       const loc=Math.round(M[a+11]*w+M[c+11]*u+M[d+11]*v)+Math.round(M[a+12]*w+M[c+12]*u+M[d+12]*v)*wet.w;
       const load=sat((wet.rgba[loc*4+3]/255)*ink.strength.value*(M[a+13]*w+M[c+13]*u+M[d+13]*v));
       rr+=(shade.r-rr)*load;gg+=(shade.g-gg)*load;bb+=(shade.b-bb)*load;spec*=1+load;glow=(ink.glow?.value||0)*load*.66;
      }
      const h=M[a+3]*w+M[c+3]*u+M[d+3]*v+glow;
      const alpha=mat.transparent?mat.opacity*mask:1;
      if(alpha<.01)continue;
      if(mat.depthWrite)depth[k]=z;
      const old=buffer[k*4+3]/255*(1-alpha),sum=alpha+old||1;
      buffer[k*4]=((rr*h+spec)*alpha+old*buffer[k*4])/sum;
      buffer[k*4+1]=((gg*h+spec)*alpha+old*buffer[k*4+1])/sum;
      buffer[k*4+2]=((bb*(h+.032)+spec)*alpha+old*buffer[k*4+2])/sum;buffer[k*4+3]=255*sum;
     }
    }
   }
  }
  const now=[Math.max(0,Math.floor(left)),Math.max(0,Math.floor(top)),Math.min(W-1,Math.ceil(right)),Math.min(W-1,Math.ceil(bottom))];
  const [x,y,r,b]=prev?now.map((v,i)=>i<2?Math.min(v,prev[i]):Math.max(v,prev[i])):now;
  if(r>=x&&b>=y)ctx.putImageData(pixels,0,0,x,y,r-x+1,b-y+1);
  prev=now;
 }
 return {render,resize};
}
