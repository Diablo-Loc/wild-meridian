import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {releasedSwardGame,isSwardReleaseGame,loadPinnedSwardReleaseGame,swardReleaseGameReceipt} from '../tools/pinned-sward-release-game.mjs';
import {settleV67TextureProfile} from '../tools/v67-atomic-texture-profile.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),prior='efb33f1fc7a17f6cf27402c7f91af664eee81f3a',get=p=>spawnSync('git',['show',prior+':'+p],{encoding:'utf8'}),sha=b=>createHash('sha256').update(b).digest('hex');
test('historical mixed old sward loads actual released compatible game only under /release/game.mjs, exact source/receipt pins',()=>{
 for(const name of ['game.mjs','landscape.mjs','terrain-compatibility.mjs','index.html','media/model.bin']){
  assert.equal(isSwardReleaseGame(false,name),false);assert.equal(isSwardReleaseGame(true,name),name==='game.mjs');
 }
 assert.deepEqual(releasedSwardGame,{commit:'0f04dd3b96d4855098128d7fbd4f46322cef2839',tree:'79ba0b7283278b1dc919d75b275878cfc2821c3d',dist:'69ccf9136183377da4946256350c9873da2b1bce',sourceBlob:'170100f8cc624b2d4ee7ae8bdecdc63c1db0682d',sourceSHA256:'c1cf26df4c49ab55c5c681b07e65bcea9c37ed84ea7bdf4aa5fd632b9a7af05b'});
 const old=spawnSync('git',['show','e3dab16038dec2c12c0ab232a147d23bf6bdb258:dist/landscape.mjs'],{encoding:'utf8'});
 if(old.status===0){assert.match(old.stdout,/updateWagonContact/);assert.doesNotMatch(old.stdout,/roadTyreFit/);}
 const available=spawnSync('git',['cat-file','-e',releasedSwardGame.commit]);
 if(available.status===0){const oldGame=loadPinnedSwardReleaseGame();assert.equal(sha(oldGame),releasedSwardGame.sourceSHA256);assert.doesNotMatch(oldGame.toString(),/stats\.roadTyreFit\(/);assert.match(oldGame.toString(),/stats\.updateWagonContact\(/);assert.match(read('dist/game.mjs'),/stats\.roadTyreFit\(/);}
 // Exercise receipt constructor's exact scope and digest; hosted runner records
 // the real HTTP finish event of the original instrumented response.
 const verifiedBytes=Buffer.from('existing QA hook receives original game source');
 const rec=swardReleaseGameReceipt('/release/game.mjs',200,verifiedBytes);assert.deepEqual(rec,{path:'/release/game.mjs',status:200,...releasedSwardGame,servedSHA256:sha(verifiedBytes)});assert.throws(()=>swardReleaseGameReceipt('/game.mjs',200,verifiedBytes));
 const s=read('tools/sward-qa.mjs'),workflow=read('.github/workflows/webgl-probe.yml');
 for(const x of ["baseline=requested.startsWith('release/')","isSwardReleaseGame(baseline,n)","if(historicalGame)data=loadPinnedSwardReleaseGame()","if(historicalGame)r.once('finish'","swardReleaseGameReceipt('/'+requested,r.statusCode,data)","if(source==='release/')","row.status,200","historical-entry-'+cap+'.json"])assert.ok(s.includes(x),x);
 for(const x of Object.values(releasedSwardGame).slice(0,4))assert.ok(workflow.includes(x),x);
 const later=workflow.match(/phase: \[([^\]]+)\]/)[1].split(', ');assert.equal(new Set(later).size,76);
});
test('V67-only texture readiness uses one actual passing object snapshot, exact original predicate and timeout, no second state read',async()=>{
 const bad0={count:0,pending:[],sky:{ready:true}},bad1={count:3,pending:[{channel:'map'}],sky:{ready:true}},bad2={count:3,pending:[],sky:{ready:false}},good={count:3,pending:[],sky:{ready:true}};
 const saved=globalThis.window;let evaluations=0,disposes=0,checks=0;try{
  globalThis.window={};
  const page={
   async evaluate(){evaluations++;},
   async waitForFunction(predicate,parameter,options){
    assert.equal(parameter,null);assert.deepEqual(options,{timeout:90000});
    for(const value of [bad0,bad1,bad2]){window.__wmTextureProfile=()=>value;assert.equal(predicate(),false);checks++;}
    window.__wmTextureProfile=()=>good;
    const actual=predicate();assert.equal(actual,good);checks++;
    // Another actual frame could load a texture after the passing observation.
    window.__wmTextureProfile=()=>bad1;
    return {async jsonValue(){return structuredClone(actual);},async dispose(){disposes++;}};
   }
  };
  assert.deepEqual(await settleV67TextureProfile(page),good);assert.equal(evaluations,1);assert.equal(checks,4);assert.equal(disposes,1);
 }finally{if(saved===undefined)delete globalThis.window;else globalThis.window=saved;}
 const original=read('tools/settled-pass-flora.mjs'),scoped=read('tools/v67-atomic-texture-profile.mjs'),native=read('tools/road-tyre-seat-native.mjs');
 for(const p of ['w.count>0&&w.pending.length===0&&w.sky.ready','{timeout:90000}','assert.ok(state.count>0&&state.pending.length===0&&state.sky.ready)']){assert.ok(original.includes(p));assert.ok(scoped.includes(p));}
 assert.ok(scoped.includes('await handle.jsonValue()')&&scoped.includes('await handle.dispose()'));assert.ok(native.includes("import {settleV67TextureProfile as settleTextureProfile} from './v67-atomic-texture-profile.mjs';"));
 const prev=get('tools/settled-pass-flora.mjs');if(prev.status===0)assert.equal(original,prev.stdout);
});
test('QA-only R3 keeps exact public R2 runtime and strict historical random pixel oracles',()=>{
 assert.equal(spawnSync('git',['rev-parse','HEAD:dist'],{encoding:'utf8'}).stdout.trim(),'7f7a8a3c0ba54b7d7e46303d658843bc75448e2a');
 for(const p of ['tools/verge-ecotone-qa.mjs','tools/woodland-colonies-native-qa.mjs','tools/headwall-survey-qa.mjs','tools/road-tyre-seat-fixture.mjs','tools/settled-pass-flora.mjs']){
  const prev=get(p);if(prev.status===0)assert.equal(read(p),prev.stdout,p);
 }
 const previous=get('tools/road-tyre-seat-native.mjs');if(previous.status===0)assert.equal(read('tools/road-tyre-seat-native.mjs').replace("import {settleV67TextureProfile as settleTextureProfile} from './v67-atomic-texture-profile.mjs';","import {settleTextureProfile} from './settled-pass-flora.mjs';"),previous.stdout,'only V67 atomic wait implementation change');
 const q=read('tools/sward-qa.mjs'),old=get('tools/sward-qa.mjs');
 if(old.status===0){const restored=q.replace("import {releasedSwardGame,isSwardReleaseGame,loadPinnedSwardReleaseGame,swardReleaseGameReceipt} from './pinned-sward-release-game.mjs';\n",'').replace('const releaseGameReceipts=[];\n','').replace('const historicalGame=isSwardReleaseGame(baseline,n);if(historicalGame)data=loadPinnedSwardReleaseGame();','').replace(" if(historicalGame)r.once('finish',()=>{const receipt=swardReleaseGameReceipt('/'+requested,r.statusCode,data);releaseGameReceipts.push(receipt);console.log('Actual historical sward entry source receipt',JSON.stringify(receipt));});\n",'').replace(' const historicalEntryStart=releaseGameReceipts.length;const settle=',' const settle=').replace(/ if\(source==='release\/'\)\{\n  const rows=releaseGameReceipts[\s\S]*?\n \}\n/,'');
  assert.equal(restored,old.stdout,'all old sward predicates and assertions byte-identical apart from new source witness');
 }
});
