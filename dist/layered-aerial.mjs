// Wild Meridian: compact daylight aerial perspective on actual scene geometry.
// The integration is along the ray's height in metres, not view-space depth.
// Each triangular density profile integrates exactly with an antiderivative;
// the only per-fragment exponential is the final Beer-Lambert transmittance.
import * as T from './vendor/three.module.min.js';
import {WATER,clamp,smooth} from './world-core.mjs';

export const AERIAL=Object.freeze({near:155,blendEnd:340,baseHeight:7600,lowHeight:260});
export function aerialCoefficients(stage,mist,daylight=1){
 const s=clamp(stage,0,1),m=clamp(mist,0,1);
 return [clamp(daylight,0,1),.000036+.000003*(1-s),.000181+.000068*(1-s)+.00074*m];
}
// Mean density, integral(t) for a symmetric segment. Both endpoints are
// clamped at the basin datum; no water or cavern below that plane is rendered
// with this land model. Horizontal rays take the point-density limit.
export function triangularMean(a,b,height){
 const lo=Math.max(0,Math.min(a,b)),hi=Math.max(0,Math.max(a,b));
 const x=clamp(lo/height,0,1),y=clamp(hi/height,0,1);
 const span=hi-lo,f=span===0?1:Math.min(1,(height-lo)/span);
 return Math.max(0,(1-.5*(x+y))*f);
}
export function sampleAerial(range,startY,endY,solarCos,stage,mist,daylight=1){
 const [blend,base,low]=aerialCoefficients(stage,mist,daylight),a=startY-WATER,b=endY-WATER;
 const weight=blend*smooth(AERIAL.near**2,AERIAL.blendEnd**2,range**2);
 const optical=range*(base*triangularMean(a,b,AERIAL.baseHeight)+low*triangularMean(a,b,AERIAL.lowHeight));
 const f=clamp(solarCos,0,1);
 return {weight,optical,opacity:-Math.expm1(-optical)*weight,solarMix:.085+.765*f*f*f};
}

const {near,blendEnd,baseHeight,lowHeight}=AERIAL;
const helpers=`
uniform vec3 wmAerialCoefficients;
float wmHeightMean(float lo,float hi,float height){
 float x=clamp(lo/height,0.,1.),y=clamp(hi/height,0.,1.);
 return (1.-.5*(x+y))*clamp((height-lo)/max(hi-lo,.0001),0.,1.);
}
`;
const evaluate=`
 float wmAerialMix=0.;
 #ifdef USE_FOG
 if(wmAerialCoefficients.x>.0001){
  vec3 wmAerialRay=vWmValleyWorld-cameraPosition;
  float wmAerialD2=dot(wmAerialRay,wmAerialRay);
  if(wmAerialD2>${near**2}.){
   wmAerialMix=wmAerialCoefficients.x*smoothstep(${near**2}.,${blendEnd**2}.,wmAerialD2);
   float wmAerialInv=inversesqrt(wmAerialD2);
   float wmLo=max(0.,min(vWmValleyWorld.y,cameraPosition.y)-${WATER}.);
   float wmHi=max(wmLo,max(vWmValleyWorld.y,cameraPosition.y)-${WATER}.);
   float wmOptical=(wmAerialCoefficients.y*wmHeightMean(wmLo,wmHi,${baseHeight}.)
    +wmAerialCoefficients.z*wmHeightMean(wmLo,wmHi,${lowHeight}.))/wmAerialInv;
   float wmToward=max(0.,dot(wmAerialRay,wmAirSun)*wmAerialInv);
   vec3 wmHorizonAir=mix(wmAirBack,wmAirFront,.085+.765*wmToward*wmToward*wmToward);
   outgoingLight=mix(outgoingLight,wmHorizonAir,(1.-exp(-wmOptical))*wmAerialMix);
  }
 }
 #endif
`;
// Preserve Three's output-space fog byte path when climate is inactive.
// In the 155–340 m overlap, the original fog/extra dawn haze recede smoothly
// as the physically integrated linear-light term takes over. No double veil.
const replaceFog=T.ShaderChunk.fog_fragment.replace('fogColor, fogFactor','fogColor, fogFactor * (1. - wmAerialMix)');
export function createLayeredAerial(){
 const coefficients={value:new T.Vector3()};
 return {
  update(daylight,stage,mist){const [w,b,l]=aerialCoefficients(stage,mist,daylight);coefficients.value.set(w,b,l);},
  patch(shader){
   const old=shader.fragmentShader;
   if(!old.includes('if(wmMorningAir>.0001){')||!old.includes('#include <fog_fragment>'))return false;
   shader.uniforms.wmAerialCoefficients=coefficients;
   shader.fragmentShader=helpers+old
    .replace('if(wmMorningAir>.0001){',evaluate+'\n if(wmMorningAir>.0001&&wmAerialMix<1.){')
    .replace('outgoingLight=mix(outgoingLight,air,haze);','outgoingLight=mix(outgoingLight,air,haze*(1.-wmAerialMix));')
    .replace('#include <fog_fragment>',`if(wmAerialMix==0.){\n#include <fog_fragment>\n}else if(wmAerialMix<1.){\n${replaceFog}\n}`);
   return true;
  }
 };
}
