import {test} from 'node:test';
import assert from 'node:assert/strict';
import {terrain,roadX,WATER} from '../dist/world.mjs';
import {wetMeadow,wetMeadowCover,willowGeometry} from '../dist/wet-meadow.mjs';

test('low wet meadow has separated bushes and drifts with road and shallow water clearance',()=>{
 const {shrubs,sedges,sprouts}=wetMeadow(terrain);
 assert.deepEqual(wetMeadow(terrain),{shrubs,sedges,sprouts});
 assert.ok(shrubs.length>=30&&shrubs.length<=40);
 assert.ok(sedges.length>=400&&sedges.length<=570);
 assert.ok(sprouts.length>=60&&sprouts.length<=96);
 for(const [x,y,z,sx] of sprouts){assert.ok(roadX(z)-x>=5.8+.22*sx);assert.ok(Math.abs(y+.025-terrain(x,z))<1e-8);}
 for(const [i,group] of [shrubs,sedges].entries())for(const [x,y,z,sx,az,h] of group){
  const bed=terrain(x,z);
  assert.ok(bed>=WATER+.32&&bed<=WATER+5);
  assert.ok(roadX(z)-x>=7+(i?.37:.85)*sx);
  assert.ok(Math.abs(y-bed+(i?.035:.045))<1e-8);
  assert.ok(h>0&&h<2.05&&az>=0&&az<Math.PI*2);
 }
 for(let i=0;i<shrubs.length;i++)for(let j=i+1;j<shrubs.length;j++){
  const [x,,z,sx]=shrubs[i],[a,,b,w]=shrubs[j];
  assert.ok(Math.hypot(x-a,z-b)>=.77*(sx+w));
 }
 const [x,y,z]=shrubs[0],blocked=wetMeadow(terrain,[[x,y,z,4]]);
 for(const t of [...blocked.shrubs,...blocked.sedges])assert.ok(Math.hypot(t[0]-x,t[2]-z)>4.08);
 assert.equal(wetMeadowCover(roadX(-85),WATER+1,-85),0);
 assert.equal(wetMeadowCover(roadX(-85)-20,WATER-.1,-85),0);
 assert.equal(wetMeadowCover(roadX(385)-20,WATER+1,385),0);
});

test('willow has foliage and rooted branching silhouettes within its 896-triangle budget',()=>{
 const a=willowGeometry(0),b=willowGeometry(1);
 for(const g of [a,b]){
  assert.equal(g.attributes.position.count/3,896);
  assert.equal(g.attributes.position.count,g.attributes.color.count);
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.y<0&&g.boundingBox.max.y>1&&g.boundingBox.max.y<1.8);
  assert.ok(g.boundingBox.min.x<-.5&&g.boundingBox.max.x>.5);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
 }
 assert.notDeepEqual(a.attributes.position.array,b.attributes.position.array);
});

test('wet margin fades rooted foliage before hysteretic distance culling',async()=>{
 const {wetFade,wetMarginVisible}=await import('../dist/wet-meadow.mjs');
 const bounds={minX:-400,maxX:-310,minZ:-175,maxZ:-60};
 assert.equal(wetFade(140),1);assert.equal(wetFade(205),0);
 assert.ok(wetFade(175)>.1&&wetFade(175)<.9);
 assert.ok(wetMarginVisible(-308,-85,bounds,false));
 assert.ok(wetMarginVisible(-400,-390,bounds,true));
 assert.equal(wetMarginVisible(-400,-390,bounds,false),false);
 assert.equal(wetMarginVisible(-400,385,bounds,true),false);
});
