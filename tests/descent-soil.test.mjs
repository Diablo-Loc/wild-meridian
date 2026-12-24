import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX,terrain,HALF,lakeWalk} from '../dist/world.mjs';
import {soilZones,soilField,refineSoil,createDescentSoil} from '../dist/descent-soil.mjs';
function lattice(){
 const N=256,axis=(i,c)=>{const a=Math.round(N*.27),b=Math.round(N*.73),L=HALF+120;
  return i<a?-L+(c-205+L)*i/a:i<b?c-205+410*(i-a)/(b-a):c+205+(L-c-205)*(i-b)/(N-b);};
 const P=[],norm=[],uv=[],idx=[],G=new T.BufferGeometry();
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
  const x=axis(i,-275),z=axis(j,-85);P.push(x,terrain(x,z),z);norm.push(0,1,0);uv.push(x/4.5,z/4.5);
  if(i<N&&j<N){const a=j*(N+1)+i;idx.push(a,a+N+1,a+1,a+1,a+N+1,a+N+2);}
 }
 G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('normal',new T.Float32BufferAttribute(norm,3));G.setAttribute('uv',new T.Float32BufferAttribute(uv,2));G.setIndex(idx);return G;
}
const latticeGeo=lattice(),[descent,bay]=soilZones;
test('soil stops before pavement, water, pass, parking and the end of the deck',()=>{
 for(const r of soilZones)for(let z=r.z0;z<=r.z1;z+=3.2){
  for(const d of [-6.8,-4,0,5.5,6.8])assert.equal(soilField(r,roadX(z)+d,terrain(roadX(z)+d,z),z)[0],0);
  assert.equal(soilField(r,roadX(z)-16,19.3,z)[0],0);
 }
 for(const r of soilZones)for(const z of [620,635,719,-260])assert.equal(soilField(r,roadX(z)-20,56,z)[0],0);
 for(const [d,z] of [[7.7,-59],[10.05,-68],[8,-80],[7.5,-83]])assert.equal(soilField(bay,roadX(z)+d,21.1,z)[0],0);
 for(const u of [18.6,19.3,20.5,22.5])assert.equal(soilField(bay,lakeWalk()[0].x+u,20.35,-85)[0],0);
});
test('till, exposed loam, walking gravel and eroded lips are distinct physical classes',()=>{
 const max=[0,0,0,0],mins=[1,1,1,1];let soil=0,lip=0,silt=0;
 for(const r of soilZones)for(let z=r.z0;z<=r.z1;z+=1.1)for(let d=r.left;d<r.right;d+=.8){
  const x=roadX(z)+d,F=soilField(r,x,terrain(x,z),z);
  assert.ok(F.every(Number.isFinite));assert.ok(F[3]>=0&&F[3]<.37,'no hovering vegetation or abrupt ledge');
  if(F[0]<.4)continue;soil++;if(F[3]>.14)lip++;if(F[1]>.72)silt++;
  for(let k=0;k<4;k++){max[k]=Math.max(max[k],F[k]);mins[k]=Math.min(mins[k],F[k]);}
 }
 assert.ok(soil>3000&&lip>180&&silt>800);assert.ok(max[0]>.96&&max[2]-mins[2]>.55);
});
test('replacement triangles budgeted, indexed once, seamless at the outer ring, and match walking sampler',()=>{
 for(const r of soilZones){
  const {base,geo,at,cells,triangles}=refineSoil(latticeGeo,r);
  assert.equal(base.index.count/3,latticeGeo.index.count/3-2*cells);
  assert.equal(triangles,2*cells*r.steps*r.steps);assert.ok(triangles>4000&&triangles<42000,JSON.stringify({id:r.id,cells,triangles}));
  const P=geo.attributes.position,N=r.steps+1,coords=new Map();
  for(let i=0;i<P.count;i++){
   const x=P.getX(i),z=P.getZ(i),y=P.getY(i);
   if(i%N===0||i%N===N-1){const key=[x,z].join(':');if(coords.has(key))assert.ok(Math.abs(y-coords.get(key))<.00001);coords.set(key,y);}
   if(i%81===0){const h=at(x,z);if(h!==undefined)assert.ok(Math.abs(h-y)<.0002);}
  }
  assert.equal(at(roadX(635),635),undefined);
 }
});
test('module is atomic: no ready photos, distant pass and cleared region restore original topology and walking',()=>{
 const scene=new T.Scene(),m=new T.Mesh(latticeGeo,new T.MeshStandardMaterial({vertexColors:true}));scene.add(m);let ready=false;
 const system=createDescentSoil(scene,m,()=>ready);system.update(roadX(-85),-85);assert.equal(m.geometry,latticeGeo);assert.equal(system.region,'off');
 ready=true;system.update(roadX(635),635);assert.equal(m.geometry,latticeGeo);
 for(let i=0;i<1300&&system.region!=='bay';i++){system.update(roadX(-85),-85);if(system.region==='off')assert.equal(m.geometry,latticeGeo);}
 assert.equal(system.region,'bay');assert.ok(system.triangles>0);assert.notEqual(m.geometry,latticeGeo);assert.equal(system.footing(roadX(-85),-85,21.1),21.1);
 system.update(roadX(635),635);assert.equal(system.region,'off');assert.equal(m.geometry,latticeGeo);assert.equal(system.triangles,0);assert.equal(scene.children.filter(o=>o.visible).length,1);
});
test('the worn footpath retains its original pale aggregate while both banks keep distinct soil',()=>{
 const path=lakeWalk();
 for(const p of path.slice(5,12)){const w=soilField(bay,p.x,p.y,p.z);assert.ok(w[0]<.31);assert.ok(w[3]<.002);}
 let max=0;for(const p of path.slice(4,13))for(const dz of [-2,2,-3,3])max=Math.max(max,soilField(bay,p.x,terrain(p.x,p.z+dz),p.z+dz)[0]);
 assert.ok(max>.72,'loam on path flanks should not be washed out');
});
test('already placed shore pebbles follow a raised bank immediately and restore exactly on fallback',async()=>{
 const {createShoreFloor}=await import('../dist/shore-floor.mjs');
 const scene=new T.Scene(),m=new T.MeshStandardMaterial(),system=createShoreFloor(scene,terrain,[],m);
 const {x,z}=lakeWalk()[8];system.activate();system.update(x,z,null);
 const mesh=scene.children[0],count=mesh.count,baseline=mesh.instanceMatrix.array.slice(0,16*count);
 system.update(x,z,()=>.117);assert.equal(mesh.count,count);
 for(let j=0;j<baseline.length;j++)assert.ok(Math.abs(mesh.instanceMatrix.array[j]-baseline[j]-(j%16===13?.117:0))<.00001);
 system.update(x,z,null);assert.deepEqual(mesh.instanceMatrix.array.slice(0,16*count),baseline);
});
test('close descent cobbles are capped, grounded and absent on returning to Đèo Gió',()=>{
 const scene=new T.Scene(),m=new T.Mesh(latticeGeo,new T.MeshStandardMaterial());scene.add(m);
 const system=createDescentSoil(scene,m,()=>true,terrain),z=376,x=roadX(z)+12;
 for(let i=0;i<1000&&system.region!=='descent';i++)system.update(x,z);
 const stones=scene.getObjectByName('Loam-embedded till cobbles');assert.ok(stones.count>18&&stones.count<=154);
 assert.ok(stones.count*stones.geometry.attributes.position.count/3<=3080);
 const H=refineSoil(latticeGeo,descent),v=new T.Vector3(),q=new T.Quaternion(),scl=new T.Vector3(),M=new T.Matrix4();
 for(let i=0;i<stones.count;i++){stones.getMatrixAt(i,M);M.decompose(v,q,scl);assert.ok(Math.abs(v.y-H.at(v.x,v.z)-scl.y*.21)<.001);assert.ok(Math.abs(v.x-roadX(v.z))>=10.4);}
 system.update(roadX(635),635);assert.equal(stones.visible,false);assert.equal(stones.count,0);assert.equal(m.geometry,latticeGeo);
});
test('lake-trail pioneer plants form bounded rooted mats outside the gravel core and deck',()=>{
 const scene=new T.Scene(),g=new T.Mesh(latticeGeo,new T.MeshStandardMaterial());scene.add(g);const system=createDescentSoil(scene,g,()=>true,terrain);
 for(let i=0;i<1300&&system.region!=='bay';i++)system.update(-293,-84);
 const plants=scene.getObjectByName('Pioneer herbs on the banks of the lake trail');assert.ok(plants.visible&&plants.count>=45&&plants.count<=148);
 const M=new T.Matrix4(),H=refineSoil(latticeGeo,bay);
 for(let i=0;i<plants.count;i++){plants.getMatrixAt(i,M);const [x,y,z]=M.elements.slice(12,15),t=(x+299.7)/22.5;
  assert.ok(Math.abs(z+85-2.7*Math.sin(Math.PI*t))/Math.hypot(1,.377*Math.cos(Math.PI*t))>1.21);
  assert.ok(x< -280.1&&Math.abs(y-H.at(x,z)+.016)<.0001);
 }system.update(roadX(635),635);assert.equal(plants.visible,false);
});
