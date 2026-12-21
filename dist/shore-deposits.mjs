import {lakeWalk,smooth,WATER} from './world.mjs';

const bars=[[-7,-13,7.4,8.5,.23],[-8.5,12,8.1,11.2,-.28],[-1.5,25,6.7,8.2,.38]];
export const depositBounds=(points=lakeWalk())=>{
 const end=points.at(-1);return {x:end.x,z:end.z,start:points[0].x-end.x+4.2};
};
const oval=(x,z,[cx,cz,rx,rz,skew])=>
 1-smooth(.18,1,((x-cx-(z-cz)*skew)/rx)**2+((z-cz)/rz)**2);
export function depositWeights(b,x,y,z,mottle=.5){
 const u=x-b.x,v=z-b.z;
 const margins=smooth(b.start,b.start+4,u)*(1-smooth(11,15,u))*(1-smooth(33,43,Math.abs(v)));
 const dh=y-WATER;
 const wet=margins*smooth(-.07,.12,dh)*(1-smooth(.21,.74+.36*mottle,dh));
 const dry=margins*smooth(.33,.78,dh)*(1-smooth(2.1,2.45,dh))*
   Math.max(...bars.map(bar=>oval(u,v,bar)))*(.55+.45*mottle);
 return {wet,dry};
}
export function applyShoreDeposits(material,b=depositBounds()){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 const ovalCode=bars.map(bar=>'wmDepositOval(wmDepositLocal,vec4('+bar.slice(0,4).map(n=>n.toFixed(2)).join(',')+'),'+bar[4]+')');
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.wmShoreDeposit={value:[b.x,b.z,b.start]};
  shader.vertexShader='varying float vWmShoreHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vWmShoreHeight=(modelMatrix*vec4(transformed,1.0)).y;');
  shader.fragmentShader=`varying float vWmShoreHeight;
 uniform vec3 wmShoreDeposit;
 float wmDepositOval(vec2 p,vec4 e,float skew){
  vec2 r=p-e.xy;
  r=vec2(r.x-r.y*skew,r.y)/e.zw;
  return 1.-smoothstep(.18,1.,dot(r,r));
 }
 `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 wmDepositLocal=vMeridianGround-wmShoreDeposit.xy;
 float dh=vWmShoreHeight-${WATER.toFixed(1)};
 if(wmDepositLocal.x>wmShoreDeposit.z && wmDepositLocal.x<15. && abs(wmDepositLocal.y)<43. && dh>-.07 && dh<2.45){
  float margins=smoothstep(wmShoreDeposit.z,wmShoreDeposit.z+4.,wmDepositLocal.x)*
    (1.-smoothstep(11.,15.,wmDepositLocal.x))*(1.-smoothstep(33.,43.,abs(wmDepositLocal.y)));
  float mottle=.5+.25*sin(wmDepositLocal.x*1.51+sin(wmDepositLocal.y*.71))+.20*sin(wmDepositLocal.y*2.37-wmDepositLocal.x*1.13);
  float wet=margins*smoothstep(-.07,.12,dh)*(1.-smoothstep(.21,.74+.36*mottle,dh));
  float bar=max(max(${ovalCode[0]},${ovalCode[1]}),${ovalCode[2]});
  float dry=margins*smoothstep(.33,.78,dh)*(1.-smoothstep(2.1,2.45,dh))*bar*(.55+.45*mottle);
  float mineral=.82+.28*mottle;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.253,.214)*mineral,.63*wet);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.49,.39)*mineral,.67*dry);
 }`);
 };
 material.customProgramCacheKey=()=>key+':shore-deposits-v1';
 return material;
}
