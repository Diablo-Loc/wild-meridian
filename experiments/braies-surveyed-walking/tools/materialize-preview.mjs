// Isolated preview preparation only. All source donors are exact pinned V67 bytes;
// all derived outputs must equal previously validated public-asset digests.
// No network, game mutation, hardcoded success, or unstated asset substitutions.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {dirname,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const pilot=fileURLToPath(new URL('../',import.meta.url));
const repo=resolve(pilot,'../..');
const m=JSON.parse(readFileSync(join(pilot,'expected-assets.json'),'utf8'));
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:64*1024*1024});
const rev=s=>git('rev-parse',s).toString().trim();
const sha=b=>createHash('sha256').update(b).digest('hex');
const match=(buf,record,label)=>{assert.equal(buf.byteLength,record.bytes,label+' bytes');assert.equal(sha(buf),record.sha256,label+' sha256');};
assert.equal(rev(m.parent+'^{tree}'),m.parentTree);
assert.equal(rev(m.parent+':dist'),m.parentDist);
const head=rev('HEAD');if(head!==m.parent)assert.equal(git('show','-s','--format=%P','HEAD').toString().trim(),m.parent,'experiment must be a single direct child of the exact V67 baseline');
git('diff','--exit-code',m.parent,'--','.github/workflows/ci.yml','.github/workflows/webgl-probe.yml','dist');
assert.equal(process.version,'v24.24.0','exact validated Node toolchain required');
function checkSource(){for(const [p,r] of Object.entries({...m.source,...m.validatedRuntimeSource}))match(readFileSync(join(pilot,p)),r,p);}
checkSource();
function verifyAssets(){
 const actual=[];
 function visit(dir){for(const entry of readdirSync(dir)){const p=join(dir,entry);if(statSync(p).isDirectory())visit(p);else actual.push(relative(pilot,p));}}
 for(const p of ['media','vendor'])visit(join(pilot,p));
 assert.deepEqual(actual.sort(),Object.keys(m.expectedRuntimeAssets).sort(),'no missing/extra materialized runtime assets');
 const receipts=[];for(const [p,r] of Object.entries(m.expectedRuntimeAssets)){match(readFileSync(join(pilot,p)),r,p);receipts.push({file:p,...r});}
 console.log(JSON.stringify({status:'EXACT_PUBLIC_PILOT_ASSETS',sourceCount:Object.keys(m.source).length,assetCount:receipts.length,bytes:receipts.reduce((a,r)=>a+r.bytes,0),parent:m.parent,parentTree:m.parentTree,parentDist:m.parentDist,head,assets:receipts},null,2));
}
switch(process.argv[2]){
case 'seed':{
 for(const [p,r] of Object.entries(m.copyInputs)){
  const b=git('show',m.parent+':'+r.donor);match(b,r,r.donor);const dst=join(pilot,p);mkdirSync(dirname(dst),{recursive:true});writeFileSync(dst,b);
 }
 for(const [p,h] of Object.entries(m.canopyDonorSHA256)){
  const donor='dist/'+p;assert.equal(sha(git('show',m.parent+':'+donor)),h,donor+' pinned object SHA');assert.equal(sha(readFileSync(join(repo,donor))),h,donor+' local source SHA');
 }
 const canopyDir=join(pilot,'media/canopy');mkdirSync(canopyDir,{recursive:true});
 execFileSync(process.execPath,[join(pilot,'tools/bake-canopy-assets.mjs'),join(repo,'dist'),canopyDir],{stdio:'inherit'});
 // Verify every canopy output except the independently generated placement file.
 for(const [p,r] of Object.entries(m.expectedRuntimeAssets))if(p.startsWith('media/canopy/')&&!p.endsWith('/placements.json'))match(readFileSync(join(pilot,p)),r,p);
 console.log('Exact V67 input copies and repacked BRC/atlas: PASS');break;
}
case 'verify':verifyAssets();break;
default:throw new Error('Usage: materialize-preview.mjs seed|verify');
}
