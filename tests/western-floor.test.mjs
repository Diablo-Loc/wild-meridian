import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {terrain,roadX,WATER} from '../dist/world.mjs';
import {westCanopyField,westSlopePlanting} from '../dist/western-woodland.mjs';
import {forestFloorField,installWestForestFloor,createWestFloorGrass,westGrassLimits} from '../dist/western-floor.mjs';
import {fieldOrigin,sampleHeights,rasterShade,indexShadowCasters} from '../dist/woodland-shadow-raster.mjs';

test('western forest ground is spatially tied to actual dry slopes and real photo textures',()=>{
 const ground=()=>WATER+65,x=-1400,z=-250,trees=[[x,84,z,25,0,21]];
 const initial=westCanopyField(ground,trees),field=forestFloorField(ground,initial);
 assert.ok(field.coverAt(x,z)[0]>.40&&field.coverAt(x,z)[1]>.65);
 assert.equal(field.coverAt(roadX(-85),-85)[0],0);
 assert.deepEqual(field.coverAt(0,0),[0,0,0]);
 const submerged=forestFloorField(()=>WATER,westCanopyField(()=>WATER,trees));
 assert.equal(submerged.coverAt(x,z)[0],0);
 const mat=new T.MeshStandardMaterial(),shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <metalnessmap_fragment>\n#include <clearcoat_normal_fragment_begin>\n#include <opaque_fragment>'};
 installWestForestFloor(mat,field);mat.onBeforeCompile(shader);
 assert.ok(shader.fragmentShader.includes('texture2D(map,p/2.15)'));
 assert.ok(shader.fragmentShader.includes('wmMeadowColor,p/2.0'));
 assert.ok(shader.fragmentShader.includes('roughnessFactor,.995'));
 assert.ok(shader.fragmentShader.includes('directSpecular+reflectedLight.indirectSpecular'));
 assert.equal(shader.uniforms.wmWestFloor.value.image.data.length,field.rgba.length);
});
test('western understory is rooted, locally bounded and stable across re-entry',()=>{
 const trees=westSlopePlanting(terrain),field=forestFloorField(terrain,westCanopyField(terrain,trees)),scene=new T.Scene();
 const grass=createWestFloorGrass(scene,terrain,field,trees,[]),x=-1400,z=-250;grass.update(x,z);
 const counts=[grass.near,grass.far];assert.ok(counts[0]>500&&counts[0]<=westGrassLimits.near);assert.ok(counts[1]>300&&counts[1]<=westGrassLimits.far);
 const point=new T.Vector3(),matrix=new T.Matrix4();
 for(const mesh of scene.children)for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix);
  assert.ok(Math.abs(point.y+.026-terrain(point.x,point.z))<.002);
  assert.ok(Math.abs(point.x-roadX(point.z))>=165);
 }
 grass.update(x+.7,z);assert.deepEqual([grass.near,grass.far],counts);
 grass.update(roadX(-85),-85);assert.deepEqual([grass.near,grass.far],[0,0]);
 grass.update(x,z);assert.deepEqual([grass.near,grass.far],counts);
});
test('western caster index matches complete raster and overlap across two recenter steps',()=>{
 const trees=westSlopePlanting(terrain),index=indexShadowCasters(trees),sun=[.6,.8,0],n=128,origin=fieldOrigin(-1400,-250),other=fieldOrigin(-1380,-250),third=fieldOrigin(-1360,-250);
 let previous=null;
 for(const o of [origin,other,third]){
  const local=index.query(o),heights=sampleHeights(o,terrain,n),a=new Uint8Array(n*n),b=a.slice();
  assert.ok(local.length>100&&local.length<1400,'bounded local bin query');
  assert.equal(new Set(local).size,local.length);
  rasterShade(a,o,heights,trees,sun,n);rasterShade(b,o,heights,local,sun,n);
  assert.deepEqual(a,b);assert.ok(a.some(v=>v>120));
  if(previous)for(let j=0;j<n;j++)for(let i=16;i<n;i++)assert.equal(previous[j*n+i],a[j*n+i-16]);
  previous=a;
 }
 assert.equal(index.query(fieldOrigin(300,-85)).length,0);
});
