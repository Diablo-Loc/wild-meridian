import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {replyHistoricalEastColony,verifyHistoricalEastColony,observeHistoricalEastColony} from '../tools/east-apron-v65-isolation.mjs';

test('real HTTP isolation can only deny the later western colony module in historical candidate routes',async()=>{
 const served=[],server=createServer(async(q,r)=>{
  const [,kind,...parts]=new URL(q.url,'http://localhost').pathname.split('/'),name=parts.join('/');
  if(replyHistoricalEastColony(r,kind,name,row=>served.push(row)))return;
  // All other real source/assets are served unchanged. Fixture path aliases
  // let us test the narrow selector without a WebGL session or the v55 archive.
  try{const data=await readFile(new URL('../dist/'+name,import.meta.url));r.writeHead(200);r.end(data);}
  catch{r.writeHead(404);r.end();}
 });
 try{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port,mod='woodland-colonies.mjs';
  for(const kind of ['candidate','module-fallback','scan-fallback','art-fallback','base','literal','new']){
   const isolated=['candidate','module-fallback','scan-fallback','art-fallback'].includes(kind);
   for(const name of [mod,'woodland-botany.mjs','living-flora.mjs','east-pass-apron.mjs','pass-apron.mjs','pass-ground-realism.mjs','game.mjs','media/woodland-botany/clumps.webp','media/woodland-colonies/beds-color.webp']){
    const response=await fetch(url+'/'+kind+'/'+name),data=Buffer.from(await response.arrayBuffer());
    if(isolated&&name===mod){assert.equal(response.status,404);assert.equal(response.headers.get('cache-control'),'no-store');}
    else{assert.equal(response.status,200);assert.ok(data.equals(await readFile(new URL('../dist/'+name,import.meta.url))),name+' bytes preserved');}
   }
  }
  assert.deepEqual(served,['candidate','module-fallback','scan-fallback','art-fallback'].map(kind=>({kind,name:mod,status:404})));
 }finally{await new Promise(r=>server.close(r));}
});

test('actual server/browser receipt must match, no success or missing/duplicate receipt accepted for pass candidate',()=>{
 const mod='woodland-colonies.mjs',row={kind:'candidate',name:mod,status:404};
 const page={on(type,cb){assert.equal(type,'response');this.cb=cb;}},observed=observeHistoricalEastColony(page,'candidate');
 page.cb({url:()=> 'http://localhost/candidate/woodland-botany.mjs',status:()=>200});
 page.cb({url:()=> 'http://localhost/candidate/woodland-colonies.mjs',status:()=>404});
 assert.deepEqual(verifyHistoricalEastColony('candidate',[row],observed),[row]);
 assert.throws(()=>verifyHistoricalEastColony('candidate',[],[]));
 assert.throws(()=>verifyHistoricalEastColony('candidate',[row],[]));
 const success={...row,status:200};assert.throws(()=>verifyHistoricalEastColony('candidate',[success],[success]));
 assert.throws(()=>verifyHistoricalEastColony('candidate',[row,row],[row,row]));
 for(const kind of ['base','art-fallback'])assert.deepEqual(verifyHistoricalEastColony(kind,[],[]),[]);
 assert.deepEqual(verifyHistoricalEastColony('candidate',[],[],{pass:false}),[]);
});

test('historical East pin and original West thresholds remain; healthy native V65 colony gate is not isolated',async()=>{
 const read=n=>readFile(new URL('../tools/'+n+'.mjs',import.meta.url),'utf8'),s=await read('east-apron-qa');
 assert.match(s,/pin='75a9dce1628632011f71120ec2fc29855d6b06ab'/);
 assert.match(s,/assert\.ok\(d\.ratio<\.04,'west unchanged/);
 assert.match(s,/assert\.ok\(d\.ratio<\.001&&d\.mean<\.5,'genuine module missing returns original scene'/);
 assert.match(s,/assert\.equal\(f\.state\.trees,69\);assert\.equal\(f\.state\.herbs,1230\)/);
 assert.match(s,/q\.depth\.missing===0&&q\.depth\.depthLeaks===0/);
 assert.match(s,/replyHistoricalEastColony\(r,kind,name/);
 for(const n of ['woodland-colonies-native-qa','roadside-submission-qa','integrated-v62-qa'])assert.doesNotMatch(await read(n),/replyHistoricalEastColony|east-apron-v65-isolation/);
});

test('forest-edge sibling extracts the same actual East hook and injects syntactically valid native game JS',async()=>{
 const {textureProfileProbe}=await import('../tools/settled-pass-flora.mjs');
 const {spawnSync}=await import('node:child_process');
 const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
 const src=await read('tools/east-apron-qa.mjs'),sibling=await read('tools/forest-edge-visual-qa.mjs');
 // Exact extraction used by the sibling native runner; its boundary and
 // compile contract are required, not an independently invented mock hook.
 assert.ok(sibling.includes("src.slice(src.indexOf('const hook=')+11,src.indexOf('\\nconst server=createServer'))"));
 const code=src.slice(src.indexOf('const hook=')+11,src.indexOf('\nconst server=createServer'));
 assert.ok(code.startsWith('`')&&code.endsWith('`;'));
 const hook=Function('textureProfileProbe','return '+code)(textureProfileProbe);
 assert.ok(hook.includes('window.__wmShot=')&&hook.includes('depthLeaks'));
 const poseStart=sibling.indexOf('const setPose=')+'const setPose='.length;
 const poseEnd=sibling.indexOf('`;',poseStart)+2;
 const setPose=Function('return '+sibling.slice(poseStart,poseEnd))();
 // Same textual edits as the sibling applies to the actual shipped game.
 const game=(await read('dist/game.mjs')).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){requestAnimationFrame(frame);if(window.wmEdgePause)return;').replace('render.render(scene,cam)','if(!window.wmEdgePrimed){render.render(scene,cam);window.wmEdgePrimed=true;}')+hook+setPose;
 const parsed=spawnSync(process.execPath,['--check','--input-type=module'],{input:game,encoding:'utf8'});assert.equal(parsed.status,0,parsed.stderr);
});
