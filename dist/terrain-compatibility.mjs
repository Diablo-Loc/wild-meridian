// WebGL2 guarantees at least 16 fragment texture units, not 32. The fully
// layered v54 terrain needs up to 30. Keep a real, opaque photo-based
// material on low-budget GPUs, and a recovery path for actual link errors.
// No additional terrain geometry, clipping, transparent surface or network
// telemetry. This module uses only the existing, licensed local scan assets.
import * as T from './vendor/three.module.min.js';
let verge=null;
let soil=null; // Optional, a missing module must not break the playable baseline.
import {HALF,roadX,lakeWalk,WATER} from './world.mjs';
import {groundColorSampler,makeShoulderStrip} from './shoulder-strip.mjs';
import {roadFinish} from './road-surface.mjs';
import {applyGroundDetail} from './ground-detail.mjs';
import {applyGroundContact} from './ground-contact.mjs';
import {applyHeadwallPhoto} from './headwall-photo.mjs';

export const terrainBuild='v54-terrain16-r2';
export const minimumFullSamplers=32;
export const chooseTerrainProfile=c=>c?.isWebGL2&&Number(c.maxTextures)>=minimumFullSamplers?'full':'compatible';
const dim=768,root=new URL('./media/',import.meta.url);
const channels=[
 ['humus/moss-albedo.webp','humus/moss-surface.webp'],
 ['humus/duff-albedo.webp','humus/duff-surface.webp'],
 ['mature-fir/earth-color.webp','mature-fir/earth-normal.webp'],
 ['mature-fir/needle-color.webp','mature-fir/needle-normal.webp'],
 ['meadow/leafy-grass-color.webp','meadow/leafy-grass-normal.webp']
];
let packPromise=null,packState='idle';
export const compatPhotoState=()=>packState;
export function loadCompatibleScans(){
 if(packPromise)return packPromise;
 packState='loading';
 packPromise=(async()=>{
  const extra=import('./verge-ecotone.mjs').then(m=>{verge=m;return m.loadVerge();}).catch(()=>null);
  const pedon=import('./pedon-floor.mjs').then(m=>{soil=m;return m.loadPedon();}).catch(()=>null);
  const files=channels.flat(),images=await Promise.allSettled(files.map(async f=>{
   const res=await fetch(new URL(f,root),{mode:'same-origin',signal:AbortSignal.timeout(30000)});
   if(!res.ok)throw Error('Missing local scan '+f);
   return createImageBitmap(await res.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  }));
  try{
   if(images.some(s=>s.status!=='fulfilled'))throw Error('Incomplete compatible scan set');
   const planes=await pedon,edge=await extra,extend=!!planes&&edge?.length===2,depth=channels.length+(extend?1:0);
   const stride=dim*dim*4,data=[new Uint8Array(depth*stride),new Uint8Array(depth*stride)];
   const cn=document.createElement('canvas');cn.width=cn.height=dim;
   const ctx=cn.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Scan decode unavailable');
   ctx.translate(0,dim);ctx.scale(1,-1);ctx.globalCompositeOperation='copy';
   for(let i=0;i<images.length;i++){
    const im=images[i].value;
    if(!im.width||!im.height)throw Error('Invalid source scan');
    ctx.drawImage(im,0,0,dim,dim);
    data[i%2].set(ctx.getImageData(0,0,dim,dim).data,(i>>1)*stride);
    await new Promise(r=>setTimeout(r,0));
   }
   const active=!!soil?.replaceSoilLayers(data,0,planes),margin=extend&&active&&verge.appendPlanes(data,channels.length,edge);
   return data.map((p,i)=>{const t=new T.DataArrayTexture(p,dim,dim,depth);t.userData.wmVerge=margin;
    t.userData.wmPedon=active;t.colorSpace=i?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
   });
  }finally{for(const r of images)if(r.status==='fulfilled')r.value.close();}
 })().then(pair=>{packState='ready';return pair;},()=>{packState='fallback';return null;});
 return packPromise;
}
function rgba(bytes,w,h){const t=new T.DataTexture(bytes,w,h,T.RGBAFormat);t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;}
const axisCols=2*HALF/5+1;
const deriv=z=>(roadX(z+.001)-roadX(z-.001))/.002;
const coeff=([a,b])=>{const w=b-a,x=roadX(a),y=roadX(b),u=w*deriv(a),v=w*deriv(b);return [a,w,x,u,3*(y-x)-2*u-v,2*(x-y)+u+v];};
const num=x=>x.toFixed(8);
const poly=([a,w,c,m,n,p])=>`float t=clamp((z-${num(a)})/${num(w)},0.,1.);return ${num(c)}+t*(${num(m)}+t*(${num(n)}+t*${num(p)}));`;
const scope=`
 float wmCompatAxis(float z){if(z<635.){${poly(coeff([410,635]))}}else{${poly(coeff([635,810]))}}}
 float wmCompatWide(vec3 p){
  float d=wmCompatAxis(p.z)-p.x,rag=.28*sin(p.z*.91)+.16*sin(p.z*2.47);
  return smoothstep(6.52+rag,7.55+rag+.21*sin(p.z*1.15+p.x*.42),d)*(1.-smoothstep(420.,535.,d))*smoothstep(410.,480.,p.z)*(1.-smoothstep(738.,810.,p.z))*smoothstep(22.,27.,p.y)*(1.-smoothstep(225.,275.,p.y));
 }
 float wmCompatRoad(vec2 p){
  float u=(p.y+${HALF.toFixed(1)})/5.;
  vec2 code=texture2D(wmCompatStrip,vec2((u+.5)/${axisCols.toFixed(1)},.5/3.)).rg;
  return -1024.+dot(code,vec2(256.,1.))*(255.*768./65535.);
 }
 float wmCompatClose(vec2 p,float d){
  return smoothstep(574.,589.,p.y)*(1.-smoothstep(683.,698.,p.y))*smoothstep(-46.,-33.,d)*(1.-smoothstep(9.,18.,d));
 }
 float wmCompatMineral(vec2 p,float ad){
  float rim=7.1+.73*sin(p.y*.83+.55*sin(p.y*1.9))+.44*sin(p.x*3.1+p.y*2.3);
  return (1.-smoothstep(max(5.80,rim-1.),max(7.,rim+1.55),ad))*smoothstep(3.78,4.53,ad);
 }
`;
const shoreEnd=lakeWalk().at(-1),shoreStart=lakeWalk()[0];
const patch=`
 vec2 p=vWmCompatWorld.xz;
 float d=p.x-wmCompatRoad(p),ad=abs(d);
 vec2 fuv=(p-wmCompatFieldBounds.xy)/wmCompatFieldBounds.zw;
 vec4 field=vec4(0.,0.,0.,1.);
 if(all(greaterThan(fuv,vec2(0.)))&&all(lessThan(fuv,vec2(1.))))field=texture2D(wmCompatField,fuv);
 float coverage=smoothstep(.01,.60,field.r),grass=mix(.54,field.g,coverage),canopy=mix(.48,field.b,coverage);
 float wide=wmCompatWide(vWmCompatWorld);
 vec3 geoWide=cross(dFdx(vWmCompatWorld),dFdy(vWmCompatWorld));
 wide*=smoothstep(.64,.86,abs(geoWide.y)/max(length(geoWide),.000001));
 // Preserve the authored biome reflectance (not two multiplied albedos)
 // and the existing measured meadow coverage using the packed turf scan.
 float meadowW=.91*clamp(vWmCompatMeadow,0.,1.)*smoothstep(5.8,8.6,ad)*smoothstep(${(WATER+.42).toFixed(2)},${(WATER+1.20).toFixed(2)},vWmCompatWorld.y);
 float closeW=wmCompatClose(p,d)*wmCompatCloseOn*(1.-wide);
 vec2 micro=vec2(0.);float microW=0.,ambientAO=1.;
 if(meadowW>.001){
  vec3 turf=texture(wmCompatColor,vec3(p/2.,4.)).rgb;
  vec3 grassTone=clamp(turf/vec3(.305,.227,.0976),vec3(.50),vec3(1.65))*vec3(.87,1.16,.65);
  diffuseColor.rgb*=mix(vec3(1.),grassTone/max(.001,wmGroundFactor),meadowW);
  micro=(texture(wmCompatSurface,vec3(p/2.,4.)).xy*2.-1.)*.53;microW=meadowW;
  roughnessFactor=mix(roughnessFactor,.96,meadowW);
 }
 // Match the shared gravel verge before the local fine ground has finished.
 float mottle=.5+.24*sin(p.y*.69+sin(p.x*1.9))+.22*sin(p.x*1.7-p.y*.83);
 if(p.x> -1024.&&p.x< -256.&&abs(p.y)<2300.&&ad>4.05&&ad<8.75){
  float shore=step(0.,d)*(1.-smoothstep(24.,40.,abs(p.y-(${shoreEnd.z.toFixed(2)}))));
  float outer=8.18+(mottle-.5)*.7-1.85*shore;
  float shoulder=smoothstep(4.05,4.74,ad)*(1.-smoothstep(5.82-.22*shore,outer,ad));
  float u=(p.y+${HALF.toFixed(1)})/5.;
  vec3 soil=texture2D(wmCompatStrip,vec2((u+.5)/${axisCols.toFixed(1)},(d<0.?1.5:2.5)/3.)).rgb*.847;
  vec3 tone=mix(vec3(.158,.142,.113),soil,.26);
  float bay=step(0.,d)*smoothstep(-87.,-81.,p.y)*(1.-smoothstep(-50.,-46.,p.y));
  tone=mix(tone,vec3(.218,.194,.153),bay*.87);
  vec3 photo=texture2D(wmCompatGravel,p/3.).rgb;
  vec3 gravelTone=tone*clamp(1.+1.53*(photo.r-.5),.58,1.48)*(.92+.16*mottle);
  diffuseColor.rgb=mix(diffuseColor.rgb,gravelTone,shoulder*wmCompatGravelReady);
  micro=(photo.gb*2.-1.)*.38;
  microW=shoulder*wmCompatGravelReady;
  roughnessFactor=mix(roughnessFactor,.96,microW);
 }
 // Actual dry forest/lichen scans at the same metric scales and domain as v54.
 if(wide>.001){
  vec2 warp=vec2(.68*sin(.24*p.y+.09*p.x),.82*sin(.17*p.x-.12*p.y));
  vec2 uvM=mat2(.91,-.415,.415,.91)*(p+warp)/3.001,uvD=mat2(.63,.777,-.777,.63)*(p-.54*warp)/1.5;
  vec3 mp=texture(wmCompatColor,vec3(uvM,0.)).rgb,dp=texture(wmCompatColor,vec3(uvD,1.)).rgb;
  vec4 ms=texture(wmCompatSurface,vec3(uvM,0.)),ds=texture(wmCompatSurface,vec3(uvD,1.));
  float wet=.37+.19*sin(.32*p.x+.17*p.y+.9*sin(.21*p.y))+.13*sin(.51*p.y-.13*p.x)+.37*grass-.13*canopy;
  float pigment=clamp((mp.g-mp.b)/max(.04,mp.r+mp.g+mp.b),0.,1.);
  float pockets=smoothstep(.47,.67,wet+.44*(pigment-.17)+.12*(ms.a-ds.a));
  float ao=mix(ds.a,ms.a,pockets);
  vec3 organic=mix(dp,mp,pockets)*mix(1.,.79,canopy);
  diffuseColor.rgb=mix(diffuseColor.rgb,organic,wide);
  roughnessFactor=mix(roughnessFactor,.64+.36*mix(ds.b,ms.b,pockets),wide);
  vec2 mn=ms.rg*2.-1.,dn=ds.rg*2.-1.;
  vec2 wideN=mix(vec2(.63*dn.x+.777*dn.y,.777*dn.x-.63*dn.y),vec2(.91*mn.x-.415*mn.y,-.415*mn.x-.91*mn.y),pockets)*1.10;
  micro=mix(micro,wideN,wide);microW=max(microW,wide);ambientAO=mix(1.,mix(.48,1.,ao),wide)*field.a;
 }
 // Same irregular mineral edge, close-region mask, photo scales and normal
 // rotations as the existing near road, but six individual maps become
 // two array samplers. No large inherited shader or expensive extra layers.
 if(closeW>.001){
  vec3 cr=texture2D(map,p/3.2).rgb,stoneN=texture2D(normalMap,p/3.2).xyz*2.-1.;
  vec3 fine=texture2D(wmCompatGravel,p/3.).rgb;
  vec3 stoneBase=cr*vec3(2.05,2.04,2.02)*clamp(.70+(fine.r-.33)*1.1,.57,1.30);
  vec2 mineralN=mix(stoneN.xy,(fine.gb*2.-1.),.76)*1.18;
  float cavity=.78+.22*clamp(.4+stoneN.z*.9,0.,1.),stoneR=texture2D(roughnessMap,p/3.2).r;
  vec2 euv=vec2(.84*p.x+.543*p.y,-.543*p.x+.84*p.y)/2.,nuv=vec2(-p.y,p.x)/2.;
  vec3 earth=texture(wmCompatColor,vec3(euv,2.)).rgb,needles=texture(wmCompatColor,vec3(nuv,3.)).rgb,turf=texture(wmCompatColor,vec3(p/2.,4.)).rgb;
  vec2 dirtN=texture(wmCompatSurface,vec3(euv,2.)).xy*2.-1.,needleN=texture(wmCompatSurface,vec3(nuv,3.)).xy*2.-1.,turfN=texture(wmCompatSurface,vec3(p/2.,4.)).xy*2.-1.;
  float pockets=.5+.19*sin(p.x*.81+p.y*.37)+.17*sin(p.x*1.27-p.y*.74)+.13*sin(p.x*2.9+p.y*1.75);
  float leaves=smoothstep(.29,.70,pockets),moss=smoothstep(.55,.86,pockets+.40*(turf.g-.12))*smoothstep(8.,12.,ad)*.73;
  float rocky=(1.-smoothstep(.28,.52,pockets+.23*(needles.r-.12)))*.78,gravel=wmCompatMineral(p,ad);
  vec3 soil=mix(earth*vec3(1.50,1.32,1.11),needles*vec3(.91,.82,.69),leaves);
  soil=mix(soil,cr*vec3(1.18,1.08,.98),rocky);soil=mix(soil,turf*vec3(.75,.88,.55),moss);
  vec2 organN=mix(mix(vec2(.84*dirtN.x-.543*dirtN.y,.543*dirtN.x+.84*dirtN.y),vec2(needleN.y,-needleN.x),leaves),turfN,moss);
  vec2 closeN=mix(mix(organN,stoneN.xy,rocky),mineralN,gravel);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(soil,stoneBase,gravel)*cavity,closeW);
  roughnessFactor=mix(roughnessFactor,mix(.985,mix(.88,.995,stoneR),gravel),closeW);
  micro=mix(micro,closeN,closeW);microW=max(microW,closeW);ambientAO*=mix(1.,field.a,closeW);
 }
 // Mineral shoreline only near Bến Sương: actual gravel photo and damp
 // sediment in the existing low water-height band. Ordinary base PBR stays
 // elsewhere, including the east hillside and all distant valley geometry.
 float shoreU=p.x-(${shoreEnd.x.toFixed(3)}),shoreV=p.y-(${shoreEnd.z.toFixed(3)}),dh=vWmCompatWorld.y-${WATER.toFixed(1)};
 float shoreW=smoothstep(${(shoreStart.x-shoreEnd.x+3).toFixed(3)},${(shoreStart.x-shoreEnd.x+7).toFixed(3)},shoreU)*(1.-smoothstep(16.,24.,shoreU))*(1.-smoothstep(36.,46.,abs(shoreV)))*smoothstep(-.08,.12,dh)*(1.-smoothstep(2.15,2.75,dh))*wmCompatGravelReady;
 if(shoreW>.001){
  vec3 f=texture2D(wmCompatGravel,p/3.).rgb;
  float wet=1.-smoothstep(.14,.73,dh);
  vec3 gravel=mix(vec3(.23,.21,.17),vec3(.11,.12,.10),wet)*clamp(.67+f.r,.55,1.45);
  diffuseColor.rgb=mix(diffuseColor.rgb,gravel,shoreW);
  roughnessFactor=mix(roughnessFactor,mix(.98,.86,wet),shoreW);micro=mix(micro,(f.gb*2.-1.)*.76,shoreW);microW=max(microW,shoreW);
 }
`;
const tillPatch=`
 if(vWmCompatTill.x>.001){
  vec2 euv=vec2(.84*p.x+.543*p.y,-.543*p.x+.84*p.y)/2.,nuv=vec2(-p.y,p.x)/2.;
  vec3 earth=texture(wmCompatColor,vec3(euv,2.)).rgb,leaf=texture(wmCompatColor,vec3(nuv,3.)).rgb,turf=texture(wmCompatColor,vec3(p/2.,4.)).rgb;
  vec3 f=texture2D(wmCompatGravel,p/3.).rgb;
  float load=clamp(vWmCompatTill.y+(f.r-.52)*1.95,0.,1.),organic=clamp(vWmCompatTill.z+(leaf.g-.24)*.54,0.,1.);
  float grain=clamp((f.r-.44)*2.6+.76,.32,1.64);
  vec3 loam=mix(earth*vec3(1.48,1.39,1.27),leaf*vec3(1.08,1.06,.93),organic*.76);
  vec3 tilled=mix(loam*clamp(.66+1.56*leaf.g,.66,1.55),vec3(.254,.226,.182)*grain,load*.81);
  float islands=smoothstep(.36,.68,dot(turf,vec3(.22,.66,.12))+organic*.30+.10*sin(.83*p.x+.72*p.y))*(1.-load)*.76;
  tilled=mix(tilled,turf*vec3(.81,.97,.74),islands);
  float w=clamp(vWmCompatTill.x+(leaf.g-.18)*.55*vWmCompatTill.x*(1.-vWmCompatTill.x),0.,1.);
  diffuseColor.rgb=mix(diffuseColor.rgb,tilled*field.a,w);roughnessFactor=mix(roughnessFactor,.992,w);
  vec2 en=texture(wmCompatSurface,vec3(euv,2.)).xy*2.-1.,ln=texture(wmCompatSurface,vec3(nuv,3.)).xy*2.-1.;
  vec2 dirtN=vec2(.84*en.x-.543*en.y,.543*en.x+.84*en.y);
  micro=mix(micro,mix(mix(dirtN,vec2(ln.y,-ln.x),organic*.76),f.gb*2.-1.,load*.87),w);microW=max(microW,w);
 }
`;
export function installCompactMaterial(mat,u,till=false){
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey.call(mat);
 const ground=()=>{const p=u.wmCompatColor?.value?.userData?.wmPedon&&soil?soil.pedonFragment(patch,true):patch;return u.wmCompatColor?.value?.userData?.wmVerge&&verge?verge.enhanceVerge(p,true):p;};
 mat.onBeforeCompile=function(s,r){
  prev.call(this,s,r);Object.assign(s.uniforms,u);
  s.vertexShader='attribute float meadowCover;varying float vWmCompatMeadow;varying vec3 vWmCompatWorld;'+(till?'\nattribute vec3 tillBlend;varying vec3 vWmCompatTill;':'')+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWmCompatWorld=position;vWmCompatMeadow=meadowCover;'+(till?'\n vWmCompatTill=tillBlend;':''));
  s.fragmentShader=`varying float vWmCompatMeadow;varying vec3 vWmCompatWorld;
 uniform highp sampler2DArray wmCompatColor,wmCompatSurface;
 uniform sampler2D wmCompatField,wmCompatStrip,wmCompatGravel;
 uniform vec4 wmCompatFieldBounds;
 uniform float wmCompatCloseOn,wmCompatGravelReady;
 `+(till?'varying vec3 vWmCompatTill;\n':'')+scope+s.fragmentShader
   .replace('#include <normal_fragment_begin>',ground()+(till?tillPatch:'')+'\n#include <normal_fragment_begin>')
   .replace('#include <clearcoat_normal_fragment_begin>',`if(microW>.001)normal=normalize(mix(normal,normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3(micro.x,0.,-micro.y)*.94),clamp(microW,0.,1.)));\n#include <clearcoat_normal_fragment_begin>`)
   .replace('#include <aomap_fragment>','#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=ambientAO;reflectedLight.indirectSpecular*=ambientAO;')
   .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n if(wide>.001){material.specularColor*=mix(1.,.035,wide);material.specularF90*=mix(1.,.08,wide);}');
 };
 mat.customProgramCacheKey=()=>key+':wm-compatible-terrain-16-v1:'+Number(till)+(u.wmCompatColor?.value?.userData?.wmPedon?':wm-pedon-1':'')+(u.wmCompatColor?.value?.userData?.wmVerge?':wm-verge-1':'');mat.needsUpdate=true;return mat;
}

// Conservatively count EVERY active sampler including arrays, regardless of
// stage, rather than relying solely on the total GL texture limit.
const samplerTypes=new Set([0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7]);
export function inspectProgram(gl,program,cap){
 if(!program)return null;
 const linked=gl.getProgramParameter(program,gl.LINK_STATUS)===true;
 let samplers=0;
 if(linked)for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
  const u=gl.getActiveUniform(program,i);if(u&&samplerTypes.has(u.type))samplers+=u.size;
 }
 return {linked,samplers,within:linked&&samplers<=cap,error:linked?'':String(gl.getProgramInfoLog(program)??'link failed').slice(0,600)};
}
export function createTerrainCompatibility(renderer,scene,groundMesh,roadMesh,source,roadSource,base,field,originalGeometry,contact,headwall=true,eastArt=null,closure=null){
 const gl=renderer.getContext(),caps=renderer.capabilities,cap=caps.maxTextures,webgl2=caps.isWebGL2;
 let mode=webgl2?chooseTerrainProfile(caps):'photo-base',reason=mode==='full'?'':webgl2?'Giới hạn texture của GPU':'WebGL1 · nền ảnh tương thích',oldRoad=false,baseEmergency=false,compactFailed=false,compact=null,compactTill=null,scans=null,asked=false,air=null,roadSafe=null;
 const calibrate=m=>{if(contact)applyGroundContact(m,contact);applyGroundDetail(m);if(headwall)applyHeadwallPhoto(m);return m;};
 base.name='Terrain / base CC0 scans';calibrate(base);eastArt?.install(base,'base');
 const fresh=()=>calibrate(base.clone());
 const scanStatus=()=>mode==='full'?'full':compact?'ready':compactFailed?'fallback':packState==='ready'?'linking':packState;
 const pendingErrors=new Map(),inspected=new WeakMap(),records=new Map(),tills=new Map(),prepared=new Set();
 let data=field?.map??new Uint8Array([0,0,0,255]),bounds=field?.bounds??[0,0,1,1];
 const fieldTex=rgba(data,Math.round(bounds[2]),Math.round(bounds[3])),strip=rgba(makeShoulderStrip(groundColorSampler(originalGeometry)),axisCols,3),neutral=rgba(new Uint8Array([128,128,128,255]),1,1);
 neutral.wrapS=neutral.wrapT=T.RepeatWrapping;
 const uniform={wmCompatField:{value:fieldTex},wmCompatFieldBounds:{value:new T.Vector4(...bounds)},wmCompatStrip:{value:strip},wmCompatGravel:{value:neutral},wmCompatGravelReady:{value:0},wmCompatCloseOn:{value:0}};
 const priorError=renderer.debug.onShaderError;
 renderer.debug.onShaderError=(g,p,v,f)=>{
  pendingErrors.set(p,String(g.getProgramInfoLog(p)||g.getShaderInfoLog(f)||g.getShaderInfoLog(v)||'shader failed').slice(0,600));
  if(priorError)priorError(g,p,v,f);else console.error('THREE.WebGLProgram: Shader Error / Wild Meridian:',pendingErrors.get(p));
 };
 function applyAir(m){if(air)air(m);}
 function emergency(){
  if(!baseEmergency){baseEmergency=true;const m=new T.MeshBasicMaterial({name:'Terrain / source photo emergency',map:base.map,color:base.color,vertexColors:true,side:T.FrontSide});base=m;applyAir(m);}
  mode='photo-base';compactFailed=true;compact=null;compactTill=null;apply();
 }
 function request(){
  if(asked||!webgl2)return;asked=true;loadCompatibleScans().then(p=>{if(!p)return;scans=p;Object.assign(uniform,{wmCompatColor:{value:p[0]},wmCompatSurface:{value:p[1]}});});
 }
 function apply(){
  if(mode!=='full'){
   groundMesh.material=compact??base;groundMesh.userData.localShadowReceiver=true;groundMesh.userData.compatTerrain=true;
   for(const [mesh] of tills){mesh.material=compactTill??compact??base;mesh.userData.localShadowReceiver=true;mesh.userData.compatTerrain=true;}
  }
  if(oldRoad)roadMesh.material=roadSafe;
 }
 // A rejected optional array/shader must restore the original working
 // district before reducing the whole terrain profile. Retain prior art
 // until real linked materials succeed; a retry of untouched v59 is safe.
 function restoreDistrict(){if(closure?.rollback()){prepared.clear();return true;}if(!eastArt?.rollback?.())return false;prepared.clear();return true;}
 function recover(why){if(restoreDistrict())return true;if(mode==='full'){mode='compatible';reason=why;apply();request();return true;}if(mode==='compatible'&&compact){compactFailed=true;compact=compactTill=null;mode='photo-base';reason=why;apply();return true;}if(mode==='compatible'||mode==='photo-base'){reason=why;emergency();return true;}return false;}
 if(mode!=='full'){apply();request();}
 function inspect(m,drawn=false){
  const props=renderer.properties.get(m),p=props.currentProgram?.program;
  // Three keeps the previous program on a dirty material until setProgram
  // actually binds its new version. A culled mesh (or an interrupted draw)
  // can retain the rejected array program after the original 2D art returns.
  // Never downgrade the restored terrain on that stale native link result.
  // Explicit compile/stage probes below must still check their own program.
  if(!p||(drawn&&props.__version!==m.version))return null;
  if(!inspected.has(p))inspected.set(p,inspectProgram(gl,p,cap));
  const v=inspected.get(p);records.set(m.name||'Road',v);return v;
 }
 function stage(m,mesh,cam){
  const temp=new T.Scene(),proxy=new T.Mesh(mesh.geometry,m);proxy.receiveShadow=mesh.receiveShadow;temp.add(proxy);
  renderer.compile(temp,cam,scene);const r=inspect(m);return !!r?.within;
 }
 function before(cam){
  pruneTills();
  if(mode==='compatible'&&!compact&&!compactFailed&&scans){
   const m=installCompactMaterial(fresh(),uniform);m.name='Terrain / compatible real scans';eastArt?.install(m,'compact');applyAir(m);closure?.register(m,'terrain');
   const till=installCompactMaterial(fresh(),uniform,true);till.name='Terrain / compatible till scans';eastArt?.install(till,'compact-till');applyAir(till);closure?.register(till,'terrain');
   try{if(stage(m,groundMesh,cam)||(restoreDistrict()&&stage(m,groundMesh,cam))){compact=m;compactTill=till;apply();}else{m.dispose();till.dispose();compactFailed=true;mode='photo-base';reason='Shader ảnh đất không liên kết';apply();}}
   catch{m.dispose();till.dispose();if(!restoreDistrict()){compactFailed=true;mode='photo-base';reason='Không biên dịch được ảnh đất';}apply();}
  }
  if(compactTill)for(const mesh of tills.keys())if(mesh.visible&&mesh.material===compactTill&&!prepared.has(mesh)){prepared.add(mesh);try{if(!stage(compactTill,mesh,cam))recover('Shader nền bờ hồ không liên kết');}catch{recover('Không biên dịch được nền bờ hồ');}}
 }
 function pruneTills(){for(const [mesh]of tills){if(!mesh.parent)tills.delete(mesh);}}
 function after(){
  for(const mesh of [groundMesh,...tills.keys()]){
   if(!mesh.visible)continue;
   for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
    const r=inspect(m,true);if(r&&!r.within){
     if(restoreDistrict())return; // all old programs rebind on next native frame
     if(mode==='full'){recover(r.error||'Shader nền vượt giới hạn texture');break;}
     if(compact||!baseEmergency)recover(r.error||'Shader nền không liên kết');
    }
   }
  }
  const road=inspect(roadMesh.material);
  if(road&&!road.within&&!oldRoad){
   oldRoad=true;roadSafe=roadFinish();roadSafe.name='Road / source asphalt compatibility';applyAir(roadSafe);roadMesh.material=roadSafe;
  }else if(road&&!road.within&&oldRoad&&!roadSafe.isMeshBasicMaterial){
   roadSafe=new T.MeshBasicMaterial({vertexColors:true,color:0xffffff,map:new T.TextureLoader().load(new URL('road/asphalt-fine.webp',root).href)});roadSafe.name='Road / basic geometry';roadMesh.material=roadSafe;
  }
 }
 return {
  get active(){return mode!=='full';},get mode(){return mode;},status:()=>({mode,reason,scan:scanStatus(),cap}),
  material(){return mode==='full'?source:compact??base;},
  registerTill(mesh,m){tills.set(mesh,m);if(mode!=='full'){mesh.material=compactTill??compact??base;mesh.userData.localShadowReceiver=true;mesh.userData.compatTerrain=true;}},
  updateTill(mesh,m){if(mode!=='full'){mesh.material=compactTill??compact??base;mesh.userData.localShadowReceiver=true;mesh.userData.compatTerrain=true;}else mesh.material=m;},
  close(on){uniform.wmCompatCloseOn.value=on?1:0;},
  shoulder(pair){if(pair){uniform.wmCompatStrip.value=pair.strip;uniform.wmCompatGravel.value=pair.photo;uniform.wmCompatGravelReady.value=1;}},
  setAir(fn){air=fn;applyAir(base);if(compact)applyAir(compact);if(compactTill)applyAir(compactTill);if(roadSafe)applyAir(roadSafe);},
  before,after,recover,
  diagnostics(){
   const e=gl.getExtension('WEBGL_debug_renderer_info');return {build:terrainBuild,mode,reason,api:webgl2?'WebGL2':'WebGL1',renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'Không có thông tin adapter',fragmentUnits:cap,combinedUnits:gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS),varyings:caps.maxVaryings,scan:scanStatus(),basePhotos:[base.map,base.normalMap,base.roughnessMap].map(t=>!!t?.image?.width),gravel:!!uniform.wmCompatGravelReady.value,groups:Object.fromEntries(records),errorCount:pendingErrors.size};
  }
 };
}
