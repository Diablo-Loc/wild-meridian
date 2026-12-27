// Opaque close pass terrain with one shared physical mineral finish on the
// existing road and adjacent ground. No stacked decal and no guessed height.
import * as T from './vendor/three.module.min.js';
import {applyApronAnchorRows} from './apron-anchor-rows.mjs';
import {roadX,roadHeight,terrain,smooth,fb,noise,seedRand,clamp,HALF} from './world.mjs';
import {roadSkinHeight} from './road.mjs';
import {surface as naturalSurface} from './materials.mjs';
export const region=Object.freeze({z0:574,z1:698,left:-46,right:18,steps:36});
const fade=(a,b,t)=>1-smooth(a,b,t),mix=(a,b,t)=>a+(b-a)*t;
export function passWeight(x,z){
 const d=x-roadX(z),b=region;
 return smooth(b.z0,b.z0+15,z)*fade(b.z1-15,b.z1,z)*smooth(b.left,b.left+13,d)*fade(b.right-9,b.right,d);
}
export function roadSection(x,z){
 const a=-HALF+Math.floor((z+HALF)/5)*5,b=a+5,t=(z-a)/5;
 const X=roadX(a),Y=roadX(b),axis=mix(X,Y,t);
 const ripple=mix((fb(X/67,a/21)-.5)*.43,(fb(Y/67,b/21)-.5)*.43,t);
 const d=x-axis,edge=5.48+ripple,ad=Math.abs(d);
 const off=ad>5?mix(5,5.48,clamp((ad-5)/(edge-5),0,1)):ad;
 return {axis,d,ad,edge,height:mix(roadSkinHeight(a,off),roadSkinHeight(b,off),t),lip:mix(roadSkinHeight(a,5.48),roadSkinHeight(b,5.48),t)};
}
export function passGroundHeight(x,old,z){
 const w=passWeight(x,z);if(!w)return old;
 const r=roadSection(x,z),d=r.ad,mound=fb(x*.41+13,z*.39-8),chips=noise(x*1.2-3,z*1.1+7);
 // Original road remains fixed. Raise the graded depression into a
 // contiguous gravel shoulder 2cm below the actual 5m road skin.
 const limit=r.lip-.020,margin=d-r.edge;
 const join=limit-.030*smooth(.4,2.2,margin);
 const bank=terrain(x,z)+.025+.12*(mound-.46)+.04*(chips-.5);
 const rise=mix(join,bank,smooth(.45,2.7,margin));
 const carry=smooth(2.7,4.5,d)*fade(9.2,15.7,d);
 // Centimetre-scale breakup and shallow organic hummocks further from the pavement.
 const micro=(.045*(mound-.5)+.032*(chips-.5))*smooth(6.7,10.5,d)+.12*smooth(.46,.81,mound)*smooth(12.,17.,d);
 let h=mix(old,rise,carry*w)+micro*w*(1-carry);
 if(d<=r.edge+.25)h=Math.min(h,r.lip-.018);
 return h;
}
function windows(g,zone){
 const P=g.attributes.position,n=Math.round(Math.sqrt(P.count)),out=[];
 for(let j=0;j<n-1;j++){
  const za=P.getZ(j*n),zb=P.getZ((j+1)*n);
  if(zb<=zone.z0||za>=zone.z1)continue;
  // The road axis is C1; sample at 3 m and pad by 3 m, beyond its max derivative.
  let lo=Infinity,hi=-Infinity;
  for(let z=za;z<=zb+3;z+=3){const X=roadX(Math.min(z,zb));lo=Math.min(lo,X);hi=Math.max(hi,X);}
  for(let i=0;i<n-1;i++)if(P.getX(i+1)>lo+zone.left-3&&P.getX(i)<hi+zone.right+3)out.push([i,j]);
 }
 return out;
}
function* buildPass(g,zone){
 const P=g.attributes.position,n=Math.round(Math.sqrt(P.count)),N=zone.steps;
 if(n*n!==P.count||g.index.count!==6*(n-1)**2)throw Error('soil needs the indexed terrain lattice');
 const names=Object.keys(g.attributes),attrs=Object.fromEntries(names.map(k=>[k,[]]));
 const cells=windows(g,zone),holes=new Set(),tri=[],grids=new Map();
 const source=g.index.array,geo=new T.BufferGeometry(),base=new T.BufferGeometry();
 for(const k of names)base.setAttribute(k,g.attributes[k]);
 for(const [i,j] of cells){
  const key=j*(n-1)+i;holes.add(key);const start=attrs.position.length/3;
  const a=i+n*j,b=a+1,c=a+n,d=c+1;
  const minX=P.getX(a),minZ=P.getZ(a),dx=P.getX(b)-minX,dz=P.getZ(c)-minZ,heights=[];
  for(let V=0;V<=N;V++)for(let U=0;U<=N;U++){
   const u=U/N,v=V/N,upper=U+V>N;
   const ids=upper?[d,c,b]:[a,b,c],ws=upper?[u+v-1,1-u,1-v]:[1-u-v,u,v];
   for(const k of names){
    const A=g.attributes[k],w=A.itemSize;
    for(let h=0;h<w;h++)attrs[k].push(ws[0]*A.array[ids[0]*w+h]+ws[1]*A.array[ids[1]*w+h]+ws[2]*A.array[ids[2]*w+h]);
   }
   const end=attrs.position.length,x=attrs.position[end-3],z=attrs.position[end-1],h=attrs.position[end-2],field=[0,0,0,passGroundHeight(x,h,z)-h];
   const raised=h+field[3];attrs.position[end-2]=raised;heights.push(raised);
   // Preserve the original interpolated normal exactly when the lift is zero.
   if(Math.abs(field[3])>.00001){
    const gx=(passGroundHeight(x+.24,h,z)-passGroundHeight(x-.24,h,z))/.48;
    const gz=(passGroundHeight(x,h,z+.24)-passGroundHeight(x,h,z-.24))/.48;
    const j=attrs.normal.length-3;attrs.normal[j]-=gx*attrs.normal[j+1];attrs.normal[j+2]-=gz*attrs.normal[j+1];
   }
   if(U<N&&V<N){const A=start+V*(N+1)+U,B=A+1,C=A+N+1;tri.push(A,C,B,B,C,C+1);}
  }
  grids.set(key,{minX,minZ,dx,dz,heights});
  yield; // Build at most one lattice cell between bounded frame slices.
 }
 const remaining=[];
 for(let q=0;q<source.length;q+=6)if(!holes.has(q/6))for(let k=0;k<6;k++)remaining.push(source[q+k]);
 for(const k of names)geo.setAttribute(k,new T.Float32BufferAttribute(attrs[k],g.attributes[k].itemSize));
 geo.setIndex(tri);geo.computeBoundingSphere();base.setIndex(remaining);
 const xs=Array.from({length:n},(_,i)=>P.getX(i)),zs=Array.from({length:n},(_,j)=>P.getZ(n*j));
 const find=(a,v)=>{let lo=0,hi=a.length-1;while(hi-lo>1){const m=(hi+lo)>>1;if(a[m]<=v)lo=m;else hi=m;}return lo;};
 function at(x,z){
  const D=grids.get(find(zs,z)*(n-1)+find(xs,x));if(!D)return undefined;
  const U=clamp((x-D.minX)/D.dx*N,0,N),V=clamp((z-D.minZ)/D.dz*N,0,N);
  const i=Math.min(N-1,Math.floor(U)),j=Math.min(N-1,Math.floor(V)),u=U-i,v=V-j,k=i+(N+1)*j,H=D.heights;
  return u+v<=1?H[k]*(1-u-v)+H[k+1]*u+H[k+N+1]*v:H[k+N+2]*(u+v-1)+H[k+N+1]*(1-u)+H[k+1]*(1-v);
 }
 return {base,geo,at,cells:holes.size,triangles:tri.length/3};
}
export function refinePass(geometry,zone=region){
 const build=buildPass(geometry,zone);let step;do{step=build.next();}while(!step.done);return step.value;
}
const glsl=`
float closeMask(vec2 p,float d){
 return smoothstep(574.,589.,p.y)*(1.-smoothstep(683.,698.,p.y))*smoothstep(-46.,-33.,d)*(1.-smoothstep(9.,18.,d));
}
float mineralMask(vec2 p,float ad){
 float rim=7.1+.73*sin(p.y*.83+.55*sin(p.y*1.9))+.44*sin(p.x*3.1+p.y*2.3);
 return (1.-smoothstep(max(5.80,rim-1.),max(7.0,rim+1.55),ad))*smoothstep(3.78,4.53,ad);
}
`;
const woodSoil=`
 vec2 earthUV=vec2(.84*cp.x+.543*cp.y,-.543*cp.x+.84*cp.y)/2.;
 vec2 needleUV=vec2(-cp.y,cp.x)/2.;
 vec3 earth=texture2D(wmFirEarthColor,earthUV).rgb;
 vec3 needles=texture2D(wmFirNeedleColor,needleUV).rgb;
 vec3 turf=texture2D(wmMeadowColor,cp/2.).rgb;
 vec2 dirtN=texture2D(wmFirEarthNormal,earthUV).xy*2.-1.;
 vec2 needleN=texture2D(wmFirNeedleNormal,needleUV).xy*2.-1.;
 vec2 turfN=texture2D(wmMeadowNormal,cp/2.).xy*2.-1.;
 float pockets=.5+.19*sin(cp.x*.81+cp.y*.37)+.17*sin(cp.x*1.27-cp.y*.74)+.13*sin(cp.x*2.9+cp.y*1.75);
 float leaves=smoothstep(.29,.70,pockets);
 float moss=smoothstep(.55,.86,pockets+.40*(turf.g-.12))*smoothstep(8.,12.,cad)*.73;
 float rocky=(1.-smoothstep(.28,.52,pockets+.23*(needles.r-.12)))*.78;
 vec3 soil=mix(earth*vec3(1.50,1.32,1.11),needles*vec3(.91,.82,.69),leaves);
 soil=mix(soil,cr*vec3(1.18,1.08,.98),rocky);
 soil=mix(soil,turf*vec3(.75,.88,.55),moss);
 float gravel=mineralMask(cp,cad);
 vec2 organicN=mix(mix(vec2(.84*dirtN.x-.543*dirtN.y,.543*dirtN.x+.84*dirtN.y),vec2(needleN.y,-needleN.x),leaves),turfN,moss);
 closeN=mix(mix(organicN,stoneN.xy,rocky),mineralN,gravel);
 vec3 washed=mix(soil,stoneBase,gravel);
 diffuseColor.rgb=mix(diffuseColor.rgb,washed*cavity,closeW);
 roughnessFactor=mix(roughnessFactor,mix(.985,mix(.88,.995,stoneR),gravel),closeW);
`;
function installMaterial(material,source,isGround,enabled,enhance){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);if(!shader.uniforms.wmShoulderPhoto)return;
  shader.uniforms.wmCloseEnable=enabled;
  if(!isGround){shader.uniforms.wmCloseStoneColor={value:source.map};shader.uniforms.wmCloseStoneNormal={value:source.normalMap};shader.uniforms.wmCloseStoneRough={value:source.roughnessMap};}
  shader.fragmentShader='uniform float wmCloseEnable;\n'+(isGround?'':'uniform sampler2D wmCloseStoneColor,wmCloseStoneNormal,wmCloseStoneRough;\n')+glsl+shader.fragmentShader;
  let code=`
   vec2 cp=vWmShoulderWorld;float cd=cp.x-wmShoulderAxis(cp),cad=abs(cd);
   float closeW=closeMask(cp,cd)*wmCloseEnable ROADFACTOR;
   vec2 closeN=vec2(0.);
   if(closeW>.001){
    vec2 minUV=cp/3.2;
    vec3 cr=texture2D(COLOR,minUV).rgb;
    vec3 fine=texture2D(wmShoulderPhoto,cp/3.).rgb;
    vec3 stoneBase=cr*vec3(2.05,2.04,2.02)*clamp(.70+(fine.r-.33)*1.1,.57,1.30);
    vec3 stoneN=texture2D(NORMAL,minUV).xyz*2.-1.;
    vec2 mineralN=mix(stoneN.xy,(fine.gb*2.-1.),.20);
    float cavity=.78+.22*clamp(.4+stoneN.z*.9,0.,1.);
    float stoneR=texture2D(ROUGH,minUV).r;
    COMPOSITION
   }
   #include <normal_fragment_begin>
  `;
  code=code.replace('ROADFACTOR',isGround?(shader.uniforms.wmWideFloorEnabled?'*(1.-wmWideFloor)':''):'*stone*smoothstep(3.78,4.63,offset)').replace('COLOR',isGround?'map':'wmCloseStoneColor').replace('NORMAL',isGround?'normalMap':'wmCloseStoneNormal').replace('ROUGH',isGround?'roughnessMap':'wmCloseStoneRough')
   .replace('COMPOSITION',isGround?woodSoil:'diffuseColor.rgb=mix(diffuseColor.rgb,stoneBase*cavity,closeW*mineralMask(cp,cad));roughnessFactor=mix(roughnessFactor,mix(.88,.995,stoneR),closeW);closeN=mineralN;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',code).replace('#include <clearcoat_normal_fragment_begin>',`
   if(closeW>.001)normal=normalize(mix(normal,normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3(closeN.x,0.,-closeN.y)*.85),closeW));
   #include <clearcoat_normal_fragment_begin>
  `);
  if(enhance)shader.fragmentShader=enhance(shader.fragmentShader);
 };
 material.customProgramCacheKey=()=>key+':pass-physical-ground-1:'+Number(isGround)+(enhance?':gravel-scan-normal-v1':'');material.needsUpdate=true;
}
function fragments(scene,patch,rocks){
 const cap=130,geo=new T.IcosahedronGeometry(1,1),P=geo.attributes.position,N=geo.attributes.normal,C=[];
 for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),r=.95+.095*Math.sin(x*6.9+z*5.7)+.055*Math.sin(y*8.3-x*5.6);P.setXYZ(i,x*r,y*r,z*r);const mag=Math.hypot(x,y,z);N.setXYZ(i,x/mag,y/mag,z/mag);const c=.71+.26*smooth(-.66,.65,y)+.035*Math.sin(3*x+6*z);C.push(c,c,c);}
 geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
 const m=new T.InstancedMesh(geo,naturalSurface('mossy_rock',{vertexColors:true,color:0xe4dbca,relief:.26,roughness:1}),cap);m.name='Grounded mountain road gravel grains';m.count=0;m.visible=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);
 const near=rocks.filter(([x,,z])=>z>550&&z<722&&Math.abs(x-roadX(z))<56),pal=[0xd6cbb2,0xb8b19e,0xd9cdbc,0xd2cdbf,0xbdbbb0,0xb8af9a,0xd8d2c9];
 const p=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),s=new T.Vector3(),M=new T.Matrix4(),col=new T.Color();let X0=Infinity,Z0=Infinity;
 return {get count(){return m.count;},hide(){m.visible=false;m.count=0;X0=Infinity;},update(x,z){
  if(Math.hypot(x-X0,z-Z0)<2.3)return;X0=x;Z0=z;const out=[],R=15,u=.72;
  for(let j=Math.floor((z-R)/u);j<=Math.floor((z+R)/u);j++)for(let i=Math.floor((x-R)/u);i<=Math.floor((x+R)/u);i++){
   const rnd=seedRand(Math.imul(i+350,17123)^Math.imul(j+500,57493)),cx=(i+rnd())*u,cz=(j+rnd())*u,d=Math.abs(cx-roadX(cz));
   if(d<4.62||d>24||passWeight(cx,cz)<.40)continue;
   const bank=fb(cx*.61,cz*.43),band=fade(7.6,12.5,d);if(rnd()>.28+.59*band+.22*bank)continue;
   const n=band>.5?4:2;
   for(let k=0;k<n;k++){
    const X=cx+(rnd()-.5)*u,Z=cz+(rnd()-.5)*u,dist=Math.hypot(X-x,Z-z),r=roadSection(X,Z);
    if(r.ad<4.66||dist>R||near.some(([rx,,rz,sz])=>Math.hypot(rx-X,rz-Z)<sz+.15))continue;
    const f=band>.5?.075:.145,rad=.018+rnd()**2.4*f,sy=rad*(.39+.42*rnd()),h=r.ad<r.edge?r.height:patch.at(X,Z);
    if(!Number.isFinite(h))continue;
    out.push([dist,X,h+sy*.25,Z,rad,sy,rad*(.55+.43*rnd()),rnd()*Math.PI*2,Math.floor(rnd()*pal.length)]);
   }
  }
  out.sort((a,b)=>a[0]-b[0]);m.count=Math.min(cap,out.length);m.visible=m.count>0;
  for(let i=0;i<m.count;i++){const [,x,y,z,w,h,l,a,c]=out[i];m.setMatrixAt(i,M.compose(p.set(x,y,z),q.setFromAxisAngle(axis,a),s.set(w,h,l)));m.setColorAt(i,col.setHex(pal[c]));}
  m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(m.count)m.computeBoundingSphere();
 }};
}
// Preserve existing authored paths and every placement seed. Only the
// vertical translation of known ground-based instanced details is updated.
// When they recycle their LOD instances, a new matrix version becomes base.
export function groundAnchorSync(scene,base,surface){
 const saved=new WeakMap(),names=/^(Pass apron .*|Pass forest grass .*|Forest floor (grasses|ferns|low leaves)|Mature forest (twig litter|mineral grains)|Local shoulder crushed stone|Local verge grass|Camera-local meadow blades|Roadside grass|East apron herb (grass|weed|fern))$/;
 return active=>{
  for(const m of scene.children){
   if(!m.isInstancedMesh||!(names.test(m.name)||m.userData.wmOldGrowthAnchor===true))continue;
   // Eastern apron roots are authored once and have stable IDs across
   // the optional sward worker and every camera-driven compact prefix.
   // Keep their true Y tied to the canonical base, not an upload version.
   if(applyApronAnchorRows(m,active,(x,y,z)=>{
    if(passWeight(x,z)<.001||roadSection(x,z).ad<5.70)return y;
    const previous=base(x,z),next=surface(x,z,previous),delta=next-previous;
    return Number.isFinite(delta)&&Math.abs(delta)>=.0005?y+delta:y;
   }))continue;
   const attr=m.instanceMatrix,a=attr.array,old=saved.get(m);
   if(old&&old.version===attr.version&&old.active===active)continue;
   if(!active){
    if(old&&old.version===attr.version){for(const [i,y] of old.rows)a[i+13]=y;if(old.rows.length)attr.needsUpdate=true;}
    saved.delete(m);continue;
   }
   const rows=[];
   for(let i=0;i<m.count*16;i+=16){
    const x=a[i+12],z=a[i+14],y=a[i+13];if(passWeight(x,z)<.001||roadSection(x,z).ad<5.70)continue;
    const previous=m.name==='Roadside grass'?terrain(x,z):base(x,z),next=surface(x,z,previous),delta=next-previous;
    if(!Number.isFinite(delta)||Math.abs(delta)<.0005)continue;rows.push([i,y]);a[i+13]=y+delta;
   }
   if(rows.length)attr.needsUpdate=true;saved.set(m,{version:attr.version,active,rows});
  }
 };
}
export function createPassGround(scene,mesh,roadMesh,ground,rocks,ready,specializer=null,humusReady=()=>false,compatibility=()=>null){
 const original=mesh.geometry,material=mesh.material,roadSource=roadMesh.material,order=mesh.renderOrder,enabled={value:0};let active=false,patch,grit,build,failed=false,installed=false,split=null,attemptVersion=-1;
 const height=(x,z,base)=>{if(!active||passWeight(x,z)<.001)return base;const r=roadSection(x,z),y=patch.at(x,z);return r.ad<=r.edge?r.height:Number.isFinite(y)?y:base;};
 const syncAnchors=groundAnchorSync(scene,ground,height);
 function off(){if(active){mesh.geometry=original;mesh.material=compatibility()?.material()??material;mesh.renderOrder=order;grit?.hide();active=false;}enabled.value=0;compatibility()?.close(false);}
 function checkSplit(){
  if(compatibility()?.active||!specializer||!humusReady()||!active)return;
  // Only try the once-built geometry when material dependencies have
  // actually changed. Never repartition for a camera move or an LOD change.
  if(!split&&attemptVersion!==material.version){
   attemptVersion=material.version;split=specializer.createTerrainSplit(patch.joined,material);
  }
  if(!split)return;
  split.sync();
  if(mesh.geometry!==split.geo){
   mesh.geometry=split.geo;mesh.material=split.materials;
   // Three sorts opaque groups by material ID. Keep all three terrain
   // draws adjacent at the original place immediately after the sky.
   mesh.renderOrder=-10;
  }
 }
 return {get active(){return active;},get state(){return failed?'fallback':active?'ready':build?'loading':'idle';},get triangles(){return active?patch.triangles-2*patch.cells+(grit?.count??0)*80:0;},get pebbleCount(){return grit?.count??0;},
  surface:height,sync(){syncAnchors(active);},
  footing(x,z,old){
   if(!active)return old;const w=passWeight(x,z),r=roadSection(x,z);if(!w||r.ad<=4.0)return old;
   const y=r.ad<=r.edge?r.height:patch.at(x,z);return Number.isFinite(y)?mix(old,y,w*smooth(4.0,4.8,r.ad)):old;
  },
  update(x,z){
   if(failed||z<558||z>727||Math.abs(x-roadX(z))>65||!ready()||(!compatibility()?.active&&(!material.map?.image||!material.normalMap?.image||!material.roughnessMap?.image))){off();return;}
   try{
    if(!patch){
     build??=buildPass(original,region);const until=performance.now()+4;
     let v;for(let i=0;i<4;i++){v=build.next();if(v.done||performance.now()>until)break;}if(!v.done)return;patch=v.value;
    }
    if(!installed){installMaterial(material,material,true,enabled,specializer?.enhanceGravelShader);installMaterial(roadSource,material,false,enabled,specializer?.enhanceGravelShader);installed=true;}
    if(!active){
     if(!patch.joined){
      const G=new T.BufferGeometry(),len=original.attributes.position.count;
      for(const k of Object.keys(original.attributes)){
       const A=original.attributes[k],B=patch.geo.attributes[k],C=new Float32Array(A.array.length+B.array.length);C.set(A.array);C.set(B.array,A.array.length);G.setAttribute(k,new T.BufferAttribute(C,A.itemSize));
      }
      const idx=new Uint32Array(patch.base.index.count+patch.geo.index.count);idx.set(patch.base.index.array);for(let i=0;i<patch.geo.index.count;i++)idx[patch.base.index.count+i]=len+patch.geo.index.array[i];G.setIndex(new T.BufferAttribute(idx,1));G.computeBoundingSphere();patch.joined=G;
     }
     mesh.geometry=patch.joined;enabled.value=1;active=true;compatibility()?.close(true);
    }
    checkSplit();grit??=fragments(scene,patch,rocks);grit.update(x,z);
   }catch{off();failed=true;}
  }
 };
}
