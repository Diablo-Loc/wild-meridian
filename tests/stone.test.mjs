import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stoneGeometry,coastalStones,rockClearance} from '../dist/stone.mjs';
import {terrain,lakeWalk,roadX,WATER} from '../dist/world.mjs';

test('three angular rock variants have closed triangle shells and buried heels',()=>{
 const shapes=[0,1,2].map(stoneGeometry);
 for(const g of shapes){
  const {position,uv,normal}=g.attributes;
  assert.equal(position.count,66*3);
  assert.equal(position.count,uv.count);
  assert.ok([...position.array,...uv.array,...normal.array].every(Number.isFinite));
  const edges=new Map();
  const point=i=>[position.getX(i),position.getY(i),position.getZ(i)].join(',');
  for(let i=0;i<position.count;i+=3)for(const [a,b] of [[i,i+1],[i+1,i+2],[i+2,i]]){
   const k=[point(a),point(b)].sort().join(':'); edges.set(k,(edges.get(k)||0)+1);
  }
  assert.ok([...edges.values()].every(n=>n===2));
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.y<-.4 && g.boundingBox.max.y>.48);
 }
 assert.notDeepEqual(shapes[0].attributes.position.array,shapes[2].attributes.position.array);
});

test('shore stones are terrain-seated and leave the walking ribbon and road clear',()=>{
 const path=lakeWalk(),stones=coastalStones(path),end=path.at(-1);
 assert.equal(stones.length,104);
 assert.equal(stones.filter(p=>p[3]>1).length,5);
 for (const [x,y,z,r] of stones){
  assert.equal(y,terrain(x,z)); assert.ok(y>=WATER-.65);
  assert.ok(rockClearance(x,z,r,path));
 }
 assert.ok(!rockClearance(end.x,end.z,1,path));
 assert.ok(!rockClearance(roadX(end.z),end.z,1,path));
 assert.deepEqual(stones,coastalStones(path));
});
