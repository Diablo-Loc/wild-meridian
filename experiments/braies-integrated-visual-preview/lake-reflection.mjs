// Standalone Braies pilot only. The water polygon and closure are untouched.
// The optical shoreline lookup is official-polygon DISTANCE, NOT bathymetry.
// Reflect a cheap, source-positioned geometry subset, never the full game.
import * as T from './vendor/three.module.min.js';
import {loadGroundScans} from './terrain-render.mjs';

export const lakeReflectionBudget=Object.freeze({width:320,minHeight:100,maxHeight:240,minInterval:0.125,moveM:.12,turnRad:1.1*Math.PI/180,fadeMove:[.38,.96],fadeTurn:[3,9].map(x=>x*Math.PI/180),overscan:1.21,shoreSize:192,shoreRange:24,localFaces:30000,exteriorFaces:45000,exteriorDraws:4,maxSamplers:4});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const finite=(...v)=>v.every(Number.isFinite);
export function encodeShoreDistance(data,size=lakeReflectionBudget.shoreSize,range=lakeReflectionBudget.shoreRange){
 const edge=data.survey.nativeExtent;
 if(!Number.isInteger(size)||size<32||size>512||!finite(edge,range)||edge<=0||range<=0)throw Error('Lake optical-distance bounds');
 const bytes=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  // Bottom-left GL row maps to negative source z consistently with the
  // atlas lookup. This is a geometric distance to the actual polygon edge.
  const x=-edge+(i+.5)*2*edge/size,z=-edge+(j+.5)*2*edge/size;
  const d=data.distanceToLake(x,z);
  if(!Number.isFinite(d)||d<0)throw Error('Invalid source shoreline distance');
  const q=Math.round(65535*clamp(d/range,0,1)),o=4*(j*size+i);
  bytes[o]=q>>>8;bytes[o+1]=q&255;bytes[o+3]=255;
 }
 return {bytes,size,range,edge,kind:'official-polygon edge distance only; not depth'};
}
// Full official S128 ring distance, accelerated by the finite optical range.
// Independent of source raster height, no invented or measured lake depth.
// The same texture is sampled by inner and optional exterior water, so the
// exact shared native-square edge cannot show a distance-atlas seam.
export function encodeWholeLakeDistance(data,range=lakeReflectionBudget.shoreRange){
 const rings=data.survey.lakeRings,pts=rings.flat();
 if(!pts.length||pts.some(p=>!Array.isArray(p)||p.length!==2||!finite(...p)))throw Error('Invalid full lake vector');
 const xMin=Math.floor(Math.min(...pts.map(p=>p[0])))-1,xMax=Math.ceil(Math.max(...pts.map(p=>p[0])))+1;
 const zMin=Math.floor(Math.min(...pts.map(p=>p[1])))-1,zMax=Math.ceil(Math.max(...pts.map(p=>p[1])))+1;
 const width=Math.ceil(xMax-xMin),height=Math.ceil(zMax-zMin);
 if(width<=0||height<=0||width>2048||height>2048||width*height>900000)throw Error('Whole lake optical atlas budget');
 const dx=(xMax-xMin)/width,dz=(zMax-zMin)/height,q=new Float32Array(width*height);q.fill(range*range);
 // A segment beyond the capped range cannot change any texel. Visit only
 // its conservative expanded bounding rectangle instead of every cell.
 for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [x,z]=ring[j],[u,v]=ring[i],a=u-x,b=v-z,n=a*a+b*b;
  const i0=clamp(Math.floor((Math.min(x,u)-range-xMin)/dx-.5),0,width-1),i1=clamp(Math.ceil((Math.max(x,u)+range-xMin)/dx-.5),0,width-1);
  const j0=clamp(Math.floor((Math.min(z,v)-range-zMin)/dz-.5),0,height-1),j1=clamp(Math.ceil((Math.max(z,v)+range-zMin)/dz-.5),0,height-1);
  for(let y=j0;y<=j1;y++){const yy=zMin+(y+.5)*dz;for(let k=i0;k<=i1;k++){
   const xx=xMin+(k+.5)*dx,t=n?clamp(((xx-x)*a+(yy-z)*b)/n,0,1):0,ex=xx-x-a*t,ez=yy-z-b*t,ix=y*width+k;
   q[ix]=Math.min(q[ix],ex*ex+ez*ez);
  }}
 }
 const bytes=new Uint8Array(width*height*4);
 for(let i=0;i<q.length;i++){const v=Math.round(65535*Math.sqrt(q[i])/range);bytes[i*4]=v>>>8;bytes[i*4+1]=v&255;bytes[i*4+3]=255;}
 return {bytes,width,height,range,xMin,xMax,zMin,zMax,kind:'whole official lake polygon distance only; not depth'};
}
function distanceBounds(a){return {width:a.width??a.size,height:a.height??a.size,xMin:a.xMin??-a.edge,xMax:a.xMax??a.edge,zMin:a.zMin??-a.edge,zMax:a.zMax??a.edge};}
export function shoreDistanceAt(atlas,x,z){
 const {bytes,range}=atlas,{width,height,xMin,xMax,zMin,zMax}=distanceBounds(atlas);
 const u=clamp((x-xMin)/(xMax-xMin)*width-.5,0,width-1),v=clamp((z-zMin)/(zMax-zMin)*height-.5,0,height-1),i=Math.floor(u),j=Math.floor(v),k=Math.min(width-1,i+1),l=Math.min(height-1,j+1),a=u-i,b=v-j;
 const f=(i,j)=>((bytes[4*(j*width+i)]*256+bytes[4*(j*width+i)+1])/65535)*range;
 return (1-b)*((1-a)*f(i,j)+a*f(k,j))+b*((1-a)*f(i,l)+a*f(k,l));
}
function distanceTexture(a){
 const b=distanceBounds(a),tex=new T.DataTexture(a.bytes,b.width,b.height,T.RGBAFormat,T.UnsignedByteType);
 tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 const sx=1/(b.xMax-b.xMin),sz=1/(b.zMax-b.zMin);
 return {tex,bounds:new T.Vector4(sx,sz,-b.xMin*sx,-b.zMin*sz)};
}
function polygonTriangles(polygons,emit){
 for(const p of polygons){
  const [outer,...holes]=p.map(r=>r.map(([x,z])=>new T.Vector2(x,z))),pts=[...outer,...holes.flat()];
  for(const tri of T.ShapeUtils.triangulateShape(outer,holes)){
   const a=pts[tri[0]],b=pts[tri[1]],c=pts[tri[2]],cross=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
   if(Math.abs(cross)<1e-9)continue;
   emit(cross<0?[a,b,c]:[a,c,b],Math.abs(cross)*.5);
  }
 }
}
// Exterior visual-only mesh uses province official polygon minus native
// inner square, provided by independently verified outer context clipping.
export function createOuterLakeGeometry(inner,outer){
 const y=inner.survey.provisionalWaterLocalY,edge=inner.survey.nativeExtent;
 if(!Number.isFinite(y)||JSON.stringify(outer?.meta?.lakeRings)!==JSON.stringify(inner.survey.lakeRings)||outer?.visualOnly!==true)throw Error('Exact exterior official lake vector mismatch');
 const polygons=outer.clips?.lakeOutsideInnerPolygons,expected=outer.clips?.officialLakeOutsideInnerAreaM2;
 if(!Array.isArray(polygons)||!polygons.length||!Number.isFinite(expected))throw Error('Missing exact outside-inner official lake polygons');
 const p=[];let area=0;
 polygonTriangles(polygons,(tri,a)=>{
  for(const v of tri)if(!finite(v.x,v.y)||!outer.inBounds(v.x,v.y)||Math.max(Math.abs(v.x),Math.abs(v.y))<edge-1e-7)throw Error('Exterior water escapes source or overlaps existing inner geometry');
  const x=tri.reduce((v,p)=>v+p.x,0)/3,z=tri.reduce((v,p)=>v+p.y,0)/3;
  if(Math.max(Math.abs(x),Math.abs(z))<edge-1e-7||!outer.lakeContains(x,z))throw Error('Exterior water triangle escaped official lake');
  area+=a;for(const v of tri)p.push(v.x,y,v.y);
 });
 if(Math.abs(area-expected)>.001||p.length/9>400)throw Error('Exterior water polygon area or face cap');
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingSphere();
 g.userData={provisional:true,visualOnly:true,planeY:y,officialAreaM2:expected,triangulatedAreaM2:area,source:'exact official S128 polygon outside inner; existing provisional plane only'};
 return g;
}
export function createOuterLakeClosure(inner,outer){
 const y=inner.survey.provisionalWaterLocalY,p=[];
 if(!Array.isArray(outer?.shoreEdges)||outer.shoreEdges.length>2048)throw Error('Exact exterior shore-edge inventory unavailable');
 function emit(a,b){
  const [ax,ay,az]=a,[bx,by,bz]=b;
  if(!finite(ax,ay,az,bx,by,bz)||Math.hypot(ax-bx,az-bz)<1e-8)return;
  if((ay-y)*(by-y)<0){const t=(y-ay)/(by-ay),m=[ax+t*(bx-ax),y,az+t*(bz-az)];emit(a,m);emit(m,b);return;}
  const c=[ax,y,az],d=[bx,y,bz];
  if(Math.abs(ay-y)>1e-7)p.push(...a,...c,...b);
  if(Math.abs(by-y)>1e-7)p.push(...b,...c,...d);
 }
 for(const {a,b} of outer.shoreEdges){if(Math.max(Math.abs(a[0]),Math.abs(a[2]))<inner.survey.nativeExtent-1e-7||Math.max(Math.abs(b[0]),Math.abs(b[2]))<inner.survey.nativeExtent-1e-7)throw Error('Exterior closure overlaps inner');emit(a,b);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingSphere();
 g.userData={visualOnly:true,provisional:true,planeY:y,shoreSegments:outer.shoreEdges.length,source:'actual rendered exterior land edge to existing provisional water plane; not surveyed wall or bathymetry'};return g;
}
// Mirror actual perspective camera across the unchanged provisional plane.
// No camera-position estimate is made from source DTM/water values.
export function mirroredLakeCamera(camera,planeY,out=new T.PerspectiveCamera()){
 if(!camera?.isPerspectiveCamera||!finite(planeY))throw Error('Reflection camera');
 camera.updateMatrixWorld(true);
 const original=camera.getWorldPosition(new T.Vector3()),d=camera.getWorldDirection(new T.Vector3());
 const up=new T.Vector3(0,1,0).applyQuaternion(camera.getWorldQuaternion(new T.Quaternion()));
 out.position.set(original.x,2*planeY-original.y,original.z);d.y=-d.y;up.y=-up.y;
 out.up.copy(up);out.lookAt(out.position.clone().add(d));
 out.aspect=camera.aspect;out.fov=T.MathUtils.radToDeg(2*Math.atan(lakeReflectionBudget.overscan*Math.tan(T.MathUtils.degToRad(camera.fov)*.5)));
 out.near=camera.near;out.far=camera.far;out.zoom=camera.zoom;out.updateProjectionMatrix();out.updateMatrixWorld(true);
 return out;
}
export function reflectionMotion(last,position,quaternion,time,revision,aspect){
 const p=last?last.position.distanceTo(position):Infinity,q=last?last.quaternion.angleTo(quaternion):Infinity;
 const changed=!last||revision!==last.revision||Math.abs(aspect-last.aspect)>1e-6;
 const age=last?Math.max(0,time-last.time):Infinity;
 const stale=changed?0:(1-smooth(...lakeReflectionBudget.fadeMove,p))*(1-smooth(...lakeReflectionBudget.fadeTurn,q));
 return {p,q,age,changed,stale,refresh:!last||age>=lakeReflectionBudget.minInterval&&(changed||p>=lakeReflectionBudget.moveM||q>=lakeReflectionBudget.turnRad)};
}
const defaultSkyGLSL=`
uniform vec3 lakeFallbackSky;
uniform vec3 lakeFallbackHorizon;
vec3 braiesSky(vec3 d,vec2 observerXZ){
 float up=clamp(d.y,0.,1.);
 return mix(lakeFallbackHorizon,lakeFallbackSky,smoothstep(0.,.54,up));
}
`;
export const lakeVertexShader=`
 varying vec3 vLakeWorld;
 #include <fog_pars_vertex>
 void main(){
  vLakeWorld=(modelMatrix*vec4(position,1.)).xyz;
  vec4 mvPosition=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
 }
`;
export function lakeFragmentShader(skyGLSL=defaultSkyGLSL){return `
 precision highp float;
 precision highp sampler2DArray;
 uniform sampler2D lakeReflectionMap,lakeShoreDistance;
 uniform sampler2DArray lakeGroundColor;
 uniform mat4 lakeReflectionVP;
 uniform vec4 lakeDistanceBounds;
 uniform float lakeReflectionFresh,lakeClock,lakeReflectionReady,lakePlaneY;
 uniform vec3 lakeKeyDirection,lakeKeyColor,lakeFillColor;
 varying vec3 vLakeWorld;
 #include <fog_pars_fragment>
 ${skyGLSL}
 float smoothWeight(float k,float foot){return 1.-smoothstep(.75,2.1,k*foot);}
 vec2 packet(vec2 p,vec2 h,float k,float a,float phase,float foot){
   return h*(k*a*cos(dot(p,h)*k-lakeClock*sqrt(9.81*k+.000073*k*k*k)+phase)*smoothWeight(k,foot));
 }
 vec2 surfaceSlope(vec2 p,float foot){
   float shift=.63*sin(dot(p,vec2(.087,-.104))-.23*lakeClock)+.37*cos(dot(p,vec2(.131,.072))+.17*lakeClock);
   float envelope=.78+.22*sin(dot(p,vec2(.074,.126))-.19*lakeClock);
   return envelope*(packet(p,vec2(.833,.553),.83,.021,shift,foot)
    +packet(p,vec2(-.399,.917),1.66,.0108,-shift+.64,foot)
    +packet(p,vec2(.961,-.277),3.14,.0047,shift*1.6+1.43,foot)
    +packet(p,vec2(-.681,-.732),6.53,.00165,-shift*1.3+2.31,foot));
 }
 float shorelineDistance(vec2 p){
  vec2 uv=clamp(p*lakeDistanceBounds.xy+lakeDistanceBounds.zw,0.,1.);
  vec2 enc=texture2D(lakeShoreDistance,uv).rg;
  return dot(enc,vec2(65280.,255.))*(${lakeReflectionBudget.shoreRange.toFixed(1)}/65535.);
 }
 vec3 reflectedScene(vec3 point,vec3 n,vec3 direction,float dist){
  vec3 sky=braiesSky(direction,point.xz);
  // Reproject actual world position into the last real mirrored camera.
  // Empty target alpha means real sky; never draw a fake repeated skyline.
  // Small wave-normal perturbations shift the projected sample.
  vec3 warp=point+vec3(-n.x,0.,-n.z)*clamp(dist*.24+1.2,1.2,8.);
  vec4 q=lakeReflectionVP*vec4(warp,1.);
  if(q.w<.01||lakeReflectionReady<.5)return sky;
  vec2 uv=q.xy/q.w*.5+.5;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return sky;
  float margin=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  float fade=lakeReflectionFresh*smoothstep(.002,.045,margin);
  vec4 geometry=texture2D(lakeReflectionMap,uv);
  // RGBA8 linear target: RGB is prefiltered coverage against black;
  // occupied scene replaces the same sky instead of alpha multiplying twice.
  return sky+(geometry.rgb-sky*geometry.a)*fade;
 }
 void main(){
  vec3 toEye=normalize(cameraPosition-vLakeWorld);
  float dist=distance(cameraPosition,vLakeWorld);
  vec2 p=vLakeWorld.xz;
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  vec2 slope=surfaceSlope(p,footprint);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 reflection=reflect(-toEye,n);
  float nv=clamp(dot(n,toEye),0.,1.);
  float fresnel=.02037+.97963*pow(1.-nv,5.);
  float shore=shorelineDistance(p);
  // Purely visual shoreline transmission. Distance is not bed height/depth;
  // the small refracted detail shift merely avoids a perfectly painted band.
  vec3 transmission=vec3(.022,.085,.073);
  float shoreWeight=1.-smoothstep(.35,7.6,shore);
  if(shoreWeight>.0001){
   vec3 ray=refract(-toEye,n,1./1.333);
   vec2 apparentOffset=ray.xz*mix(.12,.70,smoothstep(.2,5.,shore));
   vec3 stone=texture(lakeGroundColor,vec3((p+apparentOffset)*vec2(1.,-1.)/3.5,1.)).rgb;
   vec3 irradiance=(lakeFillColor+lakeKeyColor*.26)*.30;
   vec3 mineral=stone*irradiance*vec3(.77,.92,.86);
   transmission=mix(transmission,mineral,shoreWeight*.83);
  }
  vec3 reflected=reflectedScene(vLakeWorld,n,reflection,dist);
  vec3 radiance=mix(transmission,reflected,fresnel);
  // Soft, bounded actual key direction glint, with broadening at screen scale.
  vec3 h=normalize(lakeKeyDirection+toEye);
  float nh=clamp(dot(n,h),0.,1.),nl=max(0.,dot(n,lakeKeyDirection));
  float rough=clamp(.062+.019*footprint,.062,.14),a2=rough*rough;
  float denom=nh*nh*(a2-1.)+1.;
  float glint=min(.64,a2/(3.14159265*denom*denom)*.022)*nl;
  radiance+=lakeKeyColor*glint*clamp(fresnel+.06,0.,1.);
  gl_FragColor=vec4(max(radiance,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }
`;}

function matrixFor(row,geo,nearTop){
 const v=new T.Vector3(row.x,row.y,row.z),q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),row.rotation);
 const horizontal=row.height/nearTop*row.width;
 const top=geo.boundingBox?.max.y??1.028;
 return new T.Matrix4().compose(v,q,new T.Vector3(horizontal,row.height/top,horizontal));
}
const faces=g=>g.index?g.index.count/3:g.attributes.position.count/3;
export function createLakeReflectionProxy(source,terrain,canopy,planeY){
 const proxy=new T.Scene(),owned=[],local=[],exterior=[],hemi=new T.HemisphereLight(),key=new T.DirectionalLight(),irradianceProbe=new T.LightProbe();
 proxy.add(hemi,key,key.target,irradianceProbe);
 const clip=[new T.Plane(new T.Vector3(0,1,0),-planeY)];
 function own(o){owned.push(o);return o;}
 function addGeometry(mesh,container,{clipLand=true}={}){
  const mat=own(new T.MeshLambertMaterial({name:'Survey reflection Lambert proxy',vertexColors:!!mesh.geometry.attributes.color,color:mesh.geometry.attributes.color?0xffffff:0x7b836d,side:T.DoubleSide,clippingPlanes:clipLand?clip:[]}));
  mat.toneMapped=false;
  const m=new T.Mesh(mesh.geometry,mat);m.name='Reflection geometry / sampled survey';
  mesh.updateWorldMatrix(true,false);m.matrixAutoUpdate=false;m.matrix.copy(mesh.matrixWorld);
  proxy.add(m);container.push(m);return m;
 }
 addGeometry(terrain.ground,local);
 // Reuse existing ACTUAL photographic 18-triangle far geometry/atlas and
 // already validated same 778 source placements, not generated crown cones.
 const rows=canopy?.collisionBounds??[],models=canopy?.batches,batches=[];
 if(rows.length&&models instanceof Map){
  // Both the original tile layout and the revised actual fir/pine-oriented
  // source-card atlas are consumed from the live canopy. No embedded copy.
  const species=models.has('far-fir')&&models.has('far-pine');
  if((models.has('far-fir')||models.has('far-pine'))&&!species)throw Error('Incomplete revised far reflection inventory');
  const specs=species?['fir','pine'].map(kind=>({key:'far-'+kind,rows:rows.filter(r=>r.kind===kind)})):[0,1,2].map(tile=>({key:'far-'+tile,rows:rows.filter(r=>r.tile===tile)}));
  for(const {key,rows:rs} of specs){
   const old=models.get(key);
   if(!rs.length)continue;
   if(!old?.geometry||!old.material?.map)throw Error('Actual reflection canopy batch unavailable: '+key);
   const proxyMat=own(new T.MeshLambertMaterial({name:'Actual photographic reflection crowns',map:old.material.map,alphaTest:old.material.alphaTest??.25,side:T.DoubleSide,color:old.material.color??0xc5d4c6,depthWrite:true,clippingPlanes:clip}));
   proxyMat.toneMapped=false;
   const g=old.geometry,m=new T.InstancedMesh(g,proxyMat,rs.length),white=new T.Color();
   for(let i=0;i<rs.length;i++){
    const r=rs[i],nearTop=models.get(r.kind+'-near')?.geometry?.boundingBox?.max.y??(r.kind==='pine'?1.015175461769104:1);
    m.setMatrixAt(i,matrixFor(r,g,nearTop));m.setColorAt(i,white.setScalar(r.tint));
   }
   m.name='Reflection crown LOD '+key.slice(4);m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();proxy.add(m);local.push(m);batches.push(m);
  }
  if(batches.reduce((n,m)=>n+m.count,0)!==rows.length)throw Error('Incomplete source reflection crown inventory');
 }else if(rows.length)throw Error('Unsupported actual canopy reflection interface');
 const sum=arr=>arr.reduce((n,m)=>n+faces(m.geometry)*(m.isInstancedMesh?m.count:1),0);
 if(sum(local)>lakeReflectionBudget.localFaces)throw Error('Reflection local triangle budget exceeded');
 let externalMaterialStart=owned.length;
 function setExterior(meshes=[]){
  if(!Array.isArray(meshes)||meshes.length>lakeReflectionBudget.exteriorDraws||new Set(meshes).size!==meshes.length||meshes.includes(terrain.ground)||meshes.some(m=>!m?.isMesh||m.isInstancedMesh||!m.geometry?.attributes?.position)||sum(meshes)>lakeReflectionBudget.exteriorFaces)throw Error('Reflection exterior budget or interface mismatch');
  for(const m of exterior)proxy.remove(m);exterior.length=0;
  for(const m of owned.splice(externalMaterialStart))m.dispose();
  for(const m of meshes)addGeometry(m,exterior);
 }
 const bg=new T.Color(0xa6b9c6),fogColor=new T.Color(),keyDir=new T.Vector3(.3,.8,.4),keyRGB=new T.Color(),fillRGB=new T.Color(),irr=new T.Vector3(),up=new T.Vector3(0,1,0);
 function syncLight(){
  const h=source.children.find(m=>m.isHemisphereLight),d=source.children.find(m=>m.isDirectionalLight),p=source.children.find(m=>m.isLightProbe);
  if(h){hemi.color.copy(h.color);hemi.groundColor.copy(h.groundColor);hemi.intensity=h.intensity;hemi.position.copy(h.position);}
  else{hemi.color.set(0xc9e0f5);hemi.groundColor.set(0x534c3a);hemi.intensity=1.25;}
  if(d){key.color.copy(d.color);key.intensity=d.intensity;d.getWorldPosition(key.position);d.target.getWorldPosition(key.target.position);}
  else{key.color.set(0xffead2);key.intensity=2.1;key.position.set(-95,130,-70);key.target.position.set(0,0,0);}
  keyDir.subVectors(key.position,key.target.position).normalize();
  keyRGB.copy(key.color).multiplyScalar(key.intensity);fillRGB.copy(hemi.color).multiplyScalar(hemi.intensity);
  if(p){irradianceProbe.sh.copy(p.sh);irradianceProbe.intensity=p.intensity;p.sh.getIrradianceAt(up,irr).multiplyScalar(p.intensity);fillRGB.r+=Math.max(0,irr.x);fillRGB.g+=Math.max(0,irr.y);fillRGB.b+=Math.max(0,irr.z);}
  else{irradianceProbe.intensity=0;}
  if(source.fog?.isFog){if(!proxy.fog?.isFog)proxy.fog=new T.Fog(source.fog.color,source.fog.near,source.fog.far);proxy.fog.color.copy(source.fog.color);proxy.fog.near=source.fog.near;proxy.fog.far=source.fog.far;}
  else if(source.fog?.isFogExp2){if(!proxy.fog?.isFogExp2)proxy.fog=new T.FogExp2(source.fog.color,source.fog.density);proxy.fog.color.copy(source.fog.color);proxy.fog.density=source.fog.density;}
  else proxy.fog=null;
  if(source.background?.isColor)bg.copy(source.background);
  if(source.fog?.color)fogColor.copy(source.fog.color);else fogColor.copy(bg);
  return {keyDir,keyRGB,fillRGB,bg,fogColor,signature:[...keyDir.toArray(),...keyRGB.toArray(),...fillRGB.toArray(),...hemi.groundColor.toArray(),...irradianceProbe.sh.coefficients.flatMap(v=>v.toArray()).map(x=>x*irradianceProbe.intensity),...fogColor.toArray(),proxy.fog?.near??0,proxy.fog?.far??0,proxy.fog?.density??0].map(v=>Math.round(v*4096)).join(',')};
 }
 function dispose(){for(const m of batches)m.dispose?.();for(const a of owned)a.dispose();proxy.clear();}
 return {scene:proxy,syncLight,setExterior,dispose,get localFaces(){return sum(local);},get exteriorFaces(){return sum(exterior);},get trees(){return batches.reduce((n,m)=>n+m.count,0);},get proxyDraws(){return local.length+exterior.length;}};
}

export async function createBraiesLake(source,terrainData,terrain,{renderer,canopy=null,skyGLSL=null,skyUniforms=null,exteriorMeshes=[],outerData=null}={}){
 if(!renderer?.capabilities?.isWebGL2||!terrain?.water?.isMesh)throw Error('Native lake unavailable');
 const mesh=terrain.water,original=mesh.material,planeY=terrainData.survey.provisionalWaterLocalY;
 if(!Number.isFinite(planeY)||!mesh.geometry.userData.provisional)throw Error('Provisional water geometry required');
 let proxy,rt,distanceTex,outerDistanceTex,mat,outerWater=null,outerClosure=null;
 try{
  const scans=await loadGroundScans();
  if(!scans?.color?.isDataArrayTexture)throw Error('Real ground photo array unavailable');
  const dist=encodeShoreDistance(terrainData);
  const localDistance=distanceTexture(dist);distanceTex=localDistance.tex;
  proxy=createLakeReflectionProxy(source,terrain,canopy,planeY);
  proxy.setExterior(exteriorMeshes);
  rt=new T.WebGLRenderTarget(lakeReflectionBudget.width,180,{format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:true,stencilBuffer:false,samples:0});
  const u=Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog),{lakeReflectionMap:{value:rt.texture},lakeShoreDistance:{value:distanceTex},lakeGroundColor:{value:scans.color},lakeReflectionVP:{value:new T.Matrix4()},lakeDistanceBounds:{value:localDistance.bounds.clone()},lakeReflectionFresh:{value:0},lakeReflectionReady:{value:0},lakeClock:{value:0},lakePlaneY:{value:planeY},lakeKeyDirection:{value:new T.Vector3()},lakeKeyColor:{value:new T.Color()},lakeFillColor:{value:new T.Color()},lakeFallbackSky:{value:new T.Color()},lakeFallbackHorizon:{value:new T.Color()}},skyUniforms??{});
  mat=new T.ShaderMaterial({name:'Braies surveyed reflection and optical shoreline',uniforms:u,vertexShader:lakeVertexShader,fragmentShader:lakeFragmentShader(skyGLSL??defaultSkyGLSL),fog:true,depthWrite:true,depthTest:true});
  const mirror=new T.PerspectiveCamera(),frustum=new T.Frustum(),m=new T.Matrix4(),pos=new T.Vector3(),rot=new T.Quaternion(),saveColor=new T.Color(),saveViewport=new T.Vector4(),saveScissor=new T.Vector4();
  let enabled=true,failed=false,error=null,last=null,revision=0,lightSig='',passes=0,lastProxyDraws=0,lastProxyTris=0,submissionMs=0,fresh=0;
  mesh.material=mat;
  function beforeRender(camera,time,{force=false}={}){
   if(!enabled||failed)return false;
   try{
    const lighting=proxy.syncLight();
    if(lighting.signature!==lightSig){revision++;lightSig=lighting.signature;}
    u.lakeKeyDirection.value.copy(skyUniforms?.braiesSunDirection?.value?.isVector3?skyUniforms.braiesSunDirection.value:lighting.keyDir).normalize();u.lakeKeyColor.value.copy(lighting.keyRGB);u.lakeFillColor.value.copy(lighting.fillRGB);
    u.lakeFallbackSky.value.copy(lighting.bg).multiplyScalar(.96);u.lakeFallbackHorizon.value.copy(lighting.fogColor);
    u.lakeClock.value=finite(time)?time%4096:0;
    camera.updateMatrixWorld(true);camera.getWorldPosition(pos);camera.getWorldQuaternion(rot);
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!force&&!frustum.intersectsObject(mesh)&&!(outerWater?.visible&&frustum.intersectsObject(outerWater))){fresh=0;u.lakeReflectionFresh.value=0;return false;}
    if(pos.y<=planeY+.04){fresh=0;u.lakeReflectionFresh.value=0;return false;}
    const motion=reflectionMotion(last,pos,rot,time,revision,camera.aspect);
    fresh=motion.stale;u.lakeReflectionFresh.value=fresh;
    if(!force&&!motion.refresh)return false;
    const h=clamp(Math.round(lakeReflectionBudget.width/camera.aspect),lakeReflectionBudget.minHeight,lakeReflectionBudget.maxHeight);
    if(rt.height!==h){rt.setSize(lakeReflectionBudget.width,h);u.lakeReflectionReady.value=0;}
    mirroredLakeCamera(camera,planeY,mirror);
    const oldTarget=renderer.getRenderTarget(),oldAlpha=renderer.getClearAlpha(),oldAuto=renderer.autoClear,oldClip=renderer.localClippingEnabled,oldScissorTest=renderer.getScissorTest();
    renderer.getClearColor(saveColor);renderer.getViewport(saveViewport);renderer.getScissor(saveScissor);
    const t0=performance.now();
    try{
     renderer.localClippingEnabled=true;renderer.autoClear=true;renderer.setRenderTarget(rt);renderer.setScissorTest(false);renderer.setClearColor(0,0);
     renderer.render(proxy.scene,mirror);
     lastProxyDraws=renderer.info.render.calls;lastProxyTris=renderer.info.render.triangles;
     if(lastProxyDraws>proxy.proxyDraws||lastProxyTris>proxy.localFaces+proxy.exteriorFaces)throw Error('Reflection pass exceeds verified proxy inventory');
    }finally{
     renderer.setRenderTarget(oldTarget);renderer.setViewport(saveViewport);renderer.setScissor(saveScissor);renderer.setScissorTest(oldScissorTest);renderer.setClearColor(saveColor,oldAlpha);renderer.autoClear=oldAuto;renderer.localClippingEnabled=oldClip;
    }
    submissionMs=performance.now()-t0;
    u.lakeReflectionVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    u.lakeReflectionReady.value=1;fresh=1;u.lakeReflectionFresh.value=1;
    last={position:pos.clone(),quaternion:rot.clone(),time,revision,aspect:camera.aspect};passes++;
    return true;
   }catch(e){rollback(e);return false;}
  }
  function rollback(e='Native reflection shader unavailable'){failed=true;error=String(e?.message??e);enabled=false;mesh.material=original;if(outerWater)outerWater.visible=false;if(outerClosure)outerClosure.visible=false;u.lakeReflectionReady.value=0;}
  function invalidate(){last=null;u.lakeReflectionReady.value=0;}
  function setEnabled(v,{keepContinuation=false}={}){if(failed&&v)throw Error('Failed water cannot be re-enabled');enabled=!!v;mesh.material=enabled?mat:original;
   if(outerWater){outerWater.visible=enabled||keepContinuation;outerWater.material=mesh.material;outerClosure.visible=outerWater.visible;}invalidate();
  }
  function setExteriorWater(data){
   if(outerWater){source.remove(outerWater,outerClosure);outerWater.geometry.dispose();outerClosure.geometry.dispose();outerWater=null;outerClosure=null;outerDistanceTex.dispose();outerDistanceTex=null;u.lakeShoreDistance.value=distanceTex;u.lakeDistanceBounds.value.copy(localDistance.bounds);}
   if(!data){invalidate();return;}
   let g,c,d;
   try{
    g=createOuterLakeGeometry(terrainData,data);c=createOuterLakeClosure(terrainData,data);d=distanceTexture(encodeWholeLakeDistance(terrainData));
    outerDistanceTex=d.tex;outerWater=new T.Mesh(g,enabled?mat:original);outerClosure=new T.Mesh(c,terrain.shore.material);
    outerWater.name='Visual-only official S128 exterior continuation (provisional existing plane)';outerClosure.name='Visual-only exterior provisional shore closure';
    outerWater.visible=enabled;outerClosure.visible=enabled;source.add(outerWater,outerClosure);u.lakeShoreDistance.value=outerDistanceTex;u.lakeDistanceBounds.value.copy(d.bounds);invalidate();
   }catch(e){g?.dispose();c?.dispose();d?.tex.dispose();throw e;}
  }
  function setExteriorReflection(meshes){proxy.setExterior(meshes);revision++;}
  function dispose(){mesh.material=original;setExteriorWater(null);distanceTex.dispose();rt.dispose();mat.dispose();proxy.dispose();}
  function diagnostics(){return {enabled,failed,error,provisional:true,bathymetry:false,planeY,passes,localFaces:proxy.localFaces,exteriorFaces:proxy.exteriorFaces,reflectedTrees:proxy.trees,proxyDraws:proxy.proxyDraws,lastProxyDraws,lastProxyTris,submissionMs,reflectionSize:[rt.width,rt.height],fresh,sharedSky:!!skyGLSL,maxSamplers:skyGLSL?4:3,cacheIntervalSeconds:lakeReflectionBudget.minInterval,sourceWaterFaces:faces(mesh.geometry),outerWaterFaces:outerWater?faces(outerWater.geometry):0,outerClosureFaces:outerClosure?faces(outerClosure.geometry):0,outerOfficialAreaM2:outerWater?.geometry.userData.officialAreaM2??0,continuationVisible:!!outerWater?.visible,distanceTextureSize:[u.lakeShoreDistance.value.image.width,u.lakeShoreDistance.value.image.height],clock:u.lakeClock.value};}
  if(outerData)setExteriorWater(outerData);
  return {material:mat,original,beforeRender,setEnabled,invalidate,setExteriorReflection,setExteriorWater,diagnostics,rollback,dispose,reflectionTarget:rt,get exteriorWater(){return outerWater;},get exteriorClosure(){return outerClosure;},setTime:t=>{u.lakeClock.value=t;}};
 }catch(e){mesh.material=original;if(outerWater){source.remove(outerWater,outerClosure);outerWater.geometry.dispose();outerClosure.geometry.dispose();}proxy?.dispose();rt?.dispose();distanceTex?.dispose();outerDistanceTex?.dispose();mat?.dispose();throw e;}
}
