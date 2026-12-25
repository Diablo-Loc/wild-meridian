import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statSync,readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.min.js';
import {terrain,WATER,roadX,roadHeight,lakeWalk,seedRand} from '../dist/world.mjs';
import {scarpBounds,scarpInfluence,scarpFootingWeight,surveyHeight} from '../dist/headwall-survey.mjs';
import {groundX,groundZ,gridSegments,gridCell} from '../dist/ground-grid.mjs';
import {createLand} from '../dist/landscape.mjs';
import {scarpRayDistances,horizonRay} from '../dist/lake-horizon.mjs';
import {relief} from '../dist/media/headwall-survey/relief.mjs';

test('CC0 local survey heights, reflectance and normals are finite with bounded storage',()=>{
 const d=new URL('../dist/media/headwall-survey/',import.meta.url),b=Buffer.from(relief,'base64');
 assert.equal(b.length,2*scarpBounds.nx*scarpBounds.nz);
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<b.length;i+=2){const y=b.readInt16LE(i)*.5;lo=Math.min(lo,y);hi=Math.max(hi,y);}
 assert.ok(lo>40&&hi>570&&hi<800);
 assert.ok(statSync(new URL('facets.webp',d)).size+statSync(new URL('relief.mjs',d)).size<1400000);
 assert.match(readFileSync(new URL('SOURCE.md',d),'utf8'),/CC0 1.0 Universal/);
 for(let i=0;i<gridSegments;i++)assert.ok(groundX(i+1)>groundX(i)&&groundZ(i+1)>groundZ(i));
 const k=seedRand(5623);let amplitude=0;
 for(let i=0;i<14000;i++){const x=1160+990*k(),z=-1410+2070*k(),y=surveyHeight(x,z);assert.ok(Number.isFinite(y)&&y>=lo&&y<=hi);amplitude=Math.max(amplitude,Math.abs(y-surveyHeight(x+25,z+25)));}
 assert.ok(amplitude>70,'measured terrain contains actual sharp relief rather than a smooth synthetic plane');
});
test('road, shoreline and the lower glacial basin are exactly outside the footprint',()=>{
 for(let z=-2300;z<=2300;z+=5){const x=roadX(z);assert.equal(scarpFootingWeight(x,z),0);assert.equal(scarpInfluence(x,z),0);assert.equal(terrain(x,z),roadHeight(z));}
 for(const p of lakeWalk())assert.equal(scarpFootingWeight(p.x,p.z),0);
 for(let z=-1200;z<=900;z+=27)for(let x=-2200;x<=1070;x+=37)assert.equal(scarpInfluence(x,z)+scarpFootingWeight(x,z),0);
});
test('actual scene bedrock triangles stay in exact contact with terrain collision and planted trunks',t=>{
 const scene=new T.Scene(),stats=createLand(scene),ground=scene.children.find(o=>o.geometry?.attributes.position?.count===66049);
 assert.ok(ground?.material&&ground.material.transparent===false);assert.equal(ground.geometry.index.count,256*256*6);
 const r=seedRand(735028);let max=0,min=Infinity;
 for(let i=0;i<6000;i++){
  const x=1151+(2149-1151)*r(),z=-1409+(659+1409)*r();
  assert.equal(scarpFootingWeight(x,z),1);
  const y=terrain(x,z),h=stats.groundSurface(x,z);
  max=Math.max(max,Math.abs(y-h));min=Math.min(min,h);
 }
 assert.ok(max<.002,'actual render/collision residual '+max);assert.ok(min>WATER+4,'no lake seam or hidden water surface in scarp footprint');
 // Broad/mid spruce matrices record world-space feet, including instances
 // initially hidden by LOD. Other planted vegetation already uses groundSurface.
 let count=0,worst=0;const m=new T.Matrix4(),v=new T.Vector3(),seen=new Set();
 for(const o of scene.children)if(o.isInstancedMesh&&/^Spruce bark/.test(o.name))for(let i=0;i<o.count;i++){
  o.getMatrixAt(i,m);v.setFromMatrixPosition(m);
  if(scarpFootingWeight(v.x,v.z)!==1)continue;
  const id=v.x.toFixed(3)+':'+v.z.toFixed(3);if(seen.has(id))continue;seen.add(id);
  const d=v.y-stats.groundSurface(v.x,v.z);count++;worst=Math.max(worst,Math.abs(d));
  assert.ok(d>=-.52&&d<.06,JSON.stringify({x:v.x,z:v.z,rootOffset:d}));
 }
 assert.ok(count>4);t.diagnostic('mesh/physics max residual '+max.toFixed(6)+' m; '+count+' unique tree feet, max embedded depth '+worst.toFixed(4)+' m');
});
test('exact modified terrain edges join the horizon envelope; no stale reflection of removed block',()=>{
 let changed=0;
 for(const [x,z] of [[-270,-90],[50,-430],[390,-80],[750,270]])for(let a=Math.PI/4;a<=Math.PI*3/4;a+=.033){
  const dx=Math.sin(a),dz=-Math.cos(a),ds=scarpRayDistances(x,z,dx,dz),[slope]=horizonRay(x,z,a);
  if(ds.length<2)continue;
  let m=-1;for(const d of ds)m=Math.max(m,(terrain(x+dx*d,z+dz*d)-WATER)/d);
  assert.ok(slope+1e-8>=Math.min(.88,m));changed++;
 }
 assert.ok(changed>100);
});
