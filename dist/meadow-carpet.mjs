import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,fb,smooth} from './world.mjs';
import {meadowFloorWeight} from './meadow-floor.mjs';

export const carpetLimit=2700,carpetTile=8,carpetSpacing=8/14;
const fadeStart=13,fadeEnd=20,activeRadius=24.5,refresh=4.2;
export const carpetFade=d=>1-smooth(fadeStart,fadeEnd,d);
const seed=(x,z)=>((Math.imul(x,73856093)^Math.imul(z,19349663)^739391)>>>0);

// Keep short plants clear of solid rock centres, trunks and the woody core of
// wetland shrubs. A compact spatial index keeps far rocks out of local work.
export function carpetObstacles(rocks=[],trees=[],shrubs=[]){
 const bins=new Map(),size=8;
 function add(x,z,r){
  for(let iz=Math.floor((z-r)/size);iz<=Math.floor((z+r)/size);iz++)
   for(let ix=Math.floor((x-r)/size);ix<=Math.floor((x+r)/size);ix++){
    const key=ix+':'+iz;if(!bins.has(key))bins.set(key,[]);bins.get(key).push([x,z,r]);
   }
 }
 for(const [x,,z,s] of rocks)add(x,z,Math.max(.42,s*.89+.19));
 for(const [x,,z,h=8] of trees)add(x,z,Math.max(.30,Math.min(.90,h*.067)));
 for(const [x,,z,w] of shrubs)add(x,z,.48*w);
 const point=(x,z)=>!(bins.get(Math.floor(x/size)+':'+Math.floor(z/size))??[]).some(([a,b,r])=>(x-a)**2+(z-b)**2<r*r);
 // Optional finite-footprint query for multi-root plant beds. The old
 // centre-point queries and bin contents are unchanged.
 point.disk=(x,z,radius)=>{
  for(let j=Math.floor((z-radius)/size);j<=Math.floor((z+radius)/size);j++)for(let i=Math.floor((x-radius)/size);i<=Math.floor((x+radius)/size);i++){
   const near=bins.get(i+':'+j);if(near&&near.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+radius)**2))return false;
  }return true;
 };return point;
}
// The world grid is fixed, not randomized around the camera. Adjacent tiles
// never reuse their points; returning to the same place yields the same turf.
export function carpetTilePlants(tx,tz,sample,clear=()=>true){
 const out=[],n=14;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const gx=tx*n+i,gz=tz*n+j,r=seedRand(seed(gx,gz));
  const x=(gx+.13+.74*r())*carpetSpacing,z=(gz+.13+.74*r())*carpetSpacing;
  const sx=.87+.42*r(),h=.65+.65*r(),yaw=r()*Math.PI*2,tint=.81+.27*r(),chance=r();
  if(z<-425||z>635||Math.abs(x-roadX(z))<6.45+.20*sx)continue;
  const y=sample(x,z);
  if(!Number.isFinite(y)||y<WATER+.43)continue;
  const s=Math.hypot(sample(x+.7,z)-y,sample(x,z+.7)-y)/.7;
  if(!Number.isFinite(s)||s>.55)continue;
  const cover=meadowFloorWeight(x,y,z,s);
  if(cover<.20)continue;
  const drift=smooth(.30,.70,fb(x/4.8+22,z/5.9-16));
  const probability=cover*(.55+.40*drift);
  if(chance>probability||!clear(x,z))continue;
  out.push([x,y-.025,z,sx,yaw,h,tint]);
 }
 return out;
}
// Broad-base bent blades with narrow taper, unlike the larger sedge clumps.
// Original eight-blade mesh, 24 triangles. Height and rotation vary by plant.
export function carpetGeometry(){
 const r=seedRand(572461),p=[],c=[],base=new T.Color(0x566944),green=new T.Color(0x92a561),straw=new T.Color(0xb5a56b);
 const triangle=(...vertices)=>{for(const [v,col] of vertices){p.push(...v);c.push(...col.toArray());}};
 for(let i=0;i<8;i++){
  const a=(i+.35*r())*Math.PI*2/8,dx=Math.cos(a),dz=Math.sin(a),side=[-dz,dx];
  const root=.05+.180*r(),x=dx*root,z=dz*root,h=.17+.19*r(),lean=.16+.20*r();
  const w=.018+.019*r(),c0=base.clone().lerp(green,.18+.23*r()),c1=green.clone().lerp(straw,r()**2*.55),c2=green.clone().lerp(straw,.22+.42*r());
  const edge=(t,v)=>{
   const y=h*t*(1-.11*t*t),off=lean*t*t,width=w*v*(1-t)**.65;
   const color=t===0?c0:t===1?c2:c1;
   return [[x+dx*off+side[0]*width,y+.009,z+dz*off+side[1]*width],color];
  };
  const a0=edge(0,-1),b0=edge(0,1),a1=edge(.48,-1),b1=edge(.48,1),tip=edge(1,0);
  triangle(a0,b0,a1);triangle(b0,b1,a1);triangle(a1,b1,tip);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}
export function attachCarpetFade(material){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   #ifdef USE_INSTANCING
    vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
    float d=length(cameraPosition.xz-root.xz);
    transformed*=1.-smoothstep(${fadeStart.toFixed(1)},${fadeEnd.toFixed(1)},d);
   #endif`);
 };
 material.customProgramCacheKey=()=>key+':meridian-carpet-fade-v1';return material;
}
export function createMeadowCarpet(scene,sample,obstacles={}){
 const clear=carpetObstacles(obstacles.rocks,obstacles.trees,obstacles.shrubs),cache=new Map();
 const g=carpetGeometry(),mat=attachCarpetFade(new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
 const mesh=new T.InstancedMesh(g,mat,carpetLimit);
 mesh.name='Camera-local meadow blades';mesh.boundingSphere=new T.Sphere();mesh.count=0;mesh.visible=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
 const p=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),matrix=new T.Matrix4(),col=new T.Color();
 let lastX=Infinity,lastZ=Infinity,updates=0;
 const tile=(tx,tz)=>{
  const key=tx+':'+tz;
  if(!cache.has(key))cache.set(key,carpetTilePlants(tx,tz,sample,clear));
  return cache.get(key);
 };
 function update(x,z){
  if(Math.hypot(x-lastX,z-lastZ)<refresh)return;
  lastX=x;lastZ=z;updates++;
  if(z< -450||z>660||Math.abs(x-roadX(z))>205){mesh.count=0;mesh.visible=false;cache.clear();return;}
  const selected=[],r2=activeRadius*activeRadius;
  for(let tz=Math.floor((z-activeRadius)/carpetTile);tz<=Math.floor((z+activeRadius)/carpetTile);tz++)
   for(let tx=Math.floor((x-activeRadius)/carpetTile);tx<=Math.floor((x+activeRadius)/carpetTile);tx++){
    for(const plant of tile(tx,tz)){
     const d=(plant[0]-x)**2+(plant[2]-z)**2;if(d<=r2)selected.push([plant,d]);
    }
   }
  for(const key of cache.keys()){
   const [tx,tz]=key.split(':').map(Number);
   if(Math.abs((tx+.5)*carpetTile-x)>49||Math.abs((tz+.5)*carpetTile-z)>49)cache.delete(key);
  }
  if(selected.length>carpetLimit)selected.sort((a,b)=>a[1]-b[1]||a[0][0]-b[0][0]||a[0][2]-b[0][2]);
  mesh.count=Math.min(selected.length,carpetLimit);mesh.visible=mesh.count>0;
  const lo=new T.Vector3(Infinity,Infinity,Infinity),hi=new T.Vector3(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<mesh.count;i++){
   const [X,Y,Z,sx,yaw,H,tint]=selected[i][0];
   p.set(X,Y,Z);lo.min(p);hi.max(p);scale.set(sx,H,sx);q.setFromAxisAngle(axis,yaw);
   matrix.compose(p,q,scale);mesh.setMatrixAt(i,matrix);
   col.setRGB(tint,tint,.96*tint);mesh.setColorAt(i,col);
  }
  // Refresh conservative instance bounds only when the local grid changes.
  // Three can now cull the batch in views where all tufts are off screen.
  if(mesh.count){
   mesh.boundingSphere.center.copy(lo).add(hi).multiplyScalar(.5);
   mesh.boundingSphere.radius=lo.distanceTo(hi)*.5+1.05;
  }
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 return {mesh,update,get count(){return mesh.count;},get updates(){return updates;}};
}
