import test from 'node:test';import assert from 'node:assert/strict';
import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';
import * as T from '../vendor/three.module.min.js';
import{makeTerrainData,findSpawn}from'../terrain-data.mjs';import{createTerrainGeometry}from'../terrain-render.mjs';import{planPilotWitnesses}from'../qa-poses.mjs';
import{floorBudget,FLOOR_FIELD_SIZE,PLANT_KINDS,createFloorContext,selectFloorRows,indexFloorPlan,selectStones,mossCells,selectMossCells}from'../forest-floor-data.mjs';
import{decodeFloorPlant,decodeFloorRelics,decodeFloorStones,plantBounds,sourceDryRay,mossGeometry,relicGeometry}from'../forest-floor-geometry.mjs';
import{createForestFloor,installFloorScans,floorGroundSamplerBudget}from'../forest-floor.mjs';
const root=new URL('../media/forest-floor/',import.meta.url),surveyRoot=new URL('../media/survey/',import.meta.url),read=(n,r=root)=>readFile(new URL(n,r)),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),json=async(n,r)=>JSON.parse(await read(n,r)),floats=b=>new Float32Array(ab(b));
const data=makeTerrainData(await json('survey.json',surveyRoot),floats(await read('dtm-f32le.bin',surveyRoot)),floats(await read('dsm-f32le.bin',surveyRoot)),new Uint8Array(await read('water-mask-u8.bin',surveyRoot)),await json('shore-clips.json',surveyRoot)),manifest=await json('../canopy/placements.json'),plan=await json('floor-plan.json'),context=createFloorContext(data,manifest),geometry=createTerrainGeometry(data),ray=sourceDryRay(geometry,data);
const near=[],mid=[];for(const k of PLANT_KINDS){near.push(decodeFloorPlant(ab(await read(k+'-near.bin'))));mid.push(decodeFloorPlant(ab(await read(k+'-mid.bin'))));}
const bounds=plantBounds(near,mid),scans=decodeFloorRelics(ab(await read('relics.bin'))),stone=decodeFloorStones(ab(await read('stones.bin')));
test('exact CC0 source donor bytes, complete registered material and habitat fields, no painted orthophoto',async()=>{
 const p=await json('provenance.json');assert.equal(p.sourceCommit,'e1f31f12037ca42a489fc527bb3f945f58ed6a95');assert.equal(p.license,'CC0 1.0 Universal');
 const sha=b=>createHash('sha256').update(b).digest('hex');for(const [n,r]of Object.entries(p.inputs)){const b=await read(n);assert.equal(b.length,r.bytes);assert.equal(sha(b),r.sha256,n);}
 for(const [n,h]of Object.entries(p.derived))assert.equal(sha(await read(n)),h,n);
 const f=await read('floor-field-rgba8.bin');assert.equal(f.length,FLOOR_FIELD_SIZE**2*4);
 let moss=0,duff=0,rock=0,soil=0,mix=0;for(let i=0;i<f.length;i+=4){assert.ok(f[i]+f[i+1]+f[i+2]<=255);moss+=f[i]>125;duff+=f[i+1]>125;rock+=f[i+2]>125;soil+=255-f[i]-f[i+1]-f[i+2]>125;mix+=f[i]>15&&f[i+1]>15&&f[i+2]>15;}
 assert.ok(moss>1000&&duff>1000&&rock>1000&&soil>1000&&mix>500);
 assert.equal(floorGroundSamplerBudget,3);console.log('habitat patches', {moss,duff,rock,soil,mix});
});
test('every source dry plant/moss/debris/stone root is seated at actual clipped render-face ray; same lake and apparent corridor reservation',()=>{
 assert.ok(plan.plants.length>=8000&&plan.moss.length>=5000&&plan.moss.length<=10000&&plan.relics.length>=45&&plan.stones.length>=900);
 assert.ok(PLANT_KINDS.every((_,i)=>plan.plants.some(t=>t.k===i))&&[0,1,2,3,4,5].every(k=>plan.relics.some(t=>t.k===k)));
 let max=0;for(const t of plan.plants){assert.ok(context.clear(t.x,t.z,t.radius), 'live plant reserve');const y=ray(t.x,t.z);assert.notEqual(y,null);max=Math.max(max,Math.abs(y-.018-t.y));assert.ok(t.fit<=.052);}
 for(const t of [...plan.moss,...plan.relics,...plan.stones]){const r=t.r??t.extent??(t.stretch?t.radius*Math.max(1,t.stretch)+.06:t.radius+.045);assert.ok(data.walkable(t.x,t.z,r));assert.ok(context.pathDist(t.x,t.z)>=context.buffer+r);const y=ray(t.x,t.z);assert.notEqual(y,null);max=Math.max(max,Math.abs(y-t.y));}
 assert.ok(max<1e-7);assert.ok(ray.stats().maxError<1e-6);console.log('actual source dry root rays',ray.stats(),max);
});
test('real source low vegetation multi-root transforms follow actual native triangle; moss and relics all conform to dry TIN and retain physical relief',()=>{
 const up=new T.Vector3(0,1,0),q=new T.Quaternion(),qy=new T.Quaternion(),n=new T.Vector3(),m=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3(),v=new T.Vector3();
 let weakest=0,sampled=0;for(let i=0;i<plan.plants.length;i+=11){const r=plan.plants[i],g=near[r.k],a=g.attributes.position;
  q.setFromUnitVectors(up,n.fromArray(r.normal)).multiply(qy.setFromAxisAngle(up,r.a));m.compose(p.set(r.x,r.y,r.z),q,s.set(r.sx,r.sy,r.sx));
  for(let j=0;j<a.count;j++){if(a.getY(j)>.024)continue;v.fromBufferAttribute(a,j).applyMatrix4(m);const ground=data.sampleTerrain(v.x,v.z);assert.notEqual(ground,null);weakest=Math.max(weakest,v.y-ground);sampled++;}
 }
 assert.ok(sampled>1000&&weakest<.13,'low source stem members remain near terrain even on triangle transitions');
 const mg=mossGeometry(plan.moss,data),rg=relicGeometry(plan.relics,scans,data);assert.equal(mg.index.count/3,plan.moss.length*12);assert.ok(rg.index.count/3<=floorBudget.relicTriangles);
 let peak=0;for(const [g,moss]of [[mg,true],[rg,false]]){const a=g.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),dy=a.getY(i)-data.sampleTerrain(x,z);assert.ok(!data.lakeContains(x,z)&&context.pathDist(x,z)>=context.buffer-.001);assert.ok(Number.isFinite(dy));if(moss)assert.ok(dy>=-.014&&dy<=.080);else peak=Math.max(peak,dy);}}
 let interior=0;const mp=mg.attributes.position;for(let i=0;i<mg.index.count;i+=3){const a=mg.index.getX(i),b=mg.index.getX(i+1),c=mg.index.getX(i+2),x=(mp.getX(a)+mp.getX(b)+mp.getX(c))/3,z=(mp.getZ(a)+mp.getZ(b)+mp.getZ(c))/3,y=(mp.getY(a)+mp.getY(b)+mp.getY(c))/3;interior=Math.max(interior,y-data.sampleTerrain(x,z));}assert.ok(interior<.13,'no lifted moss mat triangle interior');console.log('moss source TIN interior max relief',interior);
 assert.ok(peak>.15);console.log('actual low rooted vertices',sampled,'max upper offset',weakest,'relic relief',peak);
});
test('real native witness coordinates and dense view grid fit rational LOD; index is exact, no dropped plant roots on 296+ walking positions',()=>{
 const blocked=(x,z,r)=>manifest.trees.some(t=>Math.hypot(t.x-x,t.z-z)<t.collisionRadius+r),spawn=findSpawn(data,blocked),poses=planPilotWitnesses(data,blocked,manifest.trees,spawn).views,index=indexFloorPlan(plan),faces=bounds.map(b=>b.nearTriangles),cells=mossCells(plan.moss);
 let max=0,points=0;const summaries=[];
 const examine=(x,z,name=null)=>{const a=selectFloorRows(plan,x,z,faces,floorBudget,index),b=selectFloorRows(plan,x,z,faces);assert.deepEqual(a,b);assert.equal(a.dropped,0);const balanced=selectFloorRows(plan,x,z,faces,{...floorBudget,nearRadius:9.5,nearTriangles:24500},index);assert.equal(balanced.dropped,0);assert.equal(a.nearN+a.midN,balanced.nearN+balanced.midN);assert.ok(a.nearTriangles<=floorBudget.nearTriangles&&a.midN<=floorBudget.midInstances);const stones=selectStones(plan,x,z);const stoneFaces=stones.reduce((n,rs,k)=>n+rs.length*stone[3+k].index.count/3,0);const mats=selectMossCells(cells,x,z);assert.ok(mats.faces<=floorBudget.mossTriangles&&mats.cells.length<=floorBudget.mossDraws);const cost=a.faces+stoneFaces+mats.faces+plan.relics.reduce((n,r)=>n+scans[r.k].index.length/3,0);max=Math.max(max,cost);points++;if(name)summaries.push({name,x,z,near:a.nearN,mid:a.midN,stones:stones.reduce((n,s)=>n+s.length,0),triangles:cost});};
 for(let z=-90;z<=90;z+=9)for(let x=-90;x<=90;x+=9)if(data.walkable(x,z,.35))examine(x,z);
 for(const p of poses)examine(p.x,p.z,p.name);
 assert.ok(points>=296&&max<111000);assert.ok(summaries.find(s=>s.name==='source-ground-lookdown').near>=30);
 console.log('actual QA pose floor allocations',JSON.stringify(summaries),'max',max,'samples',points);
});
function mock(){
 const scene=new T.Scene(),base=new T.MeshStandardMaterial({name:'base'}),ground=new T.Mesh(geometry,base);scene.add(ground);
 const terrain={ground,ready:Promise.resolve(true),state:'ready'},renderer={capabilities:{isWebGL2:true}};
 const fetchFn=async url=>{const b=await readFile(url);return{ok:true,arrayBuffer:async()=>ab(b),json:async()=>JSON.parse(b)};},loadTexture=async()=>new T.Texture();
 const loadScans=async()=>({color:new T.DataArrayTexture(new Uint8Array(512*512*3*4),512,512,3),surface:new T.DataArrayTexture(new Uint8Array(512*512*3*4),512,512,3)});
 return {scene,base,ground,terrain,renderer,fetchFn,loadTexture,loadScans};
}
test('atomic complete source mount, unchanged ground geometry and actual source rows, fixed-camera no buffer churn, QA toggle restores baseline, genuine missing local file fails open (CPU harness)',async()=>{
 const a=mock(),floor=createForestFloor(a.scene,data,a);assert.equal(await floor.ready,true,floor.error);assert.equal(floor.status,'ready');assert.equal(a.ground.geometry,geometry);assert.notEqual(a.ground.material,a.base);
 const stones=floor.meshes.filter(m=>m.name.startsWith('Floor small mossy stones')),wood=floor.meshes.find(m=>m.name.includes('woody debris'));
 assert.equal(stones.length,3);for(const m of stones){assert.equal(m.material.map.flipY,false);assert.equal(m.material.normalMap.flipY,false);}
 assert.equal(wood.material.map.flipY,false);
 for(const m of floor.meshes.filter(m=>m.name.includes('herb')||m.name.includes('moss cushions')))assert.equal(m.material.map.flipY,true,'existing botanical atlas orientation retained');
 const spawn=findSpawn(data,()=>false);floor.update(spawn.x,spawn.z,14,true);const st=floor.stats;assert.ok(st.near>0&&st.mid>0&&st.draws<=27&&st.faces<=111000);const refs=floor.meshes.filter(m=>m.isInstancedMesh).map(m=>[m,m.instanceMatrix.version,m.count]);floor.update(spawn.x,spawn.z,15);for(const [m,v,n]of refs){assert.equal(m.instanceMatrix.version,v);assert.equal(m.count,n);}
 const peer=new T.Mesh(geometry,a.base);a.scene.add(peer);assert.equal(floor.bindGroundPeer(peer),true);assert.equal(peer.material,a.ground.material);floor.setVisible(false);assert.equal(peer.material,a.base);assert.equal(a.ground.material,a.base);assert.ok(floor.meshes.every(m=>!m.visible));floor.setVisible(true);assert.notEqual(a.ground.material,a.base);assert.ok(floor.meshes.some(m=>m.visible));floor.rollback('QA');assert.equal(a.ground.material,a.base);assert.deepEqual(a.scene.children,[a.ground,peer]);assert.equal(peer.material,a.base);
 const b=mock(),missing=createForestFloor(b.scene,data,{...b,fetchFn:u=>u.pathname.endsWith('fern0-near.bin')?Promise.resolve({ok:false}):b.fetchFn(u)});assert.equal(await missing.ready,false);assert.equal(missing.status,'fallback');assert.equal(b.ground.material,b.base);assert.deepEqual(b.scene.children,[b.ground]);
});

test('actual Three r160 standard shader composition keeps every GLSL preprocessor directive on its own line',()=>{
 const mat=new T.MeshStandardMaterial(),shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
 assert.equal(shader.fragmentShader.split('\n')[0],'#define STANDARD');
 installFloorScans(mat,{color:null,surface:null,field:null},98.75);
 mat.onBeforeCompile(shader,{});
 // Real renderer-standard shader, not an empty fake shader: the augmented
 // helper must not concatenate its closing brace with #define STANDARD.
 assert.equal((shader.fragmentShader.match(/^\s*#define STANDARD\s*$/gm)??[]).length,1);
 for(const line of shader.fragmentShader.split('\n'))if(/#(?:define|include|if|endif|else|elif|extension|version|pragma)\b/.test(line))assert.match(line,/^\s*#/,'invalid inline GLSL directive: '+line);
 assert(shader.fragmentShader.includes('floorScan(')&&shader.fragmentShader.includes('braiesFloorColor'));
 mat.dispose();
});
