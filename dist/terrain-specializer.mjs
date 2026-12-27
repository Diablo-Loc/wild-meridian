// Classify unchanged triangles conservatively once, then compile
// constant, full-cover programs for the two existing opaque soil layers.
// No screen-space branching, no visibility culling, no per-frame build.
import * as T from './vendor/three.module.min.js';
import {roadX,HALF} from './world-core.mjs';
// Both 410..635 and 635..810 authored Hermite segments are strictly
// decreasing: their three derivative Bernstein coefficients are negative
// (-.4362,-.3805,-.49) and (-.49,-1.1363,-.0538). Therefore endpoints
// give rigorous bounds. Shoulder strip is the same 5m piecewise-linear
// monotone, quantized axis as makeShoulderStrip (RG16 / 768m range).
const decodedAxis=z=>-1024+Math.round((roadX(z)+1024)/768*65535)*768/65535;
export function stripAxis(z){const a=-HALF+Math.floor((z+HALF)/5)*5,t=(z-a)/5;return decodedAxis(a)*(1-t)+decodedAxis(a+5)*t;}
export function axisBounds(z0,z1){return [roadX(z1)-.05,roadX(z0)+.05,stripAxis(z1)-.05,stripAxis(z0)+.05];}
export function classifyTriangle(P,a,b,c,bounds=axisBounds){
 const x0=P.getX(a),x1=P.getX(b),x2=P.getX(c),z0=P.getZ(a),z1=P.getZ(b),z2=P.getZ(c),y0=P.getY(a),y1=P.getY(b),y2=P.getY(c);
 const loZ=Math.min(z0,z1,z2),hiZ=Math.max(z0,z1,z2);
 if(loZ<480.25||hiZ>737.75)return 0;
 const loX=Math.min(x0,x1,x2),hiX=Math.max(x0,x1,x2),[loA,hiA,loS,hiS]=bounds(loZ,hiZ);
 const loD=loA-hiX,hiD=hiA-loX; // westward offset for wide-floor shader
 const loC=loX-hiS,hiC=hiX-loS; // eastward offset for close/shoulder shader
 // Full close finish. Wide floor is provably zero below its smallest
 // 6.52-.28-.16=6.08m threshold. The close axis has a separate decoded
 // interval proof; retain the original shader for every boundary triangle.
 if(loZ>=589.25&&hiZ<=682.75&&hiD<=6.02&&loC>=-32.95&&hiC<=8.95)return 2;
 // Full humus: the largest varying wide edge is 7.55+.28+.16+.21=8.20m.
 // The old shoulder normal can only survive for abs(cd)<8.75m.
 if(loD<8.26||hiD>419.75||hiC> -8.80||Math.min(y0,y1,y2)<27.25||Math.max(y0,y1,y2)>224.75)return 0;
 const ux=x1-x0,uy=y1-y0,uz=z1-z0,vx=x2-x0,vy=y2-y0,vz=z2-z0;
 const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
 return Math.abs(ny)>.88*Math.hypot(nx,ny,nz)?1:0;
}
export function partition(g){
 const p=g.attributes.position,src=g.index?.array;if(!p||!src||src.length%3||g.groups.length||g.drawRange.start!==0||g.drawRange.count!==Infinity)return null;
 // Cache the monotonic endpoint samples shared by the original grid
 // and its existing pass refinements. No camera-driven geometry work.
 const cache=new Map(),at=z=>{let q=cache.get(z);if(!q){q=[roadX(z),stripAxis(z)];cache.set(z,q);}return q;};
 const bounds=(z0,z1)=>{const a=at(z1),b=at(z0);return [a[0]-.05,b[0]+.05,a[1]-.05,b[1]+.05];};
 const kinds=new Uint8Array(src.length/3),counts=[0,0,0];
 for(let i=0,j=0;i<src.length;i+=3,j++){const k=classifyTriangle(p,src[i],src[i+1],src[i+2],bounds);kinds[j]=k;counts[k]++;}
 if(!counts[1]||!counts[2])return null;
 const dst=new (src.constructor)(src.length),offsets=[0,counts[0]*3,(counts[0]+counts[1])*3],next=offsets.slice();
 for(let i=0,j=0;i<src.length;i+=3,j++){const k=kinds[j],q=next[k];dst[q]=src[i];dst[q+1]=src[i+1];dst[q+2]=src[i+2];next[k]+=3;}
 const geo=new T.BufferGeometry();for(const [k,v]of Object.entries(g.attributes))geo.setAttribute(k,v);
 for(let i=0;i<3;i++)geo.addGroup(offsets[i],counts[i]*3,i);
 geo.setIndex(new T.BufferAttribute(dst,1));geo.boundingSphere=g.boundingSphere?.clone()??null;geo.boundingBox=g.boundingBox?.clone()??null;
 return {geo,counts};
}

const requireMarkers=(s,need)=>need.every(k=>s.includes(k));
const scalarInit='float roughnessFactor=roughness;float metalnessFactor=metalness;';
const west=`float westMask=0.; vec2 westUV=(vWestFloorXZ-wmWestFloorBounds.xy)/wmWestFloorBounds.zw;
 if(all(greaterThan(westUV,vec2(0.)))&&all(lessThan(westUV,vec2(1.))))westMask=texture2D(wmWestFloor,westUV).r;`;
const masks=`float wmPassMask=0.;vec2 wmPassUV=(vPassBiomeWorld.xz-wmPassBiomeBounds.xy)/wmPassBiomeBounds.zw;
 if(all(greaterThan(wmPassUV,vec2(0.)))&&all(lessThan(wmPassUV,vec2(1.))))wmPassMask=texture2D(wmPassBiome,wmPassUV).r;
 float wmPassApronMask=0.;vec2 apronUV=(vWmPassApron-wmPassApronBounds.xy)/wmPassApronBounds.zw;
 if(all(greaterThan(apronUV,vec2(0.)))&&all(lessThan(apronUV,vec2(1.))))wmPassApronMask=texture2D(wmPassApronField,apronUV).r;`;
export function specialize(shader,kind){
 const s=shader.fragmentShader,u=shader.uniforms;
 const head='#include <logdepthbuf_fragment>',a0=s.indexOf(head),a=a0<0?-1:a0+head.length;const b=s.indexOf('vec2 wmWideMicro=vec2(0.);'),c=s.indexOf('vec2 cp=vWmShoulderWorld;',b),d=s.indexOf('#include <normal_fragment_begin>',c),e=s.indexOf('#include <clearcoat_normal_fragment_begin>',d);
 const wideNormal='if(wmWideFloor>.001)normal=normalize(mix(normal,normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3(wmWideMicro.x,0.,-wmWideMicro.y)*1.02),wmWideFloor));';
 const closeNormal='if(closeW>.001)normal=normalize(mix(normal,normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3(closeN.x,0.,-closeN.y)*.85),closeW));';
 if(!(a>0&&a<b&&b<c&&c<d&&d<e)||!u.wmHumColor||!u.wmHumSurface||u.wmWideFloorEnabled?.value!==1||u.wmCloseEnable?.value!==1||!u.wmWestFloor||!u.wmPassBiome||!u.wmPassApronField||!u.wmShoulderStrip||!requireMarkers(s,[wideNormal,closeNormal,'wmPassMask=m.r*(1.-wmWideFloor);','wmPassApronMask=a.r*(1.-wmWideFloor);','float closeW=closeMask(cp,cd)*wmCloseEnable *(1.-wmWideFloor);','vec2 cp=vWmShoulderWorld;','vec2 pWide=vPassBiomeWorld.xz;','westMask=west.r;']))return false;
 if(kind==='humus'){
  shader.fragmentShader=s.slice(0,a)+'\n'+scalarInit+'float wmWideFloor=1.;float wmPassMask=0.;float wmPassApronMask=0.;'+(s.includes('float wmGroundContactAO=1.;')?'float wmGroundContactAO=1.;':'')+west+'\n'+s.slice(b,c)+'\n#include <normal_fragment_begin>\n'+wideNormal+'\n'+s.slice(e);
 }else if(kind==='close'){
  shader.fragmentShader=s.slice(0,a)+'\n'+scalarInit+(s.includes('float wmHumusAmbient=1.;')?'float wmHumusAmbient=1.;':'')+(s.includes('float wmGroundContactAO=1.;')?'float wmGroundContactAO=1.;':'')+'float wmWideFloor=0.;'+west+(s.includes('float wmGroundContactAO=1.;')?masks.replace('wmPassMask=texture2D(wmPassBiome,wmPassUV).r;','{vec4 wmField=texture2D(wmPassBiome,wmPassUV);wmPassMask=wmField.r;wmGroundContactAO=wmField.a;}'):masks)+'\n'+s.slice(c,d).replace('float closeW=closeMask(cp,cd)*wmCloseEnable *(1.-wmWideFloor);','float closeW=1.;')+'\n#include <normal_fragment_begin>\n'+closeNormal+'\n'+s.slice(e);
 }else return false;
 shader.fragmentShader='// wm_static_full_cover_'+kind+'\n'+shader.fragmentShader;return true;
}
export function materialFor(source,kind){
 const m=source.clone();m.name='Static full-cover terrain / '+kind;
 m.onBeforeCompile=function(shader,renderer){source.onBeforeCompile.call(source,shader,renderer);specialize(shader,kind);};
 m.customProgramCacheKey=()=>source.customProgramCacheKey.call(source)+':wm-static-full-cover-v1:'+kind;
 m.needsUpdate=true;return m;
}

// Actual scan roughness/occlusion: apply AO to indirect light (rather than
// painting the cavities into direct sunlight) and retain more of the measured
// normal and roughness variation. Both generic and specialized paths inherit
// this exact operation, including the original blend weights at every edge.
export function enhanceHumusShader(s){
 const changes=[
  ['float wmPassMask=0.;','float wmPassMask=0.;float wmGroundContactAO=1.;'],
  ['vec3 m=texture2D(wmPassBiome,wmPassUV).rgb;','vec4 m=texture2D(wmPassBiome,wmPassUV);wmGroundContactAO=m.a;'],
  ['vec3 field=vec3(0.);','vec4 field=vec4(0.,0.,0.,1.);'],
  ['field=texture2D(wmPassBiome,fuv).rgb;','field=texture2D(wmPassBiome,fuv);\n wmGroundContactAO=field.a;'],
  ['vec2 wmWideMicro=vec2(0.);','vec2 wmWideMicro=vec2(0.);float wmHumusAmbient=1.;'],
  ['vec3 photo=mix(dp,mp,pockets)*mix(.75,1.,ao)*mix(1.,.79,canopy);','vec3 photo=mix(dp,mp,pockets)*mix(1.,.79,canopy);\n wmHumusAmbient=mix(1.,mix(.48,1.,ao),wmWideFloor);'],
  ['.78+.22*mix(ds.b,ms.b,pockets)','.64+.36*mix(ds.b,ms.b,pockets)'],
  ['vec2(.91*mn.x-.415*mn.y,-.415*mn.x-.91*mn.y),pockets)*.85;','vec2(.91*mn.x-.415*mn.y,-.415*mn.x-.91*mn.y),pockets)*1.10;'],
  ['#include <aomap_fragment>','#include <aomap_fragment>\n float wmContactLight=wmHumusAmbient*wmGroundContactAO;reflectedLight.indirectDiffuse*=wmContactLight;reflectedLight.indirectSpecular*=wmContactLight;']
 ];
 if(changes.some(([old])=>s.indexOf(old)<0||s.indexOf(old)!==s.lastIndexOf(old)))return s;
 for(const [old,value]of changes)s=s.replace(old,value);
 return s;
}
export function createTerrainSplit(g,source){
 if(!source?.isMeshStandardMaterial||source.transparent||source.alphaTest||source.alphaHash||!source.depthWrite||source.opacity!==1||source.side!==T.FrontSide)return null;
 // Validate the complete already-authored chain before ever switching the
 // real mesh. Missing older optional material layers retain the full shader.
 try{
  const {uniforms,vertexShader,fragmentShader}=T.ShaderLib.standard;
  const p={uniforms:T.UniformsUtils.clone(uniforms),vertexShader,fragmentShader};
  source.onBeforeCompile.call(source,p,null);
  if(!specialize({...p},'humus')||!specialize({...p},'close'))return null;
 }catch{return null;}
 const part=partition(g);if(!part)return null;
 const h=materialFor(source,'humus'),c=materialFor(source,'close');let version=source.version;
 return {...part,materials:[source,h,c],sync(){if(version!==source.version){for(const mat of [h,c]){if(source.defines?.WM_LOCAL_CROWN_TRANSFER)mat.defines={...mat.defines,WM_LOCAL_CROWN_TRANSFER:1};else if(mat.defines?.WM_LOCAL_CROWN_TRANSFER){const d={...mat.defines};delete d.WM_LOCAL_CROWN_TRANSFER;mat.defines=d;}mat.needsUpdate=true;}version=source.version;}}};
}


// Only the unused alpha of the existing one-metre ecological field. The
// RGB habitat/tree data and all plant selection remain byte-for-byte intact.
// Soft AO footprints represent actual large rock and root extents. Average
// four subsamples per texel to avoid painted square blocks on the slope.
export function bakeContacts(field,footprints){
 if(!field?.map||!field.bounds)return 0;
 const [X,Z,w,h]=field.bounds,W=Math.round(w),H=Math.round(h),data=field.map;
 if(data.length!==4*W*H)return 0;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};let count=0;
 for(const f of footprints){
  if(!(f.rx>0&&f.rz>0&&f.strength>0))continue;
  const r=1.22*Math.max(f.rx,f.rz),i0=Math.max(0,Math.floor(f.x-r-X)),i1=Math.min(W-1,Math.floor(f.x+r-X)),j0=Math.max(0,Math.floor(f.z-r-Z)),j1=Math.min(H-1,Math.floor(f.z+r-Z));
  if(i0>i1||j0>j1)continue;count++;const a=Math.cos(f.angle),b=Math.sin(f.angle);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   let oc=0;for(const v of [.25,.75])for(const u of [.25,.75]){const x=X+i+u-f.x,z=Z+j+v-f.z,R=((a*x-b*z)/f.rx)**2+((b*x+a*z)/f.rz)**2;oc+=f.strength*(1-smooth(.12,1.49,R));}
   const k=(j*W+i)*4+3;data[k]=Math.min(data[k],Math.round(255*(1-.25*oc)));
  }
 }
 return count;
}
export function enhanceGravelShader(s){
 const old='vec2 mineralN=mix(stoneN.xy,(fine.gb*2.-1.),.20);';
 // The packed Gravel Ground 01 channels are actual GL normal X/Y at the
 // photographed 3m scale. Let the correct stone normal dominate, not the
 // unrelated forest-soil map, in both road and ground's continuous finish.
 return s.includes(old)?s.replace(old,'vec2 mineralN=mix(stoneN.xy,(fine.gb*2.-1.),.76)*1.18;'):s;
}
