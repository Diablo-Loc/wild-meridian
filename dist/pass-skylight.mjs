// Measured hemispheres, a separate sun, and low-order diffuse radiance.
// White-balanced baked RGB is in linear sRGB here after the GPU's sRGB decode.
import * as T from './vendor/three.module.min.js';
import {SKY_RADIANCE as R} from './media/pass-sky/radiance.mjs';

const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
export function skyFactors(sy,mist=0){
 const sunUp=smooth(-.055,.09,sy),w=smooth(-.115,.065,sy);
 return {w,stage:smooth(.19,.62,sy),direct:(.13+1.94*smooth(-.05,.42,sy))*(1-.76*mist)*sunUp,
  strength:(.54+.46*sunUp)*(1+.10*mist),density:1-.14*sunUp*(1-mist)};
}
// The measured probe samples an unobstructed sky, not local multiple scattering.
// At low solar elevation a little of the warm ground/canopy return is missing
// on down-facing needle surfaces. Use a strictly bounded, smooth directional
// diffuse correction. Upward irradiance is unchanged; no extra lights or
// per-fragment work, and there is no change to the actual sun's shadow axis.
export function dawnBounce(sy,mist=0){
 return .24*smooth(-.025,.115,sy)*(1-smooth(.19,.42,sy))*(1-.70*Math.max(0,Math.min(1,mist)));
}
export function addDawnBounce(out,bounce){
 if(!bounce)return out;
 // Three.js real SH irradiance basis: C0*.886227 + C1*1.023328*y.
 // The new contribution is a muted warm-neutral bounce * (1-y); precisely
 // zero on upward-facing terrain and unconditionally nonnegative elsewhere.
 const tint=[1.0,.965,.89];
 for(let k=0;k<3;k++){
  const v=bounce*tint[k];
  out[0].setComponent(k,out[0].getComponent(k)+v/.886227);
  out[1].setComponent(k,out[1].getComponent(k)-v/1.023328);
 }
 return out;
}
export function drift(seconds){
 // A bounded, continuous path. At the start the cloud layer moves ~3 m/s at
 // 2600 m altitude, regardless of whether the observer is walking or standing.
 const p=seconds*.0068;return [.19*Math.sin(p)+.04*(1-Math.cos(p)),.095*Math.sin(p)-.13*(1-Math.cos(p))];
}
export function rotateProbe(m,s,c,out){
 // A proper Y rotation of all nine real SH bands, rather than rotating only
 // the displayed photograph while leaving directional sky fill behind.
 const A=.315392,B=.546274;
 for(let k=0;k<3;k++){
  const v=i=>m[i].getComponent(k),qxx=-A*v(6)+B*v(8),qyy=-A*v(6)-B*v(8),qzz=2*A*v(6),qxz=B*v(7);
  const xx=c*c*qxx+2*c*s*qxz+s*s*qzz,zz=s*s*qxx-2*s*c*qxz+c*c*qzz;
  const set=(i,value)=>out[i].setComponent(k,value);
  set(0,v(0));set(1,v(1));set(2,-s*v(3)+c*v(2));set(3,c*v(3)+s*v(2));
  set(4,c*v(4)+s*v(5));set(5,-s*v(4)+c*v(5));set(6,zz/(2*A));
  set(7,(c*s*(qzz-qxx)+(c*c-s*s)*qxz)/B);set(8,(xx-qyy)/(2*B));
 }
 return out;
}
export const photoSource=`
uniform sampler2D lowSky;
uniform sampler2D highSky;
uniform vec4 skyPhase; // daylight blend, low/high crossfade, sin/cos of solar bearing
uniform vec2 skyDrift;
uniform vec3 photographedHorizon;
vec3 displayRGB(vec3 x){
 x=max(x,vec3(0.));
 return mix(12.92*x,1.055*pow(x,vec3(.4166667))-.055,step(vec3(.0031308),x));
}
vec3 photographicSample(sampler2D tex,vec3 dir, float solarElevation, float altitude) {
 // Project the observer and horizontal wind onto a distant cloud layer. Clouds
 // near the horizon barely translate; near-zenith clouds drift more quickly.
 // There is no photographed landscape: negative elevations take the horizon.
 float h=max(dir.y,0.);
 vec2 disp=cameraPosition.xz/altitude-skyDrift*(2600./altitude);
 vec3 ray=vec3(dir.x+h*disp.x,h,dir.z+h*disp.y);
 vec3 d=ray*inversesqrt(max(dot(ray,ray),1e-8));
 if(dot(d.xz,d.xz)<1e-10)d.z=.00001;
 float along=dot(d.xz,skyPhase.zw),across=dot(d.xz,vec2(skyPhase.w,-skyPhase.z));
 // Map elevation monotonically; keep the source horizon and pole fixed. The
 // separate solar disk remains on the actual scene light's axis at all hours.
 float e=asin(clamp(d.y,0.,1.));
 float difference=clamp(solarElevation-asin(clamp(sunDir.y,-.99,.99)),-.26,.26);
 float adjust=sin(2.*e)/max(.32,sin(2.*solarElevation));
 e=clamp(e+difference*clamp(adjust,0.,1.),0.,1.5707963);
 vec2 uv=vec2(.5+atan(across,along)/6.28318530718,e/1.57079632679);
 vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 return textureGrad(tex,uv,dx,dy).rgb;
}
vec3 sky(vec3 d) {
 if(skyPhase.x<=0.)return classicSky(d); // retains the original moon, stars and galaxy
 vec3 low,high;
 if(skyPhase.y<.9999)low=photographicSample(lowSky,d,.080534,2580.);
 if(skyPhase.y>.0001)high=photographicSample(highSky,d,1.0239322,3960.);
 vec3 cloud=skyPhase.y<=.0001?low:(skyPhase.y>=.9999?high:mix(low,high,skyPhase.y));
 // The horizon's chromaticity comes from the same captures, not a flat gray veil.
 float horizon=1.-smoothstep(.015,.70,max(d.y,0.));
 cloud=mix(cloud,photographedHorizon,mist*(.38+.48*horizon));
 float a=dot(d,sunDir);
 float disk=smoothstep(.999979,.999995,a);
 cloud=mix(cloud,vec3(1.,.93,.79),disk*(.62+.33*skyPhase.y)*(1.-.89*mist));
 vec3 display=displayRGB(cloud);
 if(skyPhase.x>.9999)return display;
 return mix(classicSky(d),display,skyPhase.x);
}`;
async function plate(file){
 const image=await new T.TextureLoader().loadAsync(new URL('./media/pass-sky/'+file+'.webp',import.meta.url).href);
 if(image.image.width!==3072||image.image.height!==768){image.dispose();throw Error('Incomplete sky hemisphere');}
 image.colorSpace=T.SRGBColorSpace;image.wrapS=T.RepeatWrapping;image.wrapT=T.ClampToEdgeWrapping;
 image.minFilter=T.LinearMipmapLinearFilter;image.magFilter=T.LinearFilter;
 return image;
}
const from=(a)=>new T.Color().fromArray(a);
export async function installPassSky(scene,materials,classic){
 // Both complete images are mandatory. Never partially install shaders, a white
 // texture or a mismatched light; retain the old running scene on any failure.
 // Optional photographic renderer. If either new plate or module is missing,
 // retain the complete, calibrated v51 sky and light, not a partial mixture.
 let advanced=null;
 if(typeof document!=='undefined')try{
   const {prepareMovingSky}=await import('./moving-sky.mjs');advanced=await prepareMovingSky();
 }catch{}
 // The optional 2 kB coefficient table and its math are installed together.
 // Blocking either file preserves the shipped moving photographs AND v61 light.
 let transport=null,scatter=null;
 if(advanced)try{const mod=await import('./sky-transport.mjs');transport=mod.measuredSky();scatter=mod.waterCloudScatter;}catch{}
 // Daylight air borrows the same accepted horizon plates. A 404 is atomic:
 // keep the prior measured sky, climate, and terrain programs byte-for-byte.
 let layered=null;
 if(transport&&scene.userData.nativeWebGL2)try{
  layered=(await import('./layered-aerial.mjs')).createLayeredAerial();
 }catch{}
 const result=await Promise.allSettled(advanced?advanced.textures:[plate('low'),plate('high')]);
 if(!result.every(t=>t.status==='fulfilled')){
  for(const t of result)if(t.status==='fulfilled')t.value.dispose();
  throw Error('Photographic daylight unavailable');
 }
 const [low,high]=result.map(t=>t.value);
 const extras={lowSky:{value:low},highSky:{value:high},skyPhase:{value:new T.Vector4()},skyDrift:{value:new T.Vector2()},photographedHorizon:{value:new T.Color()}};
 const full=classic.replace('vec3 sky(vec3 d)', 'vec3 classicSky(vec3 d)')+(advanced?.source??photoSource);
 const probe=new T.LightProbe();probe.intensity=0;probe.name='Photographic alpine skylight';
 const data=transport??R;
 const dawn=data.low.sh.map(r=>new T.Vector3(...r)),day=data.high.sh.map(r=>new T.Vector3(...r)),work=dawn.map(v=>v.clone());
 const keyLow=from(R.low.directLinear),keyHigh=from(R.high.directLinear),kh=new T.Color(),fogHue=new T.Color(),top=extras.photographedHorizon.value;
 const hLow=from(R.low.horizonSRGB).convertSRGBToLinear(),hHigh=from(R.high.horizonSRGB).convertSRGBToLinear();
 if(transport){hLow.fromArray(data.low.horizonLinear);hHigh.fromArray(data.high.horizonLinear);scene.userData.measuredSkyAir=transport;}
 if(layered)scene.userData.layeredAerial=layered;
 for(const mat of materials){Object.assign(mat.uniforms,extras);mat.fragmentShader=mat.fragmentShader.replace(classic,full);mat.needsUpdate=true;}
 scene.add(probe);scene.userData.passSky='ready';scene.userData.movingSky=advanced?'ready':'v51';
 const appeared=performance.now();
 let prevStage=-1,prevBearing=5,prevBounce=-1,prevMist=-1,prevElevation=-2;
 return function update({t,sy,dir,mist,sun,hemi}){
  const factors=skyFactors(sy,mist),{stage,direct,strength,density}=factors;
  const w=factors.w*smooth(0,900,performance.now()-appeared);
  layered?.update(w,stage,mist);
  const inv=1/(Math.hypot(dir.x,dir.z)||1),s=dir.x*inv,c=dir.z*inv;
  extras.skyPhase.value.set(w,stage,s,c);const driftNow=(advanced?.drift??drift)(t);extras.skyDrift.value.fromArray(driftNow);
  probe.intensity=w*strength;
  if(w<=0){
   // No stale daylight probe or photographed horizon after the sun has set.
   // Do this once on the day-to-night transition, not per frame at night.
   if(transport&&prevStage>=0){probe.sh.zero();top.setRGB(0,0,0);prevStage=-1;}
   return;
  }
  // Values below the precision of the sky quadrature need not trigger a
  // new SH rotation each frame (night never performs one).
  const bearing=Math.atan2(s,c),bounce=dawnBounce(sy,mist),sunUp=smooth(-.055,.09,sy);
  if(Math.abs(stage-prevStage)>.001||Math.abs(bearing-prevBearing)>.001||Math.abs(bounce-prevBounce)>.001||(transport&&(Math.abs(mist-prevMist)>.003||Math.abs(dir.y-prevElevation)>.002))){
   for(let i=0;i<9;i++)work[i].lerpVectors(dawn[i],day[i],stage);
   if(transport){scatter(work,mist);const cloudyFill=1+.52*stage*mist;for(const band of work)band.multiplyScalar(cloudyFill);transport.adapt(stage,mist,sunUp,dir.y,strength,work);transport.setAir(stage);prevMist=mist;prevElevation=dir.y;}
   rotateProbe(work,s,c,probe.sh.coefficients);addDawnBounce(probe.sh.coefficients,bounce);prevStage=stage;prevBearing=bearing;prevBounce=bounce;
  }
  hemi.intensity*=1-w;
  const effective=transport?transport.irradianceKey(stage,mist,sunUp,kh,true):direct;
  sun.intensity+=(effective-sun.intensity)*w;
  if(!transport)kh.copy(keyLow).lerp(keyHigh,stage);
  sun.color.lerp(kh,w*(transport?1:1-.44*mist));
  top.copy(hLow).lerp(hHigh,stage);
  // Dense air tends toward the observed horizon in linear light, not a dimmed
  // copy of an unrelated capture. Retain the complete fallback path verbatim.
  fogHue.copy(top).multiplyScalar(transport?1:.70+.18*stage);
  scene.fog.color.lerp(fogHue,w*(transport?(.90-.10*mist):(.52-.34*mist)));scene.fog.density*=1+(density-1)*w;
 };
}
