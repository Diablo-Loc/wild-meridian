// Exact preceding production tree: the new headwall may change surveyed
// bedrock and its local planting only. A seeded search must never move the
// untouched forest, trail or rock placements because a local slope changed.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import * as T from '../dist/vendor/three.module.min.js';
import {openV58Terrain} from './massif-legacy-fixture.mjs';
import {scarpFootingWeight} from '../dist/headwall-survey.mjs';
const base='e113fae291b49c194ce4c7a817d44f85a2ca5b4f',tree='5e1ef75481bbfbbefe74e5cbdb032532ac29a475';
let temp,historical;
async function snapshot(build){
 const scene=new T.Scene(),stats=build(scene),placements=new Map();
 for(const o of scene.children)if(o.isInstancedMesh)for(let i=0;i<o.count;i++){
  const q=o.instanceMatrix.array.subarray(i*16,(i+1)*16),x=q[12],z=q[14];
  if(!Number.isFinite(x+z)||Math.abs(q[0])+Math.abs(q[5])+Math.abs(q[10])===0||scarpFootingWeight(x,z))continue;
  const id=o.name+':'+x.toFixed(4)+':'+z.toFixed(4);placements.set(id,Array.from(q));
 }
 stats.dispose?.();scene.clear();global.gc?.();return placements;
}
try{
 if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',base],{timeout:60000});
 assert.equal(execFileSync('git',['rev-parse',base+'^{tree}'],{encoding:'utf8'}).trim(),tree);
 temp=await mkdtemp(join(tmpdir(),'wm-headwall-struct-'));
 execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',base,'dist'],{maxBuffer:48*1024*1024})});
 const old=await import(pathToFileURL(join(temp,'dist/world.mjs'))),oldScene=await import(pathToFileURL(join(temp,'dist/landscape.mjs')));
 // This is the v50 → headwall contract. The later optional spur changes a
 // distinct region intentionally; exercising its actual missing-module path
 // preserves every historical equality and placement assertion unchanged.
 // The enabled-spur contract remains enforced by massif-placement-proof.
 historical=await openV58Terrain();
 const {createLand,terrain,roadHeight,lakeWalk,WATER,seedRand}=historical;
 assert.equal(historical.massifFaciesEnabled,false);
 for(let z=-2300;z<=2300;z+=.5)assert.equal(roadHeight(z),old.roadHeight(z));
 assert.deepEqual(lakeWalk(),old.lakeWalk());assert.equal(WATER,old.WATER);
 const r=seedRand(21045);let outside=0,inside=0,min=Infinity,max=0;
 for(let i=0;i<100000;i++){
  const x=-2420+4840*r(),z=-2420+4840*r(),a=old.terrain(x,z),b=terrain(x,z);assert.ok(Number.isFinite(b));
  if(!scarpFootingWeight(x,z)){assert.equal(a,b);outside++;}else{
   assert.equal(a<=WATER,b<=WATER);max=Math.max(max,Math.abs(a-b));min=Math.min(min,b);inside++;
  }
 }
 const A=await snapshot(oldScene.createLand),B=await snapshot(createLand);
 assert.equal(A.size,B.size,'no unrelated instance positions may appear/disappear');
 for(const [id,m] of A)assert.deepEqual(B.get(id),m,'unrelated instance matrix '+id);
 console.log('Exact v50 road/shore, terrain samples outside/inside',outside,inside,'max cliff change [m]',max,'minimum new terrain [m]',min,'unchanged instance placements',A.size);
}finally{if(historical)await historical.close();if(temp)await rm(temp,{recursive:true,force:true});}
