// Compare actual per-instance transforms of full world construction, not a count.
import * as T from'../dist/vendor/three.module.min.js';import{createLand}from'../dist/landscape.mjs';import{terrain,shiftedSpur}from'../dist/world.mjs';
import{openV58Terrain}from'./massif-legacy-fixture.mjs';import assert from'node:assert/strict';import{writeFileSync}from'node:fs';import{createHash}from'node:crypto';
const legacy=await openV58Terrain(),a=new T.Scene(),b=new T.Scene(),prior=legacy.createLand(a),next=createLand(b);
function read(scene){
 const sets=new Map(),matrix=new T.Matrix4(),v=new T.Vector3(),stones=[];let inside=0;
 scene.traverse(m=>{
  if(!m.isInstancedMesh||!m.count||!m.name)return;
  if(!/Eastern woodland stand|Western woodland stand|East apron (fir|herb)|Montane|Spruce bark|Spruce crown|Stratified rock/.test(m.name))return;
  let rows=sets.get(m.name);if(!rows)sets.set(m.name,rows=[]);
  for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix);
   if(shiftedSpur(v.x,v.z)){inside++;continue;}
   if(m.name.startsWith('Stratified rock'))stones.push([v.x,v.y,v.z]);
   rows.push(matrix.elements.map(x=>Math.fround(x)).join(','));
  }
 });return {sets,inside,stones};
}
function hist(o){return Object.fromEntries([...o].filter(([,r])=>r.length).map(([k,rows])=>[k,{count:rows.length,sha:createHash('sha256').update(rows.sort().join('\n')).digest('hex')}]).sort(([a],[b])=>a.localeCompare(b)));}
const lhs=read(a),rhs=read(b),l=hist(lhs.sets),r=hist(rhs.sets);
const diffs=Object.keys({...l,...r}).filter(n=>JSON.stringify(l[n])!==JSON.stringify(r[n]));const fixture={legacy:l,candidate:r,changesOutside:diffs,inside:[lhs.inside,rhs.inside]};if(process.env.WM_STONE_PLACEMENT)writeFileSync(process.env.WM_STONE_PLACEMENT,JSON.stringify(fixture,null,2));console.log('Changed outside altered cells',diffs,'in-zone instances',fixture.inside,JSON.stringify(Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v.count]))));
for(const n of diffs){const A=lhs.sets.get(n),B=rhs.sets.get(n),key=v=>{const f=v.split(',');return f[12]+','+f[14];},L=new Map(A.map(v=>[key(v),v])),counter={missing:0,affine:0,vertical:0,maxY:0,examples:[]};for(const q of B){const t=L.get(key(q));if(!t){counter.missing++;continue;}if(q!==t){const u=t.split(',').map(Number),v=q.split(',').map(Number);const ds=Math.abs(u[13]-v[13]);counter.maxY=Math.max(counter.maxY,ds);if(u.some((v,i)=>i!==13&&v!==Number(q.split(',')[i])))counter.affine++;else counter.vertical++;if(counter.examples.length<4)counter.examples.push([u[12],u[14],u[13],v[13]]);}}console.log('details',n,JSON.stringify(counter));}
assert.deepEqual(diffs,[],'every outside forest/stone instance transform preserved');
let vertices=0,unchanged=0,largest=0;
const ga=a.children.find(o=>o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count===66049).geometry,gb=b.children.find(o=>o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count===66049).geometry;
assert.deepEqual(ga.index.array,gb.index.array);
for(let i=0;i<ga.attributes.position.count;i++){const x=ga.attributes.position.getX(i),z=ga.attributes.position.getZ(i),delta=Math.abs(ga.attributes.position.getY(i)-gb.attributes.position.getY(i));if(delta){vertices++;largest=Math.max(largest,delta);assert.ok(shiftedSpur(x,z),'no terrain vertices change outside surveyed spur');}else unchanged++;}
console.log('Exact indexed terrain', {vertices,unchanged,largest});fixture.geometry={vertices,unchanged,largest};
const mb=new T.Matrix4(),v=new T.Vector3(),q=new T.Vector3();let tested=0,worst=-Infinity;
for(const mesh of b.children.filter(o=>o.name.startsWith('Stratified rock '))){const att=mesh.geometry.attributes.position;
 for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,mb);v.setFromMatrixPosition(mb);if(!shiftedSpur(v.x,v.z))continue;let min=Infinity;
 for(let j=0;j<att.count;j++){q.fromBufferAttribute(att,j).applyMatrix4(mb);const y=next.groundSurface(q.x,q.z);if(y!==undefined)min=Math.min(min,q.y-y);}
 tested++;worst=Math.max(worst,min);assert.ok(min<.00005,'no suspended rock on changed survey');}}
assert.ok(tested>0);fixture.stones={tested,worstClearance:worst};console.log(fixture.stones);if(process.env.WM_STONE_PLACEMENT)writeFileSync(process.env.WM_STONE_PLACEMENT,JSON.stringify(fixture,null,2));await legacy.close();
