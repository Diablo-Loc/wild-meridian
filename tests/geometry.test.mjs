import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from '../dist/vendor/three.module.min.js';import {createLand,makeCar,makeHiker} from '../dist/landscape.mjs';
import {spawn,stops,terrain} from '../dist/world.mjs';
test('Three.js terrain, vegetation, road, 4x4 and walking model construct from finite geometry',()=>{let scene=new T.Scene(),stats=createLand(scene);assert.ok(stats.treeCount>1000);assert.ok(stats.rockCount>200);assert.ok(stats.grassTriangles<=117800);assert.ok(stats.wetShrubs>=30&&stats.wetShrubs<=40&&stats.wetSedges>=400&&stats.wetSprouts>=60&&stats.wetTriangles<=59000);const car=makeCar(scene),hiker=makeHiker(scene);hiker.userData.step(3,.8);assert.ok(car.userData.parts.length>15);assert.ok(hiker.children.length>5);let meshes=0,tris=0;scene.traverse(o=>{if(!o.isMesh)return;meshes++;let g=o.geometry;for(let el of g.attributes.position.array)assert.ok(Number.isFinite(el));if(o.isInstancedMesh){for(let el of o.instanceMatrix.array)assert.ok(Number.isFinite(el))}tris+=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)});assert.ok(meshes>30&&tris>50000);console.log({meshes,trianglesBeforeCulling:tris,...stats})});

test('forest retains one crown tier per tree and respects a per-view geometry budget',()=>{
 const scene = new T.Scene(), land=createLand(scene), report=[];
 const cam=new T.PerspectiveCamera(67,16/9,.12,10500),frustum=new T.Frustum();
 scene.updateMatrixWorld(true);
 for (const [i,stop] of stops.entries()){
  const {x,z,yaw}=spawn(i);
  land.updateForest(x,z);
  const eye=terrain(x,z)+1.76;
  for (const turn of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
   cam.position.set(x,eye,z);
   cam.lookAt(x+Math.sin(yaw+turn)*80,eye,z-Math.cos(yaw+turn)*80);
   cam.updateMatrixWorld(true);
   frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   let activeCrowns=0,visibleMeshes=0,triangles=0,near=0;
   scene.traverseVisible(o=>{
    if(!o.isInstancedMesh||!o.name.startsWith('Spruce '))return;
    if(o.name.startsWith('Spruce crown'))activeCrowns+=o.count;
    if(o.name==='Spruce crown 0')near+=o.count;
    if(!frustum.intersectsObject(o))return;
    visibleMeshes++;
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*o.count;
   });
   assert.equal(activeCrowns,land.treeCount);
   assert.ok(near>0&&near<180);
   assert.ok(visibleMeshes<85,`spruce draw candidates: ${visibleMeshes}`);
   assert.ok(triangles<385_000,`spruce triangle candidates: ${triangles}`);
   report.push({stop:stop.name,visibleMeshes,triangles,near});
  }
 }
 console.log('Forest per-view maxima',Object.fromEntries(['visibleMeshes','triangles','near'].map(k=>[k,Math.max(...report.map(r=>r[k]))])));
});
