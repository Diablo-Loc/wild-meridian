// Baseline may be an exported directory without .git; verify what we actually serve.
import {createHash} from 'node:crypto';import {readdir,readFile} from 'node:fs/promises';import {join} from 'node:path';
const digest=(type,bytes)=>createHash('sha1').update(type+' '+bytes.length+'\0').update(bytes).digest();
async function directory(dir){
 const es=await readdir(dir,{withFileTypes:true}),sortKey=e=>Buffer.from(e.name+(e.isDirectory()?'/':''));
 es.sort((a,b)=>Buffer.compare(sortKey(a),sortKey(b)));const chunks=[];
 for(const e of es){const f=join(dir,e.name);if(!e.isFile()&&!e.isDirectory())throw Error('Unexpected item in static baseline: '+e.name);
  const mode=e.isDirectory()?'40000':'100644',h=e.isDirectory()?await directory(f):digest('blob',await readFile(f));
  chunks.push(Buffer.from(mode+' '+e.name+'\0'),h);
 }
 return digest('tree',Buffer.concat(chunks));
}
export async function distIdentity(dir){return (await directory(dir)).toString('hex');}
