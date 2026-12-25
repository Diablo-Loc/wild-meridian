// Isolated Chromium DevTools PIPE transport. Do not use Playwright's page
// adapter here: it enables focus emulation for every main frame, deliberately
// forcing visibilityState=visible. This test needs real tab visibility.
// Primary docs: https://developer.chrome.com/docs/devtools/rendering/apply-effects/
// Chromium source: content/browser/devtools/protocol/emulation_handler.cc.
// Playwright 1.58.2: packages/playwright-core/src/server/chromium/crPage.ts.
// No TCP debugging port, no connection to existing browsers or profiles.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const sleep=ms=>new Promise(r=>setTimeout(r,ms));

export async function openNativeChromium(executable,{headless=false,extraArgs=[],env=process.env}={}){
 const profile=await mkdtemp(join(tmpdir(),'wm-native-tab-'));
 const child=spawn(executable,['--remote-debugging-pipe','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--metrics-recording-only','--disable-dev-shm-usage','--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--window-size=640,480',...(headless?['--headless=new']:[]),...extraArgs,'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],env});
 let seq=0,buf=Buffer.alloc(0),stderr='',failure,closed=false;
 const pending=new Map(),events=new Map();
 const fail=e=>{failure??=e;for(const {reject,timer}of pending.values()){clearTimeout(timer);reject(failure);}pending.clear();};
 child.stderr.on('data',v=>{stderr=(stderr+v).slice(-16000);});
 child.on('error',fail);
 child.on('exit',(code,signal)=>{fail(Error('native Chromium exited '+code+'/'+signal+'\n'+stderr));});
 for(const s of [child.stdio[3],child.stdio[4]])s.on('error',fail);
 child.stdio[4].on('data',chunk=>{
  buf=Buffer.concat([buf,chunk]);let end;
  while((end=buf.indexOf(0))>=0){let msg;try{msg=JSON.parse(buf.subarray(0,end));}catch(e){fail(e);return;}buf=buf.subarray(end+1);
   const p=pending.get(msg.id);if(!p){if(msg.method)for(const fn of events.get(msg.sessionId)??[])fn(msg);continue;}
   pending.delete(msg.id);clearTimeout(p.timer);
   if(msg.error)p.reject(Error(p.method+': '+JSON.stringify(msg.error)));else p.resolve(msg.result);
  }
 });
 function send(method,params={},sessionId,timeout=30000){
  if(failure||closed)return Promise.reject(failure??Error('native Chromium closed'));
  return new Promise((resolve,reject)=>{
   const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out\n'+stderr));},timeout);
   pending.set(id,{resolve,reject,timer,method});
   child.stdio[3].write(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})})+'\0');
  });
 }
 async function close(){
  if(closed)return;
  try{if(!failure)await send('Browser.close',{},undefined,4000);}catch{}
  closed=true;if(child.exitCode===null&&child.signalCode===null){await Promise.race([new Promise(r=>child.once('exit',r)),sleep(1500)]);}
  if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await new Promise(r=>child.once('exit',r));}
  await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200});
 }
 async function tab(url='about:blank',background=false){
  const {targetId}=await send('Target.createTarget',{url,newWindow:false,background});
  const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  const command=(method,params={},timeout)=>send(method,params,sessionId,timeout);
  const evaluate=async expression=>{
   const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},120000);
   if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);
   return r.result.value;
  };
  const poll=async(expression,timeout=30000)=>{
   const until=Date.now()+timeout;let last;
   do{try{last=await evaluate(expression);if(last)return last;}catch(e){last=String(e);}await sleep(100);}while(Date.now()<until);
   throw Error('native tab state timed out '+expression+'; last='+JSON.stringify(last)+'\n'+stderr);
  };
  return {targetId,sessionId,command,evaluate,poll,on(fn){const list=events.get(sessionId)??[];list.push(fn);events.set(sessionId,list);},activate:()=>send('Target.activateTarget',{targetId}),close:()=>send('Target.closeTarget',{targetId})};
 }
 try{const version=await send('Browser.getVersion',{},undefined,30000);return {send,tab,close,version};}
 catch(e){await close();throw e;}
}

async function sameWindow(native,a,b){
 const [one,two]=await Promise.all([a,b].map(t=>native.send('Browser.getWindowForTarget',{targetId:t.targetId})));
 assert.equal(one.windowId,two.windowId,'must select two actual tabs in the same native window');return one.windowId;
}

// Causal regression witness on inert documents. Explicitly reproduce the
// old Playwright focus policy and then turn it off IN THE SAME CDP SESSION.
// Do not enable focus emulation on the subsequent real game document.
export async function focusEmulationWitness(native,blank){
 const a=await native.tab(blank),b=await native.tab(blank,true);
 try{
  const windowId=await sameWindow(native,a,b);await a.activate();
  await a.poll('document.readyState==="complete"&&!document.hidden');
  await a.evaluate('window.__focusWitness=[];document.addEventListener("visibilitychange",e=>__focusWitness.push({state:document.visibilityState,trusted:e.isTrusted}));true');
  await a.command('Emulation.setFocusEmulationEnabled',{enabled:true});await b.activate();await sleep(600);
  const emulated=await a.evaluate('({visibility:document.visibilityState,events:__focusWitness.slice()})');
  assert.deepEqual(emulated,{visibility:'visible',events:[]},'reproduce the old harness forcing foreground visibility');
  // Browser itself now reports the underlying background state. No visibility
  // getter override, dispatchEvent, lifecycle emulation or navigation.
  await a.command('Emulation.setFocusEmulationEnabled',{enabled:false});await a.poll('document.hidden&&__focusWitness.length===1');
  const background=await a.evaluate('({visibility:document.visibilityState,events:__focusWitness.slice()})');
  assert.deepEqual(background,{visibility:'hidden',events:[{state:'hidden',trusted:true}]});
  await a.activate();await a.poll('!document.hidden&&__focusWitness.length===2');
  const resumed=await a.evaluate('({visibility:document.visibilityState,events:__focusWitness.slice()})');
  assert.deepEqual(resumed,{visibility:'visible',events:[{state:'hidden',trusted:true},{state:'visible',trusted:true}]});
  return {windowId,emulated,background,resumed};
 }finally{await b.close();await a.close();}
}

// Full real game: bypass only automation's focus defaults, never the game's
// actual renderer, scheduling, WebGL assets, visibility state or handlers.
export async function nativeGameTabLifecycle(native,origin,{diagnosticStartOnly=false}={}){
 const game=await native.tab(),errors=[];let other;
 try{
  game.on(({method,params})=>{
   if(method==='Runtime.exceptionThrown')errors.push(params.exceptionDetails.exception?.description??params.exceptionDetails.text);
   if(method==='Log.entryAdded'&&params.entry.level==='error'&&/shader error|validate_status|context lost|gl_invalid/i.test(params.entry.text))errors.push(params.entry.text);
   if(method==='Runtime.consoleAPICalled'&&params.type==='error'){
    const line=params.args.map(x=>x.value??x.description??'').join(' ');if(/shader error|validate_status|context lost|gl_invalid/i.test(line))errors.push(line);
   }
  });
  await game.command('Runtime.enable');await game.command('Log.enable');
  await game.command('Emulation.setDeviceMetricsOverride',{width:480,height:270,deviceScaleFactor:1,mobile:false});
  await game.command('Page.navigate',{url:origin+'/live/new/'});
  await game.poll('document.querySelector("#game")?.dataset.renderer==="webgl"&&!document.querySelector("#start").disabled',120000);
  const pos=await game.evaluate('(()=>{const r=document.querySelector("#start").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
  // Trusted native input to visible Start, not changing the state via JS.
  await game.command('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...pos});
  await game.command('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...pos});
  await game.poll('document.querySelector("#intro").hidden&&window.__state?.draws>0',120000);
  const pre=await game.evaluate('(()=>{if(document.hidden)throw Error("game must begin visible");window.__lifeDocument=crypto.randomUUID();window.__lifeDraws=[];window.__life=[];document.addEventListener("visibilitychange",e=>__life.push({state:document.visibilityState,trusted:e.isTrusted,ts:performance.now(),clock:__state.clock,draws:__lifeDraws.length}));return {marker:__lifeDocument,renderer:document.querySelector("#game").dataset.renderer,clock:__state.clock};})()');
  const marker=pre.marker;
  // Standalone local diagnostic only. Hosted all/tab-lifecycle never sets it.
  if(diagnosticStartOnly){
   await game.poll('__lifeDraws.length>=2',120000);const draws=await game.evaluate('__lifeDraws.slice(0,2)');
   assert.ok(draws[1].clock>draws[0].clock&&draws[1].clock-draws[0].clock<=.6000001);assert.deepEqual(errors,[]);
   return {kind:'raw native start diagnostic only; not a visibility result',pre,draws};
  }
  other=await native.tab(origin+'/blank',true);const windowId=await sameWindow(native,game,other);await other.activate();
  await game.poll('document.hidden&&__life.some(e=>e.state==="hidden"&&e.trusted)');
  const frozen=await game.evaluate('({clock:__state.clock,draws:__lifeDraws.length,life:__life.slice()})');
  await sleep(1100);
  assert.deepEqual(await game.evaluate('({clock:__state.clock,draws:__lifeDraws.length})'),{clock:frozen.clock,draws:frozen.draws},'hidden game must neither draw nor move');
  await game.activate();await game.poll('!document.hidden&&__life.some(e=>e.state==="visible"&&e.trusted)');
  await game.poll('__lifeDraws.length>='+String(frozen.draws+2),120000);
  const resume=await game.evaluate('({marker:__lifeDocument,life:__life.slice(),draws:__lifeDraws.slice('+String(frozen.draws)+','+String(frozen.draws+2)+')})');
  assert.equal(resume.marker,marker);assert.deepEqual(resume.life.map(e=>[e.state,e.trusted]),[['hidden',true],['visible',true]]);
  const [hide,wake]=resume.life;assert.ok(wake.ts-hide.ts>=1000,'must spend a full second genuinely hidden');
  assert.equal(wake.draws,hide.draws);assert.equal(wake.clock,frozen.clock);
  assert.equal(resume.draws[0].clock,frozen.clock,'first visible render must not accrue hidden time');
  assert.ok(resume.draws[1].clock>frozen.clock&&resume.draws[1].clock-frozen.clock<=.6000001,'next visible draw advances normally');
  assert.deepEqual(errors,[]);return {kind:'same-document native tab selection; no focus emulation',nativeWindow:windowId,pre,frozen,resume};
 }finally{
  await game.evaluate('window.__park=true').catch(()=>{});
  if(other)await other.close().catch(()=>{});await game.close().catch(()=>{});
 }
}
