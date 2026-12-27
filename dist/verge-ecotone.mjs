// Ground only, west side of the pass. This is not a decal or a depth offset.
const size=768,unit=size*size*4,asset=new URL('./media/verge-ecotone/stony-track.webp',import.meta.url);
let flight,cache,failed=false;
function copyBand(C,S,E,n,y0,rows,planes){
 for(let y=0;y<rows;y++){
  let i=(n-1-y0-y)*n*4,j=y*n*4;
  for(let k=0;k<n;k++,i+=4,j+=4){
   planes[0][i]=C[j];planes[0][i+1]=C[j+1];planes[0][i+2]=C[j+2];planes[0][i+3]=E[j+1];
   planes[1][i]=S[j];planes[1][i+1]=S[j+1];planes[1][i+2]=S[j+2];planes[1][i+3]=E[j];
  }
 }
}
export function planesFromRGB(a,n=size){
 const L=n*n*4;if(!a||a.length!==L*3)return null;
 const planes=[new Uint8Array(L),new Uint8Array(L)];
 copyBand(a.subarray(0,L),a.subarray(L,2*L),a.subarray(2*L),n,0,n,planes);return planes;
}
export async function planesFromCanvas(ctx,n=size,rows=12,pause=()=>new Promise(r=>setTimeout(r,0))){
 const L=n*n*4,planes=[new Uint8Array(L),new Uint8Array(L)];
 for(let y=0;y<n;y+=rows){
  const b=Math.min(rows,n-y),get=k=>ctx.getImageData(0,y+k*n,n,b).data;
  copyBand(get(0),get(1),get(2),n,y,b,planes);
  if(y+b<n)await pause();
 }
 return planes;
}
// Network request happens once even on a rejected worker or unsupported OffscreenCanvas.
export function runWorker(blob,start=()=>new Worker(new URL('./verge-scan-worker.mjs',import.meta.url),{type:'module'}),timeout=9000){
 return new Promise(resolve=>{
  let w,timer,done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);w?.terminate();resolve(v);};
  try{w=start();timer=setTimeout(()=>finish(null),timeout);w.onerror=()=>finish(null);
   w.onmessage=({data})=>finish(data?.length===2&&data.every(v=>v instanceof Uint8Array&&v.length===unit)?data:null);w.postMessage(blob);
  }catch{finish(null);}
 });
}
async function decode(){
 const r=await fetch(asset,{mode:'same-origin',signal:AbortSignal.timeout(6500)});if(!r.ok)return null;
 const blob=await r.blob();
 if(typeof Worker==='function'&&typeof OffscreenCanvas==='function'){
  const p=await runWorker(blob);if(p)return p;
 }
 const im=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 try{
  if(im.width!==size||im.height!==size*3)return null;
  const c=document.createElement('canvas');c.width=size;c.height=size*3;
  const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
  ctx.drawImage(im,0,0);return await planesFromCanvas(ctx);
 }finally{im.close();}
}
export function loadVerge(){
 const existing=cache?.deref();if(existing)return Promise.resolve(existing);
 if(failed)return Promise.resolve(null);
 if(!flight)flight=decode().catch(()=>null).then(p=>{if(!p)failed=true;else if(typeof WeakRef==='function')cache=new WeakRef(p);return p;}).finally(()=>{flight=null;});
 return flight;
}
export function appendPlanes(data,n,planes,L=unit){
 if(!Array.isArray(planes)||planes.length!==2||!planes.every(p=>p?.length===L)||!data.every(p=>p?.length===(n+1)*L))return false;
 for(let i=0;i<2;i++)data[i].set(planes[i],n*L);return true;
}
const sat=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x);};
export function exposure(d,z,canopy,grass,contact=0){
 const lobes=1.68*Math.sin((z-635)*.132)+1.11*Math.sin((z-625)*.371)+.47*Math.sin((z-622)*.717);
 const rim=14.45+1.38*lobes+3.55*(grass-.5)-3.5*(canopy-.5)-2.6*contact;
 const islands=.54+.26*Math.sin(.18*(z-635)+.64*d)+.20*Math.sin(.59*(z-635)-.43*d);
 const refuge=smooth(8.6,11.7,d)*smooth(.56,.92,islands)*smooth(.32,.79,canopy+.27*grass+.24*contact);
 return smooth(574,592,z)*(1-smooth(679,698,z))*smooth(6.25,7.75,d)*(1-smooth(rim-3.1,rim+2.8,d))*(1-.83*refuge)*(1-smooth(21.4,23,d));
}
export function enhanceVerge(s,compat=false){
 // Target the existing v62 Pedon composition only, before AO and scene lighting.
 const start=s.indexOf('  vec3 mp=texture(',s.indexOf('// wm_pedon_physical_v1'));
 const end=s.indexOf('float ao=mix(ds.a,ms.a,pockets);',start);
 if(!s.includes('// wm_pedon_physical_v1')||start<0||end<0||s.indexOf('// wm_ecotone_road_v1')!==-1)return s;
 const p=compat?'p':'pWide',d=compat?'ad':'wmWideAxis(pWide.y)-pWide.x',set=compat?'wmCompat':'wmHum',layer=compat?'5.':'3.',world=compat?'vWmCompatWorld':'vPassBiomeWorld';
 let original=s.slice(start,end).replace('vec3 mp=','mp=').replace(',dp=texture(', '; dp=texture(').replace('vec4 ms=','ms=').replace(',ds=texture(', '; ds=texture(').replace('float pockets=','pockets=');
 const normRead='ms=texture('+set+'Surface,vec3(uvM,'+(compat?'0.':'1.')+'));',colourRead='mp=texture('+set+'Color,vec3(uvM,'+(compat?'0.':'1.')+')).rgb';
 const matLine='pockets=pedonEdge*smoothstep(.25,.52,bed);';
 if(!original.includes(normRead)||!original.includes(colourRead)||!original.includes(matLine))return s;
 // On the unsealed inner edge there is effectively no root cover. Only read its
 // two maps if they contribute; taper in smoothly (the threshold tends to zero
 // with vergeW, so the old boundary is identical on leaving the feature).
 original=original.replace(colourRead,'if(vergeOldRoot){'+colourRead+';}').replace(normRead,'if(vergeOldRoot){'+normRead+'}').replace(matLine,matLine+'if(vergeW>.001)pockets*=vergeOldRoot?smoothstep(vergeLimit,2.*vergeLimit+.00001,pedonEdge):0.;');
 const aoField=compat||s.includes('vec4 field=vec4(0.,0.,0.,1.);')?'(1.-field.a)':'0.';
 return s.slice(0,start)+`// wm_ecotone_road_v1: metric registration + bounded near-eye relief in the actual soil shader.
  float vergeD=${d},vergeZ=${p}.y-635.;
  float vergeW=0.;if(vergeD>6.25&&vergeD<23.&&vergeZ>-61.&&vergeZ<63.){
  float vergeLobes=1.68*sin(vergeZ*.132)+1.11*sin((vergeZ+10.)*.371)+.47*sin((vergeZ+13.)*.717);
  float vergeRim=14.45+1.38*vergeLobes+3.55*(grass-.5)-3.5*(canopy-.5)-2.6*${aoField};
  float islands=.54+.26*sin(.18*vergeZ+.64*vergeD)+.20*sin(.59*vergeZ-.43*vergeD);
  float refuge=smoothstep(8.6,11.7,vergeD)*smoothstep(.56,.92,islands)*smoothstep(.32,.79,canopy+.27*grass+.24*${aoField});
  vergeW=smoothstep(574.,592.,${p}.y)*(1.-smoothstep(679.,698.,${p}.y))*smoothstep(6.25,7.75,vergeD)*(1.-smoothstep(vergeRim-3.1,vergeRim+2.8,vergeD))*(1.-.83*refuge)*(1.-smoothstep(21.4,23.,vergeD));}
  vec3 mp=vec3(0.),dp=vec3(0.);vec4 ms=vec4(.5,.5,1.,1.),ds=ms;float pockets=0.;
  float vergeLimit=.029*vergeW;bool vergeOldRoot=vergeW<=.001||smoothstep(6.9,15.5,vergeD)>vergeLimit;
  if(vergeW<.999){${original}}
  if(vergeW>.001){
    // World-locked mild macro warp; the normal and colour use the same scan coordinates.
    mat2 vr=mat2(.63,.777,-.777,.63);
    vec2 u=vr*(${p}+.32*warp)/2.17;
    vec2 eyeDir=cameraPosition.xz-${p};float dist2=dot(eyeDir,eyeDir);
    if(dist2<25.&&vergeW>.70){
      vec2 tanView=eyeDir/max(.80,abs(cameraPosition.y-${world}.y));
      tanView/=max(1.,length(tanView)/2.);
      float h=texture(${set}Color,vec3(u,${layer})).a;
      u+=vr*tanView*((h-.5)*.018/2.17)*(1.-smoothstep(4.,25.,dist2))*smoothstep(.70,.97,vergeW);
    }
    vec4 c=texture(${set}Color,vec3(u,${layer})),sf=texture(${set}Surface,vec3(u,${layer}));
    // Chip crests survive into the organic bank while deep soil gives way to duff.
    float w=clamp(vergeW+(c.a-.5)*1.1*vergeW*(1.-vergeW),0.,1.);
    // Match the surrounding dry glacial mineral soil photometrically,
    // retaining real measured chip contrast. Damp lows stay darker; bright
    // protruding stones gain more diffuse light, without bleaching peaks.
    float gain=1.85+1.15*smoothstep(.22,.78,c.a)+.48*(1.-canopy);
    vec3 track=min(c.rgb*gain,vec3(.82));
    dp=mix(dp,track,w);mp=mix(mp,track,w);
    ds=mix(ds,sf,w);
    vec2 n=sf.rg*2.-1.,v=vec2(.63*n.x+.777*n.y,.777*n.x-.63*n.y);
    sf.rg=vec2(.91*v.x-.415*v.y,-.415*v.x-.91*v.y)*.5+.5;
    ms=mix(ms,sf,w);
  }
  `+s.slice(end);
}
