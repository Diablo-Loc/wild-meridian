import * as T from './vendor/three.module.min.js';
import {roadX,smooth,WATER} from './world.mjs';

// The bay uses existing flat, dry rendered triangles just south of the
// Bến Sương footpath. Its footprint follows the road, never the paved lanes.
export const laybyBounds=Object.freeze({north:-85,south:-48,inside:4.83,outer:10.7});
export function laybyAxis(z){
 const u=z+80;
 return -306.107103+u*(-.0350891375+u*(-.00270712061+u*.00000531738047));
}
export function laybyWeights(x,z,grain=.5){
 const d=x-laybyAxis(z);
 if(z< -85.6||z> -48||d<4.83||d>11.1)return {surface:0,parking:0,connector:0};
 const taper=smooth(-81,-73,z)*(1-smooth(-57,-48,z));
 const outer=5.8+4.6*taper+(grain-.5)*.30;
 const parking=smooth(-83,-79,z)*(1-smooth(-52,-48,z))*smooth(4.83,5.54,d)*(1-smooth(outer-.34,outer+.55,d));
 const connector=smooth(-85.6,-84.0,z)*(1-smooth(-80.1,-78.7,z))*
  (1-smooth(.29,.87,Math.abs(d-6.64)));
 return {surface:Math.max(parking,connector*.78),parking,connector};
}
export function laybySignPlacement(surface){
 const z=-54.3,x=roadX(z)+10.92,y=surface(x,z);
 if(!Number.isFinite(y)||y<WATER+.7)return null;
 return {x,y,z,yaw:Math.atan2(roadX(z+2)-roadX(z-2),4)};
}
const glsl=`
float wmLaybyAxis(float z){
 float u=z+80.;
 return -306.107103+u*(-.0350891375+u*(-.00270712061+u*.00000531738047));
}
vec2 wmLaybyShape(vec2 p,float grain){
 float z=p.y;
 if(z< -85.6||z> -48.||p.x< -310.||p.x> -294.)return vec2(0.);
 float d=p.x-wmLaybyAxis(z);
 if(d<4.83||d>11.1)return vec2(0.);
 float taper=smoothstep(-81.,-73.,z)*(1.-smoothstep(-57.,-48.,z));
 float outer=5.8+4.6*taper+(grain-.5)*.30;
 float parking=smoothstep(-83.,-79.,z)*(1.-smoothstep(-52.,-48.,z))*
  smoothstep(4.83,5.54,d)*(1.-smoothstep(outer-.34,outer+.55,d));
 float connector=smoothstep(-85.6,-84.,z)*(1.-smoothstep(-80.1,-78.7,z))*
  (1.-smoothstep(.29,.87,abs(d-6.64)));
 return vec2(max(parking,connector*.78),parking);
}
`;
function groundApron(material,photo){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmLaybyPhoto={value:photo};
  shader.fragmentShader='uniform sampler2D wmLaybyPhoto;\n'+glsl+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float wmApron=0.;
   vec2 wmApronNormal=vec2(0.);
   vec2 pLayby=vMeridianGround;
   if(pLayby.x>-310.&&pLayby.x<-294.&&pLayby.y> -85.6&&pLayby.y< -48.){
    vec3 photoLayby=texture2D(wmLaybyPhoto,pLayby/3.).rgb;
    float coarse=.5+.25*sin(pLayby.y*.69+sin(pLayby.x*2.3))+.20*sin(pLayby.x*1.8-pLayby.y*.81);
    vec2 apron=wmLaybyShape(pLayby,coarse);
    float d=pLayby.x-wmLaybyAxis(pLayby.y);
    wmApron=apron.x*.96;
    float fine=clamp(1.+1.56*(photoLayby.r-.5),.57,1.46);
    float track=exp(-pow((d-6.83)/.42,2.))+exp(-pow((d-8.56)/.42,2.));
    float compact=(.94+.11*coarse-.075*track*apron.y);
    vec3 gravel=vec3(.218,.194,.153)*fine*compact;
    diffuseColor.rgb=mix(diffuseColor.rgb,gravel,wmApron);
    roughnessFactor=mix(roughnessFactor,.96,wmApron);
    wmApronNormal=(photoLayby.gb*2.-1.)*.43;
   }
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmApron>.001)normal=normalize(normal+wmApron*mat3(viewMatrix)*vec3(wmApronNormal.x,0.,-wmApronNormal.y));
   #include <clearcoat_normal_fragment_begin>`);
 };
 material.customProgramCacheKey=()=>key+':layby-gravel-v1';material.needsUpdate=true;
}
// Shrink the roots only inside the compacted surface. No recomputation of
// existing plant locations and no floating polygons over the road.
function clearApronPlants(material){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.vertexShader=glsl+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   #ifdef USE_INSTANCING
    vec2 wmApronRoot=(modelMatrix*instanceMatrix[3]).xz;
    float wmApronClear=wmLaybyShape(wmApronRoot,.5).x;
    transformed*=1.-smoothstep(.30,.82,wmApronClear);
   #endif`);
 };
 material.customProgramCacheKey=()=>key+':layby-plant-clearance-v1';material.needsUpdate=true;
}
function marker(scene,placement,texture){
 const {x,y,z,yaw}=placement,g=new T.Group();
 g.name='Bến Sương pull-off / parking marker';g.position.set(x,y-.04,z);g.rotation.y=yaw;
 const steel=new T.MeshStandardMaterial({color:0x92968b,roughness:.84});
 const pole=new T.Mesh(new T.CylinderGeometry(.034,.045,1.84,8),steel);
 pole.position.y=.92;g.add(pole);
 const plate=new T.Mesh(new T.BoxGeometry(.57,.57,.045),steel);
 plate.position.y=1.80;g.add(plate);
 const positions=[],uv=[];
 for(const sign of [1,-1]){
  const a=[-sign*.273,1.527,sign*.024],b=[sign*.273,1.527,sign*.024],
   c=[sign*.273,2.073,sign*.024],d=[-sign*.273,2.073,sign*.024];
  positions.push(...a,...b,...c,...a,...c,...d);uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();
 g.add(new T.Mesh(geo,new T.MeshStandardMaterial({map:texture,roughness:.85})));
 scene.add(g);
}
export function createLayby(scene,surface,groundMaterial,plantMaterials,{loadTexture}={}){
 let ready=false;
 const placement=laybySignPlacement(surface);
 if(!placement||(!loadTexture&&typeof document==='undefined'))return {get active(){return false},ready:Promise.resolve(false)};
 const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));
 // Both local art files must be ready before either the apron or its
 // marker changes. Failed art retains the previous runtime exactly.
 const attempt=Promise.all(['gravel-photo.png','parking-p.png'].map(f=>loader(new URL('./media/layby/'+f,import.meta.url)))).then(([photo,sign])=>{
  photo.colorSpace=T.NoColorSpace;photo.wrapS=photo.wrapT=T.RepeatWrapping;photo.anisotropy=4;
  photo.minFilter=T.LinearMipmapLinearFilter;photo.magFilter=T.LinearFilter;photo.needsUpdate=true;
  sign.colorSpace=T.SRGBColorSpace;sign.anisotropy=4;sign.needsUpdate=true;
  groundApron(groundMaterial,photo);
  for(const m of new Set(plantMaterials))clearApronPlants(m);
  marker(scene,placement,sign);ready=true;return true;
 }).catch(()=>false);
 return {get active(){return ready},ready:attempt};
}
