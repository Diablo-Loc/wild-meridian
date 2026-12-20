import * as T from './vendor/three.module.min.js';
import {fb,noise,smooth} from './world.mjs';

// Original alpine silhouette: long saddles between a few broad rock masses,
// with narrower buttresses on their faces. Geometry is scenery only.
const bands=[
 {r:2240,span:1620,base:250,phase:0,peaks:[[352,680,10],[36,510,11],[65,300,11],[97,470,10],[131,772,13],[161,320,11],[205,645,22],[259,595,14],[289,430,13],[324,285,11]]},
 {r:3420,span:1840,base:390,phase:11,peaks:[[4,660,12],[49,445,11],[77,350,10],[109,625,12],[150,525,14],[192,550,18],[240,645,16],[284,470,14],[317,480,13],[345,340,10]]},
];
const tau=Math.PI*2,crest=.76,segments=352,steps=29;
const soil=new T.Color(0x45564c),shade=new T.Color(0x636a62),limestone=new T.Color(0xa69d89),snow=new T.Color(0xd8dbd5);
export const ridgeBudget=Object.freeze({bands:bands.length,segments,steps,triangles:bands.length*segments*steps*2});

function ridgePoint(a,t,band){
 const u=Math.sin(a),v=-Math.cos(a),k=band.phase;
 const warp=fb(u*3+k+4,v*3-2)-.5;
 const flow=a+(t-.5)*.13+warp*.17;
 const tx=Math.sin(flow),tz=-Math.cos(flow);
 let peak=band.base+warp*180;
 for(const [degrees,height,width] of band.peaks){
  const w=width*tau/360;
  peak+=height*Math.exp((Math.cos(a-degrees*tau/360)-1)/(w*w));
 }
 const coarse=fb(tx*8+k,tz*8+2),notch=noise(tx*27+k,tz*27+4);
 const gully=smooth(.44,.83,coarse)*(.58+.42*notch);
 const crestHeight=peak+(coarse-.5)*165+(notch-.5)*60;
 // Start under playable terrain; return the far slope beyond the crest
 // so the skyline is not the top edge of an open triangular wall.
 const top=t<crest?smooth(0,crest,t)**1.18:1-smooth(crest,1,t)*.65;
 const radius=band.r+t*band.span+Math.sin(a*3+k)*92+warp*272;
 const x=radius*u,z=radius*v;
 const strata=fb(x/190+k,z/190-17)-.5;
 const cleft=gully*155*Math.sin(Math.PI*Math.min(1,t/crest))**.88;
 return [x,-180+(crestHeight+180)*top-cleft+strata*63*smooth(0,.5,t),z];
}

export function ridgeGeometry(){
 const count=bands.length*(steps+1)*segments;
 const positions=new Float32Array(count*3),colors=new Float32Array(count*3),indices=new Uint16Array(ridgeBudget.triangles*3);
 let i=0,j=0;
 for(const band of bands){
  const start=i/3;
  for(let row=0;row<=steps;row++){
   const t=row/steps;
   for(let n=0;n<segments;n++){
    const a=tau*n/segments,p=ridgePoint(a,t,band);
    positions.set(p,i);
    if(row<steps){
     const x=start+row*segments+n, next=start+row*segments+(n+1)%segments;
     indices.set([x,next,x+segments,next,next+segments,x+segments],j);j+=6;
    }
    i+=3;
   }
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));
 geometry.setIndex(new T.BufferAttribute(indices,1));
 geometry.computeVertexNormals();
 const normals=geometry.attributes.normal.array,c=new T.Color();
 for(let n=0;n<count;n++){
  const k=n*3,[x,y,z]=positions.subarray(k,k+3);
  const patch=fb(x/196+8,z/196+3),steep=1-Math.max(0,normals[k+1]);
  const banding=.5+.5*Math.sin((y+x*.13-z*.07)/22+(patch-.5)*2.1);
  const treeline=350+150*fb(x/510-5,z/510);
  const treeCover=(1-smooth(treeline-75,treeline+58,y))*(1-smooth(.19,.47,steep));
  const snowLine=930+123*fb(x/530,z/530-1);
  const snowPockets=smooth(snowLine-66,snowLine+86,y)*(1-smooth(.16,.47,steep))*smooth(.41,.71,patch);
  c.copy(shade).lerp(limestone,.30+.43*patch+.15*banding).lerp(soil,treeCover*.89)
   .lerp(snow,snowPockets*.84).multiplyScalar(.88+.22*patch);
  colors.set([c.r,c.g,c.b],k);
 }
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));
 return geometry;
}

export function addRidges(scene){
 const folds=new T.Mesh(ridgeGeometry(),new T.MeshStandardMaterial({
  name:'continuous ridge stone',vertexColors:true,roughness:1
 }));
 folds.name='Alpine ridges';
 scene.add(folds);
 return folds;
}
