import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {decodeLivingPlant,createLivingFlora,localFloraTile,floraBudget} from '../dist/living-flora.mjs';
import {loadPack,installField,rootedHabitat} from '../dist/woodland-botany.mjs';
import {understoryHabitat,plantBatch} from '../dist/humus-floor.mjs';
import {roadX,terrain} from '../dist/world.mjs';
const dir=new URL('../dist/media/woodland-botany/',import.meta.url),root=new URL('../',import.meta.url);
const sum=b=>createHash('sha256').update(b).digest('hex');
const load=async u=>new Response(await readFile(u)),tex=async()=>new T.Texture();
const field={coverAt:()=>[.86,.63,.42]},x=roadX(635)-5.1,z=635;
test('botanical pack contains only bounded rooted actual source geometry, preserved UVs and verified local hashes',async()=>{
 const info=JSON.parse(await readFile(new URL('provenance.json',dir)));assert.equal(info.license,'CC0 1.0 Universal');assert.deepEqual(info.assets.map(x=>x.id),['moss_01','shrub_03']);
 for(const s of Object.values(info.sources)){assert.ok(s.url.startsWith('https://dl.polyhaven.org/'));assert.match(s.md5,/^[0-9a-f]{32}$/);assert.match(s.sha256,/^[0-9a-f]{64}$/);assert.ok(s.size>0);}
 for(const [f,v]of Object.entries(info.derived_from_existing))assert.equal(sum(await readFile(new URL(f,root))),v);
 for(const [f,v]of Object.entries(info.outputs)){const bytes=await readFile(new URL(f,dir));assert.equal(bytes.length,v.bytes);assert.equal(sum(bytes),v.sha256);}
 const pack=await loadPack({fetchFn:load,texture:tex});assert.ok(pack.mixed.index.count/3<430);assert.ok(pack.mixed.boundingBox.max.y>.18&&pack.mixed.boundingBox.min.y<0);
 for(const g of [...pack.weed,...pack.nearFern,pack.mixed]){assert.ok(g.attributes.position.count>70&&g.index.count/3<500&&g.index.count/3>40);assert.ok(g.boundingBox.min.y<.005&&g.boundingBox.max.y>.14);assert.ok(g.attributes.normal.array.every(Number.isFinite));}
 for(const g of [...pack.middle,pack.mixedMid,pack.grass,pack.fern])assert.equal(g.index.count/3,8);
});
test('missing one packed photo discards all partial textures and keeps original source path available',async()=>{
 const textures=[];const texture=async u=>{if(u.pathname.endsWith('weed-normal.webp'))throw Error('missing');const t=new T.Texture();let disposed=false;t.addEventListener('dispose',()=>disposed=true);textures.push(()=>disposed);return t;};
 await assert.rejects(loadPack({fetchFn:load,texture}),/incomplete/);assert.equal(textures.length,2);assert.ok(textures.every(f=>f()));
});
test('all pass field replacements keep the existing mesh, materials, instance transforms, rooted cutout geometry and depth writes',async()=>{
 const pack=await loadPack({fetchFn:load,texture:tex});for(const kind of ['grass','leaf','fern']){
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),old=new T.BoxGeometry();let disposed=false,hook=false;old.addEventListener('dispose',()=>disposed=true);
  material.onBeforeCompile=()=>{hook=true;};
  const mesh=new T.InstancedMesh(old,material,3),m=new T.Matrix4().makeTranslation(x,terrain(x,z),z);mesh.setMatrixAt(0,m);mesh.count=1;const ref=mesh.instanceMatrix.array.slice(),scene=new T.Scene();scene.add(mesh);
  assert.equal(installField(mesh,kind,pack),true);assert.equal(scene.children.length,1);assert.equal(mesh.material,material);assert.deepEqual(mesh.instanceMatrix.array,ref);assert.equal(mesh.count,1);assert.ok(disposed);assert.equal(mesh.geometry.attributes.position.count,24);assert.equal(mesh.geometry.index,null);assert.ok(mesh.geometry.boundingBox.min.y<.01);assert.equal(material.transparent,false);assert.equal(material.depthWrite,true);assert.equal(material.alphaToCoverage,true);assert.ok(material.alphaTest>.2);assert.equal(material.map,pack.clumps);
  material.onBeforeCompile({fragmentShader:'#include <opaque_fragment>'});assert.ok(hook);assert.equal(installField(mesh,kind,pack),false);
 }
});
test('colony reallocation uses the same terrain roots and leaves road and obstructed growth clear',()=>{
 let mixed=0,converted=0;const clear=()=>true;
 for(let j=103;j<=109;j++)for(let i=Math.floor((x-18)/6);i<=Math.floor((x+12)/6);i++){
  const original=localFloraTile(i,j,terrain,field,clear,understoryHabitat),changed=localFloraTile(i,j,terrain,field,clear,(t,g,c,cl,d)=>rootedHabitat(understoryHabitat(t,g,c,cl,d),g,c,cl,d));
  assert.equal(changed.length,original.length);for(let k=0;k<changed.length;k++){const a=original[k],b=changed[k];assert.deepEqual(b.slice(0,3),a.slice(0,3));assert.ok(Math.abs(b[1]+.013-terrain(b[0],b[2]))<1e-8);assert.ok(roadX(b[2])-b[0]>6.73);mixed+=b[7]===7;converted+=b[7]!==a[7];if(b[7]===7)assert.ok(roadX(b[2])-b[0]>6.9+.37*b[3]);}
 }
 assert.ok(mixed>5&&converted>20);assert.deepEqual(localFloraTile(Math.floor(x/6),Math.floor(z/6),terrain,field,()=>false,rootedHabitat),[]);
});
test('optional botanical absence keeps all historical roots/draw budgets; success reduces actual submitted local geometry without losing coverage',async()=>{
 const pack=await loadPack({fetchFn:load,texture:tex});
 async function run(botany){
  const scene=new T.Scene(),layer=createLivingFlora(scene,terrain,field,[],[],[],{habitat:understoryHabitat,layerBatch:plantBatch,botany,loadLod:true,fetchFn:load,loadTexture:tex});
  layer.update(x,z);for(let i=0;i<200&&(['loading'].includes(layer.state)||layer.middleState==='loading');i++)await new Promise(r=>setTimeout(r,3));layer.update(x,z);
  assert.equal(layer.state,'ready');assert.equal(layer.middleState,'ready');assert.ok(layer.triangles<=floraBudget.triangles&&layer.coverage>8);
  const matrix=new T.Matrix4(),roots=[];for(const m of scene.children){for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);roots.push(matrix.elements.slice(12,15));}}
  return {tri:layer.triangles,types:layer.types,count:layer.count,roots:roots.map(a=>a.join(',')).sort(),coverage:layer.coverage};
 }
 const old=await run(null),failed=await run({prepare:async()=>null}),next=await run({prepare:async()=>pack,rootedHabitat});
 assert.deepEqual(failed,old);assert.ok(next.count>=old.count*.98);assert.ok(next.tri<old.tri*.90);assert.ok(next.types[1]>=old.types[1]);assert.ok(next.coverage>=old.coverage-.1);
});
