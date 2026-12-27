import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {createServer} from 'node:http';import {spawnSync} from 'node:child_process';
import {replyHistoricalRoadSeat} from '../tools/historical-roadseat-isolation.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),base='0f04dd3b96d4855098128d7fbd4f46322cef2839';
const get=p=>spawnSync('git',['show',base+':'+p],{encoding:'utf8'});
test('released V65-R3 native inventory remains exactly 70; add six independent V67 profile/cap gates, no experimental canopy gate',()=>{
 const w=read('.github/workflows/webgl-probe.yml'),p=w.match(/phase: \[([^\]]+)\]/)[1].split(', '),old=p.filter(x=>!x.startsWith('v67-'));
 assert.equal(old.length,70);assert.equal(createHash('sha256').update('phase: ['+old.join(', ')+']\n').digest('hex'),'718878fb0209a43ae7455d0eb9a94e0d711f364e88a7e110d5886f036da5ef8b');
 assert.equal(new Set(p).size,76);assert.deepEqual(p.filter(x=>x.startsWith('v67-')),['v67-auto-16','v67-auto-32','v67-balanced-16','v67-balanced-32','v67-high-16','v67-high-32']);assert.equal(p.at(-1),'integrated-v62');assert.ok(!p.some(n=>n.startsWith('v66-')));
 for(const v of [base,'79ba0b7283278b1dc919d75b275878cfc2821c3d','69ccf9136183377da4946256350c9873da2b1bce','WM_SEAT_NATIVE=yes','WM_SEAT_PROFILE="$profile"','road-tyre-seat-native.mjs','wm-v67-evidence'])assert.ok(w.includes(v),v);
 const q=read('tools/road-tyre-seat-native.mjs');for(const v of ['distIdentity(BASE)','verifyLiteralRoute','controls[mode]','literal-missing','literal-live','settleTextureProfile','settleWoodlandShade','stableBeauty','real 404','w.gap<-.075','assert.equal(s.outside,0)','rgba.gz','n.glError,0','n.carTris,37155','s.groundReceipt,ref.s.groundReceipt','s.transfer===undefined','actual High road shadow sampler'])assert.ok(q.includes(v),v);
 assert.match(read('dist/index.html'),/data-release="v67"/);
});
test('history-only tyre rollback serves genuine 404 and never disables the literal game or current V67 native path',async()=>{
 const receipts=[],server=createServer((q,r)=>{if(replyHistoricalRoadSeat(r,q.url,'v65-colonies-pinned',x=>receipts.push(x)))return;r.writeHead(200);r.end(q.url);});
 try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;for(const f of ['/road-tyre-seat.mjs','/vehicle-hero.mjs','/media/expedition-suv/vehicle.bin','/game.mjs']){const r=await fetch(url+f);assert.equal(r.status,f==='/road-tyre-seat.mjs'?404:200);await r.text();}assert.deepEqual(receipts,[{fixture:'v65-colonies-pinned',path:'/road-tyre-seat.mjs',status:404}]);}finally{await new Promise(r=>server.close(r));}
 assert.throws(()=>replyHistoricalRoadSeat({},'/road-tyre-seat.mjs','gameplay'));
 for(const n of ['road-tyre-seat-native','roadside-submission-qa','adaptive-rendering-qa','terrain-compat-controls-qa','browser-qa'])assert.doesNotMatch(read('tools/'+n+'.mjs'),/replyHistoricalRoadSeat/);
 assert.match(read('tools/woodland-colonies-native-qa.mjs'),/if\(!literal&&replyHistoricalRoadSeat/);assert.match(read('tools/verge-ecotone-qa.mjs'),/mode!=='literal'&&replyHistoricalRoadSeat/);
});
test('restored V65 runtime plus four small contact sources and version tag; the experimental canopy transfer is absent',()=>{
 const r=spawnSync('git',['diff','--name-only',base,'--','dist'],{encoding:'utf8'}),valid=['dist/game.mjs','dist/index.html','dist/landscape.mjs','dist/road-tyre-seat.mjs','dist/vehicle-contact.mjs'];
 if(r.status===0){assert.deepEqual(r.stdout.trim().split('\n'),valid);}
 assert.ok(!existsSync(new URL('../dist/canopy-transfer.mjs',import.meta.url)));assert.ok(!existsSync(new URL('../dist/media/canopy-transfer',import.meta.url)));assert.doesNotMatch(read('dist/landscape.mjs'),/syncDerived|closureModule|transferState/);assert.ok(!existsSync(new URL('../tools/forest-transfer-native.mjs',import.meta.url)));
 const reverted='8032e90023a568501400a7799ae61e2a5fe51481';
 const parent=spawnSync('git',['rev-parse',reverted+'^',reverted+'^{tree}',reverted+':dist'],{encoding:'utf8'});
 // Parent provenance is checked when available; hosted CI is deliberately shallow.
 if(parent.status===0){
  assert.deepEqual(parent.stdout.trim().split('\n'),['7618ea88fae9d428814e1030c983e6d6ab4b4dee','79ba0b7283278b1dc919d75b275878cfc2821c3d','69ccf9136183377da4946256350c9873da2b1bce']);
  assert.equal(spawnSync('git',['merge-base','--is-ancestor',reverted,'HEAD']).status,0);
 }
 const game=read('dist/game.mjs'),legacy=get('dist/game.mjs');if(legacy.status===0){const g=game.replace('function legacyCarSupport(x,z){return Math.abs(x-roadX(z))<6.8?terrain(x,z):walkerGround(x,z);}\n','').replace(/const roadFit=stats\.roadTyreFit\([\s\S]*?null;let carGround=/,"const heroFit=heroVehicle?.ready?heroVehicleModule.fitHeroFooting(car.x,car.z,car.yaw,(x,z)=>Math.abs(x-roadX(z))<6.8?terrain(x,z):walkerGround(x,z)):null;let carGround=");assert.equal(g,legacy.stdout);}
});
test('historical pinned scripts have original assertion bytes, changing only later optional HTTP route and current release label',()=>{
 for(const n of ['integrated-v63-qa','moving-sky-qa','needle-clusters-qa','old-growth-qa','pass-ground-realism-qa','terrain-compatibility-qa','terrain-specializer-qa','verge-ecotone-qa','woodland-botany-qa','woodland-colonies-native-qa']){
  const p='tools/'+n+'.mjs';let src=read(p);assert.ok(src.includes('replyHistoricalRoadSeat'));
  if(n==='woodland-colonies-native-qa'){
   src=src.replace('const roadSeatReceipts=[],ledger={},serverErrors','const ledger={},serverErrors')
    .replace(" const roadSeatMode=mode;\n if(!literal&&replyHistoricalRoadSeat(res,pathname,'v65-colonies-pinned',r=>{roadSeatReceipts.push({...r,mode:roadSeatMode});console.log('Historical colonies road-seat receipt',JSON.stringify(roadSeatReceipts.at(-1)));}))return;\n if(literal&&pathname==='/road-tyre-seat.mjs')res.once('finish',()=>roadSeatReceipts.push({mode:roadSeatMode,path:pathname,status:res.statusCode}));"," if(!literal&&replyHistoricalRoadSeat(res,pathname,'v65-colonies-pinned'))return;")
    .replace("assert.deepEqual(roadSeatReceipts.filter(r=>r.mode===mode).map(r=>r.status),mode==='base'?[]:[404],'actual later road-seat source rollback receipt');",'')
    .replace("  assert.deepEqual(roadSeatReceipts.filter(r=>r.mode===mode).map(r=>r.status),[200],'literal game loads actual road-seat module');\n",'')
    .replaceAll('ledger,roadSeatReceipts,','ledger,');
  }
  const prior=get(p);if(prior.status!==0)continue;
  const restored=src.replace("import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';\n",'').replace(/^[ \t]*if\([^\n]*?replyHistoricalRoadSeat\([^)]*\)\)return;\n/gm,'').replace(/if\((?:[^\n;()]+&&)?replyHistoricalRoadSeat\([^)]*\)\)return;/g,'').replaceAll("'v67'","'v65'");assert.equal(restored,prior.stdout,n);
 }
});
