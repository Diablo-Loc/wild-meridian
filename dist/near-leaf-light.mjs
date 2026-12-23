// Thin needles transmit a little of the directional sky/sun light. A bounded
// wrap lobe is applied only to the close photographic spruce material, not to
// bark, terrain or distant crowns. No emission, extra geometry or textures.
import {ShaderChunk} from './vendor/three.module.min.js';
export const leafTransmission=(cosine)=>.27*Math.max(0,-cosine)+.055*(1-Math.abs(cosine))**2;
const start='#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
const direct='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
export function installNearLeafLight(material){
 const source=ShaderChunk.lights_fragment_begin,at=source.indexOf(start);
 const call=source.indexOf(direct,at);
 if(at<0||call<0)return false;
 const insert=call+direct.length;
 const section=source.slice(0,insert)+`
  // Small transmitted diffuse contribution decreases with the actual sun.
  float wmLeafCos = clamp(dot(geometryNormal,directLight.direction),-1.0,1.0);
  float wmLeafScatter = 0.27 * max(0.0,-wmLeafCos) + 0.055 * pow(1.0-abs(wmLeafCos),2.0);
  reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor)
    * vec3(0.86,1.12,0.78) * wmLeafScatter;
 `+source.slice(insert);
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',section);
 };
 material.customProgramCacheKey=()=>'wm-near-leaf-light-v1';
 material.needsUpdate=true;
 return true;
}
