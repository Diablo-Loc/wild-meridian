import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand} from '../dist/landscape.mjs';
import {roadX,roadHeight,terrain,WATER} from '../dist/world.mjs';
import {region,passGroundHeight,roadSection,passWeight,refinePass,createPassGround,groundAnchorSync} from '../dist/pass-ground-realism.mjs';
const scene=new T.Scene(),land=createLand(scene),original=scene.children[0].geometry,patch=refinePass(original);
test('detailed pass geometry replaces the original cells and retains exact lattice boundary heights',()=>{
 assert.equal(patch.base.index.count/3+patch.cells*2,original.index.count/3);
 assert.equal(patch.triangles,region.steps**2*patch.cells*2);assert.ok(patch.triangles<=56000);
 let outside=0;
 const p=patch.geo.attributes.position;
 for(let i=0;i<p.count;i+=6){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
  if(passWeight(x,z)===0){outside++;assert.ok(Math.abs(y-land.groundSurface(x,z))<.0001);}
  assert.ok(Math.abs((patch.at(x,z)??y)-y)<.00015);
 }
 assert.ok(outside>1200);
});
test('every sampled road triangle remains above the underlying detailed terrain, with a nearly closed shoulder seam',()=>{
 let min=1,mean=0,L=0,N=0;for(let z=596;z<680;z+=.14)for(let d=-5.45;d<=5.45;d+=.19){
  const x=roadX(z)+d,r=roadSection(x,z),y=patch.at(x,z);
  if(r.ad>r.edge)continue;
  const gap=r.height-y;assert.ok(gap>.006,'no coplanar road terrain');min=Math.min(min,gap);
  if(r.edge-r.ad<.30){mean+=gap;L++;}N++;
 }
 assert.ok(N>30000&&mean/L<.078);
 // The former location of the user's walking camera used analytic ground
 // 23cm above the rendered dirt. The new shoulder has actual elevation.
 const x=roadX(635)-6.4,old=land.groundSurface(x,635),next=patch.at(x,635);
 assert.ok(next-old>.19);assert.ok(Math.abs(next-roadHeight(635))<.09);
});
test('bounded opaque soil geometry never changes the distant world or creates a gap in unavailable-photo fallback',()=>{
 assert.equal(passGroundHeight(-1380,84,-250),84);
 assert.equal(passGroundHeight(roadX(385)-8,59,385),59);
 for(const z of [574,698,720])assert.equal(passWeight(roadX(z)-7,z),0);
 const S=new T.Scene(),g=new T.Mesh(original,new T.MeshStandardMaterial()),r=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial());
 S.add(g,r);let ready=true;
 const system=createPassGround(S,g,r,land.groundSurface,[],()=>ready);
 const x=roadX(635)-5.1;system.update(x,635);
 assert.equal(system.active,false,'never apply with missing PBR textures');assert.equal(g.geometry,original);assert.equal(system.footing(x,635,79),79);
});
test('existing grass and pebble matrices are reseated once, then restored byte-for-byte or refreshed after a new LOD buffer',()=>{
 const S=new T.Scene(),m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),2),M=new T.Matrix4(),z=635,x=roadX(z)-8;
 m.name='Pass apron leaf';m.setMatrixAt(0,M.makeTranslation(x,77,z));m.setMatrixAt(1,M.makeTranslation(x-80,77,z));S.add(m);
 const sync=groundAnchorSync(S,()=>77,(x,z,old)=>old+.245);const baseline=m.instanceMatrix.array.slice();
 sync(true);assert.ok(Math.abs(m.instanceMatrix.array[13]-77.245)<.00001);assert.equal(m.instanceMatrix.array[29],77);
 sync(true);assert.ok(Math.abs(m.instanceMatrix.array[13]-77.245)<.00001);
 sync(false);assert.deepEqual(m.instanceMatrix.array,baseline);
 m.setMatrixAt(0,M.makeTranslation(x,78,z));m.instanceMatrix.needsUpdate=true;sync(true);assert.ok(Math.abs(m.instanceMatrix.array[13]-78.245)<.00001);
 m.setMatrixAt(0,M.makeTranslation(x,80,z));m.instanceMatrix.needsUpdate=true;sync(false);assert.equal(m.instanceMatrix.array[13],80);
});
test('a complete optional surface is installed atomically and restored when leaving the pass or losing textures',()=>{
 const S=new T.Scene(),tex=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1),mat=new T.MeshStandardMaterial({map:tex,normalMap:tex,roughnessMap:tex});
 const G=new T.Mesh(original,mat),R=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial());S.add(G,R);let ready=true;
 const system=createPassGround(S,G,R,land.groundSurface,[],()=>ready),x=roadX(635)-5.1,z=635;
 for(let i=0;i<150&& !system.active;i++){system.update(x,z);if(!system.active)assert.equal(G.geometry,original);}
 assert.ok(system.active);assert.notEqual(G.geometry,original);assert.equal(G.geometry.index.count/3,original.index.count/3+patch.triangles-2*patch.cells);
 const m=S.getObjectByName('Grounded mountain road gravel grains');assert.ok(m.visible&&m.count>100&&m.count<=130);assert.ok(system.triangles<=65000);
 for(let i=0;i<m.count;i++){
  const M=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion();m.getMatrixAt(i,M);M.decompose(p,q,s);
  assert.ok(roadSection(p.x,p.z).ad>4.65);assert.ok(Math.abs(p.y-system.surface(p.x,p.z,land.groundSurface(p.x,p.z))-.25*s.y)<.0002);
 }
 const g=system.footing(x,z,terrain(x,z));assert.ok(Math.abs(g-roadSection(x,z).height)<.000001);
 system.update(roadX(385),385);assert.equal(G.geometry,original);assert.equal(m.visible,false);assert.equal(system.triangles,0);
 system.update(x,z);assert.ok(system.active);ready=false;system.update(x,z);assert.equal(G.geometry,original);assert.equal(system.active,false);
});
