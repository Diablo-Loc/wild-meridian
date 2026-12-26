// Old-growth source-derived trunk topology and real fir/pine bark, no new
// plant, draw call, shader sampler, or leaf vertex. Optional atomic swap.
import * as T from './vendor/three.module.min.js';
const base=new URL('./media/old-growth/',import.meta.url);
// Match the pre-existing stand budget. Large first-load shader compiles can
// delay image-decode callbacks on integrated/software renderers. HTTP 404
// still falls back at once, without waiting for this upper bound.
const assetTimeout=60000,species=['fir','pine'],levels=['near','mid'];
const branchUV={fir:[16/1344,.34,512/1344,.64],pine:[16/1088,16/544,512/1088,512/544]};
export function decodeBole(buf){
 if(!(buf instanceof ArrayBuffer)||buf.byteLength<12||buf.byteLength>180000)throw Error('invalid bole byte length');
 const d=new DataView(buf),v=d.getUint32(4,true),n=d.getUint32(8,true);
 if(d.getUint32(0,false)!==0x574d4232||v<8||v>6000||n<24||n%3||n/3>2000||12+v*44+n*2!==buf.byteLength)throw Error('invalid bole header');
 const p=new Float32Array(v*3),no=new Float32Array(v*3),uv=new Float32Array(v*2),radial=new Float32Array(v*2),part=new Uint8Array(v),ix=new Uint16Array(n);
 for(let i=0;i<v;i++){for(let j=0;j<3;j++){p[i*3+j]=d.getFloat32(12+i*44+j*4,true);no[i*3+j]=d.getFloat32(24+i*44+j*4,true);}uv[i*2]=d.getFloat32(36+i*44,true);uv[i*2+1]=d.getFloat32(40+i*44,true);radial[i*2]=d.getFloat32(44+i*44,true);radial[i*2+1]=d.getFloat32(48+i*44,true);part[i]=d.getUint8(52+i*44);}
 for(let i=0;i<n;i++){ix[i]=d.getUint16(12+v*44+i*2,true);if(ix[i]>=v)throw Error('invalid bole index');}
 if(![p,no,uv,radial].every(a=>a.every(Number.isFinite))||p.some(a=>Math.abs(a)>1.1)||no.some(a=>Math.abs(a)>1.01)||uv.some(a=>Math.abs(a)>32)||radial.some(a=>Math.abs(a)>.09)||part.some(a=>a>1))throw Error('invalid bole metric');
 return {p,no,uv,radial,part,ix};
}
// Keep original crown positions, normals, UVs and branch topology. Replace ONLY part 1
// (the original scanned trunk) and keep its consecutive triangle interval.
export function replaceBole(original,stem,k){
 const attr=original.attributes,old=attr.wmPart,oldIndex=original.index.array,n=old.count,oldIds=[],oldBole=[],newIndex=[],ids=new Int32Array(n).fill(-1);
 for(let i=0;i<n;i++)if(old.getX(i)===1)oldBole.push(i);else{ids[i]=oldIds.length;oldIds.push(i);}
 if(!oldBole.length)throw Error('no original bole');
 const offset=oldIds.length,count=stem.p.length/3,newCounts=offset+count;let replaced=false,previousFaces=0;
 for(let i=0;i<oldIndex.length;i+=3){
  const a=oldIndex[i],b=oldIndex[i+1],c=oldIndex[i+2],bole=old.getX(a)===1;
  if((old.getX(b)===1)!==bole||(old.getX(c)===1)!==bole)throw Error('mixed part triangle');
  if(!bole)newIndex.push(ids[a],ids[b],ids[c]);
  else{previousFaces++;if(!replaced){for(const j of stem.ix)newIndex.push(j+offset);replaced=true;}}
 }
 if(!replaced||stem.ix.length/3>previousFaces)throw Error('bole cannot increase geometry');
 const g=new T.BufferGeometry();
 for(const [key,a]of Object.entries(attr)){
  const values=new a.array.constructor(newCounts*a.itemSize),size=a.itemSize;
  for(let k=0;k<oldIds.length;k++)for(let j=0;j<size;j++)values[k*size+j]=a.array[oldIds[k]*size+j];
  if(key==='position')values.set(stem.p,offset*3);else if(key==='normal')values.set(stem.no,offset*3);else if(key==='uv'){
   // Original branch map and restored root map share a padded 2D atlas.
   const [u,v,w,h]=branchUV[k];for(let j=0;j<oldIds.length;j++)if(old.getX(oldIds[j])===0){values[j*2]=u+values[j*2]*w;values[j*2+1]=v+values[j*2+1]*h;}values.set(stem.uv,offset*2);
  }else if(key==='wmPart')values.set(stem.part,offset);
  else if(key==='wmOpenSky'){
   // Carry the source's baked light exposure to replacement woody vertices.
   // Nearest source points at the same height; no new shading approximation
   // for the millions of crown fragments.
   for(let j=0;j<count;j++){let best=Infinity,t=oldBole[0];for(const i of oldBole){const q=attr.position.array,dx=q[i*3]-stem.p[j*3],dy=q[i*3+1]-stem.p[j*3+1],dz=q[i*3+2]-stem.p[j*3+2],d=dx*dx+4*dy*dy+dz*dz;if(d<best){best=d;t=i;}}values[offset+j]=a.array[t];}
  }else throw Error('unsupported original tree attribute '+key);
  g.setAttribute(key,new T.BufferAttribute(values,size,a.normalized));
 }
 const displacement=new Float32Array(newCounts*2),mask=new Uint8Array(newCounts);displacement.set(stem.radial,offset*2);mask.fill(1,offset);
 g.setAttribute('wmBoleOffset',new T.BufferAttribute(displacement,2));g.setAttribute('wmBoleMask',new T.BufferAttribute(mask,1));
 // Real lower root albedo is darker and moss-covered. Taper that actual
 // source-to-scan boundary in vertex colour, already carried by instanced
 // diffuse shading. The crown and old branch colours remain exactly white.
 const colors=new Float32Array(newCounts*3).fill(1);
 for(let j=0;j<count;j++)if(stem.part[j]===1){const t=Math.max(0,Math.min(1,(stem.p[j*3+1]-.023)/.12)),l=.44+.56*t*t*(3-2*t);colors.fill(l,(offset+j)*3,(offset+j+1)*3);}
 g.setAttribute('color',new T.BufferAttribute(colors,3));
 g.setIndex(newIndex);g.computeBoundingBox();g.computeBoundingSphere();g.userData.boleFaces=stem.ix.length/3;g.userData.oldBoleFaces=previousFaces;return g;
}
export async function loadOldGrowth(fetchFn,loader){
 const tasks=species.flatMap(k=>[
  ...levels.map(l=>[k+'-'+l,async()=>{const r=await fetchFn(new URL(k+'-'+l+'.bin',base),{mode:'same-origin',signal:AbortSignal.timeout(assetTimeout)});if(!r.ok)throw Error('bole model unavailable');return decodeBole(await r.arrayBuffer());}]),
  ...['bark','normal','wood-atlas'].map(l=>[k+'-'+l,async()=>{let timer,expired=false;try{const tex=await Promise.race([Promise.resolve().then(()=>loader(new URL(k+'-'+l+'.webp',base))).then(t=>{if(expired){t.dispose();throw Error('expired bark');}return t;}),new Promise((_,rej)=>timer=setTimeout(()=>{expired=true;rej(Error('bark timeout'));},assetTimeout))]);tex.colorSpace=l==='normal'?T.NoColorSpace:T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;return tex;}finally{clearTimeout(timer);}}])
 ]);
 const results=await Promise.allSettled(tasks.map(async([key,run])=>[key,await run()]));
 if(results.some(r=>r.status==='rejected')){for(const r of results)if(r.status==='fulfilled')r.value[1].dispose?.();return null;}
 return Object.fromEntries(results.map(r=>r.value));
}
export function disposeGrowth(g){if(g)for(const o of Object.values(g))o.dispose?.();}
const rnd=(x,z)=>{const n=Math.sin(x*22.429+z*79.143)*9373.11;return n-Math.floor(n);};
const age=h=>{const t=Math.max(0,Math.min(1,(h-13)/14));return t*t*(3-2*t);};
// Distinct mature crowns and trunk circumferences, never reduce the existing
// number of trees or change their planting coordinates / collision state.
export function growthDimensions(t,form){
 const [x,,z,w,,h=w]=t,a=age(h),u=rnd(x,z),v=rnd(z+21,x),lean=(rnd(x+1,z)-.5)*.075;
 return {width:w*form.width*(.91+.16*u+.17*a),height:h*form.height*(1+.10*a*v),lean,stem:-.33+.47*rnd(x-5,z+9)+.18*a*v};
}

// Radial age variation is one vector multiply/add per vertex, zero outside
// the replacement bole. No fragment work or canopy movement; the root and
// crown ends smoothly converge to the measured original shape. The exact
// same displacement is installed in the local High shadow depth pass.
export function installGrowthShape(material,geometry,count){
 if(!material.isMeshDepthMaterial)material.vertexColors=true;
 if(!geometry.getAttribute('wmStemScale'))geometry.setAttribute('wmStemScale',new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage));
 const prev=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(sh,r){prev.call(this,sh,r);sh.vertexShader='attribute vec2 wmBoleOffset; attribute float wmStemScale;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.xz+=wmBoleOffset*wmStemScale;');};
 material.customProgramCacheKey=()=>key+':old-growth-age-v2';
}

// Bend the previously authored individual limbs and their attached needle
// clusters together. The very same continuous, species-specific function
// is applied to near and middle meshes ONCE on loading; it never runs in
// a draw call or on camera motion. The trunk and all crown insertions
// inside the woody axis are immutable. UVs, cutouts and indices are kept.
const unit=x=>Math.max(0,Math.min(1,x)),sm=(a,b,x)=>{const t=unit((x-a)/(b-a));return t*t*(3-2*t);};
export function crownPoint(x,y,z,k,out){
 const r=Math.hypot(x,z),w=sm(.028,.22,r)*sm(.19,.38,y);
 if(w===0){out[0]=x;out[1]=y;out[2]=z;return out;}
 const upper=sm(.57,.99,y),xx=x/r,zz=z/r;
 const lobe=k==='fir'?.63*(xx*xx-zz*zz)+.37*zz:.6*xx-.4*zz;
 // Older fir boughs arch down at their ends, with narrower lateral tips
 // up near the leader. Pine crowns are broader and less conical: their
 // mature outer limbs lift asymmetrically rather than form level shelves.
 const spread=k==='fir'?(.105+.07*lobe)*(1-.58*upper):.085+.07*upper+.085*lobe;
 const drop=k==='fir'?-.038*(1-.65*upper)*(1+.14*lobe):(.011+.032*upper+.022*lobe);
 const twist=(k==='fir'?.055*xx:-.085*zz)*w;
 out[0]=x*(1+spread*w)-z*twist;
 out[1]=y+drop*w;
 out[2]=z*(1+spread*w)+x*twist;return out;
}
export function shapeMatureCrown(g,k){
 const p=g.attributes.position,n=g.attributes.normal,m=g.attributes.wmBoleMask;
 const q=new Float64Array(3),a=new Float64Array(3),b=new Float64Array(3),c=new Float64Array(3),e=1/8192;
 let count=0,maxMove=0;
 for(let i=0;i<p.count;i++){
  if(m.getX(i))continue;
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);crownPoint(x,y,z,k,q);
  const d=Math.hypot(q[0]-x,q[1]-y,q[2]-z);if(d<1e-8)continue;
  p.setXYZ(i,...q);count++;maxMove=Math.max(maxMove,d);
  // Inverse-transpose of the local Jacobian, up to a positive scalar.
  // Retain each original photogrammetric normal at twig edges/UV seams.
  crownPoint(x+e,y,z,k,a);crownPoint(x,y+e,z,k,b);crownPoint(x,y,z+e,k,c);
  for(let j=0;j<3;j++){a[j]-=q[j];b[j]-=q[j];c[j]-=q[j];}
  const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
  const X=nx*(b[1]*c[2]-b[2]*c[1])+ny*(c[1]*a[2]-c[2]*a[1])+nz*(a[1]*b[2]-a[2]*b[1]);
  const Y=nx*(b[2]*c[0]-b[0]*c[2])+ny*(c[2]*a[0]-c[0]*a[2])+nz*(a[2]*b[0]-a[0]*b[2]);
  const Z=nx*(b[0]*c[1]-b[1]*c[0])+ny*(c[0]*a[1]-c[1]*a[0])+nz*(a[0]*b[1]-a[1]*b[0]);
  const L=Math.hypot(X,Y,Z);if(L>1e-16)n.setXYZ(i,X/L,Y/L,Z/L);
 }
 g.computeBoundingBox();g.computeBoundingSphere();
 g.userData.matureCrown={species:k,vertices:count,maxMove};return g;
}
