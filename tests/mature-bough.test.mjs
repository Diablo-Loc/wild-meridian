import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../dist/vendor/three.module.min.js';
import {decodeShell,loadBough,graft} from '../dist/mature-bough.mjs';
import {decodeStandMesh} from '../dist/montane-stand.mjs';
import {clusterMesh} from '../dist/needle-clusters.mjs';
import {decodeBole,replaceBole,shapeMatureCrown} from '../dist/old-growth.mjs';
const media=new URL('../dist/media/',import.meta.url),b=async f=>{const a=await readFile(new URL(f,media));return a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength);};
test('both fir tiers preserve ordered scan bole and root vertices, contours and colours at original plantings',async()=>{
 for(const l of ['near','mid']){
  const base=decodeStandMesh(await b('montane-stand/fir-'+l+'.bin')),g=shapeMatureCrown(replaceBole(l==='mid'?clusterMesh(base,'fir'):base,decodeBole(await b('old-growth/fir-'+l+'.bin')),'fir'),'fir');
  const shell=decodeShell(await b('mature-bough/'+l+'.bin')),a=graft(g,shell);
  const roots=o=>{const attrs=['position','normal','color','uv','wmBoleOffset','wmPart'],mask=o.attributes.wmBoleMask,out=[];for(const i of o.index.array)if(mask.getX(i))for(const key of attrs){const x=o.attributes[key];for(let j=0;j<x.itemSize;j++)out.push(x.array[i*x.itemSize+j]);}return out;};
  assert.deepEqual(roots(a),roots(g));assert.equal(a.userData.boleFaces,g.userData.boleFaces);
  assert.equal(a.userData.matureBough,'fir_tree_01_b_LOD2');assert.equal(a.groups.length,0);assert.ok(a.attributes.position.count<24000);
  if(l==='near')assert.ok(a.index.count<g.index.count);else assert.ok(a.index.count/3<600);
  const needleLow=o=>{let h=2;for(let i=0;i<o.attributes.position.count;i++)if(o.attributes.wmPart.getX(i)===2)h=Math.min(h,o.attributes.position.getY(i));return h;};
  assert.ok(needleLow(a)<needleLow(g)-.05);
 }
});
test('crown requests commit as a unit; a genuine missing response retains the original stand',async()=>{
 for(const missing of [null,'mid.bin','near.bin','fir-b.webp']){
  let disposed=0;const t=new T.Texture();t.addEventListener('dispose',()=>disposed++);
  const value=await loadBough(async u=>u.pathname.endsWith('/'+missing)?new Response('',{status:404}):new Response(await readFile(u)),async()=>{if(missing==='fir-b.webp')throw Error('404');return t;});
  assert.equal(!!value,!missing);assert.equal(disposed,missing&&missing!=='fir-b.webp'?1:0);
 }
 const packed=await b('mature-bough/mid.bin');assert.throws(()=>decodeShell(packed.slice(0,-4)));const corrupt=packed.slice(0);new DataView(corrupt).setUint16(corrupt.byteLength-2,65535,true);assert.throws(()=>decodeShell(corrupt));
});

test('exterior fir uses a fixed, multiview budget and authentic near woody/twig geometry',async()=>{
 const meta=JSON.parse(await readFile(new URL('mature-bough/provenance.json',media))),q=meta.exterior_selection;
 assert.ok(q.views>=48&&q.mid_faces_chosen===q.selected_mid.length&&new Set(q.selected_mid).size===q.selected_mid.length);
 assert.ok(q.mid_raw_fraction<.30&&q.near_raw_fraction<.30);
 assert.ok(q.mid_layers_selected<q.mid_layers_full);
 const near=decodeShell(await b('mature-bough/near.bin')),mid=decodeShell(await b('mature-bough/mid.bin'));
 const tris=(mesh,kind)=>{let n=0;for(let i=0;i<mesh.ix.length;i+=3)if(mesh.part[mesh.ix[i]]===kind)n++;return n;};
 assert.equal(tris(near,0),meta.source_branch_triangles);
 assert.equal(tris(near,2),meta.near_original_leaf_triangles);assert.equal(meta.near_original_leaf_triangles,q.near_triangles);
 assert.ok(tris(near,2)>3000&&tris(mid,2)>80);
});
