// Exposed mountain rock beyond the authored east headwall. Re-use the CC0
// packed photographic strata/fracture field; keep their larger geological
// scale so a distant mountain is not a carpet of metre-sized repeats.
import * as T from './vendor/three.module.min.js';
import {roadX,smooth,noise,fb} from './world.mjs';
import {ridgeBudget} from './ridges.mjs';
const neutral=new T.DataTexture(new Uint8Array([128,128,128,128]),1,1,T.RGBAFormat);
neutral.needsUpdate=true;
const packed={value:neutral},ready={value:0};
let state=typeof document==='undefined'?'fallback':'idle';
export const alpineRockState=()=>state;
function load(){
 if(state!=='idle')return;
 state='loading';
 new T.TextureLoader().load(new URL('./media/headwall/cliff-photo.png',import.meta.url).href,tex=>{
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;
  packed.value=tex;ready.value=1;state='ready';
 },undefined,()=>{state='fallback';});
}
// Ground coverage excludes roadway, lake margins, the east headwall and
// the low meadow. The distant scenic ridges have no traversable surface.
export function alpineRockCover(x,y,z,ny,ridge=false){
 const slope=1-Math.max(0,Math.min(1,ny));
 if(ridge)return smooth(120,330,y)*(1-smooth(1010,1360,y))*(.23+.77*smooth(.055,.36,slope));
 if(x>=940||y<90)return 0;
 return (1-smooth(760,940,x))*smooth(90,180,y)*(1-smooth(770,1020,y))*
  smooth(63,145,Math.abs(x-roadX(z)))*smooth(.035,.31,slope);
}
// Mid-distance turf and exposed patches on the basin hills. Height and distance
// keep the road, walking apron and low wet meadow untouched.
export function alpineSlopeCover(x,y,z,ny,ridge=false){
 if(ridge||x>=940||y<35)return 0;
 return (1-smooth(760,940,x))*smooth(35,85,y)*(1-smooth(210,355,y))*
  smooth(28,75,Math.abs(x-roadX(z)))*(.65+.35*smooth(.01,.18,1-Math.max(0,ny)));
}
export function alpineRockFactor(a,b,p){
 return Math.max(.46,Math.min(1.57,1+1.66*(a-.5)+.76*(b-.5)+.26*(p-.5)));
}
// Shape shallow side valleys and eroded summit ribs in the original far
// scenery mesh. Base/outer rings and every horizontal coordinate remain
// identical; no walkable terrain, route, or collision geometry is involved.
export function sculptAlpineRidges(geometry){
 const {bands,segments,steps}=ridgeBudget,p=geometry.attributes.position;
 if(p.count!==bands*(steps+1)*segments)return false;
 for(let b=0;b<bands;b++)for(let j=1;j<steps;j++){
  const t=j/steps,fade=smooth(.12,.45,t)*(1-smooth(.87,1,t));
  for(let i=0;i<segments;i++){
   const k=b*(steps+1)*segments+j*segments+i,y=p.getY(k);
   const a=i/segments*Math.PI*2,flow=a+.024*Math.sin(t*7+a*5+b);
   const x=Math.sin(flow),z=Math.cos(flow);
   const grooved=fb(x*21+b*18,z*21+5);
   const gully=smooth(.53,.73,grooved);
   const rib=noise(x*13+6+b*17,z*13-4);
   const crest=noise(Math.sin(a)*38+b*6,Math.cos(a)*38+7);
   const exposed=smooth(100,360,y)*(1-.25*smooth(.85,1,t));
   const relief=(36*(rib-.5)-65*gully)*(1-.5*smooth(.62,.83,t))
    +74*(crest-.5)*smooth(.61,.76,t)*(1-smooth(.79,.92,t));
   p.setY(k,y+relief*fade*exposed);
  }
 }
 p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();return true;
}
export function applyAlpineRock(geometry,material,ridge=false){
 load();
 const p=geometry.attributes.position,n=geometry.attributes.normal,data=new Float32Array(p.count),slope=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ny=n.getY(i);
  data[i]=alpineRockCover(x,y,z,ny,ridge);slope[i]=alpineSlopeCover(x,y,z,ny,ridge);
 }
 geometry.setAttribute('alpineRockCover',new T.BufferAttribute(data,1));
 geometry.setAttribute('alpineSlopeCover',new T.BufferAttribute(slope,1));
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmAlpinePacked=packed;shader.uniforms.wmAlpineReady=ready;
  shader.vertexShader='attribute float alpineRockCover;\nattribute float alpineSlopeCover;\nvarying float vAlpineSlopeCover;\nvarying float vAlpineRockCover;\nvarying vec3 vAlpineRockPoint;\nvarying vec3 vAlpineRockNormal;\n'+
   shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vAlpineRockCover=alpineRockCover;vAlpineSlopeCover=alpineSlopeCover;vAlpineRockPoint=position;vAlpineRockNormal=normal;');
  shader.fragmentShader='uniform sampler2D wmAlpinePacked;\nuniform float wmAlpineReady;\nvarying float vAlpineSlopeCover;\nvarying float vAlpineRockCover;\nvarying vec3 vAlpineRockPoint;\nvarying vec3 vAlpineRockNormal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  if(wmAlpineReady>.5&&max(vAlpineRockCover,vAlpineSlopeCover)>.002){
   vec3 p=vAlpineRockPoint,n=normalize(vAlpineRockNormal);
   float bed=p.y+.077*p.z-.065*p.x+19.*sin(p.z*.009+p.x*.006)+12.*sin(p.x*.018-p.z*.010);
   float fold=25.*sin(p.x*.008+p.z*.013)+12.*sin(p.z*.028+bed*.006);
   float t=abs(n.x)/(abs(n.x)+abs(n.z)+.00001);
   vec2 uvX=vec2(p.z+fold,bed)/vec2(144.,105.);
   vec2 uvZ=vec2(p.x-fold*.75,bed)/vec2(151.,112.)+vec2(.32,.14);
   float coarse=mix(texture2D(wmAlpinePacked,uvZ).r,texture2D(wmAlpinePacked,uvX).r,t);
   float fracture=mix(texture2D(wmAlpinePacked,uvZ*2.34+vec2(.4,.18)).g,texture2D(wmAlpinePacked,uvX*2.24).g,t);
   float strata=.5+.5*sin(bed*.053+fold*.024);
   float factor=clamp(1.+1.66*(coarse-.5)+.76*(fracture-.5)+.26*(strata-.5),.46,1.57);
   float rock=clamp(vAlpineRockCover,0.,1.);
   float slope=clamp(vAlpineSlopeCover,0.,1.);
   // Broad weathered ground at 40–100 m scales: spatial patches, not noisy
   // pixel-wise tint. Steeper exposed strips read as thinner dry turf.
   vec2 terrainUv=vec2(p.x*.88+p.z*.48,p.z*.88-p.x*.48)+vec2(fold*.45,-fold*.31);
   float turf=texture2D(wmAlpinePacked,terrainUv/72.).r;
   float runoff=texture2D(wmAlpinePacked,terrainUv/33.+vec2(.36,.25)).g;
   float mottle=clamp(1.+1.5*(turf-.5)+.63*(runoff-.5),.56,1.50);
   float thin=smoothstep(.52,.77,coarse*.66+runoff*.34)*smoothstep(.025,.25,1.-n.y);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.206,.193,.141),slope*thin*.54);
   diffuseColor.rgb*=mix(1.,mottle,slope*.91);
   vec3 scree=mix(vec3(.243,.226,.193),vec3(.186,.187,.171),smoothstep(.35,.65,fracture));
   diffuseColor.rgb=mix(diffuseColor.rgb,scree,rock*.29);
   diffuseColor.rgb*=mix(1.,factor,rock*.97);
  }`);
 };
 material.customProgramCacheKey=()=>key+':alpine-rock-detail-v2:'+Number(ridge);
 material.needsUpdate=true;
 return data;
}
