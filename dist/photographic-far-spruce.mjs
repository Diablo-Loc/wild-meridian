import * as T from './vendor/three.module.min.js';

const atlas=new URL('./media/fir/far-crowns.png',import.meta.url);
export const farCrownBounds=Object.freeze({half:.30,bottom:-.020,top:1.028});
// Six triangles, three world-fixed crossing planes. Only the truly distant
// district batch uses these complete crowns. Local photosourced 3-D boughs
// and all tree positions/rotations remain untouched.
export function farCrownGeometry(variant=0){
 const tile=((Math.trunc(variant)%3)+3)%3,positions=[],uv=[],colors=[];
 const {half,bottom,top}=farCrownBounds;
 const u0=(tile*128+.5)/512,u1=(tile*128+127.5)/512;
 const v0=.5/256,v1=255.5/256;
 for(let plane=0;plane<3;plane++){
  const theta=plane*Math.PI/3;
  const x=Math.cos(theta)*half,z=Math.sin(theta)*half;
  const a=[-x,bottom,-z],b=[x,bottom,z],c=[x,top,z],d=[-x,top,-z];
  positions.push(...a,...b,...c,...a,...c,...d);
  uv.push(u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1);
  for(let j=0;j<6;j++)colors.push(1,1,1);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}
export function farCrownTexture({loadTexture}={}){
 let state='idle',promise=null,map=null;
 function load(){
  if(promise)return promise;
  if(!loadTexture&&typeof document==='undefined')return Promise.resolve(false);
  state='loading';
  const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));
  promise=Promise.resolve().then(()=>loader(atlas)).then(tex=>{
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=1;tex.minFilter=T.LinearMipmapLinearFilter;
   tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
   map=tex;state='ready';return true;
  }).catch(()=>{state='fallback';return false});
  return promise;
 }
 return {load,get state(){return state},get map(){return map}};
}
export function farCrownMaterial(solid,map){
 const material=solid.clone(),compile=solid.onBeforeCompile,key=solid.customProgramCacheKey.call(solid);
 material.name='Distant photographic spruce crown silhouettes';
 material.map=map;material.color.set(0xe9f0e2);
 material.alphaTest=.18;material.alphaToCoverage=true;
 material.transparent=false;material.depthWrite=true;
 material.side=T.DoubleSide;material.roughness=1;
 // Retain the existing dawn-air and fog hooks. The upward-biased normal
 // treats the cards as a crown volume rather than three flat boards with
 // alternately black and white sun-facing sides. This is still sun-lit.
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`
   normal=normalize(normal*.34+normalize(mat3(viewMatrix)*vec3(0.,1.,0.))*.78);
   #include <clearcoat_normal_fragment_begin>`);
 };
 material.customProgramCacheKey=()=>key+':far-photographic-crown-v1';
 material.needsUpdate=true;return material;
}
