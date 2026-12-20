// Export actual terrain meshes and active instance LOD to an offline QA scene.
// This is neither a browser renderer nor an alternative release path.
import * as T from '../dist/vendor/three.module.min.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {createLand,makeCar} from '../dist/landscape.mjs';
import {visualCheck} from '../dist/visual-check.mjs';
import {addShoreFir,decodeFir,firPlant,newFirMaterial} from '../dist/fir.mjs';
import {spruceGeometry} from '../dist/forest.mjs';
import {terrain,WATER,roadX,spawn} from '../dist/world.mjs';

const [, , name, dest, study]=process.argv, pose=visualCheck(new URLSearchParams({view:name}));
const grove=study==='grove'&&name?.startsWith('bay-');
if(!pose||!dest||(study&&!grove&&(!['procedural','fir','packed'].includes(study)||name!=='roots')))throw Error('Usage: node tools/export-review.mjs <pose> <output.json> [procedural|fir|packed for roots; grove for bay views]');
const {x,z,yaw,pitch,hour}=pose;
const at=[x,terrain(x,z)+1.76,z];
const aim=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
const cam=new T.PerspectiveCamera(67,16/9,.12,10500);
cam.position.set(...at);cam.lookAt(...at.map((v,i)=>v+aim[i]*100));cam.updateMatrixWorld(true);
const scene=new T.Scene(), stats=createLand(scene);stats.updateForest(x,z);
if(name==='bay-car'){
 const car=makeCar(scene),parked=spawn(pose.stop),z=parked.z+3,x=roadX(z)+1;
 car.position.set(x,terrain(x,z)+.12,z);car.rotation.y=-Math.atan((roadX(z-5)-roadX(z))/5);
 for(const mesh of car.children){
  if(!mesh.name)mesh.name='Legacy wagon part';
  if(mesh.material.vertexColors&&mesh.geometry.attributes.color===undefined)throw Error('Vehicle grade missing vertex colors');
 }
}

const water=new T.Mesh(new T.PlaneGeometry(5300,5300),new T.MeshStandardMaterial({color:0x32655e,roughness:.19}));
water.name='Water placeholder';water.position.y=WATER;water.rotation.x=-Math.PI/2;scene.add(water);scene.updateMatrixWorld(true);
// A fixed off-trail planting for the same-height A/B comparison, not live content.
const {x:px,z:pz,height,rotation}=firPlant,py=terrain(px,pz);
if(grove){
 const src=readFileSync(new URL('../dist/media/fir/tree.bin',import.meta.url));
 const firs=addShoreFir(scene,{fetchFn:async()=>new Response(src),loadTexture:async()=>new T.Texture()});
 if(!await firs.update(x,z))throw Error('Failed to load packed review foliage');
 // Split the shared, grouped geometry into the two material passes expected
 // by the offline mesh export. This affects QA only, not game draw calls.
 for(const plant of firs.plants){
  const detail=plant.children[1];
  if(!detail.visible)continue;
  for(const part of detail.geometry.groups){
   const g=detail.geometry.clone();g.clearGroups();
   g.setIndex(new T.BufferAttribute(detail.geometry.index.array.slice(part.start,part.start+part.count),1));
   const mesh=new T.Mesh(g,detail.material[part.materialIndex]);
   mesh.name='Bay Grove specimen';
   mesh.scale.copy(detail.scale);plant.add(mesh);
  }
  detail.visible=false;
 }
 scene.updateMatrixWorld(true);
}
const planting=study&&!grove?{kind:study,at:[px,py,pz],height,rotation}:null;
if(study==='procedural'){
 const g=spruceGeometry(0,72),scale=height/1.012;
 const crown=new T.Mesh(g.foliage,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
 const bark=new T.Mesh(g.bark,new T.MeshStandardMaterial({color:0xad9f89,roughness:1}));
 bark.material.name='natural:pine_bark';
 for(const o of [crown,bark]){
  o.name='Fir study comparator';o.position.set(px,py,pz);
  o.rotation.y=rotation;o.scale.setScalar(scale);scene.add(o);
 }
 scene.updateMatrixWorld(true);
}
if(study==='packed'){
 const data=readFileSync(new URL('../dist/media/fir/tree.bin',import.meta.url));
 const source=decodeFir(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
 const materials=newFirMaterial(new T.Texture(),new T.Texture());
 for(const part of source.groups){
  const geometry=source.clone();geometry.clearGroups();
  geometry.setIndex(new T.BufferAttribute(source.index.array.slice(part.start,part.start+part.count),1));
  const tree=new T.Mesh(geometry,materials[part.materialIndex]);
  tree.position.set(px,py,pz);tree.rotation.y=rotation;tree.scale.setScalar(height/source.boundingBox.max.y);
  tree.name='Packed fir';scene.add(tree);
 }
 scene.updateMatrixWorld(true);
}

const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
const matrix=new T.Matrix4(), color=new T.Color(), center=new T.Sphere();
const meshGroups=[];
const coords=(attrs,k)=>attrs[k]?Array.from(attrs[k].array):null;
const tri={count:0};
scene.traverseVisible(mesh=>{
 if(!mesh.isMesh||!f.intersectsObject(mesh))return;
 const g=mesh.geometry, m=mesh.material;
 const instanceRows=[];
 if(mesh.isInstancedMesh){
  if(!g.boundingSphere)g.computeBoundingSphere();
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);
   matrix.premultiply(mesh.matrixWorld);
   center.copy(g.boundingSphere).applyMatrix4(matrix);
   if(!f.intersectsSphere(center))continue;
   color.setRGB(1,1,1);if(mesh.instanceColor)mesh.getColorAt(i,color);
   instanceRows.push([matrix.toArray(),color.toArray()]);
  }
 }else instanceRows.push([mesh.matrixWorld.toArray(),[1,1,1]]);
 if(!instanceRows.length)return;
 const a=g.attributes,n=a.position.count, texture=m.name.startsWith('natural:')?m.name.slice(8):m.name.startsWith('fir:')?m.name:null;
 tri.count+=(g.index?.count??n)/3*instanceRows.length;
 meshGroups.push({name:mesh.name||g.type,positions:coords(a,'position'),index:g.index?Array.from(g.index.array):null,
  colors:m.vertexColors?coords(a,'color'):null,uv:coords(a,'uv'),base:m.color?.toArray()??[1,1,1],
  texture,roughness:m.roughness,instanceRows,smooth:n===66049||m.name.startsWith('fir:')||mesh.name==='Alpine ridges'||mesh.name.startsWith('Wagon finish')});
});
writeFileSync(dest,JSON.stringify({pose,at,aim,hour,meshGroups,planting}));
console.log(JSON.stringify({view:name,groups:meshGroups.length,objects:meshGroups.reduce((a,g)=>a+g.instanceRows.length,0),triangles:tri.count}));
