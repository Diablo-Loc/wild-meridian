import * as T from './vendor/three.module.min.js';
import {HALF,LAKE_WALK_Z,clamp,smooth,roadX} from './world.mjs';

const step=5,axisMin=-1024,axisSpan=768,columns=2*HALF/step+1;
// The actual terrain colors are interpolated using its very same two triangles.
// Use one small RGB-linear strip for both sides, plus packed centreline.
export function groundColorSampler(geometry){
 const P=geometry.attributes.position.array,C=geometry.attributes.color.array;
 const n=Math.round(Math.sqrt(P.length/3)),stride=n*3;
 if(n*n*3!==P.length||C.length!==P.length)throw Error('Nonrectangular road terrain');
 const find=(v,start,skip)=>{
  let a=0,b=n-1;
  while(b-a>1){const m=(a+b)>>1;if(P[start+m*skip]<=v)a=m;else b=m;}return a;
 };
 return (x,z)=>{
  const i=find(x,0,3),j=find(z,2,stride),at=j*stride+3*i;
  const u=clamp((x-P[at])/(P[at+3]-P[at]),0,1),v=clamp((z-P[at+2])/(P[at+stride+2]-P[at+2]),0,1);
  const out=[];
  for(let c=0;c<3;c++){
   const a=C[at+c],b=C[at+3+c],d=C[at+stride+c],e=C[at+stride+3+c];
   out.push(u+v<=1?a+(b-a)*u+(d-a)*v:e+(d-e)*(1-u)+(b-e)*(1-v));
  }
  return out;
 };
}
export function makeShoulderStrip(colorAt){
 const data=new Uint8Array(columns*3*4);
 for(let j=0;j<columns;j++){
  const z=-HALF+j*step,x=roadX(z);
  if(x<axisMin||x>axisMin+axisSpan)throw Error('Road outside strip range');
  const code=Math.round((x-axisMin)/axisSpan*65535);
  data.set([code>>8,code&255,0,255],4*j);
  for(const [side,row] of [[-1,1],[1,2]]){
   const color=colorAt(x+side*7.2,z);
   data.set([...color.map(c=>Math.round(255*clamp(c,0,1))),255],4*(row*columns+j));
  }
 }
 return data;
}
export function shoulderAxisAt(z,data){
 const u=clamp((z+HALF)/step,0,columns-1),i=Math.floor(u),f=u-i;
 const read=j=>data[j*4]*256+data[j*4+1];
 return axisMin+(read(i)*(1-f)+read(Math.min(columns-1,i+1))*f)*axisSpan/65535;
}
export function shoulderWeights(d,z,mottle=.5){
 const dist=Math.abs(d),vary=(mottle-.5)*.7;
 const inner=smooth(4.05,4.74,dist);
 const shore=d>0?1-smooth(24,40,Math.abs(z-LAKE_WALK_Z)):0;
 const outer=8.18+vary-1.85*shore;
 const decay=1-smooth(5.82-.22*shore,outer,dist);
 return {road:inner,ground:inner*decay};
}
const common=`
uniform sampler2D wmShoulderStrip;
uniform sampler2D wmShoulderPhoto;
varying vec2 vWmShoulderWorld;
float wmShoulderAxis(vec2 p){
 float u=(p.y+${HALF.toFixed(1)})/${step.toFixed(1)};
 vec2 code=texture2D(wmShoulderStrip,vec2((u+.5)/${columns.toFixed(1)},.5/3.)).rg;
 return ${axisMin.toFixed(1)}+dot(code,vec2(256.,1.))*(255.*${axisSpan.toFixed(1)}/65535.);
}
vec3 wmShoulderFinish(vec2 p,float d,vec3 photo,float mottle){
 float u=(p.y+${HALF.toFixed(1)})/${step.toFixed(1)};
 float row=d<0.?1.:2.;
 vec3 soil=texture2D(wmShoulderStrip,vec2((u+.5)/${columns.toFixed(1)},(row+.5)/3.)).rgb*.847;
 vec3 tone=mix(vec3(.158,.142,.113),soil,.26);
 // Connect the compacted roadside to the already authored lakeside apron.
 float bay=step(0.,d)*smoothstep(-87.,-81.,p.y)*(1.-smoothstep(-50.,-46.,p.y));
 tone=mix(tone,vec3(.218,.194,.153),bay*.87);
 float fine=clamp(1.+1.53*(photo.r-.5),.58,1.48);
 return tone*fine*(.92+.16*mottle);
}
`;
function install(material,strip,photo,ground){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmShoulderStrip={value:strip};shader.uniforms.wmShoulderPhoto={value:photo};
  shader.vertexShader='varying vec2 vWmShoulderWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vWmShoulderWorld=(modelMatrix*vec4(transformed,1.)).xz;');
  if(!ground){
   // Both surfaces now have exactly the same material at the real mesh
   // boundary. Keep the physical shoulder edge instead of coarse cutouts.
   shader.fragmentShader=shader.fragmentShader.replace('if(stone>.5 && edgeBreak>5.20+(grains.r-.5)*.38)discard;','');
  }
  shader.fragmentShader=common+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   float wmShoulderMix=0.;
   vec2 wmShoulderNormal=vec2(0.);
   vec2 wmShoulderP=vWmShoulderWorld;
   if(wmShoulderP.x> -1024.&&wmShoulderP.x< -256.&&abs(wmShoulderP.y)<2300. ${ground?'':'&&stone>.5&&offset>4.05'}){
    float d=wmShoulderP.x-wmShoulderAxis(wmShoulderP),ad=abs(d);
    if(ad>4.05&&ad<8.75){
     float mottle=.5+.24*sin(wmShoulderP.y*.69+sin(wmShoulderP.x*1.9))+.22*sin(wmShoulderP.x*1.7-wmShoulderP.y*.83);
     float inner=smoothstep(4.05,4.74,ad);
     ${ground?`float shore=step(0.,d)*(1.-smoothstep(24.,40.,abs(wmShoulderP.y-(${LAKE_WALK_Z.toFixed(1)}))));
       float outer=8.18+(mottle-.5)*.7-1.85*shore;
       wmShoulderMix=inner*(1.-smoothstep(5.82-.22*shore,outer,ad));`:'wmShoulderMix=inner;'}
     vec3 photo=texture2D(wmShoulderPhoto,wmShoulderP/3.).rgb;
     vec3 finish=wmShoulderFinish(wmShoulderP,d,photo,mottle);
     diffuseColor.rgb=mix(diffuseColor.rgb,finish,wmShoulderMix);
     roughnessFactor=mix(roughnessFactor,.96,wmShoulderMix);
     wmShoulderNormal=(photo.gb*2.-1.)*.38;
    }
   }
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmShoulderMix>.001)normal=normalize(normal+wmShoulderMix*mat3(viewMatrix)*vec3(wmShoulderNormal.x,0.,-wmShoulderNormal.y));
   #include <clearcoat_normal_fragment_begin>`);
 };
 material.customProgramCacheKey=()=>key+':shared-gravel-shoulder-v1:'+Number(ground);
 material.needsUpdate=true;
}
export function createShoulderBlend(geometry,groundMaterial,roadMaterial,{loadTexture,onPhoto}={}){
 let active=false,state='idle';
 if(!loadTexture&&typeof document==='undefined')return {get active(){return false},get state(){return 'disabled'}};
 const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));state='loading';
 Promise.resolve().then(()=>loader(new URL('./media/layby/gravel-photo.png',import.meta.url))).then(photo=>{
  photo.colorSpace=T.NoColorSpace;photo.wrapS=photo.wrapT=T.RepeatWrapping;photo.anisotropy=4;
  photo.minFilter=T.LinearMipmapLinearFilter;photo.magFilter=T.LinearFilter;photo.needsUpdate=true;
  const strip=new T.DataTexture(makeShoulderStrip(groundColorSampler(geometry)),columns,3,T.RGBAFormat,T.UnsignedByteType);
  strip.minFilter=strip.magFilter=T.LinearFilter;strip.generateMipmaps=false;strip.needsUpdate=true;
  install(groundMaterial,strip,photo,true);install(roadMaterial,strip,photo,false);active=true;state='ready';onPhoto?.({strip,photo});
 }).catch(()=>{state='fallback';});
 return {get active(){return active},get state(){return state}};
}
