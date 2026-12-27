// The old wagon keeps its own shade; only the licensed SUV gets a road seat.
// Coordinates/metres below are after the source GLB's 2.59/2.97 scale & 180° yaw.
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const halfTrackFront=.845*2.59/2.97, halfTrackRear=.85*2.59/2.97;
const axleFront=-1.47*2.59/2.97, axleRear=1.5*2.59/2.97;
export const tyreSites=Object.freeze([[-halfTrackFront,axleFront],[halfTrackFront,axleFront],[-halfTrackRear,axleRear],[halfTrackRear,axleRear]].map(Object.freeze));

// All bounds/gradients are read from the actual, existing road vertex array.
// Nine side-by-side strips, four vertices each, two triangles a-c-b / b-c-d.
// Do not assume the gravel rims or the road centre have the same x on both rows.
export function makeRoadReceiver(geometry){
 const a=geometry?.attributes?.position,idx=geometry?.index?.array;
 if(!a||!idx||a.count%36!==0||idx.length!==a.count*1.5)return null;
 const rows=a.count/36,z0=a.getZ(0),step=a.getZ(2)-z0;
 if(rows<1||!(step>0)||Math.abs(a.getZ(a.count-1)-z0-step*rows)>.001)return null;
 for(const row of [0,rows-1])for(let j=0;j<9;j++){
  const i=(row*9+j)*4,k=i/4*6;
  if(idx[k]!==i||idx[k+1]!==i+2||idx[k+2]!==i+1||idx[k+3]!==i+1||idx[k+4]!==i+2||idx[k+5]!==i+3)return null;
 }
 const X=i=>a.getX(i),Y=i=>a.getY(i);
 return (x,z,out)=>{
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  const u=(z-z0)/step,row=Math.floor(u);
  if(row<0||row>=rows)return false;
  const t=u-row,i0=row*36,lo=X(i0)+(X(i0+2)-X(i0))*t,hi=X(i0+33)+(X(i0+35)-X(i0+33))*t;
  const margin=Math.min(x-lo,hi-x);if(margin<0)return false;
  for(let i=i0;i<i0+36;i+=4){
   const ax=X(i),bx=X(i+1),cx=X(i+2),dx=X(i+3),edge=bx+(dx-bx)*t;
   if(x>edge&&i!==i0+32)continue;
   const diagonal=bx+(cx-bx)*t;
   if(x<=diagonal){const b=(x-ax-(cx-ax)*t)/(bx-ax);out.height=Y(i)+(Y(i+1)-Y(i))*b+(Y(i+2)-Y(i))*t;}
   else {const c=(dx-x-(dx-bx)*(1-t))/(dx-cx);out.height=Y(i+3)+(Y(i+1)-Y(i+3))*(1-t)+(Y(i+2)-Y(i+3))*c;}
   out.margin=margin;return true;
  }return false;
 };
}

// The four tire kernels are centred on the GLB pivots; the larger, softer
// component approximates ambient occlusion beneath the chassis. Nothing is
// projected above the asphalt and there is no world-space quad or black decal.
export const shadeBodyCode=`
  float wmAxleF=abs(wmContact.y-(${axleFront})),wmAxleR=abs(wmContact.y-${axleRear});
  float wmTrack=wmAxleF<wmAxleR?${halfTrackFront}:${halfTrackRear};
  vec2 wmQ=vec2((abs(wmContact.x)-wmTrack)/.29,min(wmAxleF,wmAxleR)/.38);
  float wmPin=1.-smoothstep(.065,1.,dot(wmQ,wmQ));
  vec2 wmClear=abs(wmContact-vec2(0.,.045))-vec2(.57,1.48);
  float wmEdge=length(max(wmClear,vec2(0.)))+min(max(wmClear.x,wmClear.y),0.)-.21;
  float wmBelly=.60*(1.-smoothstep(-.18,.49,wmEdge));
  wmShade=mix(wmShade,1.-(1.-wmBelly)*(1.-.64*wmPin),wmTyreSeatWeight);
`;
export function licensedCoverage(x,z){
 const f=Math.abs(z-axleFront),r=Math.abs(z-axleRear),q=(Math.abs(x)-(f<r?halfTrackFront:halfTrackRear))/.29,s=Math.min(f,r)/.38;
 const pin=1-smooth(.065,1,q*q+s*s),a=Math.abs(x)-.57,b=Math.abs(z-.045)-1.48;
 const edge=Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-.21;
 return 1-(1-.60*(1-smooth(-.18,.49,edge)))*(1-.64*pin);
}
export function makeRoadTyreSeat(geometry){
 const sample=makeRoadReceiver(geometry);if(!sample)return null;
 const weight={value:0},q={height:0,margin:0},heights=new Float64Array(4);
 let lastX,lastZ,lastYaw,result=null,lastWeight=0;
 return {weight,
 fit(x,z,yaw,eligible,fitHeroFooting,originalSupport){
  if(!eligible){weight.value=0;return null;}
  if(x===lastX&&z===lastZ&&yaw===lastYaw){weight.value=lastWeight;return result;}
  lastX=x;lastZ=z;lastYaw=yaw;weight.value=lastWeight=0;result=null;
  const c=Math.cos(yaw),s=Math.sin(yaw);let minMargin=Infinity;
  for(let j=0;j<4;j++){
   const [a,b]=tyreSites[j];if(!sample(x+c*a-s*b,z+s*a+c*b,q))return null;
   minMargin=Math.min(minMargin,q.margin);heights[j]=q.height;
  }
  // Fade back to the existing footing before the porous gravel skirt. A rigid
  // four-wheel fit is appropriate on pavement, not where one wheel is off it.
  const fade=smooth(.45,1.05,minMargin);if(!fade)return null;
  let i=0;result=fitHeroFooting(x,z,yaw,(X,Z)=>{
   const y=heights[i++];if(fade===1)return y;
   const old=originalSupport(X,Z);return old+(y-old)*fade;
  });
  weight.value=lastWeight=result?fade:0;return result;
 },
 apply(shader){
  const anchor='outgoingLight*=1.-wmShade;';if(!shader.fragmentShader.includes(anchor))return;
  shader.uniforms.wmTyreSeatWeight=weight;
  shader.fragmentShader='uniform float wmTyreSeatWeight;\n'+shader.fragmentShader.replace(anchor,
    'if(wmTyreSeatWeight>0.){'+shadeBodyCode+'}\n'+anchor);
 }};
}
