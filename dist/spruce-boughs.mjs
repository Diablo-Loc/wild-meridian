import * as T from './vendor/three.module.min.js';
import {seedRand} from './world.mjs';

const tau=2*Math.PI;
const green=new T.Color(0x395343);
const heights=[.19,.255,.32,.383,.443,.503,.563,.626,.69,.752,.811,.866,.917,.956];

// A foreground spruce has hanging, flattened sprays, but the sprays sit
// at different depths and curve off the supporting branch in three dimensions.
export function hangingSpruce(seed,anchors=null) {
 const random=seedRand(seed),positions=[],colors=[];
 const vertex=(p,k)=>{
  positions.push(...p);
  colors.push(green.r*k,green.g*k,green.b*k);
 };
 const face=(a,b,c,ka,kb,kc)=>{
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-10)return;
  vertex(a,ka);vertex(b,kb);vertex(c,kc);
 };
 function branch(theta,y,len,sag,weight,shade,tip=false) {
  const cx=Math.cos(theta),cz=Math.sin(theta);
  const height=t=>y+(.016+len*.09)*Math.sin(t*Math.PI)-sag*t*t;
  const point=(r,h,o)=>[.003+cx*r-cz*o,h,cz*r+cx*o];
  const body=(d,side,reach,span,fall,k,terminal=false)=>{
   const base=point(len*d,height(d),0);
   const elbow=point(len*(d+reach*.42),height(d)+.002-fall*.38,span*side*.48);
   const left=point(len*(d+reach*.21),height(d)-fall*.26,span*side*.76);
   const right=point(len*(d+reach*.7),height(d)-fall*.57,span*side*.38);
   const end=point(len*(d+reach),height(Math.min(1,d+reach*.72))-fall,span*side);
   const under=point(len*(d+reach*.45),height(d)-fall*.65-.0012,span*side*.58);
   if(anchors&&terminal)anchors.push({base,elbow,end,shade:k});
   face(base,left,elbow,k*.69,k*.91,k*1.10);
   face(base,elbow,right,k*.74,k*1.06,k*.91);
   face(elbow,left,end,k*1.08,k*.91,k*1.20);
   face(elbow,end,right,k*1.10,k*1.20,k*.86);
   face(left,under,end,k*.80,k*.64,k*1.11);
   face(end,under,right,k*1.07,k*.65,k*.77);
  };
  for(let s=0;s<(tip?4:6);s++) for(const side of [-1,1]) {
   const d=.24+s*.108+(random()-.5)*.086;
   const wide=(1.1-.64*d)*len*(.21+.19*random())*weight;
   const reach=.12+.19*random();
   const fall=(.004+.028*random())*(1.12-d*.44)*(tip?.49:1);
   const k=shade*(.86+random()*.25);
   body(d,side,reach,wide,fall,k,!tip&&len>.043&&s%2===1);
   if(!tip&&s%2===0)body(d+.047,side,reach*.79,wide*.64,fall*1.36,k*.84);
  }
  for(let s=0;s<5;s++){
   const d=.03+s*.185,e=d+.23,spread=(1-d)*len*(.095+.041*random());
   const a=point(d*len,height(d),0),b=point((d+.09)*len,height(d+.09),spread);
   const c=point(e*len,height(e),0),f=point((d+.09)*len,height(d+.09)-.005,-spread*.72);
   face(a,b,c,shade*.81,shade*.96,shade*1.14);
   face(a,c,f,shade*.81,shade*1.09,shade*.83);
  }
 }
 for(let i=0;i<heights.length;i++){
  const h=heights[i],count=i<10?5+i%2:4,angle=random()*tau;
  for(let j=0;j<count;j++){
   const a=angle+tau*j/count+(random()-.5)*.53,w=.85+.17*Math.cos(a*2+seed);
   const varied=.76+random()*.54,broken=i<7&&random()<.13?.54:1;
   const len=(.254*(1-h)**.86+.012)*w*varied*broken;
   branch(a,h+(random()-.5)*.045,len,(.033+.029*random())*(1-h),.77+random()*.29,.95+random()*.28,i>10);
  }
 }
 // The live leader is ragged and green into the tip, not a solid pyramid.
 for(let i=0;i<5;i++)branch(i*tau/5,.95+i*.011,.017+i*.003,-.012,.63,.99,true);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}
export function foregroundSpruceDetail(distance,wasNear=false) {
 return distance<(wasNear?138:108);
}
