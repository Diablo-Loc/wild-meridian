import * as T from './vendor/three.module.min.js';
import {WATER,smooth,clamp,mix} from './world.mjs';

const cool=[.32,.44,.52],warm=[.58,.46,.34];
export function valleyAirStrength(hour,mist=0){
 const a=(hour-6)*Math.PI/12,s=Math.sin(a);
 return smooth(-.025,.075,s)*(1-smooth(.19,.43,s))*smooth(.15,.71,Math.cos(a))*(1-.70*clamp(mist,0,1));
}
export function valleyAirSample(range,height,sunFacing,strength){
 const towards=clamp(sunFacing,0,1)**2;
 const low=(1-.61*smooth(135,700,height-WATER))*(.70+.30*smooth(0,55,height-WATER));
 const amount=strength*.18*smooth(125,1520,range)*low;
 const color=cool.map((x,i)=>mix(x,warm[i],.067+.62*towards));
 return {amount,color};
}

// A bounded dawn-only in-scattering layer per land fragment. Use radial range,
// not camera-space depth, so the grade stays fixed as the player looks around.
// The ordinary fog and the separate sky/water shaders are preserved.
export function createValleyAir(){
 const density={value:0},sun={value:new T.Vector3()},patched=new WeakSet();
 const back={value:new T.Color().fromArray(cool)},forward={value:new T.Color().fromArray(warm)};
 // Preserve the actual prior program until an optional measured sky is ready
 // AND its dawn haze is needed. A failed/blocked import never changes GLSL or
 // the historical program key. Retain the matched variant across noon/night
 // to avoid recompiling repeatedly as the sun passes the haze threshold.
 let owner=null,matched=false,layered=null;
 const live=new Set();
 function track(mat){
  if(live.has(mat))return;
  live.add(mat);
  mat.addEventListener('dispose',function retired(){live.delete(mat);mat.removeEventListener('dispose',retired);});
 }
 function matchesSky(next,feature){
  if(next===matched&&feature===layered)return;
  matched=next;layered=feature;
  // Three caches the program per material version: changing only the callback
  // or key would leave a previously linked shader live. Invalidate once on
  // the genuine mode transition; uncompiled materials simply take the new key.
  for(const mat of live)mat.needsUpdate=true;
  // A disposed material can legally be re-used without another install call.
  // Include any such material mounted in the real scene (but not detached
  // discarded geometry), and avoid bumping the live set twice.
  owner?.traverse(obj=>{
   if(!obj.isMesh)return;
   for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]){
    if(patched.has(mat)&&!live.has(mat)){track(mat);mat.needsUpdate=true;}
   }
  });
 }
 function install(scene){
  if(scene.isScene)owner=scene;
  scene.traverse(obj=>{
   if(!obj.isMesh)return;
   for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]){
    if(!(mat?.isMeshStandardMaterial||(mat?.isMeshLambertMaterial&&mat.userData.surveyDiffuse)))continue;
    track(mat);
    if(patched.has(mat))continue;
    patched.add(mat);
    const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey.call(mat);
    mat.onBeforeCompile=function(shader,renderer){
     previous.call(this,shader,renderer);
     shader.uniforms.wmMorningAir=density;shader.uniforms.wmAirSun=sun;
     if(matched){shader.uniforms.wmAirBack=back;shader.uniforms.wmAirFront=forward;}
     shader.vertexShader='varying vec3 vWmValleyWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
       vec4 wmLocation=vec4(transformed,1.0);
       #ifdef USE_INSTANCING
        wmLocation=instanceMatrix*wmLocation;
       #endif
       vWmValleyWorld=(modelMatrix*wmLocation).xyz;`);
     shader.fragmentShader=`varying vec3 vWmValleyWorld;
uniform float wmMorningAir;
uniform vec3 ${matched?'wmAirSun,wmAirBack,wmAirFront':'wmAirSun'};
`+shader.fragmentShader.replace('#include <opaque_fragment>',`
 if(wmMorningAir>.0001){
  vec3 ray=vWmValleyWorld-cameraPosition;
  float distanceToLand=length(ray);
  if(distanceToLand>125.0){
   float f=max(0.,dot(ray/distanceToLand,wmAirSun));
   float altitude=vWmValleyWorld.y-${WATER.toFixed(1)};
   float lower=(1.-.61*smoothstep(135.,700.,altitude))*(.70+.30*smoothstep(0.,55.,altitude));
   float haze=wmMorningAir*.18*smoothstep(125.,1520.,distanceToLand)*lower;
   vec3 air=mix(${matched?'wmAirBack,wmAirFront':`vec3(${cool.join(',')}),vec3(${warm.join(',')})`},.067+.62*f*f);
   outgoingLight=mix(outgoingLight,air,haze);
  }
 }
 #include <opaque_fragment>`);
     layered?.patch(shader);
    };
    mat.customProgramCacheKey=()=>key+(layered?':valley-air-layered-v1':matched?':valley-air-matched-v2':':valley-air-v1');
   }
  });
 }
 function update(dir,mist,hour){
  sun.value.copy(dir);density.value=valleyAirStrength(hour,mist);
  const air=owner?.userData.measuredSkyAir;
  const feature=air?owner?.userData.layeredAerial??null:null;
  matchesSky(!!air&&(matched||density.value>.0001||!!feature),feature);
  if(air&&(density.value>0||feature)){back.value.copy(air.cool);forward.value.copy(air.warm);}
  else{back.value.fromArray(cool);forward.value.fromArray(warm);}
 }
 return {install,update,installMaterial:mat=>install({traverse:fn=>fn({isMesh:true,material:mat})})};
}
