// Two actual scan assemblages mapped at their measured size. No new geometry,
// overlay or additional sampler units. Original PBR layer stays on failure.
import * as T from './vendor/three.module.min.js';
let verge=null;
let soil=null; // Optional, a missing module must not break the playable baseline.
import {smooth} from './world.mjs';
export const moisture=(x,z,g,c)=>.37+.19*Math.sin(.32*x+.17*z+.9*Math.sin(.21*z))+.13*Math.sin(.51*z-.13*x)+.37*g-.13*c;
export function understoryHabitat(t,grass,canopy,clear,d){
 const [x,,z]=t,wet=smooth(.31,.79,moisture(x,z,grass,canopy)),edge=smooth(7.55,11.5,d);
 if(!edge)return t;
 // Regroup surplus small grass roots, rather than laying a new blanket
 // over their crowns. Mature ferns occupy damp pockets; creeping herbs
 // occupy the shoulders of those pockets. The projected extents are checked
 // against the same tree and rock exclusion field before changing species.
 const a=t[4]/(2*Math.PI),green=t[7]<=2;
 if(green&&d>9.1&&wet>.57&&a<.10){
  const n=wet>.76&&a<.043,rad=n?.82:.42;
  if(clear(x+rad,z)&&clear(x-rad,z)&&clear(x,z+rad)&&clear(x,z-rad)){
   t[7]=n?(a<.021?5:6):(a<.066?3:4);t[3]=n?.94+.19*t[3]:1.1+.29*t[3];t[5]=n?1.02+.20*t[5]:1.48+.25*t[5];
  }
 }
 const sx=t[3],sy=t[5],k=t[7],fern=k===5||k===6,leaf=k===3||k===4;
 let w=fern?.82+1.42*wet:leaf?.70+1.69*wet:k===7?.72+.61*wet:.61+.63*wet;
 let h=fern?.95+1.65*wet:leaf?.86+1.2*wet:k===7?.71+.69*wet:.62+.55*wet;
 w=1+(w-1)*edge;h=1+(h-1)*edge;
 if(w>1){const r=(fern?.38:leaf?.21:.19)*sx*w;if(d<6.9+r||!clear(x+r,z)||!clear(x-r,z)||!clear(x,z+r)||!clear(x,z-r))w=h=1;}
 t[3]=sx*w;t[5]=sy*h;return t;
}
const dim=768,assets=new URL('./media/humus/',import.meta.url),old=new URL('./media/pass-apron/',import.meta.url);
let state='idle',pending=null;export const humusState=()=>state;
async function arrays(){
 const L=dim*dim*4;
 const extra=import('./verge-ecotone.mjs').then(m=>{verge=m;return m.loadVerge();}).catch(()=>null);
 const urls=[[new URL('litter-color.webp',old),new URL('moss-albedo.webp',assets),new URL('duff-albedo.webp',assets)],[new URL('litter-normal.webp',old),new URL('moss-surface.webp',assets),new URL('duff-surface.webp',assets)]];
 const pedon=import('./pedon-floor.mjs').then(m=>{soil=m;return m.loadPedon();}).catch(()=>null);
 const imgs=await Promise.allSettled(urls.flat().map(async u=>{const r=await fetch(u,{mode:'same-origin',signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Missing forest scan');return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});}));
 try{
  if(imgs.some(r=>r.status!=='fulfilled'))throw Error('Missing scan');
  const planes=await pedon,edge=(await extra),extend=!!planes&&edge?.length===2,depth=extend?4:3;
  const arr=[new Uint8Array(depth*L),new Uint8Array(depth*L)];
  const canvas=document.createElement('canvas');canvas.width=canvas.height=dim;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Unpack unsupported');
  ctx.translate(0,dim);ctx.scale(1,-1);ctx.globalCompositeOperation='copy';
  for(let i=0;i<6;i++){const im=imgs[i].value;if(im.width!==dim||im.height!==dim)throw Error('Unexpected scan size');ctx.drawImage(im,0,0);arr[Math.floor(i/3)].set(ctx.getImageData(0,0,dim,dim).data,(i%3)*L);await new Promise(r=>setTimeout(r,0));}
  const active=!!soil?.replaceSoilLayers(arr,1,planes),margin=extend&&active&&verge.appendPlanes(arr,3,edge);
  return arr.map((bytes,i)=>{const t=new T.DataArrayTexture(bytes,dim,dim,depth);t.userData.wmVerge=margin;t.userData.wmPedon=active;t.colorSpace=i?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;});
 }finally{for(const r of imgs)if(r.status==='fulfilled')r.value.close();}
}
const organic=`
 vec2 pWide=vPassBiomeWorld.xz;
 vec2 fuv=(pWide-wmPassBiomeBounds.xy)/wmPassBiomeBounds.zw;
 vec3 field=vec3(0.);
 if(all(greaterThan(fuv,vec2(0.)))&&all(lessThan(fuv,vec2(1.))))field=texture2D(wmPassBiome,fuv).rgb;
 float coverage=smoothstep(.01,.60,field.r),grass=mix(.54,field.g,coverage),canopy=mix(.48,field.b,coverage);
 // Gently warp both fields on an 8–15m scale to break long repeated
 // moss-and-stick rows without distorting individual blades or sticks.
 vec2 warp=vec2(.68*sin(.24*pWide.y+.09*pWide.x),.82*sin(.17*pWide.x-.12*pWide.y));
 vec2 uvM=mat2(.91,-.415,.415,.91)*(pWide+warp)/3.001;
 vec2 uvD=mat2(.63,.777,-.777,.63)*(pWide-.54*warp)/1.5;
 vec3 mp=texture(wmHumColor,vec3(uvM,1.)).rgb,dp=texture(wmHumColor,vec3(uvD,2.)).rgb;
 vec4 ms=texture(wmHumSurface,vec3(uvM,1.)),ds=texture(wmHumSurface,vec3(uvD,2.));
 float wet=.37+.19*sin(.32*pWide.x+.17*pWide.y+.9*sin(.21*pWide.y))+.13*sin(.51*pWide.y-.13*pWide.x)+.37*grass-.13*canopy;
 float pigment=clamp((mp.g-mp.b)/max(.04,mp.r+mp.g+mp.b),0.,1.);
 float pockets=smoothstep(.47,.67,wet+.44*(pigment-.17)+.12*(ms.a-ds.a));
 float ao=mix(ds.a,ms.a,pockets);
 vec3 photo=mix(dp,mp,pockets)*mix(.75,1.,ao)*mix(1.,.79,canopy);
 diffuseColor.rgb=mix(diffuseColor.rgb,photo,wmWideFloor);
 roughnessFactor=mix(roughnessFactor,.78+.22*mix(ds.b,ms.b,pockets),wmWideFloor);
 vec2 mn=ms.rg*2.-1.,dn=ds.rg*2.-1.;
 wmWideMicro=mix(vec2(.63*dn.x+.777*dn.y,.777*dn.x-.63*dn.y),vec2(.91*mn.x-.415*mn.y,-.415*mn.x-.91*mn.y),pockets)*.85;
`;
export function useHumusShader(material,a,b,enhance){
 const prev=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prev.call(this,shader,renderer);let s=shader.fragmentShader;
  const begin=s.indexOf('vec2 pWide=vPassBiomeWorld.xz;'),end=s.indexOf('wmWideMicro=mix(mix(mix(',begin);
  if(begin<0||end<begin||!shader.uniforms.wmPassApronLitterNormal)return;
  s=s.slice(0,begin)+organic+s.slice(s.indexOf(';',end)+1);
  // Feather the organic horizon into gravel outside the 5.48m pavement lip.
  // Even the deepest needle pocket leaves at least ~0.60m of mineral verge.
  s=s.replace('smoothstep(6.7+rag,8.9+rag,d)','smoothstep(6.52+rag,7.55+rag+.21*sin(p.z*1.15+p.x*.42),d)');
  s=s.replace('uniform sampler2D wmPassApronLitter;','').replace('uniform sampler2D wmPassApronLitterNormal;','').replaceAll('texture2D(wmPassApronLitter,','wmOriginalAlbedo(').replaceAll('texture2D(wmPassApronLitterNormal,','wmOriginalNormal(');
  if(enhance)s=enhance(s);
  if(a?.userData?.wmPedon&&soil)s=soil.pedonFragment(s);
  if(a?.userData?.wmVerge&&verge)s=verge.enhanceVerge(s);
  shader.fragmentShader='uniform highp sampler2DArray wmHumColor,wmHumSurface;\nvec4 wmOriginalAlbedo(vec2 uv){return texture(wmHumColor,vec3(uv,0.));}\nvec4 wmOriginalNormal(vec2 uv){return texture(wmHumSurface,vec3(uv,0.));}\n'+s;
  shader.uniforms.wmHumColor={value:a};shader.uniforms.wmHumSurface={value:b};
 };material.customProgramCacheKey=()=>key+':scanned-humus-v1'+(enhance?':photo-relief-v1':'')+(a?.userData?.wmPedon?':wm-pedon-1':'')+(a?.userData?.wmVerge?':wm-verge-1':'');material.needsUpdate=true;
}
export function prepareHumus(material,enhance){
 if(typeof document==='undefined'||typeof createImageBitmap==='undefined')return;
 if(!pending){state='loading';pending=arrays().then(pair=>{state='ready';return pair;},()=>{state='fallback';return null;});}
 pending.then(pair=>{if(pair)useHumusShader(material,...pair,enhance);});
}

// The eight authored middle-distance botanical geometries share the exact
// 16-vertex topology, photographic UV layout and normals. One small nearest
// float lookup retains every variant's 16 real positions & species height.
// Only a single small dynamic kind attribute is uploaded per plant.
export function plantBatch(geos,mat,limit){
 const verts=16,data=new Float32Array(verts*geos.length*4);
 for(let j=0;j<geos.length;j++){
  const g=geos[j],p=g.attributes.position;if(p.count!==verts||g.index.count!==24)throw Error('Unexpected middle flora topology');
  for(let i=0;i<verts;i++)data.set([p.getX(i),p.getY(i),p.getZ(i),g.boundingBox.max.y],4*(verts*j+i));
 }
 const shape=new T.DataTexture(data,verts,geos.length,T.RGBAFormat,T.FloatType);shape.minFilter=shape.magFilter=T.NearestFilter;shape.generateMipmaps=false;shape.needsUpdate=true;
 const old=mat.onBeforeCompile,key=mat.customProgramCacheKey.call(mat);
 mat.onBeforeCompile=function(s,r){old.call(this,s,r);s.uniforms.wmPlantShape={value:shape};
  s.vertexShader='attribute float wmPlantKind;uniform highp sampler2D wmPlantShape;\n'+s.vertexShader
   .replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv+=vec2(.5*mod(wmPlantKind,2.),-.25*floor(wmPlantKind*.5));\n#endif')
   .replace('#include <begin_vertex>','vec4 wmPlant=texelFetch(wmPlantShape,ivec2(gl_VertexID,int(wmPlantKind+.5)),0);vec3 transformed=wmPlant.xyz;')
   .replace('&&position.y>0.)','&&wmPlant.y>0.)').replace(/clamp\(position\.y\/[.\d]+,0\.,1\.\)/,'clamp(wmPlant.y/wmPlant.w,0.,1.)');
 };mat.customProgramCacheKey=()=>key+':authored-eight-shape-lod';mat.needsUpdate=true;
 const geo=geos[0],kinds=new T.InstancedBufferAttribute(new Float32Array(limit),1);kinds.setUsage(T.DynamicDrawUsage);geo.setAttribute('wmPlantKind',kinds);
 const m=new T.InstancedMesh(geo,mat,limit);m.name='Living plant middle LOD botanical atlas';m.userData.localShadowReceiver=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.visible=false;m.boundingSphere=new T.Sphere();return m;
}
