import test from 'node:test';import assert from 'node:assert/strict';import * as T from '../dist/vendor/three.module.min.js';
import {readFileSync} from 'node:fs';
import {makeRoadReceiver,makeRoadTyreSeat,tyreSites,licensedCoverage} from '../dist/road-tyre-seat.mjs';
import {roadGeometry} from '../dist/road.mjs';import {roadX,terrain} from '../dist/world.mjs';import {fitHeroFooting,parseVehicle} from '../dist/vehicle-hero.mjs';
import {installWagonContact,wagonContact,contactCoverage} from '../dist/vehicle-contact.mjs';
import {measure} from '../tools/road-tyre-seat-proof.mjs';
const g=roadGeometry(),probe=makeRoadReceiver(g);
test('all 16,560 actual indexed road faces: sample their real barycentres and off-centre points, including the jagged gravel rims',()=>{
 let n=0,worst=0;const p=g.getAttribute('position'),index=g.index.array,out={};
 for(let i=0;i<index.length;i+=3)for(const w of [[.18,.23,.59],[.55,.35,.1]]){
  const t=(func)=>w.reduce((v,a,j)=>v+a*p[func](index[i+j]),0),x=t('getX'),z=t('getZ'),y=t('getY');
  assert.ok(probe(x,z,out));worst=Math.max(worst,Math.abs(y-out.height));n++;
 }
 assert.equal(n,33120);assert.ok(worst<1e-9,worst);assert.equal(probe(50000,638,out),false);assert.equal(probe(NaN,0,out),false);
 assert.equal(makeRoadReceiver(new T.BoxGeometry()),null);
});
test('four shade sites match the licensed binary pivots; concentration stays by actual tread, not legacy wagon axle tips',()=>{
 const b=readFileSync(new URL('../dist/media/expedition-suv/vehicle.bin',import.meta.url));const {manifest,groups}=parseVehicle(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
 for(let j=0;j<4;j++){const [x,z]=tyreSites[j],t=manifest.nodes[j+1].translation,scale=2.59/2.97;assert.ok(Math.abs(x+t[0]*scale)<1e-12&&Math.abs(z+t[2]*scale)<1e-12);assert.ok(licensedCoverage(x,z)>.82);assert.ok(licensedCoverage(x,z)>contactCoverage(x,z)+.18);assert.ok(licensedCoverage(Math.sign(x)*.932,z)<licensedCoverage(x,z)-.16);}
 assert.ok(licensedCoverage(0,0)>.50&&licensedCoverage(0,0)<.64);assert.ok(licensedCoverage(1.30,0)<.001);assert.equal(licensedCoverage(0,2.4),0);
 for(const lv of ['near','far']){const bb=groups.get(lv+':1:opaque').boundingBox;assert.ok(bb.max.x-bb.min.x>.28&&bb.max.x-bb.min.x<.32);}
});
test('parked samples are reused and manual High, Low, unsupported/fallback, road edge and off-road preserve the original CPU support path',()=>{
 const s=makeRoadTyreSeat(g),z=638,x=roadX(z)+1;let calls=0;const f=(...args)=>{calls++;return fitHeroFooting(...args);},old=()=>{throw Error('no analytic support needed on solid pavement');};
 const a=s.fit(x,z,.05,true,f,old),b=s.fit(x,z,.05,true,f,old);assert.equal(a,b);assert.equal(calls,1);assert.equal(s.weight.value,1);
 for(const state of [false,false]){assert.equal(s.fit(x,z,.05,state,f,old),null);assert.equal(s.weight.value,0);}
 assert.equal(s.fit(x,z,.05,true,f,old),a);assert.equal(calls,1);assert.equal(s.weight.value,1);
 assert.equal(s.fit(x+6.8,z,.05,true,f,terrain),null);assert.equal(s.weight.value,0);
 let last=1;for(let d=2.2;d<5.25;d+=.025){s.fit(roadX(z)+d,z,.05,true,f,terrain);assert.ok(s.weight.value<=last+.00001);last=s.weight.value;}assert.equal(last,0);
});
test('same uniform, receiver, hook, texture inventory and source on High/fallback: optional module extends one road program only',()=>{
 const seat=makeRoadTyreSeat(g),c=wagonContact(),run=s=>{const m=new T.MeshStandardMaterial(),h={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};installWagonContact(m,c,s);m.onBeforeCompile(h);return h;},base=run(null),added=run(seat);
 assert.equal(base.vertexShader,added.vertexShader);assert.deepEqual(Object.keys(added.uniforms).sort(),['wmTyreSeatWeight','wmWagonPose']);assert.equal(added.uniforms.wmTyreSeatWeight.value,0);assert.deepEqual([...added.fragmentShader.matchAll(/sampler\w+/g)].map(x=>x[0]),[...base.fragmentShader.matchAll(/sampler\w+/g)].map(x=>x[0]));
 const land=readFileSync(new URL('../dist/landscape.mjs',import.meta.url),'utf8'),game=readFileSync(new URL('../dist/game.mjs',import.meta.url),'utf8');
 assert.ok(land.includes('installWagonContact(groundMaterial,contactShadow);installWagonContact(roadMesh.material,contactShadow,roadSeat)'));
 assert.ok(land.includes("import('./road-tyre-seat.mjs').catch(()=>null)")&&land.includes('roadMesh.material===roadSource'));
 assert.ok(game.includes('heroVehicle?.ready&&qualityControl?.state.profile===1'));
});
test('all 240 transformed near/far actual tire tread minima vs asphalt triangles, without changing steering pivots or suspension',()=>{
 const r=measure();assert.equal(r.poseCount,10);
 for(const level of ['near','far']){const o=r.summary['original-'+level+'-actual'],n=r.summary['candidate-'+level+'-actual'];assert.equal(n.count,120);assert.ok(o.maxMm < -70);assert.ok(n.minMm> -11&&n.maxMm<17&&Math.abs(n.medianMm)<5);}
 const p=r.samples.find(s=>s.level==='near'&&s.name==='Bến Sương'&&s.spin===0);assert.ok(p.candidate.every(w=>Math.abs(w.actual)<.0001));assert.ok(p.original.every(w=>w.actual<-.08));
});
test('all native instrumented games parse, run the production visual fit, demand real 404/High and full-scene old/new/old repeats',async()=>{
 const {instrument}=await import('../tools/road-tyre-seat-fixture.mjs'),{spawnSync}=await import('node:child_process');
 const game=readFileSync(new URL('../dist/game.mjs',import.meta.url),'utf8'),check=readFileSync(new URL('../tools/road-tyre-seat-native.mjs',import.meta.url),'utf8');
 const prev=spawnSync('git',['show','0f04dd3b96d4855098128d7fbd4f46322cef2839:dist/game.mjs'],{encoding:'utf8'});
 // Plain source ZIPs and shallow CI checkouts need no ancestor objects to test.
 for(const [mode,src] of [['live',game],['missing',game],...(prev.status===0?[['base',prev.stdout]]:[])]){
  const js=instrument(src,mode),r=spawnSync(process.execPath,['--input-type=module','--check'],{input:js,encoding:'utf8'});assert.equal(r.status,0,r.stderr);
  for(const x of ['capture(true)','capture(false)','ray.intersectObject(road,false)','gl.readPixels','cmesh.updateMatrixWorld(true)'])assert.ok(js.includes(x));
 }
 for(const x of ['distIdentity(BASE)','69ccf9136183377da4946256350c9873da2b1bce','real 404',"'balanced','auto','high'", 'r.code===404','w.gap<-.075','assert.equal(s.repeat,0)','assert.equal(s.outside,0)','assert.equal(s.difference,0)','63*4','assert.deepEqual(s.groundReceipt,ref.s.groundReceipt'])assert.ok(check.includes(x),x);
});
