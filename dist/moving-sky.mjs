// Two real CC0 photographed cloud fields, packed by hemisphere direction.
// GPU sampling is seam-free and needs neither acos/asin/atan nor explicit
// texture gradients. Advected world-relative cloud planes keep the real
// photographed shapes rather than stretching clouds to track solar height.
import * as T from './vendor/three.module.min.js';
const DIR=new URL('./media/moving-sky/',import.meta.url);

// Normalized displacement in units of 2600m, shared by dome and lake.
// The wind varies smoothly, with an initially ~10m/s horizontal speed.
// No frame count or player movement drives the clouds.
export function cloudAdvection(seconds){
 const p=seconds*.0072,s=Math.sin(p),c=1-Math.cos(p);
 return [(1180*s+180*c)/2600,(620*s-720*c)/2600];
}
export function hemisphereUV(x,y,z){
 const d=Math.max(Math.abs(x)+Math.max(0,y)+Math.abs(z),1e-9);
 return [.5+.5*(x+z)/d,.5+.5*(x-z)/d];
}
async function loadPlate(file,loader){
 const t=await loader(new URL(file+'.webp',DIR));
 if(t.image.width!==1536||t.image.height!==1536){t.dispose();throw Error(' incomplete moving sky hemisphere');}
 t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
 return t;
}
export async function prepareMovingSky(load=url=>new T.TextureLoader().loadAsync(url.href)){
 const result=await Promise.allSettled([loadPlate('dawn',load),loadPlate('day',load)]);
 if(!result.every(r=>r.status==='fulfilled')){
  for(const r of result)if(r.status==='fulfilled')r.value.dispose();
  throw Error('Moving cloud photographs unavailable');
 }
 return {textures:result.map(r=>r.value),source:movingPhotoSource,drift:cloudAdvection};
}
export const movingPhotoSource=`
uniform sampler2D lowSky;
uniform sampler2D highSky;
uniform vec4 skyPhase;
uniform vec2 skyDrift;
uniform vec3 photographedHorizon;
vec3 displayRGB(vec3 x){
 x=max(x,vec3(0.));return mix(12.92*x,1.055*pow(x,vec3(.4166667))-.055,step(vec3(.0031308),x));
}
vec3 movingSample(sampler2D tex,vec3 dir,float altitude){
 float h=max(dir.y,0.);
 // World-centred distant layer: project physical horizontal observer/wind
 // displacement without changing the shape of the photographed clouds.
 float above=max(.47*altitude,altitude-cameraPosition.y);
 vec2 cloud=dir.xz*above+h*(cameraPosition.xz+vec2(310.,85.)-skyDrift*2600.);
 vec2 alongAcross=vec2(dot(cloud,vec2(skyPhase.w,-skyPhase.z)),dot(cloud,skyPhase.zw));
 float inv=.5/max(abs(alongAcross.x)+abs(alongAcross.y)+h*altitude,1.e-5);
 vec2 uv=.5+vec2(alongAcross.x+alongAcross.y,alongAcross.x-alongAcross.y)*inv;
 return texture2D(tex,uv).rgb;
}
vec3 sky(vec3 d){
 if(skyPhase.x<=0.)return classicSky(d);
 vec3 low,high;
 if(skyPhase.y<.9999)low=movingSample(lowSky,d,1780.);
 if(skyPhase.y>.0001)high=movingSample(highSky,d,2450.);
 vec3 cloud=skyPhase.y<=.0001?low:(skyPhase.y>=.9999?high:mix(low,high,skyPhase.y));
 float horizon=1.-smoothstep(.015,.70,max(d.y,0.));
 cloud=mix(cloud,photographedHorizon,mist*(.38+.48*horizon));
 float a=dot(d,sunDir),disk=smoothstep(.999979,.999995,a);
 // Real dawn photograph has a cloud-obscured solar disk; use a soft low sun
 // and preserve the actual scene sun's angular axis and shadow calculation.
 cloud=mix(cloud,vec3(1.,.93,.79),disk*(.25+.67*skyPhase.y)*(1.-.89*mist));
 vec3 display=displayRGB(cloud);
 if(skyPhase.x>.9999)return display;
 return mix(classicSky(d),display,skyPhase.x);
}`;
