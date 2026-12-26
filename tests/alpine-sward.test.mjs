import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {deriveSward,planSward,channel,swardBounds,surfaceCode,decodeErratics} from '../dist/alpine-sward.mjs';
import {eastApronField,makeEastApronArt} from '../dist/east-pass-apron.mjs';
import {HALF,terrain,WATER,roadX} from '../dist/world.mjs';
import {focusAxis} from '../dist/ground-grid.mjs';import {roadGroundGrader} from '../dist/road.mjs';import {triangleSurface} from '../dist/west-footing.mjs';
import * as T from '../dist/vendor/three.module.min.js';
const xx=Array.from({length:257},(_,i)=>focusAxis(i,256,HALF+120,-275)),zz=Array.from({length:257},(_,i)=>focusAxis(i,256,HALF+120,-85)),grade=roadGroundGrader(xx,zz),p=new Float32Array(257*257*3);
for(let j=0;j<257;j++)for(let i=0;i<257;i++)p.set([xx[i],grade(i,j,terrain(xx[i],zz[j])),zz[j]],3*(j*257+i));
const ground=triangleSurface(p,257),pre=eastApronField(ground,[],[]),data=new Uint8Array(470*360*4);for(let j=0;j<360;j++)for(let i=0;i<470;i++)data.set([i%128*2,180,j%192,255],(j*470+i)*4);
const field=deriveSward(pre,{width:470,height:360,data}),buf0=pre.rgba.slice(),hash=f=>createHash('sha256').update(readFileSync(new URL(f,import.meta.url))).digest('hex');
test('field preserves original non-meadow coverage, including actual road, water and west forest',()=>{
 assert.deepEqual(pre.rgba,buf0);assert.equal(field.data.length,470*360*4);assert.deepEqual(field.bounds,swardBounds);
 for(let z=494;z<825;z+=1.5){let x=roadX(z);for(let d of [-43,0,5])assert.equal(channel(field,(x+d+720)/475,(z-480)/365),0);}
 assert.throws(()=>deriveSward(pre,{width:470,height:359,data}));assert.ok(new Set(field.data.filter((v,i)=>i%4===2)).size>160);
});
test('native TIN roots, coherent limestone and deterministic low meadow habitat under bounded geometry budget',()=>{
 const t=[roadX(633)+27,0,633,20],rock=[roadX(644)+23,0,644,5];const a=planSward(field,ground,[t],[rock]),b=planSward(field,ground,[t],[rock]);
 assert.deepEqual(a,b);assert.ok(a.rows.length>2000&&a.rows.length<=3060);assert.ok(a.rocks.length>12&&a.rocks.length<=140);assert.equal(new Set(a.rows.map(v=>v[7])).size,3);
 for(const row of [...a.rows,...a.rocks]){const [x,y,z,w]=row;assert.ok(y>WATER+2.9&&x-roadX(z)>9.5);assert.ok(Math.abs(y-ground(x,z))<.041);assert.ok(Math.hypot(x-t[0],z-t[2])>2);assert.ok(Math.hypot(x-rock[0],z-rock[2])>4.5);assert.ok(w>0);}
 const groups=a.rows.reduce((o,r)=>(o[r[7]]=(o[r[7]]||0)+1,o),{});assert.ok(groups.sedge>groups.heath);
});
test('survey classes and real botanical images are pinned to their original sources',()=>{
 assert.equal(hash('../dist/media/alpine-sward/prato.webp'),'3aa61c9bfe016443efd71cd9e82ebd79ddce7ed22a05c271ca6e4dfeba3008a0');
 const meta=JSON.parse(readFileSync(new URL('../dist/media/woodland-botany/provenance.json',import.meta.url)));
 assert.match(meta.license,/CC0/);for(const f of ['clumps.webp','weed-color.webp','weed0.bin','weed0-middle.bin','weed1-middle.bin'])assert.equal(hash('../dist/media/woodland-botany/'+f),meta.outputs[f].sha256);
});
test('one existing east field upgrades atomically; tissue, limestone and grass use no extra shader sampler or alpha discard',()=>{
 const a=makeEastApronArt(pre),m=new T.MeshStandardMaterial();a.install(m);const key=m.customProgramCacheKey();const data=new T.DataArrayTexture(new Uint8Array(4*4*5*4),4,4,5);a.upgrade(data,surfaceCode);assert.equal(m.defines.WM_EAST_SWARD_ARRAY,1);assert.notEqual(m.customProgramCacheKey(),key);
 const s={uniforms:{wmMeadowColor:{},wmFirEarthColor:{}},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_begin>\n#include <clearcoat_normal_fragment_begin>'};m.onBeforeCompile(s);
 assert.equal(s.uniforms.wmEastApron.value.image.depth,5);assert.equal((s.fragmentShader.match(/uniform highp sampler2DArray wmEastApron;/g)??[]).length,1);
 assert.match(s.fragmentShader, /\n#include <normal_fragment_begin>/);assert.ok(s.fragmentShader.includes('vec3 scanA')&&s.fragmentShader.includes('vec3 scanB'));assert.ok(!s.fragmentShader.includes('discard')&&m.depthWrite&&!m.transparent&&m.opacity===1);assert.ok(!surfaceCode.includes('uniform sampler'));
 assert.equal(a.rollback(),true);assert.equal(m.defines?.WM_EAST_SWARD_ARRAY,undefined);assert.equal(a.rollback(),false);assert.equal(m.customProgramCacheKey(),key);
 const t={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_begin>\n#include <clearcoat_normal_fragment_begin>'};m.onBeforeCompile(t);assert.ok(t.uniforms.wmEastApron.value.isDataTexture&&!t.uniforms.wmEastApron.value.isDataArrayTexture);assert.equal(t.uniforms.wmEastApron.value.image.width,228);
});

test('three independently decimated scanned rock meshes keep actual UVs, useful volume and bounded draw cost',()=>{
 const b=readFileSync(new URL('../dist/media/alpine-sward/erratics.bin',import.meta.url)),g=decodeErratics(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.equal(g.length,6);for(const v of g){assert.ok(v.index.count/3<=1000&&v.index.count/3>=40);assert.ok(v.boundingBox.min.y<-.04&&v.boundingBox.max.y>.13);assert.equal(v.attributes.uv.count,v.attributes.position.count);}
 assert.ok(g.slice(3).every(v=>v.index.count/3<=65));assert.throws(()=>decodeErratics(new Uint8Array(16).buffer));
 const meta=JSON.parse(readFileSync(new URL('../dist/media/alpine-sward/provenance.json',import.meta.url)));assert.match(meta.license,/CC0/);assert.equal(meta.assets.length,3);for(const [f,sum]of Object.entries(meta.outputs))assert.equal(hash('../dist/media/alpine-sward/'+f),sum);
});

test('bent-district separating planes never hide a mesh vertex inside the real perspective frustum',async()=>{
 const {captureVisibilityHull,maySeeSward}=await import('../dist/alpine-sward.mjs');
 const g=new T.BoxGeometry(1.7,2,1.4);g.translate(.2,.9,.3);g.computeBoundingBox();
 const rows=Array.from({length:185},(_,i)=>{const z=530+(i*187%254),x=roadX(z)+13+i*71%58;return [x,ground(x,z),z,.5+(i*7%23)*.09,(i*.927)%6.28,.9+(i%8)*.24];});
 const h=captureVisibilityHull([{g,rows}]),f=new T.Frustum(),proj=new T.Matrix4(),a=g.attributes.position,dummy=new T.Object3D(),vertices=[];
 for(const [x,y,z,w,ang,ht]of rows){dummy.position.set(x,y,z);dummy.scale.set(w,ht,w);dummy.rotation.y=ang;dummy.updateMatrix();for(let i=0;i<a.count;i++)vertices.push(new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(dummy.matrix));}
 let hidden=0,seen=0;for(const aspect of [.62,16/9,2.8])for(let bearing=0;bearing<360;bearing+=5){const cam=new T.PerspectiveCamera(67,aspect,.12,6000);cam.position.set(roadX(635)-5.1,80.436,635);
  const yaw=bearing*Math.PI/180,pitch=-.22;cam.lookAt(cam.position.clone().add(new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))));
  const show=maySeeSward(cam,h);f.setFromProjectionMatrix(proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));if(!show){hidden++;assert.equal(vertices.some(v=>f.containsPoint(v)),false,`hidden vertex: ${bearing}° / ${aspect}`);}else seen++;
 }
 assert.ok(hidden>20&&seen>60);assert.equal(maySeeSward(new T.OrthographicCamera(),h),true);
});

test('one-shot worker preserves original TIN and returns exactly the independent synchronous reference; fails closed on timeout/error',async()=>{
 const {Worker}=await import('node:worker_threads'),{requestHabitat,safeToMount}=await import('../dist/alpine-sward.mjs'),{prepare}=await import('../dist/sward-worker.mjs');
 const mk=()=>({positions:p,field:pre,survey:{width:470,height:360,data:data.slice()},scans:{data:new Uint8ClampedArray(512*2048*4).fill(117)},roots:[],rocks:[]});
 const baseline=prepare(mk()),item=mk();let stopped=0;
 const start=()=>{const w=new Worker("const {parentPort,workerData}=require('node:worker_threads');global.self={postMessage:(data,t)=>parentPort.postMessage(data,t)};import(workerData).then(()=>parentPort.on('message',data=>self.onmessage({data})));",{eval:true,workerData:new URL('../dist/sward-worker.mjs',import.meta.url).href});
  const facade={postMessage:(...x)=>w.postMessage(...x),terminate(){stopped++;w.terminate();}};
  w.on('message',data=>facade.onmessage?.({data}));w.on('error',e=>facade.onerror?.(e));return facade;};
 const real=await requestHabitat(item.field,item.survey,item.scans,item.positions,[],[],{start});
 assert.deepEqual(real.plan,baseline.plan);assert.deepEqual(real.bytes,baseline.bytes);assert.ok(real.workerMs>0);
 assert.equal(stopped,1);assert.equal(item.survey.data.byteLength,0);assert.equal(pre.rgba.byteLength,228*176*4);assert.equal(item.positions.byteLength,257*257*3*4);
 assert.equal(safeToMount(pre,roadX(635)-2,635),true);assert.equal(safeToMount(pre,roadX(642)+20,642),false);
 let closes=0;const fake=(raise)=>{const stub={postMessage(){if(raise)queueMicrotask(()=>stub.onerror({preventDefault(){}}));},terminate(){closes++;}};return stub;};
 for(const fail of [false,true]){const it=mk();await assert.rejects(requestHabitat(it.field,it.survey,it.scans,it.positions,[],[],{start:()=>fake(fail),timeout:10}),/timeout|unavailable/);}
 assert.equal(closes,2);
});

test('refinement of the exact live shoulder rebases each sward stem, and both rock LODs stay seated; coarse placements remain unchanged',async()=>{
 const {passGroundHeight,passWeight,refinePass}=await import('../dist/pass-ground-realism.mjs'),{bindRefinedSurface}=await import('../dist/alpine-sward.mjs');
 const idx=[];for(let j=0;j<256;j++)for(let i=0;i<256;i++){const a=j*257+i,b=a+1,c=a+257;idx.push(a,c,b,b,c,c+1);}
 const native=new T.BufferGeometry();native.setAttribute('position',new T.BufferAttribute(p,3));native.setIndex(idx);native.computeVertexNormals();const patch=refinePass(native);
 const shown=(x,z,y)=>passWeight(x,z)>.001?patch.at(x,z)??y:y;
 const plan=planSward(field,ground,[],[]),old=plan.rows.map(r=>r[1]),b=readFileSync(new URL('../dist/media/alpine-sward/erratics.bin',import.meta.url)),stones=decodeErratics(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 const info=bindRefinedSurface(plan,stones,ground,shown);assert.ok(info.count>70&&info.maxDelta>.15);
 for(let k=0;k<old.length;k++){const r=plan.rows[k];assert.equal(r[1],old[k]);assert.ok(Math.abs(r[9]+.015-shown(r[0],r[2],ground(r[0],r[2])))<1e-7);}
 for(let k=0;k<plan.rocks.length;k++){const [x,,z,w,a,h]=plan.rocks[k],Y=plan.rocks[k][9];
  for(const g of [stones[k%3],stones[k%3+3]]){let lowest=Infinity,v=new T.Vector3();for(let i=0;i<g.attributes.position.count;i++){v.fromBufferAttribute(g.attributes.position,i);const X=x+w*(Math.cos(a)*v.x+Math.sin(a)*v.z),Z=z+w*(-Math.sin(a)*v.x+Math.cos(a)*v.z),surface=shown(X,Z,ground(X,Z));lowest=Math.min(lowest,Y+v.y*h-surface);}assert.ok(lowest<.0001);}
 }
});
