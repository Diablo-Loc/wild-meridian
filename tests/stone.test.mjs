import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stoneGeometry,coastalStones,rockClearance,seatBroadRock,shapeDescentErratic} from '../dist/stone.mjs';
import {terrain,lakeWalk,roadX,WATER} from '../dist/world.mjs';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand} from '../dist/landscape.mjs';
import {scarpFootingWeight} from '../dist/headwall-survey.mjs';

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

test('broad rock seating uses the rotated surface footprint, not just its center',()=>{
 const stone=[13,38,-4,3.2,1.31,2.8],v=stoneGeometry(2).attributes.position.array;
 const slope=(x,z)=>25+.34*x-.72*z;
 const [x,y,z,r,yaw,h]=stone,c=Math.cos(yaw),s=Math.sin(yaw);
 const clearance=base=>{
  let min=Infinity;
  for(let i=0;i<v.length;i+=3){
   const a=r*v[i],b=r*v[i+2];
   min=Math.min(min,base+h*v[i+1]-slope(x+c*a+s*b,z-s*a+c*b));
  }
  return min;
 };
 assert.ok(clearance(y)>.25);
 const seated=seatBroadRock(stone,v,slope);
 assert.ok(seated<y&&Math.abs(clearance(seated)+.44)<1e-8);
 assert.equal(seatBroadRock([x,seated,z,r,yaw,h],v,slope),seated);
 assert.equal(seatBroadRock(stone,v,()=>WATER),y);
});

test('the actual rendered landscape seats previously suspended rocks and keeps authored shoreline stones',async t=>{
 const {openV58Terrain}=await import('../tools/massif-legacy-fixture.mjs');
 const legacy=await openV58Terrain();t.after(legacy.close);
 const {terrain,lakeWalk,scarpFootingWeight,createLand}=legacy;
 const scene=new T.Scene(),{groundSurface,rockCount,shoreRockCount,surveyHiddenRockCount}=createLand(scene);
 const matrix=new T.Matrix4(),point=new T.Vector3(),origin=new T.Vector3();
 const path=lakeWalk(),author=coastalStones(path),near=new Map(author.map(p=>[p[0].toFixed(3)+','+p[2].toFixed(3),p]));
 let found=0,moved=0,movedOutside=0,above=0,largest=0,world=0,dressed=0;
 for(const mesh of scene.children.filter(o=>o.name.startsWith('Stratified rock '))){
  const vertices=mesh.geometry.attributes.position;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);origin.setFromMatrixPosition(matrix);world++;
   const {x,y,z}=origin;
   const match=near.get(x.toFixed(3)+','+z.toFixed(3));
   if(match){found++;assert.ok(Math.abs(match[1]-y)<.00003);continue;}
   const analytic=terrain(x,z);
   const width=Math.hypot(matrix.elements[0],matrix.elements[2]);
   assert.ok(rockClearance(x,z,width,path),'rock center drifted into the road or footpath envelope');
   if((Math.abs(x+496.56)<.02&&Math.abs(z-302.76)<.02)
     ||(Math.abs(x+443.76)<.02&&Math.abs(z-224.43)<.02)){
    const vertical=Math.hypot(matrix.elements[4],matrix.elements[5],matrix.elements[6]);
    assert.ok(width>5.5&&width<6&&vertical>3.5&&vertical<4.9,'route dressing was not applied before instancing');
    dressed++;
   }
   let probe=Infinity;
   for(let j=0;j<vertices.count;j++){
    point.fromBufferAttribute(vertices,j).applyMatrix4(matrix);
    probe=Math.min(probe,point.y-groundSurface(point.x,point.z));
   }
   largest=Math.max(largest,probe);
   if(probe>.25005)above++;
   if(y<analytic-.025){moved++;if(!scarpFootingWeight(x,z))movedOutside++;assert.ok(probe<0&&probe>=-.45);}
   assert.ok(y-analytic<.025);
  }
 }
 assert.equal(world,rockCount);
 assert.equal(found,shoreRockCount);
 assert.equal(dressed,2);
 // Exact pinned v50 rendered 509 moved rocks: 428 outside this new
 // survey and 81 inside. The surveyed terrain now itself matches the drawn
 // triangles, so the inside analytic-vs-mesh displacement is not comparable.
 // Preserve all 428 outside and independently prove no visible rock floats.
 assert.equal(movedOutside,428,'original off-scarp floating-rock corrections changed');
 assert.equal(moved,432,'new seated terrain instances remain deterministic');
 assert.equal(world+surveyHiddenRockCount,2492,'only exposed surveyed rock instances may be intentionally hidden');
 assert.equal(surveyHiddenRockCount,178);
 assert.equal(above,0,`boulders remain suspended more than 25 cm, largest clearance ${largest}`);
});

test('only the two marked descent rocks are resized, turned, and lightened without changing their sites',()=>{
 for(const [x,z] of [[-496.56,302.76],[-443.76,224.43]]){
  const old=[x,40,z,8,1,6,.74],stone=shapeDescentErratic(old);
  assert.equal(stone[0],x);assert.equal(stone[2],z);
  assert.equal(stone[1],old[1],"surface seating, not the art pass, owns the base height");
  assert.ok(stone[3]<old[3]&&stone[5]<old[5]);
  assert.notEqual(stone[4],old[4]);
  assert.ok(stone[6]>.74&&stone[6]<=1.32);
  assert.ok(rockClearance(x,z,stone[3]));
  const neighbor=[x+.05,...old.slice(1)];
  assert.equal(shapeDescentErratic(neighbor),neighbor);
 }
});
