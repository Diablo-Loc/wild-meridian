import {focusAxis} from './ground-grid.mjs';
import {scarpInfluence,scarpFootingWeight,createLocalScarpSurface} from './headwall-feature.mjs';
import {createMeadowCarpet} from './meadow-carpet.mjs';
import {meadowFloorWeight,applyMeadowFloor} from './meadow-floor.mjs';
import {wetMeadow,wetMeadowCover,willowGeometry,wetMarginVisible,installWetMarginLOD} from './wet-meadow.mjs';
import {valleyForest,valleyForestCover,exposedHeadwall} from './valley-forest.mjs';
import {needleSprays,spruceNeedleMaterial,spruceNeedlesNear} from './spruce-needles.mjs';
import * as legacyBoughs from './photographic-spruce.mjs';
const {photographicSpruce,photographicBoughMaterial}=await import('./near-photographic-spruce.mjs').catch(()=>legacyBoughs);
import {applyRoadVerge,vergeSunStrength} from './road-verge.mjs';
import {descentWoodland,woodlandCover} from './descent-woodland.mjs';
import {wagonContact,installWagonContact} from './vehicle-contact.mjs';
import {applyShoreDeposits} from './shore-deposits.mjs';
import {applyLakesideTrail} from './lakeside-trail.mjs';
import {foregroundSpruceDetail,hangingSpruce} from './spruce-boughs.mjs';
import {applyCanopyShade,crownVolume} from './canopy-shade.mjs';
import {northCopse,northCopseCover} from './north-copse.mjs';
import {fernGeometry,gradeNorthVerge,northVerge} from './north-verge.mjs';
import {triangleSurface} from './west-footing.mjs';
import {westSlopeWeights,westSlopePalette} from './west-slope.mjs';
import {descentMeadowWeights,gradeDescentMeadow,descentTussocks} from './descent-meadow.mjs';
import * as T from './vendor/three.module.min.js';import {HALF,WATER,terrain,legacyTerrain,beforeSpur,priorSpurSurface,shiftedSpur,roadX,fb,noise,seedRand,clamp,smooth,stops,lakeWalk,dolomiteColorWeight} from './world.mjs';
import {addRoad,roadGroundGrader} from './road.mjs';
import {buildRoadFurniture} from './road-furniture.mjs';
import {surface} from './materials.mjs';
import {createTerrainCompatibility,inspectProgram} from './terrain-compatibility.mjs';
import {addRidges} from './ridges.mjs';
import {firPlant,shoreGrove} from './fir.mjs';
import {applyHeadwallAlbedo} from './headwall-material.mjs';
import {headwallPhotoWeight,applyHeadwallPhoto} from './headwall-photo.mjs';
import {applyGroundDetail} from './ground-detail.mjs';
import {tuftGeometry,shoreTufts,clusteredShoreTufts,westMeadow,meadowLeafGeometry} from './understory.mjs';
import {buildForest,spruceGeometry} from './forest.mjs';
import {stoneGeometry,coastalStones,rockClearance,seatBroadRock,shapeDescentErratic} from './stone.mjs';
import {contactRegion,makeContactAtlas,stoneContact,rootContact,applyGroundContact} from './ground-contact.mjs';
// Optional stand module; failed load reproduces the old immutable planting.
const passGroveModule=await import('./pass-grove.mjs').catch(()=>null);
const passBiome=await import('./pass-biome.mjs').catch(()=>null);
const westernWoodland=await import('./western-woodland.mjs').catch(()=>null);
const shoreFloorModule=await import('./shore-floor.mjs').catch(()=>null);
const soilModule=await import('./descent-soil.mjs').catch(()=>null);
const passGroundModule=await import('./pass-ground-realism.mjs').catch(()=>null);
const humusModule=await import('./humus-floor.mjs').catch(()=>null);
const terrainSpecializer=await import('./terrain-specializer.mjs').catch(()=>null);
const continuousFloorModule=await import('./continuous-pass-floor.mjs').catch(()=>null);
const boulderModule=await import('./weathered-boulders.mjs').catch(()=>null);
const apronModule=await import('./pass-apron.mjs').catch(()=>null);
const descentCanopyModule=await import('./descent-canopy.mjs').catch(()=>null);
const livingFloraModule=await import('./living-flora.mjs').catch(()=>null);
const woodlandBotany=await import('./woodland-botany.mjs').catch(()=>null);
const eastApronModule=await import('./east-pass-apron.mjs').catch(()=>null);
const matureFirModule=await import('./mature-fir.mjs').catch(()=>null);
const easternWoodland=await import('./eastern-woodland.mjs').catch(()=>null);
const westernFloor=await import('./western-floor.mjs').catch(()=>null);
const passUnderstoryModule=await import('./pass-understory.mjs').catch(()=>null);
const roadEdgeModule=await import('./road-edge-detail.mjs').catch(()=>null);
const survey=await import('./survey-massif.mjs').catch(()=>null);
const alpineRockModule=await import('./alpine-rock-detail.mjs').catch(()=>null);
const meadowDriftModule=await import('./meadow-drift.mjs').catch(()=>null);
const alderModule=await import('./alder-groves.mjs').catch(()=>null);
const roadWeathering=await import('./road-weathering.mjs').catch(()=>null);
const pavementFinish=await import('./pavement-finish.mjs').catch(()=>null);
const regrowthModule=await import('./regrowth.mjs').catch(()=>null);
const limestone=await import('./limestone-ledges.mjs').catch(()=>null);
const deadwoodModule=await import('./woodland-fringe.mjs').catch(()=>null);
const closureModule=await import('./canopy-transfer.mjs').catch(()=>null);
const rand=seedRand(280720),color=new T.Color(),v=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),m=new T.Matrix4(),sz=new T.Vector3();
const mat=(col)=>new T.MeshStandardMaterial({color:col,roughness:.94});function obj(geo,ma,x,y,z,g){let a=new T.Mesh(geo,ma);a.position.set(x,y,z);g.add(a);return a}
// Use the same world coordinates at every LOD. The base mesh spends
// vertices near the walking area instead of repeating a 20 m grid at the bank.
function planeMesh(n,extent,getY,getColor){const xs=Array.from({length:n+1},(_,i)=>focusAxis(i,n,extent,-275)),zs=Array.from({length:n+1},(_,i)=>focusAxis(i,n,extent,-85)),grade=roadGroundGrader(xs,zs);let p=[],c=[],idx=[];for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){let X=xs[x],Z=zs[z],Y=getY(X,Z);p.push(X,grade(x,z,Y),Z);getColor(X,Y,Z,color);c.push(color.r,color.g,color.b);if(x<n&&z<n){let i=z*(n+1)+x;idx.push(i,i+n+1,i+1,i+1,i+n+1,i+n+2)}}let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(idx);geo.computeVertexNormals();return geo}
function addInst(scene,geo,material,arr,base){if(!arr.length)return;let o=new T.InstancedMesh(geo,material,arr.length);arr.forEach(([x,y,z,h,r,sy=h,k=1],i)=>{q.setFromAxisAngle(axis,r);sz.set(h,sy,h);o.setMatrixAt(i,m.compose(v.set(x,y,z),q,sz));if(base){color.set(base).multiplyScalar(k);o.setColorAt(i,color)}});o.computeBoundingSphere();scene.add(o);return o}
// Same planting positions as v4; even the broader crowns keep their spruce shape by
// keeping a clear central leader and separate spruce boughs.
export const matureGrove=Object.freeze([
 Object.freeze({dx:6,dz:-8,height:10.8,width:11.9,seed:7261,layered:true}),
 Object.freeze({dx:11,dz:-15,height:12.3,width:13.3,seed:8073}),
 Object.freeze({dx:8,dz:24,height:13.1,width:12.6,seed:5137,layered:true}),
]);
export function createLand(scene,{renderer=scene.userData.nativeRenderer??null,webgl2=scene.userData.nativeWebGL2!==false,matureTrees=true,bandedCliff=true,westSlope=true,verge=true,copse=true,canopy=true,hangingBoughs=true,groundedBoulders=true,descentErratics=true,descentMeadow=true,erodedHeadwall=true,lakesideGravel=true,shoreDeposits=true,shorePlants=true,wagonShadow=true,woodland=true,roadVerge=true,needleSprigs=true,forestedValley=true,wetMargin=true,meadowFloor=true,meadowCarpet=true,photographicBoughs=true,midBoughs=true,headwallPhoto=true,roadFurniture=true}={}){
 const closure=renderer?.getContext&&webgl2?closureModule?.createCanopyTransfer(fetch,renderer,inspectProgram):null;
 const moss=new T.Color(0x727956),meadow=new T.Color(0xa3a064),pine=new T.Color(0x4d624a),rock=new T.Color(0x797b70),dolomite=new T.Color(0xac9b84),shore=new T.Color(0xaaa78e),wetShore=new T.Color(0x777963),snow=new T.Color(0xd0d4cc);
 const grassBench=new T.Color(0xbab676),sheltered=new T.Color(0x4a5d43),exposedShelf=new T.Color(0xa59b86),slopeTone=new T.Color(), vergeGreen=new T.Color(0x88945d), vergeStraw=new T.Color(0xb1a776), copseMoss=new T.Color(0x6e7855);
 const duff=new T.Color(0x536047),wetGreen=new T.Color(0x82975a);
 const descentColors=[0x8d9258,0x596c48,0xc4ae79,0xa59580].map(v=>new T.Color(v)),descentTone=new T.Color();
 const meadowWeights=[],headwallPhotoWeights=[];
 const ground=planeMesh(256,HALF+120,terrain,(x,y,z,c)=>{
  const k=fb(x/105,z/105),s=Math.hypot(terrain(x+4,z)-y,terrain(x,z+4)-y)/4,exposure=dolomiteColorWeight(x,y,z,s);
  if(meadowFloor)meadowWeights.push(meadowFloorWeight(x,y,z,s));
  if(headwallPhoto)headwallPhotoWeights.push(headwallPhotoWeight(x,y,z,s,exposure));
  c.copy(moss).lerp(meadow,smooth(.43,.80,k)).lerp(pine,smooth(.54,.81,fb(x/330+11,z/330))*.83)
   .lerp(rock,smooth(.28,.88,s)).lerp(shore,1-smooth(21,31,y))
   .lerp(wetShore,(1-smooth(WATER+.1,WATER+1.65,y))*.68).lerp(snow,smooth(290,380,y)*.6);
  if(bandedCliff)applyHeadwallAlbedo(c,x,y,z,s,exposure,erodedHeadwall);else c.lerp(dolomite,exposure);
  if(westSlope)westSlopePalette(c,westSlopeWeights(x,y,z,s),grassBench,sheltered,exposedShelf,slopeTone);
  if(copse)c.lerp(copseMoss,.33*northCopseCover(x,y,z));
  if(verge)gradeNorthVerge(c,x,y,z,vergeGreen,vergeStraw);
  if(descentMeadow)gradeDescentMeadow(c,descentMeadowWeights(x,y,z,s),...descentColors,descentTone);
  if(woodland)c.lerp(duff,.48*woodlandCover(x,y,z));
  if(forestedValley)c.lerp(duff,.3*valleyForestCover(x,y,z,s));
  if(wetMargin)c.lerp(wetGreen,.70*wetMeadowCover(x,y,z));
  if(passGroveModule)c.lerp(duff,.30*passGroveModule.passGroveCover(x,y,z,s));
  c.multiplyScalar(.76+.39*k);
 });
 let uv=[],P=ground.attributes.position;for(let i=0;i<P.count;i++)uv.push(P.getX(i)/4.5,P.getZ(i)/4.5);ground.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(meadowFloor)ground.setAttribute('meadowCover',new T.Float32BufferAttribute(meadowWeights,1));if(headwallPhoto)ground.setAttribute('headwallPhotoCover',new T.Float32BufferAttribute(headwallPhotoWeights,1));const groundMaterial=surface('forest_ground_04',{vertexColors:true,color:0xededed,relief:.66});const groundMesh=new T.Mesh(ground,groundMaterial);closure?.register(groundMaterial,'terrain');const compatibleBase=renderer?groundMaterial.clone():null;let terrainCompat=null;scene.add(groundMesh);
 if(survey){survey.addSurveyRidges(scene);}else{
  addRidges(scene);
  const oldRidges=scene.getObjectByName('Alpine ridges');
  if(oldRidges&&alpineRockModule){
   alpineRockModule.sculptAlpineRidges(oldRidges.geometry);
   alpineRockModule.applyAlpineRock(oldRidges.geometry,oldRidges.material,true);
  }
 }
 const roadMesh=addRoad(scene),roadSource=roadMesh.material,contactShadow=wagonContact();
 roadWeathering?.installRoadWeathering(roadMesh.material);
 pavementFinish?.installPavementFinish(roadMesh.material);
 let trees=[],rocks=[],posts=[],grass=[];const place=(x,z)=>{let y=legacyTerrain(x,z);if((x>roadX(z)+4&&x<roadX(z)+36&&Math.abs(z-stops[1].z)<29)||(x>roadX(z)+5&&Math.abs(z-635)<105&&x<roadX(z)+190)||y<WATER+2.1||Math.abs(x-roadX(z))<12||Math.abs(x-roadX(z))<24&&Math.abs(z-635)<22)return;let k=fb(x/280+17,z/280),h=(6+rand()*10)*(k+.55),r=rand()*6.28;if(k<.34||rand()<.12)return;trees.push([x,y-.45,z,h,r,h,.75+.35*rand()])};
 for(let i=0;i<9600;i++)place((rand()*2-1)*HALF,(rand()*2-1)*HALF);for(let i=0;i<1400;i++){let z=(rand()*2-1)*2100;place(roadX(z)+(rand()<.5?-1:1)*(12+rand()*126),z)}
 if(forestedValley)trees=trees.filter(([x,base,z])=>{
  if(x<=960||z<=-1510||z>=680||base<120)return true;
  const y=legacyTerrain(x,z),slope=Math.hypot(legacyTerrain(x+4,z)-y,legacyTerrain(x,z+4)-y)/4;
  return !exposedHeadwall(x,y,z,slope);
 });
 if(westernWoodland)trees=trees.filter(([x,,z])=>{
  if(!westernWoodland.westernZone(x,z))return true;
  const y=terrain(x,z),slope=Math.hypot(terrain(x+5,z)-y,terrain(x,z+5)-y)/5;
  return !westernWoodland.removeExposedWestTree(x,y,z,slope);
 });
 // Open up the footpath and lake view, frame it with asymmetrical groups
 // rather than random stems on the deck or an evenly planted avenue.
 const start=lakeWalk()[0], groveRoots=[],grove=[];
 for(const [dx,dz,h,r] of [
  [6,-8,14,1.3],[11,-15,18,2.6],[14,-20,10,4.2],[3,-24,16,5.8],
  [6,11,10,3.7],[10,17,15,5.2],[17,20,12,1.7],[8,24,18,4.8],
 ]){
  const x=start.x+dx,z=start.z+dz,y=terrain(x,z);
  const replaced=shoreGrove.find(p=>p.dx===dx&&p.dz===dz);
  const mature=matureTrees&&matureGrove.find(p=>p.dx===dx&&p.dz===dz);
  if(replaced)groveRoots.push(rootContact([x,y,z,replaced.height,r]));
  else if(mature&&y>WATER+1){
   grove.push({...mature,x,z,y,r});
   groveRoots.push(rootContact([x,y,z,mature.width,r]));
  }else if(y>WATER+1)trees.push([x,y-.015,z,h,r,h,.88+.12*Math.sin(r)]);
 }
 let matureTriangles=0;
 const closeSpruces=[],needleLod=spruceNeedleMaterial(),boughPhotos=photographicBoughs?photographicBoughMaterial(passBiome?{loadTexture:passBiome.loadDenseBoughs}:undefined):null;
 if(boughPhotos)passBiome?.installDenseBoughLighting(boughPhotos.material);
 if(grove.length){
  const foliage=new T.MeshStandardMaterial({name:'Original mature spruce foliage',vertexColors:true,roughness:1,side:T.DoubleSide});
  const bark=surface('pine_bark',{color:0xb4a48b,relief:.6});
  for(const t of grove){
   const g=spruceGeometry(0,t.seed,true);
   for(const [mesh,material,name] of [[g.foliage,foliage,'Mature spruce boughs'],[g.bark,bark,'Mature spruce trunk']]){
    const a=obj(mesh,material,t.x,t.y-.008,t.z,scene);
    a.rotation.y=t.r;a.scale.set(t.width,t.height/1.012,t.width*.93);a.name=name;
    matureTriangles+=mesh.attributes.position.count/3;
    if(mesh===g.foliage&&(boughPhotos||hangingBoughs&&t.layered)) {
     const layers=hangingBoughs&&t.layered;
     const anchors=layers&&needleSprigs?[]:null,detail=layers?hangingSpruce(t.seed,anchors):null;
     let sprigs=null;
     if(anchors){
      sprigs=new T.Mesh(needleSprays(anchors,t.seed),needleLod.material);
      sprigs.name='Near mature foliage / photographic needles';
      sprigs.visible=false;a.add(sprigs);
     }
     closeSpruces.push({a,x:t.x,z:t.z,coarse:mesh,material,detail,near:false,sprigs,sprigsNear:false,
      photo:boughPhotos?photographicSpruce(t.seed,true):null,photoNear:false,photoActive:false});
    }
   }
  }
 }
 const shoreWalk=lakeWalk(), nearShore=coastalStones(shoreWalk);
 for(let i=0;i<2700;i++){
  const x=(rand()*2-1)*2000,z=(rand()*2-1)*2000,y=beforeSpur(x,z);
  if(y<WATER-1||Math.abs(x-roadX(z))<8)continue;
  const r=(.7+rand()**2*8)*(y<WATER+7?1.38:1),turn=rand()*6.28,sy=r*(.45+.52*rand()),tint=.68+.4*rand();
  if(!rockClearance(x,z,r,shoreWalk))continue;
  if(Math.abs(z-shoreWalk[0].z)<34&&Math.abs(x-shoreWalk.at(-1).x)<43)continue;
  rocks.push([x,y,z,r,turn,sy,tint]);
 }
 const groundSurface=triangleSurface(ground.attributes.position.array,257);
 // Generate the same existing planting plan even when a remote high slope
 // changes. Otherwise rejecting a tree consumes fewer random values and
 // moves thousands of unrelated later trees. Re-seat only changed geology.
 const oldScarpSurface=createLocalScarpSurface(legacyTerrain);
 const plantingSurface=(x,z)=>oldScarpSurface(x,z)??priorSpurSurface(x,z)??groundSurface(x,z);
 const drainage=pavementFinish?.createDrainage(scene,groundSurface)??null;
 if(descentErratics)rocks=rocks.map(shapeDescentErratic);
 const stoneGeometries=Array.from({length:3},(_,i)=>stoneGeometry(i));
 const boulderGeometries=boulderModule?Array.from({length:3},(_,i)=>boulderModule.weatheredBoulderGeometry(i)):[];
 const broadCount=rocks.length;
 const shapeRegion=(rock,i)=>boulderModule?.boulderRegion(rock,i>=broadCount)??null;
 if(groundedBoulders){
  for(let i=0;i<rocks.length;i++){
   const rock=rocks[i],positions=(shapeRegion(rock,i)?boulderGeometries:stoneGeometries)[i%3].attributes.position.array;
   rock[1]=seatBroadRock(rock,positions,groundSurface,shiftedSpur(rock[0],rock[2])?0:.25);
  }
 }
 rocks.push(...nearShore);
 const plantedCopse=copse?northCopse(plantingSurface,trees,rocks):[];
 trees.push(...plantedCopse);
 const plantedWoodland=woodland?descentWoodland(plantingSurface,trees,rocks):[];
 trees.push(...plantedWoodland);
 const valleyTrees=forestedValley?valleyForest(plantingSurface,trees,rocks):[];
 trees.push(...valleyTrees);
 const passTrees=passGroveModule?passGroveModule.plantPassGrove(plantingSurface,trees,rocks):[];
 trees.push(...passTrees);
 const baseTrees=trees.slice();
 const alderTrees=alderModule?.alderPlanting(plantingSurface,baseTrees,rocks)??[];
 const regrowthPlants=regrowthModule?.regrowthPlanting(plantingSurface,[...baseTrees,...alderTrees],rocks)??[];
 const oldPlants=[...baseTrees,...alderTrees,...regrowthPlants];
 const priorLedges=passBiome?(limestone?.limestonePlanting(plantingSurface,oldPlants,rocks)??[]):[];
 const priorShrub=passBiome?(deadwoodModule?.fringePlanting(plantingSurface,oldPlants,rocks)??[]):[];
 const extraPassTrees=passBiome?.passExtraTrees(plantingSurface,oldPlants,[...rocks,...priorLedges,...priorShrub.map(p=>[p[0],p[1],p[2],p[3]*.45])])??[];
 trees.push(...extraPassTrees);
 const westStandTrees=westernWoodland?.westSlopePlanting(plantingSurface,[...trees,...alderTrees,...regrowthPlants],rocks)??[];
 const westStands=westernWoodland?.createWestStands(scene,westStandTrees,{boughPhotos,midTexture:passBiome&&boughPhotos?passBiome.sharedDenseMid(boughPhotos):null,midUpgrade:passBiome?material=>passBiome.installDenseBoughLighting(material,true):null})??null;
 const eastStandTrees=easternWoodland?.eastPlanting(plantingSurface,[...trees,...alderTrees,...regrowthPlants,...westStandTrees],rocks)??[];
 // Commit the old plan before grounding its surviving stems on the new
 // actual TIN. Only the altered cliff vicinity is touched; keep its newly
 // exposed rock bare. Original arrays/indices elsewhere remain immutable.
 const seatTrees=(arr)=>{
  for(let j=arr.length-1;j>=0;j--){
   const t=arr[j],x=t[0],z=t[2];const spur=shiftedSpur(x,z);if(!scarpFootingWeight(x,z)&&!spur)continue;
   const y=groundSurface(x,z),s=Math.hypot(groundSurface(x+4,z)-y,groundSurface(x,z+4)-y)/4;
   if(exposedHeadwall(x,y,z,s)||(spur&&(s>1.48||y>(easternWoodland?.eastTreeline(x,z)??285)+13))){arr.splice(j,1);continue;}
   const embed=Math.max(-.45,Math.min(-.015,t[1]-plantingSurface(x,z)));
   t[1]=y+embed;
  }
 };
 seatTrees(trees);seatTrees(eastStandTrees);seatTrees(alderTrees);seatTrees(regrowthPlants);
 const eastStands=easternWoodland?.createEastStands(scene,eastStandTrees,{boughPhotos,midTexture:passBiome&&boughPhotos?passBiome.sharedDenseMid(boughPhotos):null,midUpgrade:passBiome?material=>passBiome.installDenseBoughLighting(material,true):null})??null;
 const maturePass=matureFirModule?.maturePassPlanting(groundSurface,trees,[...rocks,...alderTrees,...regrowthPlants,...priorLedges,...priorShrub])??null;
 if(maturePass)trees=maturePass.trees;
 const descentPlan=matureFirModule?(descentCanopyModule?.planDescentCanopy(groundSurface,trees,[...rocks,...alderTrees,...regrowthPlants,...westStandTrees,...priorLedges])??null):null;
 const descentCanopy=descentPlan?descentCanopyModule.createDescentCanopy(scene,descentPlan):null;
 const forest=buildForest(scene,trees,{closure,baseGround:groundSurface,descentCanopy,boughPhotos,midBoughs,midTexture:passBiome&&boughPhotos?passBiome.sharedDenseMid(boughPhotos):null,midUpgrade:passBiome?material=>passBiome.installDenseBoughLighting(material,true):null});
 forest.update(roadX(stops[0].z),stops[0].z);
 const alders=alderModule?.createAlders(scene,alderTrees,addInst)??null;
 const regrowth=regrowthModule?.createRegrowth(scene,regrowthPlants,addInst)??null;
 const contact=makeContactAtlas(contactRegion(shoreWalk),[...rocks.map(stoneContact),...trees.map(rootContact),...alderTrees.map(rootContact),...groveRoots]);
 applyGroundContact(groundMaterial,contact);
 applyGroundDetail(groundMaterial);
 if(meadowFloor)applyMeadowFloor(groundMaterial);
 if(headwallPhoto)applyHeadwallPhoto(groundMaterial);
 alpineRockModule?.applyAlpineRock(ground,groundMaterial);
 if(meadowFloor)meadowDriftModule?.applyMeadowDriftGround(groundMaterial,groundSurface);
 const vergeLight={value:0};
 if(roadVerge)applyRoadVerge(groundMaterial,vergeLight);
 if(lakesideGravel)applyLakesideTrail(groundMaterial);
 if(shoreDeposits)applyShoreDeposits(groundMaterial);
 if(wagonShadow){installWagonContact(groundMaterial,contactShadow);installWagonContact(roadMesh.material,contactShadow);}
 const crowns=[
  ...grove.map(t=>crownVolume(t.x,t.y,t.z,t.height,t.width/t.height)),
  ...[firPlant,...shoreGrove].map(t=>crownVolume(t.x,terrain(t.x,t.z),t.z,t.height,t.width??1)),
 ];
 const updateCanopy=canopy?applyCanopyShade(groundMaterial,crowns):()=>{};
 let woodlandShade=null,shadeSun=null,shadeMist=0,shadeDisposed=false;
 const setCanopySun=(dir,mist)=>{shadeSun=dir;shadeMist=mist;closure?.sun(dir.y);updateCanopy(dir,mist);if(roadVerge)vergeLight.value=vergeSunStrength(dir.y);furniture?.setDaylight(dir.y,mist);};
 const strata=surface('mossy_rock',{color:0xd8d4be,relief:.54,vertexColors:true});
 const ledges=limestone?.createLimestoneLedges(scene,groundSurface,oldPlants,rocks,strata,addInst,groundMaterial)??null;
 const deadwood=deadwoodModule?.createWoodlandFringe(scene,groundSurface,oldPlants,rocks,surface('pine_bark',{vertexColors:true,color:0xd6d2c7,relief:.66}),addInst)??null;
 // Hide isolated objects only at the surveyed rock face. Retain the
 // entire original rock array, seating, modulo-3 geometry assignments
 // and planting clearances so not a single shore rock changes variant.
 const exposedSurveyRock=([x,y,z])=>y>315&&scarpInfluence(x,z)>.10;
 const surveyHiddenRockCount=rocks.filter(exposedSurveyRock).length;
 for(let j=0;j<3;j++){
  const obj=addInst(scene,stoneGeometries[j],strata,rocks.filter((rock,i)=>i%3===j&&!exposedSurveyRock(rock)&&!shapeRegion(rock,i)),0xffffff);
  if(obj)obj.name='Stratified rock '+j;
  for(const region of ['shore','pass']){
   const replacement=rocks.filter((rock,i)=>i%3===j&&!exposedSurveyRock(rock)&&shapeRegion(rock,i)===region);
   const mesh=replacement.length?addInst(scene,boulderGeometries[j],strata,replacement,0xffffff):null;
   if(mesh)mesh.name='Stratified rock weathered '+region+' '+j;
  }
 }
 const legacyFurniture=[];
 for(let z=-HALF+10;z<HALF;z+=38)for(let side of [-1,1]){let x=roadX(z)+side*5.2;posts.push([x,terrain(x,z)+.48,z,.17,0,1.02])}legacyFurniture.push(addInst(scene,new T.BoxGeometry(1,1,1),mat(0xc6c8ba),posts));
 // The prior markers are the exact offline fallback; swap only after
 // the original destination artwork is fully available.
 for(const stop of stops){let z=stop.z-8,x=roadX(z)+6.4,y=terrain(x,z),pole=obj(new T.CylinderGeometry(.11,.16,2.85,8),mat(0x584235),x,y+1.43,z,scene);legacyFurniture.push(pole,obj(new T.BoxGeometry(2.1,.79,.15),mat(0x936043),x,y+2.30,z,scene))}
 const furniture=roadFurniture?buildRoadFurniture(scene,groundSurface,{legacy:legacyFurniture}):null;
 addLakesideWalk(scene,!lakesideGravel);
 // Lighter curved grasses for the broad roadside, hand-shaped foreground at the lookout.
 const blades=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
 const passFloor=passUnderstoryModule?.createPassUnderstory(scene,groundSurface,groundMaterial,blades,passTrees,baseTrees,rocks,addInst)??null;
 const passField=passBiome&&meadowFloor?passBiome.passGroundField(groundSurface,trees):null;
 if(passField){
  terrainSpecializer?.bakeContacts(passField,[...trees.map(rootContact),...[...rocks,...priorLedges].filter(r=>r[3]>=.55).map(stoneContact)]);
  passBiome.installPassFloor(groundMaterial,passField);
 }
 const westField=westernWoodland&&westStandTrees.length?westernWoodland.westCanopyField(groundSurface,[...trees,...westStandTrees]):null;
 const westPhotoField=westField&&westernFloor?westernFloor.forestFloorField(groundSurface,westField):null;
 if(westPhotoField)westernFloor.installWestForestFloor(groundMaterial,westPhotoField,{meadow:meadowFloor});
 else if(westField)westernWoodland.installWestFloor(groundMaterial,westField);
 if(eastStandTrees.length)easternWoodland.installEastForestFloor(groundMaterial,easternWoodland.eastCanopyField(groundSurface,[...trees,...eastStandTrees]));
 const westGrass=westPhotoField?westernFloor.createWestFloorGrass(scene,groundSurface,westPhotoField,[...trees,...westStandTrees],rocks):null;
 const passGrass=passField?passBiome.createPassGrass(scene,groundSurface,passField,trees,[...rocks,...priorLedges],priorShrub,woodlandBotany):null;
 const passApron=apronModule?.createPassApron(scene,groundSurface,passField,groundMaterial,[...rocks,...priorLedges],trees,priorShrub,woodlandBotany,{revision:()=>!!passGround?.active,surface:(x,z,base=groundSurface(x,z))=>passGround?.surface(x,z,base)??base})??null;
 const matureSoil=matureFirModule?.installMatureForestSoil(groundMaterial,groundSurface,passField)??null;
 const organicModule=webgl2&&matureSoil&&passField&&passGroundModule&&continuousFloorModule?humusModule:null;
 if(matureSoil&&passField&&passGroundModule&&continuousFloorModule){continuousFloorModule.installContinuousPassFloor(groundMaterial);organicModule?.prepareHumus(groundMaterial,terrainSpecializer?.enhanceHumusShader);}
 const matureLitter=matureFirModule?.createMatureLitter(scene,groundSurface,passField)??null;
 const apronRoots=[...trees,...alderTrees,...regrowthPlants,...westStandTrees,...eastStandTrees];
 const apronRocks=[...rocks,...priorLedges,...priorShrub];
 const eastApronPlan=renderer&&eastApronModule?eastApronModule.planEastApron(groundSurface,apronRoots,apronRocks):null;
 // Protect established soil and unrelated plants/rocks from a forest-stage PRNG cascade.
 // Actual current stems still feed every tree instance and the woodland shadow caster.
 const meadowSeedRoots=eastApronPlan?[...apronRoots,...(eastApronPlan.meadowHistory??eastApronPlan.trees)]:apronRoots;
 const eastApronArt=eastApronPlan?eastApronModule.makeEastApronArt(eastApronModule.eastApronField(groundSurface,meadowSeedRoots,apronRocks)):null;
 eastApronArt?.install(groundMaterial);
 const eastApronPlants=eastApronPlan?eastApronModule.createEastApronPlanting(scene,eastApronPlan,addInst,woodlandBotany):null;
 const swardObserver={x:roadX(635)-2,z:635};const canSward=renderer?.capabilities?.isWebGL2&&eastApronArt&&woodlandBotany;let sward=null,swardState=canSward?'loading':'disabled';
 // Fetch only the bounded district after ordinary world initialization;
 // missing module, survey or botanical pack retains the complete previous pass.
 if(canSward)import('./alpine-sward.mjs').then(lib=>lib.growSward(scene,eastApronArt,groundSurface,meadowSeedRoots,apronRocks,woodlandBotany,ground.attributes.position.array,swardObserver,{established:()=>eastApronPlants?.settledMeshes,active:()=>passGround?.active,height:(x,z,b)=>passGround?.surface(x,z,b)??b})).then(b=>{sward=b;swardState='ready';},()=>{swardState='fallback';});
 const localTufts=shorePlants?clusteredShoreTufts(shoreWalk,nearShore,groundSurface):shoreTufts(shoreWalk,nearShore);
 for(let i=0;i<4760;i++){
  const z=(rand()*2-1)*HALF,x=roadX(z)+(rand()<.5?-1:1)*(6.6+rand()**2*65),y=terrain(x,z);
  if(y<WATER+1||(Math.abs(z-shoreWalk[0].z)<30&&Math.abs(x-shoreWalk.at(-1).x)<40))continue;
  const sx=.70+rand()*.9,sy=.50+rand()*1.03;
  grass.push([x,y-.04,z,sx,rand()*6.28,sy,.82+.20*rand()]);
 }
 if(descentMeadow){
  const clusters=descentTussocks(groundSurface,rocks);
  // Redistribute the existing descent budget; do not grow the frame.
  for(let i=0,j=0;i<grass.length&&j<clusters.length;i++)
   if(grass[i][2]>92&&grass[i][2]<440)grass[i]=clusters[j++];
 }
 const districts=eastApronArt?eastApronModule.roadsideDistricts(grass):[grass],roadsideGeometry=tuftGeometry(0,true);
 for(const rows of districts){const roadside=addInst(scene,roadsideGeometry,blades,rows,0xffffff);roadside.name='Roadside grass';}
 for(let i=0;i<3;i++){
  const patch=addInst(scene,tuftGeometry(i),blades,localTufts.filter((_,j)=>j%3===i),0xffffff);
  if(patch)patch.name='Lakeside sedges '+i;
 }
 const west=westMeadow(shoreWalk,rocks);
 const vergeTrees=[...baseTrees,...alderTrees,...grove.map(t=>[t.x,t.y,t.z]),...shoreGrove.map(t=>[start.x+t.dx,0,start.z+t.dz])];
 const north=verge?northVerge(groundSurface,rocks,vergeTrees):{grass:[],ferns:[]};
 const fernGeo=north.ferns.length?fernGeometry():null;
 const ferns=fernGeo&&addInst(scene,fernGeo,blades,north.ferns,0xffffff);
 if(ferns)ferns.name='North grove ferns';
 const meadowMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide,color:0xe3e5d6});
 const drift=addInst(scene,tuftGeometry(2,true),meadowMat,[...west.tufts,...north.grass],0xffffff);
 if(drift)drift.name='West meadow tussocks';
 const leaves=addInst(scene,meadowLeafGeometry(),meadowMat,west.forbs,0xffffff);
 if(leaves)leaves.name='West meadow rosettes';
 const wet=wetMargin?wetMeadow(groundSurface,rocks,vergeTrees):{shrubs:[],sedges:[],sprouts:[]};
 const willowMat=installWetMarginLOD(new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide}));
 const wetBlades=installWetMarginLOD(new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
 const wetMeshes=[];let wetTriangles=0;
 for(let i=0;i<2;i++){
  const geo=willowGeometry(i),group=wet.shrubs.filter((_,j)=>j%2===i);
  const w=addInst(scene,geo,willowMat,group,0xffffff);
  if(w){w.name='Wet meadow willow '+i;wetMeshes.push(w);wetTriangles+=geo.attributes.position.count/3*group.length;}
 }
 const close=wet.sedges.filter(([x,,z])=>roadX(z)-x<22&&Math.abs(z+85)<31),far=wet.sedges.filter(([x,,z])=>roadX(z)-x>=22||Math.abs(z+85)>=31);
 for(const [g,group,label] of [[tuftGeometry(2),close,'near'],[tuftGeometry(2,true),[...far,...wet.sprouts],'far']]){
  const sedge=addInst(scene,g,wetBlades,group,0xffffff);
  if(sedge){sedge.name='Wet meadow sedges '+label;wetMeshes.push(sedge);wetTriangles+=g.attributes.position.count/3*group.length;}
 }
 const wetPositions=[...wet.shrubs,...wet.sedges,...wet.sprouts],wetBounds=wetPositions.length?{
  minX:Math.min(...wetPositions.map(t=>t[0])),maxX:Math.max(...wetPositions.map(t=>t[0])),
  minZ:Math.min(...wetPositions.map(t=>t[2])),maxZ:Math.max(...wetPositions.map(t=>t[2]))
 }:null;
 const carpet=meadowCarpet?createMeadowCarpet(scene,groundSurface,{rocks,trees:vergeTrees,shrubs:wet.shrubs}):null;
 const meadowDrifts=meadowDriftModule?.createMeadowDrifts(scene,groundSurface,{rocks,trees:vergeTrees,shrubs:wet.shrubs})??null;
 const roadEdge=roadEdgeModule?.createRoadEdge(scene,groundSurface,{rocks,trees:vergeTrees,shrubs:wet.shrubs})??null;
 const shoreFloor=shoreFloorModule?.createShoreFloor(scene,groundSurface,rocks,groundMaterial,shoreWalk)??null;
 let shoulderBlend=null,layby=null,shoulderLoad='loading';
 const terrainReady=()=>!!terrainCompat?.active||matureSoil?.state==='ready'&&!!shoulderBlend?.active;
 const till=soilModule?.createDescentSoil(scene,groundMesh,terrainReady,groundSurface,rocks,()=>terrainCompat);
 const passGround=passGroundModule?.createPassGround(scene,groundMesh,roadMesh,groundSurface,rocks,terrainReady,terrainSpecializer,()=>organicModule?.humusState()==='ready',()=>terrainCompat);
 if(renderer)terrainCompat=createTerrainCompatibility(renderer,scene,groundMesh,roadMesh,groundMaterial,roadSource,compatibleBase,passField,ground,contact,headwallPhoto,eastApronArt,closure);
 // Keep photographed low plants and debris on the same ambient field as the soil.
 for(const material of [blades,...(passGrass?.materials??[]),...(passApron?.materials??[]),...(westGrass?.materials??[])])closure?.register(material,'understory');
 const livingFlora=livingFloraModule?.createLivingFlora(scene,(x,z)=>passGround?.surface(x,z,groundSurface(x,z))??groundSurface(x,z),passField,[...rocks,...priorLedges],trees,priorShrub,{habitat:organicModule?.understoryHabitat,layerBatch:organicModule?.plantBatch,botany:woodlandBotany,closure})??null;
 // The common shoulder blends *after* the apron, always. The optional
 // module's failure leaves the already-authored apron untouched.
 import('./layby.mjs').then(({createLayby})=>{
  layby=createLayby(scene,groundSurface,groundMaterial,[blades,meadowMat,wetBlades,...(carpet?[carpet.mesh.material]:[])]);
  return layby.ready;
 }).catch(()=>false).then(()=>import('./shoulder-blend.mjs')).then(({createShoulderBlend})=>{
  shoulderBlend=createShoulderBlend(ground,groundMaterial,roadSource,{onPhoto:pair=>{terrainCompat?.shoulder(pair);shoreFloor?.activate();}});
 }).catch(()=>{shoulderLoad='fallback';});

 // Optional, atomically loaded woody relics on the actual refined TIN.
 // Never hold up the start button or place on an unfinished coarse floor.
 const relicMaterial=new T.MeshLambertMaterial({color:0xffffff});closure?.register(relicMaterial,'understory');
 let relicLib=null,relicModule=null,relicMesh=null,relicPending=false;
 function ensureRelics(x,z){
  const local=!!(passGround?.active&&Math.abs(z-635)<=45&&Math.abs(x-roadX(z))<=48&&webgl2);
  if(relicMesh){relicMesh.visible=local;return;}if(!local)return;
  if(!relicPending){relicPending=true;import('./forest-relics.mjs').then(async mod=>{relicModule=mod;relicLib=await mod.fetchRelics();}).catch(()=>{});}
  if(relicLib){const bundle=relicLib;relicLib=null;
   const readySurface=(a,b)=>{if(!passGround.active)throw Error('defer relics until refined TIN is back');return passGround.surface(a,b,groundSurface(a,b));};
   relicModule.mountRelics(scene,relicMaterial,bundle,[...trees,...westStandTrees],rocks,readySurface)
    .then(m=>{relicMesh=m;if(m)m.visible=false;}).catch(e=>{if(e.message==='defer relics until refined TIN is back')relicLib=bundle;else bundle.bitmap.close();});
  }
 }
 // The optional receiver code leaves the previous world exactly intact if
 // unavailable. Existing seven authored crowns retain their local shading.
 import('./woodland-shade.mjs').then(({createWoodlandShade})=>{
  if(shadeDisposed)return;woodlandShade=createWoodlandShade([...trees,...alderTrees],ground.attributes.position.array,[relicMaterial,groundMaterial,roadSource,blades,meadowMat,wetBlades,...(carpet?[carpet.mesh.material]:[]),...(roadEdge?.materials??[]),...(meadowDrifts?.materials??[]),...(alders?.materials??[]),...(regrowth?.materials??[]),...(deadwood?.materials??[]),...(drainage?.material?[drainage.material]:[]),...(passGrass?.materials??[]),...(passApron?.materials??[]),...(westGrass?.materials??[])],{westernTrees:[...(westernFloor?westStandTrees:[]),...eastStandTrees,...(eastApronPlan?.trees??[])]});
 }).catch(()=>{});
 let wetVisible=true,descentShadeReady=false;
 const updateForest=(x,z)=>{
  swardObserver.x=x;swardObserver.z=z;
  if(z>558){till?.update(x,z);passGround?.update(x,z);}else{passGround?.update(x,z);till?.update(x,z);}sward?.activate(x,z);forest.update(x,z);westStands?.update(x,z);eastStands?.update(x,z);
  ensureRelics(x,z);passFloor?.update(x,z);passGrass?.update(x,z);passApron?.update(x,z);matureLitter?.update(x,z);westGrass?.update(x,z);
  if(!descentShadeReady&&woodlandShade&&descentCanopy?.state==='ready'){woodlandShade.addCasters(descentPlan.all);descentShadeReady=true;}
  if(shadeSun)woodlandShade?.update(x,z,shadeSun,shadeMist);
  closure?.stand(forest.matureBoughState==='ready'&&forest.matureForestState==='ready'&&forest.closureReady);
  furniture?.update();shoreFloor?.update(x,z,till?.shoreLift);
  carpet?.update(x,z);roadEdge?.update(x,z);meadowDrifts?.update(x,z);passGround?.sync();
  if(wetBounds){const shown=wetMarginVisible(x,z,wetBounds,wetVisible);if(shown!==wetVisible){
   wetVisible=shown;for(const mesh of wetMeshes)mesh.visible=shown;
  }}
  for(const t of closeSpruces){
   const near=foregroundSpruceDetail(Math.hypot(x-t.x,z-t.z),t.near);
   t.near=near;
   if(t.photo){
    t.photoNear=spruceNeedlesNear(Math.hypot(x-t.x,z-t.z),t.photoNear);
    if(t.photoNear&&boughPhotos.state==='idle')boughPhotos.load();
    t.photoActive=t.photoNear&&boughPhotos.state==='ready';
   }
   t.a.geometry=t.photoActive?t.photo:near&&t.detail?t.detail:t.coarse;
   t.a.material=t.photoActive?boughPhotos.material:t.material;
   if(t.sprigs){
    t.sprigsNear=spruceNeedlesNear(Math.hypot(x-t.x,z-t.z),t.sprigsNear);
    if(t.sprigsNear&&needleLod.state==='idle')needleLod.load();
    t.sprigs.visible=!t.photoActive&&t.sprigsNear&&needleLod.state==='ready';
   }
  }
 };
 return {get transferState(){return closure?.status??'disabled';},get transferReceipts(){return closure?.receipts??[];},get swardState(){return sward?.disabled?'fallback':sward&&!sward.live?'deferred':swardState},get swardCounts(){return sward?.counts??null},get eastApronTreeState(){return eastApronPlants?.treeState??'disabled'},get eastApronPlantState(){return eastApronPlants?.plantState??'disabled'},get eastApronTriangles(){return eastApronPlants?.triangles??0},eastApronTrees:eastApronPlan?.trees.length??0,eastApronHerbs:eastApronPlan?.herbs.length??0,roadsideDistricts:districts.length,terrainBefore:cam=>{closure?.before();closure?.syncDerived(groundMaterial,groundMesh.material);sward?.cull(cam);return terrainCompat?.before(cam);},terrainAfter:()=>closure?.after()||terrainCompat?.after(),terrainRecover:why=>terrainCompat?.recover(why),terrainAir:fn=>terrainCompat?.setAir(fn),terrainDiagnostics:()=>terrainCompat?.diagnostics(),terrainStatus:()=>({profile:terrainCompat?.status(),humus:organicModule?.humusState()??'disabled',shore:shoulderBlend?.state??shoulderLoad,ground:passGround?.state??'disabled'}),get livingFloraState(){return livingFlora?.state??'disabled'},get livingFloraCount(){return livingFlora?.count??0},get livingFloraMiddleCount(){return livingFlora?.middleCount??0},get livingFloraMiddleState(){return livingFlora?.middleState??'disabled'},get livingFloraCoverage(){return livingFlora?.coverage??0},get livingFloraTypes(){return livingFlora?.types??[]},get livingFloraTriangles(){return livingFlora?.triangles??0},updateLivingFlora:(x,z,t,strength)=>{livingFlora?.update(x,z,t,strength,passGround?.active??false);if(livingFlora?.state==='ready'){const [cx,cz]=livingFlora.coverageOrigin,r=livingFlora.coverage;passGrass?.setReplacementCoverage?.(cx,cz,r);passApron?.setReplacementCoverage?.(cx,cz,r);}},closeGroundSurface:(x,z)=>passGround?.surface(x,z,groundSurface(x,z))??groundSurface(x,z),soilFooting:(x,z,y)=>passGround?.footing(x,z,till?.footing(x,z,y)??y)??(till?.footing(x,z,y)??y),get passGroundActive(){return passGround?.active??false},get passGroundTriangles(){return passGround?.triangles??0},get passGroundPebbles(){return passGround?.pebbleCount??0},get tillRegion(){return till?.region??'off'},get tillTriangles(){return till?.triangles??0},descentCanopyGrown:descentPlan?.pairs.length??0,descentCanopyNew:descentPlan?.newTrees.length??0,descentCanopyMature:descentPlan?.all.filter(t=>t[5]>=22).length??0,descentCanopyHeights:descentPlan?.all.length?[Math.min(...descentPlan.all.map(t=>t[5])),Math.max(...descentPlan.all.map(t=>t[5]))]:[],get descentCanopyState(){return descentCanopy?.state??"disabled"},get descentCanopyCount(){return descentCanopy?.count??0},get descentCanopyTriangles(){return descentCanopy?.triangles??0},get matureLitterCount(){return matureLitter?.count??0},get matureLitterTriangles(){return matureLitter?.triangles??0},get matureSoilState(){return matureSoil?.state??"disabled"},passMatureTrees:maturePass?.mature??0,passNewTrees:maturePass?.added.length??0,passHighestTree:maturePass?.max??0,get montaneCounts(){return forest.montaneCounts},get montaneState(){return forest.montaneState},get matureBoughState(){return forest?.matureBoughState??'disabled'},get matureForestState(){return forest.matureForestState},get montaneTriangles(){return forest.montaneTriangles},get realFirCount(){return forest.realFirCount},get realFirDetailCount(){return forest.realFirDetailCount},get realFirMiddleCount(){return forest.realFirMiddleCount},get realFirMiddleState(){return forest.realFirMiddleState},get realFirState(){return forest.realFirState},get realFirTriangles(){return forest.realFirTriangles},passApronActive:!!passApron,get passApronCount(){return passApron?.count??0},get passApronTriangles(){return passApron?.triangles??0},weatheredBoulderCount:rocks.filter((rock,i)=>shapeRegion(rock,i)).length,get shoreFloorActive(){return shoreFloor?.active??false},get shorePebbles(){return shoreFloor?.count??0},get shorePebbleTriangles(){return shoreFloor?.triangles??0},eastCount:eastStands?.count??0,eastTriangles:eastStands?.triangles??0,get eastState(){return eastStands?.state??'disabled'},get eastLocal(){return eastStands?.localCount??0},westPhotoFloor:!!westPhotoField,get westGrassNear(){return westGrass?.near??0},get westGrassFar(){return westGrass?.far??0},get westFerns(){return westGrass?.ferns??0},get westShadeCandidates(){return woodlandShade?.westernCandidates??0},westStandCount:westStands?.count??0,westStandTriangles:westStands?.triangles??0,get westStandState(){return westStands?.state??'disabled'},get westStandLocal(){return westStands?.localCount??0},passBiomeTrees:extraPassTrees.length,get passGrassNear(){return passGrass?.near??0},get passGrassFar(){return passGrass?.far??0},get passDenseBoughs(){return passBiome?.denseBoughState()??'disabled'},pavementFinishActive:!!pavementFinish,drainageSections:drainage?.sections??0,drainageTriangles:drainage?.triangles??0,fringeTuftCount:deadwood?.tuftCount??0,get fringeState(){return deadwood?.state??'disabled'},get fringeCount(){return deadwood?.scrubCount??0},deadwoodCount:deadwood?.count??0,deadwoodTriangles:deadwood?.triangles??0,limestoneCount:ledges?.count??0,limestoneLarge:ledges?.large??0,get regrowthState(){return regrowth?.state??'disabled'},get regrowthCount(){return regrowth?.count??0},get alderState(){return alders?.state??"disabled"},get alderCount(){return alders?.count??0},get meadowDriftCount(){return meadowDrifts?.count??0},get roadEdgeStoneCount(){return roadEdge?.stones??0},get roadEdgeGrassCount(){return roadEdge?.grass??0},get shoulderBlendActive(){return shoulderBlend?.active??false;},get laybyActive(){return layby?.active??false;},disposeWoodlandShade(){shadeDisposed=true;woodlandShade?.dispose();},get woodlandShadeOrigin(){return woodlandShade?.origin??[];},get woodlandShadeUpdates(){return woodlandShade?.updates??0;},get woodlandShadeCount(){return woodlandShade?.count??0;},get roadFurnitureActive(){return furniture?.active??false;},roadDelineatorCount:furniture?.posts??0,roadSignCount:furniture?.signs??0,get boughState(){return boughPhotos?.state??'disabled';},get farBoughState(){return forest.farPhotoState;},get visibleFarBoughs(){return forest.farPhotoCount;},get midBoughState(){return forest.midPhotoState;},get visibleMidBoughs(){return forest.midPhotoCount;},get visibleBoughs(){return forest.photoCount+closeSpruces.filter(t=>t.photoActive).length;},get meadowCarpetCount(){return carpet?.count??0;},get meadowCarpetUpdates(){return carpet?.updates??0;},get needleState(){return needleLod.state;},get visibleSprigs(){return closeSpruces.filter(t=>t.sprigs?.visible).length;},groundSurface,setCanopySun,updateWagonContact:contactShadow.update,descentTreeCount:plantedWoodland.length,northCopseCount:plantedCopse.length,northVergeCount:north.grass.length+north.ferns.length,northVergeTriangles:north.grass.length*21+north.ferns.length*(fernGeo?.attributes.position.count??0)/3,matureTrees:grove.length,matureTriangles,westMeadowCount:west.tufts.length+west.forbs.length,westMeadowTriangles:west.tufts.length*21+west.forbs.length*72,updateForest,cellCount:forest.cellCount,valleyTreeCount:valleyTrees.length,passGroveCount:passTrees.length,passUnderstoryCount:passFloor?.count??0,passUnderstoryTriangles:passFloor?.triangles??0,treeCount:trees.length,rockCount:rocks.length-surveyHiddenRockCount,surveyHiddenRockCount,shoreRockCount:nearShore.length,contactFootprints:contact.footprintsUsed,wetShrubs:wet.shrubs.length,wetSedges:wet.sedges.length,wetSprouts:wet.sprouts.length,wetTriangles,shoreTufts:localTufts.length,grassTriangles:grass.length*21+localTufts.length*65,walkLength:lakeWalk().at(-1).x-lakeWalk()[0].x}}
function addLakesideWalk(scene,legacyStrip){
 const points=lakeWalk();
 if(legacyStrip){
  const positions=[],uv=[],indices=[];
  for(let i=0;i<points.length;i++){
   const {x,z}=points[i];
   for(const k of [-1,1]){
    const zz=z+k*(.76+.12*Math.sin(i*.81));
    positions.push(x,terrain(x,zz)+.04,zz);uv.push(x/2.4,zz/2.4);
   }
   if(i>0){const j=(i-1)*2;indices.push(j,j+1,j+2,j+1,j+3,j+2)}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  scene.add(new T.Mesh(geo,surface('mossy_rock',{color:0xa7a291,relief:.32,side:T.DoubleSide})));
 }
 // Low viewing deck, kept on land; swimming/boat mechanics are not implied.
 const end=points.at(-1), deck=new T.Group();deck.name='Lakeside lookout';scene.add(deck);
 const b0=mat(0x685341),b1=mat(0x75604c),post=mat(0x4c3f33);
 for(let i=0;i<18;i++){
  const x=end.x-4.6+i*.248,z=end.z;
  obj(new T.BoxGeometry(.237,.09,2.9),i%4===0?b0:b1,x,terrain(x,z)+.09,z,deck);
 }
 for(const i of [0,1,2,3]){
  const x=end.x-4.35+i*1.27,z=end.z+1.47,y=terrain(x,z);
  obj(new T.BoxGeometry(.13,1.05,.13),post,x,y+.56,z,deck);
 }
 const cx=end.x-2.45,rz=end.z+1.47;
 obj(new T.BoxGeometry(4.1,.105,.12),b0,cx,terrain(cx,rz)+.99,rz,deck);

}
export {makeCar} from './vehicle.mjs';
export function makeHiker(scene){let g=new T.Group(),coat=mat(0xbf6745),skin=mat(0xb7876b),dark=mat(0x39474c),pack=mat(0x68704c);obj(new T.SphereGeometry(.17,12,9),skin,0,1.62,0,g);obj(new T.SphereGeometry(.19,12,9,0,Math.PI*2,0,1.55),dark,0,1.66,0,g);obj(new T.CapsuleGeometry(.195,.30,3,9),coat,0,1.15,0,g);obj(new T.BoxGeometry(.35,.44,.18),pack,0,1.23,.20,g);
 let legs=[],arms=[];for(let s of [-1,1]){let hip=new T.Group();hip.position.set(s*.12,.92,0);g.add(hip);obj(new T.CapsuleGeometry(.095,.58,3,7),dark,0,-.41,0,hip);obj(new T.BoxGeometry(.16,.13,.28),dark,0,-.79,-.035,hip);legs.push(hip);let sh=new T.Group();sh.position.set(s*.23,1.40,0);g.add(sh);obj(new T.CapsuleGeometry(.075,.39,3,7),coat,0,-.24,0,sh);arms.push(sh)}g.userData.step=(t,p)=>{for(let i=0;i<2;i++){legs[i].rotation.x=Math.sin(t+i*Math.PI)*.58*p;arms[i].rotation.x=-legs[i].rotation.x*.73}};scene.add(g);return g}

