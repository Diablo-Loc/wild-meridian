import {lakeWalk,smooth} from './world.mjs';

export function trailBounds(points=lakeWalk()) {
 const first=points[0],last=points.at(-1);
 return {x:first.x,z:first.z,length:last.x-first.x};
}

// The 17 authored points sample this same curve. The compacted core blends
// through a gravel shoulder and tapers into the two existing landings.
export function trailCoverage({x,z,length},px,pz,edge=.5) {
 const local=px-x;
 if(local<-.6||local>length+.6||Math.abs(pz-z)>4.2)return 0;
 const t=Math.max(0,Math.min(1,local/length)),a=t*Math.PI;
 const tangent=2.7*Math.PI/length*Math.cos(a);
 const across=Math.abs(pz-z-2.7*Math.sin(a))/Math.hypot(1,tangent);
 const margin=.95+.16*Math.sin(t*19)+(edge-.5)*.26;
 return smooth(-.6,.9,local)*(1-smooth(length-.9,length+.6,local))*
  (1-smooth(.42,margin,across));
}

// Runs on the real rendered triangles, after the regular color texture and
// before the contact/canopy shade. No extra texture, draw or raised surface.
export function applyLakesideTrail(material,b=trailBounds()) {
 const compile=material.onBeforeCompile,cache=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.uniforms.wmTrailBounds={value:[b.x,b.z,b.length]};
  shader.fragmentShader=`uniform vec3 wmTrailBounds;
 float wmTrailGrain(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
 }
 `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 trailLocal=vMeridianGround-wmTrailBounds.xy;
 float trailLength=wmTrailBounds.z;
 float footprint=max(length(dFdx(trailLocal)),length(dFdy(trailLocal)));
 if (trailLocal.x>-.6 && trailLocal.x<trailLength+.6 && abs(trailLocal.y)<4.2) {
  float phase=clamp(trailLocal.x/trailLength,0.,1.);
  float angle=phase*3.141593;
  float tilt=8.4823*cos(angle)/trailLength;
  float offset=abs(trailLocal.y-2.7*sin(angle))*inversesqrt(1.+tilt*tilt);
  float grain=wmTrailGrain(floor(trailLocal*19.));
  grain=mix(grain,.5,smoothstep(.026,.10,footprint));
  float ragged=.95+.16*sin(phase*19.)+(grain-.5)*.26;
  float blend=smoothstep(-.6,.9,trailLocal.x)*(1.-smoothstep(trailLength-.9,trailLength+.6,trailLocal.x))*
    (1.-smoothstep(.42,ragged,offset));
  float worn=.88+.21*grain+.075*sin(trailLocal.x*2.1+trailLocal.y*3.1);
  vec3 gravel=vec3(.64,.508,.343)*worn;
  diffuseColor.rgb=mix(diffuseColor.rgb,gravel,.93*blend);
 }`);
 };
 material.customProgramCacheKey=()=>cache+':lakeside-trail-v1';
 return material;
}
