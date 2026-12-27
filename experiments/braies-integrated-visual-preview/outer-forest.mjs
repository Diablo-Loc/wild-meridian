// Actual aligned CC0 exterior CHM+historical orthophoto proxy, not a forest
// inventory. Never changes the inner walkable TIN/collision/road/water.
import * as T from './vendor/three.module.min.js';
export const outerForestBudget=Object.freeze({maxFaces:39000,maxDraws:3,farMin:20,promote:20.6,updateStep:.5,maxReflectionFaces:14807});
const base=new URL('./media/outer-forest/',import.meta.url),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),hyp=Math.hypot;
const segmentDistance=(x,z,pts)=>{let d=Infinity;for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,e]=pts[i],dx=c-a,dz=e-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1);d=Math.min(d,hyp(x-a-dx*t,z-b-dz*t));}return d;};
export function validateOuterForest(asset,data){
 if(asset?.schema!=='wm-braies-outer-forest-v1'||!data?.visualOnly||asset.sourceSchema!==data.meta.schema||!Array.isArray(asset.rows)||!Array.isArray(asset.historicCorridorLocalXZ)||asset.rows.length>4000||asset.sourceCrownMedianRGB?.length!==3)throw Error('Exterior source forest schema');
 for(const k of ['dtm-f32le.bin','dsm-f32le.bin','appearance-u8.bin','lake-mask-u8.bin'])if(asset.sourceHashes[k]!==data.meta.assetHashes[k])throw Error('Exterior forest source hash '+k);
 let crowns=0,clusters=0,maxRootError=0;const seen=new Set(),rows=[];
 for(const a of asset.rows){const [i,j,x,z,h,theta,radii,kind,rgb,clearance,support]=a,id=i+j*480;
  if(seen.has(id)||!Number.isInteger(i)||!Number.isInteger(j)||i<0||i>=480||j<0||j>=640||x!==-598.75+i*2.5||z!==-348.75+j*2.5||!data.inBounds(x,z)||data.insideInner(x,z)||data.lakeContains(x,z)||data.lakeMask[id]!==0||data.appearance[id]!==3||!Number.isFinite(h)||h<5||h>40||Math.abs(h-(data.dsm[id]-data.dtm[id]))>.000002||!Number.isFinite(theta)||theta<0||theta>=2*Math.PI||!Array.isArray(radii)||radii.length!==4||radii.some(v=>!Number.isFinite(v)||v<1.14||v>30)||!rgb.every(v=>Number.isInteger(v)&&v>=16&&v<=108)||support<.78||support>1)throw Error('Exterior forest row '+id);
  const r=Math.max(...radii),dist=Math.min(data.distanceToLake(x,z),segmentDistance(x,z,asset.historicCorridorLocalXZ));if(dist<5+r-0.001||Math.abs(dist-5-clearance)>.001)throw Error('Exterior forest footprint crossed source reservation '+id);
  if(kind==='crown'){if(Math.max(Math.abs(x),Math.abs(z))-98.75>90||radii.some(v=>v!==radii[0]))throw Error('Exterior tree source band');crowns++;}else if(kind==='cluster'){if(Math.max(Math.abs(x),Math.abs(z))-98.75<=90)throw Error('Exterior volume source band');clusters++;}else throw Error('Exterior forest type');
  const y=data.sampleVisualTerrain(x,z),nativeY=data.sampleTerrain(x,z);if(!Number.isFinite(y)||!Number.isFinite(nativeY))throw Error('Exterior forest surface missing');maxRootError=Math.max(maxRootError,Math.abs(y-nativeY));
  rows.push(Object.freeze({id,i,j,x,y,z,h,theta,radii:Object.freeze(radii),r,kind,rgb:Object.freeze(rgb),support}));seen.add(id);
 }
 const faces=crowns*24+clusters*8+asset.maxNearPromotions*(214-24);if(crowns!==asset.crownCount||clusters!==asset.clusterCount||!Number.isInteger(asset.maxNearPromotions)||asset.maxNearPromotions<1||faces!==asset.maxFaces||faces>outerForestBudget.maxFaces||asset.reflectionFaces!==rows.length*4||asset.reflectionFaces>outerForestBudget.maxReflectionFaces)throw Error('Exterior source forest geometry budget');
 return {rows:Object.freeze(rows),crowns,clusters,maxRootError};
}
function materialColour(row,palette,k=1){const t=clamp(.67+(row.rgb[1]-40)*.008,.67,1.16);return new T.Color().setRGB(palette[0]/255,palette[1]/255,palette[2]/255,T.SRGBColorSpace).multiplyScalar(t*k);}
// The low-cost distal geometry is genuine sparse 3D crown volume, not a
// ground tint or camera-facing quad. Ring radii were clipped to registered
// canopy-support cells; center top is an actual measured native CHM value.
export function createOuterForestVolume(rows,data,palette,{reflection=false}={}){
 const position=[],colors=[],index=[];
 const push=(p,c)=>{const i=position.length/3;position.push(...p);colors.push(c.r,c.g,c.b);return i;};
 for(const a of rows){if(!reflection&&a.kind!=='cluster')continue;const count=reflection?3:4,n=position.length/3,top=push([a.x,a.y+a.h,a.z],materialColour(a,palette,1.13)),ring=[];
  // Reflection is a separate actual height/footprint proxy, not a repeated
  // fake skyline: tetrahedron, same source support, 4 faces per placement.
  for(let k=0;k<count;k++){const t=a.theta+k*2*Math.PI/count,r=reflection?Math.min(...a.radii):a.radii[k],x=a.x+Math.cos(t)*r,z=a.z+Math.sin(t)*r;
   // The measured center is guaranteed exterior; the footprint may overhang
   // the seam naturally, but never lake/observed historical access buffer.
   const edgeY=data.sampleVisualTerrain(x,z),terrainY=Number.isFinite(edgeY)?edgeY:a.y,localCHM=data.sampleSurface(x,z);
   const h=clamp(Number.isFinite(localCHM)?localCHM*.73:a.h*.73,a.h*.42,a.h*.90),y=terrainY+h;
   ring.push(push([x,y,z],materialColour(a,palette,.88+.09*Math.sin(t))));
  }
  if(reflection){for(let k=0;k<3;k++)index.push(top,ring[(k+1)%3],ring[k]);index.push(...ring);}
  else{const bottom=push([a.x,a.y+a.h*.10,a.z],materialColour(a,palette,.55));for(let k=0;k<4;k++)index.push(top,ring[(k+1)%4],ring[k],bottom,ring[k],ring[(k+1)%4]);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();g.userData={visualOnly:true,source:'measured aligned DSM-DTM proxy geometry, no species/stem census',reflection};return g;
}
// Merge *proxy geometry only*: preserve the source terrain mesh and its
// rooted canopy unchanged, still one exterior reflection draw (<=45k faces).
export function mergeOuterForestReflection(terrainMesh,crownGeometry){
 const a=terrainMesh.geometry,b=crownGeometry,positions=[],normals=[],colours=[],indices=[];let off=0;
 for(const g of [a,b]){const p=g.attributes.position,c=g.attributes.color,n=g.attributes.normal;if(!p||!c||!n||!g.index)throw Error('Exterior source proxy vertex colours');positions.push(...p.array);normals.push(...n.array);colours.push(...c.array);for(const i of g.index.array)indices.push(i+off);off+=p.count;}
 if(indices.length/3>45000)throw Error('Exterior forest reflection budget');const result=new T.BufferGeometry();result.setAttribute('position',new T.Float32BufferAttribute(positions,3));result.setAttribute('color',new T.Float32BufferAttribute(colours,3));result.setAttribute('normal',new T.Float32BufferAttribute(normals,3));result.setIndex(indices);result.computeBoundingSphere();result.userData={visualOnly:true,outerTerrainFaces:a.index.count/3,outerForestProxyFaces:b.index.count/3};
 // Water creates/owns its own Lambert proxy material; unused placeholder
 // borrowed from outer terrain; no visibility changes to actual scene.
 const m=new T.Mesh(result,terrainMesh.material);m.name='Exterior surveyed land and canopy proxy (reflection only)';m.matrixAutoUpdate=false;m.matrix.copy(terrainMesh.matrixWorld);m.updateMatrixWorld(true);return m;
}
const radiusOf=g=>{const p=g.attributes.position;let r=0;for(let i=0;i<p.count;i++)r=Math.max(r,hyp(p.getX(i),p.getZ(i)));return r;};
export function createOuterForest(scene,outer,canopy,{fetchFn=globalThis.fetch,asset:provided}={}){
 let state='pending',error=null,asset=null,validated=null,visible=false,disposed=false,volume=null,far=null,mid=null,reflectionMesh=null,lastX=Infinity,lastZ=Infinity,stats=null,crownRows=[],sourceRadius=0,allocationKey=null,bufferWrites=0;
 const own=new Set(),mat=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),axis=new T.Vector3(0,1,0),tint=new T.Color();
 const setVisible=v=>{visible=!!v&&state==='ready';if(far)far.visible=visible&&far.count>0;if(mid)mid.visible=visible&&mid.count>0;if(volume)volume.visible=visible;return visible;};
 function update(x,z,force=false){if(state!=='ready'||!Number.isFinite(x)||!Number.isFinite(z)||!force&&hyp(x-lastX,z-lastZ)<outerForestBudget.updateStep)return;lastX=x;lastZ=z;
  const near=[],distant=[];let nearest=Infinity;for(const r of crownRows){const d=(r.x-x)**2+(r.z-z)**2;if(d<outerForestBudget.promote**2)near.push(r);else{distant.push(r);nearest=Math.min(nearest,d);}}const key=near.map(a=>a.id).join(',');
  if(near.length>asset.maxNearPromotions)throw Error('Exterior walker near-promotion reserve exceeded');
  const assign=(m,rows)=>{const g=m.geometry,top=g.boundingBox.max.y,radius=sourceRadius;for(let i=0;i<rows.length;i++){const a=rows[i],horiz=a.r/radius;p.set(a.x,a.y,a.z);q.setFromAxisAngle(axis,a.theta);s.set(horiz,a.h/top,horiz);mat.compose(p,q,s);m.setMatrixAt(i,mat);tint.setScalar(clamp(.77+(a.rgb[1]-40)*.004,.77,1.04));m.setColorAt(i,tint);}m.count=rows.length;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(m.count)m.computeBoundingSphere();};
  if(key!==allocationKey){assign(far,distant);assign(mid,near);allocationKey=key;bufferWrites++;setVisible(visible);}
  const faces=volume.geometry.index.count/3+far.count*24+mid.count*214;if(faces>outerForestBudget.maxFaces)throw Error('Exterior forest actual triangles exceed cap');
  stats={visualOnly:true,crowns:validated.crowns,clusters:validated.clusters,farCrowns:far.count,nearActualMids:mid.count,nearestFarDistanceM:distant.length?Math.sqrt(nearest):null,bufferWrites,faces,draws:1+Number(far.count>0)+Number(mid.count>0),maxFaces:asset.maxFaces,maxNearPromotions:asset.maxNearPromotions,reflectionFaces:asset.reflectionFaces,sourceCells:asset.sourceCells,representedCells:asset.representedCells,footprintCells:asset.footprintCells,sourceToRenderRootOffsetM:validated.maxRootError};
 }
 const ready=(async()=>{try{
  if(!outer?.data?.visualOnly||outer.status!=='ready'||canopy?.status!=='ready'&&canopy?.status!=='lod-fallback')throw Error('Exterior forest requires actual outer terrain and base true 3D canopy');
  if(provided)asset=provided;else{const response=await fetchFn(new URL('stand.json',base));if(!response.ok)throw Error('Optional exterior forest source unavailable');asset=await response.json();}if(disposed)return false;
  validated=validateOuterForest(asset,outer.data);crownRows=validated.rows.filter(r=>r.kind==='crown');const models=canopy.batches,actualFar=models.get('far-fir'),actualMid=models.get('fir-mid');if(actualFar?.geometry?.index?.count/3!==24||actualMid?.geometry?.index?.count/3!==214)throw Error('Exterior forest actual source model unavailable');sourceRadius=Math.max(radiusOf(actualFar.geometry),radiusOf(actualMid.geometry));
  const g=createOuterForestVolume(validated.rows,outer.data,asset.sourceCrownMedianRGB),m=new T.MeshLambertMaterial({name:'Braies actual exterior CHM crown volumes',vertexColors:true,side:T.FrontSide});own.add(g);own.add(m);volume=new T.Mesh(g,m);volume.name='Braies actual exterior crown clusters / visual-only';volume.visible=false;volume.userData.visualOnly=true;
  far=new T.InstancedMesh(actualFar.geometry,actualFar.material,validated.crowns);mid=new T.InstancedMesh(actualMid.geometry,actualMid.material,asset.maxNearPromotions);for(const mesh of [far,mid]){mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.visible=false;mesh.count=0;mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.visualOnly=true;}far.name='Braies exterior CC0 source far crowns';mid.name='Braies exterior close actual source fir mid proxy';
  const proxy=createOuterForestVolume(validated.rows,outer.data,asset.sourceCrownMedianRGB,{reflection:true});try{reflectionMesh=mergeOuterForestReflection(outer.mesh,proxy);}finally{proxy.dispose();}own.add(reflectionMesh.geometry);
  scene.add(volume,far,mid);state='ready';update(0,0,true);return true;
 }catch(e){error=String(e?.message??e);state='fallback';for(const m of [volume,far,mid])if(m){scene.remove(m);m.dispose?.();}for(const o of own)o.dispose();own.clear();volume=far=mid=reflectionMesh=null;return false;}})();
 function dispose(){disposed=true;for(const m of [volume,far,mid])if(m){scene.remove(m);m.dispose?.();}for(const o of own)o.dispose();own.clear();state='disposed';visible=false;}
 return {ready,update,setVisible,dispose,get status(){return state;},get error(){return error;},get visible(){return visible;},get stats(){return stats;},get rows(){return validated?.rows??[];},get reflectionMesh(){return reflectionMesh;},get meshes(){return [volume,far,mid].filter(Boolean);}};
}
