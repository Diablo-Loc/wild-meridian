// Deterministic load-order regression fixture. No synthetic plant matrices,
// worker data, pixels or terrain: only schedule the actual existing mounts.
import assert from 'node:assert/strict';
const originalGuard='if(failed||z<558',heldGuard='if(globalThis.__wmApronDeferRefine===true||failed||z<558';
export function holdOriginalRefinement(source){
 assert.equal(source.split(originalGuard).length,2,'unique original refine activation guard');
 return source.replace(originalGuard,heldGuard);
}
export function createApronSchedule(kind,now=Date.now){
 assert.ok(['baseline','candidate','asset404'].includes(kind));const events=[];
 let saw,allow,first=false,released=kind==='baseline',requests=0;
 const request=new Promise(r=>saw=r),gate=new Promise(r=>allow=r);if(released)allow();
 const note=(name,state=null)=>events.push({name,at:now(),state});
 return {kind,events,note,get requests(){return requests;},requestWorker(){
  requests++;note('actual-worker-request',{held:!released,requests});if(!first){first=true;saw();}return gate;
 },releaseWorker(reason='after-true-refinement'){
  if(!released){released=true;note('actual-worker-release',{reason});allow();}
 },async waitWorker(ms=120000){let t;try{await Promise.race([request,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('No actual sward worker module request')),ms);})]);}finally{clearTimeout(t);}}};
}
const mature=x=>x?.sward==='ready'&&x.tree==='ready'&&x.plant==='ready'&&x.established>0&&x.rooted>0&&x.preparation==='worker';
export async function stageApronOrder(page,schedule){
 const read=()=>page.evaluate(()=>window.__wmApronOrder?.()),base=schedule.kind==='baseline';
 if(base){
  // Published material/worker path stays untouched. Refine is temporarily
  // delayed before activation, so the actual old culler takes a valid
  // unseated original snapshot. Restore the normal guard before any capture.
  await page.waitForFunction(()=>{const x=window.__wmApronOrder?.();return x?.ground===false&&x.sward==='ready'&&x.tree==='ready'&&x.plant==='ready'&&x.established>0&&x.rooted>0&&x.preparation==='worker';},null,{timeout:150000});
  const old=await read();assert.ok(mature(old)&&old.ground===false);await schedule.waitWorker();schedule.note('old-native-index-before-refinement',old);
  await page.evaluate(()=>{globalThis.__wmApronDeferRefine=false;});schedule.note('release-original-refine');
 }else{
  // Exercise the formerly broken order: let the actual refined TIN seat
  // the established original roots before serving the actual worker module.
  await page.waitForFunction(()=>{const x=window.__wmApronOrder?.();return x?.ground===true&&x.sward==='loading';},null,{timeout:150000});
  await schedule.waitWorker();const before=await read();assert.equal(before.ground,true);assert.equal(before.sward,'loading');assert.equal(before.established,0);schedule.note('refined-before-native-index',before);
  schedule.releaseWorker();
 }
 await page.waitForFunction(()=>{const x=window.__wmApronOrder?.();return x?.ground===true&&x.sward==='ready'&&x.tree==='ready'&&x.plant==='ready'&&x.established>0&&x.rooted>0&&x.preparation==='worker';},null,{timeout:150000});
 const final=await read();assert.ok(final.ground&&mature(final));schedule.note('native-index-and-refinement-ready',final);
}
export function verifyApronSchedule(schedule,receipts){
 const needed=['/sward-worker.mjs','/media/alpine-sward/prato.webp','/media/alpine-sward/sward-scans.webp','/media/alpine-sward/erratics.bin','/media/alpine-sward/stone-color.webp','/media/alpine-sward/stone-normal.webp'];
 assert.ok(schedule.requests>=1);
 for(const path of needed){const statuses=receipts.filter(e=>e[0]===path).map(e=>e[1]);assert.ok(statuses.length>0&&statuses.every(s=>s===200),'real ready habitat receipt '+path);}
 const names=schedule.events.map(e=>e.name),before=schedule.kind==='baseline'?'old-native-index-before-refinement':'refined-before-native-index',release=schedule.kind==='baseline'?'release-original-refine':'actual-worker-release';
 assert.ok(names.indexOf('actual-worker-request')>=0&&names.indexOf(before)>names.indexOf('actual-worker-request')&&names.indexOf(release)>names.indexOf(before)&&names.indexOf('native-index-and-refinement-ready')>names.indexOf(release));
 return {events:schedule.events,receipts:receipts.filter(e=>needed.includes(e[0]))};
}
