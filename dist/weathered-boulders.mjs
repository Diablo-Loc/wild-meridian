// Original weather-rounded limestone forms: irregular clipped shoulders,
// asymmetric faces, buried heels and photo-textured weathering. Keep the
// original rock envelopes and centers, rather than adding obstacles.
import * as T from './vendor/three.module.min.js';
import {seedRand,spawn,smooth} from './world.mjs';
export function boulderRegion(rock,shore){
 const [x,,z,r]=rock;
 if(shore)return r>=.42?'shore':null;
 const p=spawn(0);
 return r>=.7&&Math.hypot(x-p.x,z-p.z)<115?'pass':null;
}
export function weatheredBoulderGeometry(variant=0){
 const g=new T.IcosahedronGeometry(1,4);
 const p=g.attributes.position;
 const rs=seedRand(3966+variant*995),phase=rs()*6.28,skew=(rs()-.5)*.35;
 const smin=(a,b,k)=>Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/(4*k);
 const points=new Map(),keys=[],cols=[];
 const pale=new T.Color(0xe0dfd5),moss=new T.Color(0xb9bda3),base=new T.Color(0xa3a39a);
 for(let i=0;i<p.count;i++){
  const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),key=[X,Y,Z].map(n=>Math.round(n*1e5)).join(',');
  keys.push(key);
  if(!points.has(key)){
   const wave=Math.sin(5*X+3*Y-4*Z+phase)*Math.sin(3*Z+3*Y+phase);
   const broad=Math.sin(2.4*X-1.3*Z+phase)*Math.cos(2.9*Y+.8*Z);
   const r=1+.12*broad+.045*wave;
   let x=.90*X*r+.08*Y, z=(.75+.045*variant)*Z*r+.06*X*Y;
   let y=.07+Y*r*(Y>0?.82:.68)+skew*x+.12*z;
   // Rounded intersections of two tilted fracture planes, not horizontal rings.
   y=smin(y,.76+.26*x-.20*z,.20);
   y=smin(y,.98-.36*x+.14*z,.18);
   x=-smin(-x,.86+.20*y+.16*z,.16);
   z=smin(z,.82-.20*y+.16*x,.16);
   // Preserve clearance and a buried bottom while keeping visible shoulders.
   y=Math.max(-.69,Math.min(.89,y));
   const c=pale.clone().lerp(moss,smooth(.28,.84,y)*(.22+.32*Math.max(0,broad))).lerp(base,1-smooth(-.35,.07,y));
   c.multiplyScalar(.92+.08*wave+.035*broad);
   points.set(key,{v:[x,y,z],c:[c.r,c.g,c.b],normal:new T.Vector3()});
  }
  const {v,c}=points.get(key);p.setXYZ(i,...v);cols.push(...c);
 }
 p.needsUpdate=true;
 g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 // Weld shading normals across the non-indexed UV seams; mix a little
 // triangle normal to keep mineral fracture facets without boxy bands.
 g.computeVertexNormals();const n=g.attributes.normal;
 const face=new T.Vector3();
 for(let i=0;i<p.count;i++)points.get(keys[i]).normal.add(face.fromBufferAttribute(n,i));
 for(const pt of points.values())pt.normal.normalize();
 for(let i=0;i<p.count;i++){
  face.fromBufferAttribute(n,i).lerp(points.get(keys[i]).normal,.83).normalize();n.setXYZ(i,face.x,face.y,face.z);
 }
 n.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
