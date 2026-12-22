// forest_ground_04-color.webp: median linear luminance 0.1024. Its color
// is useful as surface detail, not as a second ground albedo. Let the
// biome vertex colors determine the large-scale surface reflectance.
export const groundTextureMedian=.1024;
const influence=.56,lower=.55,upper=1.28;
const luminance=[.2126,.7152,.0722];
export function groundDetailFactor(r,g,b){
 const l=r*luminance[0]+g*luminance[1]+b*luminance[2];
 return Math.max(lower,Math.min(upper,1+influence*(l/groundTextureMedian-1)));
}

export function applyGroundDetail(material){
 const compile=material.onBeforeCompile,cacheKey=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  // Three uploads the WebP albedo as sRGB, sampled here in linear space.
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
    float wmGroundLuma = dot(texture2D(map,vMapUv).rgb,vec3(${luminance.join(',')}));
    float wmGroundFactor = clamp(1.0 + ${influence} * (wmGroundLuma / ${groundTextureMedian} - 1.0), ${lower}, ${upper});
    diffuseColor.rgb *= wmGroundFactor;
   #endif`);
 };
 material.customProgramCacheKey=()=>cacheKey+':ground-detail-v1';
 return material;
}
