import * as T from './vendor/three.module.min.js';

const atlas=new URL('./media/fir/far-crowns.png',import.meta.url);
export const farCrownBounds=Object.freeze({half:.30,bottom:-.020,top:1.028});
// Eighteen triangles, three world-fixed crossing planes. Each card is
// physically trimmed to the crown's tapered envelope. Even at the coarsest
// alpha mip, the silhouette cannot become a rectangular patch on a hillside.
export const crownProfile=Object.freeze([[-.020,.025],[.060,.260],[.200,.260],[1.028,.055]]);
export function farCrownGeometry(variant=0){
 const tile=((Math.trunc(variant)%3)+3)%3,positions=[],uv=[],colors=[];
 const {half,bottom,top}=farCrownBounds;
 const u=r=>(tile*128+.5+(r/half*.5+.5)*127)/512;
 const v=y=>(.5+(y-bottom)/(top-bottom)*255)/256;
 for(let plane=0;plane<3;plane++){
  const theta=plane*Math.PI/3,wx=Math.cos(theta),wz=Math.sin(theta);
  function vertex(r,y){positions.push(wx*r,y,wz*r);uv.push(u(r),v(y));colors.push(1,1,1);}
  for(let row=0;row<crownProfile.length-1;row++){
   const [a,ra]=crownProfile[row],[b,rb]=crownProfile[row+1];
   vertex(-ra,a);vertex(ra,a);vertex(rb,b);
   vertex(-ra,a);vertex(rb,b);vertex(-rb,b);
  }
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
 material.map=map;material.color.set(0xc5d4c6);
 material.alphaTest=.25;material.alphaToCoverage=true;
 material.transparent=false;material.depthWrite=true;
 material.side=T.DoubleSide;material.roughness=1;
 // Retain the existing dawn-air and fog hooks. The upward-biased normal
 // treats the cards as a crown volume rather than three flat boards with
 // alternately black and white sun-facing sides. This is still sun-lit.
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`
   normal=normalize(normal*.50+normalize(mat3(viewMatrix)*vec3(0.,1.,0.))*.72);
   #include <clearcoat_normal_fragment_begin>`);
 };
 material.customProgramCacheKey=()=>key+':far-photographic-crown-v1';
 material.needsUpdate=true;return material;
}
