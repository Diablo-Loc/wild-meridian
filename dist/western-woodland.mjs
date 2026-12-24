// A continuous subalpine woodland on the western mountainsides, with
// irregular stand edges, a soft upper treeline, and open rocky gullies.
// Landscape is fictional; the ecology follows the Braies nature park:
// https://parchi-naturali.provincia.bz.it/en/fanes-sennes-prags-fanes-senes-braies-nature-park-habitats
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,fb,smooth,seedRand} from './world.mjs';
import {farCrownTexture,farCrownGeometry,farCrownMaterial} from './photographic-far-spruce.mjs';
import {spruceGeometry} from './forest.mjs';
import {photographicSpruce} from './near-photographic-spruce.mjs';
import {photographicMidSpruce,photographicMidMaterial} from './photographic-mid-spruce.mjs';
import {surface} from './materials.mjs';

export const bounds=Object.freeze([-1880,-1250,1440,1944]);
const unit=12;
export function westernTreeline(x,z){return 313+91*(fb(x/205+3,z/218-7)-.5)+26*Math.sin(z/207+x/321);}
export function westernZone(x,z){
 const d=roadX(z)-x;
 return smooth(165,265,d)*smooth(-1880,-1680,x)*(1-smooth(-565,-440,x))*
  smooth(-1250,-1050,z)*(1-smooth(515,694,z));
}
export function westernCover(x,y,z,slope=0){
 const zone=westernZone(x,z);
 if(zone===0||y<WATER+5)return 0;
 const line=westernTreeline(x,z);
 const patch=fb(x/101+13,z/119-4),gully=fb(x/47+25,z/53-11);
 return zone*smooth(WATER+6,58,y)*(1-smooth(line-47,line+18,y))*
  (1-smooth(.77,1.36,slope))*smooth(.20,.51,patch)*
  (.72+.28*smooth(.28,.61,gully));
}
export function removeExposedWestTree(x,y,z,slope){
 return westernZone(x,z)>.46&&(y>westernTreeline(x,z)+3||slope>1.46);
}
export function westSlopePlanting(ground,trees=[],rocks=[]){
 const bins=new Map(),out=[],random=seedRand(431865);
 const key=(x,z)=>Math.floor(x/unit)+':'+Math.floor(z/unit);
 const put=(x,z,r)=>{let k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,r]);};
 for(const [x,,z,w] of trees)put(x,z,Math.max(2,w*.20));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(1.2,w*.85));
 const clear=(x,z,r)=>{
  const i=Math.floor(x/unit),j=Math.floor(z/unit);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)
   for(const [X,Z,R] of bins.get((i+a)+':'+(j+b))??[])
    if(Math.hypot(X-x,Z-z)<r+R)return false;
  return true;
 };
 // Jittered spacing never gives straight rows; thinning near the treeline
 // is gradual and stems become shorter, not isolated mature cones.
 for(let z0=-1250;z0<694;z0+=10)for(let x0=-1880;x0<-440;x0+=10){
  const x=x0+10*random(),z=z0+10*random(),y=ground(x,z);
  const slope=Math.hypot(ground(x+7,z)-ground(x-7,z),ground(x,z+7)-ground(x,z-7))/14;
  const cover=westernCover(x,y,z,slope);
  if(cover<.10||random()>.91*cover**.78)continue;
  const localSlope=Math.hypot(ground(x+3,z)-ground(x-3,z),ground(x,z+3)-ground(x,z-3))/6;
  if(localSlope>1.48)continue;
  const upper=smooth(westernTreeline(x,z)-95,westernTreeline(x,z)+12,y);
  const h=(13+13*random()**.70)*(1-.48*upper),w=h*(1.25+.29*random());
  const radius=Math.max(2.5,w*.155);
  if(!clear(x,z,radius))continue;
  put(x,z,radius);out.push([x,y-.035,z,w,random()*Math.PI*2,h,.82+.24*random()]);
 }
 return out;
}
// Continuous shading of the floor follows actual local stem density; this
// is not a forest photograph pasted on top of the geometry.
export function westCanopyField(ground,trees){
 const [xmin,zmin,w,h]=bounds,W=240,H=324,grid=new Float32Array(W*H);
 for(const [x,,z,width] of trees){
  if(x<xmin-30||z<zmin-30||x>xmin+w+30||z>zmin+h+30)continue;
  const R=Math.max(6,width*.64),i0=Math.max(0,Math.floor((x-R-xmin)/6)),i1=Math.min(W-1,Math.ceil((x+R-xmin)/6));
  const j0=Math.max(0,Math.floor((z-R-zmin)/6)),j1=Math.min(H-1,Math.ceil((z+R-zmin)/6));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const d=Math.hypot(x-(xmin+(i+.5)*6),z-(zmin+(j+.5)*6))/R;
   grid[j*W+i]=1-(1-grid[j*W+i])*(1-.86*(1-smooth(.25,1,d)));
  }
 }
 const rgba=new Uint8Array(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=xmin+(i+.5)*6,z=zmin+(j+.5)*6,y=ground(x,z);
  const slope=Math.hypot(ground(x+7,z)-ground(x-7,z),ground(x,z+7)-ground(x,z-7))/14;
  const zone=westernCover(x,y,z,slope),canopy=grid[j*W+i];
  rgba.set([Math.round(255*zone),Math.round(255*canopy),0,255],(j*W+i)*4);
 }
 return {width:W,height:H,rgba,bounds};
}
export function installWestFloor(material,field){
 const tex=new T.DataTexture(field.rgba,field.width,field.height,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const box=new T.Vector4(...field.bounds),prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmWestCanopy={value:tex};shader.uniforms.wmWestBounds={value:box};
  shader.vertexShader='varying vec2 vWestXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWestXZ=position.xz;');
  shader.fragmentShader='uniform sampler2D wmWestCanopy;\nuniform vec4 wmWestBounds;\nvarying vec2 vWestXZ;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   vec2 westUV=(vWestXZ-wmWestBounds.xy)/wmWestBounds.zw;
   if(all(greaterThan(westUV,vec2(0.)))&&all(lessThan(westUV,vec2(1.)))){
    vec2 west=texture2D(wmWestCanopy,westUV).rg;
    float weight=west.r;
    if(weight>.001){
     float canopy=west.g;
     vec3 floorColor=mix(vec3(.080,.105,.042),vec3(.025,.038,.018),canopy*.90);
     float drift=.81+.19*sin(vWestXZ.x*.052+vWestXZ.y*.038);
     diffuseColor.rgb=mix(diffuseColor.rgb,floorColor*drift,weight*.96);
    }
   }
  `);
 };
 material.customProgramCacheKey=()=>key+':west-canopy-v1';material.needsUpdate=true;
}
// Independent scenic forest batches; 18 triangles per crown, three photo
// variants and district frustum culling. No new texture or remote dependency.
export function createWestStands(scene,trees,{boughPhotos=null,midTexture=null,midUpgrade=null,label='Western'}={}){
 const base=new T.MeshStandardMaterial({color:0x4a6547,roughness:1,side:T.DoubleSide});
 const atlas=farCrownTexture(),batches=new Map(),meshes=[];
 const p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),axis=new T.Vector3(0,1,0),color=new T.Color();
 for(const t of trees){
  const x=Math.floor(t[0]/560),z=Math.floor(t[2]/560),variant=Math.abs(x*7+z*13)%3,key=x+':'+z;
  if(!batches.has(key))batches.set(key,{variant,trees:[]});
  batches.get(key).trees.push(t);
 }
 // Fallback is a genuine shaded cone, so a missing optional texture
 // does not create opaque card rectangles.
 const fallback=new T.ConeGeometry(.245,1,7,1).translate(0,.49,0);
 const write=(mesh,i,[x,y,z,w,angle,h,tint],colors=true)=>{
  mesh.setMatrixAt(i,m.compose(p.set(x,y,z),q.setFromAxisAngle(axis,angle),s.set(w,h,w)));
  if(colors)mesh.setColorAt(i,color.setRGB(tint*(.95+.09*Math.sin(angle)),tint,tint*.95));
 };
 for(const {variant,trees:local} of batches.values()){
  const mesh=new T.InstancedMesh(fallback,base,local.length);
  mesh.name=label+' woodland stand';
  local.forEach((t,i)=>write(mesh,i,t));
  mesh.computeBoundingSphere();mesh.boundingSphere.radius+=4;scene.add(mesh);meshes.push({mesh,variant,trees:local,excluded:new Set()});
 }
 // Camera-local true geometry when a player leaves the route and walks
 // into these scenic stands. A disjoint compacted far tier avoids doubling.
 const solidLeaf=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 const bark=surface('pine_bark',{color:0xad9f89,relief:.6});
 const midBark=new T.CylinderGeometry(.006,.019,.75,5).translate(0,.36,0);
 const capacity=[32,128],near=Array.from({length:2},(_,level)=>Array.from({length:3},(_,variant)=>{
  const g=spruceGeometry(level,72+variant*7129);
  const make=(geo,mat,name)=>{const mesh=new T.InstancedMesh(geo,mat,capacity[level]);mesh.name=name;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);return mesh};
  return [make(g.foliage,solidLeaf,label+' local crown '+level),make(g.bark??midBark,bark,label+' local bark '+level)];
 }));
 let upgraded=false,photoReady=false,midReady=false,lastX=Infinity,lastZ=Infinity,localCount=0;
 function upgrade(){
  if(!upgraded&&atlas.state==='ready'){
   upgraded=true;const material=farCrownMaterial(base,atlas.map);
   for(const {mesh,variant} of meshes){mesh.geometry=farCrownGeometry(variant);mesh.material=material;}
  }
  if(boughPhotos?.state==='ready'&&!photoReady){
   photoReady=true;
   for(let j=0;j<3;j++){near[0][j][0].geometry=photographicSpruce(72+j*7129);near[0][j][0].material=boughPhotos.material;}
  }
  if(photoReady&&midTexture?.state==='ready'&&!midReady){
   midReady=true;const material=photographicMidMaterial(boughPhotos.material,solidLeaf,midTexture.map);midUpgrade?.(material);
   for(let j=0;j<3;j++){near[1][j][0].geometry=photographicMidSpruce(72+j*7129);near[1][j][0].material=material;}
  }
 }
 function update(x,z){
  upgrade();
  if(!Number.isFinite(x+z)||Math.hypot(x-lastX,z-lastZ)<9)return;
  lastX=x;lastZ=z;
  const candidates=[];
  for(const batch of meshes)for(const [i,t] of batch.trees.entries()){
   const d=Math.hypot(t[0]-x,t[2]-z);
   if(d<128)candidates.push({batch,i,t,d});
  }
  if(!candidates.length&&!localCount)return;
  candidates.sort((a,b)=>a.d-b.d);
  const counts=Array.from({length:2},()=>[0,0,0]),excluded=new Map();
  for(const {batch,i,t,d} of candidates){
   const variant=Math.min(2,Math.floor(t[4]*3/(Math.PI*2))),level=d<49&&counts[0][variant]<capacity[0]?0:1,index=counts[level][variant];
   if(index>=capacity[level])continue;
   counts[level][variant]++;
   if(!excluded.has(batch))excluded.set(batch,new Set());
   excluded.get(batch).add(i);
   near[level][variant].forEach((mesh,j)=>write(mesh,index,t,j===0));
  }
  for(const batch of meshes){
   const set=excluded.get(batch)??new Set();
   if(!set.size&&!batch.excluded.size)continue;
   if(set.size===batch.excluded.size&&[...set].every(i=>batch.excluded.has(i)))continue;
   let j=0;batch.trees.forEach((t,i)=>{if(!set.has(i))write(batch.mesh,j++,t)});
   batch.mesh.count=j;batch.mesh.visible=j>0;batch.mesh.instanceMatrix.needsUpdate=true;
   batch.mesh.instanceColor.needsUpdate=true;batch.excluded=set;
  }
  localCount=0;
  near.forEach((levels,l)=>levels.forEach((pair,v)=>pair.forEach((mesh,j)=>{
   mesh.count=counts[l][v];mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;
   if(j===0){localCount+=mesh.count;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  })));
  if(localCount){if(boughPhotos?.state==='idle')boughPhotos.load();if(midTexture?.state==='idle')midTexture.load();}
 }
 atlas.load().then(upgrade);
 return {count:trees.length,triangles:trees.length*18,get localCount(){return localCount},get state(){return atlas.state},update};
}
