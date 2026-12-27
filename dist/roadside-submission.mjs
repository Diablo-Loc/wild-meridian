// Graphics-only frustum compaction of the existing broad roadside grass.
// No new draw, shader, species, LOD, footprint or change to authored instances.
import * as T from './vendor/three.module.min.js';

export const ROAD_CELL=48;
// living-flora's mask can shrink any point toward the planting origin, and
// its maximum world bend is .076m X and .0342m Z (unit wind). The convex box
// includes that origin, with a larger .16m envelope in every world axis.
export const ROAD_WIND_PAD=.16;
const identity=new T.Matrix4(),origin=new T.Vector3();
const isGrass=m=>m.name==='Roadside grass'&&m.isInstancedMesh;
const isFlatAttribute=(a,size)=>a?.isInstancedBufferAttribute&&a.meshPerAttribute===1&&a.itemSize===size&&a.array instanceof Float32Array&&!a.normalized;
const tight=(m,scene)=>m.parent===scene&&m.frustumCulled&&m.visible&&m.count>0&&!m.castShadow&&!m.userData?.localShadowCaster&&!m.morphTexture&&!Array.isArray(m.material)&&m.material?.isMeshStandardMaterial&&m.material.visible&&!m.material.transparent&&m.material.depthWrite&&m.material.depthTest&&m.matrixWorld.equals(identity)&&m.matrix.equals(identity)&&isFlatAttribute(m.instanceMatrix,16)&&isFlatAttribute(m.instanceColor,3);

function cells(geometry,array,n,step){
 if(geometry.morphAttributes?.position?.length||Object.values(geometry.attributes).some(a=>a.isInstancedBufferAttribute||a.isInterleavedBufferAttribute&&a.data?.isInstancedInterleavedBuffer))return null;
 if(!geometry.boundingBox)geometry.computeBoundingBox();
 if(!geometry.boundingBox||geometry.boundingBox.isEmpty())return null;
 const local=geometry.boundingBox.clone().expandByPoint(origin),map=new Map(),bounds=[],slots=new Uint16Array(n),ix=new T.Matrix4(),box=new T.Box3();
 for(let i=0;i<n;i++){
  const k=i*16,v=array.subarray(k,k+16);
  if(v.length!==16||!v.every(Number.isFinite)||v[3]!==0||v[7]!==0||v[11]!==0||v[15]!==1)return null;
  const key=Math.floor(v[12]/step)+':'+Math.floor(v[14]/step);
  let id=map.get(key);if(id===undefined){id=bounds.length;if(id>=65535)return null;map.set(key,id);bounds.push(new T.Box3());}
  slots[i]=id;ix.fromArray(array,k);box.copy(local).applyMatrix4(ix).expandByScalar(ROAD_WIND_PAD);bounds[id].union(box);
 }
 return {bounds,slots,mask:new Uint8Array(bounds.length)};
}
const buffer=(n,size)=>new T.InstancedBufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage);
const upload=(a,n)=>{a.clearUpdateRanges();a.addUpdateRange(0,n);a.needsUpdate=true;};

// Scope is the primary camera's normal color render, never a shadow camera,
// multipass effect, scene authoring, collation, raycast, or terrain re-seating.
// The originals are restored by the caller in finally (even on failed draw).
export function createRoadsideSubmission(scene,{step=ROAD_CELL}={}){
 const blocks=scene.children.filter(isGrass).map(m=>({m,index:null,view:new T.Matrix4(),seen:false,packed:-1}));
 const vp=new T.Matrix4(),frustum=new T.Frustum(),touched=[];
 let report=null;
 function end(){
  for(const q of touched){const {m,source,color,n,visible}=q;m.instanceMatrix=source;m.instanceColor=color;m.count=n;m.visible=visible;}
  touched.length=0;
 }
 function begin(camera,{measure=false}={}){
  end();report=measure?{baseInstances:0,submittedInstances:0,baseDraws:0,submittedDraws:0,cells:0,repacked:0,indexed:0}:null;
  if(!camera?.isPerspectiveCamera||camera.isArrayCamera||!blocks.length||!scene.matrixWorld.equals(identity)||!(step>0))return report;
  camera.updateWorldMatrix(true,false);vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  if(!vp.elements.every(Number.isFinite))return report;
  frustum.setFromProjectionMatrix(vp,camera.coordinateSystem);
  for(const b of blocks){
   const {m}=b;if(!tight(m,scene)||!frustum.intersectsObject(m))continue;
   const n=m.count,source=m.instanceMatrix,color=m.instanceColor;
   if(report){report.baseInstances+=n;report.baseDraws++;}
   if(b.geometry!==m.geometry||b.source!==source||b.sourceVersion!==source.version||b.n!==n){
    b.index=cells(m.geometry,source.array,n,step);b.geometry=m.geometry;b.source=source;b.sourceVersion=source.version;b.n=n;b.seen=false;b.packed=-1;
    if(report&&b.index)report.indexed+=n;
   }
   let selected=n;
   if(b.index){
    const {bounds,mask,slots}=b.index;
    if(!b.seen||!b.view.equals(vp)){
     let changed=!b.seen,all=true;
     for(let i=0;i<bounds.length;i++){const visible=+frustum.intersectsBox(bounds[i]);if(mask[i]!==visible)changed=true;mask[i]=visible;all&&=visible!==0;}
     if(changed){b.packed=-1;if(all)b.selected=n;else{b.selected=0;for(let i=0;i<n;i++)b.selected+=mask[slots[i]];}}
     b.view.copy(vp);b.seen=true;if(report)report.cells+=bounds.length;
    }
    selected=b.selected;
    if(selected<n){
     if(selected&&(!b.out||b.out.count<selected)){b.out=buffer(source.count,16);b.tint=buffer(color.count,3);b.packed=-1;}
     if(selected&&(b.packed!==selected||b.color!==color||b.colorVersion!==color.version)){
      // Concatenate surviving source runs in order. Only the scratch GPU
      // attributes are invalidated; their unchanged source stays resident.
      let j=0;
      for(let lo=0,hi=0;lo<n;lo=hi){
       while(lo<n&&!mask[slots[lo]])lo++;hi=lo;while(hi<n&&mask[slots[hi]])hi++;
       if(hi>lo){b.out.array.set(source.array.subarray(lo*16,hi*16),j*16);b.tint.array.set(color.array.subarray(lo*3,hi*3),j*3);j+=hi-lo;}
      }
      upload(b.out,selected*16);upload(b.tint,selected*3);b.packed=selected;b.color=color;b.colorVersion=color.version;if(report)report.repacked+=selected;
     }
     touched.push({m,source,color,n,visible:m.visible});
     if(selected){m.instanceMatrix=b.out;m.instanceColor=b.tint;m.count=selected;}else m.visible=false;
    }
   }
   if(report){report.submittedInstances+=selected;report.submittedDraws+=Number(selected>0);}
  }
  return report;
 }
 return {begin,end};
}
