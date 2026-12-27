import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../dist/vendor/three.module.min.js';
import {measureStand,limbField,prepareStrata,applyStrataMaterial,writeStrata} from '../dist/stand-strata.mjs';
import {decodeStandMesh,createMontaneStand} from '../dist/montane-stand.mjs';
import {decodeBole,replaceBole,shapeMatureCrown} from '../dist/old-growth.mjs';
import {decodeShell,graft} from '../dist/mature-bough.mjs';
import {clusterMesh} from '../dist/needle-clusters.mjs';
import {roadX,spawn} from '../dist/world.mjs';
const tree=(x,z,h,yaw=0)=>[x,0,z,h,yaw,h,1];
test('real neighbour direction and neighbour height, not arbitrary noise, determine canopy and cohort',()=>{
 const r=tree(0,0,19), east=[tree(3,0,26),tree(4,3,24),tree(5,-2,26)];
 const f=measureStand([r,...east],[r]).get(r);
 assert.ok(f.light[0]<-.20&&f.height<.83);assert.deepEqual(measureStand([...east,r],[r]).get(r),f);
 const no=measureStand([r,tree(20,0,30)],[r]).get(r);assert.equal(no.height,1.22);assert.equal(Math.hypot(...no.light.slice(0,2)),0);
 const rotated=[...r];rotated[4]=Math.PI/2;const q=measureStand([rotated,...east],[rotated]).get(rotated);
 assert.ok(Math.abs(q.light[2]-f.light[2])<1e-12&&Math.abs(q.light[1]-f.light[0])<1e-12&&Math.abs(q.light[0]+f.light[1])<1e-12);
 const interior=[r,...Array.from({length:8},(_,i)=>tree(4*Math.cos(i*Math.PI/4),4*Math.sin(i*Math.PI/4),25))],s=measureStand(interior,[r]).get(r);
 assert.ok(s.light[2]<-.15&&s.light[3]>0&&s.height<.83,'shaded lower boughs shorten and rise');assert.ok(no.light[2]>0&&no.light[3]<0,'open-grown low boughs widen and hang');
});
const ab=async f=>{const v=await readFile(new URL('../dist/media/'+f,import.meta.url));return v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength);};
async function mesh(kind,l){let o=decodeStandMesh(await ab('montane-stand/'+kind+'-'+l+'.bin'));
 if(l==='mid')o=clusterMesh(o,kind);o=shapeMatureCrown(replaceBole(o,decodeBole(await ab('old-growth/'+kind+'-'+l+'.bin')),kind),kind);
 return kind==='fir'?graft(o,decodeShell(await ab('mature-bough/'+l+'.bin'))):o;}
test('all four production tiers keep root and branch axes, source indices and UVs; deformed shell stays inside culling bounds',async()=>{
 for(const kind of ['fir','pine'])for(const l of ['near','mid']){
  const g=await mesh(kind,l),p=g.attributes.position,ids=g.index.array.slice(),uv=g.attributes.uv.array.slice();prepareStrata(g,196);
  assert.deepEqual(g.index.array,ids);assert.deepEqual(g.attributes.uv.array,uv);
  const m=g.attributes.wmLimbField,b=g.attributes.wmBoleMask,box=g.boundingBox,sp=g.boundingSphere,v=new T.Vector3();let mobile=0;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=[m.getX(i),m.getY(i),m.getZ(i)];
   if(b.getX(i)||Math.hypot(x,z)<=.026)assert.ok(f.every(q=>q===0));if(f[2]>.30)mobile++;
   for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const [reach,lift] of [[-.18,.025],[.15,-.05]]){
    const side=.37*(f[0]*Math.cos(a)+f[1]*Math.sin(a)),k=1+side+f[2]*reach;
    v.set(x*k,y+f[2]*lift-.10*side,z*k);assert.ok(box.containsPoint(v)&&sp.containsPoint(v));
   }
  }
  assert.ok(mobile>80);assert.equal(g.attributes.wmGapLight.count,196);
 }
});
test('colour and alpha-cutout shadow use same deformation; no new fragment sampler, no dynamic geometry',()=>{
 const shaders=[];for(const [name,mat] of [['standard',new T.MeshStandardMaterial()],['depth',new T.MeshDepthMaterial()],['lambert',new T.MeshLambertMaterial()]]){
  const original=T.ShaderLib[name],s={vertexShader:original.vertexShader,fragmentShader:original.fragmentShader};
  applyStrataMaterial(mat);mat.onBeforeCompile(s);assert.equal(s.fragmentShader,original.fragmentShader);
  assert.match(s.vertexShader,/float wmSideLight=dot/);assert.match(s.vertexShader,/transformed\.xz\+=position/);
  shaders.push(s.vertexShader.match(/transformed\.xz\+=position[^\n]+/)[0]);
 }assert.equal(new Set(shaders).size,1);
});
test('write changes only measured Y column; exact root, yaw, count and colours; multiple tiers receive the same trait',()=>{
 const r=tree(0,0,19),n=tree(3,.1,26),profiles=measureStand([r,n],[r]),g=new T.BufferGeometry();
 g.setAttribute('wmGapLight',new T.InstancedBufferAttribute(new Float32Array(196*4),4));
 const m=new T.InstancedMesh(g,new T.MeshBasicMaterial(),196),M=new T.Matrix4().compose(new T.Vector3(5,10,-8),new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.033),new T.Vector3(18,23,18));
 m.setMatrixAt(0,M);m.count=1;const before=m.instanceMatrix.array.slice(),base=Array.from(before.slice(0,16));
 writeStrata(m,[r],profiles);const after=m.instanceMatrix.array;assert.equal(m.count,1);for(let i=0;i<after.length;i++)if(i<4||i>6)assert.equal(after[i],before[i]);
 assert.ok(after[5]<before[5]*.83);assert.deepEqual(Array.from(after.slice(12,16)),base.slice(12));assert.deepEqual(Array.from(g.attributes.wmGapLight.array.slice(0,4)),Array.from(new Float32Array(profiles.get(r).light)));
});
test('real stand commits complete scanner shell before strata; failed shell and disabled profile keep fallback untouched',async()=>{
 const s=spawn(0),trees=Array.from({length:230},(_,i)=>{const z=s.z+(i%23-11)*4;return[roadX(z)-18-Math.floor(i/23)*6,79,z,21,(i*.77)%(Math.PI*2),15+i%12,.96];}),selected=new Set(trees.slice(0,15)),detail=new Set(trees.slice(0,6));
 async function make(enabled,fail){const scene=new T.Scene(),tier=createMontaneStand(scene,trees,{enableGrowth:true,enableBough:true,enableStrata:enabled,
  loadTexture:async()=>new T.Texture(),fetchFn:async u=>fail&&u.pathname.endsWith('/mature-bough/mid.bin')?new Response(null,{status:404}):new Response(await readFile(u))});
  tier.load();for(let i=0;i<1000&&(!['ready','fallback'].includes(tier.boughState)||tier.state!=='ready');i++)await new Promise(r=>setTimeout(r,3));
  assert.equal(tier.state,'ready');assert.equal(tier.boughState,fail?'fallback':'ready');await new Promise(r=>setTimeout(r,4));tier.update(s.x,s.z,selected,detail);return {scene,tier};}
 const a=await make(false,false),b=await make(true,false),c=await make(false,true),d=await make(true,true);
 assert.deepEqual(b.tier.counts,a.tier.counts);assert.deepEqual(d.tier.counts,c.tier.counts);
 for(let i=0;i<4;i++){const m=a.scene.children[i],n=b.scene.children[i],old=c.scene.children[i],missing=d.scene.children[i];
  assert.ok(n.geometry.attributes.wmGapLight);assert.deepEqual(m.geometry.index.array,n.geometry.index.array);assert.equal(old.geometry.attributes.wmGapLight,undefined);assert.equal(missing.geometry.attributes.wmGapLight,undefined);
  assert.deepEqual(missing.instanceMatrix.array,old.instanceMatrix.array);assert.deepEqual(missing.geometry.attributes.position.array,old.geometry.attributes.position.array);
  for(let j=0;j<m.count;j++)assert.deepEqual(m.instanceMatrix.array.subarray(16*j+12,16*j+16),n.instanceMatrix.array.subarray(16*j+12,16*j+16));
 }
});
