// Focused full-game gate; use a genuine independent base dist, not a reconstructed material.
import {createServer} from 'node:http';import {createRequire} from 'node:module';import {resolve,sep,extname} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';import assert from 'node:assert/strict';import {distIdentity} from './verge-dist-identity.mjs';
const ROOT=resolve('dist'),BASE=resolve(process.env.WM_SEAT_BASE??'missing-base'),OUT=resolve(process.env.WM_SEAT_OUT??'road-seat-native');
assert.equal(process.env.WM_SEAT_NATIVE,'yes','explicit native seat opt-in');
const cap=Number(process.env.WM_SEAT_CAP??16),profile=process.env.WM_SEAT_PROFILE??'balanced';assert.ok(['balanced','auto','high'].includes(profile));assert.ok([16,32].includes(cap));assert.equal(await distIdentity(BASE),'69ccf9136183377da4946256350c9873da2b1bce');await mkdir(OUT,{recursive:true});
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
import {instrument} from './road-tyre-seat-fixture.mjs';
import {observeWoodlandShade,settleWoodlandShade,stableBeauty} from './settled-woodland-shade.mjs';
import {settleV67TextureProfile as settleTextureProfile} from './v67-atomic-texture-profile.mjs';
import {verifyLiteralRoute} from './literal-route-controls.mjs';
import {gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
const readiness=[],watched=new Set(['game.mjs','road-tyre-seat.mjs','woodland-shade.mjs','woodland-shadow-worker.mjs','shoulder-blend.mjs','vehicle-hero.mjs','vehicle-coachwork.mjs','media/expedition-suv/vehicle.bin','media/vehicle-coachwork/radiance.webp']);
let literalMode=null;const receipts=[],controls={};const server=createServer(async(q,r)=>{const pathname=new URL(q.url,'http://localhost').pathname,parts=pathname.split('/').filter(Boolean),mode=literalMode??parts.shift(),literal=mode?.startsWith('literal-'),path=parts,n=path.join('/')||'index.html',dir=mode==='base'?BASE:ROOT;
 r.once('finish',()=>{if(watched.has(n))receipts.push({mode,n,code:r.statusCode})});
 try{const file=resolve(dir,n);assert.ok(file.startsWith(dir+sep));if((mode==='missing'||mode==='literal-missing')&&n==='road-tyre-seat.mjs')throw Error('real 404');let b=await readFile(file);if(!literal&&n==='game.mjs')b=instrument(String(b),mode);if(!literal&&n==='woodland-shade.mjs')b=observeWoodlandShade(String(b));
 r.setHeader('Content-Type',({'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[extname(n)]??'application/octet-stream');r.setHeader('Cache-Control','no-store');r.end(b);
 }catch{r.statusCode=404;r.end('not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await pw.firefox.launch({headless:false}),records=[];
try{for(const mode of ['base','live','missing']){
 const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|link failure/i.test(m.text()))errors.push(m.text().slice(0,1300))});
 await page.addInitScript(n=>{const g=WebGL2RenderingContext.prototype,orig=g.getParameter;g.getParameter=function(k){const v=orig.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmSeatPhysical=v;return Math.min(n,v);}return k===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&n===16?Math.min(32,v):v;};},cap);
 // The normal bay-sign preset is the SAME stop/parked SUV as bay-car,
 // but fixed 11.5h daylight starts the production woodland receiver worker.
 // At fixed bay-car hour 6.35 that worker correctly remains dormant.
 let stage='initial-navigation';
 const observe=async()=>{let timer;try{return await Promise.race([page.evaluate(()=>({url:location.pathname,doc:document.readyState,observed:window.__wmSeatReadiness?.()??null})),new Promise(resolve=>{timer=setTimeout(()=>resolve({readError:'read-only snapshot timed out'}),5000);})]);}catch(e){return {readError:String(e)};}finally{clearTimeout(timer);}};
 try{await page.goto(url+'/'+mode+'/?qa=1&view=bay-sign&graphics='+profile+'&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:180000});
  stage='native-ready';
  await page.waitForFunction(({cap,profile,mode})=>{const s=window.__wmSeatReady?.();return s?.webgl&&s?.car==='ready'&&s.coat==='ready'&&s.woodland>0&&s.shoulder&&s.sky==='ready'&&s.transfer===undefined&&s.terrain?.scan===(cap===16?'ready':'full')&&s.release===(mode==='base'?'v65':'v67')&&s.auto===(profile==='auto')&&s.scale===(profile==='high'?1.5:1);},{cap,profile,mode},{timeout:240000});
  const first=await observe();readiness.push({mode,stage,observed:first});
  assert.equal(first.observed.hour,11.5,'genuine fixed bay-sign daylight initializer');
  assert.equal(first.observed.view,'bay-sign');
  assert.ok(first.observed.state.woodland>0&&first.observed.woodland?.installed,'actual production woodland field installed');
  const worker=receipts.filter(r=>r.mode===mode&&r.n==='woodland-shadow-worker.mjs');
  assert.ok(worker.length>0&&worker.every(r=>r.code===200),'actual native woodland worker HTTP finished');
  stage='settled-ready';
  assert.ok(await page.evaluate(()=>window.__wmSeatPhysical>=32));await settleTextureProfile(page);await settleWoodlandShade(page,{installed:true});
  readiness.push({mode,stage,observed:await observe()});
  for(const [hour,view] of [[11.5,'side'],[6.35,'oblique']]){
   stage='capture-'+view+'-'+hour;
   await page.evaluate(a=>window.__wmSeatPrepare(...a),[hour,view]);await settleWoodlandShade(page,{installed:true});
   // The quality profile is wall-clock driven and frozen native screenshots must
   // still wait for the actual lighting/texture state after changing poses.
   let profileReceipt;for(let i=0;i<12;i++){profileReceipt=await page.evaluate(a=>{window.__wmSeatPrepare(...a);return window.__wmTextureProfile();},[hour,view]);if(profileReceipt?.count>0&&!profileReceipt.pending.length&&profileReceipt.sky.ready)break;await page.waitForTimeout(300);}
   const poseTextures=await settleTextureProfile(page);assert.ok(!poseTextures.pending.length&&poseTextures.sky.ready);

   const s=await stableBeauty(()=>page.evaluate(a=>window.__wmSeatShot(...a),[hour,view]),{same:(x,y)=>x.beforeRGBA===y.beforeRGBA&&x.afterRGBA===y.afterRGBA&&JSON.stringify(x.next)===JSON.stringify(y.next)}),active=mode==='live'&&profile!=='high',label=[cap,mode,profile,hour,view].join('-');
   for(const k of ['before','after']){await writeFile(resolve(OUT,label+'-'+k+'.png'),Buffer.from(s[k].split(',')[1],'base64'));delete s[k];}
   const sha={};for(const k of ['beforeRGBA','afterRGBA']){const raw=Buffer.from(s[k],'base64');assert.equal(raw.length,s.original.width*s.original.height*4);sha[k]=createHash('sha256').update(raw).digest('hex');await writeFile(resolve(OUT,label+'-'+k+'.rgba.gz'),gzipSync(raw,{level:4}));delete s[k];}s.sha=sha;
   const o=s.original,n=s.next;assert.ok(s.opaque);assert.equal(s.repeat,0);assert.equal(s.outside,0);assert.equal(n.glError,0);assert.equal(o.cap,cap);assert.equal(n.cap,cap);assert.ok(n.units>0&&n.units<=cap);assert.equal(n.units,o.units);assert.equal(n.draws,o.draws);assert.equal(n.tris,o.tris);assert.deepEqual(n.eye,o.eye);assert.equal(n.carDraws,8);assert.equal(n.carTris,37155);assert.deepEqual(n.wheels.map(w=>w.pivot),o.wheels.map(w=>w.pivot));assert.ok(n.originalSurface);
   if(active){assert.equal(n.weight,1);assert.equal(o.weight,0);assert.ok(s.changed>75);assert.ok(n.wheels.every(w=>Math.abs(w.gap)<.012));assert.ok(o.wheels.every(w=>w.gap<-.075));}
   else{assert.equal(s.difference,0);assert.deepEqual(n.wheels,o.wheels);assert.ok(n.weight===null||n.weight===0);if(profile==='high'&&hour===11.5){assert.ok(n.shadow);assert.ok(n.samplerNames.some(name=>/shadowMap/i.test(name)),'actual High road shadow sampler');}}
   const ref=records.find(a=>a.mode==='base'&&a.view===view);if(ref){assert.equal(n.transfer,undefined,'experimental canopy transfer absent');assert.deepEqual(o.wheels,ref.s.original.wheels,'real independent base transforms');if(mode==='missing'){if(profile!=='high'){assert.equal(s.groundReceipt.length,63*4);assert.ok(new Set(s.groundReceipt).size>5);assert.deepEqual(s.groundReceipt,ref.s.groundReceipt,'independent V65-R3 colours at 63 actual asphalt receiver sites vs genuine 404');}}}
   records.push({mode,profile,hour,view,s,poseTextures});await writeFile(resolve(OUT,'report.json'),JSON.stringify({records,receipts,controls,readiness,cap,profile,baseDist:await distIdentity(BASE),nextDist:await distIdentity(ROOT)},null,2));
  }assert.deepEqual(errors,[]);
 }catch(error){
  const observed=await observe();readiness.push({mode,stage,error:String(error),observed,errors:[...errors],receipts:receipts.filter(r=>r.mode===mode)});
  console.error('Actual V67 native readiness/capture failure',JSON.stringify(readiness.at(-1)));
  throw error;
 }finally{await page.close();}
}
 if(profile==='balanced')for(const mode of ['literal-live','literal-missing']){literalMode=mode;controls[mode]=await verifyLiteralRoute(browser,url+'/',cap,'v67');assert.deepEqual(receipts.filter(r=>r.mode===mode&&r.n==='road-tyre-seat.mjs').map(r=>r.code),[mode==='literal-live'?200:404]);literalMode=null;}
 assert.deepEqual(receipts.filter(r=>r.mode==='base'&&r.n==='road-tyre-seat.mjs'),[]);assert.ok(receipts.some(r=>r.mode==='missing'&&r.n==='road-tyre-seat.mjs'&&r.code===404));assert.ok(receipts.some(r=>r.mode==='live'&&r.n==='road-tyre-seat.mjs'&&r.code===200));console.log('PASS real full-game A/B road seat',cap);
}finally{await writeFile(resolve(OUT,'report.json'),JSON.stringify({records,receipts,controls,readiness,cap,profile,baseDist:await distIdentity(BASE),nextDist:await distIdentity(ROOT)},null,2));await browser.close();await new Promise(r=>server.close(r));}
