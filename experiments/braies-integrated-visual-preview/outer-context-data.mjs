// Actual official outer source. Visual-only land context, no new walk/road,
// no water elevation or bathymetry. Same local frame and native b-c TIN.
const x0=-598.75,z0=-348.75,innerEdge=98.75;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function contains(x,z,ring){let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const [a,b]=ring[j],[u,v]=ring[i];if(((b>z)!==(v>z))&&x<(u-a)*(z-b)/(v-b)+a)yes=!yes;
}return yes;}
function distance(x,z,r){let d=Infinity;for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [a,b]=r[j],[u,v]=r[i],dx=u-a,dz=v-b,n=dx*dx+dz*dz,t=n?clamp(((x-a)*dx+(z-b)*dz)/n,0,1):0;d=Math.min(d,Math.hypot(x-a-t*dx,z-b-t*dz));
}return d;}
function binaryCell(axis,g){let a=0,b=axis.length-1;while(b-a>1){const m=(a+b)>>1;if(axis[m]<=g)a=m;else b=m;}return Math.min(axis.length-2,a);}
const readF32=b=>{if(b.byteLength%4)throw Error('invalid outer Float32 source');const v=new DataView(b),a=new Float32Array(b.byteLength/4);for(let i=0;i<a.length;i++)a[i]=v.getFloat32(i*4,true);return a;};
export function makeOuterSurveyData(meta,dtm,dsm,appearance,lakeMask,clips,innerData){
 const {width:w,height:h,step,centerE,centerN,h0,lakeRings,affine}=meta;
 if(meta.schema!=='wm-braies-outer-context-v1'||clips.schema!=='wm-braies-outer-clips-v1'||w!==480||h!==640||step!==2.5||centerE!==735998.7500008999||centerN!==5176351.249878633||h0!==1490.4100341796875||affine[0]+step/2-centerE!==x0||centerN-affine[3]+step/2!==z0||affine[1]!==step||affine[5]!==-step||affine[2]||affine[4])throw Error('Outer source coordinate mismatch');
 const n=w*h;if(dtm.length!==n||dsm.length!==n||appearance.length!==n||lakeMask.length!==n)throw Error('Outer source incomplete');
 let water=0;for(let i=0;i<n;i++){if(!Number.isFinite(dtm[i])||!Number.isFinite(dsm[i])||dtm[i]===-9999||dsm[i]===-9999||appearance[i]>3||lakeMask[i]>1||lakeMask[i]&&appearance[i]!==0)throw Error('Outer invalid source cell');water+=lakeMask[i];}
 if(water!==meta.waterCellCount||!lakeRings.length)throw Error('Outer source lake mask mismatch');
 if(innerData){if(innerData.survey.centerE!==centerE||innerData.survey.centerN!==centerN||innerData.survey.h0!==h0||JSON.stringify(innerData.survey.lakeRings)!==JSON.stringify(lakeRings))throw Error('Inner/outer source frames diverge');
 for(let j=0;j<80;j++)for(let i=0;i<80;i++){const a=i+j*80,b=i+200+(j+100)*w;if(innerData.dtm[a]!==dtm[b]||innerData.dsm[a]!==dsm[b]||innerData.waterMask[a]!==lakeMask[b])throw Error('Inner/outer source overlap mismatch '+a);}
 }
 const cols=clips.gridColumns,rows=clips.gridRows,nx=cols.length,nz=rows.length;
 const axisOK=(a,n,lo,hi)=>Array.isArray(a)&&a[0]===0&&a.at(-1)===n-1&&a.every((v,i)=>Number.isInteger(v)&&(i===0||v>a[i-1]&&v-a[i-1]<=8))&&Array.from({length:hi-lo+3},(_,k)=>lo-1+k).every(v=>a.includes(v));
 if(!axisOK(cols,w,200,279)||!axisOK(rows,h,100,179)||clips.sourceFaceCount!==2*(nx-1)*(nz-1)||clips.innerOmit.length!==12482)throw Error('Outer visual grid mismatch');
 const lakeContains=(x,z)=>contains(x,z,lakeRings[0])&&!lakeRings.slice(1).some(r=>contains(x,z,r));
 const distanceToLake=(x,z)=>Math.min(...lakeRings.map(r=>distance(x,z,r)));
 const inBounds=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=x0&&x<=x0+(w-1)*step&&z>=z0&&z<=z0+(h-1)*step;
 const insideInner=(x,z)=>Math.abs(x)<=innerEdge&&Math.abs(z)<=innerEdge;
 function nativeTriangle(x,z){if(!inBounds(x,z))return null;
  const gx=(x-x0)/step,gz=(z-z0)/step,i=Math.min(w-2,Math.floor(gx)),j=Math.min(h-2,Math.floor(gz)),u=gx-i,v=gz-j,a=j*w+i,b=a+1,c=a+w,d=c+1;
  return u+v<=1?{ids:[a,c,b],weights:[1-u-v,v,u],i,j,which:0}:{ids:[b,c,d],weights:[1-v,1-u,u+v-1],i,j,which:1};
 }
 const interp=(a,q)=>q?q.ids.reduce((acc,v,i)=>acc+a[v]*q.weights[i],0):null;
 function sampleTerrain(x,z){const v=interp(dtm,nativeTriangle(x,z));return v===null?null:v-h0;}
 function sampleDSM(x,z){const v=interp(dsm,nativeTriangle(x,z));return v===null?null:v-h0;}
 function sampleSurface(x,z){const q=nativeTriangle(x,z);return q?interp(dsm,q)-interp(dtm,q):null;}
 function slopeAt(x,z){const q=nativeTriangle(x,z);if(!q)return null;const a=q.j*w+q.i,b=a+1,c=a+w,d=c+1;return q.which===0?Math.hypot(dtm[b]-dtm[a],dtm[c]-dtm[a])/step:Math.hypot(dtm[d]-dtm[c],dtm[d]-dtm[b])/step;}
 function appearanceAt(x,z){if(!inBounds(x,z)||lakeContains(x,z))return 0;return appearance[Math.round((z-z0)/step)*w+Math.round((x-x0)/step)];}
 function gridVertex(i){const gx=cols[i%nx],gz=rows[Math.floor(i/nx)],nativeIndex=gx+gz*w;return {x:x0+gx*step,y:dtm[nativeIndex]-h0,z:z0+gz*step,nativeIndex};}
 function faceIds(id){const q=Math.floor(id/2),i=q%(nx-1),j=Math.floor(q/(nx-1)),a=j*nx+i,b=a+1,c=a+nx,d=c+1;return id%2?[b,c,d]:[a,c,b];}
 function faceWeights(id,x,z){const [a,b,c]=faceIds(id).map(gridVertex),dx=b.x-a.x,dz=b.z-a.z,ex=c.x-a.x,ez=c.z-a.z,det=dx*ez-dz*ex,u=((x-a.x)*ez-(z-a.z)*ex)/det,v=(dx*(z-a.z)-dz*(x-a.x))/det;return [1-u-v,u,v];}
 function faceHeight(id,x,z){const weights=faceWeights(id,x,z);return faceIds(id).reduce((y,i,k)=>y+gridVertex(i).y*weights[k],0);}
 function coarseFace(x,z){if(!inBounds(x,z))return null;const gx=(x-x0)/step,gz=(z-z0)/step,i=binaryCell(cols,gx),j=binaryCell(rows,gz),u=(gx-cols[i])/(cols[i+1]-cols[i]),v=(gz-rows[j])/(rows[j+1]-rows[j]);return 2*(j*(nx-1)+i)+(u+v>1);}
 function sampleVisualTerrain(x,z){if(!inBounds(x,z)||insideInner(x,z)||lakeContains(x,z))return null;return faceHeight(coarseFace(x,z),x,z);}
 const lakeOutsideInnerPolygons=Object.freeze(clips.lakeOutsideInnerPolygons.map(p=>Object.freeze(p.map(r=>Object.freeze(r.map(v=>Object.freeze(v)))))));
 const shoreEdges=Object.freeze(clips.shoreEdges.map(({triangle,a,b})=>Object.freeze({a:Object.freeze([a[0],faceHeight(triangle,...a),a[1]]),b:Object.freeze([b[0],faceHeight(triangle,...b),b[1]]),triangle})));
 return {meta,dtm,dsm,appearance,lakeMask,clips,nx,nz,cols,rows,shoreEdges,lakeOutsideInnerPolygons,visualOnly:true,sampleTerrain,sampleDSM,sampleSurface,slopeAt,appearanceAt,lakeContains,distanceToLake,gridVertex,faceIds,faceWeights,faceHeight,coarseFace,sampleVisualTerrain,inBounds,insideInner};
}
export async function loadOuterSurveyData({innerData,fetchFn=globalThis.fetch,base=new URL('./media/outer-survey/',import.meta.url)}={}){
 async function get(n,json=false){const r=await fetchFn(new URL(n,base));if(!r.ok)throw Error('Missing optional outer survey '+n);return json?r.json():r.arrayBuffer();}
 const [meta,d,s,a,m,c]=await Promise.all([get('outer.json',true),get('dtm-f32le.bin'),get('dsm-f32le.bin'),get('appearance-u8.bin'),get('lake-mask-u8.bin'),get('outer-clips.json',true)]);
 return makeOuterSurveyData(meta,readF32(d),readF32(s),new Uint8Array(a),new Uint8Array(m),c,innerData);
}
