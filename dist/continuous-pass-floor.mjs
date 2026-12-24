// Continuous dry forest floor. This fixes the gray boundary left by the old
// 135–163m canopy-dependent soil mask. No new images, sampler, geometry or
// per-frame field allocations. The real base scan remains usable while the
// optional finer loam/duff images load.
import {roadX,smooth,WATER} from './world.mjs';
export const continuousPassBounds=Object.freeze({z0:410,z1:810,fullNorth:480,fullSouth:738,west:535,fullWest:420});
const {z0,z1,fullNorth,fullSouth,west,fullWest}=continuousPassBounds;
export function continuousFloorWeight(x,y,z,slope=0){
 const d=roadX(z)-x;if(z<=z0||z>=z1||d<=6.2||d>=west||y<=WATER+3)return 0;
 const rag=.28*Math.sin(z*.91)+.16*Math.sin(z*2.47);
 return smooth(6.7+rag,8.9+rag,d)*(1-smooth(fullWest,west,d))*smooth(z0,fullNorth,z)*(1-smooth(fullSouth,z1,z))
  *smooth(WATER+3,WATER+8,y)*(1-smooth(225,275,y))*smooth(.64,.86,1/Math.sqrt(1+slope*slope));
}
// Exact authored cubic along this section of the road. No approximation
// from low-res terrain vertices and no dependency on async shoulder photos.
const derivative=z=>(roadX(z+.001)-roadX(z-.001))/.002;
const pieces=[[410,635],[635,810]].map(([a,b])=>{
 const dx=b-a,A=roadX(a),B=roadX(b),m0=dx*derivative(a),m1=dx*derivative(b);
 return [a,dx,A,m0,3*(B-A)-2*m0-m1,2*(A-B)+m0+m1];
});
const f=n=>n.toFixed(8);
const poly=([a,w,c0,c1,c2,c3])=>'float t=clamp((z-'+f(a)+')/'+f(w)+',0.,1.);return '+f(c0)+'+t*('+f(c1)+'+t*('+f(c2)+'+t*'+f(c3)+'));';
const scope=`
float wmWideAxis(float z){if(z<635.){${poly(pieces[0])}}else{${poly(pieces[1])}}}
float wmWideWeight(vec3 p){
 float d=wmWideAxis(p.z)-p.x;
 float rag=.28*sin(p.z*.91)+.16*sin(p.z*2.47);
 return smoothstep(6.7+rag,8.9+rag,d)*(1.-smoothstep(420.,535.,d))*smoothstep(410.,480.,p.z)*(1.-smoothstep(738.,810.,p.z))*smoothstep(22.,27.,p.y)*(1.-smoothstep(225.,275.,p.y));
}
`;
export function installContinuousPassFloor(material){
 const initial=material.onBeforeCompile,key=material.customProgramCacheKey.call(material),enabled={value:1};
 material.onBeforeCompile=function(shader,renderer){
  initial.call(this,shader,renderer);
  // Only hook the existing fully-authored pass path. Exact fallback on a
  // missing optional dependency preserves the historical material.
  if(!shader.uniforms.wmFirEarthColor||!shader.uniforms.wmPassBiome||!shader.uniforms.wmMeadowColor||!shader.uniforms.wmPassApronLitter)return;
  shader.uniforms.wmWideFloorEnabled=enabled;
  shader.fragmentShader='uniform float wmWideFloorEnabled;\n'+scope+shader.fragmentShader;
  // Declare the scope before the legacy layers. At full replacement their
  // redundant material samples are skipped, not stacked with another pass.
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   float wmWideFloor=wmWideFloorEnabled*wmWideWeight(vPassBiomeWorld);
   // Geometric derivatives evaluated before divergent fragment control.
   vec3 geoWide=cross(dFdx(vPassBiomeWorld),dFdy(vPassBiomeWorld));
   wmWideFloor*=smoothstep(.64,.86,abs(geoWide.y)/max(length(geoWide),.000001));
  `).replace('wmPassMask=m.r;', 'wmPassMask=m.r*(1.-wmWideFloor);').replace('wmPassApronMask=a.r;', 'wmPassApronMask=a.r*(1.-wmWideFloor);')
   .replace('if(wmFirSoilReady>.5&&all(greaterThan(wmFirUV,vec2(0.)))', 'if(wmWideFloor<.998&&wmFirSoilReady>.5&&all(greaterThan(wmFirUV,vec2(0.)))')
   .replace('wmFirSoilAmount=soil.r*soil.g;','wmFirSoilAmount=soil.r*soil.g*(1.-wmWideFloor);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
   vec2 wmWideMicro=vec2(0.);
   if(wmWideFloor>.001){
    vec2 pWide=vPassBiomeWorld.xz;
    vec2 wfUV=(pWide-wmPassBiomeBounds.xy)/wmPassBiomeBounds.zw;
    vec3 field=vec3(0.);
    if(all(greaterThan(wfUV,vec2(0.)))&&all(lessThan(wfUV,vec2(1.))))field=texture2D(wmPassBiome,wfUV).rgb;
    // Different ecological material clusters fade into the original
    // actual tree cover data. Outside the legacy biome field, do not
    // fall back to white mountain vertex colors between the trees.
    float scatter=.5+.18*sin(pWide.x*.21+pWide.y*.13)+.16*sin(pWide.x*.57-pWide.y*.39)+.13*sin(pWide.x*1.43+pWide.y*.91);
    float fine=.5+.21*sin(pWide.x*.72+pWide.y*1.12)+.20*sin(pWide.x*2.31-pWide.y*1.94);
    float canopy=mix(.42+.26*scatter,field.b,smoothstep(.02,.76,field.r));
    float green=mix(.28+.30*fine,field.g,smoothstep(.02,.76,field.r));
    // Macro photo is ONLY a blend mask, not stretched surface color.
    // Distinct irregular soil, needle and moss islands are formed by the
    // actual scan's local irregularity plus world-scale vegetation cover.
    vec2 maskUV=vec2(.91*pWide.x+.415*pWide.y,-.415*pWide.x+.91*pWide.y)/11.4;
    float photoPatch=dot(texture2D(map,maskUV).rgb,vec3(.2126,.7152,.0722));
    float islands=clamp(.20+.46*scatter+.26*fine+1.1*(photoPatch-.12),0.,1.);
    float litter=smoothstep(.35,.59,.54*islands+.32*fine+.14*canopy);
    float moss=smoothstep(.48,.72,.43*green+.34*islands+.23*fine)*(1.-.33*canopy)*.92;
    float grit=.12+.86*smoothstep(.42,.59,islands+.10*(fine-.5));
    vec2 euv=vec2(.79*pWide.x+.613*pWide.y,-.613*pWide.x+.79*pWide.y)/2.;
    vec2 nuv=vec2(-pWide.y,pWide.x)/2.;
    // This is actual scan albedo, not green-tinted relative luminance.
    vec3 mineral=texture2D(map,pWide/3.2).rgb;
    // TextureLoader's one-pixel white placeholder must never become a
    // glaring forest ground. Asynchronous photo failure still looks like
    // dark matte dry soil rather than snow or a bright lake.
    float blank=step(.94,min(mineral.r,min(mineral.g,mineral.b)));
    vec3 basePhoto=mix(min(mineral,vec3(.58,.48,.36)),vec3(.105,.071,.042),blank);
    float aggregate=dot(basePhoto,vec3(.2126,.7152,.0722));
    // Preserve the real photographed stones/rough aggregate and its
    // centimetre texture rather than covering it by homogenous color.
    vec3 crumbled=basePhoto*vec3(1.40,1.27,1.12)*clamp(.46+5.1*aggregate,.52,1.65);
    vec3 earth=basePhoto*vec3(.74,.69,.60);
    vec3 needles=basePhoto*vec3(1.20,1.00,.74);
    vec2 baseN=(texture2D(normalMap,pWide/3.2).xy*2.-1.)*(1.-blank);
    vec2 soilN=baseN,litterN=baseN;
    if(wmFirSoilReady>.5){
      earth=texture2D(wmFirEarthColor,euv).rgb*vec3(1.21,1.12,.95);
      vec3 needleScan=texture2D(wmFirNeedleColor,nuv).rgb;
      float needleL=dot(needleScan,vec3(.2126,.7152,.0722));
      needles=needleScan*vec3(.82,.72,.57)*clamp(.48+3.5*needleL,.63,1.46);
      vec2 en=texture2D(wmFirEarthNormal,euv).xy*2.-1.;
      vec2 ln=texture2D(wmFirNeedleNormal,nuv).xy*2.-1.;
      soilN=vec2(.79*en.x-.613*en.y,.613*en.x+.79*en.y);litterN=vec2(ln.y,-ln.x);
    }
    vec3 turf=basePhoto*vec3(.53,.77,.45);vec2 turfN=baseN;
    if(wmMeadowReady>.1){
      turf=texture2D(wmMeadowColor,pWide/2.).rgb*vec3(.59,.77,.48);
      turfN=texture2D(wmMeadowNormal,pWide/2.).xy*2.-1.;
      if(wmPassApronPhotoReady>.1){
       vec3 mossPhoto=texture2D(wmPassApronLitter,pWide/2.).rgb;
       vec2 mossNormal=texture2D(wmPassApronLitterNormal,pWide/2.).xy*2.-1.;
       // Mossy actual Forest Ground 01 contains fallen twigs and patches
       // of soil, unlike a clean grass-green multiplication.
       turf=mix(turf,mossPhoto*vec3(.84,.99,.66),.87);turfN=mix(turfN,mossNormal,.87);
      }
    }
    vec3 loam=mix(earth,needles,litter);
    // The high-contrast genuine stone-and-soil scan retains individual
    // soil aggregates; smooth loam never blankets the whole floor.
    loam=mix(loam,crumbled,grit);
    float mossMix=moss*(1.-.72*grit);
    loam=mix(loam,turf,mossMix)*(.93+.12*fine)*mix(1.,.72,canopy);
    // Remove the legacy white highlight without painting over the rest
    // of the scene. Broad soil remains diffuse, with natural brown hues.
    diffuseColor.rgb=mix(diffuseColor.rgb,loam,wmWideFloor);
    roughnessFactor=mix(roughnessFactor,.987,wmWideFloor);
    wmWideMicro=mix(mix(mix(soilN,litterN,litter),baseN,grit),turfN,mossMix);
   }
   #include <normal_fragment_begin>
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmWideFloor>.001)normal=normalize(mix(normal,normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3(wmWideMicro.x,0.,-wmWideMicro.y)*1.02),wmWideFloor));
   #include <clearcoat_normal_fragment_begin>
  `).replace('#include <lights_physical_fragment>',`
   #include <lights_physical_fragment>
   if(wmWideFloor>.001){material.specularColor*=mix(1.,.035,wmWideFloor);material.specularF90*=mix(1.,.08,wmWideFloor);}
  `);
 };
 material.customProgramCacheKey=()=>key+':continuous-opaque-pass-floor-v2';material.needsUpdate=true;
 return {enabled,setEnabled(value){enabled.value=value?1:0;}};
}
