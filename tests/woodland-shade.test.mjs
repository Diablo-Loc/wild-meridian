import {test} from 'node:test';
import assert from 'node:assert/strict';
import {woodlandStrength,fieldOrigin,fieldSize,cell,shift,receivingHeight,crownRay,sampleHeights,rasterShade} from '../dist/woodland-shade.mjs';
import {roadX,roadHeight,WATER} from '../dist/world.mjs';
const sample=(data,origin,x,z,n=256)=>data[Math.floor((z-origin[1])*n/fieldSize)*n+Math.floor((x-origin[0])*n/fieldSize)];
test('3D spruce shadow lies opposite sun, respects receiver height and fades at night/mist',()=>{
 const tree=[0,30,0,15,0,15],sun=[.6,.8,0];
 assert.ok(crownRay(tree,sun,-6,30,0)>.65);
 assert.equal(crownRay(tree,sun,6,30,0),0);
 assert.equal(crownRay(tree,sun,-6,50,0),0);
 assert.equal(crownRay(tree,sun,-60,30,0),0);
 assert.equal(woodlandStrength(.08,0),0);
 assert.equal(woodlandStrength(-.4,0),0);
 assert.ok(woodlandStrength(.8,0)>.55&&woodlandStrength(.8,0)<.65);
 assert.ok(woodlandStrength(.8,1)<.14);
});
test('raster is bounded, nonstacking, stable in the overlapping snapped world area',()=>{
 const trees=[[0,30,0,15,0,15],[7,30,4,11,0,11]],sun=[.6,.8,0];
 const origin=fieldOrigin(0,0),other=fieldOrigin(shift,0);
 assert.equal(shift/cell,32);assert.equal(origin[0]+shift,other[0]);
 const a=new Uint8Array(256**2),b=a.slice(),c=a.slice();
 const heights=sampleHeights(origin,()=>30),otherHeights=sampleHeights(other,()=>30);
 const stats=rasterShade(a,origin,heights,trees,sun);
 assert.equal(stats.used,2);assert.ok(stats.samples>0&&stats.samples<4000);
 rasterShade(b,origin,heights,[...trees,...trees],sun);assert.deepEqual(b,a);
 rasterShade(c,other,otherHeights,trees,sun);
 for(let j=0;j<256;j++)for(let i=32;i<256;i++)assert.equal(a[j*256+i],c[j*256+i-32]);
 assert.ok(sample(a,origin,-5,0)>150);
 assert.equal(sample(a,origin,20,0),0);
 const water=sampleHeights(origin,()=>WATER);rasterShade(b,origin,water,trees,sun);assert.ok(b.every(v=>v===0));
});
test('road receiver uses crown skin elevation, terrain uses drawn surface',()=>{
 const z=385,x=roadX(z),flat=()=>999;
 assert.ok(Math.abs(receivingHeight(flat,x,z)-roadHeight(z)-.112)<1e-10);
 assert.ok(receivingHeight(flat,x+5,z)<receivingHeight(flat,x,z));
 assert.equal(receivingHeight(flat,x+6,z),999);
});
import {createWoodlandShade} from '../dist/woodland-shade.mjs';
import * as T from '../dist/vendor/three.module.min.js';
test('worker starts only in daylight, coalesces requests and installs one shared receiver after valid data',()=>{
 const prior=globalThis.Worker,workers=[];
 globalThis.Worker=class{
  constructor(){this.messages=[];workers.push(this);}
  postMessage(value){this.messages.push(value);}
  terminate(){this.terminated=true;}
 };
 try{
  const a=new T.MeshStandardMaterial(),b=new T.MeshStandardMaterial(),old=a.customProgramCacheKey();
  const vertices=new Float32Array(3*257**2),field=createWoodlandShade([],vertices,[a,b,a]);
  field.update(0,0,{x:0,y:.08,z:-.99},0);
  assert.equal(workers.length,0);assert.equal(a.customProgramCacheKey(),old);
  field.update(0,0,{x:.6,y:.8,z:0},0);
  const w=workers[0];assert.equal(w.messages.length,2);assert.notEqual(w.messages[0].ground,vertices);
  field.update(20,0,{x:.6,y:.8,z:0},0);
  assert.equal(w.messages.length,2,'must coalesce while worker busy');
  w.onmessage({data:{pixels:new Uint8Array(256**2),used:9}});
  assert.equal(field.updates,1);assert.equal(field.count,9);assert.equal(w.messages.length,3);
  const shader=()=>({uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <lights_fragment_end>'});
  const s=shader(),t=shader();a.onBeforeCompile(s);b.onBeforeCompile(t);
  assert.equal(s.uniforms.wmWoodlandMap.value,t.uniforms.wmWoodlandMap.value);
  assert.ok(s.vertexShader.includes('instanceMatrix*wmTreeReceiver'));
  assert.ok(s.fragmentShader.includes('reflectedLight.directDiffuse*='));
  assert.equal(s.uniforms.wmWoodlandStrength.value,0);
  const key=a.customProgramCacheKey();
  w.onmessage({data:{pixels:new Uint8Array(256**2),used:10}});
  field.update(20,0,{x:.6,y:.8,z:0},0);
  assert.ok(s.uniforms.wmWoodlandStrength.value>.5);assert.equal(a.customProgramCacheKey(),key);
  field.update(20,0,{x:0,y:-.1,z:-.99},0);
  assert.equal(s.uniforms.wmWoodlandStrength.value,0);
  field.dispose();assert.ok(w.terminated);
 }finally{if(prior===undefined)delete globalThis.Worker;else globalThis.Worker=prior;}
});
