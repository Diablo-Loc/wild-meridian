// Optional coherent live crown. Only replaces the Fir C crown/limbs; keeps its
// measured root mesh, trunk, per-instance scale, and every planting coordinate.
import * as T from './vendor/three.module.min.js';
const base=new URL('./media/mature-bough/',import.meta.url);
export function decodeShell(b){
 const d=new DataView(b),nv=d.getUint32(4,true),ni=d.getUint32(8,true);
 if(d.getUint32(0,false)!==0x574d5431||nv<6||nv>22000||ni%3||ni<9||ni>48000||b.byteLength!==12+16*nv+2*ni)throw Error('Invalid fir shell');
 const position=new Float32Array(3*nv),normal=new Float32Array(3*nv),uv=new Float32Array(2*nv),part=new Uint8Array(nv),sky=new Uint8Array(nv);
 for(let i=0;i<nv;i++){
  let j=12+16*i;for(let k=0;k<3;k++){const x=d.getInt16(j+2*k,true)/16384;if(Math.abs(x)>1.12)throw Error('Fir outside envelope');position[3*i+k]=x;normal[3*i+k]=d.getInt8(j+6+k)/127;}
  const kind=d.getUint8(j+9);if(kind!==0&&kind!==2)throw Error('Fir must retain original bole');part[i]=kind;sky[i]=d.getUint8(j+10);
  uv[i*2]=d.getUint16(j+12,true)/65535;uv[i*2+1]=d.getUint16(j+14,true)/65535;
 }
 const ix=new Uint16Array(b,12+nv*16,ni);for(let i=0;i<ix.length;i++)if(ix[i]>=nv)throw Error('Invalid branch index');
 return {position,normal,uv,part,sky,ix};
}
export async function loadBough(fetcher,loader){
 let timer,expired=false;
 const t=Promise.resolve().then(()=>loader(new URL('fir-b.webp',base))).then(tex=>{if(expired){tex.dispose();throw Error('Expired crown');}return tex;});
 const tex=Promise.race([t,new Promise((_,rej)=>timer=setTimeout(()=>{expired=true;rej(Error('Fir texture timeout'));},60000))]).finally(()=>clearTimeout(timer));
 const rows=await Promise.allSettled(['near.bin','mid.bin'].map(async n=>{const r=await fetcher(new URL(n,base),{mode:'same-origin',signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Missing tree');return decodeShell(await r.arrayBuffer());}).concat(tex));
 if(rows.some(r=>r.status!=='fulfilled')){if(rows[2].status==='fulfilled')rows[2].value.dispose();return null;}
 const map=rows[2].value;map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;return {near:rows[0].value,mid:rows[1].value,map};
}
export function graft(original,shell){
 const {position,normal,uv,part,sky,ix}=shell, old=original.attributes,n0=part.length,keep=[],remap=new Int32Array(old.position.count).fill(-1),indices=Array.from(ix);
 for(let i=0;i<remap.length;i++)if(old.wmBoleMask.getX(i)){remap[i]=keep.length+n0;keep.push(i);}
 if(!keep.length)throw Error('No old-growth root');
 for(let i=0;i<original.index.count;i+=3){const [a,b,c]=original.index.array.subarray(i,i+3);if(remap[a]>=0){if(remap[b]<0||remap[c]<0)throw Error('Crossed root primitive');indices.push(remap[a],remap[b],remap[c]);}}
 const data={position,normal,uv,wmPart:part,wmOpenSky:sky};const g=new T.BufferGeometry();
 for(const [k,attr] of Object.entries(old)){
  if(k==='wmStemScale')continue;
  const n=attr.itemSize,values=new attr.array.constructor(n*(n0+keep.length));
  if(data[k])values.set(data[k]);else if(k==='color')values.fill(1,0,n*n0);else if(k!=='wmBoleOffset'&&k!=='wmBoleMask')throw Error('Unexpected tree attribute '+k);
  for(let j=0;j<keep.length;j++)for(let t=0;t<n;t++)values[(n0+j)*n+t]=attr.array[keep[j]*n+t];
  g.setAttribute(k,new T.BufferAttribute(values,n,attr.normalized));
 }
 g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere();g.userData.boleFaces=original.userData.boleFaces;g.userData.matureBough='fir_tree_01_b_LOD2';return g;
}
