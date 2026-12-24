import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {terrain,roadX,WATER} from '../dist/world.mjs';
import {bounds,westernZone,westernTreeline,westernCover,removeExposedWestTree,westSlopePlanting,westCanopyField,createWestStands} from '../dist/western-woodland.mjs';
test('western stands are deterministic and respect the actual surface, road buffer, treeline and rock slopes',()=>{
 const trees=westSlopePlanting(terrain);
 assert.ok(trees.length>6000&&trees.length<8500);
 assert.deepEqual(trees,westSlopePlanting(terrain));
 const occupied=new Set();
 for(const [x,y,z,w,r,h] of trees){
  assert.ok(Math.abs(terrain(x,z)-y-.035)<1e-8);
  assert.ok(roadX(z)-x>165&&x<-440&&x>-1880&&z>-1250&&z<694);
  assert.ok(y>WATER+5&&y<westernTreeline(x,z)+18);
  assert.ok(Math.hypot(terrain(x+3,z)-terrain(x-3,z),terrain(x,z+3)-terrain(x,z-3))/6<=1.48);
  assert.ok(h>6&&h<=26&&w>h&&r>=0&&r<Math.PI*2);
  occupied.add(Math.floor(x/100)+':'+Math.floor(z/100));
 }
 assert.ok(occupied.size>120,'stands should span hills, not form one cluster');
 assert.equal(westSlopePlanting(()=>WATER).length,0);
 assert.equal(westernCover(roadX(225),95,225,.2),0);
 const t=trees[Math.floor(trees.length/2)];
 const blocked=westSlopePlanting(terrain,[],[[t[0],t[1],t[2],15]]);
 assert.ok(blocked.every(([x,,z])=>Math.hypot(x-t[0],z-t[2])>=12.75));
 assert.equal(westernZone(-1200,-200)>0,true);
 assert.equal(removeExposedWestTree(-1200,westernTreeline(-1200,-200)+5,-200,.3),true);
 assert.equal(removeExposedWestTree(-1200,80,-200,.3),false);
});
test('west ground canopy map is tied to actual trees and is zero at road/lake',()=>{
 const ground=()=>WATER+48,x=-1200,z=-200,field=westCanopyField(ground,[[x,67,z,27]]);
 assert.deepEqual(field.bounds,bounds);assert.equal(field.rgba.length,field.width*field.height*4);
 const [xmin,zmin,w,h]=bounds,idx=(x,z)=>4*(Math.floor((z-zmin)/h*field.height)*field.width+Math.floor((x-xmin)/w*field.width));
 assert.ok(field.rgba[idx(x,z)]>80&&field.rgba[idx(x,z)+1]>150);
 assert.equal(field.rgba[idx(-500,-200)],0);
 assert.ok(field.rgba[idx(x+90,z)+1]<10);
});
test('local geometry replaces distant crown exactly once and unloads after teleporting',()=>{
 const scene=new T.Scene(),trees=westSlopePlanting(()=>WATER+50),west=createWestStands(scene,trees);
 const total=()=>scene.children.filter(o=>o.name==='Western woodland stand'||o.name.startsWith('Western local crown')).reduce((a,o)=>a+o.count,0);
 const far=()=>scene.children.filter(o=>o.name==='Western woodland stand').reduce((a,o)=>a+o.count,0);
 assert.equal(total(),trees.length);
 assert.equal(west.triangles,trees.length*18);
 const [x,,z]=trees[Math.floor(trees.length/2)];
 west.update(x,z);assert.ok(west.localCount>15&&west.localCount<=480);
 assert.equal(total(),trees.length);assert.equal(far()+west.localCount,trees.length);
 const local=west.localCount;
 west.update(x+.5,z+.5);assert.equal(west.localCount,local);
 west.update(0,0);assert.equal(west.localCount,0);assert.equal(far(),trees.length);
 west.update(x,z);assert.equal(west.localCount,local);assert.equal(total(),trees.length);
});
