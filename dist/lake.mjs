import * as T from './vendor/three.module.min.js';
import {lakeHorizonGrid,loadLakeHorizon} from './lake-horizon.mjs';
import {HALF,WATER,LAKE_WALK_Z,terrain,lakeWalk,clamp,mix} from './world.mjs';

const survey=await import('./survey-massif.mjs').catch(()=>null);
const RANGE=48, FLOOR=-8;
export const basinAtlas={x:-HALF,z:-HALF,spanX:2*HALF,spanZ:2*HALF,n:384};
const shoreX=lakeWalk().at(-1).x;
export const shoreAtlas={x:shoreX-86,z:LAKE_WALK_Z-108,spanX:232,spanZ:216,n:128};

// Signed meters, sampled at texel centers. RG jointly encode a linearly
// filterable 16-bit scalar rather than quantizing centimeter shallows.
export function encodeLakeDepth(depth) {
 const v=Math.round(clamp((depth-FLOOR)/RANGE,0,1)*65535);
 return [v>>8,v&255,0,255];
}
export function decodeLakeDepth(hi,lo) {return FLOOR+(hi*256+lo)*RANGE/65535}
export function makeLakeAtlas(box,surface=terrain) {
 const {x,z,spanX,spanZ,n}=box, bytes=new Uint8Array(n*n*4);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const wx=x+(i+.5)*spanX/n,wz=z+(j+.5)*spanZ/n;
  const depth=WATER-(surface(wx,wz)??terrain(wx,wz));
  bytes.set(encodeLakeDepth(depth),(j*n+i)*4);
 }
 return {box,bytes};
}
export function sampleLakeAtlas({box,bytes},x,z){
 const {n,spanX,spanZ}=box;
 const fx=clamp((x-box.x)/spanX*n-.5,0,n-1),fz=clamp((z-box.z)/spanZ*n-.5,0,n-1);
 const ix=Math.floor(fx),iz=Math.floor(fz);
 const get=(i,j)=>{const k=(Math.min(j,n-1)*n+Math.min(i,n-1))*4;return decodeLakeDepth(bytes[k],bytes[k+1])};
 return mix(mix(get(ix,iz),get(ix+1,iz),fx-ix),mix(get(ix,iz+1),get(ix+1,iz+1),fx-ix),fz-iz);
}
function prepareAtlas(box,surface){
 const {bytes}=makeLakeAtlas(box,surface);
 const tex=new T.DataTexture(bytes,box.n,box.n,T.RGBAFormat,T.UnsignedByteType);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 return {tex,bounds:new T.Vector4(box.x,box.z,box.spanX,box.spanZ)};
}
export function lakeUniforms(drawnSurface) {
 // The far bank is clipped by the rendered triangles, not the analytic
 // field. Keep the existing fine atlas around the walk and viewing deck.
 const main=prepareAtlas(basinAtlas,drawnSurface),shore=prepareAtlas(shoreAtlas);
 const {x,z,w,h,nx,nz,angles}=lakeHorizonGrid;
 const legacy=loadLakeHorizon();
 const skyline=new T.DataTexture(survey?survey.surveyedLakeHorizon(legacy):legacy,angles,nx*nz,T.RGBAFormat,T.UnsignedByteType);
 skyline.wrapS=T.RepeatWrapping;
 skyline.minFilter=skyline.magFilter=T.LinearFilter;skyline.generateMipmaps=false;skyline.needsUpdate=true;
 return {
  basinDepth:{value:main.tex},basinBounds:{value:main.bounds},
  coastDepth:{value:shore.tex},coastBounds:{value:shore.bounds},
  lakeSkyline:{value:skyline},lakeSkylineBounds:{value:new T.Vector4(x,z,w,h)},
  lakeHaze:{value:new T.Color()},lakeHazeDensity:{value:.000285}
 };
}
export function lakeFragment(common) {return common+`
uniform sampler2D basinDepth;
uniform vec4 basinBounds;
uniform sampler2D coastDepth;
uniform vec4 coastBounds;
uniform vec3 lakeHaze;
uniform vec4 lakeSkylineBounds;
uniform sampler2D lakeSkyline;
uniform float lakeHazeDensity;
varying vec3 wp;
float depthRG(sampler2D tex,vec2 uv) {
 vec2 rg=texture2D(tex,uv).rg;
 return ${FLOOR.toFixed(1)}+dot(rg,vec2(256.,1.))*(255.*${RANGE.toFixed(1)}/65535.);
}
float lakeDepth(vec2 p) {
 vec2 b=(p-basinBounds.xy)/basinBounds.zw,c=(p-coastBounds.xy)/coastBounds.zw;
 float margin=min(min(c.x,c.y),min(1.-c.x,1.-c.y));
 return mix(depthRG(basinDepth,b),depthRG(coastDepth,c),smoothstep(.0,.094,margin));
}
vec2 ridgeAt(vec2 tile,float angle){
 float row=tile.y*6.+tile.x;
 return texture2D(lakeSkyline,vec2(angle+0.5/128.,(row+0.5)/42.)).rg;
}
vec2 ridgeFromWater(vec2 p,vec3 ray){
 vec2 t=clamp((p-lakeSkylineBounds.xy)/lakeSkylineBounds.zw,0.,1.)*vec2(5.,6.);
 vec2 a=min(floor(t),vec2(4.,5.)),f=t-a;
 float angle=atan(ray.x,-ray.z)/6.28318530718;
 return mix(mix(ridgeAt(a,angle),ridgeAt(a+vec2(1.,0.),angle),f.x),
            mix(ridgeAt(a+vec2(0.,1.),angle),ridgeAt(a+vec2(1.,1.),angle),f.x),f.y);
}
vec2 slopeWave(vec2 p,vec2 heading,float k,float a,float v) {
 return heading*(k*a*cos(dot(p,heading)*k-clock*v));
}
void main(){
 vec2 p=wp.xz;
 vec3 eye=cameraPosition-wp;
 float dist=length(eye), depth=max(0.,lakeDepth(p));
 vec3 toEye=normalize(eye);
 float waveFade=(.28+.72*smoothstep(.04,1.25,depth))*(1.-smoothstep(60.,1550.,dist));
 vec2 dd=slopeWave(p,vec2(.882,.471),.74,.025,.80)
        +slopeWave(p,vec2(-.188,.982),1.78,.010,1.56)
        +slopeWave(p,vec2(.969,-.247),3.12,.0048,2.10);
 vec3 normal=normalize(vec3(-dd.x*waveFade,1.,-dd.y*waveFade));
 vec3 reflected=reflect(-toEye,normal);
 float cosView=clamp(dot(toEye,normal),0.,1.);
 float fresnel=.0204+.9796*pow(1.-cosView,5.);
 float optical=depth/(.47+.53*cosView);
 vec3 transmitted=exp(-vec3(.44,.24,.19)*optical);
 float stones=.86+.20*ns(p*1.2)+.12*ns(p*3.3);
 vec3 bottom=mix(vec3(.043,.058,.066),vec3(.37,.365,.284),day)*stones;
 vec3 body=mix(vec3(.013,.033,.046),vec3(.036,.184,.172),day);
 vec3 through=bottom*transmitted+body*(1.-transmitted);
 vec3 skyRef=sky(reflected);
 // Broad, terrain-derived silhouettes only. No added scene render, no
 // printed backdrop. Four rim samples keep shore-to-shore parallax smooth.
 vec2 ridge=ridgeFromWater(p,reflected);
 float raySlope=max(0.,reflected.y)/max(.10,length(reflected.xz));
 float edge=ridge.r*.88;
 float ridgeShade=(1.-smoothstep(edge-.043,edge+.023,raySlope))
   *smoothstep(.46,2.20,depth)*smoothstep(.008,.024,edge)*(.52+.28*day);
 vec3 reflectedLand=mix(vec3(.014,.027,.042),vec3(.118,.152,.129),day);
 reflectedLand=mix(reflectedLand,lakeHaze,ridge.g*(.18+.27*day));
 skyRef=mix(skyRef,reflectedLand,ridgeShade);
 float flash=pow(max(dot(reflected,sunDir),0.),390.)*day*(1.-ridgeShade*.86);
 vec3 radiance=mix(through,skyRef,fresnel)+vec3(.53,.39,.23)*flash;
 float haze=1.-exp(-pow(lakeHazeDensity*dist,2.));
 gl_FragColor=vec4(mix(radiance,lakeHaze,haze),1.);
}`}
