// The real 80×80 native-source cell centers, not a synthetic terrain formula.
// All collision and rendering use the same b→c diagonal and local metre frame.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function insideRing(x,z,r){let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [ax,az]=r[j],[bx,bz]=r[i];if(((az>z)!==(bz>z))&&x<(bx-ax)*(z-az)/(bz-az)+ax)yes=!yes;
 }return yes;}
function ringDistance(x,z,r){let d=Infinity;for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [a,b]=r[j],[u,v]=r[i],dx=u-a,dz=v-b,l=dx*dx+dz*dz,t=l?clamp(((x-a)*dx+(z-b)*dz)/l,0,1):0;d=Math.min(d,Math.hypot(x-a-t*dx,z-b-t*dz));
 }return d;}
export function nativeIndices(w,h){const out=new Uint16Array((w-1)*(h-1)*6);let k=0;
 for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){const a=j*w+i,b=a+1,c=a+w,d=c+1;out.set([a,c,b,b,c,d],k);k+=6;}return out;}
const readFloats=b=>{if(b.byteLength%4)throw Error('Invalid source raster bytes');const d=new DataView(b),out=new Float32Array(b.byteLength/4);for(let i=0;i<out.length;i++)out[i]=d.getFloat32(i*4,true);return out;};
export function makeTerrainData(survey,dtm,dsm,waterMask,shoreClips){
 const {width:w,height:h,step,centerE,centerN,h0,nativeExtent:edge,affine,lakeRings,buildingExclusion}=survey;
 if(survey.schema!=='wm-braies-pilot-v1'||w!==80||h!==80||step!==2.5||edge!==98.75||affine[1]!==step||affine[5]!==-step||affine[2]||affine[4]||centerE!==affine[0]+w*step/2||centerN!==affine[3]-h*step/2||!Number.isFinite(h0))throw Error('Survey source CRS/grid mismatch');
 if(dtm.length!==w*h||dsm.length!==w*h||waterMask.length!==w*h||[...dtm,...dsm].some(v=>!Number.isFinite(v)||v===-9999))throw Error('Survey incomplete: no invented terrain heights');
 if(waterMask.some(v=>v!==0&&v!==1)||waterMask.reduce((a,b)=>a+b,0)!==survey.nativeWaterCount||!Array.isArray(lakeRings)||!lakeRings.length||shoreClips.nativeTriangleCount!==2*(w-1)*(h-1))throw Error('Survey lake/source mask mismatch');
 const indices=nativeIndices(w,h);
 const worldFromEN=(E,N)=>({x:E-centerE,z:centerN-N});
 const enFromWorld=(x,z)=>({E:x+centerE,N:centerN-z});
 function lakeContains(x,z){return insideRing(x,z,lakeRings[0])&&!lakeRings.slice(1).some(r=>insideRing(x,z,r));}
 function distanceToLake(x,z){return Math.min(...lakeRings.map(r=>ringDistance(x,z,r)));}
 function buildingExcluded(x,z,pad=0){return x>=buildingExclusion.xMin-pad&&x<=buildingExclusion.xMax+pad&&z>=buildingExclusion.zMin-pad&&z<=buildingExclusion.zMax+pad;}
 function triangleAt(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||x< -edge||x>edge||z< -edge||z>edge)return null;
  const gx=(x+edge)/step,gz=(z+edge)/step,i=Math.min(w-2,Math.floor(gx)),j=Math.min(h-2,Math.floor(gz)),u=gx-i,v=gz-j,a=j*w+i,b=a+1,c=a+w,d=c+1,base=2*(j*(w-1)+i);
  return u+v<=1?{triangle:base,ids:[a,c,b],weights:[1-u-v,v,u],i,j,u,v}:{triangle:base+1,ids:[b,c,d],weights:[1-v,1-u,u+v-1],i,j,u,v};
 }
 function interpolate(A,q){return q?q.weights[0]*A[q.ids[0]]+q.weights[1]*A[q.ids[1]]+q.weights[2]*A[q.ids[2]]:null;}
 function sampleTerrain(x,z){const q=triangleAt(x,z);return q?interpolate(dtm,q)-h0:null;}
 function sampleDSM(x,z){const q=triangleAt(x,z);return q?interpolate(dsm,q)-h0:null;}
 // Raw above-ground-return height proxy. Not a measured tree count; negative
 // values retained to expose source errors. Water/buildings need separate masks.
 function sampleSurface(x,z){const q=triangleAt(x,z);return q?interpolate(dsm,q)-interpolate(dtm,q):null;}
 function slopeAt(x,z){const q=triangleAt(x,z);if(!q)return null;const a=q.j*w+q.i,b=a+1,c=a+w,d=c+1;return q.triangle%2===0?Math.hypot(dtm[b]-dtm[a],dtm[c]-dtm[a])/step:Math.hypot(dtm[d]-dtm[c],dtm[d]-dtm[b])/step;}
 function walkable(x,z,pad=0){return Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=edge-2-pad&&Math.abs(z)<=edge-2-pad&&!lakeContains(x,z)&&distanceToLake(x,z)>=5+pad&&!buildingExcluded(x,z,pad);}
 function nativePosition(i){return {x:-edge+(i%w)*step,y:dtm[i]-h0,z:-edge+Math.floor(i/w)*step};}
 // Original source TIN plane interpolation at any clipped vertex. Use the
 // explicit triangle rather than re-guessing the neighbour at its boundary.
 function triangleWeights(id,x,z){const q=id*3,A=nativePosition(indices[q]),B=nativePosition(indices[q+1]),C=nativePosition(indices[q+2]),dx=B.x-A.x,dz=B.z-A.z,ex=C.x-A.x,ez=C.z-A.z,det=dx*ez-dz*ex;
  const u=((x-A.x)*ez-(z-A.z)*ex)/det,v=(dx*(z-A.z)-dz*(x-A.x))/det;return [1-u-v,u,v];}
 function triangleHeight(id,x,z){const q=id*3,ws=triangleWeights(id,x,z);return ws.reduce((n,v,k)=>n+v*(dtm[indices[q+k]]-h0),0);}
 return {survey,dtm,dsm,waterMask,shoreClips,indices,worldFromEN,enFromWorld,lakeContains,distanceToLake,buildingExcluded,triangleAt,sampleTerrain,sampleDSM,sampleSurface,slopeAt,walkable,nativePosition,triangleWeights,triangleHeight};
}
export async function loadTerrainData({fetchFn=globalThis.fetch,base=new URL('./media/survey/',import.meta.url)}={}){
 async function get(name,kind){const r=await fetchFn(new URL(name,base));if(!r.ok)throw Error('Missing surveyed source '+name);return kind==='json'?r.json():r.arrayBuffer();}
 const [meta,d,s,m,clips]=await Promise.all([get('survey.json','json'),get('dtm-f32le.bin'),get('dsm-f32le.bin'),get('water-mask-u8.bin'),get('shore-clips.json','json')]);return makeTerrainData(meta,readFloats(d),readFloats(s),new Uint8Array(m),clips);
}
export function findSpawn(terrain,blocked=()=>false){const candidates=[];
 for(let i=0;i<terrain.dtm.length;i++){const {x,y,z}=terrain.nativePosition(i);if(!terrain.walkable(x,z,.5)||blocked(x,z,.48))continue;const slope=terrain.slopeAt(x,z),d=terrain.distanceToLake(x,z),height=Math.max(0,terrain.sampleSurface(x,z));if(slope>.66)continue;
  const score=.6*Math.abs(d-18)+.025*Math.abs(x+48)+.018*Math.abs(z-8)+.36*Math.max(0,height-4)+8*slope;candidates.push({x,y,z,score});}
 if(!candidates.length)throw Error('No safe source-derived walking spawn');candidates.sort((a,b)=>a.score-b.score);return candidates[0];
}
