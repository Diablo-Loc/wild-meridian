// Shared source-authored CC0 canopy buffer decoder. Independent of any
// optional geographic forest feature; material and geometry stay identical.
import * as T from './vendor/three.module.min.js';
export function decodeBoughVolume(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<32||buffer.byteLength>24000)throw Error('Invalid canopy size');
 const d=new DataView(buffer),n=d.getUint32(4,true),count=d.getUint32(8,true),sheets=d.getUint32(12,true);
 if(d.getUint32(0,false)!==0x574d4331||n<8||n>1000||count%3||count<6||count>1800||sheets<20||sheets>132||16+14*n+count*2!==buffer.byteLength)throw Error('Invalid canopy header');
 const p=new Float32Array(3*n),norm=new Float32Array(3*n),uv=new Float32Array(2*n),ind=new Uint16Array(count);
 for(let i=0;i<n;i++){
  const o=16+i*14;for(let j=0;j<3;j++){p[3*i+j]=d.getInt16(o+2*j,true)/16384;norm[3*i+j]=d.getInt8(o+6+j)/127;}
  for(let j=0;j<2;j++){uv[2*i+j]=d.getInt16(o+10+j*2,true)/16384;if(uv[2*i+j]<0||uv[2*i+j]>1)throw Error('Invalid canopy UV');}
 }
 for(let i=0;i<count;i++){ind[i]=d.getUint16(16+n*14+2*i,true);if(ind[i]>=n)throw Error('Invalid canopy index');}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(ind,1));g.computeBoundingSphere();g.computeBoundingBox();return g;
}
