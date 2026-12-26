// Local replacement for the authored radial cone at 820,-1260. No tree,
// roadway or player runs its physics against an unrelated second mesh.
import{raw}from'./media/massif-stone/spur.mjs';
import{groundX,groundZ,gridCell}from'./ground-grid.mjs';
import{fb,smooth,WATER,roadX}from'./world-core.mjs';
const b=atob(raw),h=new Float32Array(89*133);if(b.length!==2*h.length)throw Error('Invalid spur survey');
for(let i=0;i<h.length;i++)h[i]=.5*(b.charCodeAt(i*2)+256*b.charCodeAt(i*2+1));
const mix=(a,b,w)=>a+(b-a)*w;
export function spurHeight(x,z){
 const ax=Math.max(0,Math.min(88,(x-380)/10)),az=Math.max(0,Math.min(132,(z+1920)/10));
 const i=Math.min(87,Math.floor(ax)),j=Math.min(131,Math.floor(az)),k=j*89+i;
 return mix(mix(h[k],h[k+1],ax-i),mix(h[k+89],h[k+90],ax-i),az-j);
}
export function spurRadius(x,z){const u=(x-820)/345,v=(z+1260)/520;return Math.hypot(u,v+.21*u);}
export function makeSpurSurface(prior){
 const x0=gridCell(350,groundX),x1=gridCell(1300,groundX)+1,z0=gridCell(-1970,groundZ),z1=gridCell(-540,groundZ)+1;
 const N=x1-x0+1,H=z1-z0+1,res=new Float32Array(N*H),original=new Float32Array(N*H),affected=new Uint8Array(N*H);
 const X=Array.from({length:N},(_,k)=>Math.fround(groundX(k+x0))),Z=Array.from({length:H},(_,k)=>Math.fround(groundZ(k+z0)));
 for(let j=0;j<H;j++)for(let i=0;i<N;i++){
  const x=groundX(i+x0),z=groundZ(j+z0),k=j*N+i,base=prior(x,z);res[k]=original[k]=base;
  const d=spurRadius(x,z);if(d>=1.09||x<380||x>1260||z< -1920||z> -600||base<127||Math.abs(x-roadX(z))<150)continue;
  const old=420*Math.pow(Math.max(0,1-d),1.36)*(.84+.22*fb(x/43+z/181,z/130)+.045*Math.sin(x*.10+z*.024));
  const measured=Math.max(0,spurHeight(x,z)-2075)*.71;
  const w=(1-smooth(.47,1.09,d))*smooth(127,247,base)*(1-smooth(1070,1135,x));
  res[k]=base+w*(measured-old);affected[k]=res[k]!==original[k];
 }
 // Every triangle touching a changed vertex must have exact, not faded,
 // footing. Two untouched rows carry the smooth connexion to the old field.
 const envelope=new Float32Array(N*H);
 for(let j=0;j<H;j++)for(let i=0;i<N;i++)if(affected[j*N+i]){
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const ii=i+a,jj=j+b;if(ii<0||jj<0||ii>=N||jj>=H)continue;const k=jj*N+ii;envelope[k]=Math.max(envelope[k],Math.max(Math.abs(a),Math.abs(b))<=2?1:.5);}
 }
 const changed=(x,z)=>{
  if(x<X[0]||x>=X.at(-1)||z<Z[0]||z>=Z.at(-1))return prior(x,z);
  const i=Math.max(0,Math.min(N-2,gridCell(x,groundX)-x0)),j=Math.max(0,Math.min(H-2,gridCell(z,groundZ)-z0)),k=j*N+i;
  // The mesh builder passes exact (double) original lattice coordinates.
  // Do not reinterpolate unchanged vertex samples through rounded X/Z:
  // that needlessly moves distant roots by one float ULP.
  if(x===groundX(i+x0)&&z===groundZ(j+z0))return affected[k]?res[k]:prior(x,z);
  if(!(envelope[k]||envelope[k+1]||envelope[k+N]||envelope[k+N+1]))return prior(x,z);
  // Preserve continuity right up to unaffected neighbours; fade only the
  // original surface's sub-grid interpolation in the outermost changed band.
  const u=(x-X[i])/(X[i+1]-X[i]),v=(z-Z[j])/(Z[j+1]-Z[j]);
  const tri=A=>u+v<=1?A[k]+(A[k+1]-A[k])*u+(A[k+N]-A[k])*v:A[k+N+1]+(A[k+N]-A[k+N+1])*(1-u)+(A[k+1]-A[k+N+1])*(1-v);
  const originalY=prior(x,z);if(originalY<75)return originalY;
  const w=tri(envelope)*smooth(75,120,originalY);return w>.999999?tri(res):originalY*(1-w)+tri(res)*w;
 };
 // v58 rendered (float32) triangle surface. Used to reproduce the original
 // PRNG sequence for the whole woodland district before local re-seating.
 function family(x,z){
  if(x<X[0]||x>=X.at(-1)||z<Z[0]||z>=Z.at(-1))return null;
  const find=(axis,q)=>{let a=0,b=axis.length-1;while(b-a>1){const m=(a+b)>>1;if(axis[m]<=q)a=m;else b=m;}return a;};
  const i=find(X,x),j=find(Z,z),k=j*N+i,u=(x-X[i])/(X[i+1]-X[i]),v=(z-Z[j])/(Z[j+1]-Z[j]);return {k,u,v};
 }
 changed.priorAt=(x,z)=>{const st=family(x,z);if(!st)return undefined;const {k,u,v}=st,a=original[k],b=original[k+1],c=original[k+N],d=original[k+N+1];return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);};
 changed.movedAt=(x,z)=>{const st=family(x,z);if(!st)return false;const {k}=st;return !!(affected[k]||affected[k+1]||affected[k+N]||affected[k+N+1]);};
 return changed;
}
