import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {replaceSoilLayers,pedonFragment} from '../dist/pedon-floor.mjs';
import * as T from '../dist/vendor/three.module.min.js';
import {installCompactMaterial} from '../dist/terrain-compatibility.mjs';
import {installContinuousPassFloor} from '../dist/continuous-pass-floor.mjs';
import {useHumusShader} from '../dist/humus-floor.mjs';
const marker='// wm_pedon_physical_v1',pkg=new URL('../dist/media/pedon/',import.meta.url);
test('measured 1.67m roots / 2.14m mineral: original sources, aligned normal/rough/AO and distributed files verified',()=>{
 const m=JSON.parse(readFileSync(new URL('provenance.json',pkg)));assert.match(m.license,/CC0/);assert.equal(m.sources.roots.tile_span_m,3.34);assert.equal(m.sources.forest_floor.tile_span_m,4.28);
 for(const a of Object.values(m.sources)){assert.equal(a.url.slice(0,24),'https://polyhaven.com/a/');assert.deepEqual(Object.keys(a.input_maps).sort(),['Diffuse','Displacement','arm','nor_gl']);assert.ok(a.source_area_fraction>.2&&a.source_area_fraction<.7);for(const [f,v] of Object.entries(a.outputs)){const b=readFileSync(new URL(f,pkg));assert.equal(b.length,v.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),v.sha256);}}
});
test('only four complete registered planes replace their intended slots atomically; missing/corrupt planes leave originals bit exact',()=>{
 const planes=[1,2,3,4].map(x=>new Uint8Array(8).fill(x));
 for(const offset of [0,1]){const dest=[new Uint8Array(40).fill(128),new Uint8Array(40).fill(127)],before=dest.map(v=>v.slice());for(const bad of [null,[],[...planes.slice(0,3),new Uint8Array(3)]]){assert.equal(replaceSoilLayers(dest,offset,bad,8),false);assert.deepEqual(dest,before);}
 assert.ok(replaceSoilLayers(dest,offset,planes,8));for(let a=0;a<2;a++)for(let j=0;j<5;j++){const v=j===offset?1+2*a:j===offset+1?2+2*a:128-a;assert.ok(dest[a].slice(j*8,(j+1)*8).every(n=>n===v));}}
});
test('both real shader blocks preserve all sample sites, floor composition, all material chunks and depth; never patch unrelated shaders',()=>{
 const st=T.ShaderLib.standard;let m=new T.MeshStandardMaterial(),s={uniforms:{},vertexShader:st.vertexShader,fragmentShader:st.fragmentShader};
 installCompactMaterial(m,{});m.onBeforeCompile(s);const c=s.fragmentShader;
 m=new T.MeshStandardMaterial();m.onBeforeCompile=s=>{for(const k of ['wmFirEarthColor','wmMeadowColor','wmPassBiome','wmPassApronLitter','wmPassApronLitterNormal'])s.uniforms[k]={value:1};};
 installContinuousPassFloor(m);useHumusShader(m,1,2);s={uniforms:{},vertexShader:st.vertexShader,fragmentShader:st.fragmentShader};m.onBeforeCompile(s);
 for(const [before,compact] of [[c,true],[s.fragmentShader,false]]){const after=pedonFragment(before,compact),count=(str,r)=>(str.match(r)||[]).length;assert.ok(after.includes(marker));for(const r of [/\btexture\s*\(/g,/\btexture2D\s*\(/g,/\bsampler2D(?:Array)?\b/g,/#include <opaque_fragment>/g,/\bdiscard\b/g])assert.equal(count(after,r),count(before,r));assert.ok(after.includes('/3.34;')&&after.includes('/4.28;'));assert.ok(after.includes('smoothstep(6.9,15.5,'));assert.ok(after.includes('float ao=mix(ds.a,ms.a,pockets);'));assert.equal(after.slice(after.indexOf('float ao=mix(ds.a')),before.slice(before.indexOf('float ao=mix(ds.a')));}
 assert.equal(pedonFragment('upstream changed'),'upstream changed');
});
