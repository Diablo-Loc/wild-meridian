// QA-only observation, no mutation of the caster field, workers or materials.
// Native captures must not race the asynchronous first receiver installation.
import assert from 'node:assert/strict';
export function observeWoodlandShade(source){
 const marker=' function install(){';assert.equal(source.split(marker).length,2);
 return source.replace(marker,` window.__wmShadeWitness=()=>({installed,failed,updates,pending:!!inFlight,settled:!inFlight&&(!desired||!different(applied,desired)),desired:desired??null,applied:applied??null,strength:strength.value});
`+marker);
}
export async function settleWoodlandShade(page,{installed=false}={}){
 await page.waitForFunction(requireInstalled=>{const s=window.__wmShadeWitness?.();return !s?.failed&&s?.settled&&(!requireInstalled||s.installed&&s.updates>0);},installed,{timeout:90000});
 const s=await page.evaluate(()=>window.__wmShadeWitness());assert.equal(s.failed,false);assert.equal(s.pending,false);assert.ok(s.settled);if(installed)assert.ok(s.installed&&s.updates>0);return s;
}
// Require consecutive actual full frame bytes to settle. Keep the final
// exact baseline vs fallback assertion; do not pick a matching old image,
// change its lighting, mask pixels or alter the user's camera.
export async function stableBeauty(draw,{same,attempts=8}={}){
 let prior=null,streak=0;for(let i=0;i<attempts;i++){
  const now=await draw();if(prior!==null&&same(prior,now))streak++;else streak=0;
  if(streak===2)return now;prior=now;
 }
 throw Error('Three consecutive native beauty renders did not settle');
}
