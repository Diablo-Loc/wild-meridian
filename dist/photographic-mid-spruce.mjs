import * as T from './vendor/three.module.min.js';
import {seedRand} from './world.mjs';

const TAU=Math.PI*2,UP=new T.Vector3(0,1,0);
const midAtlas=new URL('./media/fir/boughs-mid.png',import.meta.url);
// Mid-distance crown: two fixed oblique sprays for each individual branch.
// Same 164-triangle budget as the previous untextured middle tier.
export function photographicMidSpruce(seed=72){
 const random=seedRand(seed^0x2ae38aad),positions=[],uv=[],colors=[];
 const radial=new T.Vector3(),side=new T.Vector3();
 const point=(r,y,o=0)=>new T.Vector3(radial.x*r+side.x*o,y,radial.z*r+side.z*o);
 function card(start,end,width,roll,tile,tone){
  const d=end.clone().sub(start).normalize(),cross=new T.Vector3().crossVectors(d,UP);
  if(cross.lengthSq()<1e-6)cross.set(1,0,0);else cross.normalize();
  cross.applyAxisAngle(d,roll).multiplyScalar(width*.5);
  const a=start.clone().sub(cross),b=start.clone().add(cross),c=end.clone().sub(cross),e=end.clone().add(cross);
  const vertex=(p,x,y,v)=>{
   positions.push(...p);uv.push((tile%2*512+2+x*508)/1024,1-(Math.floor(tile/2)*256+2+y*252)/512);
   colors.push(v,v,v);
  };
  vertex(a,0,0,tone*.81);vertex(b,0,1,tone*.81);vertex(c,1,0,tone);
  vertex(c,1,0,tone);vertex(b,0,1,tone*.81);vertex(e,1,1,tone);
 }
 for(let tier=0;tier<9;tier++){
  const y=.215+tier*.09,number=4+(tier%2),phase=random()*TAU;
  for(let j=0;j<number;j++){
   const a=phase+j*TAU/number+(random()-.5)*.49;
   radial.set(Math.cos(a),0,Math.sin(a));side.set(-radial.z,0,radial.x);
   const length=(.235*Math.pow(1-y,.82)+.008)*(.78+.43*random());
   const h=y+(random()-.5)*.061*(1.12-y*.45);
   const droop=(.05+.035*random())*(1-y);
   const tint=.94+.20*random(),tile=Math.floor(random()*4),direction=j%2===0?-1:1;
   const root=point(.006,h),end=point(length,h-droop,length*(random()-.5)*.13);
   card(root,end,length*(.76+.12*random()),direction*(.55+.25*random()),tile,tint);
   // The shorter second spray hangs across the primary bough, retaining
   // depth and a ragged silhouette without a screen-aligned billboard.
   card(point(length*.14,h+.006),point(length*.89,h-droop*.94-.009,direction*length*.26),
    length*(.62+.13*random()),-direction*(.96+.4*random()),(tile+1)%4,tint*.92);
  }
 }
 for(let i=0;i<2;i++){
  const a=i*Math.PI/2+random()*.4;radial.set(Math.cos(a),0,Math.sin(a));side.set(-radial.z,0,radial.x);
  card(point(.001,.90),point(.013,1.002),.04,0,i,1.04);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}

// The local, mip-safe derivative retains foliage RGB in transparent texels,
// avoiding dark fringes when distant needles become subpixels.
export function midBoughTexture({loadTexture}={}){
 let state='idle',attempt,map=null;
 function load(){
  if(attempt)return attempt;
  if(!loadTexture&&typeof document==='undefined')return Promise.resolve(false);
  state='loading';
  const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));
  attempt=Promise.resolve().then(()=>loader(midAtlas)).then(tex=>{
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=1;map=tex;state='ready';return true;
  }).catch(()=>{state='fallback';return false;});
  return attempt;
 }
 return {load,get state(){return state;},get map(){return map;}};
}
// Copy the existing solid foliage's shader extension (valley dawn haze).
export function photographicMidMaterial(near,solid,map){
 const mid=near.clone();
 mid.name='CC0 middle-distance spruce boughs';
 mid.map=map;
 mid.alphaTest=.12;
 mid.color.set(0xffffff);
 mid.onBeforeCompile=solid.onBeforeCompile;
 mid.customProgramCacheKey=solid.customProgramCacheKey;
 mid.needsUpdate=true;
 return mid;
}
