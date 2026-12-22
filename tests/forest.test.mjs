import {test} from 'node:test';
import {Scene} from '../dist/vendor/three.module.min.js';
import assert from 'node:assert/strict';
import {buildForest,spruceGeometry,spruceLevel} from '../dist/forest.mjs';

test('three spruce levels keep proportional silhouettes, close trunks and roots',()=>{
 const levels=[0,1,2].map(n=>spruceGeometry(n));
 const count=l=>l.foliage.attributes.position.count/3;
 assert.ok(count(levels[0])>count(levels[1])*3);
 assert.ok(count(levels[2])<50);
 for(const {foliage} of levels){
  foliage.computeBoundingBox();
  assert.ok(foliage.boundingBox.max.y>=1);
  assert.ok(foliage.boundingBox.min.y>.11);
  assert.ok(foliage.boundingBox.getSize(foliage.boundingBox.min.clone()).x>.23);
 }
 const bark=levels[0].bark;
 assert.ok(bark.attributes.position.count===bark.attributes.uv.count);
 bark.computeBoundingBox();
 assert.ok(bark.boundingBox.min.y<0 && bark.boundingBox.max.y>=1);
 assert.notDeepEqual(spruceGeometry(0,913).foliage.attributes.position.array,levels[0].foliage.attributes.position.array);
});

test('LOD hysteresis handles crossing and teleporting in either direction',()=>{
 assert.equal(spruceLevel(95,0),0); assert.equal(spruceLevel(120,0),1);
 assert.equal(spruceLevel(95,1),1); assert.equal(spruceLevel(70,1),0);
 assert.equal(spruceLevel(450,1),1); assert.equal(spruceLevel(450,2),2);
 assert.equal(spruceLevel(700,0),2); assert.equal(spruceLevel(0,2),0);
});

test('close crowns use narrow sprays without increasing triangle count',()=>{
 for(const seed of [72,7201,14330]){
  const p=spruceGeometry(0,seed).foliage.attributes.position.array;
  assert.equal(p.length/9,1204);
  let projected=0,largest=0;
  // Sum projected triangle areas, excluding the four leader triangles.
  for(let i=0;i<p.length-36;i+=9){
   const ax=p[i+3]-p[i],az=p[i+5]-p[i+2];
   const bx=p[i+6]-p[i],bz=p[i+8]-p[i+2];
   const area=Math.abs(ax*bz-az*bx)/2;
   projected+=area;largest=Math.max(largest,area);
  }
  assert.ok(largest<.0012,'a broad plate has returned to the crown');
  assert.ok(projected>.17&&projected<.23,'shoots must retain crown volume without becoming a sheet');
 }
});

test('mature spruce geometry fills a broader, layered crown with no new assets',()=>{
 const seed=7261,old=spruceGeometry(0,seed),grown=spruceGeometry(0,seed,true);
 for(const g of [old.foliage,grown.foliage])g.computeBoundingBox();
 const b0=old.foliage.boundingBox,b1=grown.foliage.boundingBox;
 assert.equal(b0.max.y,b1.max.y);
 assert.ok(b1.max.x-b1.min.x>(b0.max.x-b0.min.x)*1.1);
 assert.ok(grown.foliage.attributes.position.count>old.foliage.attributes.position.count*1.26);
 assert.ok(grown.foliage.attributes.position.count/3<2400);
});

test('only the closest stems use full bough detail inside a mixed cell',()=>{
 const scene=new Scene();
 const forest=buildForest(scene,[[12,30,20,14,0],[128,32,18,11,0],[310,34,20,16,0]]);
 const active=()=>[0,1,2].map(level=>scene.children.filter(o=>o.visible&&o.name==='Spruce crown '+level)
  .reduce((sum,o)=>sum+o.count,0));
 forest.update(0,0);assert.deepEqual(active(),[1,2,0]);
 forest.update(35,0);assert.deepEqual(active(),[1,2,0]);
 forest.update(65,0);assert.deepEqual(active(),[2,1,0]);
 forest.update(30,0);assert.deepEqual(active(),[2,1,0]);
 forest.update(0,0);assert.deepEqual(active(),[1,2,0]);
 forest.update(1100,0);assert.deepEqual(active(),[0,0,3]);
 forest.update(0,0);assert.deepEqual(active(),[1,2,0]);
});

test('far crown retains 28 triangles with closed six-sided silhouettes',()=>{
 for(const seed of [72,7201,14330]){
  const p=spruceGeometry(2,seed).foliage.attributes.position.array;
  assert.equal(p.length/9,28);
  for(let ring=0;ring<4;ring++)for(let side=0;side<6;side++){
   const face=(ring*6+side)*9,next=(ring*6+(side+1)%6)*9;
   assert.deepEqual(p.slice(face+3,face+6),p.slice(next,next+3));
   assert.deepEqual(p.slice(face+6,face+9),p.slice(next+6,next+9));
  }
 }
});
