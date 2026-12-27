import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {createServer} from 'node:http';
import {replyHistoricalCanopy} from '../tools/historical-canopy-isolation.mjs';import {compareTransferNative} from '../tools/forest-transfer-pairs.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('V66 preserves exact 70-phase inventory/order, adds identical explicit six native profile conditions and pinned pristine V65 distribution',()=>{
 const w=read('.github/workflows/webgl-probe.yml'),p=w.match(/phase: \[([^\]]+)\]/)[1].split(', '),old=p.filter(n=>!n.startsWith('v66-'));
 assert.equal(old.length,70);assert.equal(createHash('sha256').update('phase: ['+old.join(', ')+']\n').digest('hex'),'718878fb0209a43ae7455d0eb9a94e0d711f364e88a7e110d5886f036da5ef8b');
 assert.equal(p.at(-1),'integrated-v62');assert.deepEqual(p.filter(n=>n.startsWith('v66-')),['v66-auto-16','v66-auto-32','v66-balanced-16','v66-balanced-32','v66-high-16','v66-high-32']);assert.equal(new Set(p).size,76);
 for(const v of ['0f04dd3b96d4855098128d7fbd4f46322cef2839','79ba0b7283278b1dc919d75b275878cfc2821c3d','69ccf9136183377da4946256350c9873da2b1bce','WM_TRANSFER_NATIVE=yes','wm-v66-evidence','git archive "$prior" dist','.depth-rgba.gz','forest-transfer-native.mjs'])assert.ok(w.includes(v),v);
 const qa=read('tools/forest-transfer-native.mjs');for(const v of ['assert.equal(await distIdentity(old),baseDist','stageApronOrder','stagePassFlora','r.coat===\'ready\'','r.colonies.every','gl.LINK_STATUS','o.onAfterRender','wm66Depth','readRenderTargetPixels','wm66Cull.begin','wm66Cull.end','shadowmap/i','genuine','literal-off','verifyLiteralRoute','wm66Time','block<3','costGate','compareTransferNative','schedules[mode].requestWorker','Distribution-qualified comparison required','wm66Prepare=()=>stats.updateForest','groundPrograms.every(r=>r.transfer)','verifyBayPose(d,cap,bayInventory.montane,bayInventory.sward,bayInventory.eastRows)','__wm66BayInventory'])assert.ok(qa.includes(v),v);
});
test('the historical isolation responds real HTTP 404 only to the optional later module, records actual finish status and cannot be used by generic controls/native V66',async()=>{
 const receipts=[],server=createServer((q,r)=>{if(replyHistoricalCanopy(r,q.url,'v65-colonies-pinned',x=>receipts.push(x)))return;r.writeHead(200);r.end(q.url);});
 try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;for(const f of ['/canopy-transfer.mjs','/media/canopy-transfer/field.rgba','/woodland-colonies.mjs','/game.mjs']){const r=await fetch(base+f);assert.equal(r.status,f==='/canopy-transfer.mjs'?404:200);await r.text();}assert.deepEqual(receipts,[{fixture:'v65-colonies-pinned',path:'/canopy-transfer.mjs',status:404}]);}finally{await new Promise(r=>server.close(r));}
 assert.throws(()=>replyHistoricalCanopy({},'/canopy-transfer.mjs','gameplay'));
 for(const n of ['forest-transfer-native','roadside-submission-qa','adaptive-rendering-qa','terrain-compat-controls-qa','browser-qa'])assert.doesNotMatch(read('tools/'+n+'.mjs'),/replyHistoricalCanopy/);
 assert.match(read('tools/woodland-colonies-native-qa.mjs'),/if\(!literal&&replyHistoricalCanopy/);assert.match(read('tools/verge-ecotone-qa.mjs'),/mode!=='literal'&&replyHistoricalCanopy/);
});
test('paired gate refuses false depth, geometry, missing/transparent or near-black pixels, changed night/east and absent visual delta',()=>{
 const create=()=>{const w=64,h=64,a=Buffer.alloc(w*h*4,75),depth=Buffer.alloc(w*h*4,66);for(let i=0;i<a.length;i+=4)a[i+3]=255;const base={w,h,pixels:a,depthPixels:depth,depth:{w,h,covered:w*h},geometry:{hash:1},sourceRows:[[1,2]],camera:[1,2,3],coverage:{oracleCovered:w*h,missing:0,depthLeaks:0,alphaMin:255},draws:2,tris:3,road:{sha:'fixed'},disposition:'original'};const clone=()=>structuredClone(base);const copies=[base,clone(),clone()].map(x=>({...x,pixels:Buffer.from(x.pixels),depthPixels:Buffer.from(x.depthPixels)}));copies[1].disposition='enabled';return copies;};
 const fixture=create();for(let i=0;i<400*4;i+=4)fixture[1].pixels[i]-=14;assert.equal(compareTransferNative(...fixture,'dawn293').changed,400);
 for(const mutate of [a=>a[2].pixels[1]++,a=>a[1].depthPixels[0]++,a=>a[1].geometry.hash++,a=>a[1].draws++,a=>a[1].sourceRows[0][0]++,a=>a[1].camera[0]++,a=>a[1].pixels[3]=0,a=>a[1].pixels.fill(0,0,3),a=>a[1].coverage.missing++,a=>a[1].pixels=a[1].pixels.subarray(4)]){const f=create();for(let i=0;i<400*4;i+=4)f[1].pixels[i]-=14;mutate(f);assert.throws(()=>compareTransferNative(...f,'dawn293'));}
 for(const v of ['east114','forestNight','bayEast']){const f=create();f[1].pixels[0]--;assert.throws(()=>compareTransferNative(...f,v));}assert.throws(()=>compareTransferNative(...create(),'dawn293'));const sat=create();sat[1].disposition='saturated-original';assert.equal(compareTransferNative(...sat,'dawn293').changed,0);
});


test('High actual native transition regression and focused resource receipts augment, never replace, complete original comparisons',()=>{
 const w=read('.github/workflows/webgl-probe.yml'),g=read('tools/forest-transfer-native.mjs'),m=read('tools/canopy-cache-transition-native.mjs'),land=read('dist/landscape.mjs');
 for(const x of ['canopy-cache-transition-native.mjs','canopy-cache-native-$cap.json','if [[ "$quality" == high ]]'])assert.ok(w.includes(x),x);
 for(const x of ['wm66Resource','resourceRows','wm66UniformValue','uploadedVersion','wm66Geometry','poseTextures=await settleTextureProfile(page)','JSON.stringify(a.resourceRows)===JSON.stringify(b.resourceRows)','compareTransferNative(a,b,c,name)'])assert.ok(g.includes(x),x);
 for(const x of ['actualFlag','wmCanopyDay','wmCanopyClosure','getUniform(program,l)','materialFor(source,','priorSplitSync();ctl.before();ctl.syncDerived','atmo-night-before-shadow-off','cached-after-original-miss','render.shadowMap.enabled=high','sun.castShadow=high','assert.deepEqual(defects,[])'])assert.ok(m.includes(x),x);
 assert.ok(land.includes('closure?.before();closure?.syncDerived(groundMaterial,groundMesh.material);sward?.cull(cam)'));
});
