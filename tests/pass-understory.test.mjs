import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX} from '../dist/world.mjs';
import {plantPassGrove} from '../dist/pass-grove.mjs';
import {passUnderstory,passFloorMap,floorWidth,floorHeight,createPassUnderstory,dwarfShrubGeometry} from '../dist/pass-understory.mjs';
const surface=(x,z)=>85+Math.sin(x*.005)*2+Math.cos(z*.012);
const trees=plantPassGrove(surface,[],[]);
test('pass forest floor is anchored under real crowns, nonstacking, dry and excludes the road',()=>{
 const field=passFloorMap(surface,trees),repeat=passFloorMap(surface,trees);
 assert.deepEqual(field,repeat);assert.equal(field.pixels.length,floorWidth*floorHeight);
 const [x,z,w,d]=field.bounds;let inside=0,covered=0;
 for(let j=0;j<floorHeight;j++)for(let i=0;i<floorWidth;i++){
  const px=x+(i+.5)*w/floorWidth,pz=z+(j+.5)*d/floorHeight,p=field.pixels[j*floorWidth+i];
  if(p>0)covered++;
  if(Math.abs(px-roadX(pz))<17)assert.equal(p,0);
  if(trees.some(t=>Math.hypot(t[0]-px,t[2]-pz)<1)){inside++;assert.ok(p>80);}
 }
 assert.ok(inside>50&&covered>2000&&covered<field.pixels.length*.48);
 assert.deepEqual(passFloorMap(surface,[...trees,...trees]).pixels,field.pixels);
 assert.equal(passFloorMap(surface,[]),null);
});
test('understory clusters are deterministic, placed on actual ground, away from trees and road',()=>{
 const rocks=[[trees[0][0]+2,85,trees[0][2]+1,2.5]];
 const a=passUnderstory(surface,trees,trees,rocks),b=passUnderstory(surface,trees,trees,rocks);
 assert.deepEqual(a,b);assert.ok(a.grass.length>900&&a.grass.length<=1440);
 assert.ok(a.ferns.length>50&&a.ferns.length<=112);assert.ok(a.leaves.length>50&&a.leaves.length<=170);
 for(const [x,y,z,w,r,h] of Object.values(a).flat()){
  assert.ok(Math.abs(y+.035-surface(x,z))<1e-9&&w>0&&h>0&&Number.isFinite(r));
  assert.ok(x-roadX(z)<=-20||x-roadX(z)>=137);
  assert.ok(trees.every(([a,,b,v])=>Math.hypot(a-x,b-z)>=v*.07+.35-1e-10));
  assert.ok(rocks.every(([a,,b,v])=>Math.hypot(a-x,b-z)>=v*.96+.40-1e-10));
 }
});
test('bounded three-batch floor detail is hidden outside the pass; ground shader preserves prior hooks',()=>{
 const mat=new T.MeshStandardMaterial(),blades=new T.MeshStandardMaterial(),scene=new T.Scene();
 mat.onBeforeCompile=(shader)=>{shader.fragmentShader='// previous\n'+shader.fragmentShader;};
 const add=(scene,g,m,arr)=>{if(!arr.length)return null;const mesh=new T.InstancedMesh(g,m,arr.length);scene.add(mesh);return mesh;};
 const p=createPassUnderstory(scene,surface,mat,blades,trees,trees,[],add);
 assert.equal(scene.children.length,3);assert.ok(p.count<=1722&&p.triangles<=63000);
 assert.ok(scene.children.every(m=>!m.visible));p.update(roadX(635),635);assert.ok(scene.children.every(m=>m.visible));
 p.update(roadX(-85),-85);assert.ok(scene.children.every(m=>!m.visible));
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 mat.onBeforeCompile(shader);assert.ok(shader.fragmentShader.includes('// previous')&&shader.fragmentShader.includes('wmDuffPhoto'));
 assert.equal(shader.uniforms.wmPassFloor.value.image.width,384);
});

test('low shrub has rooted six-way sprigs within the old 72-face rosette budget',()=>{
 const g=dwarfShrubGeometry(),b=dwarfShrubGeometry();assert.equal(g.attributes.position.count/3,72);
 assert.deepEqual(g.attributes.position.array,b.attributes.position.array);
 g.computeBoundingBox();assert.ok(g.boundingBox.min.y>=0&&g.boundingBox.min.y<.012);
 assert.ok(g.boundingBox.max.y<.45&&g.boundingBox.max.y>.21);
 assert.ok(g.attributes.normal.array.every(Number.isFinite));
});
