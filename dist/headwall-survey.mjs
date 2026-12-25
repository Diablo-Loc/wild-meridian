import {relief} from './media/headwall-survey/relief.mjs';
import {groundX,groundZ,gridCell} from './ground-grid.mjs';

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
export const scarpBounds=Object.freeze({x0:1160,x1:2150,z0:-1410,z1:660,nx:133,nz:277});
const bytes=Uint8Array.from(atob(relief),s=>s.charCodeAt(0)),view=new DataView(bytes.buffer);
const h=new Float32Array(bytes.length/2);
for(let i=0;i<h.length;i++)h[i]=view.getInt16(i*2,true)*.5;
export function scarpInfluence(x,z){
 if(x<=1200||x>=2100||z<=-1360||z>=610)return 0;
 return smooth(1200,1360,x)*(1-smooth(1840,2100,x))*smooth(-1360,-1100,z)*(1-smooth(350,610,z));
}
export function surveyHeight(x,z){
 const {x0,x1,z0,z1,nx,nz}=scarpBounds;
 const u=Math.max(0,Math.min(nx-1,(x-x0)/(x1-x0)*(nx-1))),v=Math.max(0,Math.min(nz-1,(z-z0)/(z1-z0)*(nz-1)));
 const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),a=j*nx+i,dx=u-i,dz=v-j;
 return mix(mix(h[a],h[a+1],dx),mix(h[a+nx],h[a+nx+1],dx),dz);
}
export function shapeScarp(x,z,base){
 const a=scarpInfluence(x,z);if(!a)return base;
 // Keep the glacial debris apron and its woodland rooted to their original
 // ground. The high rock behind it may rise or erode; no road, lake or path is
 // inside its footprint.
 const mask=smooth(145,305,base)*(1-smooth(1350,1530,x))+smooth(1350,1530,x);
 const target=Math.max(145,Math.min(790,surveyHeight(x,z)));
 return mix(base,target,a*mask);
}
// The old renderer sampled coarse terrain independently of the physics. The
// *altered* bedrock uses the exact same triangles for collision and planting;
// the lap lies well beyond every altered vertex, in unchanged terrain.
export function createLocalScarpSurface(height){
 const ax=gridCell(1040,groundX),bx=gridCell(2260,groundX)+1,az=gridCell(-1520,groundZ),bz=gridCell(780,groundZ)+1,nx=bx-ax+1,nz=bz-az+1;
 const xs=Array.from({length:nx},(_,i)=>Math.fround(groundX(i+ax))),zs=Array.from({length:nz},(_,i)=>Math.fround(groundZ(i+az)));
 const y=new Float32Array(nx*nz);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)y[j*nx+i]=height(groundX(i+ax),groundZ(j+az));
 const find=(q,axis)=>{let lo=0,hi=axis.length-1;while(hi-lo>1){const m=(hi+lo)>>1;if(axis[m]<=q)lo=m;else hi=m;}return lo;};
 return (x,z)=>{
  if(x<xs[0]||x>xs.at(-1)||z<zs[0]||z>zs.at(-1))return undefined;
  const i=find(x,xs),j=find(z,zs),k=j*nx+i;
  const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]),a=y[k],b=y[k+1],c=y[k+nx],d=y[k+nx+1];
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
 };
}
export function createSurveyFooting(height){
 const surface=createLocalScarpSurface(height);
 return (x,z)=>{
  const weight=scarpFootingWeight(x,z);
  if(!weight)return height(x,z);
  const exact=surface(x,z);
  return weight===1?exact:mix(height(x,z),exact,weight);
 };
}
export function scarpFootingWeight(x,z){
 return smooth(1090,1150,x)*(1-smooth(2150,2220,x))*smooth(-1470,-1410,z)*(1-smooth(660,730,z));
}
