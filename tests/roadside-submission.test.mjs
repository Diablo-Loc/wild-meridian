import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.min.js';
import {createRoadsideSubmission,ROAD_WIND_PAD} from '../dist/roadside-submission.mjs';
const eye=(x=0)=>{const c=new T.PerspectiveCamera(67,16/9,.12,10500);c.position.set(x,1.6,0);c.lookAt(x,1.6,-25);return c;};
const mt=(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z);
function rig(name='Roadside grass'){
 const s=new T.Scene(),m=new T.InstancedMesh(new T.BoxGeometry(.8,.66,.8).translate(0,.4,0),new T.MeshStandardMaterial(),6);
 m.name=name;s.add(m);
 const placements=[[130,0,-45],[0,0,-60],[160,0,-60],[-100,0,-68],[2,0,-40],[-170,0,-55]];
 for(const [i,row] of placements.entries()){m.setMatrixAt(i,mt(...row));m.setColorAt(i,new T.Color(.16*i+.12,.8,.5));}
 m.computeBoundingSphere();s.updateMatrixWorld();return {s,m,placements};
}
const liveRows=m=>Array.from({length:m.count},(_,i)=>[...m.instanceMatrix.array.subarray(i*16,i*16+16),...m.instanceColor.array.subarray(i*3,i*3+3)]);

test('same authored Three.js mesh, ordered original bytes and count restored, no repeat upload',()=>{
 const {s,m}=rig(),g=m.geometry,mat=m.material,source=m.instanceMatrix,tint=m.instanceColor,all=liveRows(m),cv=[source.version,tint.version];
 const c=eye(),cul=createRoadsideSubmission(s,{step:8});const r=cul.begin(c,{measure:true});
 assert.equal(r.baseInstances,6);assert.equal(r.submittedInstances,2);assert.equal(r.baseDraws,r.submittedDraws);assert.equal(r.repacked,2);
 assert.equal(m.geometry,g);assert.equal(m.material,mat);assert.deepEqual(liveRows(m),[all[1],all[4]]);assert.notEqual(m.instanceMatrix,source);
 const packed=m.instanceMatrix,ver=packed.version;cul.end();assert.equal(m.instanceMatrix,source);assert.equal(m.instanceColor,tint);assert.deepEqual(liveRows(m),all);
 const b=cul.begin(c,{measure:true});assert.equal(b.cells,0);assert.equal(b.repacked,0);assert.equal(m.instanceMatrix,packed);assert.equal(packed.version,ver);cul.end();
 assert.deepEqual([source.version,tint.version],cv);assert.deepEqual(liveRows(m),all);
});

test('retains convex mask and full wind envelope, re-indexes actual reseating, updates tints',()=>{
 const {s,m}=rig(),c=eye(),cul=createRoadsideSubmission(s,{step:8}),f=new T.Frustum();c.updateWorldMatrix(true,false);f.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
 m.geometry.computeBoundingBox();const b=m.geometry.boundingBox.clone();let boundary;
 for(let x=0;x<120;x+=.01){const q=b.clone().applyMatrix4(mt(x,0,-45));if(!f.intersectsBox(q)&&f.intersectsBox(q.clone().expandByScalar(ROAD_WIND_PAD))){boundary=x;break;}}
 assert.ok(boundary>0);m.setMatrixAt(0,mt(boundary,0,-45));m.instanceMatrix.needsUpdate=true;
 const original=m.instanceMatrix, first=Array.from(original.array.subarray(0,16));const hi=cul.begin(c,{measure:true});assert.equal(hi.indexed,6);assert.equal(hi.submittedInstances,3);assert.deepEqual(liveRows(m)[0].slice(0,16),first);cul.end();
 // Simulate the same versioned world-y edit as pass-ground anchoring.
 m.setMatrixAt(0,mt(boundary,-130,-45));m.instanceMatrix.needsUpdate=true;const next=cul.begin(c,{measure:true});assert.equal(next.indexed,6);assert.equal(next.submittedInstances,2);cul.end();assert.equal(m.instanceMatrix,original);
 m.setColorAt(1,new T.Color(.23,.18,.11));m.instanceColor.needsUpdate=true;const expectedTint=Array.from(m.instanceColor.array.subarray(3,6));const after=cul.begin(c,{measure:true});assert.equal(after.indexed,0);assert.equal(after.repacked,2);assert.deepEqual(liveRows(m)[0].slice(16),expectedTint);cul.end();
});

test('never removes shadows, weathered rocks, unsupported viewpoints or other mesh types',()=>{
 const {s,m}=rig(),c=eye(),cul=createRoadsideSubmission(s);const full=m.instanceMatrix;
 for(const configure of [()=>m.castShadow=true,()=>m.userData.localShadowCaster=true,()=>m.material.transparent=true,()=>m.material.depthWrite=false,()=>m.frustumCulled=false]){
  m.castShadow=false;m.userData.localShadowCaster=false;m.material.transparent=false;m.material.depthWrite=true;m.frustumCulled=true;configure();assert.equal(cul.begin(c,{measure:true}).baseInstances,0);cul.end();assert.equal(m.instanceMatrix,full);
 }
 const a=rig('Stratified rock weathered pass 0');const b=createRoadsideSubmission(a.s);assert.equal(b.begin(c,{measure:true}).baseInstances,0);b.end();
 const z=new T.OrthographicCamera(-1,1,1,-1,.1,100);assert.equal(cul.begin(z,{measure:true}).baseInstances,0);
});

test('literal app invokes scope inside exception-safe render only; original wind bound remains valid',()=>{
 const game=readFileSync(new URL('../dist/game.mjs',import.meta.url),'utf8'),flora=readFileSync(new URL('../dist/living-flora.mjs',import.meta.url),'utf8');
 assert.match(game,/if\(render&&!qa\)roadsideSubmission=lib\.createRoadsideSubmission\(scene\)/);
 assert.match(game,/try\{try\{roadsideSubmission\?\.begin\(cam\)\}catch\{roadsideSubmission\?\.end\(\);roadsideSubmission=null;\}stats\.terrainBefore\?\.\(cam\);try\{render\.render\(scene,cam\)\}/);
 assert.match(game,/finally\{roadsideSubmission\?\.end\(\);\}/);
 assert.match(game,/setup\(\);[\s\S]{0,240}if\(render&&new URLSearchParams\(location.search\)\.get\('roadGrass'\)!=='original'\)import\('\.\/roadside-submission\.mjs'\)\.then\(/);
 assert.match(flora,/\.56\*sin\(.*?\+\.28\*sin\(.*?\+\.16\*sin/);
 assert.match(flora,/\?'.17':'.076'/);assert.match(flora,/\.45\*sin\(\.22\*wmRoot.x/);
 assert.ok(Math.hypot(.076,.076*.45)<ROAD_WIND_PAD);
});
