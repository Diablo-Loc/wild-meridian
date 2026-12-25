import {contourBounds} from './west-contour.mjs';
import {roadX,smooth} from './world-core.mjs';

// Sample the same two triangles as the rendered rectangular ground cell.
// The grid is dense beside the lake and coarser far from the road.
export function triangleSurface(p,side){
 const stride=3*side;
 const find=(n,start,step)=>{
  let lo=0,hi=side-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(p[start+mid*step]<=n)lo=mid;else hi=mid;}
  return lo;
 };
 return (x,z)=>{
  if(x<p[0]||x>p[3*(side-1)]||z<p[2]||z>p[2+(side-1)*stride])return undefined;
  const col=find(x,0,3),row=find(z,2,stride),i=3*col+row*stride;
  const u=(x-p[i])/(p[i+3]-p[i]),v=(z-p[i+2])/(p[i+stride+2]-p[i+2]);
  const a=p[i+1],b=p[i+4],c=p[i+1+stride],d=p[i+4+stride];
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
 };
}

export function westFootWeight(x,z){
 const {left,right,north,south}=contourBounds;
 if(x<=left||x>=right||z<=north||z>=south)return 0;
 const verge=smooth(95,157,Math.abs(x-roadX(z)));
 return verge*smooth(left,left+75,x)*(1-smooth(right-75,right,x))
  *smooth(north,north+75,z)*(1-smooth(south-75,south,z));
}
