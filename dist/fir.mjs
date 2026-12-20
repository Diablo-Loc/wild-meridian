// One licensed sapling beside Bến Sương; original Blender and source maps are not served.
import * as T from './vendor/three.module.min.js';
import {spruceGeometry} from './forest.mjs';
import {terrain} from './world.mjs';
import {surface} from './materials.mjs';
const BASE=new URL('./media/fir/',import.meta.url);
const urls=['tree.bin','bark.webp','needles.webp'].map(path=>new URL(path,BASE));
export const firPlant=Object.freeze({x:-288.96875,z:-92.00503204678313,height:4.45,rotation:.83});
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
 const res=await fetchFn(url,{mode:'same-origin',credentials:'same-origin',signal:AbortSignal.timeout(6000)});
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
 return new T.Mesh(geometry,newFirMaterial(bark,needles));
}
export function addShoreFir(scene,{fetchFn=globalThis.fetch,loadTexture}={}){
 const plant=new T.Group(),{x,z,height,rotation}=firPlant;
 plant.position.set(x,terrain(x,z),z);plant.rotation.y=rotation;scene.add(plant);
 const g=spruceGeometry(0,72),fallback=new T.Group();
 const leaf=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 const bark=surface('pine_bark',{color:0xad9f89,relief:.6});
 fallback.add(new T.Mesh(g.foliage,leaf),new T.Mesh(g.bark,bark));
 fallback.scale.setScalar(height/1.012);plant.add(fallback);
 const loader=loadTexture??(u=>new T.TextureLoader().loadAsync(u.href));
 let attempt,detail,nearby=false,readiness='idle';
 const update=(x,z)=> {
  const distance=Math.hypot(x-firPlant.x,z-firPlant.z);
  nearby=distance<(nearby?135:95);
  if(detail){detail.visible=nearby;fallback.visible=!nearby;}
  if(!attempt&&nearby){
   readiness='loading';
   attempt=realAsset(fetchFn,loader).then(o=>{
    if(!o){readiness='fallback';return false;}
    o.scale.setScalar(height/o.geometry.boundingBox.max.y);
    detail=o;detail.visible=nearby;fallback.visible=!nearby;plant.add(detail);
    readiness='ready';return true;
   }).catch(()=>{readiness='fallback';return false;});
  }
  return attempt;
 };
 return {update,plant,get readiness(){return readiness}};
}
