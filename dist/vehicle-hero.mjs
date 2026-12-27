// Original GLB: “Luxury SUV” by vinish.dev, CC BY 4.0. Adapted offline:
// per-surface simplification, texture atlas, pivot nodes and material batching.
// No runtime geometry simplification, transmission pass or reflection capture.
import * as T from './vendor/three.module.min.js';
const url=n=>new URL('./media/expedition-suv/'+n,import.meta.url).href;
const SCALE=2.59/2.97,RADIUS=.39*SCALE;
const NEAR=12,FAR=18;
export const vehicleDimensions=Object.freeze({wheelbase:2.59,halfTrack:.8475*SCALE,radius:RADIUS,length:4.9646*SCALE,width:2.3541*SCALE,height:1.8481*SCALE});
// A visual fit to the four actual axle positions. Physics, terrain, road and
// player position remain untouched. On cambers the old single pitch would
// float one wheel pair and bury the other. This is only the display transform.
export function fitHeroFooting(x,z,yaw,heightAt){
 const c=Math.cos(yaw),s=Math.sin(yaw),front=-1.47*SCALE,rear=1.5*SCALE,ft=.845*SCALE,rt=.85*SCALE;
 const sample=(side,along)=>heightAt(x+c*side-s*along,z+s*side+c*along);
 const fl=sample(-ft,front),fr=sample(ft,front),rl=sample(-rt,rear),rr=sample(rt,rear);
 if(![fl,fr,rl,rr].every(Number.isFinite))return null;
 const f=(fl+fr)*.5,r=(rl+rr)*.5,across=.5*((fr-fl)/(2*ft)+(rr-rl)/(2*rt));
 return {height:f+(r-f)*(-front)/(rear-front),pitch:Math.max(-.6,Math.min(.6,Math.atan2(f-r,rear-front))),roll:Math.max(-.6,Math.min(.6,Math.atan(across)))};
}

const samplerTypes=new Set([0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7]);
const typed={Float32Array,Int16Array,Uint8Array,Uint16Array,Uint32Array};
function view(bytes,input,desc){const C=typed[desc.type];if(!C||!Number.isInteger(desc.offset)||!Number.isInteger(desc.count)||desc.offset<0||desc.count<1||input+desc.offset+desc.count*C.BYTES_PER_ELEMENT>bytes.byteLength)throw Error('invalid car geometry');return new C(bytes,input+desc.offset,desc.count);}
export function parseVehicle(bytes){
 const header=new DataView(bytes);if(header.byteLength<8||header.getUint32(0,false)!==0x574d4331)throw Error('vehicle header');const len=header.getUint32(4,true),base=8+Math.ceil(len/4)*4;if(base>bytes.byteLength||len>1e6)throw Error('vehicle manifest');const m=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,8,len)));
 if(m.version!==1||m.sourceSHA256!=='40990c9f7c06e5407d8f52186ec2a393322e339acfaf88cd8a50e382daa5f8b8'||m.records.length!==10)throw Error('vehicle identity');
 const groups=new Map();for(const r of m.records){const g=new T.BufferGeometry();for(const [name,d] of Object.entries(r.attributes)){const a=view(bytes,base,d);if(name==='index')g.setIndex(new T.BufferAttribute(a,1));else g.setAttribute(name,new T.BufferAttribute(a,name==='uv'?2:name==='color'||name==='wmProps'?4:3,['normal','color','wmProps','wmEmission'].includes(name)));}g.computeBoundingBox();g.computeBoundingSphere();if(g.index.count!==r.triangles*3||g.attributes.position.count!==r.vertices)throw Error('vehicle geometry count');groups.set(`${r.level}:${r.mesh}:${r.kind}`,g);}
 return {manifest:m,groups};
}
export function heroMaterial(albedo,normal,kind,coach=null){
 const transparent=kind!=='opaque',glass=kind==='glass';
 const m=new T.MeshStandardMaterial({name:'Expedition '+kind,map:albedo,normalMap:normal,vertexColors:true,roughness:1,metalness:1,normalScale:new T.Vector2(.62,.62),transparent,depthWrite:!transparent,alphaTest:transparent?0:.48,side:glass?T.DoubleSide:T.FrontSide});m.forceSinglePass=true;
 m.onBeforeCompile=s=>{
  const defs=`varying vec4 vWmProps; varying vec3 vWmEmission;\n`;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 wmProps; attribute vec3 wmEmission;\n'+defs).replace('#include <begin_vertex>','#include <begin_vertex>\nvWmProps=wmProps; vWmEmission=wmEmission;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n${defs}
   vec4 wmCarMap(sampler2D tex, vec2 uv, float resolution){float tile=floor(vWmProps.x*255.0+.5);vec2 cell=vec2(mod(tile,4.0),floor(tile/4.0));
    vec2 atlas=(cell*512.0+8.0+fract(uv)*496.0)/2048.0;vec2 u=dFdx(uv)*(496.0/2048.0),v=dFdy(uv)*(496.0/2048.0);float lod=clamp(log2(max(1.0,max(length(u),length(v))*resolution)),0.0,2.8);return textureLod(tex,atlas,lod);}
  `).replace('#include <map_fragment>',`#ifdef USE_MAP\n vec4 wmDiffuse=vec4(1.0); if(vWmProps.x>.0019)wmDiffuse=wmCarMap(map,vMapUv,2048.0); diffuseColor *= wmDiffuse;\n#endif`).replace('#include <roughnessmap_fragment>','float roughnessFactor=max(.07,vWmProps.y);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vWmProps.z;').replace('#include <normal_fragment_maps>',`#ifdef USE_NORMALMAP_TANGENTSPACE\n if(vWmProps.w>.5){vec3 mapN=wmCarMap(normalMap,vNormalMapUv,1024.0).xyz*2.0-1.0;mapN.xy*=normalScale;normal=normalize(tbn*mapN);}\n#endif`).replace('#include <emissivemap_fragment>','totalEmissiveRadiance += vWmEmission*diffuseColor.rgb*.34;').replace('#include <opaque_fragment>',`// Analytic local sky/ground reflection: no extra texture nor render pass.
   vec3 rv=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   float fresnel=pow(1.-facing,3.);float shiny=1.-roughnessFactor;
   float ambient=clamp(length(reflectedLight.indirectDiffuse)*5.,0.,.8);
   vec3 reflectedSky=mix(vec3(.045,.053,.058),vec3(.36,.43,.48),smoothstep(-.18,.62,rv.y));
   outgoingLight+=reflectedSky*shiny*(.025+.23*metalnessFactor+.20*fresnel)*ambient;
   #include <opaque_fragment>`);
  if(coach)coach.apply(s,kind);
 };
 m.customProgramCacheKey=()=>`wm-suv-atlas-v1-${kind}`+(coach?':route-gloss-1':'');return m;
}
async function texture(name,srgb){const t=await new T.TextureLoader().loadAsync(url(name));t.flipY=false;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=2;return t;}
function makeLOD(data,level,materials){const root=new T.Group();root.name='Licensed SUV '+level;root.scale.setScalar(SCALE);root.rotation.y=Math.PI;root.position.y=-.12;
 const stats={triangles:0,draws:0};const meshes=(parent,mi)=>{for(const k of ['opaque','glass','lens']){const geometry=data.groups.get(`${level}:${mi}:${k}`);if(!geometry)continue;const o=new T.Mesh(geometry,materials[k]);o.name=`SUV ${mi} ${k}`;if(k==='glass')o.renderOrder=3;if(k==='lens')o.renderOrder=2;parent.add(o);stats.triangles+=geometry.index.count/3;stats.draws++;}};
 meshes(root,0);const wheels=[];for(let i=1;i<=4;i++){const n=data.manifest.nodes[i],pivot=new T.Group(),spin=new T.Group(),side=new T.Group();pivot.name=n.name;pivot.position.fromArray(n.translation);if(n.rotation)side.quaternion.fromArray(n.rotation);meshes(side,1);spin.add(side);pivot.add(spin);root.add(pivot);wheels.push({pivot,spin})}
 const steering=new T.Group();const n=data.manifest.nodes[5];steering.position.fromArray(n.translation);steering.quaternion.fromArray(n.rotation);const sw=new T.Group();meshes(sw,2);steering.add(sw);root.add(steering);return{root,wheels,steering:sw,stats};}
// Existing car physics/root lives in game.mjs. Keep old immutable visual group
// if this optional module or any texture/binary fails to load.
export function installHeroVehicle(car,renderer,scene,camera){
 let maxSamplers=0,coach=null,coachState='waiting',latestLight={x:-604.5,z:638,hour:6.3,mist:0,cockpit:false};
 let state='loading',near,far,visible,legacy=car.children.slice(),lastX,lastZ,spin=0,steer=0,cancelled=false;const point=new T.Vector3();
 const result={get state(){return state},get ready(){return state==='ready'},get coachwork(){return coachState},get level(){return !visible?'fallback':visible===near?'near':'far'},get triangles(){return visible?.stats.triangles??0},get draws(){return visible?.stats.draws??0},get samplers(){return state==='ready'?maxSamplers:0},get roll(){return spin},get steer(){return steer},cancel(){cancelled=true;},cockpitEye(){if(!near||state!=='ready')return null;car.updateMatrixWorld(true);return near.root.localToWorld(point.set(.40,1.45,-.12));},update({x,z,speed,turn,dt,distance,cockpit,chase,hour=6.3,mist=0}){
  latestLight.x=x;latestLight.z=z;latestLight.hour=hour;latestLight.mist=mist;latestLight.cockpit=cockpit;coach?.update(latestLight);
  if(state!=='ready')return;let d=lastX===undefined?0:Math.hypot(x-lastX,z-lastZ);lastX=x;lastZ=z;if(d<8&&Math.abs(speed)>.001)spin=(spin+Math.sign(speed)*d/RADIUS)%(Math.PI*2);steer+=(Math.max(-1,Math.min(1,turn))*.47-steer)*(1-Math.exp(-dt*9));
  const desired=cockpit?near:chase?far:distance<NEAR?near:distance>FAR?far:visible;if(desired&&desired!==visible){visible.root.visible=false;desired.root.visible=true;visible=desired;}
  for(let i=0;i<4;i++){visible.wheels[i].pivot.rotation.y=i<2?-steer:0;visible.wheels[i].spin.rotation.x=spin;}visible.steering.rotation.z=steer*2.3;
 }};
 // Stage a second set of materials while the existing authored SUV stays usable.
 // A missing optional module/image or failed shader link leaves every original
 // mesh, program and pivot resident. Three maps total, no reflection pass.
 const upgradeCoat=async(data,originals,albedo,normal)=>{
  let candidate,staged={};coachState='loading';
  try{
   const {prepareRoadsideReflection}=await import('./vehicle-coachwork.mjs');candidate=await prepareRoadsideReflection();candidate.update(latestLight);
   const probe=new T.Scene();for(const kind of ['opaque','glass','lens']){
    const g=data.groups.get('near:0:'+kind);if(!g)throw Error('missing SUV subgroup');
    const m=staged[kind]=heroMaterial(albedo,normal,kind,candidate);probe.add(new T.Mesh(g,m));
   }
   if(cancelled)throw Error('cancelled SUV finish');
   if(typeof renderer.compileAsync==='function')await renderer.compileAsync(probe,camera,scene);else renderer.compile(probe,camera,scene);
   const gl=renderer.getContext();let max=0;
   for(const m of Object.values(staged)){
    const program=renderer.properties.get(m).currentProgram?.program;
    if(!program||!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('roadside shader unavailable');
    let count=0,found=false;for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
     const u=gl.getActiveUniform(program,i);if(u&&samplerTypes.has(u.type)){count+=u.size;if(u.type===gl.SAMPLER_2D&&u.name==='wmRoadsideRadiance')found=true;}
    }
    if(!found||count>renderer.capabilities.maxTextures)throw Error('roadside sampler unavailable');max=Math.max(max,count);
   }
   if(cancelled)throw Error('cancelled SUV finish');candidate.update(latestLight);
   for(const l of [near,far])l.root.traverse(o=>{for(const [kind,m] of Object.entries(originals))if(o.material===m)o.material=staged[kind];});
   coach=candidate;maxSamplers=max;coachState='ready';for(const m of Object.values(originals))m.dispose();
  }catch{Object.values(staged).forEach(m=>m.dispose());candidate?.dispose();coachState='fallback';}
 };
 const start=async()=>{let albedo,normal,data,materials;try{
  const jobs=await Promise.allSettled([fetch(url('vehicle.bin')).then(r=>{if(!r.ok)throw Error('vehicle asset');return r.arrayBuffer()}),texture('albedo.webp',true),texture('normal.webp',false)]);albedo=jobs[1].status==='fulfilled'?jobs[1].value:null;normal=jobs[2].status==='fulfilled'?jobs[2].value:null;
  if(jobs.some(r=>r.status!=='fulfilled')||cancelled)throw Error('vehicle source incomplete');data=parseVehicle(jobs[0].value);materials={opaque:heroMaterial(albedo,normal,'opaque'),glass:heroMaterial(albedo,normal,'glass'),lens:heroMaterial(albedo,normal,'lens')};near=makeLOD(data,'near',materials);far=makeLOD(data,'far',materials);if(near.stats.draws>12||near.stats.triangles>45000||far.stats.triangles>12000)throw Error('vehicle budget');
  // Compile exactly the three near material programs against the actual scene's
  // lights before replacing the old car. A driver link/sampler issue can never
  // silently remove the working vehicle, including on a 16-unit adapter.
  const probe=new T.Scene();for(const k of ['opaque','glass','lens']){const geometry=data.groups.get(`near:0:${k}`);if(!geometry)throw Error('vehicle material group');probe.add(new T.Mesh(geometry,materials[k]));}
  renderer.compile(probe,camera,scene);const gl=renderer.getContext(),limit=renderer.capabilities.maxTextures;
  for(const m of Object.values(materials)){const program=renderer.properties.get(m).currentProgram?.program;if(!program||gl.getProgramParameter(program,gl.LINK_STATUS)!==true)throw Error('vehicle shader not linked');let samplers=0;for(let j=0;j<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);j++){const u=gl.getActiveUniform(program,j);if(u&&samplerTypes.has(u.type))samplers+=u.size;}if(samplers>limit)throw Error('vehicle shader texture limit');maxSamplers=Math.max(maxSamplers,samplers);}
  if(cancelled)throw Error('vehicle cancelled');car.add(near.root,far.root);far.root.visible=false;visible=near;legacy.forEach(o=>o.visible=false);state='ready';void upgradeCoat(data,materials,albedo,normal);
 }catch{for(const o of [near?.root,far?.root])if(o)car.remove(o);for(const g of data?.groups.values()??[])g.dispose();for(const m of Object.values(materials??{}))m.dispose();albedo?.dispose();normal?.dispose();visible=undefined;state='fallback';}};
 void start();return result;
}
