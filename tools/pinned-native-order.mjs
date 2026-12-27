import assert from 'node:assert/strict';
// Preserve real ordered identity AND actual linked numeric/sampler binding
// records. Only equal complete multisets may use an actual pinned draw order.
export function nativeOrderReplayAllowed(reference,natural){
 assert.deepEqual(natural.camera,reference.camera,'actual camera and projection must match');
 assert.deepEqual(natural.budget,reference.budget,'actual native draw/triangle and coverage budget must match');
 assert.ok(reference.plan.length>0&&natural.plan.length>0,'actual draw inventory is required');
 const keys=rows=>rows.map(r=>JSON.stringify(r)).sort();
 assert.deepEqual(keys(natural.plan),keys(reference.plan),'native draw/geometry/texture/uniform inventory must match exactly');
 const a=reference.plan.map(r=>r.identity),b=natural.plan.map(r=>r.identity);
 assert.notDeepEqual(a,b,'identical submitted draw order cannot authorize replay');
 return a;
}
export function verifyPinnedNativeReplay(reference,replay){
 assert.deepEqual(replay.camera,reference.camera,'replay camera unchanged');
 assert.deepEqual(replay.budget,reference.budget,'replay native draw/triangle budget unchanged');
 assert.deepEqual(replay.plan,reference.plan,'every original native draw and binding submitted in exactly pinned reference order');
}
// This function is serialized into the QA game bridge, not shipped in dist.
// Fingerprints use all actual attribute/source bytes (length + two 32-bit
// accumulators), not screen regions. The final gate is still raw byte equality.
export function createPinnedNativeCapture(render,scene,cam,stats,canvas){
 const gl=render.getContext(),texCache=new WeakMap(),bufferCache=new WeakMap(),programCache=new WeakMap();
 const bytes=view=>new Uint8Array(view.buffer,view.byteOffset,view.byteLength);
 function hash(a){
  let x=2166136261,y=0x9e3779b9;for(let i=0;i<a.length;i++){x=Math.imul(x^a[i],16777619);y=Math.imul(y+a[i]+i,0x85ebca6b);y^=y>>>13;}
  return [a.length,x>>>0,y>>>0];
 }
 const string=s=>hash(new TextEncoder().encode(s??''));
 function typed(a,version=0,n=a?.length){
  if(!a)return null;
  let old=bufferCache.get(a);if(old?.version===version&&old.n===n)return old.hash;
  const h=hash(new Uint8Array(a.buffer,a.byteOffset,Math.min(n,a.length)*a.BYTES_PER_ELEMENT));bufferCache.set(a,{version,n,hash:h});return h;
 }
 function attribute(a,n){
  if(!a)return null;const data=a.data??a,arr=data.array;
  return [a.itemSize,a.count,a.normalized,a.offset??0,a.data?.stride??0,a.meshPerAttribute??0,arr?.constructor.name,typed(arr,data.version,n)];
 }
 function identity(o,g,m,b){
  const count=o.isInstancedMesh?o.count:0;
  const attrs=Object.keys(g?.attributes??{}).sort().map(name=>[name,attribute(g.attributes[name],g.attributes[name].isInstancedBufferAttribute?Math.ceil(count/g.attributes[name].meshPerAttribute)*g.attributes[name].itemSize:undefined)]);
  const index=g?.index;
  return JSON.stringify([o.name,o.type,count,...o.matrixWorld.elements,m.type,m.name,m.side,m.transparent,m.depthTest,m.depthWrite,m.depthFunc,m.blending,m.blendSrc,m.blendDst,m.opacity,m.alphaTest,m.alphaHash,m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits,m.color?.toArray(),m.forceSinglePass??false,
   g?.drawRange.start,g?.drawRange.count,b?.start??-1,b?.count??-1,b?.materialIndex??-1,attrs,attribute(index),attribute(o.instanceMatrix,count*16),attribute(o.instanceColor,count*3)]);
 }
 function texture(t){
  if(!t?.isTexture)throw Error('active native sampler missing real texture value');
  const image=t.image??t.source?.data,version=t.version+':'+t.source?.version;
  const old=texCache.get(t);if(old?.version===version)return old.value;
  function imageData(i){
   if(i?.data&&ArrayBuffer.isView(i.data))return [i.width,i.height,i.depth??0,i.data.constructor.name,hash(bytes(i.data))];
   if(Array.isArray(i))return i.map(imageData);
   const width=i?.width??i?.videoWidth,height=i?.height??i?.videoHeight;
   if(!width||!height)throw Error('cannot identify real native texture source');
   const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(i,0,0);
   const src=i.currentSrc??i.src??null;return [width,height,src?.startsWith('blob:')?null:src,hash(ctx.getImageData(0,0,width,height).data)];
  }
  const value=[t.type,t.format,t.internalFormat,t.colorSpace,t.mapping,t.wrapS,t.wrapT,t.wrapR??null,t.minFilter,t.magFilter,t.anisotropy,t.flipY,t.premultiplyAlpha,t.generateMipmaps,t.unpackAlignment,t.matrix?.toArray(),imageData(image),(t.mipmaps??[]).map(imageData),!!render.properties.get(t).__webglTexture];
  texCache.set(t,{version,value});return value;
 }
 const samplers=new Set([0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7]);
 function bindings(m){
  const props=render.properties.get(m),p=props.currentProgram?.program;
  if(!p||!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('actual native draw has no linked program');
  let prog=programCache.get(p);
  if(!prog){const stages=gl.getAttachedShaders(p).map(s=>[gl.getShaderParameter(s,gl.SHADER_TYPE),string(gl.getShaderSource(s))]).sort((a,b)=>a[0]-b[0]),uniforms=[];
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);uniforms.push({name:u.name,type:u.type,size:u.size,location:gl.getUniformLocation(p,u.name)});}
   uniforms.sort((a,b)=>a.name.localeCompare(b.name));prog={stages,uniforms};programCache.set(p,prog);
  }
  const uniforms=prog.uniforms.map(u=>{
   const read=location=>{if(!location)throw Error('active draw uniform has no native location: '+u.name);const native=gl.getUniform(p,location);return ArrayBuffer.isView(native)?Array.from(native):native;};
   const v=u.size>1?Array.from({length:u.size},(_,i)=>read(gl.getUniformLocation(p,u.name.includes('[0]')?u.name.replace('[0]','['+i+']'):u.name+'['+i+']'))):read(u.location);
   let tex=null;
   if(samplers.has(u.type)){
    const name=u.name.replace(/\[0\]$/,''),bound=props.uniforms?.[name]?.value??m[name];
    if(!bound)throw Error('actual native sampler source not identified: '+u.name+' '+m.name);
    const textures=Array.isArray(bound)?bound:[bound],units=(u.size>1?v:[v]).map(Number);
    if(textures.length!==units.length)throw Error('native sampler array length differs: '+u.name);
    // Observe the actual bound GPU texture on every active sampler unit.
    // Restore the previous actual active unit immediately; do not modify
    // any binding or leave Three's WebGLState tracking out of sync.
    const prev=gl.getParameter(gl.ACTIVE_TEXTURE);
    try{
     tex=textures.map((t,i)=>{
      const prop=render.properties.get(t),binding=t.isCubeTexture?gl.TEXTURE_BINDING_CUBE_MAP:t.isDataArrayTexture||t.isCompressedArrayTexture?gl.TEXTURE_BINDING_2D_ARRAY:t.isData3DTexture?gl.TEXTURE_BINDING_3D:gl.TEXTURE_BINDING_2D;
      gl.activeTexture(gl.TEXTURE0+units[i]);const actual=gl.getParameter(binding);
      if(!actual||actual!==prop.__webglTexture)throw Error('actual native sampler not bound to identified texture: '+u.name);
      return texture(t);
     });
    }finally{gl.activeTexture(prev);}
   }
   return [u.name,u.type,u.size,v,tex];
  });
  return {linked:true,stages:prog.stages,uniforms};
 }
 return function capture(expected=null){
  let plan=[],cleanup=[],rank=null;
  if(expected){rank=new Map();expected.forEach((k,i)=>{if(!rank.has(k))rank.set(k,i);});}
  const cache=new WeakMap(),key=i=>{let k=cache.get(i);if(k===undefined){k=identity(i.object,i.geometry,i.material,i.group);cache.set(i,k);}return k;};
  const lookup=i=>{const k=key(i),v=rank.get(k);if(v===undefined)throw Error('unobserved native draw cannot be replayed: '+i.object.name);return v;};
  const order=(a,b)=>lookup(a)-lookup(b);
  // Run the actual production cull and material staging hooks before observing
  // native draw list. No object, matrix, UV, uniform, color or pixel is edited.
  stats.terrainBefore?.(cam);
  scene.traverse(o=>{if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite))return;
   const prior=o.onAfterRender;o.onAfterRender=function(...args){prior?.apply(this,args);if(args[1]===scene&&args[2]===cam)plan.push({identity:identity(o,args[3],args[4],args[5]),bindings:bindings(args[4])});};cleanup.push(()=>o.onAfterRender=prior);
  });
  try{
   if(expected){render.setOpaqueSort(order);render.setTransparentSort(order);}
   render.render(scene,cam);stats.terrainAfter?.();
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,raw=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);let s='';for(let i=0;i<raw.length;i+=16384)s+=String.fromCharCode(...raw.subarray(i,i+16384));
   return {camera:{world:cam.matrixWorld.toArray(),view:cam.matrixWorldInverse.toArray(),projection:cam.projectionMatrix.toArray(),near:cam.near,far:cam.far},budget:[render.info.render.calls,render.info.render.triangles,w,h,gl.getParameter(gl.SAMPLES)],plan,raw:btoa(s),png:canvas.toDataURL('image/png')};
  }finally{
   if(expected){render.setOpaqueSort(null);render.setTransparentSort(null);}
   for(const restore of cleanup)restore();
  }
 };
}
