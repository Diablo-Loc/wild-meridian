// Conservative instance submission: cache static world-space transforms once and
// reuse actual mesh/tints. A cell is rejected only when its entire inflated
// physical box is outside one of the current camera's six clip planes.
import * as T from './vendor/three.module.min.js';
import {apronAnchorRows,writeApronAnchorRow,restoreApronAnchorRows} from './apron-anchor-rows.mjs';
const SIZE=10, pad=.025;
export function makeSwardSubmission(groups,plan){
 const cells=[],keys=new Map(),plants=[],stones=[],active=groups.map(()=>[]),serial=groups.map(()=>0),stamps=groups.map(()=>-1),previous=groups.map(()=>new Uint8Array(0)),slots=groups.map(()=>new Uint8Array(0));
 const bounds=groups.map(m=>{const b=m.geometry.boundingBox;return [Math.hypot(Math.max(-b.min.x,b.max.x),Math.max(-b.min.z,b.max.z)),b.min.y,b.max.y];});
 function record(row,id,geo,alternate,type){
  const [x,y,z,w,theta,h,v,,dry]=row,key=Math.floor(x/SIZE)*65536+Math.floor(z/SIZE);
  let ci=keys.get(key);if(ci===undefined){ci=cells.length;keys.set(key,ci);cells.push(new T.Box3());}
  const box=cells[ci],a=bounds[geo],b=bounds[alternate],r=Math.max(a[0],b[0])*w+pad,lo=Math.min(a[1],b[1])*h-pad,hi=Math.max(a[2],b[2])*h+pad;
  box.min.x=Math.min(box.min.x,x-r);box.min.z=Math.min(box.min.z,z-r);box.max.x=Math.max(box.max.x,x+r);box.max.z=Math.max(box.max.z,z+r);
  box.min.y=Math.min(box.min.y,y+lo);box.max.y=Math.max(box.max.y,y+hi);
  const s=Math.sin(theta*.5),c=Math.cos(theta*.5),A=1-2*s*s,B=2*s*c;
  const mat=new Float32Array([A*w,0,-B*w,0,0,h,0,0,B*w,0,A*w,0,x,y,z,1]);
  return {row,ci,mat,lo,hi,x,z,type,id,col:type===4?[v,v,v]:[v*(1.12+.28*dry),v*(1.04+.08*dry),v*(.80-.12*dry)]};
 }
 plan.rows.forEach((row,i)=>{const k=row[7]==='sedge'?0:row[7]==='broad'?1:2;plants.push(record(row,i,k,k===1?3:k,k));});
 plan.rocks.forEach((row,i)=>stones.push(record(row,i,4+i%3,7+i%3,4)));
 const sphereBox=new T.Box3(),mask=new Uint8Array(cells.length),vp=new T.Matrix4(),last=new T.Matrix4(),frustum=new T.Frustum();
 let dirty=true,refinedOnce=false,maskValid=false,scanned=0,repacked=0;
 for(let k=0;k<groups.length;k++){previous[k]=new Uint8Array(cells.length);slots[k]=new Uint8Array(cells.length);groups[k].instanceColor=new T.InstancedBufferAttribute(new Float32Array(groups[k].instanceMatrix.count*3),3).setUsage(T.DynamicDrawUsage);groups[k].boundingSphere=new T.Sphere();groups[k].frustumCulled=false;}
 function add(k,r,refined){r.mat[13]=refined?r.row[9]:r.row[1];active[k].push(r);slots[k][r.ci]=1;}
 function activate(x,z,refined){
  dirty=true;
  if(refined&&!refinedOnce){refinedOnce=true;for(const list of [plants,stones])for(const r of list){const y=r.row[9];if(!Number.isFinite(y))throw Error('Missing refined meadow height');const b=cells[r.ci];b.min.y=Math.min(b.min.y,y+r.lo);b.max.y=Math.max(b.max.y,y+r.hi);}}
  for(let k=0;k<active.length;k++){active[k].length=0;slots[k].fill(0);serial[k]++;}
  if(x>-880&&x< -115&&z>375&&z<928)for(const r of plants){const ds=(r.x-x)**2+(r.z-z)**2;if(ds>13689)continue;const k=r.type===1&&ds<196&&active[3].length<24?3:r.type;add(k,r,refined);}
  if(x>-875&&x< -150&&z>370&&z<960)for(const r of stones){const d=Math.hypot(r.x-x,r.z-z),ratio=r.row[3]/Math.max(1,d);if(d<=245&&ratio>=.002)add(4+r.id%3+(ratio>.048?0:3),r,refined);}
 }
 function upload(a,n){a.clearUpdateRanges();if(n>0){a.addUpdateRange(0,n);a.needsUpdate=true;}}
 function select(cam,all=false){
  if(!all&&cam?.isPerspectiveCamera){
   cam.updateWorldMatrix(true,false);vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   if(!dirty&&maskValid&&vp.equals(last))return;last.copy(vp);maskValid=true;
   frustum.setFromProjectionMatrix(vp,cam.coordinateSystem);for(let i=0;i<cells.length;i++)mask[i]=frustum.intersectsBox(cells[i])?1:0;scanned+=cells.length;
  }else{if(!dirty&&!maskValid)return;maskValid=false;mask.fill(1);}
  for(let k=0;k<groups.length;k++){
   const prev=previous[k],used=slots[k],m=groups[k];m.frustumCulled=all;let same=serial[k]===stamps[k];if(same){for(let j=0;j<mask.length;j++)if(used[j]&&mask[j]!==prev[j]){same=false;break;}}
   if(same){m.visible=m.count!==0;continue;}prev.set(mask);stamps[k]=serial[k];
   const ma=m.instanceMatrix.array,ca=m.instanceColor.array,b=m.boundingSphere;let n=0;
   // Preserve original instance order, including alpha-to-coverage ties.
   for(const q of active[k]){if(!mask[q.ci])continue;ma.set(q.mat,n*16);ca.set(q.col,n*3);n++;}
   m.count=n;m.visible=n!==0;upload(m.instanceMatrix,n*16);upload(m.instanceColor,n*3);
   // Raycaster and tools use this world-space instance sphere too. Use
   // conservative outer bounds from the actual selected cells.
   if(n){sphereBox.makeEmpty();for(let i=0;i<mask.length;i++)if(mask[i]&&used[i])sphereBox.union(cells[i]);sphereBox.getBoundingSphere(b);}else b.makeEmpty();if(all&&n)m.computeBoundingSphere();repacked+=n;
  }
  dirty=false;
 }
 return {activate,select,get metrics(){return {cells:cells.length,scanned,repacked,eligible:active.map(a=>a.length)};}};
}

// The photographed v57 firs and herbs are part of the same eastern meadow;
// their completed static batches must not keep uploading off-view instances
// while the new groundcover is in view. Preserve all original matrices,
// tints, geometry, culling sphere and ordering, including rollback.
// The caller only supplies its owned, settled meadow batches. Never cull
// potential off-camera shadow casters or nontrivially transformed meshes.
export function indexEstablishedApron(meshes){
 const blocks=[],cells=[],keys=new Map(),mt=new T.Matrix4(),worldBox=new T.Box3();
 for(const m of meshes){
  if(!m?.isInstancedMesh||!m.count||!m.visible||m.castShadow||!m.instanceColor||m.parent?.isScene!==true||!m.matrix.equals(mt.identity())||m.morphTexture||m.geometry.morphAttributes?.position?.length)continue;
  const geom=m.geometry;if(!geom.boundingBox)geom.computeBoundingBox();if(geom.boundingBox.isEmpty())continue;
  const anchor=apronAnchorRows(m),n=m.count,ma=anchor?.base??m.instanceMatrix.array.slice(0,16*n),ca=m.instanceColor.array.slice(0,3*n),ix=new Uint16Array(n),used=new Set();
  if(anchor&&(anchor.heights.length!==n||anchor.order.some((v,i)=>v!==i)))continue; // fail open if another owner already compacted the original rows
  for(let i=0;i<n;i++){mt.fromArray(ma,16*i);worldBox.copy(geom.boundingBox).applyMatrix4(mt).expandByScalar(1.05);
   const key=Math.floor(ma[16*i+12]/SIZE)*65536+Math.floor(ma[16*i+14]/SIZE);let id=keys.get(key);
   if(id===undefined){id=cells.length;keys.set(key,id);cells.push(new T.Box3());}cells[id].union(worldBox);ix[i]=id;used.add(id);
  }
  blocks.push({m,geom,n,ma,ca,ix,used:[...used],anchor,anchorRevision:-1});
 }
 const bits=new Uint8Array(cells.length).fill(1),old=bits.slice(),vp=new T.Matrix4(),prior=new T.Matrix4(),f=new T.Frustum();
 let allLast=true,valid=false;
 // Account for both old and refined elevations in the already bounded
 // conservative cell boxes. Revisit only the first seating/terrain toggle,
 // never a normal camera frame, and do not contract prior safe bounds.
 function includeAnchorHeights(b){
  const {m,geom,anchor,ma,n,ix}=b;if(!anchor||b.released||b.anchorRevision===anchor.revision)return false;
  b.anchorRevision=anchor.revision;
  for(let i=0;i<n;i++){
   const y=anchor.heights[i];if(y===ma[i*16+13])continue;
   mt.fromArray(ma,16*i);mt.elements[13]=y;worldBox.copy(geom.boundingBox).applyMatrix4(mt).expandByScalar(1.05);cells[ix[i]].union(worldBox);
  }
  return true;
 }
 function restore(b){const {m,n,ma,ca}=b;m.count=n;m.visible=true;m.instanceMatrix.array.set(ma);restoreApronAnchorRows(b.anchor,m.instanceMatrix,n);m.instanceColor.array.set(ca);m.instanceMatrix.clearUpdateRanges();m.instanceColor.clearUpdateRanges();m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;}
 function reset(){for(const b of blocks)if(b.m.count!==b.n)restore(b);allLast=true;valid=false;bits.fill(1);}
 return {reset,get metrics(){return {original:blocks.reduce((n,b)=>n+b.n,0),submitted:blocks.reduce((n,b)=>n+b.m.count,0),cells:cells.length,groups:blocks.length};},select(cam,all=false){
  for(const b of blocks){if(!b.released&&(b.m.castShadow||b.m.geometry!==b.geom)){if(b.m.count!==b.n)restore(b);b.released=true;}}
  for(const b of blocks)if(includeAnchorHeights(b))valid=false;
  if(all||!cam?.isPerspectiveCamera){if(!allLast)reset();return;}
  cam.updateWorldMatrix(true,false);vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(valid&&vp.equals(prior))return;prior.copy(vp);valid=true;allLast=false;f.setFromProjectionMatrix(vp,cam.coordinateSystem);
  old.set(bits);for(let i=0;i<cells.length;i++)bits[i]=+f.intersectsBox(cells[i]);
  for(const b of blocks){const {m,n,ix,ma,ca}=b;
   if(b.released)continue;
   let changed=false;for(const i of b.used)if(bits[i]!==old[i]){changed=true;break;}if(!changed)continue;
   let q=0;const dest=m.instanceMatrix.array,dye=m.instanceColor.array;
   for(let i=0;i<n;i++)if(bits[ix[i]]){for(let k=0;k<16;k++)dest[16*q+k]=ma[16*i+k];writeApronAnchorRow(b.anchor,m.instanceMatrix,q,i);for(let k=0;k<3;k++)dye[3*q+k]=ca[3*i+k];q++;}
   m.count=q;m.visible=q!==0;
   for(const [attr,len] of [[m.instanceMatrix,q*16],[m.instanceColor,q*3]]){attr.clearUpdateRanges();if(len){attr.addUpdateRange(0,len);attr.needsUpdate=true;}}
  }
 }};
}
