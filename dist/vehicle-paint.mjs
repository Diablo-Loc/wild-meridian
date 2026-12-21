// Fine joints live in wagon-local coordinates and antialias as the car recedes.
export function addWagonPanelFinish(material){
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.vertexShader='varying vec3 vWmCarPanel;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vWmCarPanel=position;');
  shader.fragmentShader='varying vec3 vWmCarPanel;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 wmPanel=vWmCarPanel;
   float wmSide=smoothstep(.76,.96,abs(wmPanel.x));
   float wmBand=smoothstep(.52,.68,wmPanel.y)*(1.-smoothstep(1.14,1.23,wmPanel.y));
   float wmFrontDoor=abs(wmPanel.z+.56+.24*(1.-wmPanel.y));
   float wmRearDoor=abs(wmPanel.z-.44+.11*(1.-wmPanel.y));
   float wmQuarter=abs(wmPanel.z-1.085+.16*(1.-wmPanel.y));
   float wmJoint=min(min(wmFrontDoor,wmRearDoor),wmQuarter);
   float wmAA=clamp(fwidth(wmPanel.z)*.62,.004,.050);
   float wmDoor=(1.-smoothstep(.007,.012+wmAA,wmJoint))*wmBand*wmSide;
   float wmHoodMask=smoothstep(1.08,1.23,wmPanel.y)*(1.-smoothstep(.69,.94,abs(wmPanel.x)));
   float wmHood=(1.-smoothstep(.008,.015+wmAA,abs(wmPanel.z+.90-.11*wmPanel.x*wmPanel.x)))*wmHoodMask;
   float wmRocker=(1.-smoothstep(.48,.84,wmPanel.y))*wmSide;
   diffuseColor.rgb*=1.-.49*max(wmDoor,wmHood)-.16*wmRocker;
   diffuseColor.rgb*=mix(vec3(.95,.98,1.02),vec3(1.08,1.03,.93),smoothstep(.64,1.29,wmPanel.y));
  `);
 };
 material.customProgramCacheKey=()=>key+':wagon-panel-v1';
 return material;
}
