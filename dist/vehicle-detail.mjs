import * as T from './vendor/three.module.min.js';

// Small, original construction details. All coordinates are in the vehicle's
// local metres. The wheel axis is X; no external meshes or textures are used.
const tau=Math.PI*2;
function mesh(p,i){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3));g.setIndex(i);g.computeVertexNormals();return g;
}
export function wheelSurface(side,y,z,profile,segments=24){
 const p=[],ix=[];
 for(const [r,x] of profile)for(let i=0;i<segments;i++){
  const a=tau*i/segments;p.push([side*x,y+r*Math.cos(a),z+r*Math.sin(a)]);
 }
 for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){
  const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments;
  if(side>0)ix.push(a,c,b,b,c,d);else ix.push(a,b,c,b,d,c);
 }
 return mesh(p,ix);
}
export function alloyLip(side,y,z){
 // stepped outward collar and deep barrel; hole is genuinely open
 return wheelSurface(side,y,z,[[.257,1.034],[.282,1.080],[.313,1.079],[.318,1.044]],24);
}
export function wheelSpokes(side,y,z){
 const points=[],indices=[];
 const polar=(r,a,x)=>[side*x,y+r*Math.cos(a),z+r*Math.sin(a)];
 for(let j=0;j<6;j++){
  const a=j*tau/6+.12,k=points.length;
  // A sculpted, swept spoke, drawn from inner hub to recessed outer ring.
  const inner=.080,mid=.174,outer=.286;
  const row=[
   polar(inner,a-.23,1.072),polar(mid,a-.11,1.066),polar(outer,a-.10,1.061),
   polar(outer,a+.075,1.061),polar(mid,a+.18,1.066),polar(inner,a+.26,1.072),
   polar(mid,a+.025,1.084)
  ];
  points.push(...row);
  for(let i=0;i<6;i++){
   const q=[k+i,k+(i+1)%6,k+6];if(side<0)q.reverse();indices.push(...q);
  }
 }
 return mesh(points,indices);
}
export function hubLugs(side,y,z){
 const p=[],ix=[];
 for(let i=0;i<5;i++){
  const a=i*tau/5,cy=y+.067*Math.cos(a),cz=z+.067*Math.sin(a),k=p.length;
  p.push([side*1.092,cy,cz]);
  for(let j=0;j<6;j++)p.push([side*1.091,cy+.014*Math.cos(j*tau/6),cz+.014*Math.sin(j*tau/6)]);
  for(let j=0;j<6;j++){const tri=[k,k+1+j,k+1+(j+1)%6];if(side<0)tri.reverse();ix.push(...tri);}
 }
 return mesh(p,ix);
}

// A shallow beveled end cap wraps the lights, bumpers and grille rather than
// extruding a perfect cuboid. The vertices on the outside are clipped corners.
export function beveledBox(w,h,d,bevel){
 const r=Math.min(bevel,w*.24,h*.24,d*.48),hw=w*.5,hh=h*.5,hd=d*.5;
 const ring=(sx,sy,z)=>{
  const x=hw-sx,y=hh-sy,cut=Math.min(r,x*.45,y*.45);
  return [[-x+cut,-y,z],[x-cut,-y,z],[x,-y+cut,z],[x,y-cut,z],[x-cut,y,z],[-x+cut,y,z],[-x,y-cut,z],[-x,-y+cut,z]];
 };
 const rings=[ring(r*.60,r*.60,-hd),ring(0,0,-hd+r),ring(0,0,hd-r),ring(r*.60,r*.60,hd)];
 const p=rings.flat(),ix=[];
 for(let j=0;j<3;j++)for(let i=0;i<8;i++){
  const a=j*8+i,b=j*8+(i+1)%8;ix.push(a,b,a+8,b,b+8,a+8);
 }
 for(let i=1;i<7;i++)ix.push(0,i+1,i,24,24+i,24+i+1);
 return mesh(p,ix);
}
export function installTyreDetails(material){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.vertexShader='varying vec3 vMeridianTyre;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMeridianTyre=position;');
  shader.fragmentShader='varying vec3 vMeridianTyre;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 tyreV=vMeridianTyre;
   float axle=tyreV.z<0.?-1.27:1.32;
   vec2 radial=vec2(tyreV.y-.442,tyreV.z-axle);
   float radius=length(radial), angle=atan(radial.y,radial.x);
   float treadMask=smoothstep(.405,.445,radius);
   float crossTyre=abs(tyreV.x)-.932;
   float row=abs(crossTyre);
   float groove=1.-smoothstep(.007,.016,abs(row-.035));
   groove=max(groove,1.-smoothstep(.006,.014,abs(row-.090)));
   float block=abs(fract(angle*7.639+row*9.+sign(crossTyre)*.12)-.5);
   float notch=(1.-smoothstep(.06,.14,block))*smoothstep(.02,.05,row);
   float sideMask=smoothstep(.105,.127,row)*(1.-smoothstep(.412,.445,radius));
   float ring=1.-smoothstep(.003,.009+fwidth(radius),abs(radius-.385));
   diffuseColor.rgb*=1.-treadMask*max(groove*.34,notch*.42)-sideMask*ring*.20;
   diffuseColor.rgb*=1.+.11*sideMask*smoothstep(.33,.372,radius);
  `);
 };
 material.customProgramCacheKey=()=>key+':meridian-tyre-v1';return material;
}
export function installPaintSheen(material){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 bodyRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float bodyFacing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   float bodySky=smoothstep(-.08,.48,bodyRay.y);
   float bodyLit=clamp(length(reflectedLight.indirectDiffuse)*7.,0.,.83);
   float coat=(.035+.14*pow(1.-bodyFacing,2.8))*bodyLit;
   outgoingLight+=coat*mix(vec3(.05,.065,.050),vec3(.26,.34,.40),bodySky);
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>key+':meridian-paint-coat-v1';return material;
}
export function installGlassReflection(material){
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 glassRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float angleToGlass=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   float glassSky=smoothstep(-.07,.35,glassRay.y);
   float horizonGlow=exp(-pow((glassRay.y-.13)/.20,2.));
   float cloud=clamp(.52+.24*sin(glassRay.x*12.+glassRay.z*7.)+.17*sin(glassRay.z*17.-glassRay.x*5.),0.,1.);
   float lit=clamp(length(reflectedLight.indirectDiffuse)*22.,0.,.90);
   float reflectance=(.23+.58*pow(1.-angleToGlass,2.2))*lit;
   vec3 color=mix(vec3(.019,.029,.031),vec3(.115,.205,.315),glassSky);
   color+=vec3(.082,.092,.093)*horizonGlow*cloud*glassSky;
   outgoingLight+=reflectance*color;
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=> 'meridian-wagon-glass-2';return material;
}
