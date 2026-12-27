import * as T from './vendor/three.module.min.js';
import {PLANT_KINDS} from './forest-floor-data.mjs';
// WML1 source-preserving decoder, same 14-byte positions/normals/UV records
// as the exact donor assets. No reconstructed synthetic foliage.
export function decodeFloorPlant(buf){
 const d=new DataView(buf),n=d.getUint32(4,true),ni=d.getUint32(8,true);
 if(buf.byteLength<12||d.getUint32(0)!==0x574d4c31||n<3||n>1800||ni<3||ni%3||ni>2700||buf.byteLength!==12+14*n+2*ni)throw Error('Invalid botanical source mesh');
 const p=new Float32Array(n*3),normal=new Float32Array(n*3),uv=new Float32Array(n*2),ind=new Uint16Array(ni);
 for(let i=0;i<n;i++){const o=12+i*14;for(let k=0;k<3;k++){p[i*3+k]=d.getInt16(o+k*2,true)/32767;normal[i*3+k]=d.getInt8(o+6+k)/127;}for(let k=0;k<2;k++){const q=d.getInt16(o+10+2*k,true)/16384;if(q<-.02||q>1.02)throw Error('Plant UV');uv[i*2+k]=q;}}
 for(let i=0;i<ni;i++){ind[i]=d.getUint16(12+14*n+2*i,true);if(ind[i]>=n)throw Error('Plant index');}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(ind,1));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function plantBounds(near,mid){
 return near.map((g,i)=>{let radius=0;for(const geo of [g,mid[i]]){const a=geo.attributes.position;for(let j=0;j<a.count;j++)radius=Math.max(radius,Math.hypot(a.getX(j),a.getZ(j)));}
  return {name:PLANT_KINDS[i],height:g.boundingBox.max.y,nearTriangles:g.index.count/3,midTriangles:mid[i].index.count/3,radius};
 });
}
export function decodeFloorRelics(buf){
 const d=new DataView(buf),n=buf.byteLength;if(n<6||d.getUint32(0)!==0x574d524c||d.getUint8(4)!==49||d.getUint8(5)!==6||n>200000)throw Error('Invalid relic pack');let o=6;const all=[];
 for(let k=0;k<6;k++){const v=d.getUint16(o,true),nt=d.getUint16(o+2,true);o+=4;if(v<3||v>3200||nt<3||nt%3||nt>3000||o+14*v+2*nt>n)throw Error('Invalid relic topology');
  const p=new Float32Array(v*3),normal=new Float32Array(v*3),uv=new Float32Array(v*2),conform=new Uint8Array(v),index=new Uint16Array(nt);
  for(let i=0;i<v;i++,o+=14){for(let a=0;a<3;a++){p[3*i+a]=d.getInt16(o+a*2,true)*.0001;normal[3*i+a]=d.getInt8(o+6+a)/126;}conform[i]=d.getUint8(o+9);for(let a=0;a<2;a++)uv[2*i+a]=d.getUint16(o+10+2*a,true)/65535;}
  for(let i=0;i<nt;i++,o+=2){index[i]=d.getUint16(o,true);if(index[i]>=v)throw Error('Relic index');}
  all.push({p,normal,uv,conform,index});
 }if(o!==n)throw Error('Trailing relic data');return all;
}
export const MOSS_FACES=12;
function finish(P,N,U,I){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));if(N)g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(Array.isArray(I)?I:new T.BufferAttribute(I,1));if(!N)g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}
// True moss photo projected from the existing CC0 Moss01 model (donor's
// 256px patch x1024..1280,y0..256). Each irregular relief cushion conforms to
// the actual source triangle at EVERY vertex. Edges are buried, not hovering.
export function mossGeometry(rows,data){
 const P=[],U=[],I=[];for(const t of rows){const o=P.length/3,c=Math.cos(t.a),s=Math.sin(t.a),tx=(t.variant??0)%2*512+256,ty=Math.floor((t.variant??0)/2)*512+256;P.push(t.x,data.sampleTerrain(t.x,t.z)+t.h,t.z);U.push(tx/1024,1-ty/1024);
  for(let j=0;j<12;j++){const a=j*Math.PI/6,n=.87+.10*Math.sin(a*5+t.key*7)+.045*Math.sin(a*3+t.key*23),u=Math.cos(a)*n,v=Math.sin(a)*n,X=u*t.radius,Z=v*t.radius*t.stretch,x=t.x+c*X+s*Z,z=t.z-s*X+c*Z;
   P.push(x,data.sampleTerrain(x,z)-.012,z);U.push((tx+u*248)/1024,1-(ty+v*248)/1024);}
  for(let j=0;j<12;j++)I.push(o,o+1+(j+1)%12,o+1+j);
 }return finish(P,null,U,I);
}
const sinks=[.016,.016,.010,.014,.016,.022];
// Real original low root/stump/twig scan geometry conformed across local
// terrain planes; actual soil-shell margins are submerged in the dry TIN.
export function relicGeometry(rows,scans,data){
 const P=[],N=[],U=[],I=[];
 for(const t of rows){const g=scans[t.k],o=P.length/3,c=Math.cos(t.a),s=Math.sin(t.a);let off=0;if(t.k>=3){off=Infinity;for(let i=1;i<g.p.length;i+=3)off=Math.min(off,g.p[i]);}
  for(let j=0;j<g.p.length/3;j++){
   const X=(c*g.p[3*j]+s*g.p[3*j+2])*t.s,Z=(-s*g.p[3*j]+c*g.p[3*j+2])*t.s,x=t.x+X,z=t.z+Z,y=data.sampleTerrain(x,z),blend=g.conform[j]/255,relief=(g.p[3*j+1]-off)*t.s-sinks[t.k];
   if(y===null)throw Error('Relic outside actual dry TIN');
   P.push(x,y+relief*blend+Math.min(-.032,relief)*(1-blend),z);
   const d=.05,gx=(data.sampleTerrain(x+d,z)-data.sampleTerrain(x-d,z))/(2*d),gz=(data.sampleTerrain(x,z+d)-data.sampleTerrain(x,z-d))/(2*d),ny=g.normal[3*j+1],nx=c*g.normal[3*j]+s*g.normal[3*j+2]-gx*ny,nz=-s*g.normal[3*j]+c*g.normal[3*j+2]-gz*ny,L=Math.hypot(nx,ny,nz)||1;
   N.push(nx/L,ny/L,nz/L);U.push(g.uv[2*j],g.uv[2*j+1]);
  }
  for(const i of g.index)I.push(o+i);
 }return finish(P,N,U,I);
}
// Accelerated exact raycasts against the actual clipped native THREE
// indexed faces, not a second independent terrain or invented height map.
export function sourceDryRay(geometry,data){
 const faces=new Map(),w=geometry.userData.triangleWitness,index=geometry.index;
 for(let j=0;j<w.length;j++){const k=w[j];if(!faces.has(k))faces.set(k,[]);faces.get(k).push(3*j);}
 const r=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3(),position=geometry.attributes.position;let checked=0,maxError=0;
 const cast=(x,z)=>{
  const t=data.triangleAt(x,z);if(!t||data.lakeContains(x,z))return null;
  r.origin.set(x,180,z);let y=-Infinity;
  for(const j of faces.get(t.triangle)??[]){
   a.fromBufferAttribute(position,index.getX(j));b.fromBufferAttribute(position,index.getX(j+1));c.fromBufferAttribute(position,index.getX(j+2));
   const q=r.intersectTriangle(a,b,c,false,p);if(q)y=Math.max(y,q.y);
  }
  if(!Number.isFinite(y))return null;checked++;maxError=Math.max(maxError,Math.abs(y-data.sampleTerrain(x,z)));return y;
 };cast.stats=()=>({checked,maxError});return cast;
}
// Exact vendor WMSR1 scanned limestone/moss erratics, low tier only.
export function decodeFloorStones(bytes){
 const d=new DataView(bytes);if(bytes.byteLength<6||new TextDecoder().decode(new Uint8Array(bytes,0,5))!=='WMSR1'||d.getUint8(5)!==6)throw Error('Incomplete scanned stone group');
 const list=[];let off=6;
 for(let k=0;k<6;k++){const n=d.getUint16(off,true),ni=d.getUint16(off+2,true);off+=4;if(n<3||ni<3||ni>3000||ni%3||off+14*n+2*ni>bytes.byteLength)throw Error('Invalid scanned stone LOD');
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),idx=new Uint16Array(ni);
  for(let i=0;i<n;i++,off+=14){for(let j=0;j<3;j++){pos[3*i+j]=d.getInt16(off+2*j,true)/16000;nor[3*i+j]=d.getInt8(off+6+j)/126;}for(let j=0;j<2;j++)uv[2*i+j]=d.getUint16(off+10+2*j,true)/65535;}
  for(let i=0;i<ni;i++,off+=2){idx[i]=d.getUint16(off,true);if(idx[i]>=n)throw Error('Stone index');}
  list.push(finish(pos,nor,uv,idx));
 }if(off!==bytes.byteLength)throw Error('Trailing stone data');
 return list;
}
