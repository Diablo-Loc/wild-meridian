// Pure always-bundled road axis / terrain-colour sampling. Keep this
// independent of the optional photographic shoulder material so a missing
// shoulder-blend module cannot prevent the entire scene from starting.
import {HALF,clamp,roadX} from './world.mjs';

export const step=5,axisMin=-1024,axisSpan=768,columns=2*HALF/step+1;
// The actual terrain colors are interpolated using its very same two triangles.
// Use one small RGB-linear strip for both sides, plus packed centreline.
export function groundColorSampler(geometry){
 const P=geometry.attributes.position.array,C=geometry.attributes.color.array;
 const n=Math.round(Math.sqrt(P.length/3)),stride=n*3;
 if(n*n*3!==P.length||C.length!==P.length)throw Error('Nonrectangular road terrain');
 const find=(v,start,skip)=>{
  let a=0,b=n-1;
  while(b-a>1){const m=(a+b)>>1;if(P[start+m*skip]<=v)a=m;else b=m;}return a;
 };
 return (x,z)=>{
  const i=find(x,0,3),j=find(z,2,stride),at=j*stride+3*i;
  const u=clamp((x-P[at])/(P[at+3]-P[at]),0,1),v=clamp((z-P[at+2])/(P[at+stride+2]-P[at+2]),0,1);
  const out=[];
  for(let c=0;c<3;c++){
   const a=C[at+c],b=C[at+3+c],d=C[at+stride+c],e=C[at+stride+3+c];
   out.push(u+v<=1?a+(b-a)*u+(d-a)*v:e+(d-e)*(1-u)+(b-e)*(1-v));
  }
  return out;
 };
}
export function makeShoulderStrip(colorAt){
 const data=new Uint8Array(columns*3*4);
 for(let j=0;j<columns;j++){
  const z=-HALF+j*step,x=roadX(z);
  if(x<axisMin||x>axisMin+axisSpan)throw Error('Road outside strip range');
  const code=Math.round((x-axisMin)/axisSpan*65535);
  data.set([code>>8,code&255,0,255],4*j);
  for(const [side,row] of [[-1,1],[1,2]]){
   const color=colorAt(x+side*7.2,z);
   data.set([...color.map(c=>Math.round(255*clamp(c,0,1))),255],4*(row*columns+j));
  }
 }
 return data;
}
export function shoulderAxisAt(z,data){
 const u=clamp((z+HALF)/step,0,columns-1),i=Math.floor(u),f=u-i;
 const read=j=>data[j*4]*256+data[j*4+1];
 return axisMin+(read(i)*(1-f)+read(Math.min(columns-1,i+1))*f)*axisSpan/65535;
}
