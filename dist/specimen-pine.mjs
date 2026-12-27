// Authored Pine Tree 01 B (CC0), the near tier only. Load both the needle
// photo and its matching mesh atomically. No world-space jobs or extra draws.
import * as T from './vendor/three.module.min.js';
const base=new URL('./media/specimen-pine/',import.meta.url);
export async function loadSpecimenPine(fetcher,loader,decode,budget=60000){
 let expired=false,timer,geo=null,map=null;const ac=new AbortController();
 const stop=()=>{expired=true;ac.abort();geo?.dispose();map?.dispose();geo=map=null;};
 const group=Promise.all([
  (async()=>{const r=await fetcher(new URL('crown.bin',base),{mode:'same-origin',signal:ac.signal});if(!r.ok)throw Error('Missing pine');const b=await r.arrayBuffer();if(expired)throw Error('Expired pine');geo=decode(b);geo.userData.specimenPine=true;})(),
  Promise.resolve().then(()=>loader(new URL('shoots.webp',base))).then(t=>{if(expired){t.dispose();throw Error('Expired pine photo');}map=t;
   t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=2;})
 ]).then(()=>({geo,map}));
 try{return await Promise.race([group,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Pine deadline')),budget))]);}
 catch{stop();return null;}finally{clearTimeout(timer);}
}
