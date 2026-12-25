import test from'node:test';import assert from'node:assert/strict';
import * as T from'../dist/vendor/three.module.min.js';
import{roadX}from'../dist/world-core.mjs';
import{axisBounds,stripAxis,classifyTriangle,partition,createTerrainSplit,bakeContacts,enhanceGravelShader,enhanceHumusShader}from'../dist/terrain-specializer.mjs';
test('monotonic authored two road cubics and quantized strip preserve interval bounds',()=>{
 let prev=Infinity,oldStrip=Infinity;for(let z=410;z<=810;z+=.02){const a=roadX(z),b=stripAxis(z);assert.ok(a<=prev+1e-7&&b<=oldStrip+1e-7);prev=a;oldStrip=b;}
 for(let z=480;z<737;z+=.33){const [lo,hi,ls,hs]=axisBounds(z,z+.7);for(let q=0;q<=1;q+=.2){const Z=z+.7*q;assert.ok(roadX(Z)>=lo&&roadX(Z)<=hi&&stripAxis(Z)>=ls&&stripAxis(Z)<=hs);}}
});
const tri=(d,z=635,y=78,dy=0)=>{const x=roadX(z)-d;return [x,y,z,x+.15,y+dy,z,x,y,z+.15];};
test('whole plateau triangles only, every original vertex and wound index retained exactly once',()=>{
 const p=new T.Float32BufferAttribute([...tri(22),...tri(7),...tri(4),...tri(22,635,78,2),...tri(22,479.9),...tri(22,635,225)],3);
 const k=Array.from({length:6},(_,i)=>classifyTriangle(p,3*i,3*i+1,3*i+2));assert.deepEqual(k,[1,0,2,0,0,0]);
 const g=new T.BufferGeometry();g.setAttribute('position',p);g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(18*3),3));g.setIndex(Array.from({length:18},(_,i)=>i));const a=partition(g);assert.deepEqual(a.counts,[4,1,1]);assert.equal(g.groups.length,0);assert.equal(a.geo.attributes.position,p);assert.equal(a.geo.attributes.normal,g.attributes.normal);
 const pairs=v=>Array.from({length:v.length/3},(_,i)=>Array.from(v.slice(i*3,i*3+3)).join(',')).sort();
 assert.deepEqual(pairs(g.index.array),pairs(a.geo.index.array));assert.equal(createTerrainSplit(g,new T.MeshStandardMaterial()),null);
});
test('actual contact footprints modify only unused alpha, soft local footprint bounded at atlas edge',()=>{
 const map=new Uint8Array(12*10*4);for(let i=0;i<map.length;i+=4){map.set([i%251,38,63,255],i);}const old=map.slice(),f={map,bounds:[0,0,12,10]};
 assert.equal(bakeContacts(f,[{x:5.5,z:4.5,rx:1.4,rz:.9,angle:.2,strength:.55},{x:200,z:200,rx:1,rz:1,angle:0,strength:.6}]),1);
 let changed=0;for(let i=0;i<map.length;i+=4){assert.deepEqual(map.slice(i,i+3),old.slice(i,i+3));changed+=Number(map[i+3]!==255);}
 assert.ok(changed>1&&changed<30);assert.ok(map[(4*12+5)*4+3]<150);assert.equal(map[3],255);
});
test('correct photographed gravel normal dominates in same sample; incomplete source remains exact',()=>{
 const a='vec2 mineralN=mix(stoneN.xy,(fine.gb*2.-1.),.20);';assert.match(enhanceGravelShader(a),/\.76\)\*1\.18/);assert.equal(enhanceHumusShader('unavailable original dependencies'),'unavailable original dependencies');
});
