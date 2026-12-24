import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {weatheredBoulderGeometry,boulderRegion} from '../dist/weathered-boulders.mjs';
import {coastalStones,rockClearance} from '../dist/stone.mjs';
import {spawn} from '../dist/world.mjs';
import {createLand} from '../dist/landscape.mjs';

test('weathered boulders have closed irregular shells, continuous normals and bounded envelopes',()=>{
 for(let variant=0;variant<3;variant++){
  const g=weatheredBoulderGeometry(variant),{position:p,normal:n,uv,color}=g.attributes;
  assert.equal(p.count,1500);assert.equal(n.count,p.count);assert.equal(uv.count,p.count);assert.equal(color.count,p.count);
  const edges=new Map(),seen=new Set();
  const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join(',');
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<p.count;i+=3){
   a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
   assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-10,'degenerate face');
   const corners=[key(i),key(i+1),key(i+2)];corners.forEach(k=>seen.add(k));
   for(let j=0;j<3;j++){const edge=[corners[j],corners[(j+1)%3]].sort().join(':');edges.set(edge,(edges.get(edge)??0)+1);}
  }
  assert.ok([...edges.values()].every(n=>n===2),'shell must be watertight');
  assert.ok(seen.size>200);
  for(let i=0;i<n.count;i++){a.fromBufferAttribute(n,i);assert.ok(Math.abs(a.length()-1)<1e-5);}
  assert.ok(g.boundingBox.min.y<-.4&&g.boundingBox.max.y>.55);
  assert.ok(g.boundingBox.max.x<1.17&&g.boundingBox.min.x>-1.17);
  assert.ok(g.boundingBox.max.z<1.15&&g.boundingBox.min.z>-1.15);
  assert.deepEqual(p.array,weatheredBoulderGeometry(variant).attributes.position.array);
 }
 assert.notDeepEqual(weatheredBoulderGeometry(0).attributes.position.array,weatheredBoulderGeometry(1).attributes.position.array);
});
test('only larger authored shore stones and nearby pass rocks get revised geometry',()=>{
 const near=coastalStones(),selected=near.filter(p=>boulderRegion(p,true));
 assert.ok(selected.length>=5&&selected.length<near.length);
 assert.ok(selected.every(p=>p[3]>=.42&&rockClearance(p[0],p[2],p[3])));
 const start=spawn(0);
 assert.equal(boulderRegion([start.x,80,start.z,1],false),'pass');
 assert.equal(boulderRegion([start.x+120,80,start.z,1],false),null);
 assert.equal(boulderRegion([start.x,80,start.z,.1],false),null);
});
test('actual landscape replaces selected rocks once, with the original shore centers',()=>{
 const scene=new T.Scene();createLand(scene);
 const near=coastalStones().filter(p=>boulderRegion(p,true)),matrix=new T.Matrix4(),v=new T.Vector3();
 let shore=0,pass=0;
 for(const o of scene.children.filter(o=>o.name.startsWith('Stratified rock weathered'))){
  assert.equal(o.geometry.attributes.position.count,1500);
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix);
   if(o.name.includes('shore')){
    shore++;assert.ok(near.some(p=>Math.abs(v.x-p[0])<.001&&Math.abs(v.y-p[1])<.001&&Math.abs(v.z-p[2])<.001));
   }else pass++;
  }
 }
 assert.equal(shore,near.length);assert.equal(pass,3);
});
