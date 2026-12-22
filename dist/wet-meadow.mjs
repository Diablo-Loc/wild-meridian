import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,smooth,fb} from './world.mjs';

// Damp margin on the landward side of the lake road. Offsets are from
// road centre in metres. Long low drifts around discrete willow thickets.
const thickets=[
 [13,-76,3.6,5,4], [21,-89,6,5,5], [33,-71,7,6,6],
 [15,-111,4,8,5], [31,-124,7,6,5], [20,-151,5,9,4],
 [46,-97,9,8,5], [65,-142,12,12,6],
];
const sedgeBeds=[
 [9,-94,2.3,7,64], [11,-70,3.2,7,52], [18,-81,6,8,64],
 [23,-104,7,13,75], [31,-66,9,7,66], [42,-91,10,10,72],
 [52,-119,14,12,66], [14,-139,4,8,49], [35,-161,10,8,55],
];
export function wetMeadowCover(x,y,z){
 if(z< -180||z> -50||y<WATER+.25||y>WATER+5.4)return 0;
 const d=roadX(z)-x;if(d<5.8||d>84)return 0;
 let cover=0;
 for(const [cx,cz,rx,rz] of [...sedgeBeds,...thickets]){
  const f=Math.hypot((d-cx)/rx,(z-cz)/rz);
  cover=Math.max(cover,1-smooth(.38,1.15,f));
 }
 const damp=smooth(5.8,10.4,d)*(1-smooth(51,80,d))*smooth(-179,-148,z)*(1-smooth(-71,-51,z));
 return Math.max(cover*.83*smooth(7,10,d),damp*.42)*(.66+.34*fb(x/7,z/7));
}
export function wetMeadow(sample,rocks=[],trees=[]){
 const shrubs=[],sedges=[],sprouts=[],r=seedRand(813679),slots=new Set();
 // Coarse bound includes every planting ellipse and the largest clearance.
 const localRocks=rocks.filter(([x,,z,s])=>x+s*1.02+2>-430&&x-s*1.02-2<-295&&z+s*1.02+2>-190&&z-s*1.02-2<-45);
 const localTrees=trees.filter(([x,,z,h=8])=>{const margin=Math.max(.65,h*.065)+2;return x+margin>-430&&x-margin<-295&&z+margin>-190&&z-margin<-45;});
 const safe=(x,y,z,buffer,clear=7)=>{
  if(!Number.isFinite(y)||y<WATER+.32||y>WATER+5||
    roadX(z)-x<clear+buffer||Math.hypot(sample(x+1,z)-y,sample(x,z+1)-y)>.7)return false;
  if(localRocks.some(([a,,b,s])=>Math.hypot(a-x,b-z)<s*1.02+buffer)||
    localTrees.some(([a,,b,h=8])=>Math.hypot(a-x,b-z)<Math.max(.65,h*.065)+buffer))return false;
  return true;
 };
 const point=(cx,cz,rx,rz)=>{
  const a=r()*Math.PI*2,d=Math.sqrt(r()),skew=.89+.16*Math.sin(3*a+.9);
  const z=cz+d*Math.sin(a)*rz*skew,x=roadX(z)-cx-d*Math.cos(a)*rx*skew;
  return [x,sample(x,z),z,d];
 };
 for(const [cx,cz,rx,rz,count] of thickets)for(let i=0,n=0;i<count*14&&n<count;i++){
  const [x,y,z,d]=point(cx,cz,rx,rz);
  const sx=.94+.63*r(),h=.99+.56*r()+.45*(1-d),az=r()*Math.PI*2,tint=.83+.29*r();
  if(!safe(x,y,z,.85*sx)||shrubs.some(([a,,b,w])=>Math.hypot(x-a,z-b)<.77*(w+sx)))continue;
  shrubs.push([x,y-.045,z,sx,az,h,tint]);n++;
 }
 for(const [cx,cz,rx,rz,count] of sedgeBeds)for(let i=0,n=0;i<count*12&&n<count;i++){
  const [x,y,z,d]=point(cx,cz,rx,rz);
  const sx=.92+.83*r(),h=.88+.65*r()+.53*(1-d),az=r()*Math.PI*2,tint=.8+.28*r();
  if(!safe(x,y,z,.37*sx)||shrubs.some(([a,,b,w])=>Math.hypot(x-a,z-b)<.36*w))continue;
  const bin=Math.floor(x/.51)+':'+Math.floor(z/.51);
  if(slots.has(bin))continue;slots.add(bin);
  sedges.push([x,y-.035,z,sx,az,h,tint]);n++;
 }
 // Small encroaching tufts beyond the physical shoulder, not a planted row.
 for(const [cx,cz,rx,rz,count] of [[7.5,-83,1.15,3.8,28],[7.9,-92,1.35,4.7,28],[7.6,-72,1.25,3.0,20],[7.8,-104,1.3,3.1,20]]){
  for(let i=0,n=0;i<count*6&&n<count;i++){
   const [x,y,z]=point(cx,cz,rx,rz);
   const sx=.45+.47*r(),h=.44+.38*r(),az=r()*Math.PI*2,tint=.81+.28*r();
   if(!safe(x,y,z,.22*sx,5.8))continue;
   const bin=Math.floor(x/.28)+':'+Math.floor(z/.28);if(slots.has('edge'+bin))continue;
   slots.add('edge'+bin);sprouts.push([x,y-.025,z,sx,az,h,tint]);n++;
  }
 }
 return {shrubs,sedges,sprouts};
}

// Willow habit: many unequal shoots rise from a stool, with a narrow,
// folded leaf along each of several diverging twigs, not a round ball.
// No texture or billboard. Leaf orientations vary relative to their branch.
export function willowGeometry(variant=0){
 const rnd=seedRand(14379+variant*18713),p=[],c=[],V=(x,y,z)=>new T.Vector3(x,y,z);
 const wood=new T.Color(0x665743),darkWood=new T.Color(0x423c2d),leaf=new T.Color(0x78984d),pale=new T.Color(0xa8ba76),shade=new T.Color(0x4c723e);
 const tri=(a,b,d,A,B,C)=>{for(const [v,col] of [[a,A],[b,B],[d,C]]){p.push(v.x,v.y,v.z);c.push(col.r,col.g,col.b)}};
 const tube=(a,b,r0,r1)=>{
  const axis=b.clone().sub(a).normalize(),u=V(0,1,0).cross(axis).normalize(),v=axis.clone().cross(u);
  const ring=(center,r,i)=>center.clone().addScaledVector(u,r*Math.cos(i*Math.PI*2/4)).addScaledVector(v,r*Math.sin(i*Math.PI*2/4));
  for(let i=0;i<4;i++){
   const A=ring(a,r0,i),B=ring(a,r0,i+1),C=ring(b,r1,i),D=ring(b,r1,i+1);
   tri(A,B,C,darkWood,wood,wood);tri(B,D,C,wood,wood,darkWood);
  }
 };
 const blade=(base,heading,size)=>{
  const axis=heading.clone().normalize(),side=V(0,1,0).cross(axis).normalize();
  const length=size*(.21+.10*rnd()),width=length*(.26+.09*rnd());
  const center=base.clone().addScaledVector(axis,length*.46);
  const left=center.clone().addScaledVector(side,width),right=center.clone().addScaledVector(side,-width);
  const tip=base.clone().addScaledVector(axis,length);tip.y-=length*.09;
  const fold=center.clone();fold.y+=width*.24;
  const col=leaf.clone().lerp(pale,rnd()**2*.63).multiplyScalar(.77+.30*rnd());
  tri(base,left,fold,shade,col,col);tri(left,tip,fold,col,pale,col);
  tri(base,fold,right,shade,col,col);tri(fold,tip,right,col,col,shade);
 };
 for(let k=0;k<7;k++){
  const a=(k+.35*rnd())*Math.PI*2/7,dx=Math.cos(a),dz=Math.sin(a);
  const h=.65+.40*rnd(),reach=.29+.40*rnd(),root=V(dx*.028,-.03,dz*.028);
  const middle=V(dx*reach*.49,h*.52,dz*reach*.49),tip=V(dx*reach,h,dz*reach);
  tube(root,middle,.012,.006);tube(middle,tip,.006,.0012);
  for(let j=0;j<4;j++){
   const t=.26+j*.215,join=root.clone().lerp(tip,t);
   join.x+=.025*dx*Math.sin(j);join.z+=.025*dz*Math.sin(j);
   const dir=a+(j%2===0?1:-1)*(.55+.55*rnd()),length=(.18+.17*rnd())*(1-.34*t);
   const end=join.clone().add(V(Math.cos(dir)*length,.11+.19*rnd(),Math.sin(dir)*length));
   tube(join,end,.0038,.0009);
   for(let m=0;m<5;m++){
    const b=join.clone().lerp(end,.18+.19*m),ang=dir+(m%2===0?1:-1)*(.35+1.05*rnd());
    blade(b,V(Math.cos(ang),.12+.75*rnd(),Math.sin(ang)),.83+.29*rnd());
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}

// Small foreground plants have negligible screen area at >200 m. Shrink
// them continuously about each rooted instance, then skip all four draws
// once the camera is outside the margin. The ground palette remains.
export const wetFade=(distance)=>1-smooth(140,205,distance);
export function wetMarginVisible(x,z,bounds,wasVisible=true){
 const d=Math.hypot(Math.max(bounds.minX-x,0,x-bounds.maxX),Math.max(bounds.minZ-z,0,z-bounds.maxZ));
 return d<(wasVisible?222:210);
}
export function installWetMarginLOD(material){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   #ifdef USE_INSTANCING
    vec3 wetRoot=(modelMatrix*instanceMatrix[3]).xyz;
    float wetDistance=length(cameraPosition.xz-wetRoot.xz);
    transformed*=1.-smoothstep(140.,205.,wetDistance);
   #endif`);
 };
 material.customProgramCacheKey=()=>key+':wet-margin-lod-v1';
 return material;
}
