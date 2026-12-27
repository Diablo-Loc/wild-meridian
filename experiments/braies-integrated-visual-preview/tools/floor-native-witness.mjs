// Shared hosted native proof helper for the exact standalone Braies pilot.
// These assertions concern actual browser framebuffer/programs, never CPU
// projected geometry or a synthesized beauty. Existing baseline gates remain.
import assert from 'node:assert/strict';
const same=(a,b)=>assert.deepEqual(a,b);
export function assertFloorNative(d,{missing=false}={}){
 assert.equal(d.native,'WebGL2');assert.ok(d.cap>=16);assert.equal(d.terrainState,'ready');assert.equal(d.geometry.landFaces,9682);
 assert.ok(d.groundProgram?.linked&&d.groundProgram.samplers<=d.cap);
 assert.ok(d.shaders.every(s=>s.linked&&s.samplers<=d.cap));
 if(missing){
  assert.equal(d.floorState,'fallback','actual optional floor 404 must restore original opaque source-ground PBR');
  assert.equal(d.floorVisible,false);assert.equal(d.floorStats.draws,0);
  assert.ok(!d.groundProgram.name.includes('four registered real CC0'));return;
 }
 assert.equal(d.floorState,'ready');assert.equal(d.floorVisible,true);
 assert.match(d.groundProgram.name,/four registered real CC0 ground scans/);
 assert.ok(d.groundProgram.samplers>=3);const f=d.floorStats;
 assert.ok(f.near>0&&f.mid>0&&f.nearFaces<=42000&&f.midFaces<=20800&&f.stones<=36&&f.faces<111000&&f.draws<=27&&f.dropped===0);
 assert.ok(f.mossPatches>=5000&&f.mossActive<=1500&&f.mossFaces<=18000&&f.mossDraws<=9);assert.ok(f.relics>=45);
}
function raw(c){const r=Buffer.from(c.rgba,'base64');assert.equal(r.length,c.width*c.height*4);assert.equal(c.glError,0);for(let i=3;i<r.length;i+=4)assert.equal(r[i],255);return r;}
export async function actualFloorABBA(page,pose){
 const evalPose=async q=>page.evaluate(p=>window.__braiesPilot.pose(p),q);
 const capture=async on=>{await page.evaluate(v=>window.__braiesPilot.floorToggle(v),on);return page.evaluate(()=>window.__braiesPilot.capture());};
 await evalPose(pose);const A=await capture(false),B=await capture(true),B2=await capture(true),A2=await capture(false);await capture(true);
 const a=raw(A),b=raw(B),b2=raw(B2),a2=raw(A2);assert.ok(a.equals(a2),'exact same-resident native original-floor restoration');assert.ok(b.equals(b2),'candidate native image stable; fixed witness wind/time');
 for(const c of [B,B2,A2]){same(c.state.geometry,A.state.geometry);same(c.state.camera,A.state.camera);same(c.state.position,A.state.position);same(c.state.canopyCounts,A.state.canopyCounts);}
 assert.equal(A.state.floorVisible,false);assertFloorNative(B.state);
 let changed=0,sum=0;for(let i=0;i<a.length;i+=4){const d=[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k]));changed+=Math.max(...d)>3;sum+=d.reduce((x,y)=>x+y,0);}
 assert.ok(changed>1000,'actual physical floor changes visible pixels, not a no-op');
 return {before:A,after:B,changedPixels:changed,changedRatio:changed/(a.length/4),meanRGBDelta:sum/(a.length/4*3),restoredExact:true,stableExact:true};
}

// Optional actual native synchronized software-render cost at one settled
// camera. No framebuffer readback inside sample, no hardware FPS claim.
export async function actualFloorCost(page,pose,blocks=3){
 await page.evaluate(q=>window.__braiesPilot.pose(q),pose);
 const paired=await page.evaluate(n=>window.__braiesPilot.floorBench(n),blocks),med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.ceil((b.length-1)/2)])/2;};
 const comparisons=paired.map(r=>{const a=r.filter(x=>!x.active),b=r.filter(x=>x.active);assert.equal(a.length,2);assert.equal(b.length,2);return {baseMs:med(a.map(x=>x.ms)),floorMs:med(b.map(x=>x.ms)),baseDraws:a[0].draws,floorDraws:b[0].draws,baseTriangles:a[0].tris,floorTriangles:b[0].tris};});
 return {paired,comparisons,medianRelative:med(comparisons.map(r=>r.floorMs/r.baseMs-1)),method:'fixed same-context synchronized native software draws ABBA; no hardware FPS'};
}
