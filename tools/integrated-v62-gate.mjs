import assert from 'node:assert/strict';
export const failurePaths=['/media/pedon/mineral-surface.webp','/media/specimen-pine/crown.bin','/forest-edge-ecology.mjs'];
export const healthyPaths=['/media/pedon/mineral-albedo.webp','/media/pedon/mineral-surface.webp','/media/pedon/roots-albedo.webp','/media/pedon/roots-surface.webp','/media/specimen-pine/crown.bin','/media/specimen-pine/shoots.webp','/forest-edge-ecology.mjs'];
export const legacyPinePaths=['/media/montane-stand/pine-near.bin','/media/montane-stand/pine-near.webp'];
export function integratedRunMode(args,hosted=false,localChromium=false){
 assert.ok(args.length===0||args.length===1&&args[0]==='--smoke','unknown integration flag');
 const smoke=args.length===1;assert.ok(!hosted||!smoke&&!localChromium,'hosted gate requires full native Firefox run');
 return {smoke,localChromium};
}
export function readDepthOracle(source){
 // Reuse the exact audited terrain-compatibility depth witness, including
 // its independent depth/coverage oracle. No copied or weaker algorithm.
 const start='const hook=`',end='`;\nlet activeRoot=';
 assert.equal(source.split(start).length,2,'unique original oracle start required');
 const i=source.indexOf(start)+start.length,j=source.indexOf(end,i);
 assert.ok(j>i&&source.indexOf(end,j+1)<0,'unique original oracle end required');
 const hook=source.slice(i,j);
 assert.ok(hook.includes('window.__wmShot=')&&hook.includes('depthLeaks')&&hook.includes('oracleCovered'));
 return hook;
}
export function replaceOne(source,mark,replacement){
 assert.equal(source.split(mark).length,2,'missing or ambiguous observation marker: '+mark);
 return source.replace(mark,()=>replacement);
}
export function verifyRequests(ledger,fallback){
 const got=(path,status)=>ledger.some(r=>r.path===path&&r.status===status);
 const absent=(path,status)=>!got(path,status);
 for(const path of failurePaths)assert.ok(fallback?got(path,404)&&absent(path,200):got(path,200)&&absent(path,404),'actual HTTP witness: '+path);
 if(fallback){for(const path of legacyPinePaths)assert.ok(got(path,200),'legacy pine geometry + atlas must both load: '+path);}
 else{for(const path of healthyPaths)assert.ok(got(path,200),'healthy asset '+path);for(const path of legacyPinePaths)assert.ok(absent(path,200),'healthy near pine redundantly loaded old asset '+path);}
}
function verifyCommonPose(row,cap,fallback){
 assert.equal(row.diag.api,'WebGL2');
 assert.equal(row.diag.fragmentUnits,cap);assert.equal(row.diag.mode,cap===16?'compatible':'full');
 assert.equal(row.diag.scan,cap===16?'ready':'full');
 assert.ok(row.native>=32,'underlying native WebGL2 implementation supports >=32 units');
 assert.equal(row.depth.missing,0);assert.equal(row.depth.depthLeaks,0);assert.equal(row.depth.alphaMin,255);
 assert.ok(row.depth.oracleCovered>2000,'nontrivial opaque terrain footprint');
 const active=row.programs.flat().filter(Boolean);assert.ok(row.programs[0].some(Boolean),'no linked terrain witness');
 for(const p of active)assert.ok(p.linked&&p.samplers<=cap,'linked shader sampler limit '+p.name);
 assert.ok(row.materials.some(m=>m.linked),'no attached real ground shader');
 assert.ok(row.materials.filter(m=>m.linked).every(m=>m.feature===m.registered),'physical Pedon marker and edge gate must coexist');
 assert.equal(row.materials.some(m=>m.linked&&m.feature&&m.registered),!fallback,'actual linked physical soil program');
 assert.ok(row.trees.length>=45&&row.herbs.length>=900,'populated real apron tree and herb instances');
 assert.ok(row.draws>0&&row.tris>0);
 assert.equal(row.fullAlpha,255,'full actual framebuffer opaque');assert.ok(row.fullColors>9,'nonuniform real full scene');
}
function verifyLoadedStand(row,fallback){
 assert.equal(row.stand.pine,fallback?'fallback':'ready');assert.equal(row.stand.state,'ready');assert.equal(row.stand.growth,'ready');assert.equal(row.stand.bough,'ready');
 assert.equal(row.stand.linked,true,'actual linked pine shader');
 assert.equal(row.stand.needleURL?.endsWith(fallback?'/media/montane-stand/pine-near.webp':'/media/specimen-pine/shoots.webp'),true,'actual near-pine material samples matching photo');
}

export function verifyPose(row,cap,fallback){
 verifyCommonPose(row,cap,fallback);
 verifyLoadedStand(row,fallback);
 assert.ok(row.stand.count>0&&row.stand.faces>0&&row.stand.wood,'actual near-pine instance with mature bole');
}
// This is the exact far Bay-East visualCheck, not an optional relaxation
// for empty stands elsewhere. Mature-fir update sends Infinity and empty
// cohorts outside the pass; Montane standPicks clears all four batches.
export function verifyBayPose(row,cap,inventory,sward,eastRows){
 assert.equal(row.camera[0],-308);assert.equal(row.camera[2],-85);assert.equal(row.camera[7],6.35);
 verifyCommonPose(row,cap,false);
 verifyLoadedStand(row,false); // the same real loaded mature pine program is still resident
 assert.equal(row.stand.count,0);assert.deepEqual(row.stand.instances,[]);
 assert.ok(row.stand.faces>0&&row.stand.wood,'resident source-derived mature pine geometry not removed');
 assert.deepEqual(inventory.map(r=>r.name).sort(),['Montane fir-mid','Montane fir-near','Montane pine-mid','Montane pine-near']);
 for(const r of inventory){assert.equal(r.count,0,r.name+' must empty outside the pass');assert.equal(r.visible,false);assert.ok(r.faces>0);}
 assert.ok(Array.isArray(sward?.visible)&&sward.visible.length>0);
 assert.ok(sward.visible.every(n=>n===0),'actual sward draw inventory hidden at far Bay');
 const layers=eastRows.filter(r=>/^Alpine sward \//.test(r[0]));assert.ok(layers.length>0);
 assert.ok(layers.every(r=>r[1]===false),'native Alpine sward children not submitted in Bay');
}

export function verifyPaired(healthy,offline){
 assert.deepEqual(healthy.camera,offline.camera,'same world-space camera, clock and player');
 assert.deepEqual(healthy.geometry,offline.geometry,'optional visuals never change terrain geometry or footing');
 assert.equal(healthy.stand.count,offline.stand.count,'near-pine instance count');
 assert.deepEqual(healthy.stand.instances,offline.stand.instances,'identical near-pine stem transforms');
 assert.ok(healthy.stand.faces<offline.stand.faces,'healthy near pine uses the smaller source-derived mesh');
 assert.equal(healthy.trees.length,offline.trees.length,'R3 keeps the tree count');
 assert.notDeepEqual(healthy.trees,offline.trees,'R3 must actually change native authored tree instance matrices vs genuine module 404');
 assert.deepEqual(healthy.herbs,offline.herbs,'R3 preserves the existing herb transforms');
 assert.notEqual(healthy.hash,offline.hash,'matched actual full-scene capture responded to optional visual changes');
}

export function buildGateBridge(oracleSource,textureProfileProbe){const original=readDepthOracle(oracleSource);
return original+textureProfileProbe+`
window.__wmJoinReady=()=>{
 if(!stats||!render||!cam)return null;
 const stand=window.__wmStand?.(),p=scene.getObjectByName('Montane pine-near');
 return {d:stats.terrainDiagnostics(),native:window.__wmPhysicalCap,ground:stats.passGroundActive,humus:stats.terrainStatus()?.humus,
  tree:stats.eastApronTreeState,plant:stats.eastApronPlantState,sward:stats.swardState,sky:scene.userData.passSky,
  growth:stats.matureForestState,bough:stats.matureBoughState,near:stats.livingFloraState,middle:stats.livingFloraMiddleState,hero:heroVehicle?.state,
  stand,pines:p?.count??0,renderer:game.dataset.renderer,drawn:game.dataset.drawn,shoulder:stats.shoulderBlendActive};
};
window.__wmJoinPose=(loc)=>{
 const [x,z,yaw,h,pp]=loc;p.x=x;p.z=z;
 cam.position.set(x,walkerGround(x,z)+1.76,z);camera.x=x;camera.z=z;camera.y=cam.position.y;
 window.__wmPose(yaw,h,pp);
 stats.updateForest(x,z);stats.updateLivingFlora?.(x,z,motionClock(),reducedMotion.matches?0:1);stats.fir.update(x,z);
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
};
// Observe the native material in a real near-tree view, even if a later
// ground-facing user bearing culls that near pine. No fake shader invocation.
window.__wmJoinWarmPine=()=>{
 const m=scene.getObjectByName('Montane pine-near');if(!m?.count)throw Error('no live near pine');
 const a=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),scale=new T.Vector3(),eye=new T.Vector3();
 let best=null;for(let i=0;i<m.count;i++){m.getMatrixAt(i,a);a.decompose(v,q,scale);const d=v.distanceTo(cam.position);if(!best||d<best.d)best={d,v:v.clone(),size:scale.clone()};}
 const b=best.v,delta=cam.position.clone().sub(b);delta.y=0;delta.normalize();
 eye.copy(b).addScaledVector(delta,Math.min(8.7,Math.max(5.5,best.size.y*.38)));eye.y=walkerGround(eye.x,eye.z)+1.7;
 cam.position.copy(eye);cam.lookAt(new T.Vector3(b.x,b.y+best.size.y*.395,b.z));cam.updateMatrixWorld(true);
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
 const props=render.properties.get(m.material),gl=render.getContext(),p=props.currentProgram?.program;
 return {linked:!!p&&gl.getProgramParameter(p,gl.LINK_STATUS)===true,needleURL:props.uniforms?.wmNeedles?.value?.image?.src??null};
};
window.__wmJoinShot=()=>{
 // Read the real unmodified full-scene draw that immediately preceded the
 // independent terrain-only witness. No synthetic pixels or injected colors.
 const full=render.getContext(),px=new Uint8Array(canvas.width*canvas.height*4),colors=new Set();let fullAlpha=255;
 full.readPixels(0,0,canvas.width,canvas.height,full.RGBA,full.UNSIGNED_BYTE,px);
 for(let i=0;i<px.length;i+=4){fullAlpha=Math.min(fullAlpha,px[i+3]);if(i%64===0)colors.add((px[i]>>4)*256+(px[i+1]>>4)*16+(px[i+2]>>4));}
 stats.terrainBefore?.(cam);
 const r=window.__wmShot();
 stats.terrainAfter?.();
 const gl=render.getContext(),ground=window.__wmGround(),pine=scene.getObjectByName('Montane pine-near'),prop=render.properties;
 const groundPrograms=[].concat(ground.material).map(m=>{
  const p=prop.get(m).currentProgram?.program;if(!p)return {linked:false,feature:false,registered:false};
  const linked=gl.getProgramParameter(p,gl.LINK_STATUS)===true;
  const source=gl.getAttachedShaders(p).filter(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER).map(s=>gl.getShaderSource(s)).join('');
  return {linked,feature:source.includes('wm_pedon_physical_v1'),registered:source.includes('pedonEdge=smoothstep(6.9,15.5,')};
 });
 const matrices=m=>{const out=[];for(let i=0;i<m.count;i++)out.push(Array.from(m.instanceMatrix.array.subarray(i*16,i*16+16)));return out;};
 const apron=window.__wmApronOriginal;
 let visibleEast=0;scene.traverse(m=>{if(m.visible&&m.isInstancedMesh&&m.name.startsWith('East apron fir / source boughs')&&prop.get(m.material).currentProgram?.program)visibleEast+=m.count;});
 const leaf=prop.get(pine.material).uniforms?.wmNeedles?.value;const pr=prop.get(pine.material).currentProgram?.program;
 const stand={...window.__wmStand(),count:pine.count,instances:matrices(pine),faces:pine.geometry.index.count/3,
  wood:pine.userData.wmOldGrowthAnchor===true,needleURL:leaf?.image?.src??leaf?.image?.currentSrc??null,linked:!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS)===true};
 return {...r,fullAlpha,fullColors:colors.size,visibleEast,native:window.__wmPhysicalCap,diag:stats.terrainDiagnostics(),materials:groundPrograms,stand,
  trees:apron.trees,herbs:apron.herbs,camera:[...cam.position.toArray(),...cam.quaternion.toArray(),hour,walkerGround(p.x,p.z)]};
};`;
}
const markers={canvas:'canvas,antialias:true,alpha:false',frame:'function frame(ts){requestAnimationFrame(frame);',stand:"state='ready';\n   // Both old meshes",apron:'const meshes=[...treeMeshes,...trunks,...plantMeshes.map(([,m])=>m)];'};
export function instrumentFixedSource(pathname,body,bridge){
 if(pathname==='/game.mjs'){
  body=replaceOne(String(body),markers.canvas,'canvas,preserveDrawingBuffer:true,antialias:true,alpha:false');
  body=replaceOne(body,markers.frame,'function frame(ts){if(window.__wmPaused){window.__wmStopped=true;return;}requestAnimationFrame(frame);')+bridge;
 }
 if(pathname==='/montane-stand.mjs')
  body=replaceOne(String(body),markers.stand,"state='ready';\n   window.__wmStand=()=>({state,pine:pineState,growth:growth?'ready':'fallback',bough:boughState});\n   // Both old meshes");
 if(pathname==='/east-pass-apron.mjs'){
  // Snapshot the actual submitted THREE instance matrices once at creation,
  // before the established culler compacts them in-place. This is read-only
  // and is not a parallel synthetic calculation of the planting plan.
  body=replaceOne(String(body),markers.apron,markers.apron+`
 const rows=m=>Array.from({length:m.count},(_,i)=>Array.from(m.instanceMatrix.array.subarray(i*16,i*16+16)));
 window.__wmApronOriginal={trees:treeMeshes.flatMap(rows),herbs:plantMeshes.flatMap(([,m])=>rows(m))};`);
 }
 return body;
}
