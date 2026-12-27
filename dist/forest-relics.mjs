// True relief at the edge of the west pass: six CC0 field scans. The
// terrain TIN is neither replaced, re-shaded nor raised by these objects.
import * as T from './vendor/three.module.min.js';
import {roadX,START_Z} from './world-core.mjs';
const W=START_Z,DIR=new URL('./media/forest-relics/',import.meta.url);
const sw=(x,z)=>roadX(z)-x;
const radius=[.99,.99,.99,.44,.62,.72],sink=[.016,.016,.010,.014,.016,.022];
export function decodeRelics(buf){
 const d=new DataView(buf),n=buf.byteLength;if(n<6||d.getUint32(0)!==0x574d524c||d.getUint8(4)!==49||d.getUint8(5)!==6||n>200000)throw Error('invalid relic library');let o=6;const all=[];
 for(let k=0;k<6;k++){
  if(o+4>n)throw Error('missing relic');const v=d.getUint16(o,true),nt=d.getUint16(o+2,true);o+=4;
  if(v<3||v>3200||nt<3||nt%3||nt>3000||o+14*v+2*nt>n)throw Error('invalid relic topology');
  const pos=new Float32Array(v*3),nor=new Float32Array(v*3),uv=new Float32Array(v*2),conform=new Uint8Array(v),idx=new Uint16Array(nt);
  for(let i=0;i<v;i++,o+=14){conform[i]=d.getUint8(o+9);for(let a=0;a<3;a++){pos[3*i+a]=d.getInt16(o+a*2,true)*.0001;nor[3*i+a]=d.getInt8(o+6+a)/126;if(Math.abs(pos[3*i+a])>1.05)throw Error('invalid metric extent');}for(let a=0;a<2;a++)uv[2*i+a]=d.getUint16(o+10+2*a,true)/65535;}
  for(let i=0;i<nt;i++,o+=2){idx[i]=d.getUint16(o,true);if(idx[i]>=v)throw Error('invalid relic index');}
  all.push({pos,nor,uv,idx,conform});
 }
 if(o!==n)throw Error('trailing relic data');return all;
}
const salt=(x,z)=>{const s=Math.sin(x*36.781+z*65.993)*43733.164;return s-Math.floor(s);};
// Independent, deterministic west-only plan. No global random stream or
// mutation of existing vegetation, rocks, travel/collision or camera paths.
export function planRelics(trees,rocks,ground){
 const stems=trees.filter(([x,,z,h])=>Math.abs(z-W)<46&&sw(x,z)>6&&sw(x,z)<44&&h>6);
 const walls=rocks.filter(([x,,z])=>Math.abs(z-W)<47&&sw(x,z)>2&&sw(x,z)<48);
 const out=[];
 function add(k,x,z,a,s,anchor=null){
  const r=radius[k]*s,d=sw(x,z);
  if(d-r<7.25||d+r>41||Math.abs(z-W)>40)return false;
  if(walls.some(([X,,Z,h])=>Math.hypot(X-x,Z-z)<r+.1+h*.94))return false;
  if(stems.some(t=>t!==anchor&&Math.hypot(t[0]-x,t[2]-z)<.06*t[3]+r*.70))return false;
  if(out.some(v=>Math.hypot(v.x-x,v.z-z)<.93*(v.r+r)))return false;
  const h=ground(x,z),gx=(ground(x+.52,z)-ground(x-.52,z))/1.04,gz=(ground(x,z+.52)-ground(x,z-.52))/1.04;
  if(!Number.isFinite(h+gx+gz)||Math.hypot(gx,gz)>.65)return false;
  out.push({k,x,z,a,s,r});return true;
 }
 // Fallen, moss-covered stump(s) belong on broken, open soil, not
 // at the centre of another mature tree. No tiled grid of identical stumps.
 for(const [d,z,max] of [[9.9,W-4.1,1],[17.9,W+14,1],[22.7,W-26,1]]){
  const start=out.length;
  for(let i=0;i<14&&out.length<start+max;i++){const swath=d+(salt(z,i)-.5)*4,zz=z+(salt(i+16,z)-.5)*5;
   add(2,roadX(zz)-swath,zz,salt(z+39,i)*6.283,.84+.24*salt(i,z-14));}
 }
 // Align broad exposed roots with underlying parent trees. Choose nearby
 // trunks first; keep most ground as organic soil, not a repeated prop carpet.
 const byEye=stems.slice().sort((a,b)=>Math.hypot(sw(a[0],a[2])-2,a[2]-W)-Math.hypot(sw(b[0],b[2])-2,b[2]-W));
 let roots=0;
 for(const t of byEye){if(roots>=11)break;const [x,,z,h]=t;
  for(let j=0;j<5;j++){const a=salt(x+j,z+19)*Math.PI*2,s=.85+.27*salt(x+3,z+j),dx=Math.cos(a),dz=-Math.sin(a),reach=s*.85+Math.min(.60,.025*h);
   if(add(roots%2,x+dx*reach,z+dz*reach,a,s,t)){roots++;break;}}
 }
 // Real fallen boughs belong in irregular collections beneath woody hosts.
 const anchors=out.slice();let b=0;
 for(const f of anchors){for(let j=0;j<4&&b<19;j++){const a=6.283*salt(f.x+j+3,f.z),d=1.04+1.9*salt(f.z-j,f.x),s=.73+.36*salt(f.x+5,f.z+j);
   if(add(3+b%3,f.x+Math.cos(a)*d,f.z+Math.sin(a)*d,a+.36,s))b++;}}
 return out;
}
// Warp the foot of low woody debris onto the *actual* local triangulated
// surface (not analytic altitude). A 3 x 3 footprint keeps CPU work bounded.
// Roots and stump retain their original surveyed ground datum; only the
// branch collections have a separately measured resting height.
function* buildGeometry(plan,scans,ground){
 const P=[],N=[],U=[],I=[];let base=0;
 for(const t of plan){
  const {k,s,x,z}=t,c=Math.cos(t.a),b=Math.sin(t.a),q=scans[k],span=1.05*s;
  const h=[];for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)h.push(ground(x+i*span,z+j*span));
  const off=k<3?0:Math.min(...Array.from(q.pos).filter((v,i)=>i%3===1));
  for(let i=0;i<q.pos.length/3;i++){
   const X=(c*q.pos[3*i]+b*q.pos[3*i+2])*s,Z=(-b*q.pos[3*i]+c*q.pos[3*i+2])*s,u=1+X/span,v=1+Z/span;
   const ax=Math.min(1,Math.max(0,Math.floor(u))),az=Math.min(1,Math.max(0,Math.floor(v))),tx=u-ax,tz=v-az,jj=az*3+ax;
   const y0=h[jj]*(1-tx)+h[jj+1]*tx,y1=h[jj+3]*(1-tx)+h[jj+4]*tx;
   const margin=q.conform[i]/255,relief=(q.pos[3*i+1]-off)*s-sink[k];
   // Surveyed soil shell margins enter (never stack on) the opaque floor.
   // Interrogate the true TIN at the boundary where sub-cm contact matters.
   const under=margin<1?ground(x+X,z+Z):y0+(y1-y0)*tz;
   P.push(x+X,under+relief*margin+Math.min(-.032,relief)*(1-margin),z+Z);
   const gx=((1-tz)*(h[jj+1]-h[jj])+tz*(h[jj+4]-h[jj+3]))/span,gz=(y1-y0)/span,ny=q.nor[3*i+1];
   const nx=c*q.nor[i*3]+b*q.nor[i*3+2]-gx*ny,nz=-b*q.nor[i*3]+c*q.nor[i*3+2]-gz*ny,L=Math.hypot(nx,ny,nz)||1;N.push(nx/L,ny/L,nz/L);U.push(q.uv[2*i],q.uv[2*i+1]);
  }
  for(const ix of q.idx)I.push(ix+base);base+=q.pos.length/3;yield;
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeBoundingSphere();return g;
}
export function relicGeometry(plan,scans,ground){const it=buildGeometry(plan,scans,ground);for(;;){const s=it.next();if(s.done)return s.value;}}
async function idleGeometry(plan,scans,ground){const it=buildGeometry(plan,scans,ground);for(;;){const until=performance.now()+3;do{const s=it.next();if(s.done)return s.value;}while(performance.now()<until);await new Promise(r=>setTimeout(r,0));}}
export async function fetchRelics(get=fetch,decode=createImageBitmap){
 const fetchOne=async f=>{const r=await get(new URL(f,DIR),{mode:'same-origin',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('optional forest scan unavailable');return r;};
 const result=await Promise.allSettled([fetchOne('floor.bin').then(r=>r.arrayBuffer()).then(decodeRelics),fetchOne('floor.webp').then(r=>r.blob()).then(v=>decode(v,{colorSpaceConversion:'none'}))]);
 const bitmap=result[1].status==='fulfilled'?result[1].value:null;
 if(!bitmap||bitmap.width!==1024||bitmap.height!==1024||result[0].status!=='fulfilled'){bitmap?.close?.();return null;}
 return {scans:result[0].value,bitmap};
}
export async function mountRelics(scene,mat,library,trees,rocks,ground){
 if(!library)return null;
 const plan=planRelics(trees,rocks,ground);if(!plan.length){library.bitmap.close();return null;}
 const g=await idleGeometry(plan,library.scans,ground);
 const map=new T.Texture(library.bitmap);map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=2;map.needsUpdate=true;mat.map=map;mat.needsUpdate=true;
 const m=new T.Mesh(g,mat);m.name='West pass / scanned roots and forest debris';m.receiveShadow=true;m.userData.localShadowReceiver=true;scene.add(m);
 m.userData.relicCount=plan.length;return m;
}
