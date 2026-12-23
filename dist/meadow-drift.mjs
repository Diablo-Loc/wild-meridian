// Layered grass drifts between the close blade carpet and far ground texture.
// Deterministic world grid; geometry follows the drawn triangles, not the
// analytic terrain. Keep the gravel, walk, water and stems clear.
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,LAKE_WALK_Z,seedRand,fb,smooth} from './world.mjs';
import {meadowFloorWeight} from './meadow-floor.mjs';
import {carpetObstacles} from './meadow-carpet.mjs';
export const driftLimits=Object.freeze({count:3600,tile:10,spacing:10/6,near:15,fullNear:23,fullFar:62,far:76});
const {count,tile,spacing,near,fullNear,fullFar,far}=driftLimits;
export const driftFade=d=>smooth(near,fullNear,d)*(1-smooth(fullFar,far,d));
const swathe=(x,z)=>smooth(.27,.67,fb(x/8.2+41,z/15.6-23));
export function meadowDriftTile(tx,tz,ground,clear=()=>true){
 const out=[],n=tile/spacing;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const gx=tx*n+i,gz=tz*n+j,r=seedRand((Math.imul(gx,73856093)^Math.imul(gz,19349663)^1457239)>>>0);
  const x=(gx+.13+.74*r())*spacing,z=(gz+.13+.74*r())*spacing;
  const d=x-roadX(z),y=ground(x,z);
  if(!Number.isFinite(y)||y<WATER+1.3||Math.abs(d)<8.3||z<-425||z>575||d>0&&Math.abs(z-LAKE_WALK_Z)<48)continue;
  const slope=Math.hypot(ground(x+.7,z)-y,ground(x,z+.7)-y)/.7;
  if(!Number.isFinite(slope)||slope>.62)continue;
  const cover=meadowFloorWeight(x,y,z,slope);
  if(cover<.19)continue;
  // Long, broken swathes following the valley; irregular edges and open pockets.
  const patch=swathe(x,z);
  if(r()>cover*(.36+.60*patch)||!clear(x,z))continue;
  const breadth=1.08+.50*r()+.34*patch,height=.77+.52*r()+.40*patch;
  out.push([x,y-.026,z,breadth,r()*Math.PI*2,height,.84+.19*r()+.10*patch]);
 }
 return out;
}
export function driftGeometry(){
 const rng=seedRand(954261),p=[],c=[];
 const base=new T.Color(0x6d783e),mid=new T.Color(0x9da460),tip=new T.Color(0xbfb478);
 const emit=(...verts)=>{for(const [v,col] of verts){p.push(...v);c.push(...col.toArray())}};
 for(let k=0;k<6;k++){
  const a=k*2.39996+.35*rng(),dx=Math.cos(a),dz=Math.sin(a);
  const root=.06+.22*rng(),x=dx*root,z=dz*root,h=.22+.25*rng(),lean=.18+.25*rng(),w=.052+.029*rng();
  const col=mid.clone().lerp(tip,.15+.45*rng());
  const v=(t,s)=>[[x+dx*lean*t*t-dz*w*s*(1-t),h*t,z+dz*lean*t*t+dx*w*s*(1-t)],t===0?base:t===1?tip:col];
  const a0=v(0,-1),b0=v(0,1),a1=v(.52,-1),b1=v(.52,1),peak=v(1,0);
  emit(a0,b0,a1);emit(b0,b1,a1);emit(a1,b1,peak);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}
// World-aligned colour field beneath the drifts, including distant grass
// beyond the geometry radius. Each texel uses the same patch and cover
// functions as planting. Edge zeroing prevents leakage into road or lake.
export const driftField=Object.freeze({x:-790,z:-425,w:650,h:1000,nx:256,nz:384});
export function meadowDriftField(ground){
 const {x,z,w,h,nx,nz}=driftField,pixels=new Uint8Array(nx*nz*2);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const px=x+(i+.5)*w/nx,pz=z+(j+.5)*h/nz,d=px-roadX(pz),y=ground(px,pz);
  if(!Number.isFinite(y)||Math.abs(d)<11||y<WATER+1.4||d>0&&Math.abs(pz-LAKE_WALK_Z)<50)continue;
  const slope=Math.hypot(ground(px+1,pz)-y,ground(px,pz+1)-y);
  if(!Number.isFinite(slope))continue;
  const cover=meadowFloorWeight(px,y,pz,slope)*smooth(11,16,Math.abs(d));
  const k=(j*nx+i)*2;pixels[k]=Math.round(255*cover);pixels[k+1]=Math.round(255*swathe(px,pz));
 }
 return pixels;
}
export function applyMeadowDriftGround(material,ground){
 const {x,z,w,h,nx,nz}=driftField;
 const map=new T.DataTexture(meadowDriftField(ground),nx,nz,T.RGFormat,T.UnsignedByteType);
 map.minFilter=map.magFilter=T.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;
 const bounds=new T.Vector4(x,z,w,h),prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmDriftField={value:map};shader.uniforms.wmDriftBounds={value:bounds};
  shader.vertexShader='varying vec2 vWmDrift;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWmDrift=position.xz;');
  shader.fragmentShader='varying vec2 vWmDrift;\nuniform sampler2D wmDriftField;\nuniform vec4 wmDriftBounds;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 wmDriftUV=(vWmDrift-wmDriftBounds.xy)/wmDriftBounds.zw;
   if(all(greaterThan(wmDriftUV,vec2(0.)))&&all(lessThan(wmDriftUV,vec2(1.)))){
    vec2 wmDrift=texture2D(wmDriftField,wmDriftUV).rg;
    // Light dry seed grass alternates with richer, shaded green turf.
    vec3 wmGrassTone=mix(vec3(1.16,1.10,.84),vec3(.61,.79,.58),wmDrift.g);
    diffuseColor.rgb*=mix(vec3(1.),wmGrassTone,wmDrift.r*.93);
   }`);
 };
 material.customProgramCacheKey=()=>key+':meadow-drift-ground-v1';material.needsUpdate=true;
}
function fadeMaterial(){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
 material.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
  vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
  float d=length(cameraPosition.xz-root.xz);
  transformed*=smoothstep(15.,23.,d)*(1.-smoothstep(62.,76.,d));
 #endif`);};
 material.customProgramCacheKey=()=>'meridian-meadow-drift-v1';return material;
}
export function createMeadowDrifts(scene,ground,obstacles={}){
 const clear=carpetObstacles(obstacles.rocks,obstacles.trees,obstacles.shrubs),cache=new Map();
 const mesh=new T.InstancedMesh(driftGeometry(),fadeMaterial(),count);mesh.name='Middle distance meadow drifts';
 mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
 const p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),m=new T.Matrix4(),color=new T.Color();
 let lastX=Infinity,lastZ=Infinity;
 function update(x,z){
  if(Math.hypot(x-lastX,z-lastZ)<5)return;lastX=x;lastZ=z;
  if(z<-510||z>660||Math.abs(x-roadX(z))>230){mesh.count=0;mesh.visible=false;cache.clear();return;}
  // Cache a slightly larger annulus than the visible fade range to avoid
  // visible additions when the player crosses a refresh boundary.
  const selection=[],outer=far+6,inner=near-6;
  for(let iz=Math.floor((z-outer)/tile);iz<=Math.floor((z+outer)/tile);iz++)for(let ix=Math.floor((x-outer)/tile);ix<=Math.floor((x+outer)/tile);ix++){
   const key=ix+':'+iz;if(!cache.has(key))cache.set(key,meadowDriftTile(ix,iz,ground,clear));
   for(const t of cache.get(key)){const d=(t[0]-x)**2+(t[2]-z)**2;if(d<outer*outer&&d>inner*inner)selection.push([t,d]);}
  }
  for(const key of cache.keys()){const [a,b]=key.split(':').map(Number);if(Math.abs((a+.5)*tile-x)>outer+20||Math.abs((b+.5)*tile-z)>outer+20)cache.delete(key);}
  if(selection.length>count)selection.sort((a,b)=>a[1]-b[1]||a[0][0]-b[0][0]||a[0][2]-b[0][2]);
  mesh.count=Math.min(count,selection.length);mesh.visible=mesh.count>0;
  const lo=new T.Vector3(Infinity,Infinity,Infinity),hi=new T.Vector3(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<mesh.count;i++){
   const [X,Y,Z,w,a,h,t]=selection[i][0];p.set(X,Y,Z);lo.min(p);hi.max(p);s.set(w,h,w);q.setFromAxisAngle(axis,a);
   mesh.setMatrixAt(i,m.compose(p,q,s));mesh.setColorAt(i,color.setRGB(t,t,.96*t));
  }
  if(mesh.count){mesh.boundingSphere.center.copy(lo).add(hi).multiplyScalar(.5);mesh.boundingSphere.radius=lo.distanceTo(hi)*.5+1.1;}
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 return {mesh,update,materials:[mesh.material],get count(){return mesh.count}};
}
