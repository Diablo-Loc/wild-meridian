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

export const shoreDrifts=Object.freeze([
 // Offset from the deck, ellipse, skew and instance budget.
 [-16,-4.8,4.9,2.6,-.37,72],
 [-10.8,7.3,4.6,3.1,.61,65],
 [-4.3,-7.1,4.2,2.4,.45,65],
 [-1.9,10.8,4.1,3.4,-.50,55],
].map(Object.freeze));

function distanceToTrail(path,x,z){
 let d=Infinity;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],u=b.x-a.x,v=b.z-a.z;
  const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v)));
  d=Math.min(d,Math.hypot(x-a.x-u*t,z-a.z-v*t));
 }
 return d;
}

// Concentrate the same 257-instance budget in four uneven, porous drifts.
// Taller seed leaves grow inside, short straw on open edges; keep gravel gaps.
export function clusteredShoreTufts(path=lakeWalk(),rocks=[],sample=terrain){
 const end=path.at(-1),out=[],bins=new Set();
 for(let g=0;g<shoreDrifts.length;g++){
  const [dx,dz,rx,rz,skew,count]=shoreDrifts[g];
  const rnd=seedRand(972189+g*67421);
  for(let i=0,k=0;i<count*14&&k<count;i++){
   const a=rnd()*Math.PI*2,r=Math.sqrt(rnd()),ridge=.90+.14*Math.cos(3*a+g)+.09*Math.sin(7*a);
   const nz=Math.sin(a)*r*ridge,z=end.z+dz+nz*rz;
   const x=end.x+dx+Math.cos(a)*r*ridge*rx+nz*skew*rz;
   const y=sample(x,z),sx=.69+.59*rnd(),az=rnd()*Math.PI*2;
   const mature=(1-r)**.68,sy=.67+.62*rnd()+.84*mature,shade=.72+.42*rnd()+.10*mature;
   const buffer=.47*sx;
   if(!Number.isFinite(y)||y<WATER+.24||x-roadX(z)<6.7+buffer||
      Math.hypot(x-end.x,z-end.z)<2.25+buffer||
      distanceToTrail(path,x,z)<.96+buffer||rocks.some(([rx,,rz,rs])=>Math.hypot(x-rx,z-rz)<rs*1.12+buffer))continue;
   const bin=Math.floor(x/.36)+':'+Math.floor(z/.36);
   if(bins.has(bin))continue;
   bins.add(bin);out.push([x,y-.035,z,sx,az,sy,shade]);k++;
  }
 }
 return out;
}

// Deliberately leave corridors of bare gravel and open meadow between the
// west-side drifts. Distances are perpendicular offsets from the road.
export function westMeadow(path=lakeWalk(),rocks=[]){
 const random=seedRand(456143),z0=path[0].z,tufts=[],forbs=[],bins=new Set();
 const drifts=[
  [9,-5,2.5,7,42],[13,10,5,8,46],[18,-16,6,7,52],
  [24,7,9,11,63],[35,-7,12,12,75],[40,29,11,14,44],
  [51,-25,13,16,63],[60,9,12,11,52],[77,-11,18,14,46],
  [96,19,17,18,39],[110,-35,16,15,30],
 ];
 for(const [distance,dz,w,l,count] of drifts)for(let i=0;i<count;i++){
  const a=random()*2*Math.PI,r=Math.sqrt(random()),z=z0+dz+Math.sin(a)*r*l;
  const x=roadX(z)-distance-Math.cos(a)*r*w,y=terrain(x,z);
  const breadth=.75+random()*1.65,height=.68+random()*.88,turn=random()*2*Math.PI,tint=.79+random()*.34;
  if(roadX(z)-x<6.65||y<WATER+.65||Math.abs(terrain(x+1,z)-y)+Math.abs(terrain(x,z+1)-y)>.72)continue;
  if(rocks.some(([rx,,rz,rs])=>Math.abs(rx-x)<rs+.45&&Math.hypot(x-rx,z-rz)<rs+.45))continue;
  const key=Math.floor(x/.48)+':'+Math.floor(z/.48);
  if(bins.has(key))continue;bins.add(key);
  if(forbs.length<115&&random()<.20&&roadX(z)-x>8)forbs.push([x,y-.045,z,breadth,turn,height,tint]);
  else tufts.push([x,y-.045,z,breadth,turn,height,tint]);
 }
 return {tufts,forbs};
}

// Broad low leaves distinguish these native-looking meadow rosettes from
// turf. A crossed lamina with a fold catches light from walking height.
export function meadowLeafGeometry(){
 const rnd=seedRand(87231),p=[],c=[];
 const leaf=new T.Color(0x819257),base=new T.Color(0x4c5a33),tip=new T.Color(0xa9a46c);
 function vertex(pt,col){p.push(...pt);c.push(col.r,col.g,col.b);}
 function tri(a,b,d,ca,cb,cd){vertex(a,ca);vertex(b,cb);vertex(d,cd);}
 for(let i=0;i<18;i++){
  const a=rnd()*Math.PI*2,l=.14+rnd()*.15,h=.09+rnd()*.27,w=.023+rnd()*.030,dx=Math.cos(a),dz=Math.sin(a);
  const root=[dx*.022,.013,dz*.022],spine=[dx*l*.47,h*.77,dz*l*.47],end=[dx*l,h,dz*l];
  const left=[spine[0]-dz*w,spine[1]-.012,spine[2]+dx*w];
  const right=[spine[0]+dz*w,spine[1]-.012,spine[2]-dx*w];
  tri(root,left,spine,base,leaf,leaf);tri(left,end,spine,leaf,tip,leaf);
  tri(root,spine,right,base,leaf,base);tri(spine,end,right,leaf,tip,base);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}
