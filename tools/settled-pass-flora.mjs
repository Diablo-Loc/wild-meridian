// Native screenshot oracles must compare the same actual LOD transition.
// Both old and new living-flora.mjs remember high-detail roots for hysteresis:
// if the middle LOD download wins the first placement race, the boundary
// cohort differs from a normal near-only -> middle transition. Force the
// SAME real loading sequence in all compared pages, without changing assets,
// camera, terrain, placement code, or the rendered scene.
import assert from 'node:assert/strict';
export async function stagePassFlora(page){
 const stages=['living-flora','living-flora-lod'].map(dir=>{
  let release,ack;const wait=new Promise(r=>release=r),seen=new Promise(r=>ack=r);
  return {dir,wait,release,seen,ack,held:0,ok:0,statuses:[]};
 });
 for(const s of stages){
  const pattern='**/media/'+s.dir+'/grass0.bin';
  await page.route(pattern,async route=>{s.held++;s.ack();await s.wait;await route.continue();});
  page.on('response',r=>{if(r.url().endsWith('/media/'+s.dir+'/grass0.bin')){s.statuses.push(r.status());if(r.ok())s.ok++;}});
 }
 const [near,middle]=stages;
 const awaitRequest=async s=>{let timer;try{await Promise.race([s.seen,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No genuine '+s.dir+' model request')),90000);})]);}finally{clearTimeout(timer);}};
 const witness=()=>page.evaluate(()=>{const d=document.querySelector('#game').dataset;return {ground:d.qaPassGroundActive,near:d.qaLivingFlora,middle:d.qaLivingFloraMiddleState,count:+d.qaLivingFloraCount,middleCount:+d.qaLivingFloraMiddleCount,triangles:+d.qaLivingFloraTriangles};});
 return async function settle(){
  let phase='refined-ground-and-near-request';
  try{
   // Resolve the near model only AFTER the same refined terrain is in use.
   await page.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.qaPassGroundActive==='true'&&d.qaLivingFlora==='loading';},null,{timeout:120000});
   await awaitRequest(near);assert.equal(near.held,1,'genuine near model request held while refined terrain becomes active');const before=await witness();assert.equal(before.count,0);assert.equal(before.middleCount,0);near.release();phase='near-populated-and-middle-request';
   // Resolve the middle source only after a real frame populated the near
   // geometry. Reading readiness strings alone misses this hysteresis race.
   await page.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.qaPassGroundActive==='true'&&d.qaLivingFlora==='ready'&&d.qaLivingFloraMiddleState==='loading'&&+d.qaLivingFloraCount>0&&+d.qaLivingFloraTriangles>0&&+d.qaLivingFloraMiddleCount===0;},null,{timeout:90000});
   await awaitRequest(middle);assert.equal(middle.held,1,'genuine middle model request held during populated near-only frame');const populated=await witness();assert.ok(populated.count>0&&populated.triangles>0&&populated.middleCount===0);middle.release();phase='middle-populated';
   await page.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.qaLivingFloraMiddleState==='ready'&&+d.qaLivingFloraMiddleCount>0;},null,{timeout:90000});
   const after=await witness();assert.deepEqual(stages.map(s=>[s.held,s.ok]),[[1,1],[1,1]],'both original binary model requests successfully completed');
   return {before,populated,after};
  }catch(error){
   // Failure-only observation of the existing production dataset and real
   // model receipts; preserve all waits, assertions and release scheduling.
   let actual,timer;try{actual=await Promise.race([page.evaluate(()=>({url:location.pathname,ready:document.readyState,dataset:{...document.querySelector('#game')?.dataset}})),new Promise(resolve=>{timer=setTimeout(()=>resolve({readError:'read-only snapshot timed out'}),5000);})]);}catch(e){actual={readError:String(e)};}finally{clearTimeout(timer);}
   console.error('Actual pass flora readiness failure',JSON.stringify({phase,error:String(error),actual,requests:stages.map(({dir,held,ok,statuses})=>({dir,held,ok,statuses}))}));throw error;
  }finally{near.release();middle.release();}
 };
}

// render-quality.mjs updates newly arrived photograph textures on a real
// wall-clock cadence (>0.9s). "ready" asset flags alone do not guarantee that
// the chosen anisotropic filtering profile is installed. Inspect the actual
// materials and wait for the production quality controller, never force it.
export const textureProfileProbe=`
window.__wmTextureProfile=()=>{
 const max=render.capabilities.getMaxAnisotropy(),profile=qualityControl.state.profile,expected=Math.max(1,Math.min(max,profile>=1.4?8:profile>=1?4:1));
 const textures=new Set(),pending=[],skyPhase=[];scene.traverse(o=>{if(!o.isMesh||!o.material)return;
 for(const m of(Array.isArray(o.material)?o.material:[o.material])){if(m.uniforms?.skyPhase)skyPhase.push(m.uniforms.skyPhase.value.x);for(const key of['map','normalMap','roughnessMap','aoMap','alphaMap','bumpMap']){
  const t=m[key];if(!t?.isTexture||t.isDataTexture||t.isRenderTargetTexture||t.isVideoTexture||textures.has(t))continue;textures.add(t);
  if(t.anisotropy!==expected)pending.push({mesh:o.name,channel:key,actual:t.anisotropy});
 }}});
 const f=window.__wmSkyFactors?.(Math.sin((hour-6)*Math.PI/12),basinMist(mist,camera.y,smooth(-.15,.14,Math.sin((hour-6)*Math.PI/12))));
 const probe=scene.children.find(o=>o.isLightProbe&&o.name==='Photographic alpine skylight');
 const sky={phase:skyPhase,expected:f?.w??null,intensity:probe?.intensity??null,expectedIntensity:f?f.w*f.strength:null};
 sky.ready=!!f&&skyPhase.length===2&&skyPhase.every(w=>w===f.w)&&probe?.intensity===f.w*f.strength;
 return {profile,expected,count:textures.size,pending,sky};
};
`;
export async function settleTextureProfile(page){
 // The existing photographed sky also has a 900ms real wall-clock fade.
 // Fixed worldTime does not freeze that fade; wait for both actual sky/water
 // phase uniforms and the corresponding light probe to reach full strength.
 await page.evaluate(async()=>{window.__wmSkyFactors=(await import(location.pathname+'pass-skylight.mjs')).skyFactors;});
 await page.waitForFunction(()=>{const w=window.__wmTextureProfile?.();return !!w&&w.count>0&&w.pending.length===0&&w.sky.ready;},null,{timeout:90000});
 const state=await page.evaluate(()=>window.__wmTextureProfile());assert.ok(state.count>0&&state.pending.length===0&&state.sky.ready);return state;
}
