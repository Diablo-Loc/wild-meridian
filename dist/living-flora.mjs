// Real authored CC0 meadow/forest plants, world-fixed ecological cells.
// Local replacement only: immutable world, road, trees and movement stay intact.
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,smooth,fb} from './world.mjs';
import {carpetObstacles} from './meadow-carpet.mjs';
// Optional and nonblocking: a missing crown module leaves the established
// ground, plants, wind, geometry, controls and render program intact.
const breezeModule=import('./crown-breeze.mjs').catch(()=>null);
const assets=new URL('./media/living-flora/',import.meta.url),lodAssets=new URL('./media/living-flora-lod/',import.meta.url),TAU=2*Math.PI;
export const floraBudget=Object.freeze({grass:1500,weed:190,fern:65,dense:148,radius:17.5,oldRadius:14.1,triangles:575000,detailRadius:6.8,denseDetailRadius:8.1,herbDetailRadius:8.1});
const modelSpecs=[['grass0',121],['grass1',164],['grass2',283],['weed0',361],['weed1',303],['fern0',784],['fern1',816],['grass3',890]];
const families=[0,0,0,1,1,2,2,0],limits=[floraBudget.grass,floraBudget.weed,floraBudget.fern];
const activeAt=(x,z)=>z>490&&z<735&&roadX(z)-x> -8&&roadX(z)-x<155;
export function decodeLivingPlant(data,max=900){
 if(!(data instanceof ArrayBuffer)||data.byteLength<12||data.byteLength>40000)throw Error('Invalid flora length');
 const d=new DataView(data),n=d.getUint32(4,true),count=d.getUint32(8,true);
 if(d.getUint32(0,false)!==0x574d4c31||n<3||n>1800||count<3||count%3||count/3>max||data.byteLength!==12+14*n+2*count)throw Error('Invalid flora header');
 const p=new Float32Array(n*3),normal=new Float32Array(n*3),uv=new Float32Array(n*2),ind=new Uint16Array(count);
 for(let i=0;i<n;i++){
  const o=12+i*14;for(let k=0;k<3;k++){p[i*3+k]=d.getInt16(o+k*2,true)/32767;normal[i*3+k]=d.getInt8(o+6+k)/127;}
  for(let k=0;k<2;k++){uv[2*i+k]=d.getInt16(o+10+k*2,true)/16384;if(uv[2*i+k]<-.02||uv[2*i+k]>1.02)throw Error('Invalid flora UV');}
 }
 for(let j=0;j<count;j++){ind[j]=d.getUint16(12+14*n+j*2,true);if(ind[j]>=n)throw Error('Invalid flora index');}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(ind,1));g.computeBoundingBox();g.computeBoundingSphere();
 if(g.boundingBox.max.y<.04||g.boundingBox.max.y>.60||g.boundingBox.min.y<-.06){g.dispose();throw Error('Invalid plant bounds');}
 return g;
}
export function localFloraTile(tx,tz,sample,field,clear,habitat,colony=null){
 const n=25,size=6,out=[],spacing=size/n;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const gx=tx*n+i,gz=tz*n+j,r=seedRand((Math.imul(gx,73856093)^Math.imul(gz,19349663)^0x54a887)>>>0);
  const x=(gx+.10+.80*r())*spacing,z=(gz+.10+.80*r())*spacing,d=roadX(z)-x;
  // Most cells on the road or behind an obstacle cannot host a plant.
  // Avoid three refined-height queries there, especially while driving.
  if(d<6.73||d>145||z<490||z>725||!clear(x,z))continue;
  const y=sample(x,z);if(!Number.isFinite(y)||y<WATER+3)continue;
  const dx=sample(x+.65,z)-y,dz=sample(x,z+.65)-y,slope=Math.hypot(dx,dz)/.65;
  if(!Number.isFinite(slope)||slope>.83)continue;
  const [zone,grass,canopy]=field.coverAt(x,z,y,slope),patch=fb(x*.43+9,z*.46-20),moist=fb(x*.85-14,z*.79+12),fine=fb(x*1.65-3,z*1.46+30);
  const mask=smooth(6.73,8.70,d)*(1-smooth(.52,.83,slope));
  const glade=smooth(.26,.62,patch)*(.68+.32*fine),chance=mask*(.26+.84*glade)*(.64+.36*grass)*(1-.23*canopy);
  const shape=r(),rot=r()*TAU,tint=.84+.20*r();
  let model=null,sx,sy;
  // Low creeping broadleaf patches and separately rooted real ferns. They
  // differ in density and scale from turf, and leave needles/mineral earth.
  const herb=i%3===0&&j%3===0;
  if(herb&&d>8.7&&moist>.46&&shape<.51*glade){
   model=moist>.56&&shape<.17?5+Math.floor(r()*2):3+Math.floor(r()*2);
   sx=model>4?.96+.65*r():1.50+1.0*r();sy=model>4?.90+.63*r():1.48+1.15*r();
  }else if(i%2===0&&j%2===0&&d>7.02&&d<13.4&&patch>.32&&shape<.72*mask){
   model=7;sx=1.48+.70*r();sy=1.47+.78*r();
  }else if(r()<chance&&zone>.03){
   model=r()<.43?2:r()<.50?0:1;sx=model===2?1.92+1.02*r():1.46+.90*r();
   sy=model===2?1.58+.99*r():.85+.66*r();
  }
  if(model===null)continue;
  const spread=model===7?.31:model>4?.34:model>2?.21:.15;
  if(d<6.52+sx*spread||!clear(x+spread*.35,z)||!clear(x-spread*.35,z))continue;
  const row=[x,y-.013,z,sx,rot,sy,tint,model];const actual=habitat?habitat(row,grass,canopy,clear,d,dx/.65,dz/.65):row;if(!colony||actual[3]>0)out.push(actual);
 }
 return colony?colony.selectLocalBed(out):out;
}
export function selectLivingPlants(cache,x,z){
 const out=[[],[],[]],radius=floraBudget.radius;
 for(const t of cache){const d=Math.hypot(t[0]-x,t[2]-z);if(d<radius)out[families[t[7]]].push([d,t]);}
 const selected=out.flatMap((items,k)=>items.sort((a,b)=>a[0]-b[0]).slice(0,limits[k]).map(a=>a[1]));let n=0;
 return selected.map(t=>t[7]===7&&n++>=floraBudget.dense?[...t.slice(0,7),2]:t);
}
// Real geometry at walking distance; source-baked, fixed 3D projections
// beyond it. These use the same plant bounds, roots, transforms and atlas
// silhouettes; changing LOD does not move or remove any stem.
export function plantDetail(t,x,z,previous=false){
 const k=t[7],r=k===7?floraBudget.denseDetailRadius:k>=3&&k<=6?floraBudget.herbDetailRadius:floraBudget.detailRadius;
 return Math.hypot(t[0]-x,t[2]-z)<r+(previous?.7:0);
}
export function replacementCoverage(points,x,z){
 const grass=points.filter(t=>families[t[7]]===0);
 if(grass.length<30)return 0;
 return Math.min(floraBudget.oldRadius,Math.max(...grass.map(t=>Math.hypot(t[0]-x,t[2]-z)))+.45);
}
// Continuous, non-camera-dependent wind with rooted deformation. Finite
// periodic sum in metres/seconds, phase differs by actual world coordinates.
export function windDisplacement(x,z,t,y,height=1,tree=false){
 if(y<=0)return [0,0];
 const gain=Math.max(0,Math.min(1,y/height))**1.72;
 const strength=(tree?.17:.076)*gain;
 const gust=.72+.28*Math.sin(.091*x+.077*z-1.35*t),v=.56*Math.sin(.38*x+.23*z+2.8*t)+.28*Math.sin(.93*z-4.3*t)+.16*Math.sin(2.13*x+6.1*t);
 return [strength*gust*v,.45*strength*Math.sin(.22*x-.38*z+3.6*t)];
}
// Exact local cubic segments, derived from world.mjs road curve. Used
// only to clip old procedural roots inside the replaced ecological patch.
// Direct finite-difference cubic interpolation using Lagrange basis.
const rseg0=[410,485,560,635].map(roadX),rseg1=[635,635+175/3,635+350/3,810].map(roadX);
const lag='float wmRoadPoly(float u,vec4 p){return -.5*(u-1.)*(u-2.)*(u-3.)/3.*p.x+.5*u*(u-2.)*(u-3.)*p.y-.5*u*(u-1.)*(u-3.)*p.z+u*(u-1.)*(u-2.)/6.*p.w;}';
const roadGL=lag+'\nfloat wmFloraRoad(float z){return z<635.?wmRoadPoly((z-410.)/75.,vec4('+rseg0.map(x=>x.toFixed(5)).join(',')+')):wmRoadPoly((z-635.)/(175./3.),vec4('+rseg1.map(x=>x.toFixed(5)).join(',')+'));}';
const originalNames=/^(Forest floor (grasses|ferns|low leaves)|Pass apron (leaf|fern|verge)|Pass forest grass \/|Roadside grass|Camera-local meadow blades|Middle distance meadow drifts|Local verge grass|Coarse tussocks around low forest scrub|Wind-shaped broadleaf forest fringe|Meadow grass)/;
const matureName='Authored CC0 mature fir specimens / pass';
export function installFloraWind(material,uniforms,{tree=false,mask=false,local=false,height=.25}={}){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);Object.assign(shader.uniforms,{wmFloraTime:uniforms.time,wmFloraLive:uniforms.live,wmFloraWind:uniforms.wind,wmFloraCover:uniforms.cover??{value:14.1}});
  shader.vertexShader='uniform float wmFloraTime,wmFloraLive,wmFloraWind,wmFloraCover;\n'+(mask?roadGL+'\n':'')+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   #ifdef USE_INSTANCING
    vec3 wmRoot=(modelMatrix*instanceMatrix[3]).xyz;
    float wmD=length(cameraPosition.xz-wmRoot.xz);
    ${mask?`if(wmFloraLive>.5&&wmRoot.z>488.&&wmRoot.z<728.&&wmFloraRoad(wmRoot.z)-wmRoot.x>5.45)transformed*=smoothstep(max(.0,wmFloraCover-2.1),wmFloraCover,wmD);`:''}
    ${local?'transformed*=1.-smoothstep(15.4,17.5,wmD);':''}
    if(wmFloraWind>.001&&wmD<${tree?'70.':'30.'}&&position.y>0.){
    float wmH=pow(clamp(position.y/${tree?'1.0':height.toFixed(4)},0.,1.),1.72);
    ${tree?'wmH*=smoothstep(.018,.145,length(position.xz));':''}
    float wmGust=.72+.28*sin(.091*wmRoot.x+.077*wmRoot.z-1.35*wmFloraTime);
    float wmV=.56*sin(.38*wmRoot.x+.23*wmRoot.z+2.8*wmFloraTime)+.28*sin(.93*wmRoot.z-4.3*wmFloraTime)+.16*sin(2.13*wmRoot.x+6.1*wmFloraTime);
    vec3 wmDelta=${tree?'.17':'.076'}*wmH*wmGust*wmFloraWind*vec3(wmV,0.,.45*sin(.22*wmRoot.x-.38*wmRoot.z+3.6*wmFloraTime));
    mat3 wmFrame=mat3(modelMatrix*instanceMatrix);
    transformed+=vec3(dot(wmFrame[0],wmDelta)/max(.001,dot(wmFrame[0],wmFrame[0])),dot(wmFrame[1],wmDelta)/max(.001,dot(wmFrame[1],wmFrame[1])),dot(wmFrame[2],wmDelta)/max(.001,dot(wmFrame[2],wmFrame[2])));
    }
   #endif`);
 };
 material.customProgramCacheKey=()=>key+':living-flora-v1:'+Number(tree)+Number(mask)+Number(local)+':'+height;material.needsUpdate=true;
}
export function createLivingFlora(scene,ground,field,rocks,trees,shrubs,{fetchFn=globalThis.fetch,loadTexture,habitat,layerBatch,botany=null,closure=null,now=()=>performance.now(),loadLod=typeof document!=='undefined'}={}){
 if(!field)return null;
 let crownBreeze=null;breezeModule.then(lib=>{if(lib)crownBreeze=lib.createCrownBreeze(scene);});
 const uniforms={time:{value:14},live:{value:0},wind:{value:0},cover:{value:0}},cache=new Map(),clear=carpetObstacles(rocks,trees,shrubs),meshes=[],wired=new WeakSet(),targets=new Set(),highKeys=new Set();
 let familyCount=[0,0,0],unified=false,pack=null,colony=null;
 const activeHabitat=(t,g,c,clear,d,gx,gz)=>{if(habitat)t=habitat(t,g,c,clear,d);if(pack)t=botany.rootedHabitat(t,g,c,clear,d);return colony?colony.habitat(t,clear,d,gx,gz):t;};let state='idle',lastX=Infinity,lastZ=Infinity,loadedGeometry=[],count=0,attempts=0,retryAt=0,midReady=false,midState='idle',midAttempts=0,midRetryAt=0;const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));
 const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),m=new T.Matrix4(),up=new T.Vector3(0,1,0),color=new T.Color();
 function track(o){
  if(!o?.isInstancedMesh||!o.material)return;
  if(o.name===matureName||o.name==='Mature fir intermediate: fixed branch clusters'||o.name==='Spruce crown 0'||originalNames.test(o.name))targets.add(o);
 }
 function wireTargets(){
  for(const o of targets){
   const tree=o.name===matureName||o.name==='Mature fir intermediate: fixed branch clusters'||o.name==='Spruce crown 0';
   const all=Array.isArray(o.material)?[o.material.at(-1)]:[o.material];
   for(const mat of all)if(!wired.has(mat)){wired.add(mat);installFloraWind(mat,uniforms,{tree,mask:!tree,height:tree?1:.32});}
  }
 }
 // These batches are direct scene children. Subscribe to late-loaded models
 // instead of traversing the entire landscape at each vegetation update.
 let childCount=scene.children.length;scene.children.forEach(track);
 function loadMedium(){
  if(!loadLod||midReady||midState==='loading'||midAttempts>=2||now()<midRetryAt)return;
  midAttempts++;midState='loading';
  Promise.allSettled([
   ...modelSpecs.map(([name],i)=>pack&&(i>=3&&i<=4||i===7)?Promise.resolve((i===7?pack.mixedMid:pack.middle[i-3]).clone()):Promise.resolve().then(()=>fetchFn(new URL(name+'.bin',lodAssets),{mode:'same-origin',signal:AbortSignal.timeout(60000)})).then(r=>{if(!r.ok)throw Error('Missing flora LOD');return r.arrayBuffer();}).then(b=>decodeLivingPlant(b,8))),
   pack?Promise.resolve(pack.clumps.clone()):Promise.resolve().then(()=>loader(new URL('clumps.webp',lodAssets)))
  ]).then(medium=>{
   if(medium.length===modelSpecs.length+1&&medium.every(r=>r.status==='fulfilled')){
    const map=medium.at(-1).value;map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;if(pack)map.needsUpdate=true;
    const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.24,alphaToCoverage:true,color:0xeaf1d5});
    mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;').replace('#include <opaque_fragment>',`
      float l=max(.001,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
      float g=clamp(dot(outgoingLight,vec3(.2126,.7152,.0722))/l,.4,1.5);
      outgoingLight=mix(outgoingLight,diffuseColor.rgb*g,.72);
      #include <opaque_fragment>`);};mat.customProgramCacheKey=()=>'wm-matte-botanical-lod';
    if(layerBatch){
     const geos=medium.slice(0,-1).map(v=>v.value),bm=mat.clone();bm.onBeforeCompile=mat.onBeforeCompile;bm.customProgramCacheKey=mat.customProgramCacheKey;
     try{installFloraWind(bm,uniforms,{local:true,height:geos[0].boundingBox.max.y});
      const mesh=layerBatch(geos,bm,limits.reduce((a,b)=>a+b,0));unified=true;closure?.register(mesh.material,'understory');scene.add(mesh);meshes.push(mesh);for(const g of geos.slice(1))g.dispose();
     }catch{bm.dispose();} // Preserve all eight ordinary batches on incompatible optional geometry.
    }if(!unified)for(let i=0;i<modelSpecs.length;i++){
     const geo=medium[i].value,m0=mat.clone();m0.onBeforeCompile=mat.onBeforeCompile;m0.customProgramCacheKey=mat.customProgramCacheKey;
     installFloraWind(m0,uniforms,{local:true,height:geo.boundingBox.max.y});
     const mesh=new T.InstancedMesh(geo,m0,i===7?floraBudget.dense:limits[families[i]]);mesh.name='Living plant middle LOD '+modelSpecs[i][0];mesh.userData.localShadowReceiver=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();closure?.register(mesh.material,'understory');scene.add(mesh);meshes.push(mesh);
    }
    midReady=true;midState='ready';lastX=Infinity;
   }else {for(const r of medium)if(r.status==='fulfilled')r.value.dispose();midState='fallback';midRetryAt=now()+1800;}

  });
 }
 function load(){
  if((state!=='idle'&&state!=='fallback')||attempts>=2||now()<retryAt||(!loadTexture&&typeof document==='undefined'))return;
  attempts++;state='loading';const loadSource=p=>{pack=p??null;return Promise.allSettled([
   ...modelSpecs.map(([name,faces],i)=>pack&&i>=3?Promise.resolve((i<5?pack.weed[i-3]:i===7?pack.mixed:pack.nearFern[i-5]).clone()):Promise.resolve().then(()=>fetchFn(new URL(name+'.bin',assets),{mode:'same-origin',signal:AbortSignal.timeout(60000)})).then(r=>{if(!r.ok)throw Error('Missing flora');return r.arrayBuffer();}).then(b=>decodeLivingPlant(b,faces))),
   ...['grass','weed','fern'].flatMap(kind=>['color','normal'].map(channel=>pack&&kind==='weed'?Promise.resolve((channel==='color'?pack.map:pack.normal).clone()):Promise.resolve().then(()=>loader(new URL(kind+'-'+channel+'.webp',assets)))))
   ]);};(botany?.prepareWest?Promise.resolve(botany.prepareWest()).catch(()=>({pack:null,art:null})).then(v=>{colony=v.art;return loadSource(v.pack)}):botany?Promise.resolve(botany.prepare()).catch(()=>null).then(loadSource):loadSource(null)).then(results=>{
   if(results.some(r=>r.status!=='fulfilled')){for(const r of results)if(r.status==='fulfilled')r.value.dispose();state='fallback';retryAt=now()+1800;return;}
   const values=results.map(r=>r.value);loadedGeometry=values.slice(0,modelSpecs.length);const maps=values.slice(modelSpecs.length),materials=[];
   for(let i=0;i<3;i++){
    const [map,normal]=maps.slice(i*2,i*2+2);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;normal.anisotropy=2;if(pack){map.needsUpdate=true;normal.needsUpdate=true;}
    const mat=new T.MeshStandardMaterial({map,normalMap:normal,normalScale:new T.Vector2(.45,.45),roughness:1,side:T.DoubleSide,alphaTest:i===0?.25:.31,alphaToCoverage:true,color:i===0?0xf4f7df:0xe9efd9});
    mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     // Cuticle: retain living green pigments under dawn backlight. No
     // flat beige sheen, emissive strips or unbounded transmission.
     outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*.97;
     float l=max(.001,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
     float g=min(1.65,max(.43,dot(outgoingLight,vec3(.2126,.7152,.0722))/l*1.27));
     outgoingLight=mix(outgoingLight,diffuseColor.rgb*g,.72);
     #include <opaque_fragment>`);};mat.customProgramCacheKey=()=>'flora-photographic-pigment-v1:'+i;materials.push(mat);
   }
   loadedGeometry.forEach((geo,i)=>{
    const family=families[i];
    // Each species/variant gets fixed bounded batch, never one draw per leaf.
    const source=materials[pack&&i===7?1:family],mat=source.clone();mat.onBeforeCompile=source.onBeforeCompile;mat.customProgramCacheKey=source.customProgramCacheKey;
    installFloraWind(mat,uniforms,{local:true,height:geo.boundingBox.max.y});
    const mesh=new T.InstancedMesh(geo,mat,i===7?floraBudget.dense:limits[family]);mesh.name='Living understory '+modelSpecs[i][0];if(pack?.colonies&&[3,4,7].includes(i))mesh.userData.wmColony=true;mesh.userData.localShadowReceiver=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();closure?.register(mesh.material,'understory');scene.add(mesh);meshes.push(mesh);
   });
   state='ready';lastX=Infinity;wireTargets();loadMedium();
  });
 }
 let nextWire=0,groundRevision=null;
 function update(x,z,time=14,strength=1,revision=0){
  // A replacement terrain may become ready while the player stands still.
  // Never retain old stored root heights after its triangulated surface swap.
  if(revision!==groundRevision){groundRevision=revision;cache.clear();lastX=Infinity;}
  crownBreeze?.update(x,z,time,strength);
  const active=activeAt(x,z);
  uniforms.time.value=time;uniforms.wind.value=state==='ready'&&active?strength:0;
  if(active&&(state==='idle'||state==='fallback'))load();
  if(state!=='ready')return;
  if(active)loadMedium();
  if(scene.children.length!==childCount){childCount=scene.children.length;scene.children.forEach(track);wireTargets();}
  else if(time>=nextWire||time<nextWire-3){wireTargets();nextWire=time+3;}
  if(Math.hypot(x-lastX,z-lastZ)<1.7)return;
  lastX=x;lastZ=z;uniforms.live.value=0;uniforms.cover.value=0;count=0;familyCount.fill(0);
  if(!active){meshes.forEach(m=>{m.visible=false;m.count=0;});cache.clear();return;}
  const R=floraBudget.radius,size=6,arr=[];
  for(let j=Math.floor((z-R)/size);j<=Math.floor((z+R)/size);j++)for(let i=Math.floor((x-R)/size);i<=Math.floor((x+R)/size);i++){const key=i+':'+j;if(!cache.has(key))cache.set(key,localFloraTile(i,j,ground,field,clear,pack?activeHabitat:habitat,colony));arr.push(...cache.get(key));}
  const selected=selectLivingPlants(arr,x,z);
  // Hard cap worst-case submitted triangles independent of patch density.
  let faces=0;const batches=meshes.map(()=>[]),accepted=[],nextHigh=new Set();
  for(const t of selected){
   const key=t[0]+':'+t[2],high=!midReady||(plantDetail(t,x,z,highKeys.has(key))&&(!habitat||t[7]>=3&&t[7]<=6||Math.hypot(t[0]-x,t[2]-z)<(t[7]===7?5.2:4.6)+(highKeys.has(key)?.55:0))),i=high?t[7]:modelSpecs.length+(unified?0:t[7]),n=high?modelSpecs[t[7]][1]:8;
   if(faces+n>floraBudget.triangles)continue;batches[i].push(t);familyCount[families[t[7]]]++;faces+=n;accepted.push(t);if(high)nextHigh.add(key);
  }
  highKeys.clear();for(const k of nextHigh)highKeys.add(k);
  meshes.forEach((mesh,k)=>{
   mesh.count=batches[k].length;count+=mesh.count;mesh.visible=mesh.count>0;
   for(let i=0;i<mesh.count;i++){
    if(unified&&k===modelSpecs.length)mesh.geometry.attributes.wmPlantKind.setX(i,batches[k][i][7]);
    const [x,y,z,w,a,h,t]=batches[k][i];p.set(x,y,z);m.compose(p,q.setFromAxisAngle(up,a),s.set(w,h,w));if(colony)colony.seat(m,batches[k][i],ground);mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setRGB(t*(.93+.07*Math.sin(a)),t,t*.94));
   }
   if(unified&&k===modelSpecs.length)mesh.geometry.attributes.wmPlantKind.needsUpdate=true;
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.boundingSphere.center.set(x,ground(x,z),z);mesh.boundingSphere.radius=R+3;
  });
  uniforms.cover.value=replacementCoverage(accepted,x,z);uniforms.live.value=uniforms.cover.value>2.5?1:0;
  for(const key of cache.keys()){const [i,j]=key.split(':').map(Number);if(Math.hypot((i+.5)*size-x,(j+.5)*size-z)>R+12)cache.delete(key);}
 }
 return {update,materials:()=>meshes.map(o=>o.material),get state(){return state},get count(){return count},get types(){return [...familyCount];},get triangles(){return meshes.reduce((n,m)=>n+m.count*m.geometry.index.count/3,0);},get middleState(){return midState},get middleCount(){return midReady?meshes.slice(modelSpecs.length).reduce((a,m)=>a+m.count,0):0},get coverage(){return uniforms.cover.value},get coverageOrigin(){return [lastX,lastZ]},get windTime(){return uniforms.time.value}};
}
