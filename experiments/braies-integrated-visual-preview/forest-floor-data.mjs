// A plausible alpine woodland ecotone, constrained by the actual inner
// survey. These organic patches/understory roots are authored proxies, NOT
// a species census or a reconstruction of the 2006 ortho's ground colour.
export const FLOOR_FIELD_SIZE=384;
export const floorBudget=Object.freeze({nearRadius:12.5,midRadius:46,updateStep:2.25,nearTriangles:42000,midInstances:2600,mossTriangles:18000,mossCell:25,mossRadius:32,mossDraws:9,relicTriangles:15500,stoneRadius:17,stoneInstances:36});
const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function hash(x,z,s=0){let n=(Math.imul(x|0,0x1f123bb5)^Math.imul(z|0,0x5f356495)^Math.imul(s|0,0x2c9277b5))>>>0;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;}
function noise(x,z,s){const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);
 return lerp(lerp(hash(i,j,s),hash(i+1,j,s),u),lerp(hash(i,j+1,s),hash(i+1,j+1,s),u),v);}
export const patchNoise=(x,z,s)=>.60*noise(x,z,s)+.28*noise(x*2.07+5.7,z*2.07-7.3,s+113)+.12*noise(x*4.13-11.2,z*4.13+4.1,s+327);
export function segmentDistance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?clamp(((x-a[0])*dx+(z-a[1])*dz)/l):0;return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}
export function createFloorContext(data,placements){
 const path=placements.mask.pathXZ,buffer=placements.mask.pathBufferM,trees=placements.trees,bins=new Map(),cell=7;
 for(const t of trees){const k=Math.floor(t.x/cell)+':'+Math.floor(t.z/cell);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t);}
 function pathDist(x,z){let d=Infinity;for(let j=1;j<path.length;j++)d=Math.min(d,segmentDistance(x,z,path[j-1],path[j]));return d;}
 function stems(x,z,fn){const ix=Math.floor(x/cell),iz=Math.floor(z/cell);for(let j=iz-1;j<=iz+1;j++)for(let i=ix-1;i<=ix+1;i++)for(const t of bins.get(i+':'+j)??[])if(fn(t)===false)return false;return true;}
 function clear(x,z,r,{tree=true,anchor=null}={}){
  if(!data.walkable(x,z,r)||pathDist(x,z)<buffer+r)return false;
  return !tree||stems(x,z,t=>t===anchor||Math.hypot(t.x-x,t.z-z)>Math.max(.13,t.collisionRadius*.77)+r*.72);
 }
 function habitat(x,z){
  const y=data.sampleTerrain(x,z),s=data.slopeAt(x,z);if(y===null||s===null||data.lakeContains(x,z))return {moss:0,duff:0,rock:1,ao:1,plant:0,wet:0,canopy:0,patch:0,slope:1.3};
  const d=data.distanceToLake(x,z),pd=pathDist(x,z),trail=smooth(buffer-.35,buffer+2.6,pd),canopy=smooth(2.5,17,Math.max(0,data.sampleSurface(x,z)??0));
  const broad=patchNoise(x*.105-9.2,z*.112+17,19),medium=patchNoise(x*.31+7.1,z*.28-31.8,49),fine=patchNoise(x*.75-18,z*.68+10,91);
  const wet=clamp(.23+.24*(1-smooth(7,32,d))+.20*canopy+.40*broad-.09*smooth(.35,.95,s));
  const rock=clamp(smooth(.44,1.13,s)*(.78+.18*medium)+.35*(1-smooth(4.5,9.5,d))*(1-.45*canopy));
  const fertile=smooth(.34,.68,.54*broad+.32*medium+.14*fine);
  const moss=(1-rock)*trail*.91*smooth(.43,.77,wet+.28*(medium-.5)+.13*canopy)*(.52+.48*fertile);
  const duff=(1-rock-moss)*trail*clamp(.23+.56*canopy+.29*medium);
  let contact=0;stems(x,z,t=>{const d0=Math.hypot(x-t.x,z-t.z),r=t.collisionRadius;contact=Math.max(contact,1-smooth(r*.72,r+1.18,d0));return true;});
  const ao=clamp(1-.32*contact-.08*moss);
  const plant=trail*(1-smooth(.49,.95,s))*(1-rock)*(.25+.75*fertile)*(.45+.55*canopy)*(.68+.32*wet);
  return {moss,duff,rock,ao,plant,wet,canopy,patch:fertile,slope:s};
 }
 // Actual source triangle plane at root; root geometry is rotated into it,
 // not raised by an analytic independent heightfield. Reject nonplanar
 // plant-footprint crossings instead of letting multi-root colonies float.
 function plane(x,z,r){
  const t=data.triangleAt(x,z);if(!t)return null;
  const A=data.nativePosition(t.ids[0]),B=data.nativePosition(t.ids[1]),C=data.nativePosition(t.ids[2]);
  const a=B.x-A.x,b=B.z-A.z,u=C.x-A.x,v=C.z-A.z,det=a*v-b*u;
  const gx=((B.y-A.y)*v-b*(C.y-A.y))/det,gz=(a*(C.y-A.y)-(B.y-A.y)*u)/det,y=data.sampleTerrain(x,z),l=Math.hypot(gx,1,gz);
  let error=0;for(let j=0;j<12;j++){const a=j*Math.PI/6,dx=r*Math.cos(a),dz=r*Math.sin(a),actual=data.sampleTerrain(x+dx,z+dz);
   if(actual===null)return null;error=Math.max(error,Math.abs(actual-y-gx*dx-gz*dz));}
  return {y,normal:[-gx/l,1/l,-gz/l],error,slope:Math.hypot(gx,gz)};
 }
 return {pathDist,buffer,trees,clear,stems,habitat,plane};
}
export function makeHabitatField(data,context,size=FLOOR_FIELD_SIZE){
 const E=data.survey.nativeExtent,b=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=-E+2*E*(i+.5)/size,z=-E+2*E*(j+.5)/size,h=context.habitat(x,z),k=4*(j*size+i);
  let m=Math.round(clamp(h.moss)*255),d=Math.round(clamp(h.duff)*255),r=Math.round(clamp(h.rock)*255);
  // Preserve convex weight budget after u8 packing.
  if(m+d+r>255)d=Math.max(0,255-m-r);
  b.set([m,d,r,Math.round(clamp(h.ao)*255)],k);
 }return b;
}
export const PLANT_KINDS=['grass0','grass1','fern0','fern1','weed0','weed1','moss-bed'];
export function planUnderstory(data,ctx,bounds,ray){
 const E=data.survey.nativeExtent,plants=[],moss=[],relics=[];
 // True botanical patch succession: irregular fertile colony nuclei and
 // neighboring independent actual source plant roots, not a sparse grid of
 // identical single tufts. Preserve individual physical fern/grass sizes.
 const step=1.72,occupied=new Map(),occCell=.45,key=(x,z)=>Math.floor(x/occCell)+':'+Math.floor(z/occCell);
 function freeRoot(x,z){const ix=Math.floor(x/occCell),iz=Math.floor(z/occCell);for(let j=iz-1;j<=iz+1;j++)for(let i=ix-1;i<=ix+1;i++)for(const p of occupied.get(i+':'+j)??[])if(Math.hypot(p[0]-x,p[1]-z)<.165)return false;return true;}
 for(let j=Math.floor(-E/step);j<E/step;j++)for(let i=Math.floor(-E/step);i<E/step;i++){
  const r=n=>hash(i,j,901+n),cx=(i+.12+.76*r(1))*step,cz=(j+.12+.76*r(2))*step;
  if(!ctx.clear(cx,cz,.19,{tree:false}))continue;
  const center=ctx.habitat(cx,cz),chance=.74*Math.pow(center.plant,.61);
  if(r(3)>chance||(center.patch<.07&&r(4)>.34))continue;
  const count=3+Math.floor(3*r(5)),angle=r(6)*Math.PI*2;
  for(let u=0;u<count;u++){
   const v=n=>r(29+u*27+n),a=angle+u*2.399963229+(v(1)-.5)*.56,d=u?(.24+.48*v(2)):0,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;
   if(!ctx.clear(x,z,.12,{tree:false})||!freeRoot(x,z))continue;
   const h=ctx.habitat(x,z);if(h.plant<.065||h.rock>.70)continue;
   const f=h.wet>.52&&h.patch>.19&&v(3)<(u===0?.32:.17),bed=!f&&h.moss>.31&&v(4)<(u===0?.44:.12),leaf=!f&&!bed&&v(5)<(u===0?.48:.25);
   const k=f?2+Math.floor(2*v(6)):bed?6:leaf?4+Math.floor(2*v(6)):Math.floor(2*v(6)),b=bounds[k];
   const height=f?.40+.38*v(7):bed?.25+.23*v(7):leaf?.22+.25*v(7):.18+.27*v(7);
   const sy=height/b.height,maxRadius=f?.68:bed?.64:leaf?.52:.245,sx=Math.min(maxRadius/b.radius,sy*(.89+.25*v(8))),radius=b.radius*sx+.075,plane=ctx.plane(x,z,radius);
   if(!plane||plane.error>.052||plane.slope>((f||leaf) ? .57 : bed ? .71 : .81)||!ctx.clear(x,z,radius))continue;
   const y=ray(x,z);if(y===null)continue;
   plants.push({k,x,z,y:y-.018,sx,sy,a:v(9)*Math.PI*2,tint:.91+.18*v(10),normal:plane.normal,radius,fit:plane.error});
   const K=key(x,z);if(!occupied.has(K))occupied.set(K,[]);occupied.get(K).push([x,z]);
  }
 }
 // Low actual moss scan cushions, organic wet pockets not a uniform lawn.
 const ms=1.16,matBins=new Map(),matCell=1.5;
 for(let j=Math.floor(-E/ms);j<E/ms;j++)for(let i=Math.floor(-E/ms);i<E/ms;i++){
  const r=n=>hash(i,j,3312+n),x=(i+.07+.86*r(1))*ms,z=(j+.07+.86*r(2))*ms;
  if(!ctx.clear(x,z,.25,{tree:false}))continue;
  const h=ctx.habitat(x,z),chance=.92*smooth(.17,.52,h.moss)*(.54+.46*h.patch);
  if(r(3)>chance||h.slope>1.12)continue;
  // Actual source motif is a 1.2m colony with original .24m Moss01 stamps;
  // this scale range preserves the source plant physical dimensions.
  const radius=.43+.31*r(4),stretch=.84+.31*r(5),extent=radius*Math.max(1,stretch)+.06;
  if(!ctx.clear(x,z,extent,{tree:false})||!ctx.stems(x,z,t=>Math.hypot(t.x-x,t.z-z)>t.collisionRadius*.53))continue;
  const fit=ctx.plane(x,z,extent);if(!fit||fit.error>.052)continue;
  const ix=Math.floor(x/matCell),iz=Math.floor(z/matCell);let clear=true;
  for(let J=iz-1;J<=iz+1;J++)for(let I=ix-1;I<=ix+1;I++)for(const old of matBins.get(I+':'+J)??[])if(Math.hypot(old.x-x,old.z-z)<.79*(old.extent+extent))clear=false;
  if(!clear)continue;
  const y=ray(x,z);if(y===null)continue;
  const row={x,z,y,radius,stretch,a:r(6)*6.2831853,h:.029+.049*r(7),key:r(8),variant:Math.floor(r(9)*4),extent};
  moss.push(row);const K=ix+':'+iz;if(!matBins.has(K))matBins.set(K,[]);matBins.get(K).push(row);
 }
 // Small interstitial Moss01 colonies only in naturally wetter, already
 // fertile habitat. Physically smaller source mats occupy exposed gaps
 // between large colonies; preserve dry mineral ground, lake/path and
 // trunk reserves, with the same active geometry cap.
 const fineStep=.68;
 for(let j=Math.floor(-E/fineStep);j<E/fineStep;j++)for(let i=Math.floor(-E/fineStep);i<E/fineStep;i++){
  const r=n=>hash(i,j,7332+n),x=(i+.10+.80*r(1))*fineStep,z=(j+.10+.80*r(2))*fineStep;
  if(!ctx.clear(x,z,.25,{tree:false}))continue;
  const h=ctx.habitat(x,z);if(h.moss<.29||h.slope>.94||r(3)>.71*smooth(.30,.65,h.moss)*(.68+.32*h.patch))continue;
  const radius=.255+.175*r(4),stretch=.86+.26*r(5),extent=radius*Math.max(1,stretch)+.05;
  if(!ctx.clear(x,z,extent,{tree:false})||!ctx.stems(x,z,t=>Math.hypot(t.x-x,t.z-z)>t.collisionRadius*.63))continue;
  const fit=ctx.plane(x,z,extent);if(!fit||fit.error>.038)continue;
  const ix=Math.floor(x/matCell),iz=Math.floor(z/matCell);let clear=true;
  for(let J=iz-1;J<=iz+1;J++)for(let I=ix-1;I<=ix+1;I++)for(const old of matBins.get(I+':'+J)??[])if(Math.hypot(old.x-x,old.z-z)<.84*(old.extent+extent))clear=false;
  if(!clear)continue;
  const y=ray(x,z);if(y===null)continue;
  const row={x,z,y,radius,stretch,a:r(6)*6.2831853,h:.018+.028*r(7),key:r(8),variant:Math.floor(r(9)*4),extent};
  moss.push(row);const K=ix+':'+iz;if(!matBins.has(K))matBins.set(K,[]);matBins.get(K).push(row);
 }
 // Actual six licensed relief scans: roots near real proxy stems, occasional
 // stumps in broken open ground, fallen twig clusters. Quiet, not repeated props.
 const reserve=[.99,.99,.99,.44,.62,.72];
 function addRelic(k,x,z,a,s,host=null){
  const r=reserve[k]*s+.12,p=ctx.plane(x,z,Math.min(.5,r));
  if(!p||p.slope>.66||!ctx.clear(x,z,r,{anchor:host})||relics.some(t=>Math.hypot(t.x-x,t.z-z)<.90*(t.r+r)))return false;
  const y=ray(x,z);if(y===null)return false;relics.push({k,x,z,y,a,s,r});return true;
 }
 const ordered=ctx.trees.slice().sort((a,b)=>hash(Math.round(a.x*100),Math.round(a.z*100),120)-hash(Math.round(b.x*100),Math.round(b.z*100),120));
 let roots=0;
 for(const t of ordered){if(roots>=37)break;if(t.height<12)continue;const base=hash(Math.round(t.x*100),Math.round(t.z*100),717);if(base>.31)continue;
  for(let j=0;j<7;j++){const a=6.28318*hash(Math.round(t.x*10)+j,Math.round(t.z*10),781),s=.79+.47*hash(Math.round(t.x*10),Math.round(t.z*10)+j,711),d=t.collisionRadius*.72+.61*s;
   if(addRelic(roots%2,t.x+Math.cos(a)*d,t.z+Math.sin(a)*d,a,s,t)){roots++;break;}}
 }
 let stumps=0;
 for(const t of ordered){if(stumps>=4)break;if(t.height<10)continue;
  for(let j=0;j<5;j++){const a=6.283*hash(Math.round(t.x*11),j+Math.round(t.z*13),505),s=.64+.36*hash(j,Math.round(t.z*10),512),d=t.collisionRadius+2.0+1.4*hash(j,Math.round(t.x*10),511);if(addRelic(2,t.x+Math.cos(a)*d,t.z+Math.sin(a)*d,a,s)){stumps++;break;}}
 }
 // Nearby true stem contacts make woody floor coherent, but also keep
 // independent scattered small dead branches in selected habitat pockets.
 for(const t of ordered){if(relics.length>=86)break;const b=hash(Math.round(t.x*100),Math.round(t.z*100),361);if(b>.39)continue;
  for(let j=0;j<4;j++){const a=6.28318*hash(Math.round(t.x*10)+j,Math.round(t.z*10),318),s=.63+.74*hash(Math.round(t.x*10),Math.round(t.z*10)+j,368),d=t.collisionRadius+1.1+2.25*hash(j,Math.round(t.z*100),310);
   const x=t.x+Math.cos(a)*d,z=t.z+Math.sin(a)*d;if(!ctx.habitat(x,z).canopy&&b>.12)continue;
   if(addRelic((b<.027&&relics.length%11===0)?2:3+(relics.length%3),x,z,a+.35,s))break;}
 }
 const stones=[],ss=2.15;
 for(let j=Math.floor(-E/ss);j<E/ss;j++)for(let i=Math.floor(-E/ss);i<E/ss;i++){
  const r=n=>hash(i,j,4177+n),x=(i+.07+.86*r(1))*ss,z=(j+.07+.86*r(2))*ss;
  if(!ctx.clear(x,z,.32))continue;
  const h=ctx.habitat(x,z);if(r(3)>(.19+.36*h.rock+.08*(1-h.patch))||h.slope>.89)continue;
  const radius=.065+.19*r(4),plane=ctx.plane(x,z,radius+.04);
  if(!plane||plane.error>.045||!ctx.clear(x,z,radius+.045))continue;const y=ray(x,z);if(y!==null)stones.push({k:Math.floor(r(5)*3),x,z,y,radius,a:r(6)*6.28318,normal:plane.normal});
 }
 return {plants,moss,relics,stones};
}
export function indexFloorPlan(plan,cell=10){
 const bins=new Map();plan.plants.forEach((a,i)=>{a.id=i;const k=Math.floor(a.x/cell)+':'+Math.floor(a.z/cell);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(a);});
 return {plan,bins,cell};
}
export function selectFloorRows(plan,x,z,faces,budget=floorBudget,index=null){
 const near=Array.from({length:PLANT_KINDS.length},()=>[]),mid=Array.from({length:PLANT_KINDS.length},()=>[]);
 const rows=[],consider=(a,i)=>{const d2=(a.x-x)**2+(a.z-z)**2;if(d2<=budget.midRadius**2)rows.push({a,i,d2});};
 if(index){const {bins,cell}=index;for(let j=Math.floor((z-budget.midRadius)/cell);j<=Math.floor((z+budget.midRadius)/cell);j++)for(let i=Math.floor((x-budget.midRadius)/cell);i<=Math.floor((x+budget.midRadius)/cell);i++)for(const a of bins.get(i+':'+j)??[])consider(a,a.id);}
 else plan.plants.forEach(consider);
 rows.sort((a,b)=>a.d2-b.d2||a.i-b.i);
 let nearTriangles=0,midN=0;
 for(const {a,d2}of rows){
  const tri=faces[a.k];if(d2<=budget.nearRadius**2&&nearTriangles+tri<=budget.nearTriangles){near[a.k].push(a);nearTriangles+=tri;}
  else if(midN<budget.midInstances){mid[a.k].push(a);midN++;}
 }
 return {near,mid,nearTriangles,midN,nearN:near.reduce((n,a)=>n+a.length,0),faces:nearTriangles+8*midN,dropped:Math.max(0,rows.length-near.reduce((n,a)=>n+a.length,0)-midN)};
}

export function selectStones(plan,x,z,budget=floorBudget){
 const rows=plan.stones.map((a,i)=>({a,i,d2:(a.x-x)**2+(a.z-z)**2})).filter(t=>t.d2<=budget.stoneRadius**2).sort((a,b)=>a.d2-b.d2||a.i-b.i).slice(0,budget.stoneInstances),out=[[],[],[]];
 for(const {a}of rows)out[a.k].push(a);return out;
}

export function mossCells(rows,step=floorBudget.mossCell){
 const bins=new Map();for(const r of rows){const i=Math.floor(r.x/step),j=Math.floor(r.z/step),k=i+':'+j;if(!bins.has(k))bins.set(k,{key:k,i,j,loX:Infinity,loZ:Infinity,hiX:-Infinity,hiZ:-Infinity,rows:[]});const b=bins.get(k);b.rows.push(r);const e=r.extent??r.radius*Math.max(1,r.stretch)+.06;b.loX=Math.min(b.loX,r.x-e);b.hiX=Math.max(b.hiX,r.x+e);b.loZ=Math.min(b.loZ,r.z-e);b.hiZ=Math.max(b.hiZ,r.z+e);}
 return [...bins.values()];
}
export function selectMossCells(cells,x,z,budget=floorBudget){
 const all=cells.map(c=>({c,d:Math.hypot(Math.max(c.loX-x,0,x-c.hiX),Math.max(c.loZ-z,0,z-c.hiZ))})).filter(v=>v.d<budget.mossRadius).sort((a,b)=>a.d-b.d||a.c.key.localeCompare(b.c.key));
 const chosen=[];let faces=0;for(const {c}of all){const n=c.rows.length*12;if(faces+n>budget.mossTriangles||chosen.length>=budget.mossDraws)continue;faces+=n;chosen.push(c);}
 return {cells:chosen,faces,count:faces/12};
}
