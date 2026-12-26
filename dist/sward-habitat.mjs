// Pure CPU preparation; no WebGL, image decoding or survey fetching.
import {roadX,seedRand,smooth,fb,WATER} from './world-core.mjs';
const sat=v=>Math.min(1,Math.max(0,v)),mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
export const sourceSize=[470,360],swardBounds=[-720,480,475,365];
export function channel(im,u,v,ch=0){
 const {width:w,height:h,data}=im,X=sat(u)*(w-1),Y=sat(v)*(h-1),i=Math.floor(X),j=Math.floor(Y),x=X-i,y=Y-j,k=im.stride??4;
 const ii=Math.min(w-1,i+1),jj=Math.min(h-1,j+1),a=j*w,b=jj*w;
 return mix(mix(data[k*(a+i)+ch],data[k*(a+ii)+ch],x),mix(data[k*(b+i)+ch],data[k*(b+ii)+ch],x),y)/255;
}
export function deriveSward(field,survey){
 if(survey.width!==470||survey.height!==360||survey.data.length!==470*360*4)throw Error('Incomplete alpine habitat field');
 const pre={width:field.width,height:field.height,data:field.rgba},w=470,h=360,data=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=4*(j*w+i),u=(i+.5)/w,v=(j+.5)/h,legacy=channel(pre,u,v),crown=channel(pre,u,v,3);
  // Keep the previous verge, lake and highway cutouts exactly; only upgrade
  // the mapped meadow within the existing east district.
  data[k]=Math.round(255*legacy);
  const turf=survey.data[k+1]/255,bed=survey.data[k]/255,straw=survey.data[k+2]/255;
  const g=channel(pre,u,v,1),min=channel(pre,u,v,2);
  data[k+1]=Math.round(255*sat((.17+.53*turf+.20*g-.22*straw+.13*(1-bed))*(1-.53*crown)));
  data[k+2]=Math.round(255*sat(.89*bed+min*.34));data[k+3]=Math.round(255*crown);
 }
 return {width:w,height:h,data,bounds:field.bounds};
}
export function planSward(field,ground,roots=[],stones=[]){
 const r=seedRand(188907),rows=[],rocks=[],grid=new Map();
 const put=(x,z,rad)=>{const k=Math.floor(x/8)+':'+Math.floor(z/8);if(!grid.has(k))grid.set(k,[]);grid.get(k).push([x,z,rad]);};
 const clear=(x,z,rad)=>{const i=Math.floor(x/8),j=Math.floor(z/8);for(let y=-2;y<=2;y++)for(let a=-2;a<=2;a++)for(const [X,Z,R]of grid.get((i+a)+':'+(j+y))??[])if(Math.hypot(x-X,z-Z)<rad+R)return false;return true;};
 for(const [x,,z,w]of roots)if(z>475&&z<845&&x>-745&&x< -200)put(x,z,Math.max(.2,w*.10));
 for(const [x,,z,w]of stones)if(z>475&&z<845&&x>-745&&x< -200)put(x,z,Math.max(.15,w*.90));
 const [left,top,dx,dz]=field.bounds,at=(x,z,ch)=>channel(field,(x-left)/dx,(z-top)/dz,ch);
 function sample(x,z){
  const d=x-roadX(z),y=ground(x,z);if(d<9.5||d>233||z<505||z>803||!Number.isFinite(y)||y<WATER+3)return null;
  const zone=at(x,z,0);if(zone<.085)return null;
  return [y,at(x,z,1),at(x,z,2),at(x,z,3),zone];
 }
 // Small broken limestone/litter runs use actual class boundaries, not
 // adjacent random points. Their contact elevations use the original mesh.
 for(let n=0;n<850&&rocks.length<48;n++){
  const z=535+245*r(),x=roadX(z)+12+156*r()**1.75,p=sample(x,z);
  if(!p||p[2]<.29||r()>p[2]*1.2||!clear(x,z,.85))continue;
  const theta=r()*TAU,pieces=2+Math.floor(r()*6);
  for(let k=0;k<pieces&&rocks.length<48;k++){
   const dx=(r()-.5)*5.7,dz=(r()-.5)*3.5,X=x+dx,Z=z+dz,s=sample(X,Z),w=k===0?.72+1.55*r():.16+.64*r()**1.8;
   if(!s||s[2]<.23||X-roadX(Z)<10+w||!clear(X,Z,w*1.02))continue;
   const sy=w*(k?.32+.19*r():.28+.31*r());put(X,Z,w);
   rocks.push([X,s[0]-.04,Z,w,theta+(r()-.5)*.7,sy,.77+.27*r()]);
  }
 }
 // Principal clusters form a broken line of weathered erratics in front of
 // the firs, with alternating turf gaps. Within each window, locate the
 // closest genuinely stony area in the mapped fluvial/grass mosaic.
 for(const [offset,zc,w0] of [[16,615,1.38],[29,625,2.25],[34,644,2.65],[52,656,1.95],[59,603,2.13],[17,583,1.65],[33,565,2.22],[104,688,2.5],[95,575,1.65],[23,676,1.62]]){
  let best=null,score=-1;for(let j=0;j<65;j++){const Z=zc+(r()-.5)*12,X=roadX(Z)+offset+(r()-.5)*12,s=sample(X,Z);if(!s||X-roadX(Z)<10+w0||!clear(X,Z,w0*1.2))continue;const v=s[2]+.2*r();if(v>score){score=v;best=[X,Z];}}
  if(!best)continue;const [X,Z]=best,rot=r()*TAU;
  for(let j=0;j<9;j++){const a=rot+(r()-.5)*4.8,len=j?1+w0*(1+r()*2):0,x=X+len*Math.cos(a),z=Z+len*Math.sin(a),p=sample(x,z),w=j?w0*(.2+.56*r()**1.5):w0;
   if(!p||x-roadX(z)<10+w||!clear(x,z,w*.90))continue;put(x,z,w*.91);rocks.push([x,p[0]-.025,z,w,rot+r()*1.53,w*(.83+.36*r()),.83+.23*r(),j===0?'large':'small']);}
 }
 // Thousands of roots are confined chiefly to swales within walking
 // distance of the pass. Outer hillside stays a continuous measured sward
 // instead of a distant field of shimmering grass cards.
 const attempts=[[9.9,36,553,724,13000],[36,88,540,751,8500],[88,183,526,772,4200]];
 for(let b=0;b<attempts.length;b++){const [a,A,z0,z1,count]=attempts[b];let accepted=0,cap=[1980,860,220][b];
  for(let j=0;j<count&&accepted<cap;j++){
   const z=mix(z0,z1,r()),x=roadX(z)+mix(a,A,r()),p=sample(x,z);if(!p)continue;
   const [y,turf,bed,crown,zone]=p,swale=fb(x*.096+14,z*.065+31),mottle=fb(x*.21-9,z*.22+17);
   const cover=smooth(.26,.62,.65*swale+.35*mottle)*(.30+.96*turf)*(1-.91*bed)*(.52+.48*zone);
   if(r()>cover||swale<.43||!clear(x,z,.23))continue;
   const chooser=r(),kind=chooser<.08+.27*crown?'broad':chooser<.22+.13*turf?'heath':'sedge';
   // Width and height independent: low sedge mats and visible flowering
   // forb/leaf clusters rather than one over-scaled blade model.
   const w=kind==='sedge'?3.0+r()*4.0:kind==='broad'?1.45+r()*2.4:1.8+r()*2.5;
   const h=kind==='sedge'?2.1+3.7*r():kind==='broad'?1.18+.94*r():1.0+1.25*r();
   rows.push([x,y-.015,z,w,r()*TAU,h,.78+.27*r(),kind,sat(.31+.49*(1-turf)+.25*r()-.18*crown)]);accepted++;
  }
 }
 return {rows,rocks};
}
export function packLayers(field,scans,stones){
 const w=512,layer=w*w*4,bytes=new Uint8Array(layer*5);
 // Reconstruct at a common extent with the same metre coordinate convention.
 const [ox,oz,sx,sz]=field.bounds;for(let j=0;j<w;j++)for(let i=0;i<w;i++)for(let c=0;c<4;c++)bytes[4*(j*w+i)+c]=Math.round(channel(field,(i+.5)/w,(j+.5)/w,c)*255);
 for(const [x,,z,r]of stones){const ix=(x-ox)*w/sx-.5,iz=(z-oz)*w/sz-.5,range=(1.65*r+1)*w/Math.min(sx,sz);
  for(let j=Math.max(0,Math.floor(iz-range));j<=Math.min(w-1,Math.ceil(iz+range));j++)for(let i=Math.max(0,Math.floor(ix-range));i<=Math.min(w-1,Math.ceil(ix+range));i++){
   const dist=Math.hypot((i-ix)*sx/w,(j-iz)*sz/w),t=1-smooth(.32*r,1.43*r+.65,dist),k=4*(j*w+i);
   bytes[k+2]=Math.max(bytes[k+2],Math.round(151*t));bytes[k+3]=Math.max(bytes[k+3],Math.round(110*(1-smooth(.23*r,1.1*r,dist))));
  }}
 bytes.set(scans.data,layer);return bytes;
}
