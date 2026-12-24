// Photo-coloured dry ground and camera-local understory beneath the new
// western stands. Reuses the CC0 Forest Ground 04 and Leafy Grass maps.
import * as T from './vendor/three.module.min.js';
import {smooth,fb,seedRand,WATER,roadX} from './world.mjs';
import {westernZone} from './western-woodland.mjs';
import {passGrassGeometry} from './pass-biome.mjs';
import {carpetObstacles} from './meadow-carpet.mjs';
import {fernGeometry} from './north-verge.mjs';

export function forestFloorField(ground,field){
 const {width:W,height:H,bounds,rgba}=field,[xmin,zmin,w,h]=bounds,data=rgba.slice();
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=xmin+(i+.5)*w/W,z=zmin+(j+.5)*h/H,y=ground(x,z),k=(j*W+i)*4;
  const slope=Math.hypot(ground(x+5,z)-ground(x-5,z),ground(x,z+5)-ground(x,z-5))/10;
  const canopy=data[k+1]/255,zone=westernZone(x,z)*smooth(WATER+4,WATER+11,y)*(1-smooth(.93,1.46,slope));
  // Restoring texture under established crowns also covers the narrow
  // clearings between them, without coating the rocky exposed crests.
  const floor=zone*Math.max(data[k]/255,.62*canopy,.45);
  const moss=(.27+.69*smooth(.25,.70,fb(x/18+9,z/21-3)))*(1-.44*canopy)*(1-smooth(.43,1.05,slope));
  data[k]=Math.round(255*floor);data[k+2]=Math.round(255*moss);
 }
 const coverAt=(x,z)=>{
  const u=(x-xmin)/w*W-.5,v=(z-zmin)/h*H-.5;
  if(u<0||v<0||u>=W-1||v>=H-1)return [0,0,0];
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  return [0,1,2].map(c=>((1-a)*((1-b)*data[(j*W+i)*4+c]+b*data[((j+1)*W+i)*4+c])+a*((1-b)*data[(j*W+i+1)*4+c]+b*data[((j+1)*W+i+1)*4+c]))/255);
 };
 return {width:W,height:H,bounds,rgba:data,coverAt};
}
export function installWestForestFloor(material,field,{meadow=true}={}){
 const tex=new T.DataTexture(field.rgba,field.width,field.height,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmWestFloor={value:tex};
  shader.uniforms.wmWestFloorBounds={value:new T.Vector4(...field.bounds)};
  shader.vertexShader='varying vec2 vWestFloorXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWestFloorXZ=position.xz;');
  shader.fragmentShader='uniform sampler2D wmWestFloor;\nuniform vec4 wmWestFloorBounds;\nvarying vec2 vWestFloorXZ;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   float westMask=0.;vec2 westDetail=vec2(0.);
   vec2 westUV=(vWestFloorXZ-wmWestFloorBounds.xy)/wmWestFloorBounds.zw;
   if(all(greaterThan(westUV,vec2(0.)))&&all(lessThan(westUV,vec2(1.)))){
    vec3 west=texture2D(wmWestFloor,westUV).rgb;
    westMask=west.r;
    if(westMask>.001){
     vec2 p=vWestFloorXZ;
     float micro=.5+.24*sin(p.x*.23+p.y*.41)+.26*sin(p.x*.63-p.y*.31);
     vec3 duff=vec3(.085,.064,.035),turf=vec3(.105,.125,.043);
     #ifdef USE_MAP
      duff=texture2D(map,p/2.15).rgb*vec3(.88,.80,.63);
      ${meadow?'if(wmMeadowReady>.1)turf=texture2D(wmMeadowColor,p/2.0).rgb*vec3(.68,.81,.49);':''}
     #endif
     float grass=clamp(west.b*(.75+.49*micro),0.,.92);
     vec3 groundTone=mix(duff,turf,grass)*mix(1.,.64,west.g);
     diffuseColor.rgb=mix(diffuseColor.rgb,groundTone,westMask);
     roughnessFactor=mix(roughnessFactor,.995,westMask);
     #ifdef USE_NORMALMAP
      vec3 detailN=texture2D(normalMap,p/2.15).xyz*2.-1.;
      ${meadow?'vec3 turfN=texture2D(wmMeadowNormal,p/2.).xyz*2.-1.;detailN=mix(detailN,turfN,grass);':''}
      westDetail=detailN.xy*.62;
     #endif
    }
   }
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(westMask>.001)normal=normalize(normal+westMask*mat3(viewMatrix)*vec3(westDetail.x,0.,-westDetail.y));
   #include <clearcoat_normal_fragment_begin>
  `).replace('#include <opaque_fragment>',`
   if(westMask>.001)outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*westMask*.92;
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>key+':west-photographic-floor-v1';material.needsUpdate=true;
}
export const westGrassLimits=Object.freeze({near:4300,far:2500,ferns:160});
export function createWestFloorGrass(scene,ground,field,trees,rocks){
 const [xmin,zmin,w,h]=field.bounds,obstacles=carpetObstacles(rocks,trees),tile=8,cache=new Map();
 function make(far,fern=false){
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
  material.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
     float wmWestDistance=length(cameraPosition.xz-(modelMatrix*instanceMatrix[3]).xz);
     transformed*=${far?'smoothstep(17.,22.,wmWestDistance)*(1.-smoothstep(39.,46.,wmWestDistance))':fern?'1.-smoothstep(15.,20.,wmWestDistance)':'1.-smoothstep(17.,22.,wmWestDistance)'};
    #endif`);
  };
  material.customProgramCacheKey=()=>':west-understory:'+Number(far)+':'+Number(fern);
  const mesh=new T.InstancedMesh(fern?fernGeometry():passGrassGeometry(far?42911:42910,far),material,fern?westGrassLimits.ferns:far?westGrassLimits.far:westGrassLimits.near);
  mesh.name='Western forest understory '+(fern?'fern':far?'far':'near');mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  return mesh;
 }
 const near=make(false),far=make(true),ferns=make(false,true),p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),m=new T.Matrix4(),color=new T.Color();
 function plants(tx,tz,coarse){
  const key=tx+':'+tz+':'+Number(coarse);if(cache.has(key))return cache.get(key);
  const n=coarse?12:24,out=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const gx=tx*n+i,gz=tz*n+j,r=seedRand((Math.imul(gx,73856093)^Math.imul(gz,19349663)^(coarse?76238:23451))>>>0);
   const x=(gx+.12+.76*r())*tile/n,z=(gz+.12+.76*r())*tile/n;
   const [floor,canopy,moss]=field.coverAt(x,z);
   if(floor<.16||Math.abs(x-roadX(z))<165)continue;
   const y=ground(x,z),sl=Math.hypot(ground(x+.8,z)-y,ground(x,z+.8)-y)/.8;
   if(!Number.isFinite(y)||y<WATER+4||sl>1.12)continue;
   const patch=smooth(.22,.68,fb(x*.24+17,z*.28-5));
   const probability=floor*(.45+.55*patch)*(.48+.52*moss)*(1-.44*canopy)*(1-smooth(.80,1.12,sl));
   if(r()>probability||!obstacles(x,z))continue;
   const fern=!coarse&&canopy>.30&&sl<.82&&r()<.053+.034*moss;
   const W=(coarse?1.42:fern?1.13:1.18)*(.76+.55*r()),R=r()*Math.PI*2,H=(coarse?1.22:fern?.92:1.04)*(.65+.68*r()),t=.73+.28*r();
   out.push([x,y-.026,z,W,R,H,t,fern]);
  }
  cache.set(key,out);return out;
 }
 function fill(mesh,coarse,x,z,fern=false){
  const radius=coarse?46:fern?20:22,limit=coarse?westGrassLimits.far:fern?westGrassLimits.ferns:westGrassLimits.near,out=[];
  for(let iz=Math.floor((z-radius)/tile);iz<=Math.floor((z+radius)/tile);iz++)for(let ix=Math.floor((x-radius)/tile);ix<=Math.floor((x+radius)/tile);ix++)for(const a of plants(ix,iz,coarse)){
   const d=Math.hypot(a[0]-x,a[2]-z);if(d<radius&&(!coarse||d>17)&&Boolean(a[7])===fern)out.push([d,a]);
  }
  if(out.length>limit)out.sort((a,b)=>a[0]-b[0]);
  mesh.count=Math.min(limit,out.length);mesh.visible=mesh.count>0;
  for(let i=0;i<mesh.count;i++){const [X,Y,Z,W,R,H,t]=out[i][1];mesh.setMatrixAt(i,m.compose(p.set(X,Y,Z),q.setFromAxisAngle(up,R),s.set(W,H,W)));mesh.setColorAt(i,color.setRGB(t,t,t*.94));}
  mesh.boundingSphere.center.set(x,ground(x,z),z);mesh.boundingSphere.radius=radius*2.2;
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 let lx=Infinity,lz=Infinity;
 return {materials:[near.material,far.material,ferns.material],get near(){return near.count},get far(){return far.count},get ferns(){return ferns.count},update(x,z){
  if(Math.hypot(x-lx,z-lz)<3.1)return;lx=x;lz=z;
  if(x<xmin-46||x>xmin+w+46||z<zmin-46||z>zmin+h+46||Math.abs(x-roadX(z))<115){near.count=far.count=ferns.count=0;near.visible=far.visible=ferns.visible=false;cache.clear();return;}
  fill(near,false,x,z);fill(far,true,x,z);fill(ferns,false,x,z,true);
  for(const key of cache.keys()){const [tx,tz]=key.split(':').map(Number);if(Math.abs((tx+.5)*tile-x)>66||Math.abs((tz+.5)*tile-z)>66)cache.delete(key);}
 }};
}
