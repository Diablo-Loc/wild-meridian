// Standalone Braies 200 m contact-lighting pilot. One existing real CC0 sky,
// a fixed native directional map from actual terrain and source canopy assets,
// and a very local root-contact AO approximation. No per-frame shadow pass,
// dynamic material defines, geometry edits, fog tricks or screen-space cover.
import * as T from './vendor/three.module.min.js';
import {dayCapture} from './media/pilot-light/measured-day.mjs';
const RAD=Math.PI/180, edge0=98.75, root=new URL('./media/',import.meta.url);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const sourceDay=Object.freeze({asset:dayCapture.asset,elevation:dayCapture.elevation/RAD,azimuth:235,shadowResolution:2048,cloudAltitude:2450});
export function solarDirection(azimuth=sourceDay.azimuth,elevation=sourceDay.elevation){
 const a=azimuth*RAD,e=elevation*RAD,c=Math.cos(e);return new T.Vector3(c*Math.sin(a),Math.sin(e),-c*Math.cos(a)).normalize();
}
export function cloudDrift(seconds){
 // 8–10 m/s horizontal advection high on the photographed hemisphere.
 // The path is smooth and bounded; movement is independent of player input.
 const p=(Number.isFinite(seconds)?seconds:0)*.0072,s=Math.sin(p),c=1-Math.cos(p);
 return new T.Vector2(1180*s+180*c,620*s-720*c);
}
export const braiesSkyGLSL=`
uniform sampler2D braiesSkyMap;
uniform vec3 braiesSunDirection,braiesSkyHorizon;
uniform vec2 braiesSkyDrift;
uniform float braiesSkyAvailable;
vec3 braiesSky(vec3 dir,vec2 worldXZ){
 vec3 d=normalize(dir);
 float h=max(0.,d.y),p=smoothstep(0.,.14,h);
 vec3 fallback=mix(braiesSkyHorizon,vec3(.20,.40,.64),pow(h,.64));
 if(braiesSkyAvailable<.5)return fallback;
 // The prior exact octahedral hemisphere is solar-axis aligned. Project a
 // physically placed cloud plane before mapping directions; never stretch
 // clouds to follow the viewer, and never paint a mountain in the sky.
 vec2 cloud=d.xz*2450.+h*(worldXZ-braiesSkyDrift);
 vec2 along=normalize(braiesSunDirection.xz),across=vec2(along.y,-along.x);
 vec2 q=vec2(dot(cloud,across),dot(cloud,along));
 float g=.5/max(abs(q.x)+abs(q.y)+h*2450.,.001);
 vec2 uv=clamp(.5+vec2(q.x+q.y,q.x-q.y)*g,vec2(.0004),vec2(.9996));
 vec3 photo=texture2D(braiesSkyMap,uv).rgb;
 // Day plate contains the directional cloud glow; the isolated solar disk
 // is restored only on the very same actual shadow/light axis.
 float disk=smoothstep(.999979,.999996,dot(d,braiesSunDirection));
 photo=mix(photo,vec3(1.,.955,.84),.84*disk);
 return mix(braiesSkyHorizon,photo,p);
}`;
export function hemisphereUV(direction,observer,sun,drift){
 const d=direction.clone().normalize(),h=Math.max(0,d.y),along=new T.Vector2(sun.x,sun.z).normalize(),across=new T.Vector2(along.y,-along.x),v=new T.Vector2(d.x,d.z).multiplyScalar(2450).addScaledVector(observer.clone().sub(drift),h);
 const a=v.dot(across),b=v.dot(along),g=.5/Math.max(Math.abs(a)+Math.abs(b)+h*2450,.001);
 return [clamp(.5+(a+b)*g,.0004,.9996),clamp(.5+(a-b)*g,.0004,.9996)];
}
// Exact rotation of the original measured SH coefficients, from the existing
// CC0 day transport. Three's Y-up basis; bearing measured in x/z.
export function rotateDayProbe(m,s,c,out){
 const A=.315392,B=.546274;
 for(let k=0;k<3;k++){
  const v=i=>m[i].getComponent(k),qxx=-A*v(6)+B*v(8),qyy=-A*v(6)-B*v(8),qzz=2*A*v(6),qxz=B*v(7);
  const xx=c*c*qxx+2*c*s*qxz+s*s*qzz,zz=s*s*qxx-2*s*c*qxz+c*c*qzz,set=(i,n)=>out[i].setComponent(k,n);
  set(0,v(0));set(1,v(1));set(2,-s*v(3)+c*v(2));set(3,c*v(3)+s*v(2));
  set(4,c*v(4)+s*v(5));set(5,-s*v(4)+c*v(5));set(6,zz/(2*A));
  set(7,(c*s*(qzz-qxx)+(c*c-s*s)*qxz)/B);set(8,(xx-qyy)/(2*B));
 }
 return out;
}
function dayLights(sun,hemi,probe,dir){
 const sky=new T.Vector3(...dayCapture.upwardDiffuseRGB),beam=new T.Vector3(...dayCapture.beamRGB);
 const up=sky.clone().addScaledVector(beam,dir.y),Y=up.dot(new T.Vector3(.2126,.7152,.0722));
 // Partial adaptation of the actual combined horizontal irradiance. Apply
 // the same gains to the entire sky basis and key, not separate fake tints.
 const gain=new T.Vector3(1,1,1).lerp(new T.Vector3(Y/up.x,Y/up.y,Y/up.z),.82);
 const rgb=beam.multiply(gain),level=Math.max(rgb.x,rgb.y,rgb.z);
 sun.color.setRGB(rgb.x/level,rgb.y/level,rgb.z/level);sun.intensity=level;
 const raw=dayCapture.sh.map(v=>new T.Vector3(...v).multiply(gain));
 const along=new T.Vector2(dir.x,dir.z).normalize();rotateDayProbe(raw,along.x,along.y,probe.sh.coefficients);
 probe.intensity=1;hemi.intensity=.12; // modest diffuse soil bounce, no second sun.
}
export function contactRaster(rows,{extent=edge0,resolution=1024}={}){
 if(!Number.isInteger(resolution)||resolution<8||resolution>2048||!Number.isFinite(extent)||extent<=0)throw Error('Root contact grid');
 const pixels=new Uint8Array(resolution*resolution).fill(255),cell=2*extent/resolution;
 let roots=0;
 for(const r of rows??[]){
  if(![r.x,r.z,r.collisionRadius].every(Number.isFinite)||r.collisionRadius<=0||Math.abs(r.x)>extent||Math.abs(r.z)>extent)continue;
  const radius=clamp(r.collisionRadius,.12,1.65),near=.16*radius,end=Math.min(2.1,1.18*radius+.28);
  const strength=.36;roots++;
  const ix=Math.floor((r.x+extent)/cell),iz=Math.floor((r.z+extent)/cell),reach=Math.ceil(end/cell)+1;
  for(let y=Math.max(0,iz-reach);y<=Math.min(resolution-1,iz+reach);y++)for(let x=Math.max(0,ix-reach);x<=Math.min(resolution-1,ix+reach);x++){
   const px=-extent+(x+.5)*cell,pz=-extent+(y+.5)*cell,d=Math.hypot(px-r.x,pz-r.z);if(d>=end)continue;
   const w=1-smooth(near,end,d),v=Math.round(255*(1-strength*w*w)),i=y*resolution+x;
   pixels[i]=Math.min(pixels[i],v);
  }
 }
 let covered=0,min=255;for(const v of pixels){if(v<250)covered++;min=Math.min(min,v);}
 return {pixels,resolution,extent,roots,covered,min};
}
export function fitSolarShadow(box,sunDir,margin=5,distance=330){
 if(!box||box.isEmpty()||!Number.isFinite(distance)||distance<=0)throw Error('Invalid static solar bounds');
 const center=box.getCenter(new T.Vector3()),along=sunDir.clone().normalize(),right=new T.Vector3(0,1,0).cross(along).normalize();if(right.lengthSq()<.5)right.set(1,0,0);
 const up=along.clone().cross(right).normalize();let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
  const p=new T.Vector3(x,y,z).sub(center),u=p.dot(right),v=p.dot(up),w=p.dot(along);
  x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);z0=Math.min(z0,w);z1=Math.max(z1,w);
 }
 const span=Math.max(x1-x0,y1-y0)+2*margin,half=span/2;
 return {center,position:center.clone().addScaledVector(along,distance),left:-half,right:half,bottom:-half,top:half,near:Math.max(.15,distance-z1-margin),far:distance-z0+margin,span};
}
export function casterMatrix(row,nearTop,sourceTop,out=new T.Matrix4()){
 if(![row.x,row.y,row.z,row.height,row.width,row.rotation,nearTop,sourceTop].every(Number.isFinite)||Math.min(row.height,row.width,nearTop,sourceTop)<=0)throw Error('Invalid source caster transform');
 const horizontal=row.height/nearTop*row.width;
 return out.compose(new T.Vector3(row.x,row.y,row.z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),row.rotation),new T.Vector3(horizontal,row.height/sourceTop,horizontal));
}
function contactMaterial(m,u,extent){
 const old=m.onBeforeCompile,keyFn=m.customProgramCacheKey,key=keyFn.call(m);if(!m.isMeshStandardMaterial&&!m.isMeshPhysicalMaterial)return false;
 m.onBeforeCompile=function(s,r){old.call(this,s,r);if(!s.vertexShader.includes('#include <project_vertex>')||!s.fragmentShader.includes('#include <aomap_fragment>'))return;
  s.uniforms.braiesRootContact=u; s.vertexShader='varying vec2 vBraiesContactXZ;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vBraiesContactXZ=(modelMatrix*vec4(transformed,1.)).xz;');
  s.fragmentShader='uniform sampler2D braiesRootContact;varying vec2 vBraiesContactXZ;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>\n vec2 braiesContactUV=(vBraiesContactXZ+vec2(${extent.toFixed(6)}))/${(extent*2).toFixed(6)};\n if(all(greaterThan(braiesContactUV,vec2(0.)))&&all(lessThan(braiesContactUV,vec2(1.))))reflectedLight.indirectDiffuse*=texture2D(braiesRootContact,braiesContactUV).r;`);
 };
 m.customProgramCacheKey=()=>key+':braies-root-proximity-static-v1';m.needsUpdate=true;return {old,keyFn,installed:m.onBeforeCompile};
}
function skyDome(uniforms){
 const m=new T.ShaderMaterial({name:'Braies CC0 photographed sky',uniforms,side:T.BackSide,depthWrite:false,depthTest:true,toneMapped:false,fog:false,
  vertexShader:`varying vec3 vBraiesSkyDir;void main(){vBraiesSkyDir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:braiesSkyGLSL+`\n varying vec3 vBraiesSkyDir;void main(){gl_FragColor=vec4(braiesSky(vBraiesSkyDir,cameraPosition.xz),1.);\n#include <colorspace_fragment>\n}`});
 const mesh=new T.Mesh(new T.SphereGeometry(1,40,24),m);mesh.name='Braies / measured moving-cloud sky';mesh.frustumCulled=false;mesh.renderOrder=-1000;return mesh;
}
const alphaFiles=Object.freeze({fir:'fir-needles.webp',pine:'pine-mid-needles.webp'});
function casterDepth(map){
 const d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.29,side:T.DoubleSide});
 d.onBeforeCompile=s=>{s.vertexShader='attribute float wmPart;varying float vBraiesCaster;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBraiesCaster=wmPart;');
  s.fragmentShader='varying float vBraiesCaster;\n'+s.fragmentShader.replace('#include <map_fragment>','if(vBraiesCaster>1.5)diffuseColor.a*=texture2D(map,vMapUv).a;');};
 d.customProgramCacheKey=()=> 'braies-static-source-alpha-depth-v1';return d;
}
async function defaultLoad(u){return new T.TextureLoader().loadAsync(u.href);}
export function createBraiesLighting(scene,renderer,{loadTexture=defaultLoad,fogDensity=.00115,shadowSize=2048,rootSize=1024,azimuth=sourceDay.azimuth}={}){
 if(!scene?.isScene||!renderer?.isWebGLRenderer)throw Error('Braies lighting needs actual scene/renderer');
 if(![1024,2048].includes(shadowSize))throw Error('Bounded static shadow map');
 const dir=solarDirection(azimuth),originalBG=scene.background instanceof T.Color?scene.background.clone():new T.Color(0xa6b9c6),fallbackFog=scene.fog;
 const skyUniforms={braiesSkyMap:{value:null},braiesSunDirection:{value:new T.Vector3(-95,130,-70).normalize()},braiesSkyHorizon:{value:originalBG.clone()},braiesSkyDrift:{value:new T.Vector2()},braiesSkyAvailable:{value:0}};
 const hemi=new T.HemisphereLight(0xc9e0f5,0x534c3a,1.25),sun=new T.DirectionalLight(0xffead2,2.10),probe=new T.LightProbe();probe.name='Braies / measured diffuse sky';probe.intensity=0;
 sun.position.set(-95,130,-70);sun.name='Braies / directional source sun';scene.add(hemi,sun,sun.target);
 let state='loading-sky',shadowState='not-mounted',shadowError=null,sky=null,plate=null,closed=false,bakes=0,shadowWitness=null,rootWitness=null,last=null,mounting=null;
 const receivers=new Map(),patched=new Map(),contactUniform={value:null};
 async function timedTexture(url,limit=15000){
  let expired=false,timer;try{return await Promise.race([Promise.resolve().then(()=>loadTexture(url)).then(t=>{if(expired||closed){t?.dispose?.();throw Error('Late optional lighting texture');}return t;}),new Promise((_,reject)=>timer=setTimeout(()=>{expired=true;reject(Error('Optional lighting texture timeout'));},limit))]);}finally{clearTimeout(timer);}
 }
 const ready=(async()=>{try{
  const t=await timedTexture(new URL('pilot-light/day.webp',root));if(t.image?.width!==1536||t.image?.height!==1536||closed){t.dispose();throw Error('Photographed daylight unavailable');}
  t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;plate=t;
  skyUniforms.braiesSkyMap.value=t;skyUniforms.braiesSkyAvailable.value=1;skyUniforms.braiesSunDirection.value.copy(dir);
  skyUniforms.braiesSkyHorizon.value.fromArray(dayCapture.horizonLinear);
  sky=skyDome(skyUniforms);scene.add(sky);scene.add(probe);scene.fog=new T.FogExp2(skyUniforms.braiesSkyHorizon.value.clone(),fogDensity);
  dayLights(sun,hemi,probe,dir);sun.position.copy(dir).multiplyScalar(330);state='ready';return true;
 }catch(e){state='fallback';skyUniforms.braiesSkyAvailable.value=0;return false;}})();
 function receiver(o,{rootContact=false}={}){
  if(!o?.isMesh)return false;if(!receivers.has(o))receivers.set(o,!!o.receiveShadow);
  if(shadowState==='ready')o.receiveShadow=true;
  if(rootContact&&contactUniform.value){for(const m of Array.isArray(o.material)?o.material:[o.material])if(m&&!patched.has(m)){const r=contactMaterial(m,contactUniform,edge0);if(r)patched.set(m,r);}}
  return true;
 }
 async function build({terrain,canopy,data,rootContact=true}){
  if(!await ready||closed){shadowState='fallback-sky';return false;}
  if(!renderer.capabilities.isWebGL2||renderer.capabilities.maxTextureSize<shadowSize||renderer.capabilities.maxTextures<8){shadowState='fallback-capability';return false;}
  if(!terrain?.ground?.isMesh||canopy?.status!=='ready'||!Array.isArray(canopy.collisionBounds)||!canopy.batches?.get){shadowState='fallback-canopy';return false;}
  const rows=canopy.collisionBounds,extent=data?.survey?.nativeExtent??edge0;
  if(Math.abs(extent-edge0)>1e-6){shadowState='fallback-survey';return false;}
  if(last?.terrain===terrain&&last?.canopy===canopy&&last?.rows===rows&&last?.rootContact===rootContact&&shadowState==='ready')return true;
  if(shadowState==='ready')rollbackShadow('source receiver set changed');
  shadowState='loading-static';shadowError=null;
  const owned=[],temp=new T.Scene(),target=new T.WebGLRenderTarget(1,1),oldTarget=renderer.getRenderTarget(),oldEnabled=renderer.shadowMap.enabled,oldAuto=renderer.shadowMap.autoUpdate,oldType=renderer.shadowMap.type;
  try{
   // All actual validated rows exactly once, regardless of walking LOD.
   // The fixed projected caster uses the actual source mid representation,
   // same root y, horizontal near-model width, rotation and canopy height.
   terrain.ground.geometry.computeBoundingBox();const box=terrain.ground.geometry.boundingBox.clone();
   let triangles=0,casts=0;const casterRows=[];
   for(const kind of ['fir','pine']){
    const near=canopy.batches.get(kind+'-near'),mid=canopy.batches.get(kind+'-mid'),set=rows.filter(r=>r.kind===kind);
    if(!set.length)continue;
    if(!near?.geometry||!mid?.geometry||!mid.geometry.attributes?.wmPart)throw Error('Actual source caster geometry unavailable');
    near.geometry.computeBoundingBox();mid.geometry.computeBoundingBox();
    const nearTop=near.geometry.boundingBox.max.y,top=mid.geometry.boundingBox.max.y,tex=await timedTexture(new URL('canopy/'+alphaFiles[kind],root));
    if(!tex.isTexture||!tex.image?.width||!tex.image?.height){tex.dispose();throw Error('Actual source alpha unavailable');}
    owned.push(tex);tex.flipY=true;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;
    const m=new T.MeshBasicMaterial({name:'Static source caster '+kind,map:tex,alphaTest:.29,side:T.DoubleSide}),depth=casterDepth(tex),batch=new T.InstancedMesh(mid.geometry,m,set.length);owned.push(m,depth);
    batch.name='Static actual source '+kind+' silhouette';batch.castShadow=true;batch.customDepthMaterial=depth;batch.frustumCulled=false;
    for(let i=0;i<set.length;i++){const matrix=casterMatrix(set[i],nearTop,top);batch.setMatrixAt(i,matrix);box.union(mid.geometry.boundingBox.clone().applyMatrix4(matrix));}
    batch.instanceMatrix.needsUpdate=true;temp.add(batch);triangles+=set.length*mid.geometry.index.count/3;casts+=set.length;casterRows.push({kind,trees:set.length,sourceFaces:mid.geometry.index.count/3,nearTop,midTop:top});
   }
   if(casts!==rows.length||casts===0)throw Error('Incomplete source solar casters');
   const solid=new T.MeshBasicMaterial({name:'Static actual terrain caster',side:T.DoubleSide}),land=new T.Mesh(terrain.ground.geometry,solid);owned.push(solid);land.castShadow=true;land.frustumCulled=false;land.matrix.copy(terrain.ground.matrix);land.matrixAutoUpdate=false;temp.add(land);triangles+=land.geometry.index.count/3;
   const fit=fitSolarShadow(box,dir);sun.position.copy(fit.position);sun.target.position.copy(fit.center);sun.castShadow=true;
   sun.shadow.mapSize.set(shadowSize,shadowSize);Object.assign(sun.shadow.camera,{left:fit.left,right:fit.right,top:fit.top,bottom:fit.bottom,near:fit.near,far:fit.far});sun.shadow.camera.updateProjectionMatrix();
   sun.shadow.bias=-.000065;sun.shadow.normalBias=.035;sun.shadow.radius=2;
   sun.shadow.autoUpdate=true;sun.shadow.needsUpdate=true;renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   temp.add(sun,sun.target);const tiny=new T.PerspectiveCamera(45,1,.1,1000);tiny.position.copy(fit.position);tiny.lookAt(fit.center);tiny.updateMatrixWorld();
   renderer.setRenderTarget(target);
   const previousShaderError=renderer.debug.onShaderError,failed=[];renderer.debug.onShaderError=(gl,prog,v,f)=>failed.push(String(gl.getProgramInfoLog(prog)||gl.getShaderInfoLog(v)||gl.getShaderInfoLog(f)||'optional native caster shader failed').slice(0,300));
   try{renderer.render(temp,tiny);}finally{renderer.debug.onShaderError=previousShaderError;} // actual native shadow map, exactly one initialization draw sequence
   const glError=renderer.getContext().getError();if(failed.length||glError)throw Error('Optional native solar cast rejected: '+failed.join('; ')+' GL '+glError);
   if(!sun.shadow.map?.texture||sun.shadow.map.width!==shadowSize||sun.shadow.map.height!==shadowSize)throw Error('Native shadow atlas unavailable');
   sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=false;
   shadowState='ready';shadowWitness={native:true,casters:casts,terrainFaces:land.geometry.index.count/3,faces:triangles,drawBatches:casterRows.length+1,sourceBatches:casterRows,resolution:shadowSize,span:fit.span,texelM:fit.span/shadowSize,solarDirection:dir.toArray(),perFrameCasterDraws:0};
   if(rootContact){
    const field=contactRaster(rows,{extent,resolution:rootSize}),map=new T.DataTexture(field.pixels,rootSize,rootSize,T.RedFormat,T.UnsignedByteType);
    map.colorSpace=T.NoColorSpace;map.minFilter=map.magFilter=T.LinearFilter;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.generateMipmaps=false;map.needsUpdate=true;
    contactUniform.value?.dispose();contactUniform.value=map;rootWitness={roots:field.roots,covered:field.covered,min:field.min,resolution:field.resolution,bytes:field.pixels.length};
   }
   receiver(terrain.ground,{rootContact});receiver(terrain.shore);for(const [tag,b] of canopy.batches)if(tag.includes('-near')&&b.material?.isMeshStandardMaterial)receiver(b);
   for(const o of receivers.keys())o.receiveShadow=true;
   bakes++;last={terrain,canopy,rows,rootContact};return true;
  }catch(e){
   rollbackShadow(e?.message??e);renderer.shadowMap.enabled=oldEnabled;renderer.shadowMap.type=oldType;return false;
  }finally{
   // Restore actual scene/light ownership and renderer target; no per-frame
   // caster meshes retained, no mutation/disposal of shared source geometry.
   renderer.setRenderTarget(oldTarget);renderer.shadowMap.autoUpdate=oldAuto;scene.add(sun,sun.target);for(const r of owned)r.dispose();target.dispose();
  }
 }
 function rollbackShadow(reason='native optional shadow recovery'){
  shadowState='fallback';shadowError=String(reason).slice(0,250);sun.castShadow=false;sun.shadow.map?.dispose();sun.shadow.map=null;
  for(const [o,before] of receivers)o.receiveShadow=before;
  for(const [m,r] of patched){if(m.onBeforeCompile===r.installed){m.onBeforeCompile=r.old;m.customProgramCacheKey=r.keyFn;m.needsUpdate=true;}}
  receivers.clear();patched.clear();contactUniform.value?.dispose();contactUniform.value=null;rootWitness=null;shadowWitness=null;
  return true;
 }
 function mount(args){if(mounting)return mounting;mounting=build(args).finally(()=>mounting=null);return mounting;}
 function update(seconds){skyUniforms.braiesSkyDrift.value.copy(cloudDrift(seconds));}
 function diagnostics(){return {state,shadowState,shadowError,bakes,static:!!sun.shadow.map&&!sun.shadow.autoUpdate,shadow:shadowWitness,rootContact:rootWitness,solarDirection:skyUniforms.braiesSunDirection.value.toArray(),skyMap:skyUniforms.braiesSkyAvailable.value===1,skyDrift:skyUniforms.braiesSkyDrift.value.toArray(),fogDensity:scene.fog?.density??null,source:sourceDay.asset};}
 // QA can read the actual native target, never a fabricated depth witness.
 function sampleShadow(){if(shadowState!=='ready'||!sun.shadow.map)return null;const w=sun.shadow.map.width,h=sun.shadow.map.height,p=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(sun.shadow.map,0,0,w,h,p);return {width:w,height:h,rgba:p};}
 function dispose(){closed=true;rollbackShadow('disposed');scene.remove(hemi,sun,sun.target,probe);if(sky){scene.remove(sky);sky.geometry.dispose();sky.material.dispose();}plate?.dispose();contactUniform.value?.dispose();sun.shadow.map?.dispose();scene.fog=fallbackFog;scene.background=originalBG; }
 return {ready,mount,update,receiver,rollbackShadow,diagnostics,sampleShadow,dispose,skyUniforms,sun,hemi,probe};
}
