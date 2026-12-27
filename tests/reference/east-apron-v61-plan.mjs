// Independent pinned v61 planner oracle. Source: f996cb395cf66129f14bed643283dcc9e1c41c28:dist/east-pass-apron.mjs
// Original complete module SHA256: 2fb3de60d026f42913534d1c74e42c09b4f6cb719fbd01ad8cdba238df4363a4.
// Original contiguous body from eastApronBounds through planEastApron, verbatim.
// Only the unused renderer imports are omitted and the world import path relocated.
// Keep this immutable. It must not depend on candidate placement code.
import {roadX,WATER,fb,smooth,seedRand,stops} from '../../dist/world.mjs';

export const eastApronBounds=Object.freeze([-720,480,475,365]),W=228,H=176;
const TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),fade=(a,b,x)=>1-smooth(a,b,x);
const mix=(a,b,x)=>a+(b-a)*x;
export function eastApronZone(x,z,y,slope=0){
 const d=x-roadX(z);
 return smooth(9.6,18,d)*fade(230,282,d)*smooth(495,530,z)*fade(792,824,z)*
   smooth(WATER+2.5,WATER+7,y)*fade(.62,1.12,slope);
}
// Keep the central lake overlook open, including crown width at its edge.
export function lakeViewClear(x,z,r=0){
 const dx=x-(roadX(stops[0].z)-2),dz=stops[0].z-z,d=Math.hypot(dx,dz);
 const a=Math.atan2(dx,dz)*180/Math.PI,margin=Math.asin(Math.min(.99,r/Math.max(.1,d)))*180/Math.PI;
 return a+margin<33||a-margin>69;
}
function index(roots=[],rocks=[]){
 const unit=12,bins=new Map(),get=(i,j)=>bins.get(i+':'+j)??[],put=(x,z,r,c=0)=>{
  const k=Math.floor(x/unit)+':'+Math.floor(z/unit);
  if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,r,c]);};
 for(const [x,,z,w] of roots)put(x,z,Math.max(.8,w*.105),Math.max(3,w*.30));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(.25,w*.84),-1);
 function nearby(x,z,r,fn){
  const i=Math.floor(x/unit),j=Math.floor(z/unit),n=Math.ceil((r+13)/unit);
  for(let b=-n;b<=n;b++)for(let a=-n;a<=n;a++)for(const p of get(i+a,j+b))fn(p,Math.hypot(x-p[0],z-p[1]));
 }
 return {put,clear(x,z,r){let ok=true;nearby(x,z,r,(p,d)=>{if(d<p[2]+r)ok=false;});return ok;},
  habitat(x,z){let crown=0,stone=0;nearby(x,z,12,(p,d)=>{
   if(p[3]>0)crown=1-(1-crown)*(1-.86*fade(.23,1,d/p[3]));
   else stone=Math.max(stone,fade(.7,2.1,d/p[2]));
  });return [crown,stone];}};
}
const slopeAt=(ground,x,z)=>Math.hypot(ground(x+2,z)-ground(x-2,z),ground(x,z+2)-ground(x,z-2))/4;
export function eastApronHabitat(x,z,y,slope,crown=0,stone=0){
 const zone=eastApronZone(x,z,y,slope);
 const coarse=fb(x*.105+8,z*.124-17),fine=fb(x*.36-15,z*.31+8);
 const turf=smooth(.25,.66,.60*coarse+.40*fine)*(1-.65*crown)*(1-.47*stone);
 const mineral=clamp(.69*smooth(.46,.86,slope)+.46*stone+.27*smooth(.59,.80,1-coarse)*(1-crown));
 return [zone,turf,mineral,crown];
}
export function planEastApron(ground,roots=[],rocks=[]){
 const rnd=seedRand(759313),occupied=index(roots,rocks),trees=[],herbs=[];
 // Broad uneven clumps on the near shoulder and south/east slopes, not a
 // uniformly spattered forest. The gap points toward the real lake.
 const stands=[[64,641,28,35,17],[37,706,21,25,10],[110,717,35,36,12],[177,758,40,28,10],[195,588,42,35,11],[80,558,27,23,8],[243,696,30,32,9]];
 for(const [offset,zc,rx,rz,limit] of stands){
  let n=0;
  for(let k=0;k<400&&n<limit&&trees.length<72;k++){
   const a=rnd()*TAU,r=Math.sqrt(rnd()),z=zc+Math.sin(a)*rz*r,d=offset+Math.cos(a)*rx*r,x=roadX(z)+d;
   const y=ground(x,z),s=slopeAt(ground,x,z),mature=rnd()<.65,age=rnd();
   const h=mature?11.0+9.5*age:2.35+4.7*age,w=h*(1.13+.27*rnd()),rad=Math.max(1.45,w*.15);
   if(!Number.isFinite(y+s)||y<WATER+4||s>.66||d<24+rad||eastApronZone(x,z,y,s)<.60||!lakeViewClear(x,z,w*.30)||!occupied.clear(x,z,rad))continue;
   occupied.put(x,z,rad,w*.32);trees.push([x,y-.025,z,w,rnd()*TAU,h,.86+.17*rnd()]);n++;
  }
 }
 // Denser meadow at the actual near road margin and softer vegetation in
 // the tree-clump fingers; compact heaths deliberately retain bare soil.
 const candidates=[],counts={grass:0,weed:0,fern:0};
 function offer(x,z,group){
  const near=group===0;
  const y=ground(x,z),s=slopeAt(ground,x,z),d=x-roadX(z),[crown,stone]=occupied.habitat(x,z);
  const [zone,turf,mineral]=eastApronHabitat(x,z,y,s,crown,stone);
  if(!Number.isFinite(y+s)||y<WATER+2.7||d<9.4||s>.72||zone<(near?.02:.44)||!occupied.clear(x,z,.49))return;
  const colony=smooth(.31,.64,fb(x*.31+31,z*.27-9)),chance=clamp((near?.15:.10)+.40*turf+.60*colony-.48*mineral);
  if(rnd()>chance)return;
  const wet=smooth(.36,.76,fb(x*.18+6,z*.13-19))*.62+.38*crown,sp=rnd();
  const kind=wet>.48&&sp<.19?'fern':sp<.30?'weed':'grass';
  // Camera-near photographed clumps have real blade/leaf scale, not a
  // sprinkling of tiny dark dots at fifty metres.
  const scale=(kind==='fern'?1.55:kind==='weed'?1.4:1.72)*(.80+.76*rnd())*(near?1.12:.95),sy=scale*(.76+.43*rnd());
  if(!occupied.clear(x,z,scale*(kind==='fern'?.36:kind==='weed'?.27:.26)))return;
  candidates.push([group,rnd(),kind,[x,y-.024,z,scale,rnd()*TAU,sy,.82+.20*rnd()]]);
 }
 // Three distinct habitat scales. Concentrate real grass/fern patches
 // mostly within walking distance of the initial overlook; far vegetation
 // uses the actual photographed terrain instead of tiny scattered sprites.
 for(let z=552;z<730;z+=1.15)for(let d=9.7;d<29;d+=1.25){
  const Z=z+rnd()*1.15;offer(roadX(Z)+d+rnd()*1.25,Z,0);
 }
 for(let z=525;z<790;z+=2.5)for(let d=29;d<91;d+=2.5){
  const Z=z+rnd()*2.5;offer(roadX(Z)+d+rnd()*2.5,Z,1);
 }
 for(let z=520;z<814;z+=5.5)for(let d=91;d<265;d+=5.5){
  const Z=z+rnd()*5.5;offer(roadX(Z)+d+rnd()*5.5,Z,2);
 }
 let fringe=0,mid=0,far=0;
 for(const [group,,kind,row] of candidates.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
  if(group===0&&fringe>=620||group===1&&mid>=415||group===2&&far>=225)continue;
  if(herbs.length>=1260||counts[kind]>={grass:970,weed:180,fern:110}[kind])continue;
  herbs.push([kind,row]);counts[kind]++;if(!group)fringe++;else if(group===1)mid++;else far++;
 }
 return {trees,herbs,fringe};
}
