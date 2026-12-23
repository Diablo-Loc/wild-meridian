import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,smooth,fb} from './world.mjs';
import {tuftGeometry} from './understory.mjs';
import {fernGeometry} from './north-verge.mjs';

// A compact, world-fixed forest floor (no terrain elevation change). The
// mask is generated from the real placed crowns, not a painted ellipse.
export const floorWidth=384,floorHeight=256;
const radius=t=>Math.max(2.1,t[3]*.44+2.75);
export function passFloorMap(ground,trees){
 if(!trees.length)return null;
 const left=Math.floor(Math.min(...trees.map(t=>t[0]-radius(t)))-8);
 const right=Math.ceil(Math.max(...trees.map(t=>t[0]+radius(t)))+8);
 const south=Math.floor(Math.min(...trees.map(t=>t[2]-radius(t)))-8);
 const north=Math.ceil(Math.max(...trees.map(t=>t[2]+radius(t)))+8);
 const bounds=[left,south,right-left,north-south],pixels=new Uint8Array(floorWidth*floorHeight);
 const dx=bounds[2]/floorWidth,dz=bounds[3]/floorHeight;
 for(const tree of trees){
  const [x,,z]=tree,radiusM=radius(tree),outer=radiusM*1.25;
  const x0=Math.max(0,Math.floor((x-outer-left)/dx)),x1=Math.min(floorWidth-1,Math.floor((x+outer-left)/dx));
  const z0=Math.max(0,Math.floor((z-outer-south)/dz)),z1=Math.min(floorHeight-1,Math.floor((z+outer-south)/dz));
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const px=left+(i+.5)*dx,pz=south+(j+.5)*dz,d=Math.abs(px-roadX(pz));
   const y=ground(px,pz);if(!Number.isFinite(y)||y<WATER+3||d<17)continue;
   const variation=fb(px*.39+11,pz*.37),radial=Math.hypot(px-x,pz-z)/(radiusM*(.73+.47*variation));
   const slope=Math.hypot(ground(px+1,pz)-y,ground(px,pz+1)-y);
   const w=(1-smooth(.36,1.08,radial))*(.52+.48*variation)*(1-smooth(.60,.98,slope))*smooth(17,23,d);
   const k=j*floorWidth+i;pixels[k]=Math.max(pixels[k],Math.round(255*w));
  }
 }
 return {pixels,bounds};
}
export function passUnderstory(ground,passTrees,trees,rocks){
 const random=seedRand(10261982),grass=[],ferns=[],leaves=[],taken=new Set();
 const localTrees=trees.filter(t=>t[2]>435&&t[2]<680);
 const localRocks=rocks.filter(t=>t[2]>435-t[3]&&t[2]<680+t[3]);
 for(let k=0;k<passTrees.length;k++){
  const [tx,,tz,w]=passTrees[k];
  // Patchy ground cover: concentrated at the drip line and edges, keeping
  // bare needles beneath trunks and open meadow between stands.
  const count=18+Math.floor(random()*12),clusterAngle=random()*Math.PI*2;
  for(let i=0;i<count;i++){
   const a=clusterAngle+(i%3)*2.39996+(random()-.5)*1.55;
   const r=(.21+.48*random())*w;
   const x=tx+Math.cos(a)*r,z=tz+Math.sin(a)*r,y=ground(x,z);
   const d=x-roadX(z),slope=Math.hypot(ground(x+.7,z)-y,ground(x,z+.7)-y)/.7;
   const size=1.10+1.90*random(),height=1.02+1.43*random(),rot=random()*Math.PI*2,tint=.76+.34*random(),kind=random();
   if(!Number.isFinite(y)||y<WATER+3||slope>.72||d<0&&d>-20||d>0&&d<137)continue;
   const buffer=Math.max(.40,size*.42);
   if(localTrees.some(([a,,b,v])=>Math.abs(a-x)<v*.07+buffer&&Math.hypot(a-x,b-z)<v*.07+buffer))continue;
   if(localRocks.some(([a,,b,v])=>Math.abs(a-x)<v+buffer&&Math.hypot(a-x,b-z)<v*.96+buffer))continue;
   const key=Math.floor(x/.65)+':'+Math.floor(z/.65);if(taken.has(key))continue;taken.add(key);
   if(kind<.10&&ferns.length<112)ferns.push([x,y-.035,z,size*.90,rot,height*.80,tint]);
   else if(kind<.21&&leaves.length<170)leaves.push([x,y-.035,z,size*1.08,rot,height*.87,tint]);
   else if(grass.length<1440)grass.push([x,y-.035,z,size,rot,height,tint]);
  }
 }
 return {grass,ferns,leaves};
}

// Six irregular sprig clusters with folded oval leaves; the whole
// bilberry-like mound uses the previous 72-face low-rosette budget.
export function dwarfShrubGeometry(){
 const rng=seedRand(912071),p=[],c=[];
 const bark=new T.Color(0x65543a),dark=new T.Color(0x3c552f),leaf=new T.Color(0x6b864b),tip=new T.Color(0x95a365);
 const emit=(a,b,d,ca,cb,cd)=>{p.push(...a,...b,...d);c.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cd.r,cd.g,cd.b)};
 for(let k=0;k<6;k++){
  const a=k*2.39996+.45*rng(),dx=Math.cos(a),dz=Math.sin(a),h=.23+.15*rng(),r=.19+.16*rng();
  const base=[0,.005,0],end=[dx*r,h,dz*r];
  for(const angle of [a,a+Math.PI/2]){
   const ax=Math.cos(angle)*.010,az=Math.sin(angle)*.010;
   const e1=[base[0]-ax,base[1],base[2]-az],e2=[base[0]+ax,base[1],base[2]+az];
   const e3=[end[0]-ax*.24,end[1],end[2]-az*.24],e4=[end[0]+ax*.24,end[1],end[2]+az*.24];
   emit(e1,e2,e3,bark,bark,bark);emit(e2,e4,e3,bark,bark,bark);
  }
  for(let j=0;j<2;j++){
   const b=a+(j?1:-1)*.86+(rng()-.5)*.30,u=Math.cos(b),v=Math.sin(b),len=.15+.12*rng(),width=.051+.028*rng();
   const t=.58+j*.30,root=[dx*r*t,h*t,dz*r*t];
   const center=[root[0]+u*len*.50,root[1]+.04,root[2]+v*len*.50];
   const end=[root[0]+u*len,root[1]+.025,root[2]+v*len];
   const L=[center[0]-v*width,center[1]-.025,center[2]+u*width],R=[center[0]+v*width,center[1]-.025,center[2]-u*width];
   const shade=leaf.clone().lerp(tip,.17+.43*rng());
   emit(root,L,center,dark,shade,leaf);emit(L,end,center,shade,tip,leaf);
   emit(root,center,R,dark,leaf,shade);emit(center,end,R,leaf,tip,shade);
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals();return geo;
}

function soilShader(material,field){
 const map=new T.DataTexture(field.pixels,floorWidth,floorHeight,T.RedFormat,T.UnsignedByteType);
 map.minFilter=map.magFilter=T.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;
 const bounds=new T.Vector4(...field.bounds),prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmPassFloor={value:map};shader.uniforms.wmPassFloorBounds={value:bounds};
  shader.vertexShader='varying vec2 vWmPassFloor;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWmPassFloor=position.xz;');
  shader.fragmentShader='varying vec2 vWmPassFloor;\nuniform sampler2D wmPassFloor;\nuniform vec4 wmPassFloorBounds;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 wmFloorUV=(vWmPassFloor-wmPassFloorBounds.xy)/wmPassFloorBounds.zw;
    if(all(greaterThan(wmFloorUV,vec2(0.)))&&all(lessThan(wmFloorUV,vec2(1.)))){
     float wmDuff=texture2D(wmPassFloor,wmFloorUV).r;
     if(wmDuff>.001){
      vec3 wmLitter=vec3(.115,.100,.080);
      #ifdef USE_MAP
       // Reuse the licensed real forest-ground photo at a finer scale.
       vec3 wmDuffPhoto=texture2D(map,vMapUv*1.82).rgb;
       wmLitter*=clamp(wmDuffPhoto/vec3(.1024),vec3(.52),vec3(1.65));
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,wmLitter,wmDuff*.85);
     }
    }`);
 };
 material.customProgramCacheKey=()=>key+':pass-forest-floor-v1';material.needsUpdate=true;
}
export function createPassUnderstory(scene,ground,groundMaterial,bladeMaterial,passTrees,trees,rocks,addInst){
 if(!passTrees.length)return null;
 const field=passFloorMap(ground,passTrees);if(!field)return null;
 soilShader(groundMaterial,field);
 const patches=passUnderstory(ground,passTrees,trees,rocks);
 const batches=[];
 const specs=[[tuftGeometry(2,true),patches.grass,'Forest floor grasses'],[fernGeometry(),patches.ferns,'Forest floor ferns'],[dwarfShrubGeometry(),patches.leaves,'Forest floor low leaves']];
 let triangles=0,count=0;
 for(const [geo,instances,label] of specs){
  const obj=addInst(scene,geo,bladeMaterial,instances,0xffffff);
  if(obj){obj.name=label;obj.visible=false;batches.push(obj);triangles+=geo.attributes.position.count/3*instances.length;count+=instances.length;}
 }
 const [x,z,w,d]=field.bounds;
 let visible=false;
 return {count,triangles,update(px,pz){
  const dist=Math.hypot(Math.max(x-px,0,px-x-w),Math.max(z-pz,0,pz-z-d));
  const next=dist<(visible?240:202);if(next!==visible){visible=next;for(const mesh of batches)mesh.visible=visible;}
 }};
}
