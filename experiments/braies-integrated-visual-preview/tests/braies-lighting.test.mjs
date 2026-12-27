import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {loadTerrainData} from '../terrain-data.mjs';
import {validateCanopyRows,decodeCanopyMesh} from '../canopy.mjs';
import {createTerrainGeometry} from '../terrain-render.mjs';
import {solarDirection,cloudDrift,hemisphereUV,sourceDay,contactRaster,casterMatrix,fitSolarShadow,rotateDayProbe,braiesSkyGLSL,createBraiesLighting} from '../braies-lighting.mjs';
import {dayCapture} from '../media/pilot-light/measured-day.mjs';
const here=new URL('../media/',import.meta.url),read=n=>readFile(new URL(n,here)),json=async n=>JSON.parse(await read(n)),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),hash=b=>createHash('sha256').update(b).digest('hex');
async function fetchFn(url){try{const b=await readFile(url);return {ok:true,json:async()=>JSON.parse(b),arrayBuffer:async()=>ab(b)};}catch{return {ok:false};}}
const data=await loadTerrainData({fetchFn}),manifest=await json('canopy/asset-manifest.json'),placements=await json('canopy/placements.json'),{rows}=validateCanopyRows(placements,data,manifest),terrain=createTerrainGeometry(data);
test('exact known CC0 photographed hemisphere and source radiometric transport',async()=>{
 const p=await json('pilot-light/provenance.json'),bytes=await read('pilot-light/day.webp');
 assert.equal(p.source.license,'CC0-1.0');assert.equal(p.source.asset,'sunflowers_puresky');assert.equal(hash(bytes),p.source.productSHA256);assert.equal(bytes.length,120014);
 assert.deepEqual(p.lightingCoefficients,dayCapture);assert.equal(dayCapture.sh.length,9);
 const d=solarDirection();assert(Math.abs(d.length()-1)<1e-12&&d.x<0&&d.z>0&&d.y>.65&&d.y<.72);assert(Math.abs(Math.asin(d.y)-dayCapture.elevation)<1e-9);
 assert(braiesSkyGLSL.includes('vec3 braiesSky(vec3 dir,vec2 worldXZ)'));assert(!braiesSkyGLSL.includes('gl_FragCoord'));
 const work=dayCapture.sh.map(r=>new T.Vector3(...r)),out=work.map(v=>v.clone()),up=new T.SphericalHarmonics3().fromArray(work.flatMap(v=>v.toArray())).getIrradianceAt(new T.Vector3(0,1,0),new T.Vector3());
 const bearing=new T.Vector2(d.x,d.z).normalize();rotateDayProbe(work,bearing.x,bearing.y,out);
 const rot=new T.SphericalHarmonics3().fromArray(out.flatMap(v=>v.toArray())).getIrradianceAt(new T.Vector3(0,1,0),new T.Vector3());assert(up.distanceTo(rot)<1e-5);
});
test('continuous world angular sky coords and bounded independent wind',()=>{
 const dir=solarDirection(),obs=new T.Vector2(),v=new T.Vector3(0,1,0),a=hemisphereUV(v,obs,dir,cloudDrift(0));
 assert.deepEqual(a,[.5,.5]);const b=hemisphereUV(v,obs,dir,cloudDrift(20));assert(Math.hypot(b[0]-.5,b[1]-.5)>.02);
 for(let i=0;i<60;i++){const d=new T.Vector3(Math.cos(i),.02+i/70,Math.sin(i));const u=hemisphereUV(d,new T.Vector2(35,-51),dir,cloudDrift(i));assert(u.every(x=>x>.0001&&x<.9999));}
 const metres=cloudDrift(1).length();assert(metres>8&&metres<12);
});
test('static actual caster transforms match canopy source matrices and cover complete DTM patch',async()=>{
 terrain.computeBoundingBox();const box=terrain.boundingBox.clone();const geos={};
 for(const kind of ['fir','pine'])for(const l of ['near','mid'])geos[kind+'-'+l]=decodeCanopyMesh(ab(await read('canopy/'+kind+'-'+l+'.brc')));
 let casts=0,tris=terrain.index.count/3;
 for(const r of rows){const near=geos[r.kind+'-near'],mid=geos[r.kind+'-mid'],m=casterMatrix(r,near.boundingBox.max.y,mid.boundingBox.max.y),o=new T.Vector3().applyMatrix4(m),top=new T.Vector3(0,mid.boundingBox.max.y,0).applyMatrix4(m);
  assert(Math.abs(o.x-r.x)<1e-9&&Math.abs(o.z-r.z)<1e-9&&Math.abs(o.y-data.sampleTerrain(r.x,r.z))<1e-9);assert(Math.abs(top.y-o.y-r.height)<1e-7);
  box.union(mid.boundingBox.clone().applyMatrix4(m));casts++;tris+=mid.index.count/3;
 }
 assert.equal(casts,778);assert(tris<510000&&tris>100000);
 const d=solarDirection(),fit=fitSolarShadow(box,d),cam=new T.OrthographicCamera(fit.left,fit.right,fit.top,fit.bottom,fit.near,fit.far);cam.position.copy(fit.position);cam.lookAt(fit.center);cam.updateMatrixWorld();cam.updateProjectionMatrix();
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])assert(new T.Vector3(x,y,z).project(cam).toArray().every(v=>Math.abs(v)<1),'caster/source corner clipped from sun atlas');
 assert(fit.span/2048>.07&&fit.span/2048<.3);console.log('Actual source static caster CPU facts',{trees:casts,triangles:tris,span:fit.span,metresPerTexel:fit.span/2048,shadowDrawBatches:3});
 for(const g of Object.values(geos))g.dispose();
});
test('root-proximity AO is bounded strictly around real root contacts, not uniform forest dimming',()=>{
 const r=contactRaster(rows),x=r.resolution/2|0;
 assert.equal(r.roots,778);assert(r.covered>3000&&r.covered<r.pixels.length*.13);assert(r.min>=163&&r.min<180);
 const t=rows[0],i=Math.floor((t.x+r.extent)/(2*r.extent)*r.resolution),j=Math.floor((t.z+r.extent)/(2*r.extent)*r.resolution);assert(r.pixels[j*r.resolution+i]<200);
 const empty=contactRaster([],{resolution:64});assert(empty.pixels.every(v=>v===255));const one=contactRaster([{x:0,z:0,collisionRadius:1}],{resolution:128,extent:10});assert(one.pixels[0]===255&&one.pixels[(64*128)+64]<200);
 console.log('AO contact CPU facts',{roots:r.roots,pixels:r.pixels.length,covered:r.covered,min:r.min,bytes:r.pixels.byteLength,openFraction:1-r.covered/r.pixels.length});
});
test('integration is one static native shadow render, no dynamic shader cache variants or source geometry changes',async()=>{
 const s=await readFile(new URL('../braies-lighting.mjs',import.meta.url),'utf8'),p=await readFile(new URL('../pilot.mjs',import.meta.url),'utf8');
 assert.equal((s.match(/renderer\.render\(temp,tiny\)/g)??[]).length,1);assert(s.includes('sun.shadow.autoUpdate=false'));assert(s.includes('perFrameCasterDraws:0'));
 assert(s.includes('casterMatrix(set[i],nearTop,top)'));assert(s.includes('rootContact=true'));assert(s.includes('reflectedLight.indirectDiffuse*=texture2D'));
 assert(!s.includes('uniformsList')&&!s.includes('WM_LOCAL_CROWN_TRANSFER'));assert(s.includes('rollbackShadow')&&p.includes('lighting.rollbackShadow'));
 assert(p.includes('if(!lighting)')&&p.includes('qaParams.has(\'qa\')&&qaParams.get(\'lighting\')===\'baseline\''));
});
