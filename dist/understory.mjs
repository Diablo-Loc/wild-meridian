import * as T from './vendor/three.module.min.js';
import {WATER,lakeWalk,roadX,terrain,seedRand} from './world.mjs';

const grass=new T.Color(0x6c783e), straw=new T.Color(0xab9a62);
const crown=new T.Color(0x89935a);
export function tuftGeometry(variant=0,far=false){
 const rnd=seedRand(856+variant*21369),p=[],c=[];
 const blades=far?7:13;
 for(let i=0;i<blades;i++){
  const a=rnd()*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);
  const r=.015+.144*rnd(),x=dx*r,z=dz*r;
  const h=(.13+.26*rnd())*(variant===2?1.28:1),lean=.07+.19*rnd(),w=.004+.009*rnd();
  const base=grass.clone().lerp(straw,rnd()**3*.66).multiplyScalar(.73+.30*rnd());
  const tip=crown.clone().lerp(straw,rnd()**2*.77);
  const rings=far?[0,.56,1]:[0,.37,.74,1];
  const vert=(t,side)=>{
   const q=lean*t*t, width=side*w*(1-t)**.62;
   return [[x+dx*q-dz*width,h*t*(1-.16*t*t),z+dz*q+dx*width],base.clone().lerp(tip,t*.84)];
  };
  const triangle=(...v)=>{for(const [pos,col] of v){p.push(...pos);c.push(col.r,col.g,col.b)}};
  for(let j=0;j<rings.length-1;j++){
   const t=rings[j],n=rings[j+1];
   triangle(vert(t,-1),vert(t,1),vert(n,-1));
   if(n<1)triangle(vert(n,-1),vert(t,1),vert(n,1));
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.computeVertexNormals();
 return g;
}

// Small irregular patches rather than a green line painted around the lake.
export function shoreTufts(path=lakeWalk(),rocks=[]){
 const start=path[0],end=path.at(-1), rnd=seedRand(220437), out=[];
 const occupied=new Set();
 const centers=[[-3.2,-4.4,5,4],[-10,-7,7,3],[-17,4.5,4,3],
  [-3.7,4.3,5,2.5],[3.1,6.6,3.5,4],[7.3,-7,4,4],[-13,10,7,5],[-19,-10,8,5],[-15,-18,7,5]];
 for(const [dx,dz,wx,wz] of centers)for(let i=0;i<39;i++){
  const a=rnd()*Math.PI*2,r=Math.sqrt(rnd());
  const x=end.x+dx+Math.cos(a)*r*wx,z=end.z+dz+Math.sin(a)*r*wz,y=terrain(x,z);
  const sx=.73+.56*rnd(),sy=.48+.62*rnd(),az=rnd()*Math.PI*2,k=.91+.14*rnd();
  if(y<WATER+.16||Math.abs(x-roadX(z))<6.6||Math.hypot(x-end.x,z-end.z)<2.05||
   path.some(p=>Math.hypot(x-p.x,z-p.z)<1.27)||
   rocks.some(([rx,,rz,rs])=>Math.hypot(x-rx,z-rz)<rs*.93+.21))continue;
  const id=Math.floor(x/.32)+':'+Math.floor(z/.32);
  if(occupied.has(id)||x<start.x-.5)continue;
  occupied.add(id);out.push([x,y-.04,z,sx,az,sy,k]);
 }
 return out;
}
