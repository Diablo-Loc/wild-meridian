import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {createRoadsideSubmission} from '../dist/roadside-submission.mjs';
import {registerApronAnchorRows,applyApronAnchorRows,apronAnchorRows} from '../dist/apron-anchor-rows.mjs';

test('V65 grass never accesses or compacts established R3 canonical meadow rows, before/during/after primary render and failure',()=>{
 const scene=new T.Scene(),geom=new T.BoxGeometry(.3,.2,.3),mat=new T.MeshStandardMaterial(),m=new T.Matrix4();
 function batch(name){const o=new T.InstancedMesh(geom,mat,2);o.name=name;
  for(let i=0;i<2;i++){o.setMatrixAt(i,m.makeTranslation(i?100:0,0,-20));o.setColorAt(i,new T.Color(i?'blue':'green'));}
  o.computeBoundingSphere();scene.add(o);return o;
 }
 const road=batch('Roadside grass'),east=batch('East apron herb grass'),old=registerApronAnchorRows(east);
 applyApronAnchorRows(east,true,(x,y,z)=>y+1.25);
 const camera=new T.PerspectiveCamera(53,1,.1,500);camera.lookAt(0,0,-20);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const ref={a:east.instanceMatrix,c:east.instanceColor,matrices:Array.from(east.instanceMatrix.array),colors:Array.from(east.instanceColor.array),n:east.count,version:east.instanceMatrix.version,h:Array.from(old.heights),order:Array.from(old.order),rev:old.revision};
 const c=createRoadsideSubmission(scene),r=road.instanceMatrix;
 const assertEast=()=>{assert.equal(apronAnchorRows(east),old);assert.equal(east.instanceMatrix,ref.a);assert.equal(east.instanceColor,ref.c);assert.equal(east.count,ref.n);assert.equal(east.instanceMatrix.version,ref.version);assert.deepEqual(Array.from(east.instanceMatrix.array),ref.matrices);assert.deepEqual(Array.from(east.instanceColor.array),ref.colors);assert.deepEqual(Array.from(old.heights),ref.h);assert.deepEqual(Array.from(old.order),ref.order);assert.equal(old.revision,ref.rev);};
 assertEast();
 assert.throws(()=>{try{const n=c.begin(camera,{measure:true});assert.equal(n.baseInstances,2);assert.equal(n.submittedInstances,1);assertEast();assert.notEqual(road.instanceMatrix,r);throw Error('draw exception');}finally{c.end();}},/draw exception/);
 assert.equal(road.instanceMatrix,r);assert.equal(road.count,2);assertEast();
});
test('the four R3 canonical and terrain files retain exact independently verified public source bytes',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url));
 const pinned={'dist/apron-anchor-rows.mjs': '01d98009f922c3bf6e23d21a23e985b8c3108c109ba7644353c47e93191b647b', 'dist/east-pass-apron.mjs': 'aa3a6cc698475d0cf96ca0d98d34e02a7956f2c9056908c079c5e55abdd3cba1', 'dist/pass-ground-realism.mjs': '140782ed8f03219c5ba99e728a13987ef76d91a91c892e5fa81ce96acce50fe6', 'dist/sward-submission.mjs': 'b39ae0b998ec4e3a4215955c2216092a7269fed5d810c96800ca4bbd956e28cc', 'tools/apron-native-order.mjs': '41f58a10599d0ecc029ff2c6a1ba80a5309e64df761b3e97045eba1ef36f6dc3', 'tools/massif-stone-qa.mjs': '0fc2d6ab7fbcf5ae98e1337880034e4a3b68de57912354bf53e38f059e0431cf', 'tools/massif-terrain-ready.mjs': 'c981d55e48638f98c7b4b3fb3a35710275de04c1737695b7e425257062fa2193'};
 for(const [path,hash] of Object.entries(pinned))assert.equal(createHash('sha256').update(read(path)).digest('hex'),hash,path+' exact R3 bytes');
 const candidate=read('dist/roadside-submission.mjs').toString();
 assert.match(candidate,/m.name==='Roadside grass'&&m.isInstancedMesh/);assert.doesNotMatch(candidate,/from '.+apron-anchor|East apron/);
 assert.match(read('tools/verge-ecotone-qa.mjs').toString(),/matched real visible meadow plant matrices/);
});
