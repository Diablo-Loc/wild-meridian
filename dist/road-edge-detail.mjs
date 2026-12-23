// Small crushed-rock fragments and low roadside grass. World-station seeds
// keep the gravel and tufts at the same positions when the player returns.
import * as T from './vendor/three.module.min.js';
import {HALF,WATER,LAKE_WALK_Z,roadX,seedRand,fb,smooth} from './world.mjs';
import {roadSkinHeight} from './road.mjs';
import {carpetGeometry,carpetObstacles} from './meadow-carpet.mjs';
import {roadDelineators} from './road-furniture.mjs';
export const edgeLimits=Object.freeze({stone:1560,grass:520,radius:64,fade:54});
const section=4,refresh=5;
const roadSample=(z,d)=>{
 const z0=-HALF+Math.floor((z+HALF)/5)*5,t=(z-z0)/5;
 return [roadX(z0)*(1-t)+roadX(z0+5)*t+d,roadSkinHeight(z0,d)*(1-t)+roadSkinHeight(z0+5,d)*t];
};
export function edgeSection(index,sample,clear=()=>true){
 const random=seedRand((Math.imul(index,73856093)^0x70a241a1)>>>0),stones=[],plants=[];
 for(const side of [-1,1]){
  const center=index*section+section*.5;
  // Leave the lake access and pass parking apron free for their authored geometry.
  if(center<-425||center>635||side>0&&(Math.abs(center-LAKE_WALK_Z)<43||center>588))continue;
  const patch=fb(side*12.3+center/13.7,center/22.9+19);
  const total=10+Math.floor(smooth(.27,.71,patch)*16);
  for(let i=0;i<total;i++){
   const z=index*section+.13+random()*(section-.26),r=.055+random()**2.4*.145;
   const onRoad=random()<.52;
   const d=side*(onRoad?4.44+random()*.43:5.76+random()**1.55*1.55);
   const [x,roadY]=roadSample(z,d);
   if(!clear(x,z,r))continue;
   const y=onRoad?roadY:sample(x,z);
   if(!Number.isFinite(y)||y<WATER+.35)continue;
   if(!onRoad){
    const dy=Math.hypot(sample(x+.18,z)-y,sample(x,z+.18)-y)/.18;
    if(!Number.isFinite(dy)||dy>.50)continue;
   }
   stones.push([x,y-.017,z,r,random()*Math.PI*2,r*(.44+.26*random()),.71+.52*random(),d]);
  }
  // Low intermittent roots near the rough edge, deliberately not a continuous hedge.
  const count=Math.floor(4+smooth(.36,.67,patch)*12);
  for(let i=0;i<count;i++){
   const z=index*section+.11+random()*(section-.22),d=side*(5.95+random()**1.6*1.35);
   const [x]=roadSample(z,d),y=sample(x,z),w=.50+.37*random();
   if(!Number.isFinite(y)||y<WATER+.43||!clear(x,z,.32))continue;
   const s=Math.hypot(sample(x+.23,z)-y,sample(x,z+.23)-y)/.23;
   if(!Number.isFinite(s)||s>.43)continue;
   plants.push([x,y-.024,z,w,random()*Math.PI*2,.44+.39*random(),.78+.32*random(),d]);
  }
 }
 return {stones,plants};
}
// Flattened irregular chip, five perimeter corners, 15 upper/side triangles.
export function chipGeometry(){
 const random=seedRand(91473),P=[],C=[],base=new T.Color(0x897d6a),top=new T.Color(0xb7aa93);
 const ring=Array.from({length:5},(_,i)=>{
  const a=(i+.2*random())*Math.PI*2/5,r=.66+.33*random();
  return [Math.cos(a)*r,0,-Math.sin(a)*r*.77];
 });
 const high=ring.map(([x,,z])=>[x*.67+.07,.48+.33*random(),z*.75-.06]);
 const face=(a,b,c,col)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)C.push(...col.toArray())};
 const peak=[.02,.82,-.08];
 for(let i=0;i<5;i++){
  const j=(i+1)%5,col=base.clone().lerp(top,random()*.43);
  face(ring[i],ring[j],high[i],col);face(ring[j],high[j],high[i],col);
  face(high[i],high[j],peak,top.clone().multiplyScalar(.85+.18*random()));
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));
 g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function fade(material){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
   vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
   transformed*=1.-smoothstep(54.,64.,length(cameraPosition.xz-root.xz));
  #endif`);
 };
 material.customProgramCacheKey=()=>key+':road-edge-fade-v1';return material;
}
export function createRoadEdge(scene,sample,obstacles={}){
 const clearTerrain=carpetObstacles(obstacles.rocks,obstacles.trees,obstacles.shrubs);
 const posts=roadDelineators(sample),postBins=new Map();
 for(const p of posts){
  const i=Math.floor(p.z/section);if(!postBins.has(i))postBins.set(i,[]);postBins.get(i).push(p);
 }
 const clear=(x,z,r)=>{
  if(!clearTerrain(x,z))return false;
  const i=Math.floor(z/section);for(let j=i-1;j<=i+1;j++)for(const p of postBins.get(j)??[])
   if(Math.hypot(x-p.x,z-p.z)<.32+r)return false;
  return true;
 };
 const batch=(geometry,limit,name,side)=>{
  const mesh=new T.InstancedMesh(geometry,fade(new T.MeshStandardMaterial({vertexColors:true,roughness:1,side})),limit);
  mesh.name=name;mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);return mesh;
 };
 const stones=batch(chipGeometry(),edgeLimits.stone,'Local shoulder crushed stone',T.FrontSide);
 const plants=batch(carpetGeometry(),edgeLimits.grass,'Local verge grass',T.DoubleSide),cache=new Map();
 const p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),m=new T.Matrix4(),c=new T.Color();
 let lastX=Infinity,lastZ=Infinity;
 function fill(mesh,items,limit){
  if(items.length>limit)items.sort((a,b)=>a[1]-b[1]);
  mesh.count=Math.min(items.length,limit);mesh.visible=mesh.count>0;
  const lo=new T.Vector3(Infinity,Infinity,Infinity),hi=new T.Vector3(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<mesh.count;i++){
   const [x,y,z,r,a,h,t]=items[i][0];
   p.set(x,y,z);lo.min(p);hi.max(p);q.setFromAxisAngle(axis,a);s.set(r,h,r);m.compose(p,q,s);mesh.setMatrixAt(i,m);
   mesh.setColorAt(i,c.setRGB(t,t,t*.96));
  }
  if(mesh.count){mesh.boundingSphere.center.copy(lo).add(hi).multiplyScalar(.5);mesh.boundingSphere.radius=lo.distanceTo(hi)*.5+1;}
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 function update(x,z){
  if(Math.hypot(lastX-x,lastZ-z)<refresh)return;lastX=x;lastZ=z;
  if(z<-490||z>700||Math.abs(x-roadX(z))>80){stones.count=plants.count=0;stones.visible=plants.visible=false;cache.clear();return;}
  const selected=[[],[]],r2=edgeLimits.radius**2;
  for(let i=Math.floor((z-edgeLimits.radius)/section);i<=Math.floor((z+edgeLimits.radius)/section);i++){
   if(!cache.has(i))cache.set(i,edgeSection(i,sample,clear));
   const group=cache.get(i);
   for(const [k,arr] of [[0,group.stones],[1,group.plants]])for(const t of arr){
    const d=(t[0]-x)**2+(t[2]-z)**2;if(d<r2)selected[k].push([t,d]);
   }
  }
  for(const i of cache.keys())if(Math.abs((i+.5)*section-z)>edgeLimits.radius+24)cache.delete(i);
  fill(stones,selected[0],edgeLimits.stone);fill(plants,selected[1],edgeLimits.grass);
 }
 return {update,materials:[stones.material,plants.material],get stones(){return stones.count},get grass(){return plants.count}};
}
