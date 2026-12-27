// Mature canopy architecture, calculated from permanent neighbours at the pass.
// The real fir/pine meshes, root coordinates, needle alpha and source UVs do not
// change. Other woods, meadow, terrain, roads, lights and controls are untouched.
import * as T from './vendor/three.module.min.js';
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const gridSize=20,look=19,key=(i,j)=>i+':'+j;
export function measureStand(trees,targets){
 const index=new Map(),out=new Map();
 for(const t of trees){const k=key(Math.floor(t[0]/gridSize),Math.floor(t[2]/gridSize));if(!index.has(k))index.set(k,[]);index.get(k).push(t);}
 for(const t of targets){
  const [x,,z,,rotation,h=t[3]]=t,i=Math.floor(x/gridSize),j=Math.floor(z/gridSize);
  // The nearest top in each of eight sectors sets that side's light access.
  // A dense group of short saplings shouldn't outweigh a single tall neighbour.
  const sector=new Float64Array(8);let taller=0,total=0;
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)for(const n of index.get(key(i+a,j+b))??[]){
   if(t===n)continue;const dx=n[0]-x,dz=n[2]-z,d=Math.hypot(dx,dz),nh=n[5]??n[3];
   if(d<.1||d>=look||nh<3)continue;
   const w=1-smooth(3,look,d),rise=clamp(.45+(n[1]-t[1]+nh-h)/9,0,1);
   const angle=(Math.atan2(dz,dx)/Math.PI*4+8)%8,k=Math.floor(angle),u=angle-k,strength=w*(.26+.74*rise);
   sector[k]=Math.max(sector[k],strength*(1-.65*u));sector[(k+1)%8]=Math.max(sector[(k+1)%8],strength*(.35+.65*u));
   taller+=w*rise;total+=w;
  }
  let sx=0,sz=0,sum=0;for(let k=0;k<8;k++){const a=k*Math.PI/4;sx-=sector[k]*Math.cos(a);sz-=sector[k]*Math.sin(a);sum+=sector[k];}
  const dominance=1-(total?taller/total:0),density=sum/8;
  // The whole tree keeps its measured root. Relative adult height, not a
  // random per-instance wobble, creates emergent, main and shaded layers.
  const height=.74+.48*smooth(.16,.85,dominance),shade=clamp((density-.17)/.42,0,1);
  const mag=Math.hypot(sx,sz),stretch=.37*Math.min(1,mag/1.26),cs=Math.cos(rotation),sn=Math.sin(rotation);
  if(mag){sx*=stretch/mag;sz*=stretch/mag;}
  // Transform the measured WORLD gap bearing into the tree's yaw-local basis.
  const ax=cs*sx-sn*sz,az=sn*sx+cs*sz;
  const light=[ax,az,.15-.33*shade,.075*shade-.050];
  out.set(t,{light,height,shade,dominance});
 }return out;
}
// Calibrate once per scanned vertex. Hold the stem, root flare and branch
// insertions fixed. Directional release acts most strongly on low live branches,
// not on the leader. Wood and its attached foliage use the same smooth field.
export function limbField(x,y,z,bole){
 const r=Math.hypot(x,z);
 if(bole||r<.026||y<.035||y>1.0)return [0,0,0];
 const e=smooth(.026,.15,r)*smooth(.035,.18,y)*(1-.87*smooth(.47,.96,y));
 return [x/r*e,z/r*e,e];
}
const symbol='wmNeighbourReach';
export function prepareStrata(geometry,capacity){
 const p=geometry.attributes.position,b=geometry.attributes.wmBoleMask,n=p.count;
 if(!b||capacity<1)throw Error('Measured old-growth wood required');
 const mask=new Float32Array(n*3);let maxR=0,maxY=0;
 for(let i=0;i<n;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),v=limbField(x,y,z,b.getX(i));mask.set(v,3*i);
  maxR=Math.max(maxR,Math.hypot(x,z)*v[2]*.55);maxY=Math.max(maxY,v[2]*(.05+.037));}
 geometry.setAttribute('wmLimbField',new T.BufferAttribute(mask,3));
 geometry.setAttribute('wmGapLight',new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage));
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 geometry.boundingBox.min.x-=maxR;geometry.boundingBox.min.z-=maxR;geometry.boundingBox.max.x+=maxR;geometry.boundingBox.max.z+=maxR;
 geometry.boundingBox.min.y-=maxY;geometry.boundingBox.max.y+=maxY;geometry.boundingSphere.radius+=Math.hypot(maxR,maxY);
}
// Extra work is vertex-only. The directional term is reused by depth and
// colour. The source surfaces keep their normals, corrected for the local
// horizontal stretch before the usual normal matrix is applied.
export function applyStrataMaterial(mat){
 const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.onBeforeCompile=function(shader,renderer){prior.call(this,shader,renderer);
  shader.vertexShader='attribute vec3 wmLimbField; attribute vec4 wmGapLight;\n'+shader.vertexShader
   .replace('void main() {','void main() {\n float wmSideLight=dot(wmLimbField.xy,wmGapLight.xy); float '+symbol+'=wmSideLight+wmLimbField.z*wmGapLight.z;')
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n objectNormal.y*=1.0+'+symbol+';')
   .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.xz+=position.xz*'+symbol+'; transformed.y+=wmLimbField.z*wmGapLight.w-.10*wmSideLight;');
 };
 mat.customProgramCacheKey=()=>key+':stand-light-gap-v1';mat.needsUpdate=true;
}
// Write both the instance Y column (height profile) and shader parameters.
// The caller always writes the original annotated matrix before this helper.
// An asset arriving while the camera is still reapplies from that same base.
export function writeStrata(mesh,rows,profiles){
 const v=mesh.geometry.attributes.wmGapLight,m=mesh.instanceMatrix.array;
 for(let i=0;i<rows.length;i++){
  const f=profiles.get(rows[i]);if(!f)continue;
  const o=16*i;for(let c=4;c<=6;c++)m[o+c]*=f.height;
  v.setXYZW(i,...f.light);
 }
 v.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true;
}
