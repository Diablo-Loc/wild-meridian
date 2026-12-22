import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {roadDelineators,roadDelineatorGeometry,scenicSignPlacements,scenicSignGeometry,createScenicSignAtlas,buildRoadFurniture,scenicSignFill} from '../dist/road-furniture.mjs';
import {roadX,terrain,WATER,LAKE_WALK_Z,stops} from '../dist/world.mjs';

test('delineators keep a bounded route budget, dry shoulder clearance and an open lakeside walk',()=>{
 const p=roadDelineators(terrain);
 assert.ok(p.length>=210&&p.length<=260);
 assert.deepEqual(p,roadDelineators(terrain));
 for(const a of p){
  assert.ok(Math.abs(a.x-roadX(a.z))>=6.19);
  assert.ok(a.ground>WATER+.35&&Math.abs(a.y-a.ground+.055)<.0001);
  assert.ok(Number.isFinite(a.yaw));
  if(a.side===1){
   assert.ok(Math.abs(a.z-LAKE_WALK_Z)>=10);
   assert.ok(stops.every(s=>Math.abs(a.z-(s.z-8))>=5.2));
  }
 }
 const z=p.filter(a=>a.side===-1).map(a=>a.z);
 const steps=z.slice(1).map((v,i)=>v-z[i]);
 assert.ok(Math.min(...steps)<35&&Math.max(...steps)<=43.01);
});
test('marker geometry has tapered sections, colored panels and a small budget',()=>{
 const g=roadDelineatorGeometry(),p=g.attributes.position;
 assert.equal(p.count/3,32);
 assert.equal(p.count,g.attributes.color.count);
 assert.ok(p.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite));
 g.computeBoundingBox();assert.ok(g.boundingBox.min.y===0&&g.boundingBox.max.y>1&&g.boundingBox.max.y<1.1);
 assert.ok(g.boundingBox.max.x-g.boundingBox.min.x<.2);
});
test('four sign boards use correct fictional places, dry feet and oppositely facing non-mirrored UVs',()=>{
 const signs=scenicSignPlacements(terrain),g=scenicSignGeometry(signs);
 assert.deepEqual(signs.map(s=>s.name),stops.map(s=>s.name));
 for(const a of signs)for(const f of a.feet){
  assert.ok(f.y>WATER+.35);assert.equal(f.y,terrain(f.x,f.z));assert.ok(Math.abs(f.x-roadX(f.z))>5.6);
 }
 assert.equal(g.faces.attributes.position.count/3,16);
 assert.equal(g.frame.attributes.position.count/3,144);
 for(let i=0;i<signs.length;i++){
  const off=i*12,n=g.faces.attributes.normal;
  const a=new T.Vector3().fromBufferAttribute(n,off),b=new T.Vector3().fromBufferAttribute(n,off+6);
  assert.ok(a.dot(b)<-.999);
  const uv=g.faces.attributes.uv;
  for(let k=0;k<6;k++){
   assert.equal(uv.getX(off+k),uv.getX(off+6+k));assert.equal(uv.getY(off+k),uv.getY(off+6+k));
  }
 }
 assert.ok(g.faces.attributes.uv.array.every(n=>n>0&&n<1));
});
test('original four-panel artwork is local, byte-verified and bounded',async()=>{
 const dir=new URL('../dist/media/road/',import.meta.url),meta=JSON.parse(await readFile(new URL('scenic-signs-provenance.json',dir),'utf8'));
 const bytes=await readFile(new URL('scenic-signs.webp',dir));
 assert.equal(meta.files[0].sha256,createHash('sha256').update(bytes).digest('hex'));
 assert.equal(meta.files[0].size,bytes.length);assert.ok(bytes.length<64*1024);
 assert.equal(bytes.subarray(0,4).toString(),'RIFF');assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 assert.deepEqual(meta.names,stops.map(s=>s.name.toLocaleUpperCase('vi')));
});
test('whole furniture swap is atomic and falls back to the exact legacy meshes offline',async()=>{
 for(const success of [true,false]){
  const scene=new T.Scene(),legacy=[new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())];
  scene.add(legacy[0]);let calls=0;
  const loader=createScenicSignAtlas({loadTexture:async url=>{
   calls++;assert.ok(url.href.endsWith('scenic-signs.webp'));if(!success)throw Error('offline');return new T.Texture();
  }});
  const furniture=buildRoadFurniture(scene,terrain,{legacy,atlas:loader});
  const upgraded=scene.children.filter(x=>!legacy.includes(x));
  assert.equal(upgraded.length,3);assert.ok(upgraded.every(x=>!x.visible));assert.equal(legacy[0].visible,true);
  assert.equal(furniture.active,false);await Promise.all([loader.load(),loader.load()]);furniture.update();furniture.update();
  assert.equal(calls,1);assert.equal(furniture.active,success);
  assert.equal(legacy[0].visible,!success);assert.ok(upgraded.every(x=>x.visible===success));
  if(success){const mat=upgraded.find(x=>x.name==='Scenic route destination panels').material;assert.equal(mat.map,loader.map);assert.equal(mat.emissiveMap,loader.map);furniture.setDaylight(-.5,0);assert.equal(mat.emissiveIntensity,0);furniture.setDaylight(.7,0);assert.ok(mat.emissiveIntensity>0&&mat.emissiveIntensity<=.26);}
 }
});

test('readability fill is daytime-only and weaker in mist',()=>{assert.equal(scenicSignFill(-.2),0);assert.ok(scenicSignFill(.6)>scenicSignFill(.13));assert.ok(scenicSignFill(.6,1)<scenicSignFill(.6,0));});
