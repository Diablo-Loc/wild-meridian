import {alloyLip,wheelSpokes,hubLugs,beveledBox,installTyreDetails,installPaintSheen,installGlassReflection} from './vehicle-detail.mjs';
import {addWagonPanelFinish} from './vehicle-paint.mjs';
import * as T from './vendor/three.module.min.js';

// Original short-wheelbase expedition wagon; forward is -Z. Keep the same
// wheelbase, parking point, and cameras as the placeholder it replaces.
export const wheelbase=Object.freeze([-1.27,1.32]);
const paint=new T.MeshStandardMaterial({color:0x58705e,roughness:.38,metalness:.17});
const panelPaint=addWagonPanelFinish(paint.clone());
const trim=new T.MeshStandardMaterial({color:0x232a29,roughness:.87});
const rubber=new T.MeshStandardMaterial({color:0x1e211f,roughness:.96});
const steel=new T.MeshStandardMaterial({color:0x9aaba8,roughness:.48,metalness:.22});
const hub=new T.MeshStandardMaterial({color:0x4d5858,roughness:.55,metalness:.18});
const realSteel=new T.MeshStandardMaterial({color:0x737f7c,roughness:.54,metalness:.24});
const roof=new T.MeshStandardMaterial({color:0xb2b7aa,roughness:.53});
const lamp=new T.MeshStandardMaterial({color:0xffe9cf,roughness:.32,emissive:0xffca82,emissiveIntensity:.11});
const tail=new T.MeshStandardMaterial({color:0xa22820,roughness:.36,emissive:0xb91f16,emissiveIntensity:.08});
const pane=new T.MeshStandardMaterial({color:0x314b55,vertexColors:true,roughness:.22,side:T.DoubleSide});
// A small directional sky sheen on opaque tinted glass. It needs neither
// a second scene render nor transparent sorting around the cabin.
const cabinGlass=pane.clone();
cabinGlass.name='Curved tinted wagon glazing';
cabinGlass.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 reflectedRay = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
  float angleToGlass = clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
  float skyShare = smoothstep(-0.12,0.42,reflectedRay.y);
  float cloudBand = smoothstep(0.15,0.8,sin(reflectedRay.x*8.0+reflectedRay.z*4.0)*0.26+reflectedRay.y);
  float lightLevel = clamp(length(reflectedLight.indirectDiffuse) * 12.0,0.0,0.85);
  float glint = (0.09+0.43*pow(1.0-angleToGlass,2.1))*lightLevel;
  vec3 skySheen = mix(vec3(0.035,0.052,0.052),vec3(0.19,0.25,0.31),skyShare);
  outgoingLight += glint * skySheen * (0.73+0.27*cloudBand);
  #include <opaque_fragment>`);
};
cabinGlass.customProgramCacheKey=()=> 'meridian-wagon-glass-1';
const craftedPaint=installPaintSheen(paint.clone());
const craftedPanel=installPaintSheen(addWagonPanelFinish(paint.clone()));
const craftedRubber=installTyreDetails(rubber.clone());
const craftedGlass=installGlassReflection(pane.clone());
const accent=new T.MeshStandardMaterial({color:0x394846,roughness:.5});
const tau=2*Math.PI;
const box=(x,y,z)=>new T.BoxGeometry(x,y,z);

function sheet(vertices,indices,colors){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));
 if(colors)geo.setAttribute('color',new T.Float32BufferAttribute(colors.flat(),3));
 geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
function loft(rows){
 const cols=rows[0].length,ix=[];
 for(let r=0;r<rows.length-1;r++)for(let c=0;c<cols;c++){
  const a=r*cols+c,b=r*cols+(c+1)%cols;
  ix.push(a,a+cols,b,b,a+cols,b+cols);
 }
 for(let c=1;c<cols-1;c++)ix.push(0,c,c+1,cols*(rows.length-1),cols*(rows.length-1)+c+1,cols*(rows.length-1)+c);
 return sheet(rows.flat(),ix);
}
// Body sections have wheel pockets cut into the sill, a curved shoulder,
// a raised hood and a narrower bumper end instead of stacked straight boxes.
function body(crafted=false){
 const samples=[-2.13,-2.095,-2.02,-1.93,-1.84];
 for(let i=0;i<(crafted?35:43);i++)samples.push(-1.8+i*(crafted?.108:.088));
 samples.push(1.989,2.06,2.10);
 return loft(samples.map(z=>{
  const taper=Math.max(0,(Math.abs(z)-1.80)/.34);
  const flare=crafted?.030*Math.exp(-((z+1.27)**2)/.22)+.024*Math.exp(-((z-1.32)**2)/.25):0;
  const w=.984-.205*taper*taper+flare,H=1.20+.12*Math.exp(-((z+1.02)**2)/.59)-.19*taper*taper;
  let sill=.43;
  for(const a of wheelbase){
   const d=Math.abs(z-a);
   if(d<.54)sill=Math.max(sill,.43+Math.sqrt(.54*.54-d*d)*.89);
  }
  if(crafted){
   const shoulder=H-.105,mid=sill+(shoulder-sill)*.58;
   return [[0,H+.015,z],[w*.67,H-.023,z],[w*.89,H-.056,z],[w*.98,shoulder,z],[w,mid,z],[w*.957,sill+.055,z],[w*.82,sill,z],[-w*.82,sill,z],[-w*.957,sill+.055,z],[-w,mid,z],[-w*.98,shoulder,z],[-w*.89,H-.056,z],[-w*.67,H-.023,z]];
  }
  return [[0,H,z],[w*.69,H-.02,z],[w*.91,H-.056,z],[w,H-.112,z],
   [w*.99,sill+.04,z],[w*.86,sill,z],[-w*.86,sill,z],[-w*.99,sill+.04,z],
   [-w,H-.112,z],[-w*.91,H-.056,z],[-w*.69,H-.02,z]];
 }));
}
function tyre(crafted=false){
 const shape=crafted?[[.267,-.102],[.35,-.130],[.409,-.117],[.449,-.066],[.457,0],[.449,.066],[.409,.117],[.35,.130],[.267,.102]]:[[.0,-.130],[.26,-.130],[.364,-.134],[.419,-.111],[.451,-.064],
  [.457,0],[.451,.064],[.419,.111],[.364,.134],[.26,.130],[0,.130]];
 const g=new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),crafted?28:32);g.rotateZ(Math.PI/2);return g;
}
function face(pts,glass=false){
 return sheet(pts,[0,1,2,0,2,3],glass?[[.61,.69,.70],[.61,.69,.70],[1.08,1.10,1.1],[.96,1,1.05]]:null);
}
// A small compound bow in each pane gives the reflection a readable
// rolloff. Perimeter points are exact so seals still meet the posts.
export function curvedPane(corners,depth){
 const points=[],colors=[],ix=[],N=6,M=4;
 const unitNormal=new T.Vector3(...corners[1]).sub(new T.Vector3(...corners[0]))
  .cross(new T.Vector3(...corners[3]).sub(new T.Vector3(...corners[0]))).normalize();
 const c=corners[0],front=c[2]<-.70&&Math.abs(corners[1][0]-c[0])>.8;
 const s=front ? (unitNormal.z>0?-1:1) :
  Math.abs(corners[1][0]-c[0])>.8 ? (unitNormal.z<0?-1:1) : (unitNormal.x*c[0]<0?-1:1);
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const u=i/N,v=j/M,k=depth*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
  const weights=[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v];
  points.push([0,1,2].map(axis=>corners.reduce((sum,p,n)=>sum+p[axis]*weights[n],0)+k*s*unitNormal.getComponent(axis)));
  const t=.56+v*.46-(1-v)*.08*Math.sin(Math.PI*u);
  colors.push([t*.95,t,t*1.06]);
  if(i<N&&j<M){const q=j*(N+1)+i;ix.push(q,q+1,q+N+2,q,q+N+2,q+N+1);}
 }
 return sheet(points,ix,colors);
}
const shellRows=[
 [[-.75,1.22,-.77],[.75,1.22,-.77],[.89,1.245,-.76],[.90,1.255,1.83],[.74,1.25,1.91],[-.74,1.25,1.91],[-.90,1.255,1.83],[-.89,1.245,-.76]],
 [[-.635,1.96,-.153],[.635,1.96,-.153],[.757,1.956,-.04],[.779,1.956,1.65],[.682,1.96,1.74],[-.682,1.96,1.74],[-.779,1.956,1.65],[-.757,1.956,-.04]],
];
// Bake static subparts by material. This preserves physical seams while
// spending one draw call per finish, not one per hub, rail or grille fin.
function batch(car){
 const groups=new Map(),normalMatrix=new T.Matrix3(),v=new T.Vector3();
 const meshes=[...car.children];
 for(const mesh of meshes){
  mesh.updateMatrix();
  car.remove(mesh);
  if(!groups.has(mesh.material))groups.set(mesh.material,{p:[],n:[],c:[],i:[]});
  const g=groups.get(mesh.material),pos=mesh.geometry.attributes.position,normal=mesh.geometry.attributes.normal;
  const base=g.p.length/3,col=mesh.geometry.attributes.color;
  normalMatrix.getNormalMatrix(mesh.matrix);
  for(let k=0;k<pos.count;k++){
   v.fromBufferAttribute(pos,k).applyMatrix4(mesh.matrix).toArray(g.p,g.p.length);
   v.fromBufferAttribute(normal,k).applyMatrix3(normalMatrix).normalize().toArray(g.n,g.n.length);
   if(col)v.fromBufferAttribute(col,k).toArray(g.c,g.c.length);
  }
  if(mesh.geometry.index){for(const i of mesh.geometry.index.array)g.i.push(base+i);}
  else for(let i=0;i<pos.count;i++)g.i.push(base+i);
 }
 let count=0;
 for(const [m,a] of groups){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(a.p,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));
  if(a.c.length)geo.setAttribute('color',new T.Float32BufferAttribute(a.c,3));
  geo.setIndex(a.i);
  const o=new T.Mesh(geo,m);o.name='Wagon finish '+(++count);car.add(o);
 }
 for(const geo of new Set(meshes.map(m=>m.geometry)))geo.dispose();
 car.userData.parts=meshes.map(m=>m.name);
}
export function makeCar(scene,{shapedGlass=true,panelFinish=true,craftedDetails=true}={}){
 const car=new T.Group();car.name='Meridian expedition wagon';
 const add=(geometry,material,x=0,y=0,z=0,name='')=>{
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.name=name;car.add(m);return m;
 };
 const bodyFinish=craftedDetails?(panelFinish?craftedPanel:craftedPaint):(panelFinish?panelPaint:paint);
 add(body(craftedDetails),bodyFinish,0,0,0,'Rounded body with wheel pockets');
 // Inset solid behind the panes has a dedicated dark finish at oblique angles.
 const cabin=new T.MeshStandardMaterial({color:0x141d20,roughness:.81,side:T.DoubleSide});
 add(loft(shellRows),cabin,0,0,0,'Cabin interior');
 const ceiling=[shellRows[1].map(([x,y,z])=>[x*1.07,y-.012,z*1.038-.018]),
  shellRows[1].map(([x,y,z])=>[x*1.01,y+.068,z*1.007-.01])];
 add(loft(ceiling),roof,0,0,0,'Rounded pale roof');
 const glass=(p,d)=>shapedGlass?curvedPane(p,d):face(p,true);
 const glazing=shapedGlass?(craftedDetails?craftedGlass:cabinGlass):pane;
 add(glass([[-.772,1.312,-.754],[.772,1.312,-.754],[.683,1.898,-.238],[-.683,1.898,-.238]],.040),glazing,0,0,0,'Raked windshield');
 add(glass([[.73,1.307,1.912],[-.73,1.307,1.912],[-.662,1.885,1.768],[.662,1.885,1.768]],.026),glazing,0,0,0,'Rear window');
 const tire=tyre(craftedDetails),disc=new T.CylinderGeometry(.27,.27,.033,24).rotateZ(Math.PI/2),center=new T.CylinderGeometry(.092,.092,.042,16).rotateZ(Math.PI/2);
 const strips=new T.CylinderGeometry(.018,.018,1,8);
 for(const side of [-1,1]){
  const bx=side*.914,tx=side*.795;
  for(const [lo0,lo1,up0,up1] of [[-.681,.40,-.012,.43],[.459,1.12,.486,1.109],[1.177,1.77,1.169,1.64]]){
   add(glass([[bx,1.31,lo0],[bx,1.31,lo1],[tx,1.888,up1],[tx,1.888,up0]],.023),glazing,0,0,0,'Side glazing');
  }
  // Tubular painted posts frame the glazing; geometry is short and static.
  for(const [l,u,r] of [[-.707,-.05,.048],[.425,.459,.024],[1.148,1.14,.028],[1.81,1.67,.035]]){
   const a=new T.Vector3(bx,1.27,l),b=new T.Vector3(tx,1.946,u);
   const m=add(strips,shapedGlass?accent:bodyFinish,...a.clone().lerp(b,.5).toArray(),'Cabin pillar');
   m.scale.set(r/.018,a.distanceTo(b),r/.018);
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
  }
  for(const z of [.30,1.01])add(box(.049,.042,.148),accent,side*.998,1.174,z,'Door handle');
  add(box(.067,.082,.82),trim,side*.982,.476,.008,'Sill guard');
  const mirror=new T.SphereGeometry(1,craftedDetails?12:16,craftedDetails?8:10).scale(.117,.063,.158);
  add(mirror,trim,side*1.037,1.425,-.58,'Mirror');
  if(craftedDetails){
   add(box(.15,.038,.058),trim,side*.980,1.402,-.57,'Mirror stalk');
   const wiper=add(box(.48,.019,.025),trim,side*.30,1.344,-.752,'Windscreen wiper');
   wiper.rotation.z=side*.073;
   const arm=add(box(.20,.015,.017),trim,side*.36,1.323,-.755,'Wiper arm');
   arm.rotation.z=-side*.13;
  }
  add(box(.065,.073,1.55),trim,side*.63,2.041,.76,'Roof rail');
  for(const name of ['front','rear']){
   const z=name==='front'?wheelbase[0]:wheelbase[1];
   add(tire,craftedDetails?craftedRubber:rubber,side*.932,.442,z,'Rounded tyre '+name);
   if(craftedDetails){
    const metal=panelFinish?realSteel:steel;
    add(new T.CylinderGeometry(.291,.291,.023,16).rotateZ(Math.PI/2),hub,side*1.014,.442,z,'Recessed brake disc');
    add(alloyLip(side,.442,z),metal,0,0,0,'Recessed alloy rim '+name);
    add(wheelSpokes(side,.442,z),metal,0,0,0,'Swept alloy spokes');
    add(new T.CylinderGeometry(.092,.092,.042,12).rotateZ(Math.PI/2),metal,side*1.055,.442,z,'Central hub '+name);
    add(hubLugs(side,.442,z),hub,0,0,0,'Five wheel fasteners');
   }else{
   add(disc,panelFinish?realSteel:steel,side*1.049,.442,z,'Rim '+name);
   add(center,hub,side*1.077,.442,z,'Hub '+name);
   for(let j=0;j<5;j++){
    const a=tau*j/5;
    const spoke=add(box(.013,.036,.118),hub,side*1.068,.442+.167*Math.cos(a),z+.167*Math.sin(a),'Rim recess');
    spoke.rotation.x=a-Math.PI/2;
   }}
   const a=[],ix=[];
   for(let q=0;q<=16;q++){
    const u=Math.PI*q/16;
    a.push([side*.995,.442+Math.sin(u)*.47,z+Math.cos(u)*.47],[side*1.008,.442+Math.sin(u)*.525,z+Math.cos(u)*.525]);
    if(q){const i=2*q;ix.push(i-2,i-1,i,i-1,i+1,i);}
   }
   if(side===1)for(let q=0;q<ix.length;q+=3)[ix[q],ix[q+1]]=[ix[q+1],ix[q]];
   add(sheet(a,ix),trim,0,0,0,'Flared wheel trim');
  }
  if(craftedDetails){
   const housing=add(box(.345,.190,.062),trim,side*.64,.990,-2.121,'Headlamp recess');
   housing.rotation.y=-side*.105;
   const lens=add(beveledBox(.286,.138,.035,.016),lamp,side*.64,.996,-2.157,'Headlight lens');
   lens.rotation.y=-side*.105;
   const lensDivider=add(box(.018,.128,.012),hub,side*.65,.996,-2.181,'Headlamp division');lensDivider.rotation.y=-side*.105;
   add(box(.149,.216,.048),trim,side*.737,1.015,2.078,'Tail lamp housing');
   add(beveledBox(.111,.168,.030,.012),tail,side*.737,1.022,2.104,'Tail light lens');
  }else{
   add(box(.28,.153,.034),lamp,side*.65,.996,-2.127,'Headlight lens');
   add(box(.117,.183,.031),tail,side*.737,1.015,2.081,'Tail light lens');
  }
 }
 if(craftedDetails){
  add(beveledBox(1.65,.228,.280,.063),trim,0,.576,-2.015,'Rounded front bumper');
  add(beveledBox(1.59,.208,.265,.055),trim,0,.565,2.015,'Rounded rear bumper');
  add(beveledBox(1.03,.090,.046,.024),panelFinish?realSteel:steel,0,.509,-2.155,'Lower skid guard');
  add(beveledBox(.86,.195,.040,.022),trim,0,.977,-2.148,'Radiator recess');
  for(const y of [.915,.955,.995,1.035])add(box(.77,.015,.015),panelFinish?realSteel:steel,0,y,-2.172,'Grille fin');
 }else{
  add(box(1.60,.153,.28),trim,0,.555,-2.018,'Front bumper');
  add(box(1.57,.15,.265),trim,0,.555,2.015,'Rear bumper');
  add(box(.81,.166,.027),trim,0,.972,-2.152,'Radiator recess');
  for(const y of [.919,.961,1.003])add(box(.78,.017,.023),panelFinish?realSteel:steel,0,y,-2.168,'Grille fin');
 }
 add(box(.31,.079,.014),hub,0,.655,-2.169,'Unmarked front plate');
 add(box(.31,.079,.014),hub,0,.707,2.157,'Unmarked rear plate');
 batch(car);scene.add(car);return car;
}
