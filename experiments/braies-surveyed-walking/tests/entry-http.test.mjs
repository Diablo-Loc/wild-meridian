import {test} from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {servePilot} from '../tools/local-server.mjs';
const sha=b=>createHash('sha256').update(Buffer.from(b)).digest('hex');
test('literal standalone / serves actual local source, terrain arrays, and CC0 canopy assets; no external runtime data request',async()=>{
 const s=await servePilot();try{const r=await fetch(s.url);assert.equal(r.status,200);const entry=await r.text();assert.match(entry,/\.\/pilot\.mjs/);assert.match(entry,/id="begin"/);assert.doesNotMatch(entry,/https?:\/\/|\.\.\//);
 for(const name of ['pilot.mjs','terrain-data.mjs','terrain-render.mjs','controls.mjs','qa-poses.mjs','canopy.mjs','canopy-cluster-material.mjs','vendor/three.module.min.js','style.css']){const f=await fetch(s.url+name);assert.equal(f.status,200,name);assert.match(f.headers.get('content-type'),/javascript|css/);const t=await f.text();if(name!=='vendor/three.module.min.js')assert.doesNotMatch(t,/fetch\(['"]https?:\/\//,name);}
 const survey=await(await fetch(s.url+'media/survey/survey.json')).json();for(const [name,h]of Object.entries(survey.assetHashes)){const f=await fetch(s.url+'media/survey/'+name);assert.equal(f.status,200,name);assert.equal(sha(await f.arrayBuffer()),h,name);}
 const ground=await(await fetch(s.url+'media/pilot-ground/provenance.json')).json();for(const [name,r]of Object.entries(ground.files)){const f=await fetch(s.url+'media/pilot-ground/'+name);assert.equal(f.status,200,name);assert.equal(sha(await f.arrayBuffer()),r.sha256,name);}
 const trees=await(await fetch(s.url+'media/canopy/asset-manifest.json')).json();for(const [name,h]of Object.entries(trees.files)){const f=await fetch(s.url+'media/canopy/'+name);assert.equal(f.status,200,name);assert.equal(sha(await f.arrayBuffer()),h,name);}
 const plan=await(await fetch(s.url+'media/canopy/placements.json')).json();assert.equal(plan.trees.length,778);assert.equal((await fetch(s.url+'missing-source.bin')).status,404);
 }finally{await s.close();}
});
