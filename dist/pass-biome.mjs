// Đèo Gió: a continuous forest floor and densely grouped trees, in actual
// world-space. No terrain height, route, water or control changes.
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,smooth,fb} from './world.mjs';
import {carpetObstacles} from './meadow-carpet.mjs';
import {midBoughTexture} from './photographic-mid-spruce.mjs';
const stands=[[-1,632,34,13,22,12],[-1,600,39,15,20,15],[-1,651,52,25,22,17],[-1,610,77,23,34,20],[-1,579,100,31,27,17],[-1,533,90,20,24,14]];
export function passExtraTrees(ground,trees,rocks){
 const r=seedRand(291164),out=[],bins=new Map(),unit=8;
 function put(x,z,R){const k=Math.floor(x/unit)+':'+Math.floor(z/unit);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,R]);}
 for(const [x,,z,w] of trees)put(x,z,Math.max(1.4,w*.15));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(.9,w*.88));
 function clear(x,z,R){const i=Math.floor(x/unit),j=Math.floor(z/unit);
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(const [X,Z,Q] of bins.get((i+a)+':'+(j+b))??[])if(Math.hypot(X-x,Z-z)<R+Q)return false;
  return true;
 }
 for(const [side,zc,d,rx,rz,limit] of stands){
  let n=0;
  for(let k=0;k<limit*36&&n<limit;k++){
   const a=r()*Math.PI*2,q=Math.sqrt(r()),z=zc+q*Math.sin(a)*rz,offset=d+q*Math.cos(a)*rx,x=roadX(z)+side*offset,y=ground(x,z);
   const s=Math.hypot(ground(x+1,z)-y,ground(x,z+1)-y);
   const h=6.0+9.1*r()**.85,w=h*(1.10+.22*r()),radius=Math.max(1.6,w*.15);
   if(offset<18+w*.25||!Number.isFinite(y+s)||y<WATER+3||s>.62||fb(x*.042,z*.037)<.28||!clear(x,z,radius))continue;
   put(x,z,radius);out.push([x,y-.035,z,w,r()*Math.PI*2,h,.80+.20*r(),'pass-extra']);n++;
  }
 }
 return out;
}
export function passZone(x,z,y,slope=0){
 const d=roadX(z)-x;
 if(d<6.2||d>205||y<WATER+3||z<440||z>735)return 0;
 // The western forest/grass apron remains open to the road; the east
 // lake sightline and parking area are unchanged.
 return smooth(6.5,9.5,d)*(1-smooth(145,205,d))*smooth(440,495,z)*(1-smooth(696,735,z))*(1-smooth(.43,.83,slope));
}
const fieldBounds=[-985,435,570,310],FW=570,FH=310;
export function passGroundField(ground,trees){
 const map=new Uint8Array(FW*FH*4),[xmin,zmin,w,h]=fieldBounds;
 const bins=new Map(),cell=12;
 for(const [x,,z,width] of trees){
  if(x<xmin-20||x>xmin+w+20||z<zmin-20||z>zmin+h+20)continue;
  const ix=Math.floor(x/cell),iz=Math.floor(z/cell),key=ix+':'+iz;
  if(!bins.has(key))bins.set(key,[]);bins.get(key).push([x,z,Math.max(2.1,width*.27)]);
 }
 const canopyAt=(x,z)=>{
  const ix=Math.floor(x/cell),iz=Math.floor(z/cell);let c=0;
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const [X,Z,R] of bins.get((ix+a)+':'+(iz+b))??[]){
   const v=1-smooth(.30,1.15,Math.hypot(x-X,z-Z)/R);
   c=1-(1-c)*(1-v*.90);
  }
  return c;
 };
 const coverAt=(x,z,y,slope=0)=>{
  const zone=passZone(x,z,y,slope);if(!zone)return [0,0,0];
  const canopy=canopyAt(x,z),drift=fb(x*.11+31,z*.10+17),patch=fb(x*.38+3,z*.33);
  const moss=smooth(.24,.71,drift)*(.71+.29*patch);
  const grass=Math.max(.06,Math.min(.97,(.52+.46*moss)*(1-.79*canopy)));
  return [zone,grass,canopy];
 };
 for(let j=0;j<FH;j++)for(let i=0;i<FW;i++){
  const x=xmin+(i+.5)*w/FW,z=zmin+(j+.5)*h/FH,y=ground(x,z);
  const slope=Math.hypot(ground(x+1,z)-y,ground(x,z+1)-y);
  const [zone,grass,canopy]=coverAt(x,z,y,slope);
  map.set([Math.round(zone*255),Math.round(grass*255),Math.round(canopy*255),255],(j*FW+i)*4);
 }
 return {map,bounds:fieldBounds,coverAt};
}
export function installPassFloor(material,field){
 const fieldTex=new T.DataTexture(field.map,FW,FH,T.RGBAFormat);
 fieldTex.minFilter=fieldTex.magFilter=T.LinearFilter;fieldTex.generateMipmaps=false;fieldTex.needsUpdate=true;
 const bounds=new T.Vector4(...field.bounds),prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmPassBiome={value:fieldTex};shader.uniforms.wmPassBiomeBounds={value:bounds};
  shader.vertexShader='varying vec3 vPassBiomeWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPassBiomeWorld=position;');
  shader.fragmentShader='uniform sampler2D wmPassBiome;\nuniform vec4 wmPassBiomeBounds;\nvarying vec3 vPassBiomeWorld;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   float wmPassMask=0.;
   vec2 wmPassDetail=vec2(0.);
   vec2 wmPassUV=(vPassBiomeWorld.xz-wmPassBiomeBounds.xy)/wmPassBiomeBounds.zw;
   if(all(greaterThan(wmPassUV,vec2(0.)))&&all(lessThan(wmPassUV,vec2(1.)))){
    vec3 m=texture2D(wmPassBiome,wmPassUV).rgb;
    wmPassMask=m.r;
    if(wmPassMask>.001){
     vec2 p=vPassBiomeWorld.xz;
     vec3 duff=vec3(.099,.084,.053);
     #ifdef USE_MAP
      vec3 soil=texture2D(map,p/2.0).rgb;
      duff=soil*vec3(.85,.84,.67);
     #endif
     vec3 turf=vec3(.17,.16,.075);
     #ifdef USE_MAP
      // Use the actual existing licensed leafy-grass RGB, not a clipped
      // relative-luminance field. Retain photo colour, broad-scale patches
      // and visible fine leaf litter at walking distance.
      if(wmMeadowReady>.1)turf=texture2D(wmMeadowColor,p/2.).rgb*vec3(.74,.89,.54);
     #endif
     float moss=m.g;
     float wmFloorPatch=clamp(.50+.26*sin(p.x*.61+p.y*.31)+.24*sin(p.y*.78-p.x*.22),0.,1.);
     float greenMix=clamp(moss*(.81+.34*wmFloorPatch),0.,1.);
     vec3 groundTone=mix(duff,turf,greenMix)*mix(1.,.66,m.b);
     diffuseColor.rgb=mix(diffuseColor.rgb,groundTone,wmPassMask);
     roughnessFactor=mix(roughnessFactor,.995,wmPassMask);
     #ifdef USE_NORMALMAP
      vec3 detailN=texture2D(normalMap,p/2.).xyz*2.-1.;
      vec3 turfN=texture2D(wmMeadowNormal,p/2.).xyz*2.-1.;
      wmPassDetail=mix(detailN,turfN,greenMix).xy*.62;
     #endif
    }
   }
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmPassMask>.001)normal=normalize(normal+wmPassMask*mat3(viewMatrix)*vec3(wmPassDetail.x,0.,-wmPassDetail.y));
   #include <clearcoat_normal_fragment_begin>`)
   // Dry soil must not produce a conspicuous golden specular streak.
   .replace('#include <opaque_fragment>',`
    if(wmPassMask>.001)outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*wmPassMask*.91;
    #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>key+':pass-physical-floor-v2';material.needsUpdate=true;
}
// Compact curved grass blades. Real geometry, no flat whole-grass cards.
export function passGrassGeometry(seed=92071,far=false){
 const r=seedRand(seed),P=[],C=[],bladeCount=far?7:12;
 const dark=new T.Color(0x4a5d32),mid=new T.Color(0x80954d),tip=new T.Color(0xa0ac61),dry=new T.Color(0xb4a26a);
 function emit(a,b,c,A,B,D){P.push(...a,...b,...c);C.push(...A.toArray(),...B.toArray(),...D.toArray());}
 for(let i=0;i<bladeCount;i++){
  const a=(i*.61803398875+r()*.14)*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a),root=.05+.16*r(),h=.11+.25*r(),lean=.10+.22*r(),width=.0055+.014*r();
  const x=dx*root,z=dz*root,c0=dark.clone().lerp(mid,.19+.28*r()),c1=mid.clone().lerp(dry,r()**4*.53),c2=tip.clone().lerp(dry,r()**3*.60);
  const edge=(t,s)=>[x+dx*lean*t*t-dz*width*s*(1-t)**.7,h*t*(1-.16*t*t),z+dz*lean*t*t+dx*width*s*(1-t)**.7];
  const A=edge(0,-1),B=edge(0,1),M=edge(.52,-1),N=edge(.52,1),Q=edge(1,0);
  if(far){emit(A,B,Q,c0,c0,c2);}else{emit(A,B,M,c0,c0,c1);emit(M,B,N,c1,c0,c1);emit(M,N,Q,c1,c1,c2);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();return g;
}
export const grassLimits=Object.freeze({near:5600,far:3600,nearRadius:24,farRadius:52});
function grassFade(material,far){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   #ifdef USE_INSTANCING
    vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
    float d=length(cameraPosition.xz-root.xz);
    transformed*=${far?'smoothstep(18.,26.,d)*(1.-smoothstep(43.,52.,d))':'1.-smoothstep(19.,24.,d)'};
   #endif
  `);
 };
 material.customProgramCacheKey=()=>key+':pass-grass-'+Number(far);
 return material;
}
export function createPassGrass(scene,ground,field,trees,rocks,shrubs=[],botany=null){
 const clear=carpetObstacles(rocks,trees,shrubs),size=8,cache=new Map();
 const make=(far)=>{
  const mat=grassFade(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}),far);
  const mesh=new T.InstancedMesh(passGrassGeometry(far?92711:92071,far),mat,far?grassLimits.far:grassLimits.near);
  mesh.name=far?'Pass forest grass / middle distance':'Pass forest grass / dense near';mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);return mesh;
 };
 const near=make(false),far=make(true),p=new T.Vector3(),sz=new T.Vector3(),q=new T.Quaternion(),yAxis=new T.Vector3(0,1,0),m=new T.Matrix4(),col=new T.Color();
 function tile(tx,tz,coarse){
  const key=tx+':'+tz+':'+Number(coarse);if(cache.has(key))return cache.get(key);
  const n=coarse?11:24,s=size/n,out=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const gx=tx*n+i,gz=tz*n+j,r=seedRand((Math.imul(gx,73856093)^Math.imul(gz,19349663)^(coarse?81477:22017))>>>0);
   const x=(gx+.11+.78*r())*s,z=(gz+.11+.78*r())*s,y=ground(x,z);
   if(!Number.isFinite(y)||roadX(z)-x<7.15)continue;
   const slope=Math.hypot(ground(x+.7,z)-y,ground(x,z+.7)-y)/.7,[zone,g,c]=field.coverAt(x,z,y,slope);
   if(zone<.20||r()>zone*(.31+.64*g)*(1-.55*c)||!clear(x,z))continue;
   const width=(coarse?1.46:1.14)*(.80+.47*r()),height=(coarse?1.26:1.05)*(.66+.74*r()),rot=r()*Math.PI*2,tint=.79+.27*r();
   out.push([x,y-.026,z,width,rot,height,tint]);
  }
  cache.set(key,out);return out;
 }
 let lastX=Infinity,lastZ=Infinity,replacement=[Infinity,Infinity,0],botanyAsked=false;
 function concealed(a){return replacement[2]>4&&a[2]>488&&a[2]<728&&roadX(a[2])-a[0]>5.45&&Math.hypot(a[0]-replacement[0],a[2]-replacement[1])<replacement[2]-3.9;}
 function fill(mesh,coarse,x,z){
  const radius=coarse?grassLimits.farRadius:grassLimits.nearRadius,limit=coarse?grassLimits.far:grassLimits.near,selected=[];
  for(let tz=Math.floor((z-radius)/size);tz<=Math.floor((z+radius)/size);tz++)for(let tx=Math.floor((x-radius)/size);tx<=Math.floor((x+radius)/size);tx++)for(const a of tile(tx,tz,coarse)){
   const d=Math.hypot(a[0]-x,a[2]-z);if(d<radius&&(!coarse||d>17))selected.push([d,a]);
  }
  if(selected.length>limit)selected.sort((a,b)=>a[0]-b[0]);const kept=selected.slice(0,limit).filter(([,a])=>coarse||!concealed(a));mesh.count=kept.length;mesh.visible=mesh.count>0;
  const lo=new T.Vector3(Infinity,Infinity,Infinity),hi=new T.Vector3(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<mesh.count;i++){
   const [x,y,z,w,a,h,t]=kept[i][1];p.set(x,y,z);lo.min(p);hi.max(p);q.setFromAxisAngle(yAxis,a);sz.set(w,h,w);m.compose(p,q,sz);mesh.setMatrixAt(i,m);mesh.setColorAt(i,col.setRGB(t,t,t*.96));
  }
  if(mesh.count){mesh.boundingSphere.center.copy(lo).add(hi).multiplyScalar(.5);mesh.boundingSphere.radius=lo.distanceTo(hi)*.5+2;}
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 return {setReplacementCoverage(x,z,r){if(x===replacement[0]&&z===replacement[1]&&r===replacement[2])return;replacement=[x,z,r];lastX=Infinity;},materials:[near.material,far.material],get near(){return near.count},get far(){return far.count},update(x,z){
  if(Math.hypot(x-lastX,z-lastZ)<3.1)return;lastX=x;lastZ=z;
  if(z<420||z>765||Math.abs(x-roadX(z))>245){near.count=far.count=0;near.visible=far.visible=false;cache.clear();return;}
  if(botany&&!botanyAsked){botanyAsked=true;botany.prepare().then(pack=>{if(pack)botany.installField(near,'grass',pack);});}
  fill(near,false,x,z);fill(far,true,x,z);
  for(const k of cache.keys()){const [tx,tz]=k.split(':').map(Number);if(Math.abs((tx+.5)*size-x)>70||Math.abs((tz+.5)*size-z)>70)cache.delete(k);}
 }};
}
let denseState='idle';
export const denseBoughState=()=>denseState;
export async function loadDenseBoughs(original){
 denseState='loading';
 const loader=new T.TextureLoader();
 try{const map=await loader.loadAsync(new URL('./media/fir/boughs-dense.png',import.meta.url).href);denseState='ready';return map;}
 catch{denseState='fallback';return loader.loadAsync(original.href??original);}
}

export function installDenseBoughLighting(material,mid=false){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.roughness=.99;
 material.alphaTest=mid?.29:.38;
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Needle clusters are diffuse translucent foliage, not shiny cards.
   outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*.93;
   float needleLuma=dot(outgoingLight,vec3(.23,.66,.11));
   float naturalLuma=max(.005,dot(diffuseColor.rgb,vec3(.23,.66,.11)));
   vec3 neutralNeedle=diffuseColor.rgb*needleLuma/naturalLuma;
   outgoingLight=mix(outgoingLight,neutralNeedle,.38);
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>key+':dense-diffuse-needle-v1:'+Number(mid);
 material.needsUpdate=true;
}

// Reuse the same mip-safe branch atlas for the middle-resolution cards;
// no duplicate texture allocation or second network resource.
export function sharedDenseMid(boughs){
 let active=false;const fallback=midBoughTexture();
 return {get state(){return !active?'idle':denseState==='fallback'?fallback.state:boughs.state==='ready'?'ready':'loading'},get map(){return denseState==='fallback'?fallback.map:boughs.material.map},load(){active=true;return denseState==='fallback'?fallback.load():Promise.resolve(boughs.state==='ready')}};
}
