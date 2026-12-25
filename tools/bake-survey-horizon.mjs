// Offline exact profile of the indexed triangles. For a given horizontal ray,
// height/distance is monotonic on each linear triangle intersection, so testing
// its two edge crossings gives the exact visible angular maximum.
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {surveyGeometry} from '../dist/survey-massif.mjs';
import {lakeHorizonGrid,loadLakeHorizon} from '../dist/lake-horizon.mjs';
import {WATER} from '../dist/world.mjs';
export function bakeSurveyHorizon(){
 const g=surveyGeometry(),p=g.attributes.position.array,I=g.index.array;
 const {x,z,w,h,nx,nz,angles}=lakeHorizonGrid,N=nx*nz*angles;
 const tau=2*Math.PI,dx=Array.from({length:angles},(_,i)=>Math.sin(i*tau/angles)),dz=dx.map((_,i)=>-Math.cos(i*tau/angles));
 const edges=[],seen=new Set(),M=p.length/3;
 for(let i=0;i<I.length;i+=3)for(let j=0;j<3;j++){const a=I[i+j],b=I[i+(j+1)%3],key=Math.min(a,b)*M+Math.max(a,b);if(!seen.has(key)){seen.add(key);edges.push([a*3,b*3]);}}
 const base=loadLakeHorizon(),rg=new Uint8Array(2*N);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const cx=x+w*i/(nx-1),cz=z+h*j/(nz-1),best=new Float64Array(angles),distance=new Float64Array(angles);
  for(const [a,b]of edges){
   const ax=p[a]-cx,az=p[a+2]-cz,bx=p[b]-cx,bz=p[b+2]-cz;
   let A=Math.atan2(ax,-az)*angles/tau,B=Math.atan2(bx,-bz)*angles/tau;
   if(B-A>angles/2)B-=angles;if(B-A< -angles/2)B+=angles;
   for(let k=Math.ceil(Math.min(A,B)-1e-10);k<=Math.max(A,B)+1e-10;k++){
    const n=(k%angles+angles)%angles,ex=bx-ax,ez=bz-az,den=dx[n]*ez-dz[n]*ex;
    if(Math.abs(den)<1e-7)continue;
    const d=(ax*ez-az*ex)/den,f=(ax*dz[n]-az*dx[n])/den;
    if(d<=0||f< -1e-7||f>1.0000001)continue;
    const slope=(p[a+1]+f*(p[b+1]-p[a+1])-WATER)/d;
    if(slope>best[n]){best[n]=slope;distance[n]=d;}
   }
  }
  for(let n=0;n<angles;n++){
   const k=(j*nx+i)*angles+n,cur=base[4*k],s=Math.max(0,Math.round(255*Math.min(.88,best[n])/.88));
   rg[2*k]=Math.max(cur,s);rg[2*k+1]=s>cur?Math.round(255*Math.min(1,distance[n]/3450)):base[4*k+1];
  }
 }g.dispose();return rg;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const bytes=bakeSurveyHorizon(),s=Buffer.from(bytes).toString('base64');
 writeFileSync('dist/media/survey-massif/reflection.mjs','// Generated from exact visible triangles. Bake: node tools/bake-survey-horizon.mjs\nexport const skyline=\n'+s.match(/.{1,112}/g).map(x=>JSON.stringify(x)).join('+\n')+';\n');
}
