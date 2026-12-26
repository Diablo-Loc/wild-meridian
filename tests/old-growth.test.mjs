import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import{createHash}from'node:crypto';
import*as T from '../dist/vendor/three.module.min.js';import{decodeStandMesh,createMontaneStand,standForm,cutoutStandDepth}from '../dist/montane-stand.mjs';import{clusterMesh,clusterMaterial}from '../dist/needle-clusters.mjs';import{decodeBole,replaceBole,growthDimensions,installGrowthShape}from '../dist/old-growth.mjs';import{roadX,spawn}from '../dist/world.mjs';import{groundAnchorSync}from '../dist/pass-ground-realism.mjs';
const dir=new URL('../dist/media/old-growth/',import.meta.url),old=new URL('../dist/media/montane-stand/',import.meta.url),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),sha=b=>createHash('sha256').update(b).digest('hex');
test('source-derived rooted boles have reproducible licensed assets, bounded bytes, valid topology and physical taper',async()=>{
 const p=JSON.parse(await readFile(new URL('provenance.json',dir)));assert.equal(p.license,'CC0 1.0 Universal');assert.equal(p.sources.fir.mesh,'fir_tree_01_c_LOD2');assert.equal(p.sources.pine.mesh,'pine_tree_01_b_LOD2');let bytes=0;
 for(const [name,m]of Object.entries(p.outputs)){const b=await readFile(new URL(name,dir));assert.equal(b.length,m.bytes);assert.equal(sha(b),m.sha256);bytes+=b.length;}
 assert.ok(bytes<1800000);assert.equal(p.rootApronTreatment.radialStart,.018);assert.equal(p.rootApronTreatment.heightNone,.034);assert.equal(p.rootApronTreatment.maxNormalizedSink,.083);
 for(const [name,hash]of Object.entries(p.inputHashes))if(name.startsWith('dist/'))assert.equal(sha(await readFile(new URL('../'+name,import.meta.url))),hash);
 for(const k of ['fir','pine']){
  assert.equal(sha(await readFile(new URL(k+'-near.bin',old))),p.profiles[k].sourceBinarySha256);
  assert.ok(p.profiles[k].sampledCrossSections.some(q=>q.grown_diameters[1]>q.source_diameters[1]*1.8));
  for(const l of ['near','mid']){const b=await readFile(new URL(k+'-'+l+'.bin',dir)),s=decodeBole(ab(b));assert.equal(s.ix.length/3,p.profiles[k][l].faces);assert.ok(l==='mid'?s.ix.length/3===112:s.ix.length/3<=2000);assert.ok(l==='near'?s.part.includes(0)&&s.part.includes(1):s.part.every(k=>k===1),'near roots retain source photo; coarse roots use continuous bark instead of stretched UV islands');
   for(let i=0;i<s.ix.length;i+=3)assert.equal(s.part[s.ix[i]]===s.part[s.ix[i+1]]&&s.part[s.ix[i]]===s.part[s.ix[i+2]],true);
   assert.ok(Math.min(...s.p.filter((_,i)=>i%3===1))<-.025);assert.throws(()=>decodeBole(ab(b.subarray(0,b.length-4))));
  }
 }
});
const protectedTriangles=(g,after)=>{
 const ix=g.index.array,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,K=g.attributes.wmPart,M=g.attributes.wmBoleMask,S=g.attributes.wmOpenSky,r=[];
 for(let j=0;j<ix.length;j+=3){const p=ix[j];if(after?M.getX(p)===1:K.getX(p)===1)continue;for(const i of ix.subarray(j,j+3)){const v=[K.getX(i),...P.array.subarray(i*3,i*3+3),...N.array.subarray(i*3,i*3+3)];if(K.getX(i)===2)v.push(...U.array.subarray(i*2,i*2+2));if(S)v.push(S.getX(i));r.push(v);}}
 return r;
};
test('new boles replace only original wood and preserve all authored branches, needle footprints, UVs and light exposure',async()=>{
 for(const k of ['fir','pine'])for(const l of ['near','mid']){
  let g=decodeStandMesh(ab(await readFile(new URL(k+'-'+l+'.bin',old))));if(l==='mid')g=clusterMesh(g,k);
  const s=decodeBole(ab(await readFile(new URL(k+'-'+l+'.bin',dir)))),b=replaceBole(g,s,k);
  assert.ok(b.index.count<=g.index.count);assert.equal(b.groups.length,0);assert.deepEqual(protectedTriangles(b,true),protectedTriangles(g,false));
  const mask=b.attributes.wmBoleMask,displacement=b.attributes.wmBoleOffset,col=b.attributes.color;
  for(let i=0;i<mask.count;i++)if(!mask.getX(i)){assert.equal(displacement.getX(i),0);assert.equal(displacement.getY(i),0);assert.equal(col.getX(i),1);}
 }
});
test('bounded independent age-scale and posture are deterministic; near colour and high depth use exactly the same vertex deformation',()=>{
 const trees=Array.from({length:180},(_,i)=>[roadX(635+i%20)-20-i%30,79,635+i%20,21,1,16+i%12,.95]);
 const r=trees.map(t=>growthDimensions(t,standForm(t)??{width:1,height:1}));assert.deepEqual(r,trees.map(t=>growthDimensions(t,standForm(t)??{width:1,height:1})));assert.ok(r.every(o=>Math.abs(o.lean)<=.038&&o.stem>=-.33&&o.stem<=.33));assert.ok(Math.max(...r.map(o=>o.stem))-Math.min(...r.map(o=>o.stem))>.3);
 const g=new T.BufferGeometry(),tex=new T.Texture(),near=new T.MeshStandardMaterial(),mid=clusterMaterial(tex,tex,tex),depth=cutoutStandDepth(tex,tex);
 for(const mat of [near,mid,depth]){installGrowthShape(mat,g,196);const vertex='#include <begin_vertex>',frag='#include <map_fragment>',s={uniforms:{},vertexShader:vertex,fragmentShader:frag};
  mat.onBeforeCompile(s,{getContext:()=>({getContextAttributes:()=>({antialias:true})})});assert.match(s.vertexShader,/transformed\.xz\+=wmBoleOffset\*wmStemScale/);assert.match(s.vertexShader,/attribute float wmStemScale/);}
 assert.equal(g.attributes.wmStemScale.count,196);assert.equal(near.vertexColors,true);assert.equal(mid.vertexColors,true);
});
test('all old-growth assets commit atomically; a missing bark photo retains exact prior geometry and transforms',async()=>{
 const pos=spawn(0),trees=Array.from({length:360},(_,i)=>{const z=pos.z+(i%30-15)*5;return[roadX(z)-19-Math.floor(i/30)*6,81.75,z,19,2*i,17+i%9,.97];}),sel=new Set(trees.slice(0,15)),hi=new Set([...sel].slice(0,6));
 const make=async(enableGrowth,fail=false)=>{const scene=new T.Scene(),tier=createMontaneStand(scene,trees,{enableGrowth,baseGround:()=>82,loadTexture:async u=>{if(fail&&u.pathname.includes('/old-growth/')&&u.pathname.endsWith('fir-bark.webp'))throw Error('404');return new T.Texture();},fetchFn:async u=>new Response(await readFile(u))});tier.load();for(let i=0;i<300&&tier.state==='loading';i++)await new Promise(r=>setTimeout(r,3));assert.equal(tier.state,'ready');tier.update(pos.x,pos.z,sel,hi);return{scene,tier};};
 const a=await make(false),b=await make(true,true),c=await make(true);assert.equal(a.scene.children.length,4);assert.deepEqual(a.tier.counts,b.tier.counts);assert.deepEqual(a.tier.counts,c.tier.counts);assert.ok(c.tier.triangles<=a.tier.triangles);
 for(let j=0;j<4;j++){const p=a.scene.children[j],q=b.scene.children[j],s=c.scene.children[j];assert.equal(!!q.userData.wmOldGrowthAnchor,false);assert.equal(s.userData.wmOldGrowthAnchor,true);assert.deepEqual(p.geometry.index.array,q.geometry.index.array);assert.deepEqual(p.geometry.attributes.position.array,q.geometry.attributes.position.array);assert.deepEqual(p.instanceMatrix.array,q.instanceMatrix.array);}
});
test('new scoped anchor moves only the replaced tree onto active ground and restores original base',()=>{
 const scene=new T.Scene(),m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1),n=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1),x=roadX(635)-18,z=635,mat=new T.Matrix4().makeTranslation(x,77-.045,z);
 m.name='Montane fir-near';n.name='Other tree';m.userData.wmOldGrowthAnchor=true;m.setMatrixAt(0,mat);n.setMatrixAt(0,mat);scene.add(m,n);
 const s=groundAnchorSync(scene,()=>77,(_,__,y)=>y+.31);s(true);assert.ok(Math.abs(m.instanceMatrix.array[13]-(77-.045+.31))<.00002);assert.ok(Math.abs(n.instanceMatrix.array[13]-(77-.045))<.00002);s(false);assert.deepEqual(m.instanceMatrix.array,n.instanceMatrix.array);
});
test('mature fir and pine reshape their authored woody limbs and needles once, keeping anchor, UV, indices and density',async()=>{
 const {shapeMatureCrown,crownPoint}=await import('../dist/old-growth.mjs');
 for(const k of ['fir','pine'])for(const l of ['near','mid']){
  let orig=decodeStandMesh(ab(await readFile(new URL(k+'-'+l+'.bin',old))));if(l==='mid')orig=clusterMesh(orig,k);
  const stem=decodeBole(ab(await readFile(new URL(k+'-'+l+'.bin',dir)))),g=replaceBole(orig,stem,k);
  const before=g.attributes.position.array.slice(),uv=g.attributes.uv.array.slice(),ix=g.index.array.slice(),mask=g.attributes.wmBoleMask,parts=g.attributes.wmPart,changed=[0,0,0],ref=[0,0,0];
  shapeMatureCrown(g,k);assert.deepEqual(g.attributes.uv.array,uv);assert.deepEqual(g.index.array,ix);
  for(let i=0;i<mask.count;i++){
   const [x,y,z]=before.subarray(3*i,3*i+3),hasBole=mask.getX(i),after=g.attributes.position.array.subarray(3*i,3*i+3),q=hasBole?[x,y,z]:crownPoint(x,y,z,k,ref);
   q.forEach((v,j)=>assert.ok(Math.abs(after[j]-v)<2e-6));const moved=Math.hypot(after[0]-x,after[1]-y,after[2]-z);
   if(hasBole||y<=.19||Math.hypot(x,z)<=.028)assert.equal(moved,0);if(moved>1e-5)changed[parts.getX(i)]++;
  }
  assert.ok(changed[0]>0&&changed[2]>0&&changed[1]===0);assert.ok(g.userData.matureCrown.maxMove>.025&&g.userData.matureCrown.maxMove<.11);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
 }
});

test('success skips six superseded wood textures; real fallback loads their exact originals',async()=>{
 const z=635,x=roadX(z)-23,trees=Array.from({length:400},(_,i)=>[x-i%30,79,z+i%17,17,0,21,.9]);const sets=[];
 for(const mode of ['legacy','ready','missing']){
  const calls=[],scene=new T.Scene(),tier=createMontaneStand(scene,trees,{enableGrowth:mode!=='legacy',baseGround:()=>79,loadTexture:async url=>{calls.push(url.href.split('/media/')[1]);if(mode==='missing'&&url.pathname.endsWith('/old-growth/fir-bark.webp'))throw Error('404');return new T.Texture();},fetchFn:async u=>new Response(await readFile(u))});
  tier.load();for(let i=0;i<800&&tier.state==='loading';i++)await new Promise(r=>setTimeout(r,4));assert.equal(tier.state,'ready');sets.push([...new Set(calls)].sort());
 }
 const legacy=sets[0],common=sets[1].filter(x=>!x.startsWith('old-growth/')),missing=sets[2].filter(x=>!x.startsWith('old-growth/'));
 assert.deepEqual(missing,legacy);assert.equal(legacy.length,10);assert.equal(common.length,4);
 assert.equal(common.filter(x=>x.endsWith('near.webp')||x.endsWith('mid.webp')||x.endsWith('twigs.webp')).length,4);assert.equal(sets[1].filter(x=>x.startsWith('old-growth/')).length,6);
});
