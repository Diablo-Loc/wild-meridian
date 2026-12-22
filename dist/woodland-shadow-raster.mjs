import {smooth,WATER,roadX,roadHeight} from './world.mjs';

// One shared bounded world-space receiving field. No render-to-shadow-map pass,
// extra meshes, or per-fragment loop over the thousands of existing trees.
export const fieldSize=160, fieldTexels=256, cell=fieldSize/fieldTexels, shift=20;
const reach=46;
export function woodlandStrength(elevation,mist){
 return (.43+.19*smooth(.28,.8,elevation))*smooth(.12,.25,elevation)*(1-.82*mist);
}
export function fieldOrigin(x,z){
 return [Math.round(x/shift)*shift-fieldSize/2,Math.round(z/shift)*shift-fieldSize/2];
}
export function receivingHeight(surface,x,z){
 const d=Math.abs(x-roadX(z));
 // Actual road skin is above the clipped terrain triangles.
 if(d<=5.5)return roadHeight(z)+.112-.047*Math.min(1,Math.max(0,d-.055)/3.495)-.033*Math.max(0,(d-3.55)/1.93);
 return surface(x,z);
}
// Three tapering overlapping lobes approximate the bough silhouette, not
// a full opaque cylinder. Ray/ellipsoid intersection uses receiver height.
const tiers=[[.30,.182,.20],[.53,.146,.225],[.76,.091,.22]];
export function crownRay(tree,sun,x,y,z){
 const [tx,ty,tz,w,,h=w]=tree;
 const dx=tx-x,dz=tz-z;
 let opacity=0;
 for(const [level,wide,tall] of tiers){
  const r=Math.max(.25,w*wide),a=Math.max(.25,h*tall);
  const u=dx/r,v=(ty+h*level-y)/a,k=dz/r;
  const sx=sun[0]/r,sy=sun[1]/a,sz=sun[2]/r;
  const t=(u*sx+v*sy+k*sz)/(sx*sx+sy*sy+sz*sz);
  if(t<=0||t>reach)continue;
  const d=(u-t*sx)**2+(v-t*sy)**2+(k-t*sz)**2;
  if(d<1.16){
   const shape=(1-smooth(.42,1.16,d))*smooth(0,.8,t)*(1-smooth(reach-7,reach,t));
   opacity=Math.max(opacity,shape);
  }
 }
 return opacity;
}
export function sampleHeights(origin,surface,n=fieldTexels){
 const size=fieldSize/n,y=new Float32Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=origin[0]+(i+.5)*size,z=origin[1]+(j+.5)*size;
  y[j*n+i]=surface(x,z)??-Infinity;
 }
 return y;
}
export function rasterShade(data,origin,heights,trees,sun,n=fieldTexels){
 data.fill(0);
 const size=fieldSize/n,ix=origin[0],iz=origin[1],dx=sun[0]*reach,dz=sun[2]*reach, horizontal=Math.hypot(sun[0],sun[2]);
 let used=0,samples=0;
 for(const t of trees){
  const [x,,z,w]=t,r=w*.20+1;
  const loX=Math.max(0,Math.floor((x-Math.max(0,dx)-r-ix)/size)),hiX=Math.min(n-1,Math.floor((x-Math.min(0,dx)+r-ix)/size));
  const loZ=Math.max(0,Math.floor((z-Math.max(0,dz)-r-iz)/size)),hiZ=Math.min(n-1,Math.floor((z-Math.min(0,dz)+r-iz)/size));
  if(loX>hiX||loZ>hiZ)continue;
  used++;
  for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
   const k=j*n+i,y=heights[k];
   if(y<=WATER+.18||data[k]===255)continue;
   const px=ix+(i+.5)*size,pz=iz+(j+.5)*size;
   // Cheap rejection perpendicular to the sun before testing the 3D lobes.
   if(Math.abs((x-px)*sun[2]-(z-pz)*sun[0])>r*horizontal)continue;
   samples++;
   const v=Math.round(255*crownRay(t,sun,px,y,pz));
   if(v>data[k])data[k]=v;
  }
 }
 return {used,samples};
}
