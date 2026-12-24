import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {lakeWalk,terrain,WATER,roadX} from '../dist/world.mjs';
import {coastalStones} from '../dist/stone.mjs';
import {trailBounds,trailCoverage} from '../dist/lakeside-trail.mjs';
import {shoreFloorBounds,shoreFloorWeights,shorePebbles,pebbleGeometry,createShoreFloor,installShoreFloor} from '../dist/shore-floor.mjs';
test('mineral sediment is bounded, dry-to-wet and absent outside the bay',()=>{
 const b=shoreFloorBounds(),x=b.x+2,z=b.z;
 assert.ok(shoreFloorWeights(b,x,WATER+.25,z).gravel>.5);
 assert.ok(shoreFloorWeights(b,x,WATER+.25,z).wet>shoreFloorWeights(b,x,WATER+1.4,z).wet);
 assert.equal(shoreFloorWeights(b,b.x-70,WATER+1,z).gravel,0);
 assert.equal(shoreFloorWeights(b,x,WATER-1,z).gravel,0);
 assert.equal(shoreFloorWeights(b,x,WATER+3,z).gravel,0);
 assert.equal(shoreFloorWeights(b,x,WATER+1,z+60).gravel,0);
});
test('rounded pebble placement follows surface, keeps deck and trail clear',()=>{
 const path=lakeWalk(),b=shoreFloorBounds(path),trail=trailBounds(path),rocks=coastalStones(path),stones=shorePebbles(terrain,rocks,path);
 assert.ok(stones.length>5500&&stones.length<9500);assert.deepEqual(stones,shorePebbles(terrain,rocks,path));
 for(const [x,y,z,r,,h,stretch,wet] of stones){
  assert.ok(Math.abs(y+.012+h*.16-terrain(x,z))<1e-9);
  assert.ok(terrain(x,z)>=WATER+.075&&x-roadX(z)>=10.5);
  assert.ok(!(x>b.x-5.1&&x<b.x+.5&&Math.abs(z-b.z)<2.0));
  assert.ok(trailCoverage(trail,x,z)<=.45);
  assert.ok(r>=.020&&r<=.188&&h<=r*.79&&stretch>=.64&&stretch<=.89&&wet>=0&&wet<=1);
  assert.ok(rocks.every(([X,,Z,R])=>Math.hypot(x-X,z-Z)>=R*1.1+r-1e-8));
 }
 assert.equal(shorePebbles(()=>WATER,rocks,path).length,0);
 for(let j=0;j<2;j++){const g=pebbleGeometry(j);assert.equal(g.attributes.position.count/3,80);assert.equal(g.attributes.color.count,g.attributes.position.count);assert.ok([...g.attributes.position.array,...g.attributes.normal.array].every(Number.isFinite));}
});
test('photo hook reuses the shoulder sampler and limits pebble geometry to nearby camera',()=>{
 const scene=new T.Scene(),material=new T.MeshStandardMaterial(),s=createShoreFloor(scene,terrain,coastalStones(),material);
 assert.equal(s.active,false);assert.equal(s.count,0);s.activate();assert.equal(s.active,true);s.activate();
 const b=shoreFloorBounds();s.update(b.x,b.z);assert.ok(s.count>800&&s.count<=2500);assert.equal(s.triangles,s.count*80);
 assert.equal(scene.children.length,2);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <metalnessmap_fragment>\n#include <clearcoat_normal_fragment_begin>'};
 material.onBeforeCompile(shader,null);assert.match(shader.fragmentShader,/texture2D\(wmShoulderPhoto,mineralLocal\/1.8\)/);
 assert.equal(Object.keys(shader.uniforms).length,1);
 s.update(-600,635);assert.equal(s.count,0);assert.ok(scene.children.every(o=>!o.visible));
 s.update(b.x,b.z);assert.ok(s.count>800);
});
