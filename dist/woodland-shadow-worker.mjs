import {triangleSurface} from './west-footing.mjs';
import {fieldTexels,receivingHeight,sampleHeights,rasterShade,indexShadowCasters} from './woodland-shadow-raster.mjs';

// Heavy receiving-grid calculation and crown stamping stay off the render
// thread. The main thread transfers a copy of its immutable terrain vertices
// once, then gets back just a 64 KiB single-channel mask per update.
let trees,surface,origin,heights,westernIndex,westernLocal=[],extraIndex=null,extraLocal=[];
self.onmessage=({data})=>{
 if(data.additionalCasters){extraIndex=indexShadowCasters(data.additionalCasters);extraLocal=origin?extraIndex.query(origin):[];if(!data.ground)return;}
 if(data.ground){
  const sampler=triangleSurface(data.ground,257);
  surface=(x,z)=>receivingHeight(sampler,x,z);trees=data.trees;westernIndex=data.westernTrees?.length?indexShadowCasters(data.westernTrees):null;return;
 }
 if(!surface)return;
 const next=data.origin;
 if(!origin||next[0]!==origin[0]||next[1]!==origin[1]){
  origin=next;heights=sampleHeights(origin,surface);westernLocal=westernIndex?.query(origin)??[];extraLocal=extraIndex?.query(origin)??[];
 }
 const pixels=new Uint8Array(fieldTexels**2);
 const {used}=rasterShade(pixels,origin,heights,westernLocal.length||extraLocal.length?[...trees,...westernLocal,...extraLocal]:trees,data.sun);
 self.postMessage({pixels,used,westernCandidates:westernLocal.length},[pixels.buffer]);
};
