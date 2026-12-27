// World-space roadside radiance surrogate. Four measured probe anchors from the
// published planting/TIN plus the actual CC0 sunrise/day sky plates. No scene
// capture, SSR, transmission, cube cameras, extra draw, or per-vertex data.
import * as T from './vendor/three.module.min.js';
import {roadX} from './world-core.mjs';
const probeUrl=new URL('./media/vehicle-coachwork/radiance.webp',import.meta.url);
export const stopZ=[638,-82,-927,-1807];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
export function probeState(x,z,hour=6.3,mist=0,cockpit=false){
 let index=0;while(index<2&&z<stopZ[index+1])index++;
 const f=smooth(0,1,(stopZ[index]-z)/(stopZ[index]-stopZ[index+1]));
 const a=(hour-6)*Math.PI/12,sy=Math.sin(a),sx=-.82*Math.cos(a),sz=-.47,inv=1/Math.hypot(sx,sz);
 const local=(1-smooth(18,150,Math.abs(x-roadX(z))))*(1-smooth(30,180,Math.max(0,z-stopZ[0],stopZ[3]-z)));
 return {index,blend:f,local,day:smooth(-.115,.065,sy),noon:smooth(.19,.62,sy),sin:sx*inv,cos:sz*inv,mist:clamp(mist,0,1),inside:cockpit?1:0};
}
export const probeDecl=`
uniform sampler2D wmRoadsideRadiance;
uniform float wmRoadLocal;
uniform vec4 wmRoadProbe; // first station, blend, daylight, noon
uniform vec4 wmRoadWeather; // horizontal sun sin/cos, mist, inside
vec2 wmRoadOct(vec3 r){
 vec2 p=r.xz / max(1e-6,abs(r.x)+abs(r.y)+abs(r.z));
 if(r.y<0.)p=(1.-abs(p.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),p));return .5+.5*p;
}
vec4 wmRoadTex(vec2 tile,vec2 uv,float lod){
 return textureLod(wmRoadsideRadiance,(tile*256.+vec2(8.5)+239.*clamp(uv,0.,1.))/vec2(1024.,512.),lod);
}
vec3 wmCarEnvironment(vec3 ray,float r){
 // Two neighboring fixed world probes blend smoothly as the car moves.
 vec2 p=wmRoadOct(ray);float footprint=max(length(dFdx(p)),length(dFdy(p)))*240.;
 float lod=clamp(log2(max(1.+r*r*55.,footprint)),0.,3.);
 vec4 station=wmRoadTex(vec2(wmRoadProbe.x,0.),p,lod);
 if(wmRoadProbe.y>.0001)station=mix(station,wmRoadTex(vec2(wmRoadProbe.x+1.,0.),p,lod),wmRoadProbe.y);
 station=mix(vec4(vec3(.065,.075,.049)*(1.-smoothstep(-.15,.22,ray.y)),mix(16./255.,1.,smoothstep(-.15,.22,ray.y))),station,wmRoadLocal);
 float open=clamp((station.a-16./255.)*(255./239.),0.,1.);
 vec2 ac=vec2(dot(ray.xz,vec2(wmRoadWeather.y,-wmRoadWeather.x)),dot(ray.xz,wmRoadWeather.xy));
 vec2 uv=.5+.5*vec2(ac.x+ac.y,-ac.x+ac.y)/max(abs(ac.x)+abs(ac.y)+max(ray.y,0.),1.e-5);
 vec3 sky=vec3(0.);if(open>.002){
  if(wmRoadProbe.w<.9999)sky=wmRoadTex(vec2(0.,1.),uv,lod).rgb;
  if(wmRoadProbe.w>.0001)sky=mix(sky,wmRoadTex(vec2(1.,1.),uv,lod).rgb,wmRoadProbe.w);
 }
 vec3 dim=vec3(.008,.012,.022)*(.25+.75*open);
 return mix(dim, station.rgb + open*mix(sky,vec3(.25,.29,.30),wmRoadWeather.z*.56),wmRoadProbe.z);
}
`;
export function specularCode(kind){
 const clear=kind==='glass';
 return `
 vec3 vv=normalize(vViewPosition);
 float NoV=clamp(dot(normal,vv),0.,1.);vec3 wr=inverseTransformDirection(reflect(-vv,normal),viewMatrix);
 float grazing=pow(1.-NoV,5.);
 // Only source Paint_Pearl carries this exact packed roughness/metal pair.
 float pearl=float(vWmProps.x<.001&&abs(vWmProps.y-89./255.)<.001&&abs(vWmProps.z-64./255.)<.001);
 `+(clear?`
 // Thin tinted glass: split light into transmitted cabin and reflected exterior.
 // Do not simply add shine and then attenuate it by the original .18 window
 // opacity. Interior view deliberately attenuates the distant EXTERIOR probe.
 float F=mix(.037,.78,grazing)*(1.-.82*wmRoadWeather.w);
 float a=diffuseColor.a;vec3 skyR=wmCarEnvironment(wr,.095);float combined=a*(1.-F)+F;
 outgoingLight=(a*(1.-F)*outgoingLight+F*skyR)/max(.001,combined);diffuseColor.a=combined;
 `: `
 if(roughnessFactor<.69){
  float r=mix(roughnessFactor,.20,pearl*.74);
  vec3 env=wmCarEnvironment(wr,r);vec3 F0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
  // Approximate directional integrated specular lobe, conductor colour tint,
  // and clear coat Fresnel. No multiplication by diffuse irradiance (zero
  // for true metals); matte tires and carpeting never enter this shader path.
  vec3 f=F0+(max(vec3(1.-r),F0)-F0)*grazing;
  float coat=pearl*(.04+.38*grazing);
  outgoingLight=outgoingLight*(1.-coat)+env*(f*(1.-.48*r)*(1.-coat)+coat);
 }
 `)+ '\n#include <opaque_fragment>';
}
export async function prepareRoadsideReflection(load=url=>new T.TextureLoader().loadAsync(url)){
 const tex=await load(probeUrl.href);if(tex.image?.width!==1024||tex.image?.height!==512){tex.dispose();throw Error('unexpected roadside probe atlas');}
 tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.generateMipmaps=true;
 let lastX=Infinity,lastZ=Infinity,lastHour=Infinity,lastMist=Infinity,lastCockpit=null;
 const state={wmRoadLocal:{value:1},wmRoadsideRadiance:{value:tex},wmRoadProbe:{value:new T.Vector4()},wmRoadWeather:{value:new T.Vector4()}};
 return{texture:tex,update({x,z,hour=6.3,mist=0,cockpit=false}){if(Math.abs(x-lastX)<.35&&Math.abs(z-lastZ)<.35&&Math.abs(hour-lastHour)<.001&&Math.abs(mist-lastMist)<.002&&lastCockpit===cockpit)return;lastX=x;lastZ=z;lastHour=hour;lastMist=mist;lastCockpit=cockpit;const p=probeState(x,z,hour,mist,cockpit);state.wmRoadLocal.value=p.local;state.wmRoadProbe.value.set(p.index,p.blend,p.day,p.noon);state.wmRoadWeather.value.set(p.sin,p.cos,p.mist,p.inside);},apply(s,kind){Object.assign(s.uniforms,state);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+probeDecl);const start=s.fragmentShader.indexOf('// Analytic local sky/ground reflection:'),end=s.fragmentShader.indexOf('#include <opaque_fragment>',start);if(start<0||end<0)throw Error('vehicle reflection cut point');s.fragmentShader=s.fragmentShader.slice(0,start)+specularCode(kind)+s.fragmentShader.slice(end+'#include <opaque_fragment>'.length);},dispose:()=>tex.dispose()};
}
