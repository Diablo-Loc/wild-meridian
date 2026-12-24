import {fullerFirCrown} from './fir-branch-fill.mjs';
// One shared CC0 fir geometry for the close Bến Sương grove.
import * as T from './vendor/three.module.min.js';
import {spruceGeometry} from './forest.mjs';
import {lakeWalk,terrain} from './world.mjs';
import {surface} from './materials.mjs';
const BASE=new URL('./media/fir/',import.meta.url);
const urls=['tree.bin','bark.webp','needles.webp'].map(path=>new URL(path,BASE));
export const firPlant=Object.freeze({x:-288.96875,z:-92.00503204678313,height:4.45,rotation:.83});
// The three silhouettes in the road and lake views are authored separately.
const trail=lakeWalk()[0];
export const shoreGrove=Object.freeze([
 {dx:3,dz:-24,height:10.7,rotation:5.8,width:1.13,tint:1},
 {dx:6,dz:11,height:7.6,rotation:3.7,width:1.04,tint:.91},
 {dx:10,dz:17,height:10.1,rotation:5.2,width:.92,tint:.96},
].map(p=>Object.freeze({...p,x:trail.x+p.dx,z:trail.z+p.dz})));
const plants=[{...firPlant,width:1,tint:1},...shoreGrove];
const meshBytes=240*1024;
export function decodeFir(buffer) {
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<16||buffer.byteLength>meshBytes)throw Error('Invalid fir mesh size');
 const d=new DataView(buffer),magic=d.getUint32(0,false),n=d.getUint32(4,true);
 const solid=d.getUint32(8,true),cutout=d.getUint32(12,true),count=solid+cutout;
 if(magic!==0x574d4631||n<3||n>11000||!solid||!cutout||solid%3||cutout%3||count>25200||16+n*16+count*2!==buffer.byteLength)throw Error('Invalid fir mesh header');
 const verts=new Float32Array(n*3),normals=new Float32Array(n*3),uv=new Float32Array(n*2);
 for(let i=0;i<n;i++){
  const off=16+i*16,o=i*3;
  for(let j=0;j<3;j++){
   verts[o+j]=d.getInt16(off+2*j,true)/4096;
   normals[o+j]=d.getInt8(off+6+j)/127;
  }
  uv[2*i]=d.getInt16(off+10,true)/4096;uv[2*i+1]=d.getInt16(off+12,true)/4096;
 }
 const index=new Uint16Array(count),start=16+n*16;
 for(let i=0;i<count;i++){
  const ix=d.getUint16(start+i*2,true);
  if(ix>=n)throw Error('Invalid fir mesh index');
  index[i]=ix;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(verts,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(index,1));
 g.addGroup(0,solid,0);g.addGroup(solid,cutout,1);g.computeBoundingBox();
 if(g.boundingBox.max.y<4||g.boundingBox.max.y>7||g.boundingBox.min.y<-.7){
  g.dispose();throw Error('Invalid fir bounds');
 }
 g.computeBoundingSphere();return g;
}
async function fetchGeometry(url,fetchFn){
 const res=await fetchFn(url,{mode:'same-origin',credentials:'same-origin',signal:AbortSignal.timeout(60000)});
 if(!res.ok||Number(res.headers.get('content-length'))>meshBytes)throw Error('Fir mesh unavailable');
 return decodeFir(await res.arrayBuffer());
}
export function newFirMaterial(bark,needle){
 for(const tex of [bark,needle]){tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;}
 const materials=[new T.MeshStandardMaterial({map:bark,roughness:.86}),
  new T.MeshStandardMaterial({map:needle,alphaTest:.46,side:T.DoubleSide,roughness:.86})];
 materials[0].name='fir:bark';materials[1].name='fir:needles';
 return materials;
}
async function realAsset(fetchFn,loadTexture){
 const results=await Promise.allSettled([fetchGeometry(urls[0],fetchFn),loadTexture(urls[1]),loadTexture(urls[2])]);
 if(results.some(r=>r.status==='rejected')){
  for(const r of results)if(r.status==='fulfilled')r.value.dispose();
  return null;
 }
 const [geometry,bark,needles]=results.map(r=>r.value);
 return {geometry,material:newFirMaterial(bark,needles)};
}
export function addShoreFir(scene,{fetchFn=globalThis.fetch,loadTexture,fullCrown=true,now=()=>performance.now()}={}){
 const loader=loadTexture??(u=>new T.TextureLoader().loadAsync(u.href));
 const leaf=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 const bark=surface('pine_bark',{color:0xad9f89,relief:.6});
 const entries=plants.map(({x,z,height,rotation,width,tint},i)=>{
  const plant=new T.Group(),fallback=new T.Group(),g=spruceGeometry(0,72+i*7129);
  plant.name='Bến Sương fir '+(i+1);
  plant.position.set(x,terrain(x,z),z);plant.rotation.y=rotation;scene.add(plant);
  fallback.add(new T.Mesh(g.foliage,leaf),new T.Mesh(g.bark,bark));
  fallback.scale.set(height*width/1.012,height/1.012,height*width/1.012);plant.add(fallback);
  return {x,z,height,width,tint,plant,fallback,nearby:false,detail:null,fill:null,fillNear:false,seed:1973+i*41719,useFill:fullCrown&&i>0};
 });
 let attempt,readiness='idle',attempts=0,retryAt=0;
 const sync=e=>{if(e.detail){e.detail.visible=e.nearby;e.fallback.visible=!e.nearby;if(e.fill)e.fill.visible=e.fillNear&&e.nearby;}};
 const update=(x,z)=> {
  for(const e of entries){
   const distance=Math.hypot(x-e.x,z-e.z);
   e.nearby=distance<(e.nearby?135:95);e.fillNear=distance<(e.fillNear?66:51);sync(e);
  }
  if(!attempt&&attempts<2&&now()>=retryAt&&entries.some(e=>e.nearby)){
   attempts++;readiness='loading';
   attempt=realAsset(fetchFn,loader).then(o=>{
    if(!o){readiness='fallback';attempt=null;retryAt=now()+1800;return false;}
    const tinted=new Map();
    const materialsFor=t=>{if(t===1)return o.material;if(!tinted.has(t))tinted.set(t,o.material.map(m=>{const d=m.clone();d.color.setScalar(t);return d;}));return tinted.get(t);};
    for(const e of entries){
     e.detail=new T.Mesh(o.geometry,materialsFor(e.tint));
     const scale=e.height/o.geometry.boundingBox.max.y;
     e.detail.scale.set(scale*e.width,scale,scale*e.width);
     if(e.useFill){
      const leaf=materialsFor(e.tint)[1].clone();
      leaf.name='fir:interleaved foliage';leaf.vertexColors=true;leaf.alphaToCoverage=true;
      const color=leaf.color; color.r*=.94;color.g*=.97;color.b*=.91;
      e.fill=new T.Mesh(fullerFirCrown(e.seed,o.geometry.boundingBox.max.y),leaf);
      e.fill.visible=false;e.fill.name='Living secondary fir boughs';e.detail.add(e.fill);
     }
     e.plant.add(e.detail);sync(e);
    }
    readiness='ready';return true;
   }).catch(()=>{readiness='fallback';attempt=null;retryAt=now()+1800;return false;});
  }
  return attempt;
 };
 return {update,plant:entries[0].plant,plants:entries.map(e=>e.plant),get readiness(){return readiness},
  get visibleDetail(){return entries.filter(e=>e.detail?.visible).length;},get visibleFill(){return entries.filter(e=>e.detail?.visible&&e.fill?.visible).length;}};
}
