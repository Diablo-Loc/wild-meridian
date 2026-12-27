import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {browserQaPhases} from '../tools/browser-qa-phases.mjs';

test('legacy visual stays ordered and complete; isolated shards never enter audio / live controls',()=>{
 const select=p=>{const v=browserQaPhases(p);return [v.runVisual,v.runVisualLandscape,v.runVisualReleaseDetail,v.runGameplay];};
 for(const [key,want] of [[undefined,[true,true,true,true]],['all',[true,true,true,true]],['visual',[true,true,true,false]],
  ['visual-landscape',[true,true,false,false]],['visual-release-detail',[true,false,true,false]],['gameplay',[false,false,false,true]]]){
  assert.deepEqual(select(key),want);
 }
 for(const invalid of ['',null,'visua1','visual-missing'])assert.throws(()=>select(invalid),/unknown browser QA phase/);
});

test('matrix requires each historical half once, in place of the old monolith',async()=>{
 const wf=await readFile(new URL('../.github/workflows/webgl-probe.yml',import.meta.url),'utf8');
 const phases=wf.match(/^\s*phase: \[([^\]\n]+)\]/m)[1].split(',').map(x=>x.trim());
 assert.equal(new Set(phases).size,phases.length);
 assert.deepEqual(phases.filter(x=>x==='visual'||x.startsWith('visual-')),['visual-landscape','visual-release-detail']);
 assert.ok(phases.includes('gameplay'));
 assert.match(wf,/fail-fast: false/);
 assert.match(wf,/WM_BROWSER_PHASE: \$\{\{ matrix.phase \}\}/);
 assert.match(wf,/else\n\s+xvfb-run -a node tools\/browser-qa\.mjs\n\s+fi/);
});
