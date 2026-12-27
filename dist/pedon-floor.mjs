// Optional pass soil: replace two layers of each existing array in CPU memory.
// No new sampler, GPU allocation, triangle, per-frame code or geometry change.
// All four planes must decode before a single byte of the stock pair is touched.
const side=768,stride=side*side*4;
const names=['roots-albedo','mineral-albedo','roots-surface','mineral-surface'];
let flight=null,cache=null,failed=false;
async function decode(){
 const jobs=await Promise.allSettled(names.map(async name=>{
  const r=await fetch(new URL('./media/pedon/'+name+'.webp',import.meta.url),{mode:'same-origin',signal:AbortSignal.timeout(6500)});
  if(!r.ok)throw Error('Optional soil not installed');
  return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 }));
 try{
  if(jobs.some(x=>x.status!=='fulfilled'||x.value.width!==side||x.value.height!==side))return null;
  const c=document.createElement('canvas');c.width=c.height=side;
  const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
  ctx.translate(0,side);ctx.scale(1,-1);ctx.globalCompositeOperation='copy';
  const planes=[];
  for(const job of jobs){ctx.drawImage(job.value,0,0);planes.push(ctx.getImageData(0,0,side,side).data);await new Promise(r=>setTimeout(r,0));}
  return planes;
 } finally{for(const r of jobs)if(r.status==='fulfilled')r.value.close();}
}
export function loadPedon(){
 if(failed)return Promise.resolve(null);
 const held=cache?.deref();if(held)return Promise.resolve(held);
 if(!flight)flight=decode().catch(()=>null).then(v=>{if(!v)failed=true;else if(typeof WeakRef==='function')cache=new WeakRef(v);return v;}).finally(()=>{flight=null;});
 return flight;
}
export function replaceSoilLayers(data,offset,planes,L=stride){
 if(!Array.isArray(planes)||planes.length!==4||planes.some(v=>!v||v.length!==L)||!Array.isArray(data)||data.length!==2||data.some(v=>v.length<(offset+2)*L))return false;
 for(let k=0;k<4;k++)data[k>>1].set(planes[k],(offset+(k%2))*L);
 return true;
}
// Substitute just the wide humus block AFTER the existing registered AO /
// normals specializer. The underlying pavement, gravel, bed and foothills
// keep their existing materials. Geometry depth, winding and position are
// never patched. The two scalar tile sizes are measured double-scan extents.
export function pedonFragment(s,compact=false){
 const start=s.indexOf('vec2 warp=vec2(.68*sin('),end=s.indexOf('float ao=mix(ds.a,ms.a,pockets);',start);
 if(start<0||end<0)return s; // Leave upstream shader source intact if its contract changes.
 const p=compact?'p':'pWide',set=compact?'wmCompat':'wmHum',L=compact?0:1;
 const axis=compact?'ad':'wmWideAxis(pWide.y)-pWide.x';
 const contact=compact||s.includes('vec4 field=vec4(0.,0.,0.,1.);')?'(1.-field.a)':'0.';
 return s.slice(0,start)+`// wm_pedon_physical_v1
  vec2 warp=vec2(.56*sin(.114*${p}.y+.085*${p}.x),.61*sin(.093*${p}.x-.078*${p}.y));
  vec2 uvM=mat2(.91,-.415,.415,.91)*(${p}+warp)/3.34;
  vec2 uvD=mat2(.63,.777,-.777,.63)*(${p}-.54*warp)/4.28;
  vec3 mp=texture(${set}Color,vec3(uvM,${L}.)).rgb,dp=texture(${set}Color,vec3(uvD,${L+1}.)).rgb;
  vec4 ms=texture(${set}Surface,vec3(uvM,${L}.)),ds=texture(${set}Surface,vec3(uvD,${L+1}.));
  // An open shoulder exposes compacted mineral soil. Under actual tree
  // crowns and on their measured contact footprints, root-and-moss patches
  // displace it. Fine contact edges inherit the measured surface cavities.
  float pedonEdge=smoothstep(6.9,15.5,${axis});
  float pedonSwale=.5+.26*sin(.117*${p}.x+.071*${p}.y)+.24*sin(.083*${p}.y-.091*${p}.x);
  float bed=.54*canopy+.20*(1.-grass)+.25*pedonSwale+.42*${contact}+.12*(ms.a-ds.a);
  float pockets=pedonEdge*smoothstep(.25,.52,bed);
  `+s.slice(end);
}
