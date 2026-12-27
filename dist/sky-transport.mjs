// The two actual moving-sky photographs, integrated before any SDR transfer.
// No render targets, per-pixel sampling, new lights or terrain texture units.
import * as T from './vendor/three.module.min.js';
import {CAPTURES} from './media/moving-sky/transport.mjs';

const clamp=x=>Math.min(1,Math.max(0,x));
const from=a=>new T.Color().fromArray(a);
export function waterCloudScatter(sh,m){
 // Blend the measured directional pattern toward its exact azimuthal mean.
 // Y-up: averaging traceless L2 tensors keeps E(up), E(down), and the
 // sphere mean fixed, but scattered light loses its strong solar direction.
 if(m<=0)return sh;
 const f=clamp(m)*.83, A=.247708,B=.429043;
 for(let c=0;c<3;c++){
  const get=i=>sh[i].getComponent(c),set=(i,v)=>sh[i].setComponent(c,v);
  const y=-A*get(6)-B*get(8),q6=-y/(4*A),q8=-3*y/(4*B);
  set(6,get(6)+(q6-get(6))*f);set(8,get(8)+(q8-get(8))*f);
 }
 for(const i of [2,3,4,5,7])sh[i].multiplyScalar(1-f);
 return sh;
}
export function whiteBalance(stage,sky,beam,elevation,out=new T.Vector3()){
 // Camera-like linear diagonal color adaptation of one horizontal reference.
 // Use the actual combined irradiance, not a tint per light or per material.
 // The noon response is D65/linear-sRGB neutral; low-sun color is retained.
 // Combined Y is exactly preserved by a linear interpolation to neutral RGB.
 const r=sky.x+beam.x*elevation,g=sky.y+beam.y*elevation,b=sky.z+beam.z*elevation;
 const y=.2126*r+.7152*g+.0722*b,a=clamp(stage);
 return out.set(1+a*(y/Math.max(r,1e-6)-1),1+a*(y/Math.max(g,1e-6)-1),1+a*(y/Math.max(b,1e-6)-1));
}
export function horizontalIrradiance(sh,out=new T.Vector3()){
 // Exactly the Y-up convolution in Three.js SphericalHarmonics3.
 return out.copy(sh[0]).multiplyScalar(.886227).addScaledVector(sh[1],1.023328).addScaledVector(sh[6],-.247708).addScaledVector(sh[8],-.429043);
}
export function measuredSky(){
 const {low,high}=CAPTURES;
 const lowBeam=from(low.beamRGB),highBeam=from(high.beamRGB);
 const lowWarm=from(low.horizonSunward),highWarm=from(high.horizonSunward);
 const lowCool=from(low.horizonAntisolar),highCool=from(high.horizonAntisolar);
 const warm=lowWarm.clone(),cool=lowCool.clone();
 const gains=new T.Vector3(1,1,1),up=new T.Vector3(),beam=new T.Vector3(),rawLow=new T.Vector3(...low.beamRGB),rawHigh=new T.Vector3(...high.beamRGB);
 return {low,high,warm,cool,gains,
   adapt(stage,mist,sunUp,elevation,strength,sh){
    horizontalIrradiance(sh,up).multiplyScalar(strength);
    beam.lerpVectors(rawLow,rawHigh,stage).multiplyScalar(sunUp*(1-.90*clamp(mist)));
    whiteBalance(stage,up,beam,Math.max(0,elevation),gains);
    for(const band of sh)band.multiply(gains);
    return gains;
   },
   // Keep the raw analytic witness available. Used before the shared white
   // balance and verified directly against the measured source beam data.
   setAir(stage){warm.copy(lowWarm).lerp(highWarm,stage);cool.copy(lowCool).lerp(highCool,stage);},
   irradianceKey(stage,mist,sunUp,tint,adapted=false){
    // Blend radiometric RGB power, never two independently normalized tints.
    tint.copy(lowBeam).lerp(highBeam,stage);
    if(adapted)tint.setRGB(tint.r*gains.x,tint.g*gains.y,tint.b*gains.z);
    const v=Math.max(tint.r,tint.g,tint.b,1e-5);
    tint.multiplyScalar(1/v);
    return v*sunUp*(1-.90*clamp(mist));
   }
 };
}
