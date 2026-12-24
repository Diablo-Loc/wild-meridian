import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX,WATER} from '../dist/world.mjs';
import {passZone,passExtraTrees,passGroundField,passGrassGeometry,createPassGrass,grassLimits} from '../dist/pass-biome.mjs';
const ground=()=>WATER+50;
test('new mature trees are grouped, set back from road and avoid established trunks',()=>{
 const base=Array.from({length:20},(_,i)=>{const z=550+i*6;return [roadX(z)-56,WATER+50,z,15];});
 const trees=passExtraTrees(ground,base,[]);
 assert.ok(trees.length>=45&&trees.length<=100);
 assert.deepEqual(trees,passExtraTrees(ground,base,[]));
 for(const [x,y,z,w] of trees){
  assert.ok(roadX(z)-x>=18+w*.25);
  assert.equal(y,WATER+50-.035);
  assert.ok(base.every(([X,,Z,W])=>Math.hypot(x-X,z-Z)>=Math.max(1.4,W*.15)+Math.max(1.6,w*.15)-1e-7));
 }
 assert.equal(passExtraTrees(()=>WATER,base,[]).length,0);
});
test('forest floor zone protects road, water, east parking and unrelated terrain',()=>{
 const z=633,x=roadX(z)-30;
 assert.ok(passZone(x,z,WATER+50)>.9);
 assert.equal(passZone(roadX(z),z,WATER+50),0);
 assert.equal(passZone(roadX(z)+40,z,WATER+50),0);
 assert.equal(passZone(x,z,WATER),0);
 assert.equal(passZone(roadX(-85)-30,-85,WATER+50),0);
 const field=passGroundField(ground,[[x,WATER+50,z,18]]);
 assert.equal(field.map.length,570*310*4);
 assert.ok(field.coverAt(x,z,WATER+50)[2]>.7);
 assert.ok(field.coverAt(x,z,WATER+50)[1]<field.coverAt(x-20,z,WATER+50)[1]);
});
test('dense ground geometry is bounded, stable and culls away from the pass',()=>{
 const x=roadX(635)-8,z=635,field=passGroundField(ground,[]),scene=new T.Scene();
 const near=passGrassGeometry(),far=passGrassGeometry(92071,true);
 assert.equal(near.attributes.position.count/3,36);assert.equal(far.attributes.position.count/3,7);
 assert.ok(near.attributes.position.array.every(Number.isFinite));
 const grass=createPassGrass(scene,ground,field,[],[]);
 grass.update(x,z);
 assert.ok(grass.near>1800&&grass.near<=grassLimits.near);
 assert.ok(grass.far>1500&&grass.far<=grassLimits.far);
 const a=[grass.near,grass.far];grass.update(x+.1,z);assert.deepEqual([grass.near,grass.far],a);
 grass.update(roadX(-85),-85);assert.equal(grass.near,0);assert.equal(grass.far,0);
 grass.update(x,z);assert.deepEqual([grass.near,grass.far],a);
});
test('only definitely collapsed old grass roots are omitted; removal restores exact legacy list',()=>{
 const x=roadX(635)-8,z=635,field=passGroundField(ground,[]),scene=new T.Scene(),grass=createPassGrass(scene,ground,field,[],[]);
 const mesh=scene.children.find(o=>o.name.includes('dense near')),matrix=new T.Matrix4(),v=new T.Vector3();
 const points=()=>{const out=[];for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix);out.push(v.toArray());}return out;};
 grass.update(x,z);const full=points(),far=grass.far;grass.setReplacementCoverage(x,z,14.1);grass.update(x,z);const compact=points();
 assert.ok(grass.near<full.length-100);assert.equal(grass.far,far);assert.deepEqual(compact,full.filter(([X,,Z])=>Math.hypot(X-x,Z-z)>=14.1-3.9-.0001));
 grass.setReplacementCoverage(x,z,0);grass.update(x,z);assert.deepEqual(points(),full);
});
