// Start from the production page. A genuine 404 is served only for the
// optional middle shell. No scripted camera or test query is used here.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname,dirname} from 'node:path';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),missing=process.argv.includes('--404'),cap=Number(process.env.WM_FIR_CAP??16),expected=missing?'fallback':'ready';
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.bin':'application/octet-stream'};
const requests=new Set();let notFound=0;
const server=createServer(async(req,res)=>{try{
 const p=new URL(req.url,'http://localhost').pathname,path=resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!path.startsWith(root+sep))throw Error('missing');
 if(p.startsWith('/media/mature-bough/'))requests.add(p);
 if(missing&&p==='/media/mature-bough/mid.bin'){notFound++;res.writeHead(404);res.end();return;}
 const bytes=await readFile(path);res.setHeader('Content-Type',mime[extname(path)]??'application/octet-stream');res.end(bytes);
}catch{res.writeHead(404);res.end();}});
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const bin=process.env.WM_CHROMIUM;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 const page=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid/i.test(m.text()))errors.push(m.text());});
 if(cap===16)await page.addInitScript(()=>{const p=WebGL2RenderingContext.prototype,orig=p.getParameter;p.getParameter=function(n){if(n===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(n===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return orig.call(this,n);};});
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
 await page.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:120000});
 const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:90000,polling:150}),journal=page.locator('#journal[open]');
 await wait(()=>document.querySelector('#game').dataset.renderer==='webgl'&&document.querySelector('#intro').hidden);
 const press=k=>page.keyboard.press(k),openMap=async()=>{await press('m');await journal.waitFor({timeout:60000});},closeMap=async()=>{await press('m');await journal.waitFor({state:'hidden',timeout:60000});};
 // Use the same on-screen menu as a player until the exact requested tree
 // actually appears (or its fallback is confirmed), BEFORE movement checks.
 let diag=null;
 for(let i=0;i<60;i++){
  await openMap();assert.equal(await page.locator('#quality').inputValue(),'auto');const val=await page.locator('#terrainDiag').textContent();diag=val?JSON.parse(val):null;await closeMap();
  if(diag?.matureBoughState===expected)break;
  await page.waitForTimeout(800);
 }
 assert.equal(diag?.matureBoughState,expected);assert.equal(diag.api,'WebGL2');if(cap===16){assert.equal(diag.fragmentUnits,16);assert.equal(diag.mode,'compatible');}
 assert.equal(requests.size,3);assert.equal(notFound,missing?1:0);
 console.log('Real start, default Auto and settled optional tree',JSON.stringify({state:expected,requests:requests.size,notFound,fragmentUnits:diag.fragmentUnits,terrain:diag.mode}));
 assert.equal(await page.locator('#mode').textContent(),'Đi bộ');
 const walk=async()=>{await page.bringToFront();const before=await page.evaluate(()=>({focus:document.activeElement?.id||document.activeElement?.tagName,hidden:document.hidden,map:document.querySelector('#journal').open,state:document.querySelector('#mode').textContent,renderer:document.querySelector('#game').dataset.renderer}));
 console.log('Before real W',JSON.stringify(before));assert.equal(before.map,false);assert.equal(before.hidden,false);assert.equal(before.renderer,'webgl');
 await page.keyboard.down('w');try{await wait(()=>parseInt(document.querySelector('#velocity').textContent)>0);}catch(e){console.error('Walk did not update',await page.evaluate(()=>({focus:document.activeElement?.outerHTML?.slice(0,100),map:document.querySelector('#journal').open,velocity:document.querySelector('#velocity').textContent,status:document.querySelector('#status').textContent,title:document.querySelector('#vehicle').title})),errors);throw e;}finally{await page.keyboard.up('w');}};
 await walk();console.log('Walked on original W');await press('e');await wait(()=>document.querySelector('#mode').textContent==='Lái xe');
 console.log('Entered vehicle');await page.keyboard.down('w');await wait(()=>parseInt(document.querySelector('#velocity').textContent)>6);await page.keyboard.up('w');
 console.log('Accelerated');await page.keyboard.down('Space');await wait(()=>document.querySelector('#velocity').textContent==='0 km/h');await page.keyboard.up('Space');
 console.log('Braked to zero');await press('e');await wait(()=>document.querySelector('#mode').textContent==='Đi bộ');await press('c');await wait(()=>document.querySelector('#status').textContent.includes('Góc nhìn'));
 console.log('Exited and changed camera');await openMap();assert.equal(await page.locator('#quality').inputValue(),'auto');assert.deepEqual(await page.locator('#quality').selectOption('1'),['1']);console.log('Selected Balanced');await closeMap();await walk();assert.deepEqual(errors,[]);
 console.log('PASS unmodified /: walk, enter vehicle, accelerate, brake, stop, exit, camera, open map, Auto to Balanced, close map and walk.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
