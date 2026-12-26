// The synchronous world core is the exact v50 terrain/road implementation.
 // The optional inner survey is resolved once before the main world uses it.
 // The shadow worker needs only road utilities and receives the actual TIN;
 // it must not await the survey while its init message is being sent.
export * from './world-core.mjs';
import {terrain as legacyTerrain,WATER,LAKE_WALK_Z,mix,smooth,noise,fb,roadX} from './world-core.mjs';
import {shapeScarp,createSurveyFooting,scarpInfluence,headwallSurveyEnabled} from './headwall-feature.mjs';
export {legacyTerrain};
const analyticTerrain=(x,z)=>shapeScarp(x,z,legacyTerrain(x,z));
const stone=headwallSurveyEnabled?await import('./massif-stone.mjs').catch(()=>null):null;
const originalTerrain=headwallSurveyEnabled?createSurveyFooting(analyticTerrain):legacyTerrain;
export const terrain=stone?stone.makeSpurSurface(originalTerrain):originalTerrain;
export const massifFaciesEnabled=Boolean(stone);
export const beforeSpur=originalTerrain,priorSpurSurface=terrain.priorAt??(()=>undefined),shiftedSpur=terrain.movedAt??(()=>false);
export function dolomiteColorWeight(x,y,z,slope){
 const east=smooth(940,1075,x)*smooth(-1490,-1260,z)*(1-smooth(415,650,z));
 const seam=(y+z*.045+10*noise(x/160,z/210))/49;
 const pulse=1-smooth(.08,.27,Math.abs(seam-Math.round(seam)));
 return east*smooth(77,157,y)*(.28+.62*smooth(.32,1.32,slope))*
  (headwallSurveyEnabled?mix(.70-.30*pulse+.13*fb(x/125,z/91),.83+.12*fb(x/125,z/91),scarpInfluence(x,z)):(.70-.30*pulse+.13*fb(x/125,z/91)));
}
export function lakeWalk(){
 const z=LAKE_WALK_Z,start=roadX(z)+6.3;
 let shore=start;
 while (shore<500&&terrain(shore,z)>WATER+1.05) shore+=.5;
 const end=Math.max(start+3,shore-.5);
 const xs=Array.from({length:17},(_,i)=>mix(start,end,i/16));
 return xs.map((x,i)=>{const zz=z+Math.sin((i/16)*Math.PI)*2.7;return {x,z:zz,y:terrain(x,zz)}});
}
