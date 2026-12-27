// One actual v62 world, paired before/after scenes by exact transform flags.
// Measures only Three's CPU matrix traversal, never renderer or hardware FPS.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand,makeCar,makeHiker} from '../dist/landscape.mjs';
import {settleStaticLandTransforms} from '../dist/static-land-transforms.mjs';

const scene=new T.Scene();
createLand(scene);
const scenery=[];scene.traverse(o=>scenery.push([o,o.matrixAutoUpdate]));
settleStaticLandTransforms(scene);
const car=makeCar(scene),hero=makeHiker(scene),late=new T.Group();
scene.children[0].add(late);
const dynamicCount=[];scene.traverse(o=>{if(o.matrixAutoUpdate)dynamicCount.push(o);});
const frame=i=>{
 car.position.set(-604+i*.13,80.1,636-i*.51);car.rotation.set(i*.001,-i*.004,0);
 hero.position.set(-610,80.2,634+i*.09);hero.rotation.y=i*.03;hero.userData.step(i*.25,.9);
 late.position.x=i*.001;late.rotation.y=i*.01;
};
const set=optimized=>{
 if(optimized) {
  // Only the already-authored land and the Scene use the production freeze.
  // The actors and late mesh were appended after it, so leave them untouched.
  for(const [o] of scenery){o.updateMatrix();o.matrixAutoUpdate=false;}
 }else for(const [o,flag] of scenery)o.matrixAutoUpdate=flag;
 scene.updateMatrixWorld(true);
};
const exact=optimized=>{
 set(optimized);
 const hash=createHash('sha256'),nodes=[];scene.traverse(o=>nodes.push(o));
 const bytes=new Float64Array(nodes.length*16);
 for(let i=0;i<16;i++){
  frame(i);scene.updateMatrixWorld();
  for(let j=0;j<nodes.length;j++)bytes.set(nodes[j].matrixWorld.elements,j*16);
  hash.update(Buffer.from(bytes.buffer));
 }
 return hash.digest('hex');
};
const before=exact(false),after=exact(true);
assert.equal(after,before,'all raw world matrices over all sixteen actor poses');
const timer=optimized=>{
 set(optimized);let ms=0;
 for(let i=0;i<500;i++){
  frame(i);const start=performance.now();
  scene.updateMatrixWorld();
  ms+=performance.now()-start;
 }
 return ms*2;
};
timer(false);timer(true);
const samples={base:[],frozen:[]};
for(let block=0;block<4;block++)
 for(const optimized of (block%2?[true,false,false,true]:[false,true,true,false]))
  samples[optimized?'frozen':'base'].push(timer(optimized));
const median=a=>{const sorted=[...a].sort((x,y)=>x-y);return (sorted[3]+sorted[4])*.5;};
console.log(JSON.stringify({method:'same actual scene; per-frame matrix traversal wall clock only, CPU/Node, eight paired blocks per mode; no GPU/FPS claim',staticAutoUpdatesRemoved:scenery.filter(([,f])=>f).length,dynamicUnchanged:dynamicCount.length,identicalRawWorldMatrixSHA256:after,microsecondsPerFrame:{medians:{base:median(samples.base),frozen:median(samples.frozen)},samples}},null,2));
