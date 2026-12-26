// Eroded till terraces of the descent and the compacted earth approach to
// Bến Sương. Replace existing terrain triangles, never float a decal above
// them. The rest of the valley keeps the exact old mesh, maps and renderer.
import * as T from './vendor/three.module.min.js';
import {meadowLeafGeometry} from './understory.mjs';
import {roadX,fb,smooth,clamp,WATER,seedRand} from './world.mjs';
const zones=[
 {id:'descent',z0:168,z1:443,left:-48,right:46,steps:9,reach:108},
 {id:'bay',z0:-129,z1:-34,left:-24,right:35,steps:4,reach:76}
];
export const soilZones=Object.freeze(zones.map(z=>Object.freeze(z)));
const s=smooth,fall=(a,b,x)=>1-s(a,b,x),minmax=v=>clamp(v,0,1);
// All dimensions in metres. An unbroken grassy strip and the existing
// gravel shoulder separate the deposits from the carriageway. In the bay,
// the two hummocky banks open onto the trail and give way to wet ballast.
export function soilField(zone,x,y,z){
 const d=x-roadX(z),ad=Math.abs(d),wet=y-WATER;
 if(z<=zone.z0||z>=zone.z1||d<=zone.left||d>=zone.right||ad<=6.9||wet<.77)return [0,0,0,0,0];
 const b=zone.id==='bay',noise=fb(x*.094-61,z*.088+13),swirl=fb(x*.278+4,z*.243-21),
  edge=s(zone.z0,zone.z0+(b?9:26),z)*fall(zone.z1-(b?8:21),zone.z1,z)
    *s(zone.left,zone.left+(b?5:12),d)*fall(zone.right-(b?5:13),zone.right,d)*s(6.9,b?9.15:11.1,ad)
    *s(.77,b?1.39:2.4,wet);
 if(edge<.0001)return [0,0,0,0,0];
 let coverage,grit,duff,rise;
 if(b){
  const u=x+299.7,phase=minmax(u/22.5),axis=-85+2.7*Math.sin(phase*Math.PI);
  const across=Math.abs(z-axis)/Math.hypot(1,Math.cos(phase*Math.PI)*.377);
  const along=s(-1,1,u)*fall(16.3,20.5,u); // leave existing boardwalk + lower mineral beach intact
  const path=along*fall(.48,1.33+.34*(swirl-.5),across);
  const bank=along*fall(1.1,5.4+2.3*noise,across)*s(.65,1.30,across);
  const deck=1-s(16.2,18.5,u)*fall(1.85,3.70,Math.abs(z+85));
  // Exact parking apron and approach remain assigned to layby.mjs.
  const parking=d>0?s(-87.3,-85.7,z)*fall(-48,-46,z)*fall(11.3,13.3,d):0;
  const woods=s(.34,.65,noise+.16*Math.cos(z*.18+x*.076));
  coverage=edge*deck*(1-parking)*Math.max(path*.28,bank*(.91+.09*swirl),woods*.74*(1-path));
  grit=minmax(.10+.83*path+.21*swirl-.09*woods);
  duff=minmax(.36+.51*woods+.13*noise-.55*path);
  const knots=s(.32,.71,noise*.48+swirl*.52);
  rise=edge*deck*(1-parking)*(.008+.135*bank*knots+.052*woods*knots)*(1-path);
 }else{
  const side=d<0?-1:1;
  // Sinuous runnel and asymmetrical deposited lip; not parallel asphalt bands.
  const spine=17+5.2*Math.sin(z*.037+side*1.6)+5.3*Math.cos(z*.092+side)+6.3*(noise-.5);
  const cross=ad-spine,run=fall(1.45,5.5+2.4*noise,Math.abs(cross));
  const shoulder=s(.26,.74,.62*noise+.38*swirl+.13*Math.cos(z*.087+side));
  const lobe=s(.30,.73,noise+.13*Math.cos(z*.081+ad*.12));
  const lip=fall(.5,3.8+1.7*noise,Math.abs(cross-4.0));
  coverage=edge*Math.max(.99*run,shoulder*(.30+.64*lobe),.96*lip*lobe);
  grit=minmax(.13+.68*run+.25*swirl-.10*lip);
  duff=minmax(.28+.55*lobe+.20*noise-.46*run);
  rise=edge*(.021*lobe+.255*lip*lobe*(.60+.40*swirl)+.082*shoulder*lobe);
 }
 return [minmax(coverage),grit,duff,rise,edge];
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
function* buildSoil(g,zone){
 const P=g.attributes.position,n=Math.round(Math.sqrt(P.count)),N=zone.steps;
 if(n*n!==P.count||g.index.count!==6*(n-1)**2)throw Error('soil needs the indexed terrain lattice');
 const names=Object.keys(g.attributes),attrs=Object.fromEntries(names.map(k=>[k,[]]));
 const cells=windows(g,zone),holes=new Set(),tri=[],weights=[],grids=new Map();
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
   const end=attrs.position.length,x=attrs.position[end-3],z=attrs.position[end-1],h=attrs.position[end-2],field=soilField(zone,x,h,z);
   const raised=h+field[3];attrs.position[end-2]=raised;heights.push(raised);
   weights.push(field[0],field[1],field[2]);
   // Preserve the original interpolated normal exactly when the lift is zero.
   if(field[3]>.00001){
    const gx=(soilField(zone,x+.24,h,z)[3]-soilField(zone,x-.24,h,z)[3])/.48;
    const gz=(soilField(zone,x,h,z+.24)[3]-soilField(zone,x,h,z-.24)[3])/.48;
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
 geo.setAttribute('tillBlend',new T.Float32BufferAttribute(weights,3));geo.setIndex(tri);geo.computeBoundingSphere();base.setIndex(remaining);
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
export function refineSoil(geometry,zone){
 const build=buildSoil(geometry,zone);let step;do{step=build.next();}while(!step.done);return step.value;
}
function soilMaterial(original){
 const mat=original.clone();
 mat.name='Eroded till, peat and compacted walking earth';
 // Use the reference receiver's current compile chain. Sampling the existing
 // CC0 photos adds zero texture units and no new texture loads.
 mat.onBeforeCompile=function(shader,renderer){
  original.onBeforeCompile.call(original,shader,renderer);
  if(!shader.uniforms.wmFirEarthColor||!shader.uniforms.wmShoulderPhoto)return;
  shader.vertexShader='attribute vec3 tillBlend; varying vec3 vTillBlend;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vTillBlend=tillBlend;');
  shader.fragmentShader='varying vec3 vTillBlend;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
    float tillAmount=0.;vec2 tillMicro=vec2(0.);
    if(vTillBlend.x>.001 && wmFirSoilReady>.5){
      vec2 p=vMeridianGround,earthUV=vec2(.84*p.x+.543*p.y,-.543*p.x+.84*p.y)/2.;
      vec2 leafUV=vec2(-p.y,p.x)/2.;
      vec3 earth=texture2D(wmFirEarthColor,earthUV).rgb;
      vec3 leaf=texture2D(wmFirNeedleColor,leafUV).rgb;
      vec3 gravel=texture2D(wmShoulderPhoto,p/3.).rgb;
      // Sample at the scans' measured scale. Forest litter breaks fine
      // gravel patches into individual stones rather than a smooth ribbon.
      float grain=clamp((gravel.r-.44)*2.6+.76,.32,1.64);
      float load=clamp(vTillBlend.y+(gravel.r-.52)*1.95,0.,1.);
      float organic=clamp(vTillBlend.z+(leaf.g-.24)*.54,0.,1.);
      vec3 loam=mix(earth*vec3(1.48,1.39,1.27),leaf*vec3(1.08,1.06,.93),organic*.76);
      // Enrich contrast at actual aggregate and leaf scales. Retain cold turf
      // islands on the banks instead of laying a flat brown tint over grass.
      vec3 tilled=mix(loam*clamp(.66+1.56*leaf.g,.66,1.55),vec3(.254,.226,.182)*grain,load*.81);
      vec3 turf=texture2D(wmMeadowColor,p/2.).rgb;
      float turfTone=dot(turf,vec3(.22,.66,.12));
      float islands=smoothstep(.36,.68,turfTone+(organic*.30)+.10*sin(.83*p.x+.72*p.y))
                  *(1.-load)*.76;
      tilled=mix(tilled,turf*vec3(.81,.97,.74),islands);
      float ao=1.;
      if(all(greaterThanEqual(wmUV,vec2(0.)))&&all(lessThanEqual(wmUV,vec2(1.))))ao-=texture2D(meridianContact,wmUV).r;
      tillAmount=clamp(vTillBlend.x+(leaf.g-.18)*.55*vTillBlend.x*(1.-vTillBlend.x),0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,tilled*ao,tillAmount);
      roughnessFactor=mix(roughnessFactor,.992,tillAmount);
      vec2 en=texture2D(wmFirEarthNormal,earthUV).xy*2.-1.;
      vec2 ln=texture2D(wmFirNeedleNormal,leafUV).xy*2.-1.;
      // Rotate scan tangents into world X/Z before combining normal detail.
      vec2 dirtN=vec2(.84*en.x-.543*en.y,.543*en.x+.84*en.y);
      tillMicro=mix(mix(dirtN,vec2(ln.y,-ln.x),organic*.76),gravel.gb*2.-1.,load*.87);
    }
    #include <normal_fragment_begin>
   `).replace('#include <clearcoat_normal_fragment_begin>',`
    if(tillAmount>.001)normal=normalize(normal+tillAmount*.45*mat3(viewMatrix)*vec3(tillMicro.x,0.,tillMicro.y));
    #include <clearcoat_normal_fragment_begin>
   `);
 };
 mat.customProgramCacheKey=()=>original.customProgramCacheKey.call(original)+':eroded-till-local-v1';
 return mat;
}
function makeTillStones(scene,rocks){
 const cap=154,geo=new T.IcosahedronGeometry(1,0),P=geo.attributes.position,N=geo.attributes.normal,cols=[];
 for(let k=0;k<P.count;k++){
  const x=P.getX(k),y=P.getY(k),z=P.getZ(k),j=.96+.074*Math.sin(2.3*x-4.1*y+2.9*z);
  P.setXYZ(k,x*j,y*j,z*j);N.setXYZ(k,x,y,z);
  const tone=.52+.48*s(-.73,.66,y);cols.push(tone,tone,tone);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 const mat=new T.MeshStandardMaterial({roughness:.97,vertexColors:true});
 const mesh=new T.InstancedMesh(geo,mat,cap);mesh.name='Loam-embedded till cobbles';
 mesh.visible=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
 let lastX=Infinity,lastZ=Infinity;const p=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),sc=new T.Vector3(),m=new T.Matrix4(),col=new T.Color();
 const shades=[0x69685c,0x898776,0x7c6b56,0xacaa95,0x635b4a,0x9e9985];
 const obstacles=rocks.filter(([x,,z])=>z>145&&z<470&&Math.abs(x-roadX(z))<67);
 return {hide(){mesh.visible=false;mesh.count=0;lastX=Infinity;},update(x,z,patch){
  if(Math.hypot(x-lastX,z-lastZ)<3)return;lastX=x;lastZ=z;const found=[],u=3.3,rad=22;
  for(let j=Math.floor((z-rad)/u);j<=Math.floor((z+rad)/u);j++)for(let i=Math.floor((x-rad)/u);i<=Math.floor((x+rad)/u);i++){
   const r=seedRand(Math.imul(i+200,17123)^Math.imul(j+100,57493));
   if(r()>.55)continue;const cx=(i+r())*u,cz=(j+r())*u,n=1+Math.floor(r()*5);
   for(let k=0;k<n;k++){
    const X=cx+(r()-.5)*2.1,Z=cz+(r()-.5)*1.6,dist=Math.hypot(X-x,Z-z),Y=patch.at(X,Z);
    if(Y===undefined||dist>rad||Math.abs(X-roadX(Z))<10.5)continue;
    const w=soilField(zones[0],X,Y,Z),sz=.034+r()**2*.135;
    if(w[0]<.35||r()>.42+.56*w[1]||obstacles.some(([rx,,rz,rs])=>Math.hypot(X-rx,Z-rz)<rs+.22))continue;
    const h=sz*(.34+.39*r());found.push([dist,X,Y+h*.21,Z,sz,h,sz*(.51+.47*r()),r()*Math.PI*2,Math.floor(r()*shades.length)]);
   }
  }
  found.sort((a,b)=>a[0]-b[0]);mesh.count=Math.min(cap,found.length);mesh.visible=mesh.count>0;
  for(let k=0;k<mesh.count;k++){const [,X,Y,Z,w,h,l,a,c]=found[k];mesh.setMatrixAt(k,m.compose(p.set(X,Y,Z),q.setFromAxisAngle(up,a),sc.set(w,h,l)));mesh.setColorAt(k,col.setHex(shades[c]));}
  if(mesh.count)mesh.computeBoundingSphere();mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }};
}
// Low pioneer herbs root in small pockets beside (not across) the trail.
// Several leaves belong to one crown; neighboring crowns form broken mats,
// leaving wide pockets of exposed earth and aggregate between them.
function makeBayHerbs(scene,patch,rocks){
 const r=seedRand(790126),plants=[],centers=[],near=rocks.filter(([x,,z])=>x>-325&&x<-265&&Math.abs(z+85)<20);
 for(let k=0;k<46;k++){
  const u=1.0+r()*17.8,axis=-85+2.7*Math.sin(Math.PI*u/22.5),sign=k%2?1:-1,dist=1.38+r()**1.5*4.3;
  const X=-299.7+u,Z=axis+sign*dist;
  if(centers.some(([x,z])=>Math.hypot(x-X,z-Z)<.92))continue;
  centers.push([X,Z]);const n=3+Math.floor(r()*6);
  for(let i=0;i<n&&plants.length<148;i++){
   const a=r()*Math.PI*2,R=Math.sqrt(r())*.99,x=X+Math.cos(a)*R,z=Z+Math.sin(a)*R,y=patch.at(x,z);
   const t=(x+299.7)/22.5,cross=Math.abs(z+85-2.7*Math.sin(Math.PI*t))/Math.hypot(1,.377*Math.cos(Math.PI*t));
   if(y===undefined||y<WATER+1.16||cross<1.22||x-roadX(z)<8.8||x> -280.15||
      (z> -85.8&&z< -48&&x-roadX(z)<11.35)||
      near.some(([rx,,rz,rs])=>Math.hypot(x-rx,z-rz)<rs+.18)||
      plants.some(([px,,pz])=>Math.hypot(px-x,pz-z)<.18))continue;
   plants.push([x,y-.016,z,.54+.72*r(),.32+.47*r(),r()*Math.PI*2,.68+.31*r()]);
  }
 }
 const geo=meadowLeafGeometry(),mat=new T.MeshStandardMaterial({roughness:.98,side:T.DoubleSide,vertexColors:true});
 const m=new T.InstancedMesh(geo,mat,plants.length);m.name='Pioneer herbs on the banks of the lake trail';
 const v=new T.Vector3(),q=new T.Quaternion(),u=new T.Vector3(0,1,0),S=new T.Vector3(),M=new T.Matrix4(),c=new T.Color();
 plants.forEach(([x,y,z,w,h,a,t],i)=>{m.setMatrixAt(i,M.compose(v.set(x,y,z),q.setFromAxisAngle(u,a),S.set(w,h,w)));m.setColorAt(i,c.setRGB(t*.96,t,t*.81));});
 m.computeBoundingSphere();m.visible=false;scene.add(m);return m;
}
export function createDescentSoil(scene,sourceMesh,ready,ground,rocks=[],compatibility=()=>null){
 const original=sourceMesh.geometry,parentMat=sourceMesh.material;
 let active=null,version=-1,failed=false,stones=null,herbs=null;
 const cache=new Map(),jobs=new Map(),mat=soilMaterial(parentMat);
 const restore=()=>{sourceMesh.geometry=original;if(active)active.mesh.visible=false;stones?.hide();if(herbs)herbs.visible=false;active=null;};
 const bankLift=(x,z)=>{const y=active?.patch.at(x,z);return y===undefined||!ground?0:Math.max(0,y-ground(x,z));};
 return {
  get shoreLift(){return active?.zone.id==='bay'?bankLift:null;},get region(){return active?.zone.id??'off';},get triangles(){return active?.patch.triangles??0;},
  update(x,z){
   if(failed||!ready()){if(active)restore();return;}
   const d=Math.abs(x-roadX(z));
   const zone=zones.find(s=>z>s.z0-s.reach&&z<s.z1+s.reach&&d<s.reach+(s===active?.zone?12:0));
   if(zone!==active?.zone){
    if(active)restore();
    if(!zone)return;
    try{
     if(!cache.has(zone)){
      if(!jobs.has(zone))jobs.set(zone,buildSoil(original,zone));
      const job=jobs.get(zone),until=performance.now()+3;let step;
      // The original terrain remains complete until both complementary
      // geometries are ready. No empty tile during LOD transitions.
      for(let k=0;k<12;k++){step=job.next();if(step.done||performance.now()>=until)break;}
      if(!step.done)return;
      const patch=step.value,mesh=new T.Mesh(patch.geo,mat);jobs.delete(zone);
      mesh.name='Continuous till terraces: '+zone.id;mesh.visible=false;mesh.renderOrder=sourceMesh.renderOrder;
      scene.add(mesh);compatibility()?.registerTill(mesh,mat);cache.set(zone,{zone,patch,mesh});
     }
     active=cache.get(zone);sourceMesh.geometry=active.patch.base;active.mesh.visible=true;
    }catch{restore();failed=true;}
   }
   if(active?.zone.id==='bay'){herbs??=makeBayHerbs(scene,active.patch,rocks);herbs.visible=Math.hypot(x+290,z+84)<58;}
   if(active?.zone.id==='descent'){stones??=makeTillStones(scene,rocks);stones.update(x,z,active.patch);}
   if(active&&version!==parentMat.version){mat.needsUpdate=true;version=parentMat.version;}if(active)compatibility()?.updateTill(active.mesh,mat);
  },
  footing(x,z,base){
   if(!active)return base;
   const y=active.patch.at(x,z);if(y===undefined)return base;
   const w=soilField(active.zone,x,y,z);
   // Outside the raised deposits retain exact old walking/deck/road footing.
   // Blend in the exact barycentric height of the visible patch at its margin.
   return w[3]>.001?base+(y-base)*s(.001,.035,w[3]):base;
  }
 };
}
