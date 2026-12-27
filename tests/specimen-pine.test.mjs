import test from 'node:test';import assert from 'node:assert/strict';import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import{createMontaneStand,decodeStandMesh}from'../dist/montane-stand.mjs';import{loadSpecimenPine}from'../dist/specimen-pine.mjs';
import{replaceBole,decodeBole,shapeMatureCrown}from'../dist/old-growth.mjs';import{roadX,spawn}from'../dist/world.mjs';
const media=new URL('../dist/media/',import.meta.url);const bytes=async name=>{const b=await readFile(new URL(name,media));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
test('actual photographed pine shoots fit the previous near budget and retain the exact original root primitive',async()=>{
 const meta=JSON.parse(await readFile(new URL('specimen-pine/provenance.json',media)));assert.equal(meta.original_needle_sprays,5890);assert.equal(meta.original_opaque_twig_groups,775);
 for(const [file,inf] of Object.entries(meta.files)){const raw=await bytes('specimen-pine/'+file);assert.equal(raw.byteLength,inf.bytes);assert.equal(createHash('sha256').update(new Uint8Array(raw)).digest('hex'),inf.sha256);}
 const old=decodeStandMesh(await bytes('montane-stand/pine-near.bin')),next=decodeStandMesh(await bytes('specimen-pine/crown.bin'));assert.ok(next.index.count<=old.index.count);assert.deepEqual(next.groups,[]);
 const src=decodeBole(await bytes('old-growth/pine-near.bin'));const roots=g=>{g=shapeMatureCrown(replaceBole(g,src,'pine'),'pine');const a=g.attributes,out=[];for(const i of g.index.array)if(a.wmBoleMask.getX(i))for(const k of ['position','normal','wmBoleOffset','color','uv','wmPart'])out.push(...a[k].array.subarray(i*a[k].itemSize,(i+1)*a[k].itemSize));return out;};assert.deepEqual(roots(next),roots(old));
});
test('404 / late texture are atomic, no mismatched tree and photo displayed',async()=>{
 const success=await loadSpecimenPine(async u=>new Response(await readFile(u)),async()=>new T.Texture(),decodeStandMesh);assert.ok(success.geo.userData.specimenPine);success.geo.dispose();success.map.dispose();
 for(const failure of ['mesh','photo','deadline']){
  let disposal=0;const t=new T.Texture();t.addEventListener('dispose',()=>disposal++);
  const got=await loadSpecimenPine(async u=>failure==='mesh'?new Response('',{status:404}):new Response(await readFile(u)),async()=>{if(failure==='photo')throw Error('404 photo');if(failure==='deadline')await new Promise(r=>setTimeout(r,15));return t;},decodeStandMesh,failure==='deadline'?2:4500);
  assert.equal(got,null);if(failure==='deadline')await new Promise(r=>setTimeout(r,22));assert.equal(disposal,failure==='photo'?0:1);
 }
});
test('common scene assets stay intact; only winning near-pine pair downloaded',async()=>{
 const pos=spawn(0),trees=Array.from({length:160},(_,i)=>{const z=pos.z+(i%16-8)*4;return [roadX(z)-21-Math.floor(i/16)*4,80,z,19,i,21,.98];});
 for(const fail of [null,'crown','wood']){
  const sc=new T.Scene(),seen=[],tier=createMontaneStand(sc,trees,{enableGrowth:true,enableBough:false,enableSpecimen:true,fetchFn:async u=>{seen.push(u.pathname);return ((fail==='crown'&&u.pathname.endsWith('/specimen-pine/crown.bin'))||(fail==='wood'&&u.pathname.endsWith('/old-growth/pine-near.bin')))?new Response('',{status:404}):new Response(await readFile(u));},loadTexture:async u=>{seen.push(u.pathname);return new T.Texture();}});tier.load();
  for(let i=0;tier.state==='loading'&&i<1200;i++)await new Promise(r=>setTimeout(r,3));assert.equal(tier.state,'ready');assert.equal(tier.pineState,fail?'fallback':'ready');assert.equal(sc.children.length,4);
  assert.equal(seen.some(s=>s.endsWith('/montane-stand/pine-near.webp')),!!fail);assert.equal(seen.some(s=>s.endsWith('/montane-stand/pine-near.bin')),!!fail);
  assert.ok(sc.getObjectByName('Montane pine-near').customDepthMaterial);assert.ok(sc.getObjectByName('Montane fir-near'));
 }
});
