// Scoped to the V67 road-seat native gate. The other historical gates retain
// their original quality helper. Return the real plain-object profile from
// the SAME successful native predicate evaluation, never a later fresh read.
import assert from 'node:assert/strict';
export async function settleV67TextureProfile(page){
 await page.evaluate(async()=>{window.__wmSkyFactors=(await import(location.pathname+'pass-skylight.mjs')).skyFactors;});
 const handle=await page.waitForFunction(()=>{const w=window.__wmTextureProfile?.();return !!w&&w.count>0&&w.pending.length===0&&w.sky.ready?w:false;},null,{timeout:90000});
 try{const state=await handle.jsonValue();assert.ok(state.count>0&&state.pending.length===0&&state.sky.ready);return state;}
 finally{await handle.dispose();}
}
