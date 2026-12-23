// Small broken limestone shelves and angular scree, arranged in bed-like
// patches on the pass flanks and descent. Geometry is scenery, not road.
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,LAKE_WALK_Z,smooth,fb} from './world.mjs';
import {seatBroadRock,rockClearance} from './stone.mjs';
const shelves=[
 [-1,606,33,20,17,6],[-1,566,44,20,15,5],[1,594,46,14,16,4],
 [-1,462,57,22,18,5],[-1,354,34,14,15,5],[1,349,25,13,16,5],
 [-1,232,58,18,21,4],[-1,-172,61,15,18,4],[-1,-317,48,18,18,4],
];
const rngSeed=603092;
export function limestonePlanting(ground,trees=[],rocks=[]){
 const r=seedRand(rngSeed),out=[],bins=new Map(),unit=10;
 function put(x,z,R){const k=Math.floor(x/unit)+':'+Math.floor(z/unit);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,R]);}
 function clear(x,z,R){const i=Math.floor(x/unit),j=Math.floor(z/unit);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const [X,Z,Q] of bins.get((i+a)+':'+(j+b))??[])if(Math.hypot(X-x,Z-z)<R+Q)return false;
  return true;
 }
 for(const [x,,z,w] of trees)put(x,z,Math.max(1.2,w*.17));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(1.1,w*.95));
 function accept(x,z,w,h,a,tint,kind){
  const y=ground(x,z),slope=Math.hypot(ground(x+2,z)-y,ground(x,z+2)-y)/2;
  const d=x-roadX(z);
  if(!Number.isFinite(y+slope)||y<WATER+2.4||slope>.7||Math.abs(d)<10+w*1.35||d>0&&(z>525||Math.abs(z-LAKE_WALK_Z)<50))return false;
  if(!clear(x,z,w*.87)||!rockClearance(x,z,w))return false;
  put(x,z,w*.81);out.push([x,y,z,w,a,h,tint,kind]);return true;
 }
 for(const [side,zc,d,wx,wz,max] of shelves){
  let n=0;
  for(let k=0;k<max*30&&n<max;k++){
   const a=r()*Math.PI*2,t=Math.sqrt(r()),z=zc+Math.sin(a)*t*wz,dx=d+Math.cos(a)*t*wx;
   const x=roadX(z)+side*dx,w=1.75+3.1*r()**.87,h=w*(.48+.30*r()),turn=.4+(r()-.5)*1.5;
   if(!accept(x,z,w,h,turn,.87+.24*r(),n%2))continue;
   n++;
   // Pieces follow the downslope side of the ledge, well clear of the route.
   const y=ground(x,z),gx=ground(x+2,z)-y,gz=ground(x,z+2)-y,len=Math.hypot(gx,gz);
   for(let i=0;i<6;i++){
    const angle=len>.035?Math.atan2(-gz,-gx)+(r()-.5)*2.7:r()*Math.PI*2;
    const distance=w*(.96+.72*r())+1.1*r(),X=x+Math.cos(angle)*distance,Z=z+Math.sin(angle)*distance;
    const size=.38+1.65*r()**1.5;
    accept(X,Z,size,size*(.35+.48*r()),turn+(r()-.5)*1.4,.84+.28*r(),2);
   }
  }
 }
 return out;
}
// Uneven tilted beds with a deeply buried heel. No repeat-spherical boulders.
export function ledgeGeometry(seed=906,kind=0){
 const r=seedRand(seed+kind*391),P=[],C=[],UV=[];
 const profile=kind===0?[[-.75,.85],[-.08,1.02],[.13,1.00],[.20,.87],[.44,.90],[.76,.76]]
  :kind===1?[[-.72,.77],[-.08,1.02],[.20,.94],[.29,.86],[.58,.73],[.89,.52]]
  :[[-.64,.83],[-.09,1.01],[.15,.98],[.36,.83],[.69,.62]];
 const base=[[-.96,-.22],[-.53,-.60],[.36,-.69],[.96,-.34],[.84,.31],[.32,.59],[-.55,.51],[-1.03,.18]];
 const offsets=base.map(()=>[(r()-.5)*.15,(r()-.5)*.15]);
 const rings=profile.map(([y,w],j)=>base.map(([x,z],i)=>{
  const [u,v]=offsets[i],width=w*(.94+.12*r()),s=(kind===1?.72:kind===2?.87:1);
  return new T.Vector3((x+u)*width+j*.016,y+(kind===0?.24:-.14)*x+.09*z+(r()-.5)*.12,(z+v)*width*s-j*.009);
 }));
 const light=new T.Color(0xc5c0ad),faceTone=new T.Color(0xa9a79b),seam=new T.Color(0x74766e),heel=new T.Color(0x777d68);
 const e=new T.Vector3(),n=new T.Vector3();
 function emit(A,B,D,tone){
  n.subVectors(B,A).cross(e.subVectors(D,A)).normalize();
  const [x,y,z]=[Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)];
  for(const p of [A,B,D]){
   P.push(...p);C.push(tone.r,tone.g,tone.b);
   if(y>=x&&y>=z)UV.push(p.x*1.55,p.z*1.55);
   else if(x>=z)UV.push(p.z*1.55,p.y*1.55);
   else UV.push(p.x*1.55,p.y*1.55);
  }
 }
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<8;i++){
  const k=(i+1)%8,[a,b,c,d]=[rings[j][i],rings[j+1][i],rings[j][k],rings[j+1][k]];
  const tone=(j===0?heel:j===2?seam:faceTone).clone().multiplyScalar(.90+.19*r());
  emit(a,b,c,tone);emit(b,d,c,tone.clone().multiplyScalar(.93+.12*r()));
 }
 const top=rings.at(-1),bottom=rings[0];
 for(let i=1;i<7;i++){emit(top[0],top[i+1],top[i],light);emit(bottom[0],bottom[i],bottom[i+1],heel);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
// Blend a low, irregular skirt of crushed stone around each genuine ledge,
// biased downhill. The mask uses exact planted geometry and drawn terrain.
export function screeField(ground,plants,size=384){
 if(!plants.length)return null;
 const big=plants.filter(p=>p[7]<2);
 if(!big.length)return null;
 const left=Math.floor(Math.min(...big.map(t=>t[0]-2.7*t[3])))-4,right=Math.ceil(Math.max(...big.map(t=>t[0]+2.7*t[3])))+4;
 const bottom=Math.floor(Math.min(...big.map(t=>t[2]-2.7*t[3])))-4,top=Math.ceil(Math.max(...big.map(t=>t[2]+2.7*t[3])))+4;
 const bounds=[left,bottom,right-left,top-bottom],dx=bounds[2]/size,dz=bounds[3]/size,mask=new Uint8Array(size*size);
 for(const [x,y,z,w] of big){
  const gx=ground(x+2,z)-y,gz=ground(x,z+2)-y,l=Math.hypot(gx,gz),a=l>.03?gx/l:0,b=l>.03?gz/l:1;
  const cx=x-a*w*.42,cz=z-b*w*.42,r=w*1.83+1.1;
  const loX=Math.max(0,Math.floor((cx-r-left)/dx)),hiX=Math.min(size-1,Math.floor((cx+r-left)/dx)),loZ=Math.max(0,Math.floor((cz-r-bottom)/dz)),hiZ=Math.min(size-1,Math.floor((cz+r-bottom)/dz));
  for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
   const px=left+(i+.5)*dx,pz=bottom+(j+.5)*dz,py=ground(px,pz),d=Math.abs(px-roadX(pz));
   if(!Number.isFinite(py)||d<10||py<WATER+1.8)continue;
   const n=fb(px*.31+9,pz*.29),q=Math.hypot(px-cx,pz-cz)/(r*(.75+.36*n));
   const strength=(1-smooth(.28,1,q))*(.52+.45*n)*smooth(10,14,d);
   mask[j*size+i]=Math.max(mask[j*size+i],Math.round(strength*255));
  }
 }
 return {bounds,size,mask};
}
function installScree(material,rockMap,field){
 if(!field||!material)return;
 const mask=new T.DataTexture(field.mask,field.size,field.size,T.RedFormat,T.UnsignedByteType);
 mask.minFilter=mask.magFilter=T.LinearFilter;mask.generateMipmaps=false;mask.needsUpdate=true;
 const bounds=new T.Vector4(...field.bounds),prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmLedgeMask={value:mask};shader.uniforms.wmLedgeRock={value:rockMap};shader.uniforms.wmLedgeBounds={value:bounds};
  shader.vertexShader='varying vec2 vLedgeXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLedgeXZ=position.xz;');
  shader.fragmentShader='varying vec2 vLedgeXZ;\nuniform sampler2D wmLedgeMask;\nuniform sampler2D wmLedgeRock;\nuniform vec4 wmLedgeBounds;\n'+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   vec2 ledgeUV=(vLedgeXZ-wmLedgeBounds.xy)/wmLedgeBounds.zw;
   if(all(greaterThan(ledgeUV,vec2(0.)))&&all(lessThan(ledgeUV,vec2(1.)))){
    float stoneDust=texture2D(wmLedgeMask,ledgeUV).r;
    if(stoneDust>.001){
     vec3 grain=texture2D(wmLedgeRock,vLedgeXZ/2.8).rgb;
     float ratio=clamp(dot(grain,vec3(.24,.65,.11))/.147,.48,1.55);
     vec3 gravelTone=vec3(.196,.191,.155)*ratio;
     diffuseColor.rgb=mix(diffuseColor.rgb,gravelTone,stoneDust*.85);
    }
   }`);
 };
 material.customProgramCacheKey=()=>key+':scree-ledge-v1';material.needsUpdate=true;
}
export function createLimestoneLedges(scene,ground,trees,rocks,material,addInst,groundMaterial){
 const plants=limestonePlanting(ground,trees,rocks),meshes=[];
 // The existing mossy-rock scan provides actual fine texture and normals,
 // not a second dark albedo. Normalize its luminance for exposed limestone.
 const limestoneMaterial=material.clone();limestoneMaterial.color.set(0xe8e5d9);
 limestoneMaterial.normalScale.set(.43,.43);
 limestoneMaterial.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #ifdef USE_MAP
    vec4 rockTex=texture2D(map,vMapUv);
    float rockLuma=clamp(dot(rockTex.rgb,vec3(.24,.65,.11))/.147,.49,1.47);
    diffuseColor.rgb*=rockLuma*vec3(.80,.80,.77);
   #endif
  `);
 };
 limestoneMaterial.customProgramCacheKey=()=>'limestone-ledge-photo-v1';
 for(let k=0;k<3;k++){
  const geo=ledgeGeometry(906,k),group=plants.filter(p=>p[7]===k).map(p=>{
   const seated=[...p];seated[1]=seatBroadRock(p,geo.attributes.position.array,ground);return seated;
  });
  if(group.length){const m=addInst(scene,geo,limestoneMaterial,group,0xffffff);if(m){m.name='Broken limestone shelves '+k;meshes.push(m);}}
 }
 if(material.map&&plants.length)installScree(groundMaterial,material.map,screeField(ground,plants));
 return {count:plants.length,large:plants.filter(p=>p[7]<2).length};
}
