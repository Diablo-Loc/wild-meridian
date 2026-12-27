// CPU-only witness: run the application's original placement up to maturePass,
// then refine the same terrain cells drawn in the pass. No fake camera pixel evidence.
import assert from 'node:assert/strict';import {register} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const src=readFileSync('dist/landscape.mjs','utf8'),i=src.indexOf(' const westField=westernWoodland&&');
assert.ok(i>0&&src.indexOf(' const westField=westernWoodland&&',i+1)<0);
const seedEnd=src.indexOf(' const descentPlan=matureFirModule?'),fieldBegin=src.indexOf(' const passField=passBiome&&');assert.ok(seedEnd>0&&fieldBegin>seedEnd);
const script=src.slice(0,seedEnd)+src.slice(fieldBegin,i)+'return {passField,ground,groundSurface};}\n';
const loader='export async function load(u,c,next){if(u.endsWith("landscape.mjs?floor-proof"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(script)+'};return next(u,c);}';
register('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;
// Ignore promises from unrelated scene-resource decodes; this process intentionally never creates a render context.
process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?floor-proof');

const {refinePass}=await import('../dist/pass-ground-realism.mjs'),T=await import('../dist/vendor/three.module.min.js');

// Observable coverage potential on the REAL patch. This omits occlusion by
// trees/grass/rocks; numbers are a projected substrate estimate, NOT game frames.
const {passField,ground,groundSurface}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}}),patch=refinePass(ground);
const {roadX,WATER,smooth}=await import('../dist/world.mjs'),{roadSection}=await import('../dist/pass-ground-realism.mjs'),{exposure}=await import('../dist/verge-ecotone.mjs');
const sample=(x,z)=>{const r=roadSection(x,z);return r.ad<=r.edge?r.height:patch.at(x,z)??groundSurface(x,z);};
const field=(x,z)=>{const [X,Z,W,H]=passField.bounds,u=x-X-.5,v=z-Z-.5;if(u<0||v<0||u>W-2||v>H-2)return [0,0,0,1];const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,m=passField.map,f=[];
 for(let k=0;k<4;k++)f[k]=((1-b)*((1-a)*m[(j*W+i)*4+k]+a*m[(j*W+i+1)*4+k])+b*((1-a)*m[((j+1)*W+i)*4+k]+a*m[((j+1)*W+i+1)*4+k]))/255;return f;};
const names={'249':[-609.1,635,249,-.72],'293':[-609.1,635,293,-.23],'311':[-609.1,635,311,-.10],'114':[-606,635,114,.032]},width=160,height=90,report={};
for(const [name,[x,z,yaw,pitch]] of Object.entries(names)){
 const pos=new T.Vector3(x,sample(x,z)+1.76,z),cam=new T.PerspectiveCamera(67,16/9,.12,180),angle=yaw*Math.PI/180;
 cam.position.copy(pos);cam.lookAt(x+100*Math.sin(angle)*Math.cos(pitch),pos.y+100*Math.sin(pitch),z-100*Math.cos(angle)*Math.cos(pitch));cam.updateMatrixWorld();
 let hits=0,eligible=0,full=0,transition=0,avgW=0,oldReads=0,newReads=0,road=0;
 for(let py=0;py<height;py++)for(let px=0;px<width;px++){const ray=new T.Vector3((px+.5)*2/width-1,1-(py+.5)*2/height,.5).unproject(cam).sub(pos).normalize();
  let hit=null;for(let t=.2;t<=40;t+=.4){const xx=pos.x+ray.x*t,zz=pos.z+ray.z*t,yy=pos.y+ray.y*t;if(yy>sample(xx,zz))continue;
   let lo=Math.max(0,t-.4),hi=t;for(let k=0;k<7;k++){const mid=(lo+hi)/2;if(pos.y+ray.y*mid>sample(pos.x+ray.x*mid,pos.z+ray.z*mid))lo=mid;else hi=mid;}hit=[pos.x+ray.x*hi,pos.z+ray.z*hi,hi];break;}
  if(!hit)continue;hits++;const [X,Z,t]=hit,d=roadX(Z)-X,ff=field(X,Z),coverage=smooth(.01,.60,ff[0]),g=.54+(ff[1]-.54)*coverage,c=.48+(ff[2]-.48)*coverage;
  const rag=.28*Math.sin(Z*.91)+.16*Math.sin(Z*2.47),wide=smooth(6.52+rag,7.55+rag+.21*Math.sin(Z*1.15+X*.42),d);
  const w=exposure(d,Z,c,g,1-ff[3]);if(roadSection(X,Z).ad<=5.55){road++;assert.equal(w*wide,0);}
  if(wide<=.001)continue;
  oldReads+=4;
  const eyeD=Math.hypot(pos.x-X,pos.z-Z);
  const priorRoot=smooth(6.9,15.5,d),rootsNeeded=w<=.001||priorRoot>.029*w;
  newReads+=(w<.999?(rootsNeeded?4:2):0)+(w>.001?2:0)+(eyeD<5&&w>.70?1:0);
  if(w*wide>.05){eligible++;avgW+=w*wide;if(w>.999)full++;else transition++;}
 }
 report[name]={samplePixels:width*height,terrainHitsWithin40m:hits,roadSamples:road,weightedCoveragePixels:eligible,full:full,transition,avgMask:eligible?avgW/eligible:0,oldTerrainScanReads:oldReads,newTerrainScanReads:newReads,relativeReadDelta:oldReads?newReads/oldReads-1:0};
}
assert.ok(report['249'].weightedCoveragePixels>width*height*.05);assert.equal(report['114'].weightedCoveragePixels,0);
for(const n of ['249','293','311'])assert.ok(report[n].relativeReadDelta<0,'upper-bound per-footprint texture code should not increase');
console.log(JSON.stringify(report,null,2));process.exit(0);
