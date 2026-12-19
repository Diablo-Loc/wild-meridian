import * as T from './vendor/three.module.min.js';
import {smooth,lakeWalk} from './world.mjs';

export function contactRegion(path=lakeWalk()) {
 const end=path.at(-1);
 return {x:end.x-81,z:end.z-72,w:144,d:144,n:512};
}
export function stoneContact([x,y,z,r,angle]) {
 return {x,z,rx:Math.max(.31,r*1.21),rz:Math.max(.26,r*.98),angle,strength:.57};
}
export function rootContact([x,y,z,h,angle]) {
 return {x,z,rx:.32+h*.072,rz:.24+h*.058,angle,strength:.52};
}

// Ground-space ambient contact, not a moving sun shadow. Draw footprints
// onto a bounded, single-channel mask, so no decals float over coarse terrain.
export function makeContactAtlas(region,footprints) {
 const {x,z,w,d,n}=region, dx=w/n,dz=d/n,data=new Uint8Array(n*n);
 let footprintsUsed=0;
 for(const f of footprints){
  const r=Math.max(f.rx,f.rz), i0=Math.max(0,Math.floor((f.x-r-x)/dx)),
   i1=Math.min(n-1,Math.floor((f.x+r-x)/dx)),j0=Math.max(0,Math.floor((f.z-r-z)/dz)),
   j1=Math.min(n-1,Math.floor((f.z+r-z)/dz));
  if(i0>i1||j0>j1)continue;
  const u=Math.cos(f.angle),v=Math.sin(f.angle);
  footprintsUsed++;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const px=x+(i+.5)*dx,pz=z+(j+.5)*dz, a=px-f.x,b=pz-f.z;
   const R=((u*a-v*b)/f.rx)**2+((v*a+u*b)/f.rz)**2;
   if(R>=1)continue;
   const margin=Math.min(px-x,x+w-px,pz-z,z+d-pz);
   const value=Math.round(255*f.strength*(1-smooth(.07,1,R))*smooth(1,9,margin));
   const k=j*n+i;
   if(value>data[k])data[k]=value;
  }
 }
 return {region,data,footprintsUsed};
}
export function contactAt({region,data},x,z){
 const {w,d,n}=region,u=(x-region.x)/w,v=(z-region.z)/d;
 if(u<0||v<0||u>=1||v>=1)return 0;
 return data[Math.floor(u*n)+Math.floor(v*n)*n]/255;
}
export function applyGroundContact(material,atlas) {
 const {region,data}=atlas;
 // Use RGBA8 for compatibility across WebGL1 and WebGL2.
 const rgba=new Uint8Array(data.length*4);
 for(let i=0;i<data.length;i++)rgba[i*4]=data[i];
 const map=new T.DataTexture(rgba,region.n,region.n,T.RGBAFormat,T.UnsignedByteType);
 map.minFilter=map.magFilter=T.LinearFilter;
 map.generateMipmaps=false;
 map.needsUpdate=true;
 const bounds=new T.Vector4(region.x,region.z,region.w,region.d);
 material.onBeforeCompile=shader=>{
  shader.uniforms.meridianContact={value:map};
  shader.uniforms.meridianContactBounds={value:bounds};
  shader.vertexShader='varying vec2 vMeridianGround;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vMeridianGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
  shader.fragmentShader=`varying vec2 vMeridianGround;
uniform sampler2D meridianContact;
uniform vec4 meridianContactBounds;
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 wmUV = (vMeridianGround - meridianContactBounds.xy) / meridianContactBounds.zw;
 if (all(greaterThanEqual(wmUV,vec2(0.0))) && all(lessThanEqual(wmUV,vec2(1.0)))) {
  diffuseColor.rgb *= 1.0 - texture2D(meridianContact,wmUV).r;
 }`);
 };
 material.customProgramCacheKey=()=> 'meridian-ground-contact-v1';
 material.addEventListener('dispose',()=>map.dispose());
 return material;
}
