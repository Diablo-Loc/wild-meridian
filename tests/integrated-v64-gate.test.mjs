import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const txt=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('V64 retains all 58 historical phases and adds 8 independently attributable native gates against R2',()=>{
 const wf=txt('.github/workflows/webgl-probe.yml'),phases=wf.match(/phase: \[([^\]]+)\]/)[1].split(', ').filter(p=>!p.startsWith('v65-')&&!p.startsWith('v67-'));assert.equal(new Set(phases).size,66);assert.equal(phases.length,66);assert.equal(phases.filter(p=>!p.startsWith('v64-')).length,58);
 for(const cap of [16,32])for(const suite of ['verge','car','air','compare'])assert.ok(phases.includes('v64-'+suite+'-'+cap));
 for(const marker of ['5e0a4e72ff763e0d78b2780a24472b87e361d16f','029c498c94f4ea46d484d3950af92b8ac0511613','9d823b3b9bbc4b11d32e4b03417c351340893dce','--integrated-v64','/wm-v64-evidence','git archive "$prior" dist'])assert.ok(wf.includes(marker));
});
test('V64 reports native linked shaders, genuine 404s, actual pinned distribution and full literal controls',()=>{
 const v=txt('tools/verge-ecotone-qa.mjs'),car=txt('tools/vehicle-coachwork-qa.mjs'),control=txt('tools/literal-route-controls.mjs');
 for(const marker of ['distIdentity(base)','ridgeNight','ridgeDawn','ridgeNoon','ridgeDusk','gl.readPixels','verifyPose(s,cap,false)','c.row.raw,a.row.raw','res.writeHead(404)','sha(p.src)','gl.LINK_STATUS','report.literal=await verifyLiteralRoute','kind===\'candidate\''])assert.ok(v.includes(marker),marker);
 for(const marker of ['distIdentity(base)','baseline','cockpit','radiance.webp','wheels','gzipSync','LINK_STATUS'])assert.ok(car.includes(marker),marker);
 for(const key of ['KeyM','KeyW','KeyC','KeyE','Space'])assert.ok(control.includes(key));assert.match(txt('dist/index.html'),/data-release="v67"/);
});
import * as T from '../dist/vendor/three.module.min.js';
import {heroMaterial} from '../dist/vehicle-hero.mjs';import {prepareRoadsideReflection} from '../dist/vehicle-coachwork.mjs';
import {createValleyAir} from '../dist/valley-air.mjs';import {createLayeredAerial} from '../dist/layered-aerial.mjs';
test('coachwork and optional aerial share real SUV Standard hooks: retained sampler, fog, depth/opacity and stable night program',async()=>{
 const probe=await prepareRoadsideReflection(async()=>new T.Texture({width:1024,height:512}));
 const scene=new T.Scene(),air=createValleyAir(),mats=['opaque','glass','lens'].map(kind=>heroMaterial(new T.Texture(),new T.Texture(),kind,probe));
 for(const m of mats)scene.add(new T.Mesh(new T.BufferGeometry(),m));
 scene.userData.measuredSkyAir={cool:new T.Color(0x8899aa),warm:new T.Color(0xffbc85)};scene.userData.layeredAerial=createLayeredAerial();air.install(scene);
 const dir=new T.Vector3(1,.2,0).normalize(),keys=[];
 for(const hour of [6.3,12,23]){air.update(dir,0,hour);scene.userData.layeredAerial.update(hour===23?0:1,0,0);
  probe.update({x:-605,z:635,hour,mist:0,cockpit:false});
  for(const [i,m] of mats.entries()){const lib=T.ShaderLib.standard,s={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};m.onBeforeCompile(s,null);
   assert.equal(s.fragmentShader.split('uniform sampler2D wmRoadsideRadiance;').length,2);
   assert.equal(s.fragmentShader.split('float wmOptical=').length,2);
   assert.ok(s.fragmentShader.indexOf('wmCarEnvironment')<s.fragmentShader.indexOf('float wmOptical='));
   assert.equal(s.fragmentShader.split('#include <opaque_fragment>').length,2);assert.equal(s.uniforms.wmRoadsideRadiance.value,probe.texture);
   assert.equal(m.transparent,i!==0);assert.equal(m.depthWrite,i===0);if(hour===6.3)keys.push(m.customProgramCacheKey());else assert.equal(m.customProgramCacheKey(),keys[i]);}}
 probe.dispose();
});
