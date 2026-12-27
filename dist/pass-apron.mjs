// Grounded, patchy woodland-margin flora at Đèo Gió. Reuse the actual
// CC0 gravelly forest-soil and leafy-grass images, no added asset requests.
// Keep the paved road and its compacted shoulder completely unobstructed.
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,smooth,fb} from './world.mjs';
import {carpetGeometry,carpetObstacles} from './meadow-carpet.mjs';
import {dwarfShrubGeometry} from './pass-understory.mjs';
import {fernGeometry} from './north-verge.mjs';

export const apronBounds=Object.freeze([-825,470,310,270]);
const W=310,H=270;
const neutralLitter=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1,T.RGBAFormat);
const neutralNormal=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1,T.RGBAFormat);
neutralLitter.colorSpace=T.SRGBColorSpace;neutralLitter.needsUpdate=true;neutralNormal.needsUpdate=true;
const litterColor={value:neutralLitter},litterNormal={value:neutralNormal},litterReady={value:0};
let photoState=typeof document==='undefined'?'fallback':'idle',photoPromise=null;
export const apronPhotoState=()=>photoState;
function loadApronPhotos(){
 if(photoPromise)return photoPromise;
 if(typeof document==='undefined')return Promise.resolve(null);
 photoState='loading';
 const loader=new T.TextureLoader();
 const load=(name,srgb,repeat)=>loader.loadAsync(new URL('./media/pass-apron/'+name,import.meta.url).href).then(t=>{
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=4;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t;
 });
 photoPromise=Promise.all([load('litter-color.webp',true,true),load('litter-normal.webp',false,true),load('fern-fronds.webp',true,false)]).then(([a,b,c])=>{
  litterColor.value=a;litterNormal.value=b;litterReady.value=1;photoState='ready';return c;
 }).catch(()=>{photoState='fallback';return null;});
 return photoPromise;
}
// Photographic fronds on curved, gently folded geometry; 9x5x4=180
// triangles, matching the original fern budget, rather than one flat card.
export function photoFernGeometry(){
 const r=seedRand(396693),P=[],C=[],UV=[];
 for(let i=0;i<9;i++){
  const angle=i*2.39996+.32*r(),dx=Math.cos(angle),dz=Math.sin(angle),len=.43+.33*r(),height=.24+.35*r();
  const w=.10+.056*r(),tile=i%4,roll=(r()-.5)*.7;
  const pt=(n,j)=>{
   const t=n/5,side=j-1,reach=len*(.13*t+.87*t*t),rise=height*(1.75*t-.88*t*t);
   P.push(dx*reach-dz*w*side, rise+Math.abs(side)*-.022*Math.sin(Math.PI*t)+roll*w*side,dz*reach+dx*w*side);
   UV.push((tile*128+1+j*63)/512,.008+t*.984);
   const shade=.73+.20*t+.06*Math.sin(angle);C.push(shade,shade,shade);
  };
  for(let n=0;n<5;n++)for(let j=0;j<2;j++){
   pt(n,j);pt(n,j+1);pt(n+1,j);
   pt(n+1,j);pt(n,j+1);pt(n+1,j+1);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function apronCover(x,z,y,slope,pass){
 if(!Number.isFinite(y+slope)||y<WATER+3)return [0,0,0,0];
 const d=roadX(z)-x;
 const region=smooth(5.85,8.6,d)*(1-smooth(126,155,d))*smooth(485,525,z)*(1-smooth(690,731,z))*(1-smooth(.45,.85,slope));
 if(region<1e-8)return [0,0,0,0];
 const [,grass,canopy]=pass.coverAt(x,z,y,slope);
 const broad=fb(x*.13+8,z*.14-8),fine=fb(x*.79-17,z*.63+12);
 const patch=smooth(.31,.65,.73*broad+.27*fine);
 // A mosaic of exposed duff/soil, mossy low groundcover and meadow clumps;
 // plants and painted surface share the same world-space ecological field.
 const moss=smooth(.20,.73,.61*patch+.39*fine)*(.58+.42*canopy);
 const turf=smooth(.22,.82,.76*patch+.24*grass)*(1-.68*canopy)*smooth(6.7,14,d);
 const litter=(1-turf)*(.67+.33*canopy);
 return [region,turf,moss,litter];
}
export function makeApronField(ground,pass){
 const [xmin,zmin,w,h]=apronBounds,rgba=new Uint8Array(W*H*4);
 const old=pass.map&&pass.bounds, sampler=old?{coverAt(x,z,y,slope){
  const [X,Z,A,B]=old,i=Math.floor(x-X),j=Math.floor(z-Z);
  if(i<0||j<0||i>=A||j>=B)return pass.coverAt(x,z,y,slope);
  const k=(j*A+i)*4;return [0,1,2].map(c=>pass.map[k+c]/255);
 }}:pass;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=xmin+(i+.5)*w/W,z=zmin+(j+.5)*h/H,y=ground(x,z);
  const slope=Math.hypot(ground(x+.7,z)-y,ground(x,z+.7)-y)/.7;
  rgba.set(apronCover(x,z,y,slope,sampler).map(v=>Math.round(v*255)),(j*W+i)*4);
 }
 return {rgba,bounds:apronBounds};
}
export function installApronSurface(material,field){
 const tex=new T.DataTexture(field.rgba,W,H,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmPassApronLitter=litterColor;shader.uniforms.wmPassApronLitterNormal=litterNormal;shader.uniforms.wmPassApronPhotoReady=litterReady;
  shader.uniforms.wmPassApronField={value:tex};shader.uniforms.wmPassApronBounds={value:new T.Vector4(...field.bounds)};
  shader.vertexShader='varying vec2 vWmPassApron;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWmPassApron=position.xz;');
  // Apply after the older biome's metalness-stage albedo blend, so the
  // photo-ground layer is not painted over by the previous pass floor.
  shader.fragmentShader='uniform sampler2D wmPassApronField;\nuniform sampler2D wmPassApronLitter;\nuniform sampler2D wmPassApronLitterNormal;\nuniform float wmPassApronPhotoReady;\nuniform vec4 wmPassApronBounds;\nvarying vec2 vWmPassApron;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
   float wmPassApronMask=0.;vec2 wmPassApronNormal=vec2(0.);
   vec2 apronUV=(vWmPassApron-wmPassApronBounds.xy)/wmPassApronBounds.zw;
   if(all(greaterThan(apronUV,vec2(0.)))&&all(lessThan(apronUV,vec2(1.)))){
    vec4 a=texture2D(wmPassApronField,apronUV);
    wmPassApronMask=a.r;
    if(wmPassApronMask>.001){
     vec2 p=vWmPassApron;
     vec3 duff=vec3(.135,.095,.056),turf=vec3(.14,.22,.075),moss=vec3(.085,.14,.046);
     float turfW=a.g,mossW=a.b*(1.-.64*turfW);
     #ifdef USE_MAP
      vec3 soil=texture2D(map,p/1.7).rgb;
      vec3 soilWide=texture2D(map,vec2(p.x*.20+p.y*.09,p.y*.20-p.x*.09)).rgb;
      duff=soil*vec3(1.18,.99,.76)*clamp(dot(soilWide,vec3(.2126,.7152,.0722))/.10,.65,1.35);
      if(wmMeadowReady>.1){
       vec3 green=texture2D(wmMeadowColor,p/1.4).rgb;
       turf=green*vec3(.68,.93,.55);
       moss=mix(soil*vec3(.80,.97,.57),green*vec3(.40,.64,.32),.46);
       if(wmPassApronPhotoReady>.1){
        // Actual soft moss/needle litter at the source's two-metre scale.
        vec3 litter=texture2D(wmPassApronLitter,p/2.).rgb*vec3(.98,.99,.85);
        duff=mix(duff,litter,.91);
        moss=mix(moss,litter*vec3(.78,1.00,.73),.83);
        turf=mix(turf,litter*vec3(.78,.98,.64),.44);
       }
      }
     #endif
     float ripple=.83+.17*sin(p.x*1.52+p.y*.57)*sin(p.y*.99-p.x*.77);
     vec3 tone=mix(mix(duff,moss,mossW*.65),turf,turfW*.82)*ripple;
     diffuseColor.rgb=mix(diffuseColor.rgb,tone,wmPassApronMask*.94);
     roughnessFactor=mix(roughnessFactor,.998,wmPassApronMask);
     #ifdef USE_NORMALMAP
      vec3 soilN=texture2D(normalMap,p/1.7).xyz*2.-1.;
      vec3 greenN=texture2D(wmMeadowNormal,p/1.4).xyz*2.-1.;
      if(wmPassApronPhotoReady>.1)soilN=mix(soilN,texture2D(wmPassApronLitterNormal,p/2.).xyz*2.-1.,.85);
      wmPassApronNormal=mix(soilN,greenN,turfW).xy*.67;
     #endif
    }
   }
   #include <normal_fragment_begin>
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmPassApronMask>.001)normal=normalize(normal+wmPassApronMask*(1.-.67*wmPassMask)*mat3(viewMatrix)*vec3(wmPassApronNormal.x,0.,-wmPassApronNormal.y));
   #include <clearcoat_normal_fragment_begin>
  `).replace('#include <opaque_fragment>',`
   if(wmPassApronMask>.001)outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*wmPassApronMask*(1.-wmPassMask)*.85;
   #include <opaque_fragment>
  `);
 };
 material.customProgramCacheKey=()=>key+':pass-apron-ecology-photo-v2';material.needsUpdate=true;
}
export const apronLimits=Object.freeze({leaf:950,fern:180,verge:760,radius:34});
const size=8;
export function apronTile(tx,tz,ground,pass,clear=()=>true,colony=null,drawnSurface=null){
 const out={leaf:[],fern:[],verge:[]},n=13;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const gx=tx*n+i,gz=tz*n+j,r=seedRand((Math.imul(gx,73856093)^Math.imul(gz,19349663)^0x4a79f831)>>>0);
  const x=(gx+.12+.76*r())*size/n,z=(gz+.12+.76*r())*size/n,d=roadX(z)-x,y=ground(x,z);
  if(d<6.5||d>120||z<485||z>730||!Number.isFinite(y)||!clear(x,z))continue;
  const dx=ground(x+.65,z)-y,dz=ground(x,z+.65)-y,slope=Math.hypot(dx,dz)/.65;
  const [zone,turf,moss]=apronCover(x,z,y,slope,pass);
  if(zone<.09||r()>zone||slope>.72)continue;
  const patch=fb(x*.35+51,z*.38-19),choose=r();
  // Broken grass mats immediately beyond the compacted shoulder, and
  // broad-leaf undergrowth / ferns gathered in moist forest pockets.
  let kind=null;
  if(d<16&&choose<.53*(.35+.65*turf))kind='verge';
  else if(d>9&&patch>.48&&choose<.16+.10*moss)kind='fern';
  else if(d>7.4&&patch>.39&&choose<.38+.25*moss)kind='leaf';
  if(!kind)continue;
  const scale=kind==='fern'?.54+.82*r():kind==='leaf'?.48+.77*r():.7+.66*r();
  const h=kind==='fern'?.62+.70*r():kind==='leaf'?.34+.40*r():.46+.48*r();
  if(d<5.88+scale*.62)continue;
  const row=[x,y-.014,z,scale,r()*Math.PI*2,h,.79+.27*r()];
  if(colony&&kind!=='verge'){
   let gx=dx/.65,gz=dz/.65;if(drawnSurface){const h=drawnSurface(x,z,y);gx=(drawnSurface(x+.65,z,y+dx)-h)/.65;gz=(drawnSurface(x,z+.65,y+dz)-h)/.65;if(!Number.isFinite(h+gx+gz)||Math.hypot(gx,gz)>.72)continue;row[1]=h-.014;}
   row[7]=kind==='leaf'?3:5;row[11]=colony.projectedArea(kind,scale,h,false);row[12]=colony.alphaArea(kind,scale,h,false);colony.habitat(row,clear,d,gx,gz,true);
  }
  out[kind].push(row);
 }
 if(colony)for(const k of ['leaf','fern'])out[k]=colony.selectApronBed(out[k],k);
 return out;
}
export function createPassApron(scene,ground,pass,material,rocks,trees,shrubs,botany=null,drawn=null){
 if(!pass)return null;
 installApronSurface(material,makeApronField(ground,pass));
 const clear=carpetObstacles(rocks,trees,shrubs),cache=new Map(),meshes={};
 for(const [kind,geo] of [['leaf',dwarfShrubGeometry()],['fern',fernGeometry()],['verge',carpetGeometry()]]){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
     float apronD=length(cameraPosition.xz-(modelMatrix*instanceMatrix[3]).xz);
     transformed*=1.-smoothstep(27.,34.,apronD);
    #endif`);};
  mat.customProgramCacheKey=()=>':pass-apron-plant-fade-v1';
  const mesh=new T.InstancedMesh(geo,mat,apronLimits[kind]);mesh.name='Pass apron '+kind;
  mesh.count=0;mesh.visible=false;mesh.boundingSphere=new T.Sphere();mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  meshes[kind]=mesh;scene.add(mesh);
 }
 const oldPhotos=loadApronPhotos().then(texture=>{
  if(!texture)return;
  const fern=meshes.fern,old=fern.geometry;fern.geometry=photoFernGeometry();
  fern.material.map=texture;fern.material.alphaTest=.35;fern.material.alphaToCoverage=true;
  fern.material.color.setRGB(1.48,1.42,1.22);
  const prior=fern.material.onBeforeCompile,key=fern.material.customProgramCacheKey.call(fern.material);
  fern.material.onBeforeCompile=function(shader,renderer){
   prior.call(this,shader,renderer);
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    reflectedLight.indirectDiffuse*=1.38;
   `);
  };fern.material.customProgramCacheKey=()=>key+':fern-photo-light-v1';
  fern.material.needsUpdate=true;old.dispose();
 });
 const p=new T.Vector3(),q=new T.Quaternion(),sz=new T.Vector3(),up=new T.Vector3(0,1,0),m=new T.Matrix4(),c=new T.Color();
 let lastX=Infinity,lastZ=Infinity,replacement=[Infinity,Infinity,0],botanyAsked=false,colony=null,revision=null;
 const concealed=a=>replacement[2]>4&&a[2]>488&&a[2]<728&&roadX(a[2])-a[0]>5.45&&Math.hypot(a[0]-replacement[0],a[2]-replacement[1])<replacement[2]-3.9;
 return {setReplacementCoverage(x,z,r){if(x===replacement[0]&&z===replacement[1]&&r===replacement[2])return;replacement=[x,z,r];lastX=Infinity;},materials:Object.values(meshes).map(o=>o.material),get count(){return Object.values(meshes).reduce((n,o)=>n+o.count,0)},get triangles(){return Object.values(meshes).reduce((n,o)=>n+o.count*o.geometry.attributes.position.count/3,0)},update(x,z){
  const rev=colony&&drawn?drawn.revision():false;if(rev!==revision){revision=rev;cache.clear();lastX=Infinity;}
  if(Math.hypot(x-lastX,z-lastZ)<3)return;lastX=x;lastZ=z;
  if(z<440||z>770||Math.abs(x-roadX(z))>165){for(const mesh of Object.values(meshes)){mesh.count=0;mesh.visible=false;}cache.clear();return;}
  if(botany&&!botanyAsked){botanyAsked=true;Promise.all([botany.prepareWest?botany.prepareWest():botany.prepare().then(pack=>({pack,art:null})),oldPhotos]).then(([{pack,art}])=>{if(pack){botany.installField(meshes.leaf,'leaf',pack);botany.installField(meshes.fern,'fern',pack);if(art){colony=art;cache.clear();lastX=Infinity;}}});}
  const R=apronLimits.radius,selected={leaf:[],fern:[],verge:[]};
  for(let j=Math.floor((z-R)/size);j<=Math.floor((z+R)/size);j++)for(let i=Math.floor((x-R)/size);i<=Math.floor((x+R)/size);i++){
   const key=i+':'+j;if(!cache.has(key))cache.set(key,apronTile(i,j,ground,pass,clear,colony,revision?drawn.surface:null));
   for(const kind of Object.keys(meshes))for(const a of cache.get(key)[kind]){
    const d=Math.hypot(a[0]-x,a[2]-z);if(d<R)selected[kind].push([d,a]);
   }
  }
  for(const [kind,mesh] of Object.entries(meshes)){
   const arr=selected[kind];arr.sort((a,b)=>a[0]-b[0]);const kept=arr.slice(0,apronLimits[kind]).filter(([,a])=>!concealed(a));mesh.count=kept.length;mesh.visible=mesh.count>0;
   for(let i=0;i<mesh.count;i++){
    const [X,Y,Z,S,A,H,t]=kept[i][1];m.compose(p.set(X,Y,Z),q.setFromAxisAngle(up,A),sz.set(S,H,S));if(colony)colony.seat(m,kept[i][1],revision?drawn.surface:ground,kind==='leaf'?2.05:1.19);mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setRGB(t,t,t*.97));
   }
   mesh.boundingSphere.center.set(x,ground(x,z),z);mesh.boundingSphere.radius=R*1.8;
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  for(const k of cache.keys()){const [i,j]=k.split(':').map(Number);if(Math.abs((i+.5)*size-x)>R+16||Math.abs((j+.5)*size-z)>R+16)cache.delete(k);}
 }};
}
