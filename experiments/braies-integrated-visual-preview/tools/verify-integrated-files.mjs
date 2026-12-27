import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),manifest=JSON.parse(readFileSync(join(root,'INTEGRATED-ASSETS.json'),'utf8'));
assert.equal(manifest.base.commit,'cd23c9a03011fa0a4c4805c1f27e0c1f5c800a6b');
let total=0;for(const [name,row]of Object.entries(manifest.files)){
 const b=readFileSync(join(root,name));assert.equal(b.length,row.bytes,name);assert.equal(createHash('sha256').update(b).digest('hex'),row.sha256,name);total+=b.length;
}
console.log(JSON.stringify({status:'EXACT_INTEGRATED_PILOT_FILES',base:manifest.base,modules:manifest.modules,verifiedFiles:Object.keys(manifest.files).length,bytes:total},null,2));
