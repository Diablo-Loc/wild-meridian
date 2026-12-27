import * as T from './vendor/three.module.min.js';
import {groundWeights} from './terrain-render.mjs';
import {loadOuterSurveyData} from './outer-context-data.mjs';
const clamp=v=>Math.max(0,Math.min(1,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const F=new T.Color(0x564637),R=new T.Color(0x787b6a),M=new T.Color(0x626e48);
const color=w=>[F.r*w[0]+R.r*w[1]+M.r*w[2],F.g*w[0]+R.g*w[1]+M.g*w[2],F.b*w[0]+R.b*w[1]+M.b*w[2]];
// Use the same real existing ground scan shader. Only categorical source
// exposure/vegetation proxy weights, not ortho pixels. Near inner seam the
// exact old source habitat weights are preserved (copied below).
function outerWeights(data,x,z){
 const b=groundWeights(data,x,z),dist=Math.max(Math.abs(x),Math.abs(z))-98.75,f=smooth(8,70,dist),kind=data.appearanceAt(x,z);
 const t=kind===1?[.08,.90,.02]:kind===2?[.22,.12,.66]:null;
 if(!t)return b;
 const a=f*(kind===1?.80:.64);return b.map((v,i)=>v*(1-a)+t[i]*a);
}
function triangulate(polygons,emit){for(const p of polygons){const rings=p.map(r=>r.map(([x,z])=>new T.Vector2(x,z))),[outer,...holes]=rings,pts=[...outer,...holes.flat()];for(const tri of T.ShapeUtils.triangulateShape(outer,holes)){
 const [a,b,c]=tri.map(k=>pts[k]),cross=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(cross)>1e-9)emit(cross<0?[a,b,c]:[a,c,b]);
}}}
const boundary=(x,z)=>Math.abs(x)<=98.75+1e-4&&Math.abs(z)<=98.75+1e-4&&(Math.abs(Math.abs(x)-98.75)<1e-4||Math.abs(Math.abs(z)-98.75)<1e-4);
const seamKey=(x,z)=>Math.round(x*10000)+':'+Math.round(z*10000);
function innerSeam(geo){
 const pos=geo.attributes.position,normal=geo.attributes.normal,habitat=geo.attributes.habitat,c=geo.attributes.color;
 if(!pos||!normal||!habitat||!c||!geo.index)throw Error('Inner exact geometry attributes missing; do not guess seam');
 const map=new Map();
 for(const i of new Set(geo.index.array)){const x=pos.getX(i),z=pos.getZ(i);if(!boundary(x,z))continue;const key=seamKey(x,z);if(!map.has(key))map.set(key,{p:[x,pos.getY(i),z],n:[normal.getX(i),normal.getY(i),normal.getZ(i)],w:[habitat.getX(i),habitat.getY(i),habitat.getZ(i)],c:[c.getX(i),c.getY(i),c.getZ(i)]});}
 return map;
}
export function createOuterGeometry(data,innerGeometry){
 if(!data.visualOnly)throw Error('Outer mesh must be visual-only');
 const P=[],W=[],C=[],index=[],witness=[];
 for(let i=0;i<data.nx*data.nz;i++){const {x,y,z}=data.gridVertex(i),w=outerWeights(data,x,z);P.push(x,y,z);W.push(...w);C.push(...color(w));}
 const all=[];for(let id=0;id<data.clips.sourceFaceCount;id++)all.push(...data.faceIds(id));
 const native=new T.BufferGeometry();native.setAttribute('position',new T.Float32BufferAttribute(P,3));native.setIndex(all);native.computeVertexNormals();const N=Array.from(native.attributes.normal.array);native.dispose();
 const exclude=new Set([...data.clips.innerOmit,...data.clips.waterOmit]),cuts=new Map(data.clips.clips.map(v=>[v.triangle,v.polygons]));
 for(let id=0;id<data.clips.sourceFaceCount;id++){
  if(exclude.has(id))continue;const ids=data.faceIds(id),cut=cuts.get(id);
  if(!cut){index.push(...ids);witness.push(id);continue;}
  const local=new Map();
  const vertex=p=>{const key=p.x+':'+p.y;if(local.has(key))return local.get(key);const weights=data.faceWeights(id,p.x,p.y);if(weights.some(v=>v< -1e-6||v>1+1e-6))throw Error('Outer lake clip escaped actual sampled triangle');
   const i=P.length/3,n=[0,0,0],w=[0,0,0];P.push(p.x,data.faceHeight(id,p.x,p.y),p.y);
   for(let a=0;a<3;a++)for(let k=0;k<3;k++){n[k]+=N[ids[a]*3+k]*weights[a];w[k]+=W[ids[a]*3+k]*weights[a];}
   const l=Math.hypot(...n)||1;N.push(...n.map(v=>v/l));W.push(...w);C.push(...color(w));local.set(key,i);return i;};
  triangulate(cut,ps=>{index.push(...ps.map(vertex));witness.push(id);});
 }
 // Exact source seam: require all *rendered* outer seam vertices to match
 // the existing unchanged inner clipped mesh. Copy the inner Float32
 // normals/habitats/colors and position at the same source coordinates.
 const seam=innerSeam(innerGeometry),used=new Set(),seamVertexIds=[],allUsed=new Set(index);let maxPreCopyHeightError=0;
 for(const i of allUsed){let x=P[i*3],y=P[i*3+1],z=P[i*3+2];if(!boundary(x,z))continue;const key=seamKey(Math.fround(x),Math.fround(z)),a=seam.get(key);
  if(!a||Math.abs(a.p[0]-x)>1e-4||Math.abs(a.p[2]-z)>1e-4||Math.abs(a.p[1]-y)>1e-4)throw Error('Outer geometry seam mismatch at '+key);
  maxPreCopyHeightError=Math.max(maxPreCopyHeightError,Math.abs(a.p[1]-y));used.add(key);seamVertexIds.push(i);for(let k=0;k<3;k++){P[i*3+k]=a.p[k];N[i*3+k]=a.n[k];W[i*3+k]=a.w[k];C[i*3+k]=a.c[k];}
 }
 if(used.size!==seam.size)throw Error('Outer seam omitted actual inner land boundary vertex '+[...seam.keys()].filter(k=>!used.has(k)).slice(0,4).join(','));
 // Remove native grid vertices used only by the omitted inner/lake faces:
 // same actual triangles/seam, smaller GPU attribute uploads.
 const remap=new Map(),p2=[],n2=[],w2=[],c2=[],idx2=[];
 for(const i of index){let j=remap.get(i);if(j===undefined){j=p2.length/3;remap.set(i,j);for(let k=0;k<3;k++){p2.push(P[i*3+k]);n2.push(N[i*3+k]);w2.push(W[i*3+k]);c2.push(C[i*3+k]);}}idx2.push(j);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p2,3));g.setAttribute('normal',new T.Float32BufferAttribute(n2,3));g.setAttribute('habitat',new T.Float32BufferAttribute(w2,3));g.setAttribute('color',new T.Float32BufferAttribute(c2,3));g.setIndex(idx2);g.computeBoundingSphere();g.computeBoundingBox();
 if(index.length/3>45000)throw Error('Outer context visual triangle budget exceeded');
 g.userData={visualOnly:true,source:'Actual official sampled DTM; exact native inner seam; outer <=20m sampled centers; official lake clipped. No water or collision.',sourceFaceCount:data.clips.sourceFaceCount,renderFaces:index.length/3,triangleWitness:witness,seamUnique:used.size,seamVertexIds:seamVertexIds.map(i=>remap.get(i)),uncompactedVertices:P.length/3,maxPreCopyHeightError};
 return g;
}
// Optional non-blocking outer context. It shares the current *inner* opaque
// ground material so no new texture/sampler program is added. Call syncMaterial
// after inner terrain rollback and after it switches to its scan material.
// Reflection consumer may read reflectionMeshes when ready; no geometry or
// material editing/ownership transfer. No modifications to inner geometry,
// collision, lighting, navigation or water level, and no direct user entry.
export function createOuterSurveyContext(scene,innerTerrain,{innerData,data:provided,fetchFn,base}={}){
 let mesh=null,data=null,state='pending',error=null,disposed=false;
 const syncMaterial=()=>{if(mesh&&!disposed)mesh.material=innerTerrain.ground.material;};
 const ready=(async()=>{try{
  data=provided??await loadOuterSurveyData({innerData,fetchFn,base});
  if(disposed)return false;
  const g=createOuterGeometry(data,innerTerrain.ground.geometry);mesh=new T.Mesh(g,innerTerrain.ground.material);mesh.name='Actual surveyed outer land context / visual-only';mesh.userData.visualOnly=true;mesh.userData.actualSurvey=true;scene.add(mesh);mesh.updateMatrixWorld(true);state='ready';syncMaterial();return true;
 }catch(e){if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh=null;}state='unavailable';error=String(e?.message??e);return false;}})();
 Promise.resolve(innerTerrain.ready).then(syncMaterial,()=>{});
 const dispose=()=>{disposed=true;if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh=null;}state='disposed';data=null;};
 return {ready,syncMaterial,dispose,get status(){return state;},get error(){return error;},get mesh(){return mesh;},get data(){return data;},get reflectionMeshes(){return Object.freeze(mesh?[mesh]:[]);},get visualOnly(){return true;}};
}
