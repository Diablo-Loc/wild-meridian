import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {WATER,terrain} from '../dist/world.mjs';
import {eastBounds,eastTreeline,eastWoodlandCover,eastPlanting,eastCanopyField,createEastStands,installEastForestFloor} from '../dist/eastern-woodland.mjs';
test('far-shore forest is deterministic, seats on land and avoids exposed cliffs',()=>{
 const trees=eastPlanting(terrain);
 assert.ok(trees.length>6300&&trees.length<7800);
 assert.deepEqual(trees,eastPlanting(terrain));
 const cells=new Set();
 for(const [x,y,z,w,a,h] of trees){
  assert.ok(Math.abs(terrain(x,z)-y-.035)<1e-9);
  assert.ok(y>WATER+4-.035&&y<eastTreeline(x,z)+14);
  const s=Math.hypot(terrain(x+2,z)-terrain(x-2,z),terrain(x,z+2)-terrain(x,z-2))/4;
  assert.ok(s<=1.48);
  assert.ok(w>h&&h>6&&h<=27&&a>=0&&a<2*Math.PI);
  cells.add(Math.floor(x/100)+':'+Math.floor(z/100));
 }
 assert.ok(cells.size>90);
 assert.equal(eastPlanting(()=>WATER).length,0);
 assert.equal(eastWoodlandCover(1020,460,-600,.1),0);
 assert.equal(eastWoodlandCover(1020,95,-600,1.6),0);
 assert.equal(eastWoodlandCover(-300,95,-600,.1),0);
 const p=trees.at(850),blocked=eastPlanting(terrain,[],[[p[0],p[1],p[2],18]]);
 assert.ok(blocked.every(([x,,z])=>Math.hypot(x-p[0],z-p[2])>=18*.86));
});
test('east canopy ground field tracks actual shade without painting water',()=>{
 const x=1120,z=-500,field=eastCanopyField(()=>100,[[x,100,z,24]]);
 assert.deepEqual(field.bounds,eastBounds);
 assert.equal(field.rgba.length,field.width*field.height*4);
 const [xmin,zmin,w,d]=eastBounds;
 const i=(a,b)=>4*(Math.floor((b-zmin)/d*field.height)*field.width+Math.floor((a-xmin)/w*field.width));
 assert.ok(field.rgba[i(x,z)]>15&&field.rgba[i(x,z)+1]>140);
 assert.equal(field.rgba[i(x+80,z)],0);
 const water=eastCanopyField(()=>WATER,[[x,100,z,24]]);
 assert.equal(water.rgba[i(x,z)],0);
 const mat=new T.MeshStandardMaterial();installEastForestFloor(mat,field);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <metalnessmap_fragment>'};
 mat.onBeforeCompile(shader,null);
 assert.match(shader.fragmentShader,/texture2D\(map,vEastXZ\/3.3\)/);
});
test('east stands are photo-card budgeted and never double the local canopy',()=>{
 const scene=new T.Scene(),plants=eastPlanting(()=>100),layer=createEastStands(scene,plants);
 const count=()=>scene.children.filter(o=>o.name==='Eastern woodland stand'||o.name.startsWith('Eastern local crown')).reduce((s,x)=>s+x.count,0);
 assert.equal(count(),plants.length);assert.equal(layer.triangles,18*plants.length);
 const [x,,z]=plants[Math.floor(plants.length/2)];layer.update(x,z);assert.ok(layer.localCount>10&&layer.localCount<=480);
 assert.equal(count(),plants.length);
 layer.update(-300,-80);assert.equal(layer.localCount,0);assert.equal(count(),plants.length);
});
