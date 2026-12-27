import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import * as T from '../dist/vendor/three.module.min.js';
import {decodeStandMesh,cutoutStandDepth} from '../dist/montane-stand.mjs';
import {decodeBole,replaceBole,installGrowthShape,shapeMatureCrown} from '../dist/old-growth.mjs';
import {prepareStrata,applyStrataMaterial} from '../dist/stand-strata.mjs';
import {createCrownBreeze,firstStem} from '../dist/crown-breeze.mjs';
const get=f=>read(new URL('../'+f,import.meta.url),'utf8');
const buffer=f=>{const a=read(new URL('../dist/media/'+f,import.meta.url));return a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength);};
test('V63 emits independently versioned diagnostics and adds six required native gates without removing earlier phases',()=>{
 const wf=get('.github/workflows/webgl-probe.yml'),phases=wf.match(/phase: \[([^\]]+)\]/)[1].split(', ').filter(p=>!p.startsWith('v64-'));
 assert.equal(new Set(phases).size,58);assert.equal(phases.length,58);
 for(const p of ['integrated-v62','forest-edge-r3','old-growth','headwall-survey','gameplay','v63-strata','v63-breeze','v63-relics','v63-static','v63-compare-16','v63-compare-32'])assert.ok(phases.includes(p));
 assert.match(wf,/if-no-files-found: error/);assert.match(wf,/actions\/upload-artifact@v4/);assert.match(wf,/11620ab255bef640f281ab9082d4e9d2a56bc71a/);
 assert.match(get('dist/index.html'),/data-release="v64"/);assert.match(get('dist/game.mjs'),/JSON\.stringify\(\{\.\.\.d,release,sceneBuild,massifBuild/);
 const gate=get('tools/integrated-v63-qa.mjs');assert.match(gate,/\['baseline','candidate','offline'\]/);assert.match(gate,/report\.images\.length,12/);
 assert.match(gate,/__wm63NearDepth/);assert.match(gate,/readRenderTargetPixels/);assert.match(gate,/res\.writeHead\(404\)/);
});
test('both genuine hook arrival orders retain mature bole, gap shaping and shared anchored wind in Three.js color/depth sources',()=>{
 for(const order of ['wind-first','strata-first']){
  const raw=decodeStandMesh(buffer('specimen-pine/crown.bin')),g=shapeMatureCrown(replaceBole(raw,decodeBole(buffer('old-growth/pine-near.bin')),'pine'),'pine');
  prepareStrata(g,1);
  const tex=new T.Texture(),color=new T.MeshStandardMaterial({map:tex}),depth=cutoutStandDepth(tex,tex),scene=new T.Scene(),breeze=createCrownBreeze(scene);
  color.onBeforeCompile=s=>{s.vertexShader='attribute float wmPart;\n'+s.vertexShader;};
  for(const m of [color,depth])installGrowthShape(m,g,1);
  const mesh=new T.InstancedMesh(g,color,1);mesh.customDepthMaterial=depth;mesh.name='Montane pine-near';scene.add(mesh);
  const shape=()=>[color,depth].forEach(applyStrataMaterial);
  if(order==='strata-first')shape();breeze.update(0,0,10,1);if(order==='wind-first')shape();
  let wind;for(const [m,lib] of [[color,T.ShaderLib.standard],[depth,T.ShaderLib.depth]]){
   const s={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};m.onBeforeCompile(s,{});
   const i=s.vertexShader.indexOf('transformed.xz+=position.xz*wmNeighbourReach'),j=s.vertexShader.indexOf('transformed.xz+=axis*');
   assert.ok(i>=0&&j>i&&s.vertexShader.indexOf('#include <project_vertex>')>j);
   assert.equal(s.vertexShader.split('uniform vec4 wmCrownAir;').length,2);assert.equal(s.vertexShader.split('attribute vec3 wmLimbField;').length,2);assert.ok(s.vertexShader.includes('transformed.xz+=wmBoleOffset*wmStemScale;'));
   assert.match(s.vertexShader,/#if defined\(USE_INSTANCING\) && __VERSION__ >= 300/);
   assert.equal(s.uniforms.wmCrownStem.value,firstStem(g));assert.ok(firstStem(g)>0&&firstStem(g)<g.attributes.position.count);
   assert.ok(m.customProgramCacheKey().includes('stand-light-gap-v1')&&m.customProgramCacheKey().includes('rooted-crown-breeze-1'));
   if(wind)assert.equal(wind,s.uniforms.wmCrownAir);else wind=s.uniforms.wmCrownAir;
  }
  g.dispose();raw.dispose();tex.dispose();
 }
});
