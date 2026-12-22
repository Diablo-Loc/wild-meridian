import * as T from './vendor/three.module.min.js';
import {clamp,LAKE_WALK_Z,roadX,smooth} from './world.mjs';

// Five-metre knots match the drawn road vertices. RG stores one signed
// coordinate, linearly reconstructed in the GPU (no asset download).
const Z0=-425, Z1=635, STEP=5, X0=-640, SPAN=400;
const samples=(Z1-Z0)/STEP+1;
export function bakeVergeAxis(){
 const data=new Uint8Array(samples*4);
 for(let i=0;i<samples;i++){
  const v=Math.round(clamp((roadX(Z0+i*STEP)-X0)/SPAN,0,1)*65535);
  data.set([v>>8,v&255,0,255],i*4);
 }
 return data;
}
export function vergeAxisAt(z,data){
 const index=clamp((z-Z0)/STEP,0,samples-1),i=Math.floor(index),f=index-i;
 const read=n=>data[n*4]*256+data[n*4+1];
 return X0+(read(i)*(1-f)+read(Math.min(samples-1,i+1))*f)*SPAN/65535;
}
function masks(offset,z,mottle=.5){
 const d=Math.abs(offset),taper=smooth(Z0,Z0+55,z)*(1-smooth(Z1-65,Z1,z));
 const turn=offset>0?smooth(24,43,Math.abs(z-LAKE_WALK_Z)):1;
 const core=smooth(4.68,5.35,d)*(1-smooth(5.85,6.9+mottle*.82,d));
 const spill=smooth(5.40,5.92,d)*(1-smooth(7.0,8.6+mottle*1.42,d));
 return {core:core*taper*turn,spill:spill*taper*turn};
}
export const vergeWeights=masks;
export const vergeSunStrength=y=>smooth(.16,.43,y);
let texture;
export function applyRoadVerge(material,light={value:1}){
 if(!texture){
  texture=new T.DataTexture(bakeVergeAxis(),samples,1,T.RGBAFormat,T.UnsignedByteType);
  texture.name='Descent road centerline';
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=false;texture.needsUpdate=true;
 }
 const before=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.wmVergeAxis={value:texture};
  shader.uniforms.wmVergeLight=light;
  shader.fragmentShader='uniform sampler2D wmVergeAxis;\nuniform float wmVergeLight;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 vg=vMeridianGround;
   if(wmVergeLight>0.&&vg.y>${Z0.toFixed(1)}&&vg.y<${Z1.toFixed(1)}&&vg.x>-630.&&vg.x<-290.){
    float row=(vg.y-(${Z0.toFixed(1)}))/${STEP.toFixed(1)};
    vec2 code=texture2D(wmVergeAxis,vec2((row+.5)/${samples.toFixed(1)},.5)).rg;
    float center=${X0.toFixed(1)}+dot(code,vec2(256.,1.))*(255.*${SPAN.toFixed(1)}/65535.);
    float dx=vg.x-center,d=abs(dx);
    if(d>4.68&&d<10.03){
     float a=smoothstep(${Z0.toFixed(1)},${(Z0+55).toFixed(1)},vg.y)*(1.-smoothstep(${(Z1-65).toFixed(1)},${Z1.toFixed(1)},vg.y));
     if(dx>0.)a*=smoothstep(24.,43.,abs(vg.y-(${LAKE_WALK_Z.toFixed(1)})));
     float m=.5+.23*sin(vg.y*1.29+sin(dx*2.4))+.21*sin(vg.y*2.11+dx*3.96);
     float gravel=smoothstep(4.68,5.35,d)*(1.-smoothstep(5.85,6.9+m*.82,d));
     float fines=smoothstep(5.40,5.92,d)*(1.-smoothstep(7.,8.6+m*1.42,d));
     vec3 loam=vec3(.15,.125,.086)*(.84+.31*m),chip=vec3(.14,.124,.099)*(.77+.46*m);
     diffuseColor.rgb=mix(diffuseColor.rgb,loam,wmVergeLight*a*fines*.30);
     diffuseColor.rgb=mix(diffuseColor.rgb,chip,wmVergeLight*a*gravel*.74);
    }
   }`);
 };
 material.customProgramCacheKey=()=>key+':road-verge-v1';
 return material;
}
