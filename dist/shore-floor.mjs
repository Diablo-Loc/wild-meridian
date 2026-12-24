// Mineral shore sediment: real 3 m gravel photo detail and rounded stones
// sorted by water height. All positions follow the rendered terrain.
import * as T from './vendor/three.module.min.js';
import {lakeWalk,roadX,WATER,smooth,fb,seedRand} from './world.mjs';
import {trailCoverage,trailBounds} from './lakeside-trail.mjs';
export function shoreFloorBounds(path=lakeWalk()){
 const e=path.at(-1);return {x:e.x,z:e.z,start:path[0].x-e.x};
}
// Damp gravel near the water, dry mixed sediment further up the bank.
export function shoreFloorWeights(b,x,y,z,mottle=.5){
 const u=x-b.x,v=z-b.z,dh=y-WATER;
 const margin=smooth(b.start+3,b.start+7,u)*(1-smooth(16,24,u))*(1-smooth(36,46,Math.abs(v)));
 const land=smooth(-.08,.12,dh)*(1-smooth(2.15,2.75,dh));
 return {gravel:margin*land*(.73+.27*mottle),wet:1-smooth(.14,.73,dh)};
}
export function shorePebbles(ground,rocks=[],path=lakeWalk()){
 const b=shoreFloorBounds(path),trail=trailBounds(path),out=[],r=seedRand(801731),bins=new Map(),unit=2.0;
 const key=(x,z)=>Math.floor(x/unit)+':'+Math.floor(z/unit);
 for(const [x,,z,w] of rocks){
  if(x<b.x+b.start-12||x>b.x+36||Math.abs(z-b.z)>60)continue;
  const R=w*1.1,reach=R+.20;
  for(let i=Math.floor((x-reach)/unit);i<=Math.floor((x+reach)/unit);i++)
   for(let j=Math.floor((z-reach)/unit);j<=Math.floor((z+reach)/unit);j++){
    const k=i+':'+j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,R]);
   }
 }
 // A 0.36 m jittered candidate grid; broken low ridges, not regular rows.
 for(let v=-39;v<39;v+=.36)for(let u=b.start+4;u<21;u+=.36){
  const x=b.x+u+.36*r(),z=b.z+v+.36*r(),y=ground(x,z);
  const patch=fb((x+280)*.24,(z+85)*.21),{gravel,wet}=shoreFloorWeights(b,x,y,z,patch);
  if(!Number.isFinite(y)||y<WATER+.075||gravel<.14||x-roadX(z)<10.5)continue;
  // Avoid physical decking, compacted trail core and large boulder footprints.
  if(x>b.x-5.1&&x<b.x+.5&&Math.abs(z-b.z)<2.0)continue;
  if(trailCoverage(trail,x,z)>.45)continue;
  const ridge=.5+.5*Math.sin((y-WATER)*17+3*fb(x*.33,z*.27));
  const probability=gravel*(.13+.5*smooth(.31,.72,patch)+.22*ridge*wet);
  if(r()>probability)continue;
  const rad=.027+.16*r()**2.4,stretch=.64+.25*r(),h=rad*(.40+.39*r());
  if((bins.get(key(x,z))??[]).some(([X,Z,R])=>Math.hypot(x-X,z-Z)<R+rad))continue;
  out.push([x,y-.012-h*.16,z,rad,r()*Math.PI*2,h,stretch,wet,r()]);
 }
 // Smaller sorted fragments concentrate beside larger stones rather than
 // displaying only isolated, uniformly spaced pale dots. Keep source seeds
 // stable and avoid overlapping neighbouring rock footprints.
 const extra=[],occupied=new Map(),cell=.30;
 const smallKey=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell);
 const add=(a)=>{const k=smallKey(a[0],a[2]);if(!occupied.has(k))occupied.set(k,[]);occupied.get(k).push(a);};
 out.forEach(add);
 const rr=seedRand(51461);
 for(const a of out){
  const [x,,z,R]=a,patch=fb((x+280)*.34,(z+85)*.29);
  if(rr()>.28+.54*smooth(.29,.68,patch))continue;
  const N=patch>.58?3:1;
  for(let j=0;j<N;j++){
   const angle=rr()*Math.PI*2,r=.020+.050*rr()**1.5,d=R+r+.018+.12*rr();
   const X=x+Math.cos(angle)*d,Z=z+Math.sin(angle)*d,Y=ground(X,Z),w=shoreFloorWeights(b,X,Y,Z,patch);
   if(!Number.isFinite(Y)||Y<WATER+.075||w.gravel<.14||X-roadX(Z)<10.5||
     X>b.x-5.1&&X<b.x+.5&&Math.abs(Z-b.z)<2||trailCoverage(trail,X,Z)>.45||
     (bins.get(key(X,Z))??[]).some(([rx,rz,rs])=>Math.hypot(X-rx,Z-rz)<rs+r))continue;
   let clear=true;for(let i=-2;i<=2;i++)for(let k=-2;k<=2;k++)
    for(const q of occupied.get((Math.floor(X/cell)+i)+':'+(Math.floor(Z/cell)+k))??[])
     if(Math.hypot(X-q[0],Z-q[2])<.95*(r+q[3]))clear=false;
   if(!clear)continue;
   const h=r*(.36+.36*rr()),stone=[X,Y-.012-h*.16,Z,r,rr()*Math.PI*2,h,.67+.22*rr(),w.wet,rr()];
   add(stone);extra.push(stone);
  }
 }
 return [...out,...extra];
}
export function pebbleGeometry(seed){
 const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,n=g.attributes.normal,c=[],v=new T.Vector3();
 // All duplicates share the same distortion, preserving a closed silhouette.
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);
  const d=.86+.10*Math.sin(v.x*9.1+v.z*6.7+seed)+.055*Math.cos(v.y*11.7-v.x*5.1+seed);
  v.multiplyScalar(d);p.setXYZ(i,v.x,v.y,v.z);
  const mag=v.length();n.setXYZ(i,v.x/mag,v.y/mag,v.z/mag);
  const tone=.69+.31*smooth(-.62,.85,v.y)+.055*Math.sin(v.x*7+v.z*5+seed);
  c.push(tone,tone,tone);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeBoundingSphere();return g;
}
// Reuse the already-loaded shoulder gravel image and sampler. No new image,
// texture unit, geometry displacement, network request or altered collision.
export function installShoreFloor(material,b){
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.uniforms.wmShoreFloorBounds={value:new T.Vector3(b.x,b.z,b.start)};
  shader.vertexShader='varying float vWmMineralH;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWmMineralH=(modelMatrix*vec4(transformed,1.)).y;');
  shader.fragmentShader='uniform vec3 wmShoreFloorBounds;\nvarying float vWmMineralH;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   float wmMineralWeight=0.;vec2 wmMineralNormal=vec2(0.);
   vec2 mineralLocal=vWmShoulderWorld-wmShoreFloorBounds.xy;
   float mineralH=vWmMineralH-${WATER.toFixed(1)};
   if(mineralLocal.x>wmShoreFloorBounds.z+3.&&mineralLocal.x<24.&&abs(mineralLocal.y)<46.&&mineralH>-.08&&mineralH<2.75){
    float boundary=smoothstep(wmShoreFloorBounds.z+3.,wmShoreFloorBounds.z+7.,mineralLocal.x)*
      (1.-smoothstep(16.,24.,mineralLocal.x))*(1.-smoothstep(36.,46.,abs(mineralLocal.y)));
    float land=smoothstep(-.08,.12,mineralH)*(1.-smoothstep(2.15,2.75,mineralH));
    float wet=1.-smoothstep(.14,.73,mineralH);
    float drift=.5+.23*sin(mineralLocal.x*.71+sin(mineralLocal.y*.43))+.26*sin(mineralLocal.y*.83-mineralLocal.x*.51);
    vec3 photo=texture2D(wmShoulderPhoto,mineralLocal/1.8).rgb;
    vec3 coarse=texture2D(wmShoulderPhoto,vec2(mineralLocal.y,-mineralLocal.x)/3.0).rgb;
    float grain=clamp(1.+2.35*(photo.r-.5),.42,1.70)*mix(.73,1.30,coarse.r);
    float layers=.90+.11*sin(mineralH*17.+drift*3.);
    vec3 mineral=mix(vec3(.251,.235,.190),vec3(.101,.108,.087),wet)*grain*layers*(.87+.26*drift);
    // Existing compacted path keeps its distinct warm color, but receives real grit.
    float t=clamp((mineralLocal.x-wmShoreFloorBounds.z)/(-wmShoreFloorBounds.z),0.,1.);
    float trail=1.-smoothstep(.42,1.10,abs(mineralLocal.y-2.7*sin(t*3.141593)));
    trail*=1.-smoothstep(-.7,.6,mineralLocal.x);
    mineral=mix(mineral,diffuseColor.rgb*grain,trail*.85);
    wmMineralWeight=boundary*land*(.73+.27*drift);
    diffuseColor.rgb=mix(diffuseColor.rgb,mineral,wmMineralWeight);
    roughnessFactor=mix(roughnessFactor,mix(.98,.72,wet),wmMineralWeight);
    wmMineralNormal=(photo.gb*2.-1.)*.98;
   }
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmMineralWeight>.001)normal=normalize(normal+wmMineralWeight*mat3(viewMatrix)*vec3(wmMineralNormal.x,0.,-wmMineralNormal.y));
   #include <clearcoat_normal_fragment_begin>`);
 };
 material.customProgramCacheKey=()=>key+':shore-mineral-photo-v1';material.needsUpdate=true;
}
export function createShoreFloor(scene,ground,rocks,material,path=lakeWalk()){
 const b=shoreFloorBounds(path),plants=shorePebbles(ground,rocks,path),meshes=[];
 const p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),up=new T.Vector3(0,1,0),color=new T.Color();
 const colors=[0xb4ab96,0x94968a,0x6d7772,0x99846c,0xb5b2a4].map(n=>new T.Color(n));
 let ready=false,lx=Infinity,lz=Infinity,priorLift=null;
 const cap=1250,radius=33;
 function activate(){
  if(ready)return;
  installShoreFloor(material,b);
  for(let j=0;j<2;j++){
   const geo=pebbleGeometry(2+j*17);
   const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
   mat.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
    float wmPebbleD=length(cameraPosition.xz-(modelMatrix*instanceMatrix[3]).xz);
    transformed*=1.-smoothstep(24.,30.,wmPebbleD);
    #endif`);};
   mat.customProgramCacheKey=()=>':shore-pebble-fade-v1';
   const mesh=new T.InstancedMesh(geo,mat,cap);mesh.name='Shore mineral pebbles '+j;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();scene.add(mesh);meshes.push(mesh);
  }
  ready=true;
 }
 function update(x,z,lift=null){
  if(!ready||(lift===priorLift&&Math.hypot(x-lx,z-lz)<2.7))return;
  priorLift=lift;
  lx=x;lz=z;
  if(Math.hypot(x-b.x,z-b.z)>90){for(const mesh of meshes){mesh.count=0;mesh.visible=false;}return;}
  const groups=[[],[]];
  plants.forEach((a,i)=>{const d=Math.hypot(x-a[0],z-a[2]);if(d<radius)groups[i%2].push([d,a]);});
  for(let j=0;j<2;j++){
   const mesh=meshes[j],local=groups[j];
   if(local.length>cap)local.sort((a,b)=>a[0]-b[0]);
   mesh.count=Math.min(local.length,cap);mesh.visible=mesh.count>0;
   for(let i=0;i<mesh.count;i++){
    const [X,Y,Z,r,angle,h,stretch,wet,t]=local[i][1];
    mesh.setMatrixAt(i,m.compose(p.set(X,Y+(lift?lift(X,Z):0),Z),q.setFromAxisAngle(up,angle),s.set(r,h,r*stretch)));
    color.copy(colors[Math.min(colors.length-1,Math.floor(t*colors.length))]).multiplyScalar((.84+.14*Math.sin(angle*5))*(1-.37*wet));
    mesh.setColorAt(i,color);
   }
   mesh.boundingSphere.center.set(x,ground(x,z),z);mesh.boundingSphere.radius=radius+4;
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
 }
 const count=()=>meshes.reduce((a,o)=>a+o.count,0);
 return {activate,get active(){return ready},total:plants.length,get count(){return count()},get triangles(){return count()*80},materials:()=>meshes.map(o=>o.material),update};
}
