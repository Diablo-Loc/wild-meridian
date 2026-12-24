// Continuous forest belts on the far-shore foothills below the exposed
// dolomite headwall. Use the rendered ground (not an independent terrain).
import * as T from './vendor/three.module.min.js';
import {WATER,fb,smooth,seedRand} from './world.mjs';
import {createWestStands} from './western-woodland.mjs';
export const eastBounds=Object.freeze([260,-1740,1460,2520]);
export const eastTreeline=(x,z)=>273+53*(fb(x/145+2,z/175-9)-.5)+19*Math.sin(z/189+x/194);
export function eastWoodlandCover(x,y,z,slope=0){
 const zone=smooth(260,470,x)*(1-smooth(1430,1720,x))*smooth(-1740,-1540,z)*(1-smooth(580,780,z));
 if(!zone||y<WATER+4)return 0;
 const treeline=eastTreeline(x,z);
 // Preserve steep rock faces, open avalanche gullies, and the shoreline.
 const patch=fb(x/91-3,z/95+7),gully=fb(x/40+19,z/47-5);
 return zone*smooth(WATER+4,WATER+14,y)*(1-smooth(treeline-48,treeline+14,y))*
  (1-smooth(.85,1.48,slope))*smooth(.12,.43,patch)*(.58+.42*smooth(.18,.69,gully));
}
export function eastPlanting(ground,trees=[],rocks=[]){
 const unit=12,random=seedRand(604132),bins=new Map(),out=[];
 const key=(x,z)=>Math.floor(x/unit)+':'+Math.floor(z/unit);
 const put=(x,z,r)=>{const k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,r]);};
 for(const [x,,z,w] of trees)put(x,z,Math.max(2,w*.17));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(1.2,w*.86));
 const clear=(x,z,r)=>{
  const i=Math.floor(x/unit),j=Math.floor(z/unit);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)
   for(const [X,Z,R] of bins.get((i+a)+':'+(j+b))??[])
    if(Math.hypot(X-x,Z-z)<R+r)return false;
  return true;
 };
 const [xmin,zmin,w,d]=eastBounds;
 for(let z0=zmin;z0<zmin+d;z0+=9.5)for(let x0=xmin;x0<xmin+w;x0+=9.5){
  const x=x0+9.5*random(),z=z0+9.5*random(),y=ground(x,z);
  const slope=Math.hypot(ground(x+5,z)-ground(x-5,z),ground(x,z+5)-ground(x,z-5))/10;
  const cover=eastWoodlandCover(x,y,z,slope);
  if(cover<.12||random()>.95*cover**.65)continue;
  const s=Math.hypot(ground(x+2,z)-ground(x-2,z),ground(x,z+2)-ground(x,z-2))/4;
  if(s>1.48)continue;
  const upper=smooth(eastTreeline(x,z)-80,eastTreeline(x,z)+10,y);
  const h=(12+15*random()**.67)*(1-.45*upper),width=h*(1.18+.27*random());
  const r=Math.max(2.4,width*.143);
  if(!clear(x,z,r))continue;
  put(x,z,r);out.push([x,y-.035,z,width,random()*Math.PI*2,h,.82+.24*random()]);
 }
 return out;
}
// Field follows actual crown density; apply a photo-derived floor tint only
// around standing trees without overwriting limestone seams or the lake.
export function eastCanopyField(ground,trees){
 const [xmin,zmin,w,d]=eastBounds,W=244,H=420,data=new Float32Array(W*H),dx=w/W,dz=d/H;
 for(const [x,,z,width] of trees){
  if(x<xmin-35||x>xmin+w+35||z<zmin-35||z>zmin+d+35)continue;
  const R=Math.max(7,width*.63);
  const i0=Math.max(0,Math.floor((x-R-xmin)/dx)),i1=Math.min(W-1,Math.ceil((x+R-xmin)/dx));
  const j0=Math.max(0,Math.floor((z-R-zmin)/dz)),j1=Math.min(H-1,Math.ceil((z+R-zmin)/dz));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const v=1-smooth(.2,1,Math.hypot(x-xmin-(i+.5)*dx,z-zmin-(j+.5)*dz)/R);
   data[j*W+i]=1-(1-data[j*W+i])*(1-.88*v);
  }
 }
 const rgba=new Uint8Array(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=xmin+(i+.5)*dx,z=zmin+(j+.5)*dz,y=ground(x,z);
  const s=Math.hypot(ground(x+5,z)-ground(x-5,z),ground(x,z+5)-ground(x,z-5))/10;
  const habitat=eastWoodlandCover(x,y,z,s),canopy=data[j*W+i];
  rgba.set([Math.round(255*habitat*Math.max(.0,canopy)),Math.round(255*canopy),0,255],4*(j*W+i));
 }
 return {bounds:eastBounds,width:W,height:H,rgba};
}
export function installEastForestFloor(material,field){
 const tex=new T.DataTexture(field.rgba,field.width,field.height,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmEastCanopy={value:tex};shader.uniforms.wmEastBounds={value:new T.Vector4(...field.bounds)};
  shader.vertexShader='varying vec2 vEastXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vEastXZ=position.xz;');
  shader.fragmentShader='uniform sampler2D wmEastCanopy;\nuniform vec4 wmEastBounds;\nvarying vec2 vEastXZ;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   vec2 eastUV=(vEastXZ-wmEastBounds.xy)/wmEastBounds.zw;
   if(all(greaterThan(eastUV,vec2(0.)))&&all(lessThan(eastUV,vec2(1.)))){
    vec2 east=texture2D(wmEastCanopy,eastUV).rg;
    if(east.r>.001){
     vec3 soil=vec3(.06,.085,.035);
     #ifdef USE_MAP
       soil=texture2D(map,vEastXZ/3.3).rgb*vec3(.64,.81,.51);
     #endif
     diffuseColor.rgb=mix(diffuseColor.rgb,soil*mix(1.,.51,east.g),east.r*.90);
     roughnessFactor=mix(roughnessFactor,.99,east.r);
    }
   }
  `);
 };
 material.customProgramCacheKey=()=>key+':eastern-forest-floor-v1';material.needsUpdate=true;
}
export const createEastStands=(scene,trees,options)=>createWestStands(scene,trees,{...options,label:'Eastern'});
