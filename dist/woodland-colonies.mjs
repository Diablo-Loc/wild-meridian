// Optional western Đèo Gió only. One root slot hosts multiple spatially
// distinct ramets, using the existing grass/fern/shrub samplers and batches.
import * as T from './vendor/three.module.min.js';
import {decodeLivingPlant} from './living-flora.mjs';
import {roadX,smooth} from './world.mjs';
const src=new URL('./media/woodland-colonies/',import.meta.url),names=['weed0','weed1','grass3','weed0-middle','weed1-middle','grass3-middle'],limits=[192,164,360,8,8,8];
export const radius=Object.freeze({3:.325,4:.246,5:.405,6:.406,7:.444});
export async function loadColonies(pack,{fetchFn=globalThis.fetch,loadTexture=u=>new T.TextureLoader().loadAsync(u.href)}={}){
 if(!pack)return null;
 const photo=file=>new Promise((res,rej)=>{let expired=false;const timer=setTimeout(()=>{expired=true;rej(Error('Unfinished colony atlas'));},15000);
  Promise.resolve().then(()=>loadTexture(new URL(file,src))).then(t=>{clearTimeout(timer);if(expired)t.dispose();else res(t);},e=>{clearTimeout(timer);rej(e);});});
 const data=await Promise.allSettled([...names.map((s,i)=>Promise.resolve().then(()=>fetchFn(new URL(s+'.bin',src),{mode:'same-origin',signal:AbortSignal.timeout(15000)})).then(r=>{if(!r.ok)throw Error('Missing colony geometry');return r.arrayBuffer()}).then(b=>decodeLivingPlant(b,limits[i]))),...['clumps.webp','beds-color.webp','beds-normal.webp'].map(photo)]);
 if(data.some(v=>v.status!=='fulfilled')){for(const v of data)if(v.status==='fulfilled')v.value.dispose();return pack;}
 const [a,b,c,d,e,f,tex,map,normal]=data.map(r=>r.value);tex.colorSpace=map.colorSpace=T.SRGBColorSpace;tex.anisotropy=normal.anisotropy=2;map.anisotropy=4;
 return {...pack,map,normal,weed:[a,b],mixed:c,middle:[d,e],mixedMid:f,clumps:tex,colonies:true};
}
// Return to old pack as a unit if ANY material/mesh fails. The established
// east meadow and its culling/atlas never opt into these new western beds.
const cached=new WeakMap();
export function prepare(pack){if(!pack)return null;if(!cached.has(pack))cached.set(pack,loadColonies(pack).catch(()=>pack));return cached.get(pack);}
const TAU=2*Math.PI;
export function bedAt(x,z){
 // Rounded moist hollows linked along the contours. Quiet patches between
 // them retain short growth and open duff; no rows, per-frame randomization
 // or jittered terrain. Bounded to the real roadside grove.
 const skew=.6*Math.sin(.19*z+.035*x);
 const contour=.067*x+.128*z+skew;
 const wet=.50+.26*Math.sin(contour)+.14*Math.sin(.293*x-.091*z+1.2)+.10*Math.cos(.87*z+.39*x);
 return smooth(.26,.68,wet);
}
const safe=(clear,x,z,r)=>clear.disk?clear.disk(x,z,r):Array.from({length:8},(_,i)=>i*Math.PI/4).every(a=>clear(x+r*Math.cos(a),z+r*Math.sin(a)));
export function habitat(t,clear,d,gx,gz,apron=false){
 const [x,,z]=t,k=t[7];if(!radius[k])return t;
 if(!apron){t[11]=t[3];t[12]=t[5];}
 const bed=bedAt(x,z),mix=.13+.79*bed;
 // Old placement reused yaw as a species selector. Break the resulting
 // geometric alignment, using a world-fixed hash without moving a single root.
 const ix=Math.floor(x*9.13),iz=Math.floor(z*8.57),hash=(Math.imul(ix,73856093)^Math.imul(iz,19349663))>>>0;
 const rnd=((Math.imul(hash^hash>>>16,0x45d9f3b)>>>0)%8191)/8191;
 let w,h;
 if(apron){ // Actual mesh conversion factors from installField('leaf'/'fern').
  const shrub=k===3;w=shrub?(.52+.45*mix+.18*rnd):(.77+.81*mix+.28*rnd);
  h=shrub?(.56+.78*mix+.28*rnd):(.72+.98*mix+.31*rnd);
 }else{
  const fern=k===5||k===6;
  w=t[3]*(fern?.80+.34*mix:.87+.27*mix);h=t[5]*(fern?.74+.55*mix:.76+.39*mix);
 }
 let r=radius[k]*w*(apron?(k===3?2.05:1.19):1);
 // Account for lateral curvature of the actual road, not just x clearance.
 for(let i=0;i<4;i++){
  const verge=Math.min(roadX(z)-x,roadX(z+r)-x,roadX(z-r)-x)-r>6.67;
  if(verge&&safe(clear,x,z,r)){t[3]=w;t[5]=h;t[4]=(TAU*rnd+.34*bed)%TAU;t[8]=gx;t[9]=gz;return t;}
  w*=.65;h*=.88;r*=.65;
 }
 // The root is valid but its foliage would enter a solid exclusion or road.
 // Retain slot bookkeeping; do not submit the intersecting geometry.
 t[3]=0;t[5]=0;t[8]=gx;t[9]=gz;return t;
}
// Affine ground tangent for each root: skirts and secondary ramets follow
// the terrain gradient; main stems remain vertical. No per-vertex shader or
// per-frame sampling. The columns are world x/z after per-root rotation.
const ramets={
 3:[[-.075,.025],[.035,-.038],[.064,.057]],
 4:[[.045,.06],[-.081,-.058],[-.115,.035],[.1,-.045]],
 7:[[-.095,.035],[.126,.018],[.062,-.098],[.048,-.09],[.14,.11]]
};
export function seat(matrix,t,sample=null,sourceScale=1){
 if(t[8]===undefined)return matrix;
 const a=matrix.elements;a[1]=a[0]*t[8]+a[2]*t[9];a[9]=a[8]*t[8]+a[10]*t[9];
 // On a TIN edge a tangent plane through one root may clear the adjacent
 // triangle by centimetres. Test the actual distinct photographed ramets at
 // their standing coordinates once per cached root; seat on the lowest
 // supporting facet, not a guessed flat floor or a camera-space overlay.
 if(sample&&ramets[t[7]]){
  if(t[10]===undefined){let over=0;for(const pair of ramets[t[7]]){
   const x=pair[0]*sourceScale,z=pair[1]*sourceScale;
   const X=a[12]+a[0]*x+a[8]*z,Y=a[13]+a[1]*x+a[9]*z,Z=a[14]+a[2]*x+a[10]*z;
   const h=sample(X,Z);if(Number.isFinite(h))over=Math.max(over,Y-h+.002);
  }t[10]=over;}
  a[13]-=t[10];
 }return matrix;
}
// Camera-independent conservative cutout area, integrated over the four
// actual 8-face near-middle projection quads. Vertical term = sum of
// horizontal-area-normal magnitude; horizontal term = sum of |normal.y|.
// Measured AFTER installField's per-kind source-scale. Test recomputes from
// the tracked binaries. Do not claim this is a measured frame time.
const cutouts={leaf:[[.733439,.164532],[1.609863,.627792]],fern:[[1.027429,.382098],[1.027429,.382098]]};
export function projectedArea(k,w,h,next){const [v,n]=cutouts[k][+next];return v*w*h+n*w*w;}
const cover={leaf:[[.0850829,.0483314],[.3231215,.1662668]],fern:[[.2012239,.0559415],[.2012239,.0559415]]};
export function alphaArea(k,w,h,next){const [v,n]=cover[k][+next];return v*w*h+n*w*w;}
export function selectApronBed(rows,k){
 const heap=[];let budget=0,alphaBudget=0;
 for(const t of rows){budget+=t[11];alphaBudget+=t[12]*1.25;if(!t[3])continue;
  let key=Math.imul(Math.floor(t[0]*21),19349663)^Math.imul(Math.floor(t[2]*21),73856093);key=Math.imul(key^key>>>13,0x27d4eb2d)>>>0;
  // Cohesive stems occupy hollows; dry and transitional roots survive less
  // often. One pooled medium-size donor budget, not another scatter layer.
  heap.push([.50*bedAt(t[0],t[2])+.50*key/4294967296,t]);
 }
 heap.sort((a,b)=>b[0]-a[0]);let spend=0,alphaSpend=0;const out=[];
 for(const [,t] of heap){
  let w=t[3],h=t[5],cost=projectedArea(k,w,h,true);
  let alpha=alphaArea(k,w,h,true);if(cost+spend>budget||alpha+alphaSpend>alphaBudget){if(out.length||!budget||!alphaBudget)continue;const f=Math.min(1,Math.sqrt(budget/cost),Math.sqrt(alphaBudget/alpha));if(f<.53)continue;w*=f;h*=f;t[3]=w;t[5]=h;cost=projectedArea(k,w,h,true);alpha=alphaArea(k,w,h,true);}
  spend+=cost;alphaSpend+=alpha;out.push(t);
 }return out;
}

// Hard ecology budgets for local 3D stems AND their projected far LOD.
// Compare the same roots' old true triangle / photo-alpha area to the new
// coherent bed before renderer culling. Both surfaces must fit; never buy
// opaque leaf growth with a disproportionate transparent footprint.
const sourceCosts={"3":[[[0.0251155,0.030567],[0.0113773,0.0161516],[0.1965797,0.039151],[0.022835,0.0115067]],[[0.0834917,0.1039351],[0.0474397,0.0620274],[0.4314829,0.1493854],[0.0876653,0.0399139]]],"4":[[[0.017502,0.0270346],[0.008016,0.013357],[0.1587425,0.0348943],[0.0173295,0.0093451]],[[0.0492903,0.0681257],[0.0330595,0.0433632],[0.253959,0.0880075],[0.0569448,0.0230676]]],"7":[[[0.130224,0.1275943],[0.0512285,0.0560801],[0.4450572,0.1887533],[0.0933168,0.032265]],[[0.2672292,0.2505808],[0.1291749,0.1369967],[0.8863611,0.2789341],[0.2048172,0.0799538]]]};
export function livingCosts(k,w,h,next){
 return sourceCosts[k][+next].map(([v,n])=>v*w*h+n*w*w);
}
export function selectLocalBed(rows){
 const kept=new Set(),by=[[],[],[]],keys=[3,4,7];
 for(const t of rows){const i=keys.indexOf(t[7]);if(i<0)kept.add(t);else by[i].push(t);}
 for(let i=0;i<by.length;i++){
  const rank=[],budget=[0,0,0,0],spend=[0,0,0,0];
  for(const t of by[i]){
   const old=livingCosts(keys[i],t[11],t[12],false);old.forEach((v,j)=>budget[j]+=v*(j%2?1.25:1.00));
   let n=Math.imul(Math.floor(t[0]*15),0x3ab79)^Math.imul(Math.floor(t[2]*13),0x178bad);n=Math.imul(n^n>>>14,0x27d4eb2d)>>>0;
   rank.push([.43*bedAt(t[0],t[2])+.57*n/4294967296,t]);
  }
  rank.sort((a,b)=>b[0]-a[0]);let count=0;
  for(const [,t] of rank){
   const cost=livingCosts(keys[i],t[3],t[5],true),f=Math.min(1,...cost.map((v,j)=>Math.sqrt(Math.max(0,budget[j]-spend[j])/Math.max(1e-8,v))));
   if(f<1&&(count||f<.50))continue;
   if(f<1){t[3]*=f;t[5]*=f;}
   cost.forEach((v,j)=>spend[j]+=f*f*v);kept.add(t);count++;
  }
 }
 return rows.filter(t=>kept.has(t));
}
