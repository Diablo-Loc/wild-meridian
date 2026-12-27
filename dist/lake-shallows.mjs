// Optional mineral shallows from the existing, licensed CC0 Gravel Ground 01.
// R/G of the original basin-depth texture remain untouched. Its unused B/A
// store a small wrap-bordered, manually prefiltered physical mineral atlas;
// no extra texture unit, render target, draw, geometry or camera dependency.
import * as T from './vendor/three.module.min.js';
export const BASIN_N=384,PHOTO_N=256;
export const mineralMips=Object.freeze([192,96,48,24,12].map((n,i)=>Object.freeze({n,x:[1,195,293,343,369][i],y:1})));
const clamp=(a,x,b)=>Math.max(a,Math.min(b,x));
const wrap=(x,n)=>((x%n)+n)%n;
const decodeLuma=n=>2**((n/255-.5)/.23);
const encodeLuma=x=>Math.round(255*clamp(0,.5+.23*Math.log2(Math.max(.000001,x)),1));
const encodeUnit=x=>Math.round(255*clamp(0,x,1));

function sourceFields(photo){
 if(!ArrayBuffer.isView(photo)||photo.length!==PHOTO_N*PHOTO_N*4)throw Error('Incomplete mineral photograph');
 const l=new Float32Array(PHOTO_N*PHOTO_N),n=new Float32Array(l.length);
 for(let i=0;i<l.length;i++){
  if(photo[4*i+3]!==255)throw Error('Incomplete opaque mineral photograph');
  const nx=photo[4*i+1]/127.5-1,nz=photo[4*i+2]/127.5-1;
  l[i]=decodeLuma(photo[4*i]);
  // The bundled G/B are genuine tangent normal X/Y. Carry the measured
  // upward projection (not fabricated height) in the remaining channel.
  n[i]=Math.sqrt(Math.max(0,1-nx*nx-nz*nz));
 }
 return [l,n];
}
function resize(source,from,to){
 const out=new Float32Array(to*to);
 // Exact area-weighted source sample; average real linear radiance, never log
 // code values. Vertical flip to the texture's GL row convention is handled
 // when reading the original photo; subsequent levels keep this orientation.
 const scale=from/to,inv=1/(scale*scale);
 for(let y=0;y<to;y++)for(let x=0;x<to;x++){
  const x0=x*scale,x1=(x+1)*scale,y0=y*scale,y1=(y+1)*scale;
  let v=0;
  for(let j=Math.floor(y0);j<Math.ceil(y1);j++)for(let i=Math.floor(x0);i<Math.ceil(x1);i++){
   const w=(Math.min(i+1,x1)-Math.max(i,x0))*(Math.min(j+1,y1)-Math.max(j,y0));
   if(w>0)v+=w*source[wrap(j,from)*from+wrap(i,from)];
  }
  out[y*to+x]=v*inv;
 }
 return out;
}
export function packMineralAtlas(original,photo){
 if(!(original instanceof Uint8Array)||original.length!==BASIN_N*BASIN_N*4)throw Error('Original signed depth texture unavailable');
 const out=original.slice(),[a,b]=sourceFields(photo);
 // Canvas is top-left oriented, WebGL DataTexture rows start at the bottom.
 const flip=src=>{const dst=new Float32Array(src.length);for(let y=0;y<PHOTO_N;y++)dst.set(src.subarray(y*PHOTO_N,(y+1)*PHOTO_N),(PHOTO_N-1-y)*PHOTO_N);return dst};
 let prev=PHOTO_N,l=flip(a),n=flip(b);
 for(const m of mineralMips){
  l=resize(l,prev,m.n);n=resize(n,prev,m.n);prev=m.n;
  for(let y=-1;y<=m.n;y++)for(let x=-1;x<=m.n;x++){
   const source=wrap(y,m.n)*m.n+wrap(x,m.n),off=((m.y+y)*BASIN_N+m.x+x)*4;
   out[off+2]=encodeLuma(l[source]);out[off+3]=encodeUnit(n[source]);
  }
 }
 return out;
}
// Shared exact CPU witness of shader bounds and refraction floor solving.
export function mineralUV(u,v,level){
 const m=mineralMips[Math.max(0,Math.min(mineralMips.length-1,Math.floor(level)))];
 const fract=x=>x-Math.floor(x);
 return [(m.x+fract(u)*m.n)/BASIN_N,(m.y+fract(v)*m.n)/BASIN_N];
}
export function shallowWeight(depth,dist,day,ready=1){
 const smooth=(a,b,x)=>{const t=clamp(0,(x-a)/(b-a),1);return t*t*(3-2*t)};
 return ready*smooth(.035,.20,depth)*(1-smooth(2.35,4.15,depth))*(1-smooth(34,108,dist))*smooth(.30,.62,day);
}
export function refractedPath(depth,direction,depthAhead){
 if(depth<=0)return 0;
 const down=Math.max(.34,-direction[1]),t0=depth/down,gradient=(depthAhead-depth)/Math.max(.001,t0);
 return clamp(.12*t0,depth/Math.max(.24,down-gradient),Math.min(9,t0*1.8));
}
export async function readMineralPhoto(url=new URL('./media/layby/gravel-photo.png?lake-mineral=1',import.meta.url)){
 // A separate request identity for optional lake decode. The dry shore uses
 // the same static PNG without the query; true lake photo404 cannot disable
 // its pre-existing material. The source file and bytes are not duplicated.
 const response=await fetch(url,{mode:'same-origin',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('Missing mineral photograph');
 const bitmap=await createImageBitmap(await response.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 try{
  if(bitmap.width!==PHOTO_N||bitmap.height!==PHOTO_N)throw Error('Incomplete mineral photograph dimensions');
  const c=document.createElement('canvas');c.width=c.height=PHOTO_N;
  const cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(bitmap,0,0);
  return cx.getImageData(0,0,PHOTO_N,PHOTO_N).data;
 }finally{bitmap.close();}
}
const helper=`
uniform float wmLakeMineralReady;
uniform vec3 wmLakeBottomDirect;
uniform vec3 wmLakeBottomDiffuse;
float wmShallowWindow(float d,float dist,float light) {
 return wmLakeMineralReady*smoothstep(.035,.20,d)*(1.-smoothstep(2.35,4.15,d))*
 (1.-smoothstep(34.,108.,dist))*smoothstep(.30,.62,light);
}
vec2 wmBedLookup(vec2 tile,float level){
 vec3 r;
 ${mineralMips.map((m,i)=>`${i?'else ':''}if(level<${(i+.5).toFixed(1)})r=vec3(${m.x.toFixed(1)},${m.y.toFixed(1)},${m.n.toFixed(1)});`).join('\n ')}
 else r=vec3(${mineralMips.at(-1).x.toFixed(1)},1.,12.);
 return texture2D(basinDepth,(r.xy+fract(tile)*r.z)/384.).ba;
}
float wmBandWeight(float k,float footprint){return 1.-smoothstep(1.15,2.75,k*footprint);}
vec2 wmPacketSlope(vec2 p,vec2 h,float k,float a,float phase,float footprint){
 // Directional gravity/capillary dispersion and slowly modulated packets,
 // independent of camera, actual world meters and simulation seconds.
 float omega=sqrt(9.81*k+.000073*k*k*k);
 return h*(k*a*cos(dot(p,h)*k-clock*omega+phase)*wmBandWeight(k,footprint));
}
vec2 wmShallowSlope(vec2 p,float footprint){
 float envelope=.78+.22*sin(dot(p,vec2(.073,-.107))-clock*.27);
 float phase=.53*sin(dot(p,vec2(.092,.116))-clock*.32)+.34*cos(dot(p,vec2(.127,-.088))+clock*.21);
 return envelope*(wmPacketSlope(p,vec2(.852,.524),.92,.023,phase,footprint)
 +wmPacketSlope(p,vec2(-.337,.942),1.61,.0148,-phase,footprint)
 +wmPacketSlope(p,vec2(.977,-.213),2.74,.0091,phase*1.63+.7,footprint)
 +wmPacketSlope(p,vec2(.438,-.899),4.7,.0041,-phase*.69+1.9,footprint)
 +wmPacketSlope(p,vec2(-.731,-.682),8.3,.0017,phase*2.1+2.4,footprint));
}
vec3 wmDisplayToLinear(vec3 c){
 c=max(c,vec3(0.));
 return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));
}
vec3 wmLinearToDisplay(vec3 c){
 c=max(c,vec3(0.));
 return mix(c*12.92,1.055*pow(c,vec3(.4166666667))-.055,step(vec3(.0031308),c));
}
vec3 wmMineralTransmission(vec2 p,float depth,vec3 toEye,vec3 normal,float footprint,vec3 body){
 // Snell ray into water. The signed real bathymetry already in the game is
 // queried once along the ray. Bounded secant correction finds the same
 // locally planar bed without changing its depth stencil or terrain mesh.
 vec3 ray=refract(-toEye,normal,1./1.333);
 float down=max(.34,-ray.y),t0=depth/down;
 vec2 q0=p+t0*ray.xz;
 float slope=(lakeDepth(q0)-depth)/max(.001,t0);
 float travel=clamp(depth/max(.24,down-slope),.12*t0,min(9.,1.8*t0));
 float bedDepth=travel*down;
 vec2 q=p+travel*ray.xz;
 // 3 m real CC0 photo. Pre-filtered mip tiles share the same existing
 // texture; this is real mineral detail, not screen-space noise/color.
 vec2 uv=(q-(coastBounds.xy+vec2(86.,108.)))/3.;
 float lod=clamp(log2(max(1.,1.25*footprint*64.)),0.,4.);
 float l=floor(lod);
 vec2 sampleBA=mix(wmBedLookup(uv,l),wmBedLookup(uv,min(4.,l+1.)),fract(lod));
 float grain=clamp(exp2((sampleBA.x-.5)/.23),.24,3.6);
 // Same wet-bank linear mineral palette used by the real shore photo.
 // The measured normal projection gives bounded local diffuse slope relief.
 vec3 albedo=vec3(.101,.108,.087)*grain*(.57+.43*sampleBA.y);
 vec3 sigma=vec3(.44,.24,.19);
 float solar=max(0.,sunDir.y),sunCos=sqrt(max(.01,1.-(1.-solar*solar)/(1.333*1.333)));
 vec3 irradiance=wmLakeBottomDirect*exp(-sigma*bedDepth/sunCos)+wmLakeBottomDiffuse*exp(-sigma*bedDepth/.80);
 vec3 L=albedo*irradiance*(.96/3.14159265);
 vec3 T=exp(-sigma*travel);
 // Water's in-scattering is still its original hue, but in linear light
 // and scaled by this exact scene's current incoming illumination.
 float light=clamp(dot(wmLakeBottomDirect+wmLakeBottomDiffuse,vec3(.2126,.7152,.0722))/3.14159265,.04,1.65);
 return L*T+wmDisplayToLinear(body)*light*(1.-T);
}
`;
function once(s,marker,replacement){
 if(s.split(marker).length!==2)throw Error('Unmatched original lake shader marker');
 return s.replace(marker,()=>replacement);
}
export function mineralLakeFragment(source){
 let s=once(source,'vec2 ridgeAt(vec2 tile,float angle){',helper+'\nvec2 ridgeAt(vec2 tile,float angle){');
 s=once(s,'vec3 toEye=normalize(eye);',`vec3 toEye=normalize(eye);
 float wmBedWeight=wmShallowWindow(depth,dist,day);
 float wmBedFootprint=max(length(dFdx(p)),length(dFdy(p)));`);
 s=once(s,'vec3 normal=normalize(vec3(-dd.x*waveFade,1.,-dd.y*waveFade));',`vec3 normal=normalize(vec3(-dd.x*waveFade,1.,-dd.y*waveFade));
 if(wmBedWeight>0.){
  vec2 detail=wmShallowSlope(p,wmBedFootprint)*waveFade;
  normal=normalize(mix(normal,normalize(vec3(-detail.x,1.,-detail.y)),wmBedWeight));
 }`);
 s=once(s,'float stones=.86+.20*ns(p*1.2)+.12*ns(p*3.3);','float stones=wmBedWeight>.99999?1.:.86+.20*ns(p*1.2)+.12*ns(p*3.3);');
 s=once(s,'vec3 radiance=mix(through,skyRef,fresnel)+vec3(.53,.39,.23)*flash;',`vec3 radiance=mix(through,skyRef,fresnel)+vec3(.53,.39,.23)*flash;
 if(wmBedWeight>0.){
  vec3 sediment=wmMineralTransmission(p,depth,toEye,normal,wmBedFootprint,body);
  vec3 water=wmLinearToDisplay(mix(sediment,wmDisplayToLinear(skyRef),fresnel))+vec3(.53,.39,.23)*flash;
  radiance=mix(radiance,water,wmBedWeight);
 }`);
 return s;
}
export async function installLakeMinerals(scene,material,{readPhoto=readMineralPhoto}={}){
 const tex=material.uniforms?.basinDepth?.value,source=await readPhoto();
 if(!tex?.isDataTexture||tex.image.width!==BASIN_N||tex.image.height!==BASIN_N)throw Error('Wrong actual basin texture');
 // Atomic: prepare and validate everything before modifying any live byte,
 // uniform or shader. A missing module/image leaves complete original path.
 const bytes=packMineralAtlas(tex.image.data,source),shader=mineralLakeFragment(material.fragmentShader);
 const ready={value:0},direct={value:new T.Color(0,0,0)},diffuse={value:new T.Color(0,0,0)};
 Object.assign(material.uniforms,{wmLakeMineralReady:ready,wmLakeBottomDirect:direct,wmLakeBottomDiffuse:diffuse});
 tex.image.data=bytes;tex.needsUpdate=true;material.fragmentShader=shader;material.needsUpdate=true;
 scene.userData.lakeMineral='ready';
 const up=new T.Vector3(0,1,0),irr=new T.Vector3();let probe=null;
 return function update({sun,hemi,dir,active=true}){
  // Exact original sky/lighting remains authoritative. If measured moving
  // source is unavailable, retain original lake path instead of guessing.
  ready.value=active&&scene.userData.passSky==='ready'&&scene.userData.movingSky==='ready'&&scene.userData.measuredSkyAir?1:0;
  if(!ready.value)return;
  direct.value.copy(sun.color).multiplyScalar(sun.intensity*Math.max(0,dir.y));
  diffuse.value.copy(hemi.color).multiplyScalar(hemi.intensity);
  probe??=scene.children.find(o=>o.isLightProbe&&o.name==='Photographic alpine skylight')??null;
  if(probe?.intensity>0){
   probe.sh.getIrradianceAt(up,irr).multiplyScalar(probe.intensity);
   diffuse.value.r+=Math.max(0,irr.x);diffuse.value.g+=Math.max(0,irr.y);diffuse.value.b+=Math.max(0,irr.z);
  }
 };
}
