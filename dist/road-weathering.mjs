// Mountain pavement sees runoff at the downhill margin and intermittent
// resurfacing. Work in continuous road coordinates, not screen-space decals.
// No change in geometry, lane markings' width, traffic or collision.
export function installRoadWeathering(material){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   // Sand and crushed stone encroach on the asphalt margin in irregular
   // fans. Taper before the shared ground/shoulder seam.
   if(stone>.5 && marking<.5 && offset>3.54 && offset<4.73 && abs(vRoadStation)<700.){
    float wSide=sign(vRoadSurface.x),wStation=vRoadStation;
    float wTexture=texture2D(wmRoadFine,metres/1.2).r;
    float wBroad=texture2D(wmRoadBroad,vec2(wStation*.043,wSide*.27)).r;
    float wEdge=3.61+.22*wBroad+.068*sin(wStation*.94+wSide*1.7)+.08*(wTexture-.5);
    float wFan=smoothstep(wEdge,wEdge+.135,offset)*(1.-smoothstep(4.16,4.70,offset));
    vec3 wSand=vec3(.166,.150,.121)*clamp(.75+.62*wTexture,.72,1.39);
    diffuseColor.rgb=mix(diffuseColor.rgb,wSand,wFan*.90);
   }
   if(stone<.5 && marking<.5 && abs(vRoadStation)<700.){
    float wZ=vRoadStation,wX=vRoadSurface.x,wA=abs(wX),wS=sign(wX);
    float wCoarse=texture2D(wmRoadBroad,vec2(wZ*.033+wX*.071,wX*.14-wZ*.011)).r;
    float wFine=texture2D(wmRoadFine,vec2(wZ*.47,wX*.68)).r;
    // Wear in actual wheel paths, with broad nonuniform polish and dark
    // binder. The inside and outside lanes age independently.
    float wPolish=(exp(-pow((wA-1.10)/.43,2.))+exp(-pow((wA-2.62)/.42,2.)))*(.54+.38*wCoarse);
    float wBinder=.92+.20*wCoarse+.11*(wFine-.5);
    diffuseColor.rgb*=wBinder*(1.-.16*wPolish);
    // Intermittent margin crumbling, jagged at centimetre scale.
    float wRunoff=smoothstep(2.80,3.42,wA+(.15+ .11*sin(wZ*.22+wS))*(2.*wFine-1.));
    float wWash=smoothstep(.24,.76,wCoarse+.16*sin(wZ*.29+wS*1.8));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.27,1.21,1.10),wRunoff*wWash*.90);
    float wLine=3.11+.17*sin(wZ*.51+wS*1.89)+.05*sin(wZ*3.9+wS)+.035*(wFine-.5);
    float wDist=abs(wA-wLine),wAA=max(.008,fwidth(wA-wLine));
    float wCrack=(1.-smoothstep(.014,.027+wAA,wDist))*smoothstep(.47,.70,wCoarse)*(.56+.44*sin(wZ*.13+wS*2.)*sin(wZ*.13+wS*2.));
    // Uneven old repair panels in two driving directions, taper instead of
    // abrupt rectangles at the lane edge. The darkest edge is narrow.
    float wPatchA=smoothstep(337.,339.,wZ)*(1.-smoothstep(352.,355.,wZ))
      *smoothstep(.43,.72,wX)* (1.-smoothstep(2.83,3.16,wX+.26*(wFine-.5)));
    float wPatchB=smoothstep(369.,370.,wZ)*(1.-smoothstep(378.,380.,wZ))
      *smoothstep(.54,.76,-wX)*(1.-smoothstep(2.85,3.21,-wX+.20*(wFine-.5)));
    float wPatchC=smoothstep(-72.,-70.,wZ)*(1.-smoothstep(-56.,-54.,wZ))
      *smoothstep(.46,.72,wX)*(1.-smoothstep(2.75,3.12,wX+.24*(wFine-.5)));
    float wPatch=max(wPatchA,max(wPatchB,wPatchC));
    diffuseColor.rgb*=1.-wPatch*(.34+.12*wCoarse);
    diffuseColor.rgb*=1.-wCrack*.71;
    roughnessFactor=clamp(roughnessFactor-.10*wPolish+.035*wRunoff,.76,.99);
   }
  `);
 };
 material.customProgramCacheKey=()=>key+':road-weathering-2';
 material.needsUpdate=true;
 return material;
}
