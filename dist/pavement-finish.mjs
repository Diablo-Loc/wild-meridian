// A bounded road-only finish: stable metric photographic aggregate, less
// exaggerated macro mottling, old sealed joints and fine abrasion.
export function jointProfile(station,offset){
 const c=station-378.4+.24*offset+.11*Math.sin(offset*4.6)+.035*Math.sin(offset*20.1);
 const d=station-354.2-.16*offset+.16*Math.sin(offset*3.8+2)+.03*Math.sin(offset*21.3);
 const e=station+62.3+.11*offset+.07*Math.sin(offset*5.8);
 return Math.min(Math.abs(c),Math.abs(d),Math.abs(e));
}
export function installPavementFinish(material){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader
  .replace('float detail=clamp(texture2D(wmRoadFine,metres/2.1).r*2.,.69,1.43);',`
   // A calibrated 2.1m photo tile is actual aggregate, not broad noise.
   float detail=clamp(texture2D(wmRoadFine,metres/2.1).r*2.,.58,1.58);
  `)
  .replace('asphalt*=mix(1.,1.35*mix(1.,broad,.72),pavement);',`
   // Binder and fine grains carry most of the road. Suppress the large
   // blurry blotches without flattening the independently repaired lanes.
   asphalt*=mix(1.,1.27*mix(1.,broad,.29),pavement);
  `)
  .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   float wmRoadJoint=0.;
   float wmRoadMicro=0.;
   if(stone<.5 && marking<.5 && wmRoadPhotoReady>.5){
    float jZ=vRoadStation,jX=vRoadSurface.x;
    vec2 fineUV=metres/2.1;
    float coarse=texture2D(wmRoadFine,fineUV).r;
    float mineral=clamp(coarse*2.,.55,1.65);
    // Existing paint, repair panels and runoff remain; mineral grain only
    // modulates lane albedo. The coarse-scale photo is not a normal map.
    diffuseColor.rgb*=clamp(1.+.47*(mineral-1.),.81,1.22);
    float jDistA=abs(jZ-378.4+.24*jX+.11*sin(jX*4.6)+.035*sin(jX*20.1));
    float jDistB=abs(jZ-354.2-.16*jX+.16*sin(jX*3.8+2.)+.03*sin(jX*21.3));
    float jDistC=abs(jZ+62.3+.11*jX+.07*sin(jX*5.8));
    float jDist=min(jDistA,min(jDistB,jDistC)),jAA=max(.009,fwidth(jZ)+.25*fwidth(jX));
    float oldJoint=(1.-smoothstep(.027,.047+jAA,jDist))*(1.-smoothstep(2.95,3.36,abs(jX)));
    // Short subsidiary branching near outward edge; no repetitive grids.
    float branchLine=abs(jZ-378.64-.31*(jX-1.90)+.035*sin(jX*18.));
    float branch=(1.-smoothstep(.013,.027+jAA,branchLine))*smoothstep(1.65,1.94,jX)*(1.-smoothstep(2.42,2.70,jX));
    wmRoadJoint=max(oldJoint,branch*.75)*(1.-smoothstep(.11,.38,jAA));
    float seal=.37+.17*mineral;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*seal,wmRoadJoint);
    roughnessFactor=clamp(roughnessFactor+(mineral-1.)*.09-wmRoadJoint*.10,.77,.99);
    wmRoadMicro=(1.-smoothstep(.025,.16,length(fwidth(metres))))*.35;
   }
  `)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   #ifdef USE_BUMPMAP
    if(wmRoadMicro>.001){
     vec2 wmMicroUV=metres/2.1;
     vec2 wmDX=dFdx(wmMicroUV),wmDY=dFdy(wmMicroUV);
     float wmH=texture2D(wmRoadFine,wmMicroUV).r;
     vec2 wmGrainDH=vec2(texture2D(wmRoadFine,wmMicroUV+wmDX).r-wmH,texture2D(wmRoadFine,wmMicroUV+wmDY).r-wmH);
     normal=perturbNormalArb(-vViewPosition,normal,wmGrainDH*wmRoadMicro,faceDirection);
    }
   #endif
  `);
 };
 material.customProgramCacheKey=()=>key+':metric-pavement-v1';
 material.needsUpdate=true;
 return material;
}

import * as T from './vendor/three.module.min.js';
import {HALF,WATER,fb,roadX,roadHeight,seedRand,smooth} from './world.mjs';
import {roadSkinHeight} from './road.mjs';
const step=5,segments=[[-1,315,393],[-1,418,471],[-1,164,188],[-1,50,85]];
// Exact points on the rendered shoulder strip, including its irregular
// outer edge and diagonal interpolation. No replacing terrain vertices.
export function gravelPoint(z,d){
 const z0=-HALF+Math.floor((z+HALF)/step)*step,t=(z-z0)/step;
 const side=Math.sign(d),l=side<0?-5.48:4.04,r=side<0?-4.04:5.48,s=(d-l)/(r-l);
 const point=(Z,D)=>[roadX(Z)+D+(Math.abs(D)>5?side*(fb(roadX(Z)/67,Z/21)-.5)*.43:0),roadSkinHeight(Z,D),Z];
 const a=point(z0,l),b=point(z0,r),c=point(z0+step,l),e=point(z0+step,r);
 return a.map((_,i)=>s+t<=1?a[i]+s*(b[i]-a[i])+t*(c[i]-a[i]):e[i]+(1-s)*(c[i]-e[i])+(1-t)*(b[i]-e[i]));
}
export function drainSections(ground){
 // Only allow authored shoulder spans on steep grades or where the
 // actual terrain slopes up; exclude water and low floodplain.
 return segments.filter(([side,a,b])=>{
  const tests=[a,(a+b)*.5,b];
  const dry=tests.every(z=>{const y=ground(roadX(z)+side*34,z);return Number.isFinite(y)&&y>WATER+.4&&roadHeight(z)>WATER+1.2;});
  const steep=Math.abs(roadHeight(b)-roadHeight(a))/(b-a)>.075;
  return dry&&(steep||tests.every(z=>ground(roadX(z)+side*34,z)>roadHeight(z)+.4));
 });
}
export function drainageGeometry(sections){
 const P=[],C=[],r=seedRand(328591),tone=new T.Color();
 const emit=(a,b,c,d,col)=>{
  tone.setHex(col);P.push(...a,...b,...c,...a,...c,...d);
  for(let i=0;i<6;i++)C.push(tone.r,tone.g,tone.b);
 };
 for(const [side,start,end] of sections){
  function point(z,d,h){
   const q=gravelPoint(z,side*d),fade=smooth(start,start+2.4,z)*(1-smooth(end-2.4,end,z));
   q[1]+=.008+h*fade;return q;
  }
  // A narrow paved runoff gutter, flared flush at both ends; low kerb
  // cheeks are only a few centimetres tall and sit outside the driving lane.
  const widths=[4.98,5.04,5.09,5.24,5.30,5.36],rise=[.012,.054,.024,.013,.047,.012];
  for(let z=start;z<end-1e-4;){
   const z1=Math.min(end,z+.37+.31*r());
   for(let j=0;j<widths.length-1;j++){
    const core=j===2,base=core?0x666259:j===1||j===3?0x827e71:0x979183;
    tone.setHex(base).multiplyScalar(.86+.20*r());const col=tone.getHex();
    // Stagger short exposed stone joins instead of one long ribbon.
    const inset=.008+r()*.008,za=z+inset,zb=z1-inset;
    if(zb>za)emit(point(za,widths[j],rise[j]),point(zb,widths[j],rise[j]),point(zb,widths[j+1],rise[j+1]),point(za,widths[j+1],rise[j+1]),col);
   }
   z=z1;
  }
  // Small original metal grate in the downstream end of the channel:
  // alternating dark slots and muted bars, entirely in the gravel shoulder.
  const q=start+2.9;
  for(let i=0;i<9;i++){
   const a=q+i*.046,b=a+.023;
   emit(point(a,5.045,.042),point(b,5.045,.042),point(b,5.30,.042),point(a,5.30,.042),0x85857f);
   emit(point(b,5.045,.029),point(a+.046,5.045,.029),point(a+.046,5.30,.029),point(b,5.30,.029),0x393d3b);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function createDrainage(scene,ground){
 const sections=drainSections(ground),geo=drainageGeometry(sections);
 if(!geo.attributes.position.count)return {sections:0,triangles:0};
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide});
 const mesh=new T.Mesh(geo,material);mesh.name='Shallow stone shoulder runoff gutter';scene.add(mesh);
 return {sections:sections.length,triangles:geo.attributes.position.count/3,material};
}
