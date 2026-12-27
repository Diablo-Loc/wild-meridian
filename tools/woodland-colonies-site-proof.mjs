// CPU-only witness: run the application's original physical placement up to maturePass,
// then refine the same terrain cells drawn in the pass. No fake camera pixel evidence.
import assert from 'node:assert/strict';import {register} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const src=readFileSync('dist/landscape.mjs','utf8'),i=src.indexOf(' const descentPlan=matureFirModule?');
assert.ok(i>0&&src.indexOf(' const descentPlan=matureFirModule?',i+1)<0);
const script=src.slice(0,i)+'return {trees,rocks:[...rocks,...priorLedges],shrubs:priorShrub,ground,groundSurface};}\n';
const loader='export async function load(u,c,next){if(u.endsWith("landscape.mjs?colony-proof"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(script)+'};return next(u,c);}';
register('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;
// Ignore promises from unrelated scene-resource decodes; this process intentionally never creates a render context.
process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?colony-proof');

const {refinePass}=await import('../dist/pass-ground-realism.mjs'),T=await import('../dist/vendor/three.module.min.js');
const {trees,rocks,shrubs,ground,groundSurface}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}}),patch=refinePass(ground),at=(x,z)=>patch.at(x,z)??groundSurface(x,z);
const {passGroundField}=await import('../dist/pass-biome.mjs'),{roadX}=await import('../dist/world.mjs'),{carpetObstacles}=await import('../dist/meadow-carpet.mjs'),{localFloraTile,selectLivingPlants,plantDetail,floraBudget}=await import('../dist/living-flora.mjs'),{understoryHabitat}=await import('../dist/humus-floor.mjs'),{rootedHabitat}=await import('../dist/woodland-botany.mjs'),art=await import('../dist/woodland-colonies.mjs'),{apronTile,apronLimits}=await import('../dist/pass-apron.mjs'),{visualCheck}=await import('../dist/visual-check.mjs');
const field=passGroundField(groundSurface,trees),clear=carpetObstacles(rocks,trees,shrubs);
const spec=JSON.parse(readFileSync('dist/media/woodland-colonies/provenance.json')).morphology,spp=['grass0','grass1','grass2','weed0','weed1','fern0','fern1','grass3'];
const coord=(m,x,z)=>[m.elements[0]*x+m.elements[8]*z+m.elements[12],m.elements[1]*x+m.elements[9]*z+m.elements[13],m.elements[2]*x+m.elements[10]*z+m.elements[14]];
const q=new T.Quaternion(),m=new T.Matrix4(),up=new T.Vector3(0,1,0),p=new T.Vector3(),s=new T.Vector3();
const views=[...['pass-ground-feedback','pass-293','pass-feedback'].map(v=>{const a=visualCheck('?view='+v);return [v,a.x,a.z]}),['walk-8',roadX(630)-11,630],['walk-21',roadX(625)-25,625]];
const evidence=[];
for(const [pose,x,z] of views){
 const before=[],after=[],outside=[];for(const [cache,active] of [[before,false],[after,true]]){
  const hab=(t,g,c,clear,d,dx,dz)=>{const row=rootedHabitat(understoryHabitat(t,g,c,clear,d),g,c,clear,d);return active?art.habitat(row,clear,d,dx,dz):row;};
  for(let j=Math.floor((z-18)/6);j<=Math.floor((z+18)/6);j++)for(let i=Math.floor((x-18)/6);i<=Math.floor((x+18)/6);i++)cache.push(...localFloraTile(i,j,at,field,clear,hab,active?art:null));
 }
 const old=selectLivingPlants(before,x,z),next=selectLivingPlants(after,x,z);
 const signature=t=>[t[0],t[1],t[2],t[7]].join(':');const avail=new Set(before.map(signature));assert.ok(after.every(t=>avail.has(signature(t))),'no new root centres/species');
 const query=(r,old)=>spp.map((name,i)=>{const arr=r.filter(t=>t[7]===i),f=spec[name];return [arr.length,arr.filter(t=>plantDetail(t,x,z)).length, f?r.reduce((n,t)=>n+(t[7]===i&&(t[7]!==7||Math.hypot(t[0]-x,t[2]-z)<5.75)&&plantDetail(t,x,z)?(old?f.old_near_triangles:f.near_triangles):0),0):0];});
 const errors=[],low=[],tall=[],variants=new Set();let solid=0,road=0,updated=0;
 for(const t of next){
  const f=spec[spp[t[7]]];if(!f)continue;
  const rad=art.radius[t[7]]*t[3];if(!clear.disk(t[0],t[2],rad))solid++;if(Math.min(roadX(t[2]),roadX(t[2]-rad),roadX(t[2]+rad))-t[0]-rad<6.67)road++;
  const mtx=art.seat(m.compose(p.set(t[0],t[1],t[2]),q.setFromAxisAngle(up,t[4]),s.set(t[3],t[5],t[3])),t,at);
  for(const [a,b] of f.cohort_roots){const [X,Y,Z]=coord(mtx,a,b);errors.push(Y-at(X,Z));}
  updated++;const h=f.extent_m[1]*t[5],b=art.bedAt(t[0],t[2]);if(b<.2)low.push(h);if(b>.8)tall.push(h);variants.add(Math.floor(t[4]/(Math.PI*.25)));
 }
 const middle={old:{leaf:[],fern:[]},new:{leaf:[],fern:[]}};
 for(const [label,c] of [['old',null],['new',art]]){
  for(let j=Math.floor((z-34)/8);j<=Math.floor((z+34)/8);j++)for(let i=Math.floor((x-34)/8);i<=Math.floor((x+34)/8);i++){const rows=apronTile(i,j,groundSurface,field,clear,c,c?at:null);for(const k of ['leaf','fern'])for(const t of rows[k]){const d=Math.hypot(t[0]-x,t[2]-z);if(d<34)middle[label][k].push([d,t]);}}
  for(const k of ['leaf','fern'])middle[label][k]=middle[label][k].sort((a,b)=>a[0]-b[0]).slice(0,apronLimits[k]).filter(([d])=>d>11).map(a=>a[1]);
 }
 const median=a=>a.length?a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)]:null;
 errors.sort((a,b)=>a-b);assert.equal(solid+road,0);assert.ok(errors.at(-1)<=.0001,'no floating secondary roots on drawn TIN');assert.ok(updated>15&&variants.size>=5);assert.ok(next.length<=old.length+10);
 const era={};for(const label of ['old','new']){const leaves=middle[label].leaf;era[label]={leafRoots:leaves.length,fernRoots:middle[label].fern.length,leaf_h_med_m:median(leaves.map(a=>a[5]*1.82*(label==='old'?.308:spec.weed0.extent_m[1]))),leaf_diameter_med_m:median(leaves.map(a=>a[3]*2.05*(label==='old'?.217:Math.max(spec.weed0.extent_m[0],spec.weed0.extent_m[2]))))};}
 const o=query(old,true),n=query(next,false),nearOld=o.reduce((a,b)=>a+b[2],0),nearNew=n.reduce((a,b)=>a+b[2],0);
 const row={pose,x,z,baselineRoots:old.length,candidateRoots:next.length,rootCentresAvailable:[before.length,after.length],editedLocalRoots:updated,siteChecks:errors.length,soilMaxAbove:errors.at(-1),soilMaxBuried:errors[0],soilMedian:median(errors),soilP95:errors[Math.floor(errors.length*.95)],roadIntrusions:road,solidIntrusions:solid,orientationOctants:variants.size,localLowBedHeight:median(low),localHighBedHeight:median(tall),medium:era,highSourceTriangles:[nearOld,nearNew]};assert.ok(nearNew<=nearOld,'matched submission budget');evidence.push(row);
}
console.log(JSON.stringify(evidence,null,2));if(process.env.WM_COLONY_SITE_JSON)writeFileSync(process.env.WM_COLONY_SITE_JSON,JSON.stringify(evidence,null,2));process.exit(0);
