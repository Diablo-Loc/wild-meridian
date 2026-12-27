import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX} from '../dist/world.mjs';
import {loadPack} from '../dist/woodland-botany.mjs';
import {loadColonies,radius,habitat,bedAt,seat} from '../dist/woodland-colonies.mjs';
import {decodeLivingPlant,localFloraTile,createLivingFlora} from '../dist/living-flora.mjs';
import {carpetObstacles} from '../dist/meadow-carpet.mjs';
import {apronTile} from '../dist/pass-apron.mjs';
import {plantBatch} from '../dist/humus-floor.mjs';
const load=async u=>new Response(await readFile(u)),texture=async()=>new T.Texture();
const base=await loadPack({fetchFn:load,texture}),art=await import('../dist/woodland-colonies.mjs'),newPack=await loadColonies(base,{fetchFn:load,loadTexture:texture});
const dir=new URL('../dist/media/woodland-colonies/',import.meta.url),manifest=JSON.parse(await readFile(new URL('provenance.json',dir))),sha=b=>createHash('sha256').update(b).digest('hex');
test('four CC0 sources: verified input and output hashes, bounded three-dimensional near plants with wider low layers, unchanged 8-face middle LOD',async()=>{
 assert.equal(manifest.license,'CC0-1.0');assert.deepEqual(Object.keys(manifest.asset_sources).sort(),['Fern 02','Moss 01','Shrub 03','Weed Plant 02']);
 for(const [name,hash] of Object.entries(manifest.packed_sha256))assert.equal(sha(await readFile(new URL(name,dir))),hash);
 for(const [name,hash] of Object.entries(manifest.provenance_inputs))assert.equal(sha(await readFile(new URL('../'+name,import.meta.url))),hash);
 assert.ok(newPack.colonies&&!base.colonies);assert.equal(newPack.grass,base.grass);assert.equal(newPack.nearFern,base.nearFern);assert.notEqual(newPack.map,base.map);assert.notEqual(newPack.normal,base.normal);
 for(const [k,i] of [['weed0',3],['weed1',4],['grass3',7]]){
  const a=manifest.morphology[k],near=i===7?newPack.mixed:newPack.weed[i-3],m=i===7?newPack.mixedMid:newPack.middle[i-3];
  assert.ok(a.cohort_roots.length>=3);assert.equal(a.near_triangles,near.index.count/3);assert.ok(a.near_triangles<=a.old_near_triangles);assert.equal(m.index.count/3,8);assert.equal(m.attributes.position.count,16);
  for(const g of [near,m]){const p=g.attributes.position;assert.ok(g.boundingBox.max.y>.13&&g.boundingBox.min.y<0);for(let j=0;j<p.count;j++)assert.ok(Math.hypot(p.getX(j),p.getZ(j))<=radius[i]);}
  const uv=near.attributes.uv;let shrub=0,fern=0,low=0,moss=0;for(let j=0;j<uv.count;j++){const u=uv.getX(j),v=uv.getY(j);if(u<.51)shrub++;else if(u>.64&&v>.75)low++;else if(u>=.625&&v<=.75)fern++;else moss++;}
  assert.ok(shrub&&fern&&low&&moss,'all four source regions present');
 }
});
test('a real module-level missing/broken pack input restores the identical previously loaded objects and does not dispose base maps',async()=>{
 for(const what of ['weed0.bin','beds-normal.webp','clumps.webp']){
  let n=0,old=0,opened=0;base.map.addEventListener('dispose',()=>old++);
  const out=await loadColonies(base,{fetchFn:async u=>{opened++;return u.href.endsWith(what)?new Response('missing',{status:404}):load(u);},loadTexture:async u=>{if(u.href.endsWith(what))throw Error('broken');const t=new T.Texture();t.addEventListener('dispose',()=>n++);return t;}});
  assert.equal(opened,6);assert.equal(out,base);assert.equal(old,0);assert.equal(n,what.endsWith('bin')?3:2);
 }
});
test('full-support obstacle/dry verge checks, seeded independent azimuth, affine seating of multiple ramets on non-flat ground',()=>{
 const x=roadX(635)-18,z=635,ground=(a,b)=>81+.32*(a-x)-.21*(b-z);
 const clear=carpetObstacles([[x+1.15,80,z+.54,.50]],[],[]);
 assert.ok(clear(x,z));assert.ok(!clear.disk(x+.48,z,.9));const angles=new Set();
 for(let i=0;i<40;i++){const X=x+i*.79,Z=z+(i%5)*.41,rr=[X,ground(X,Z)-.013,Z,1.63,.05,1.80,1,7],t=habitat(rr,clear,roadX(Z)-X,.32,-.21);
  if(t[3]===0){assert.ok(i>0);continue;}const r=t[3]*radius[7];assert.ok(clear.disk(X,Z,r));assert.ok(Math.min(roadX(Z-r),roadX(Z+r),roadX(Z))-X-r>6.67);
  angles.add(Math.floor(t[4]/(Math.PI*.25)));const m=new T.Matrix4().compose(new T.Vector3(X,t[1],Z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),t[4]),new T.Vector3(t[3],t[5],t[3]));seat(m,t);
  for(const [a,b] of manifest.morphology.grass3.cohort_roots){const v=new T.Vector3(a,0,b).applyMatrix4(m);assert.ok(Math.abs(v.y-ground(v.x,v.z)+.013)<1e-6);}
 }
 assert.ok(angles.size>=5);
});
test('mid-distance 8-face batch remains valid with no new sampler or attribute; A/B roots remain fixed with no new density',async()=>{
 const originals=['grass0','grass1','grass2','weed0','weed1','fern0','fern1','grass3'];
 const geos=await Promise.all(originals.map(async(name,i)=>i===7?newPack.mixedMid.clone():i===3||i===4?newPack.middle[i-3].clone():decodeLivingPlant(await (await load(new URL('../dist/media/living-flora-lod/'+name+'.bin',import.meta.url))).arrayBuffer(),8)));
 const mat=new T.MeshLambertMaterial({map:newPack.clumps}),m=plantBatch(geos,mat,100);assert.equal(m.geometry.index.count,24);assert.deepEqual(Object.keys(m.geometry.attributes).sort(),['normal','position','uv','wmPlantKind']);
 const field={coverAt:()=>[.93,.62,.26]},ground=(x,z)=>79+.18*(x-roadX(z)),clear=carpetObstacles([],[],[]),x=roadX(635)-16,z=635;let oldN=0,newN=0,bare=0,rich=0,dryDonors=0,richDonors=0,minH=Infinity,maxH=0;
 for(let tx=Math.floor(x/8)-1;tx<=Math.floor(x/8)+1;tx++)for(let tz=Math.floor(z/8)-2;tz<=Math.floor(z/8)+2;tz++){
  const a=apronTile(tx,tz,ground,field,clear),b=apronTile(tx,tz,ground,field,clear,art);
  for(const k of ['leaf','fern']){oldN+=a[k].length;newN+=b[k].length;for(const t of a[k]){const b=bedAt(t[0],t[2]);if(b<.15)dryDonors++;if(b>.85)richDonors++;}const area=(rows,next)=>rows.reduce((n,t)=>n+art.projectedArea(k,t[3],t[5],next),0);assert.ok(area(b[k],true)<=area(a[k],false)+1e-6);const ids=new Set(a[k].map(t=>t.slice(0,3).join(':')));for(const t of b[k]){assert.ok(ids.has(t.slice(0,3).join(':')));const f=bedAt(t[0],t[2]);if(f<.15)bare++;if(f>.85)rich++;minH=Math.min(minH,t[5]);maxH=Math.max(maxH,t[5]);}}
  assert.deepEqual(a.verge,b.verge);
 }
 assert.ok(newN>100&&newN<oldN*.80&&bare>0&&rich>0&&maxH/minH>2);assert.ok(rich/richDonors>bare/dryDonors,'selectively retain a larger share of live stems in hollows, with some dry survivors');
});

test('middle cutout area budget is a conservative sum from the actual source quads, not a guessed density limit',async()=>{
 for(const [k,next,geo,sw,sh] of [['leaf',false,base.middle[0],2.05,1.82],['leaf',true,newPack.middle[0],2.05,1.82],['fern',false,base.fern,1.19,1.42],['fern',true,newPack.fern,1.19,1.42]]){
  const p=geo.attributes.position,idx=geo.index,a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),scale=new T.Vector3(sw,sh,sw);let vertical=0,horizontal=0;
  for(let i=0;i<idx.count;i+=3){a.fromBufferAttribute(p,idx.getX(i)).multiply(scale);b.fromBufferAttribute(p,idx.getX(i+1)).multiply(scale).sub(a);c.fromBufferAttribute(p,idx.getX(i+2)).multiply(scale).sub(a);a.crossVectors(b,c).multiplyScalar(.5);vertical+=Math.hypot(a.x,a.z);horizontal+=Math.abs(a.y);}
  for(const [w,h] of [[1,1],[1.71,.86],[.64,1.25]])assert.ok(Math.abs(art.projectedArea(k,w,h,next)-(vertical*w*h+horizontal*w*w))<1e-5);
 }
});
test('locally redistribute only existing donor slots; retain habitat-biased cohorts while bounding near AND 8-face LOD alpha and geometry area',()=>{
 const field={coverAt:()=>[.92,.64,.40]},clear=carpetObstacles([],[],[]),z=635,x=roadX(z)-15,ground=(a,b)=>79+.16*(a-x)+.06*(b-z);
 const habitat=(t,g,c,cf,d,gx,gz)=>art.habitat(t,cf,d,gx,gz),origAll=new Set(),newAll=new Set();let samples=0;
 for(let tz=Math.floor(z/6)-1;tz<=Math.floor(z/6)+1;tz++)for(let tx=Math.floor(x/6)-2;tx<=Math.floor(x/6)+2;tx++){
  const base=localFloraTile(tx,tz,ground,field,clear),cand=localFloraTile(tx,tz,ground,field,clear,habitat,art);
  const key=t=>t.slice(0,3).join(':')+':'+t[7];base.forEach(t=>origAll.add(key(t)));cand.forEach(t=>newAll.add(key(t)));
  for(const k of [3,4,7]){
   const sum=(rows,change)=>rows.filter(t=>t[7]===k).reduce((a,t)=>{art.livingCosts(k,t[3],t[5],change).forEach((v,j)=>a[j]+=v);return a;},[0,0,0,0]);
   const a=sum(base,false),b=sum(cand,true);samples+=cand.filter(t=>t[7]===k).length;
   for(let j=0;j<4;j++)assert.ok(b[j]<=a[j]*(j%2?1.25:1)+1e-6,'per-tile gross and measured-alpha budget at both actual LODs');
  }
  assert.deepEqual(cand.filter(t=>t[7]<=2),base.filter(t=>t[7]<=2),'original grass untouched');
 }
 assert.ok(samples>20&&newAll.size<origAll.size);for(const k of newAll)assert.ok(origAll.has(k),'centres retained');
});
