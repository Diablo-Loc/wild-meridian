// Run real keyboard/mouse events over uninstrumented game files; the cap is the only emulated driver parameter.
import assert from 'node:assert/strict';
export async function verifyLiteralRoute(browser,url,cap,release){
 const user=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),problems=[];
 try{
 user.on('pageerror',e=>problems.push(String(e)));user.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|too many|validate_status|invalid_operation/i.test(m.text()))problems.push(m.text());});
 await user.addInitScript(cap=>{const p=WebGL2RenderingContext.prototype,g=p.getParameter;p.getParameter=function(v){const n=g.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS)return cap===16?Math.min(16,n):n;return v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&cap===16?Math.min(32,n):n;};},cap);
 const wait=(fn,arg=null)=>user.waitForFunction(fn,arg,{timeout:120000});
 await user.goto(url,{waitUntil:'domcontentloaded',timeout:120000});assert.equal(new URL(user.url()).search,'');
 await user.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:120000});
 await wait(()=>document.querySelector('#game')?.dataset.renderer==='webgl'&&document.querySelector('#intro').hidden);
 const map=async()=>{await user.keyboard.press('KeyM');await user.locator('#journal[open]').waitFor();};
 await map();assert.equal(await user.locator('#quality').inputValue(),'auto');await user.locator('#quality').selectOption('1');await user.locator('#close').click();
 const diag=async()=>{await map();const x=JSON.parse(await user.locator('#terrainDiag').textContent());await user.locator('#close').click();return x;};
 const ready=async()=>{let d;for(let i=0;i<24;i++){d=await diag();if(d.scan===(cap===16?'ready':'full'))break;await user.waitForTimeout(500);}
  assert.equal(d.api,'WebGL2');assert.equal(d.release,release);assert.equal(d.fragmentUnits,cap);assert.equal(d.mode,cap===16?'compatible':'full');assert.equal(d.scan,cap===16?'ready':'full');
  assert.ok(Object.values(d.groups).filter(Boolean).every(x=>x.linked&&x.within&&x.samplers<=cap));return d;};
 const dist=(a,b)=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);
 const step=async(n,d)=>{await user.keyboard.down('KeyW');try{await wait(k=>parseInt(document.querySelector('#velocity').textContent)>k,n);await user.waitForTimeout(d);}finally{await user.keyboard.up('KeyW');}};
 const start=await ready();assert.equal(await user.locator('#mode').textContent(),'Đi bộ');let walking=start;for(let i=0;i<4&&dist(start,walking)<1;i++){await step(0,400);walking=await diag();}
 assert.ok(dist(start,walking)>=1);await user.keyboard.press('KeyE');await wait(()=>document.querySelector('#mode').textContent==='Lái xe');
 const car=await diag();await step(6,850);await user.keyboard.down('Space');try{await wait(()=>document.querySelector('#velocity').textContent==='0 km/h');}finally{await user.keyboard.up('Space');}
 const stopped=await diag();assert.ok(dist(car,stopped)>1);await user.keyboard.press('KeyC');await wait(()=>document.querySelector('#status').textContent==='Góc nhìn thứ nhất');await user.keyboard.press('KeyC');await wait(()=>document.querySelector('#status').textContent==='Góc nhìn thứ ba');
 await user.keyboard.press('KeyE');await wait(()=>document.querySelector('#mode').textContent==='Đi bộ');await map();await user.locator('#close').click();
 assert.ok(await user.evaluate(()=>typeof window.__wmJoinReady==='undefined'&&typeof window.__wm63Components==='undefined'&&typeof window.__wm64FeatureState==='undefined'));
 assert.deepEqual(problems,[]);return {cap,release:start.release,walking:dist(start,walking),driving:dist(car,stopped),braked:true,view:true,map:true,exited:true};
 }finally{await user.close();}
}
