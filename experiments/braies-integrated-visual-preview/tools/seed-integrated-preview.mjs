// Copy only exact pinned baseline materialized files and original V67 donors.
// Existing base runtime is separately rebuilt/verified in a detached worktree.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),base=resolve(process.argv[2]),repo=resolve(process.argv[3]),sha=b=>createHash('sha256').update(b).digest('hex');
const contract=JSON.parse(readFileSync(join(root,'STAGING-CONTRACT.json'),'utf8')),expected=readFileSync(join(root,'INTEGRATED-ASSETS.json'));
assert.equal(sha(expected),contract.integratedManifestSHA256);assert.equal(process.version,'v24.24.0');
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:64*1024*1024});
assert.equal(git('rev-parse',contract.normalV67+':dist').toString().trim(),contract.normalDist);
const check=(b,r,n)=>{assert.equal(b.length,r.bytes,n);assert.equal(sha(b),r.sha256,n);};
for(const [n,r]of Object.entries(contract.staged))check(readFileSync(join(root,n)),r,n);
for(const [n,r]of Object.entries(contract.copyFromExactBase)){const b=readFileSync(join(base,r.source));check(b,r,n);mkdirSync(dirname(join(root,n)),{recursive:true});writeFileSync(join(root,n),b);}
for(const [n,r]of Object.entries(contract.copyFromPinnedV67)){const b=git('show',contract.normalV67+':'+r.source);check(b,r,n);mkdirSync(dirname(join(root,n)),{recursive:true});writeFileSync(join(root,n),b);}
console.log(JSON.stringify({status:'EXACT_INTEGRATED_SOURCE_SEED',baseReused:Object.keys(contract.copyFromExactBase).length,v67Donors:Object.keys(contract.copyFromPinnedV67).length,staged:Object.keys(contract.staged).length,pendingDerived:Object.keys(contract.generated).length},null,2));
