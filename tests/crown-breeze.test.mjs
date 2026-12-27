import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../dist/vendor/three.module.min.js';
import {createCrownBreeze,firstStem,branchDelta} from '../dist/crown-breeze.mjs';
import {decodeStandMesh,cutoutStandDepth} from '../dist/montane-stand.mjs';
import {decodeBole,replaceBole} from '../dist/old-growth.mjs';
import {decodeShell,graft} from '../dist/mature-bough.mjs';
const file=async path=>{const a=await readFile(new URL('../dist/media/'+path,import.meta.url));return a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength);};
test('all four authored crowns flex real woody tips and attached needles, not a single certified root/bole vertex',async()=>{
 const tally=[];
 for(const kind of ['fir','pine'])for(const tier of ['near','mid']){
  const o=decodeStandMesh(await file(kind==='pine'&&tier==='near'?'specimen-pine/crown.bin':'montane-stand/'+kind+'-'+tier+'.bin'));
  let g=replaceBole(o,decodeBole(await file('old-growth/'+kind+'-'+tier+'.bin')),kind);
  if(kind==='fir')g=graft(g,decodeShell(await file('mature-bough/'+tier+'.bin')));
  const {position:p,wmBoleMask:mask,wmPart}=g.attributes,n=firstStem(g);let stem=0,limb=0,leaf=0,move=0;
  for(let i=0;i<p.count;i++){
   assert.equal(i>=n,!!mask.getX(i));if(i>=n){stem++;continue;}if(wmPart.getX(i)===1)continue;
   const args=[p.getX(i),p.getY(i),p.getZ(i),-635,635],d=branchDelta(...args,14,12,.8,.6),e=branchDelta(...args,16.5,12,.8,.6);
   const q=Math.hypot(...d.map((v,j)=>v-e[j]));if(q>.00075){if(wmPart.getX(i)===0)limb++;else leaf++;move=Math.max(move,q);}
  }
  assert.ok(stem>30&&(tier==='mid'||limb>30)&&leaf>30&&move>.003,JSON.stringify({kind,tier,stem,limb,leaf,move}));tally.push([kind,tier,stem,limb,leaf,+(move*22).toFixed(3)]);
 }
 console.log('Source vertices and peak excursion at 22m scale (m):',tally);
});
test('world waves are continuous and locally coherent; zero motion for reduced-motion, central core and >60m',()=>{
 const p=(x,y,z,t,d,w=1,rx=-630)=>branchDelta(x,y,z,rx,634,t,d,1,0,w);
 for(const t of [0,3,14,16.5,75]){
  for(const [x,y,z,d,w]of [[.15,0,.15,25,1],[.01,.7,.01,20,1],[.2,.5,.2,20,0],[.4,.8,.3,61,1]])assert.deepEqual(p(x,y,z,t,d,w),[0,0,0]);
  const a=p(.18,.65,.15,t,22),b=p(.181,.651,.151,t,22);assert.ok(Math.hypot(...a)<.015);
  assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.0002,'wood and adjacent leaf groups move together');
  assert.notDeepEqual(a,p(.18,.65,.15,t,22,1,-618),'separated trees do not tick in sync');
 }assert.notDeepEqual(p(.18,.65,.15,14,22),p(.18,.65,.15,16.5,22));
});
test('late named/added and grafted instances share anchored colour/depth wind uniforms without extra samplers, attributes, triangles or draws',async()=>{
 const scene=new T.Scene(),b=createCrownBreeze(scene),g=decodeStandMesh(await file('montane-stand/fir-near.bin')),tx=new T.Texture();
 const m=new T.InstancedMesh(g,new T.MeshLambertMaterial(),2);m.customDepthMaterial=cutoutStandDepth(tx,tx);
 const non=new T.InstancedMesh(g,new T.MeshLambertMaterial(),1);non.name='Alpine sward / scanned erratic 0 close';scene.add(non);
 scene.add(m);m.name='Montane fir-near';
 const shape=()=>[scene.children.length,m.count,m.instanceMatrix.version,Array.from(m.instanceMatrix.array).join(),g.index.count,Object.keys(g.attributes).join()];
 const before=shape();b.update(3,9,14,1);assert.equal(b.tracked,1);
 const compile=mat=>{const sh={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <map_fragment>'};mat.onBeforeCompile(sh,{});return sh;};
 const a=compile(m.material),d=compile(m.customDepthMaterial);assert.strictEqual(a.uniforms.wmCrownAir,d.uniforms.wmCrownAir);
 assert.ok(!/sampler|^attribute/m.test(a.vertexShader));assert.ok(d.vertexShader.includes('gl_VertexID<wmCrownStem'));assert.equal(a.fragmentShader,'#include <map_fragment>');
 assert.equal(a.uniforms.wmCrownStem.value,g.attributes.position.count);assert.equal(a.uniforms.wmCrownAir.value[1],1);
 b.update(3,9,15,0);assert.deepEqual([...a.uniforms.wmCrownAir.value],[15,0,3,9]);assert.deepEqual(shape(),before);
 m.material=new T.MeshLambertMaterial();b.update(3,9,15,0);assert.equal(compile(m.material).uniforms.wmCrownAir,d.uniforms.wmCrownAir);assert.equal(compile(non.material).uniforms.wmCrownAir,undefined);
 scene.remove(m);b.update(0,0,16,1);assert.equal(b.tracked,0);
});
