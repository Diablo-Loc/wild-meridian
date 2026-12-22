import * as T from './vendor/three.module.min.js';
import {HALF,WATER,LAKE_WALK_Z,roadX,stops,smooth} from './world.mjs';

const yawAt=z=>Math.atan2(roadX(z+2)-roadX(z-2),4);
const slopeAt=z=>(roadX(z+2)-roadX(z-2))/4;
const postOffset=6.2,boardWidth=2.30,boardHeight=.95,boardDepth=.065;
const atlasUrl=new URL('./media/road/scenic-signs.webp',import.meta.url);

// Adapt intervals to the actual curve and its arc length; the marker line
// stays outside the full shoulder and clear of the lake footpath/markers.
export function roadDelineators(surface){
 const posts=[];
 for(let z=-HALF+10;z<HALF;){
  const yaw=yawAt(z),slope=slopeAt(z);
  for(const side of [-1,1]){
   if(side===1&&(Math.abs(z-LAKE_WALK_Z)<10||stops.some(s=>Math.abs(z-(s.z-8))<5.2)))continue;
   const x=roadX(z)+side*postOffset,y=surface(x,z);
   if(!Number.isFinite(y)||y<=WATER+.35)continue;
   posts.push({x,y:y-.055,z,yaw,side,ground:y});
  }
  const bend=Math.abs(slopeAt(z+6)-slopeAt(z-6))/12;
  const interval=43-13*smooth(.0012,.0075,bend);
  z+=interval/Math.sqrt(1+slope*slope);
 }
 return posts;
}

// All sides are real mesh faces. The dark band and small inset pale
// reflector faces sit in the upper part of the post, rather than adding
// a material/mesh/draw per component. They are not simulated headlamps.
export function roadDelineatorGeometry(){
 const positions=[],colors=[],C=new T.Color();
 function quad(a,b,c,d,color){
  C.setHex(color);positions.push(...a,...b,...c,...a,...c,...d);
  for(let i=0;i<6;i++)colors.push(C.r,C.g,C.b);
 }
 const rows=[[0,.18,.13],[.68,.155,.119],[.91,.145,.112],[1.035,.130,.10]];
 const ring=([y,w,d])=>[[-w/2,y,-d/2],[w/2,y,-d/2],[w/2,y,d/2],[-w/2,y,d/2]];
 for(let row=0;row+1<rows.length;row++){
  const a=ring(rows[row]),b=ring(rows[row+1]);
  for(let side=0;side<4;side++){
   const next=(side+1)%4;
   const tone=row===1&&(side===0||side===2)?0x252c29:row===0?0xdad9cf:0xe9e6d8;
   quad(a[side],b[side],b[next],a[next],tone);
  }
 }
 const top=ring(rows.at(-1)),bottom=ring(rows[0]);
 quad(top[3],top[2],top[1],top[0],0xe9e7df);quad(...bottom,0xb1afa5);
 const x=.036,z=.061;
 quad([-x,.745,-z],[-x,.855,-z],[x,.855,-z],[x,.745,-z],0xf2dfb5);
 quad([x,.745,z],[x,.855,z],[-x,.855,z],[-x,.745,z],0xf2dfb5);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
}
function localPoint(a,dx,y,dz=0){
 const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
 return [a.x+c*dx+s*dz,y,a.z-s*dx+c*dz];
}
export function scenicSignPlacements(surface){
 const signs=[];
 for(let i=0;i<stops.length;i++){
  const stop=stops[i],z=stop.z-8,x=roadX(z)+6.7,yaw=yawAt(z);
  const a={x,z,yaw,index:i,name:stop.name};
  const feet=[-.69,.69].map(dx=>{
   const [X,,Z]=localPoint(a,dx,0);
   return {x:X,z:Z,y:surface(X,Z)};
  });
  if(feet.some(f=>!Number.isFinite(f.y)||f.y<=WATER+.35))continue;
  const centerY=Math.max(...feet.map(f=>f.y))+2.28;
  signs.push({...a,feet,centerY,boardWidth,boardHeight,boardDepth});
 }
 return signs;
}

// Merge all four plates/supports into two small meshes, with correctly
// oriented atlas UVs for a driver approaching from either direction.
export function scenicSignGeometry(signs){
 const faceP=[],faceU=[],frameP=[],frameC=[],color=new T.Color();
 const rgb=hex=>{color.setHex(hex);return [color.r,color.g,color.b];};
 function box(sign,w,h,d,x,y,z,tone){
  const raw=new T.BoxGeometry(w,h,d).toNonIndexed(),p=raw.attributes.position;
  const shade=rgb(tone);
  for(let i=0;i<p.count;i++){
   frameP.push(...localPoint(sign,x+p.getX(i),y+p.getY(i),z+p.getZ(i)));frameC.push(...shade);
  }
  raw.dispose();
 }
 for(const a of signs){
  const top=a.centerY+.18;
  for(let j=0;j<2;j++){
   const base=a.feet[j].y-.075;
   box(a,.088,top-base,.088,j===0?-.69:.69,(top+base)/2,0,0x91968f);
  }
  box(a,boardWidth,boardHeight,boardDepth,0,a.centerY,0,0x574a3f);
  const col=a.index%2,row=Math.floor(a.index/2);
  const u0=(col*512+4)/1024,u1=(col*512+508)/1024;
  const v0=1-(row*256+235)/512,v1=1-(row*256+21)/512;
  for(const sign of [1,-1]){
   const l=-sign*boardWidth*.5,r=sign*boardWidth*.5,b=a.centerY-boardHeight*.5,t=a.centerY+boardHeight*.5,dz=sign*(boardDepth*.5+.002);
   const points=[localPoint(a,l,b,dz),localPoint(a,r,b,dz),localPoint(a,r,t,dz),localPoint(a,l,t,dz)];
   faceP.push(...points[0],...points[1],...points[2],...points[0],...points[2],...points[3]);
   faceU.push(u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1);
  }
 }
 const frame=new T.BufferGeometry(),faces=new T.BufferGeometry();
 frame.setAttribute('position',new T.Float32BufferAttribute(frameP,3));
 frame.setAttribute('color',new T.Float32BufferAttribute(frameC,3));frame.computeVertexNormals();frame.computeBoundingSphere();
 faces.setAttribute('position',new T.Float32BufferAttribute(faceP,3));
 faces.setAttribute('uv',new T.Float32BufferAttribute(faceU,2));faces.computeVertexNormals();faces.computeBoundingSphere();
 return {frame,faces};
}

export function createScenicSignAtlas({loadTexture}={}){
 let state=loadTexture||typeof document!=='undefined'?'idle':'fallback',attempt,map=null;
 function load(){
  if(attempt)return attempt;
  if(state==='fallback')return Promise.resolve(false);
  state='loading';
  const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));
  attempt=Promise.resolve().then(()=>loader(atlasUrl)).then(tex=>{
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;map=tex;state='ready';return true;
  }).catch(()=>{state='fallback';return false;});
  return attempt;
 }
 return {load,get state(){return state;},get map(){return map;}};
}
const sharedAtlas=createScenicSignAtlas();
export const scenicSignState=()=>sharedAtlas.state;
// Soft daylight-only fill for readable matte lettering when the face is
// turned away from the sun; never an emissive sign at night.
export const scenicSignFill=(sunY,mist=0)=>.26*smooth(-.06,.28,sunY)*(1-.28*Math.max(0,Math.min(1,mist)));

// A complete local artwork applies in one swap; if the file is missing,
// the previous markers and boards remain visible exactly as before.
export function buildRoadFurniture(scene,surface,{legacy=[],atlas=sharedAtlas}={}){
 const posts=roadDelineators(surface),signs=scenicSignPlacements(surface);
 const markerMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
 const mesh=new T.InstancedMesh(roadDelineatorGeometry(),markerMat,posts.length);
 mesh.name='Shoulder delineators';
 const position=new T.Vector3(),scale=new T.Vector3(1,1,1),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),m=new T.Matrix4();
 posts.forEach((p,i)=>{
  q.setFromAxisAngle(axis,p.yaw);mesh.setMatrixAt(i,m.compose(position.set(p.x,p.y,p.z),q,scale));
 });
 mesh.computeBoundingSphere();
 const {frame,faces}=scenicSignGeometry(signs);
 const frameMesh=new T.Mesh(frame,new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));
 frameMesh.name='Scenic sign supports and plate edges';
 const faceMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.81,emissive:0xffffff,emissiveIntensity:0});
 const faceMesh=new T.Mesh(faces,faceMat);
 faceMesh.name='Scenic route destination panels';
 const upgraded=[mesh,frameMesh,faceMesh];
 for(const obj of upgraded){obj.visible=false;scene.add(obj);}
 let active=false;
 function update(){
  if(active||atlas.state!=='ready')return;
  faceMat.map=atlas.map;faceMat.emissiveMap=atlas.map;faceMat.needsUpdate=true;
  for(const obj of legacy)obj.visible=false;
  for(const obj of upgraded)obj.visible=true;
  active=true;
 }
 atlas.load();
 return {update,setDaylight(sunY,mist){faceMat.emissiveIntensity=scenicSignFill(sunY,mist);},posts:posts.length,signs:signs.length,get active(){return active;}};
}
