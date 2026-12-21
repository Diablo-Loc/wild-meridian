import {HALF,WATER,terrain,clamp,mix} from './world.mjs';

export const lakeHorizonGrid=Object.freeze({x:-380,z:-1100,w:1390,h:1990,nx:6,nz:7,angles:128});
const TAU=Math.PI*2, SCALE=.88;
export function horizonRay(x,z,angle){
 const dx=Math.sin(angle),dz=-Math.cos(angle);
 let hor=0,distance=3250;
 for(let d=42;d<3450;d+=24+d*.095){
  const px=x+dx*d,pz=z+dz*d;
  if(Math.abs(px)>HALF||Math.abs(pz)>HALF)break;
  const slope=(terrain(px,pz)-WATER)/d;
  if(slope>hor){hor=slope;distance=d;}
 }
 return [clamp(hor,0,SCALE),distance];
}

export function makeLakeHorizon(){
 const {x,z,w,h,nx,nz,angles}=lakeHorizonGrid;
 const bytes=new Uint8Array(angles*nx*nz*4);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)for(let a=0;a<angles;a++){
  const [slope,distance]=horizonRay(x+w*i/(nx-1),z+h*j/(nz-1),TAU*a/angles);
  const pos=((j*nx+i)*angles+a)*4;
  bytes[pos]=Math.round(255*slope/SCALE);
  bytes[pos+1]=Math.round(255*clamp(distance/3450,0,1));
  bytes[pos+3]=255;
 }
 return bytes;
}

export function sampleLakeHorizon(bytes,px,pz,angle){
 const {x,z,w,h,nx,nz,angles}=lakeHorizonGrid;
 const u=clamp((px-x)/w,0,1)*(nx-1),v=clamp((pz-z)/h,0,1)*(nz-1);
 const q=((angle/TAU)%1+1)%1*angles;
 const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),a=Math.floor(q)%angles;
 const read=(i,j,c)=>mix(bytes[((j*nx+i)*angles+a)*4+c],bytes[((j*nx+i)*angles+(a+1)%angles)*4+c],q-Math.floor(q))/255;
 const blend=c=>mix(mix(read(i,j,c),read(i+1,j,c),u-i),mix(read(i,j+1,c),read(i+1,j+1,c),u-i),v-j);
 return [blend(0)*SCALE,blend(1)*3450];
}
