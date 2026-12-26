import {headwallSurveyEnabled} from './headwall-feature.mjs';
// Surveyed, non-traversable cirque outside the authored playable valley. This is
// real 3-D relief with world-position parallax, not a skyline/skybox image.
import * as T from './vendor/three.module.min.js';
import {terrain,smooth} from './world.mjs';
import {heights,normals} from './media/survey-massif/heights.mjs';
const stone=await import('./massif-stone.mjs').catch(()=>null);
export const segments=512,rows=34,rim=6200;
export function surveyGeometry(){
 const bytes=Uint8Array.from(atob(heights),s=>s.charCodeAt(0)),values=new DataView(bytes.buffer);
 const p=new Float32Array((rows+1)*segments*3),uv=new Float32Array((rows+1)*segments*2),ind=new Uint16Array(rows*segments*6),w=segments/4;
 for(let j=0;j<=rows;j++){
  const r=j===0?2350:j===1?2420:2535+(rim-2535)*(j-2)/(rows-2);
  for(let i=0;i<segments;i++){
   const s=Math.floor(i/w),u=(i%w)/w*2-1;
   const dx=s===0?u:s===1?1:s===2?-u:-1,dz=s===0?-1:s===1?u:s===2?1:-u;
   const x=r*dx,z=r*dz,k=j*segments+i,h=values.getInt16(k*2,true)*.5;
   // Only a buried lap exists beneath the last 70 m of terrain fringe.
   // The walkable square ends at 2300; no survey vertex enters it.
   const blend=smooth(2420,2850,r),edge=blend===1?0:terrain(2420*dx,2420*dz)+(j===0?-155:j===1?35:10);
   p.set([x,edge+(h-edge)*blend,z],3*k);
   uv.set([.5+x/(2*rim),.5-z/(2*rim)],2*k);
   if(j<rows){const n=j*segments+(i+1)%segments;ind.set([k,n,k+segments,n,n+segments,k+segments],6*k);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(ind,1));
 g.computeVertexNormals();
 // Carry surveyed orientation at the vertex rather than sampling and
 // normalizing a second full-resolution normal texture on every fragment.
 // Keep true geometry normals on the buried lap and artificial outer cap.
 const oct=atob(normals),attr=g.attributes.normal,V=new T.Vector3();
 for(let j=2;j<rows;j++)for(let i=0;i<segments;i++){
  const k=j*segments+i,ox=oct.charCodeAt(2*k)/127.5-1,oz=oct.charCodeAt(2*k+1)/127.5-1;
  V.set(ox,Math.max(.0001,1-Math.abs(ox)-Math.abs(oz)),oz).normalize();
  const w=smooth(2,5,j)*(1-smooth(rows-3,rows,j));
  V.set(attr.getX(k)*(1-w)+V.x*w,attr.getY(k)*(1-w)+V.y*w,attr.getZ(k)*(1-w)+V.z*w).normalize();
  attr.setXYZ(k,V.x,V.y,V.z);
 }
 g.computeBoundingSphere();return g;
}
export function addSurveyRidges(scene){
 const mat=new T.MeshLambertMaterial({name:'Braies survey relief',color:0x909087});
 mat.userData.surveyDiffuse=true;
 // Valley haze is concentrated near the floor; elevated peaks traverse a
 // shorter optical column. Keep the same weather, solar model and fog hue.
 mat.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\n vFogDepth*=mix(1.,.56,smoothstep(90.,850.,position.y));\n#endif');};
 mat.customProgramCacheKey=()=>'survey-height-fog-v1';
 const mode={value:0};if(stone)stone.configureRidge(mat,mode);
 const m=new T.Mesh(surveyGeometry(),mat);m.name='Alpine ridges';m.userData.survey='geometry';if(stone)m.userData.massifStone='survey';scene.add(m);
 if(typeof document!=='undefined'){
  const load=new T.TextureLoader(),url=n=>new URL('./media/survey-massif/'+n,import.meta.url).href;
  load.loadAsync(url('facies.webp')).then(map=>{
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=1;
   mat.map=map;mat.color.set(0xffffff);mat.needsUpdate=true;m.userData.survey='ready';
   stone?.stoneMaps().then(pair=>{if(!pair)return;mat.map=pair.far;mode.value=1;mat.needsUpdate=true;m.userData.massifStone='ready';});
  }).catch(()=>{m.userData.survey='geometry';});
 }
 return m;
}
import {skyline} from './media/survey-massif/reflection.mjs';
const legacySkyline=headwallSurveyEnabled?null:(await import('./media/survey-massif/reflection-legacy.mjs')).skyline;
// Same GPU lookup, count and precision as the old terrain-only skyline.
// The prebuilt two-channel byte stream includes near-terrain occlusion.
export function surveyedLakeHorizon(base){
 const s=atob(headwallSurveyEnabled?(stone?.far||skyline):legacySkyline);if(s.length*2!==base.length)return base;
 for(let i=0;i<s.length/2;i++){base[4*i]=s.charCodeAt(2*i);base[4*i+1]=s.charCodeAt(2*i+1);}
 return base;
}
