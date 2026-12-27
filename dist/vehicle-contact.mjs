import {smooth} from './world.mjs';

export function contactCoverage(x,z){
 const body=1-smooth(1.08,1.57,Math.abs(x));
 const ends=1-smooth(1.56,2.56,Math.abs(z));
 const dx=(Math.abs(x)-.932)/.28,dz=Math.min(Math.abs(z+1.27),Math.abs(z-1.32))/.43;
 const tyre=1-smooth(.05,1,dx*dx+dz*dz);
 return Math.min(.63,.42*body*ends+.24*tyre);
}

// One footprint in car-local coordinates, shared by the road and its terrain
// skirt. The receiving surfaces remain the actual meshes, not a floating decal.
export function wagonContact(){
 const pose={value:[0,0,0,1]};
 let x,z,yaw;
 return {pose,update(nx,nz,angle){
  if(nx===x&&nz===z&&angle===yaw)return;
  x=nx;z=nz;yaw=angle;
  pose.value[0]=x;pose.value[1]=z;
  pose.value[2]=Math.sin(yaw);pose.value[3]=Math.cos(yaw);
 }};
}
export function installWagonContact(material,{pose},seat=null){
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.uniforms.wmWagonPose=pose;
  shader.vertexShader='varying vec2 vWmWagonReceiver;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vWmWagonReceiver=(modelMatrix*vec4(transformed,1.0)).xz;');
  shader.fragmentShader='varying vec2 vWmWagonReceiver;\nuniform vec4 wmWagonPose;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 wmDelta=vWmWagonReceiver-wmWagonPose.xy;
   if(dot(wmDelta,wmDelta)<9.3){
    vec2 wmContact=vec2(dot(wmDelta,vec2(wmWagonPose.w,wmWagonPose.z)),dot(wmDelta,vec2(-wmWagonPose.z,wmWagonPose.w)));
    float wmBody=(1.-smoothstep(1.08,1.57,abs(wmContact.x)))*(1.-smoothstep(1.56,2.56,abs(wmContact.y)));
    vec2 wmTyre=vec2((abs(wmContact.x)-.932)/.28,min(abs(wmContact.y+1.27),abs(wmContact.y-1.32))/.43);
    float wmShade=min(.63,.42*wmBody+.24*(1.-smoothstep(.05,1.,dot(wmTyre,wmTyre))));
    outgoingLight*=1.-wmShade;
   }
   #include <opaque_fragment>`);
  seat?.apply(shader);
 };
 material.customProgramCacheKey=()=>key+':wagon-contact-v1'+(seat?':licensed-road-seat-v1':'');
}
