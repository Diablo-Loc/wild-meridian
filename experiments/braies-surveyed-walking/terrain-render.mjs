import * as T from './vendor/three.module.min.js';
const clamp=v=>Math.max(0,Math.min(1,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// Habitat weights only: actual measured local slope, historical DSM−DTM
// return-height proxy and distance/elevation relative to source shoreline.
// No orthophoto color, painted canopy or synthetic snow layer is sampled.
export function groundWeights(data,x,z){
 const y=data.sampleTerrain(x,z)??0,s=data.slopeAt(x,z)??0,canopy=smooth(3,13,Math.max(0,data.sampleSurface(x,z)??0)),dist=data.distanceToLake(x,z);
 const shore=1-smooth(2,10,dist),moist=shore*(1-smooth(.5,5,y));
 const rock=clamp(smooth(.44,1.04,s)*(.65+.22*(1-canopy))+.52*shore*(1-.38*canopy));
 const leaves=(1-rock)*clamp(.14+.50*moist+.27*(1-canopy)*(1-smooth(.25,.82,s)));
 return [1-rock-leaves,rock,leaves];
}
const F=new T.Color(0x564637),R=new T.Color(0x787b6a),M=new T.Color(0x626e48);
function fallbackColor(w){return [F.r*w[0]+R.r*w[1]+M.r*w[2],F.g*w[0]+R.g*w[1]+M.g*w[2],F.b*w[0]+R.b*w[1]+M.b*w[2]];}
function ringPoints(p){return p.map(r=>r.map(([x,z])=>new T.Vector2(x,z)));}
function upwardTriangles(polygons,append){for(const p of polygons){const [outer,...holes]=ringPoints(p),pts=[...outer,...holes.flat()];for(const tri of T.ShapeUtils.triangulateShape(outer,holes)){
 const a=pts[tri[0]],b=pts[tri[1]],c=pts[tri[2]],cross=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(cross)<1e-9)continue;
 append(cross<0?[a,b,c]:[a,c,b]);
 }}}
// Terrain source full native TIN; clip only at the actual official lake polygon.
// Original height positions and normals are shared. New shoreline vertices
// interpolate the exact original triangle plane; no flattening of dry land.
export function createTerrainGeometry(data){
 const P=[],W=[],C=[];for(let i=0;i<data.dtm.length;i++){const {x,y,z}=data.nativePosition(i),w=groundWeights(data,x,z);P.push(x,y,z);W.push(...w);C.push(...fallbackColor(w));}
 const native=new T.BufferGeometry();native.setAttribute('position',new T.Float32BufferAttribute(P,3));native.setIndex(new T.BufferAttribute(data.indices,1));native.computeVertexNormals();const N=Array.from(native.attributes.normal.array);native.dispose();
 const index=[],triangleWitness=[],omit=new Set(data.shoreClips.omit),clips=new Map(data.shoreClips.clips.map(v=>[v.triangle,v.polygons])),src=data.indices;
 let retained=0,partial=0,added=0;
 for(let id=0;id<src.length/3;id++){
  if(omit.has(id))continue;const g=clips.get(id),q=id*3;
  if(!g){index.push(src[q],src[q+1],src[q+2]);triangleWitness.push(id);retained++;continue;}
  partial++;
  // Clipped vertices carry the same native triangle normal/weight gradient.
  const local=new Map();const vertex=p=>{const k=p.x+':'+p.y;if(local.has(k))return local.get(k);const ws=data.triangleWeights(id,p.x,p.y);if(ws.some(v=>v< -1e-6||v>1+1e-6))throw Error('Source clip escaped original triangle');
   const i=P.length/3,n=[0,0,0],w=[0,0,0];P.push(p.x,data.triangleHeight(id,p.x,p.y),p.y);
   for(let a=0;a<3;a++)for(let j=0;j<3;j++){n[j]+=N[src[q+a]*3+j]*ws[a];w[j]+=W[src[q+a]*3+j]*ws[a];}
   const l=Math.hypot(...n)||1;N.push(...n.map(v=>v/l));W.push(...w);C.push(...fallbackColor(w));local.set(k,i);added++;return i;};
  upwardTriangles(g,ps=>{index.push(...ps.map(vertex));triangleWitness.push(id);});
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('normal',new T.Float32BufferAttribute(N,3));geo.setAttribute('habitat',new T.Float32BufferAttribute(W,3));geo.setAttribute('color',new T.Float32BufferAttribute(C,3));geo.setIndex(index);geo.computeBoundingSphere();geo.computeBoundingBox();
 geo.userData={source:'actual DTM, same native TIN, official lake clipping',nativeFaces:src.length/3,retained,partial,omitted:omit.size,addedVertices:added,triangleWitness};return geo;
}
export function createWaterGeometry(data){const p=[];upwardTriangles(data.shoreClips.waterPolygons,ps=>ps.forEach(a=>p.push(a.x,data.survey.provisionalWaterLocalY,a.y)));const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingSphere();g.userData.provisional=true;return g;}
// Vertical seam only between the official clipped boundary and provisional
// flat water. NOT bathymetry or surveyed wall; nonwalkable. This closes a
// historical vector/DEM mismatch without altering the source land planes.
export function createShoreClosure(data){const p=[],y0=data.survey.provisionalWaterLocalY;function emit(a,b){const y=data.sampleTerrain(a[0],a[1]),v=data.sampleTerrain(b[0],b[1]);if(y===null||v===null)return;if(Math.abs(y-y0)<1e-7&&Math.abs(v-y0)<1e-7)return;
  // Split at crossing of the provisional plane to avoid inverted triangles.
  if((y-y0)*(v-y0)<0){const t=(y-y0)/(y-v),m=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];emitOne(a,m,y,y0);emitOne(m,b,y0,v);}else emitOne(a,b,y,v);}
 function emitOne(a,b,y,v){if(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-7)return;const A=[a[0],y,a[1]],B=[b[0],v,b[1]],C=[a[0],y0,a[1]],D=[b[0],y0,b[1]];if(Math.abs(y-y0)>1e-7)p.push(...A,...C,...B);if(Math.abs(v-y0)>1e-7)p.push(...B,...C,...D);}
 for(const [a,b]of data.shoreClips.shoreEdges)emit(a,b);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingSphere();g.userData.provisional=true;return g;}
export const terrainSamplers=2;
// Two array samplers, max six local samples, one standard opaque draw. No
// fullscreen passes, overlaid decals, painted crown shadows or scene copies.
export function installGroundScans(material,textures){
 const old=material.onBeforeCompile,key=material.customProgramCacheKey.call(material),u={pilotColor:{value:textures.color},pilotSurface:{value:textures.surface}};
 material.onBeforeCompile=function(s,r){old.call(this,s,r);Object.assign(s.uniforms,u);
  s.vertexShader='attribute vec3 habitat; varying vec3 vPilotHabitat; varying vec2 vPilotGround;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPilotHabitat=habitat;vPilotGround=vec2(position.x,-position.z);');
  s.fragmentShader=`uniform highp sampler2DArray pilotColor;uniform highp sampler2DArray pilotSurface;
 varying vec3 vPilotHabitat;varying vec2 vPilotGround;
 mat3 pilotFrame(vec3 p,vec3 n,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 s=dFdx(uv),t=dFdy(uv);vec3 bp=cross(b,n),ap=cross(n,a);vec3 x=bp*s.x+ap*t.x,y=bp*s.y+ap*t.y;float d=max(dot(x,x),dot(y,y));float f=d>1.e-10?inversesqrt(d):0.;return mat3(x*f,y*f,n);}
 `+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec3 wmPilotW=max(vPilotHabitat,vec3(0.));wmPilotW/=max(.0001,wmPilotW.x+wmPilotW.y+wmPilotW.z);
  vec3 wmPilotC=vec3(0.);vec4 wmPilotSurf=vec4(0.);vec2 wmPilotUV0=vPilotGround/4.5,wmPilotUV1=vPilotGround/3.5,wmPilotUV2=vPilotGround/3.001;
  if(wmPilotW.x>.0001){wmPilotC+=texture(pilotColor,vec3(wmPilotUV0,0.)).rgb*wmPilotW.x;wmPilotSurf+=texture(pilotSurface,vec3(wmPilotUV0,0.))*wmPilotW.x;}
  if(wmPilotW.y>.0001){wmPilotC+=texture(pilotColor,vec3(wmPilotUV1,1.)).rgb*wmPilotW.y;wmPilotSurf+=texture(pilotSurface,vec3(wmPilotUV1,1.))*wmPilotW.y;}
  if(wmPilotW.z>.0001){wmPilotC+=texture(pilotColor,vec3(wmPilotUV2,2.)).rgb*wmPilotW.z;wmPilotSurf+=texture(pilotSurface,vec3(wmPilotUV2,2.))*wmPilotW.z;}
  diffuseColor.rgb*=wmPilotC;`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=clamp(wmPilotSurf.b,.55,1.);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n vec2 wmPilotN=(wmPilotSurf.rg*2.-1.)*.68;vec3 wmPilotDetail=vec3(wmPilotN,sqrt(max(.002,1.-dot(wmPilotN,wmPilotN))));normal=normalize(pilotFrame(-vViewPosition,normal,vPilotGround)*wmPilotDetail);`)
  .replace('#include <aomap_fragment>',`#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=mix(.73,1.,clamp(wmPilotSurf.a,0.,1.));`);
 };material.customProgramCacheKey=()=>key+':braies-native-scan-array-v1';material.needsUpdate=true;return material;
}
let texturesPromise;
export function loadGroundScans(){if(texturesPromise)return texturesPromise;texturesPromise=(async()=>{
 const root=new URL('./media/pilot-ground/',import.meta.url),read=async n=>{const r=await fetch(new URL(n,root));if(!r.ok)throw Error('Missing local CC0 scan array '+n);return new Uint8Array(await r.arrayBuffer());};
 const [c,s]=await Promise.all([read('ground-color-rgba8.bin'),read('ground-surface-rgba8.bin')]);const dim=512,n=3;if(c.length!==dim*dim*n*4||s.length!==c.length)throw Error('Incomplete physical scan arrays');
 function tex(bytes,col){const t=new T.DataArrayTexture(bytes,dim,dim,n);t.format=T.RGBAFormat;t.type=T.UnsignedByteType;t.colorSpace=col?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=2;t.needsUpdate=true;return t;}
 return {color:tex(c,true),surface:tex(s,false)};
 })();return texturesPromise;}
export function createSurveyTerrain(scene,data,{renderer=null}={}){
 const fallback=new T.MeshStandardMaterial({name:'Pilot fallback opaque source ground',vertexColors:true,roughness:.94}),geometry=createTerrainGeometry(data),ground=new T.Mesh(geometry,fallback);ground.name='Braies actual clipped DTM / walking ground';scene.add(ground);
 const water=new T.Mesh(createWaterGeometry(data),new T.MeshStandardMaterial({name:'Provisional lake surface / NOT bathymetry',color:0x355d59,roughness:.34,metalness:.05}));water.name='Provisional official-polygon water';scene.add(water);
 const shore=new T.Mesh(createShoreClosure(data),new T.MeshStandardMaterial({name:'Provisional seam only / nonwalkable',color:0x69685b,roughness:.96,side:T.DoubleSide}));shore.name='Provisional shoreline closure';scene.add(shore);
 let state='fallback',scanMaterial=null;const ready=!renderer?.capabilities?.isWebGL2?Promise.resolve(false):loadGroundScans().then(tex=>{scanMaterial=installGroundScans(new T.MeshStandardMaterial({name:'3 real CC0 surveyed habitat ground scans',roughness:.95,metalness:0}),tex);ground.material=scanMaterial;state='ready';return true;},()=>false);
 const rollback=()=>{ground.material=fallback;state='fallback';};return {ground,water,shore,ready,rollback,get state(){return state},get scanMaterial(){return scanMaterial},get samplerBudget(){return state==='ready'?terrainSamplers:0}};
}
