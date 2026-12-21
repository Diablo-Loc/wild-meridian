// Offline only: bake the deterministic terrain skyline without empty B/opaque A channels.
import {readFile,writeFile} from 'node:fs/promises';
import {makeLakeHorizon} from '../dist/lake-horizon.mjs';

const source=new URL('../dist/lake-horizon.mjs',import.meta.url);
const rgba=makeLakeHorizon(), rg=Buffer.alloc(rgba.length/2);
for(let i=0;i<rgba.length;i+=4){
 rg[i/2]=rgba[i];rg[i/2+1]=rgba[i+1];
}
const lines=rg.toString('base64').match(/.{1,100}/g);
const markers=/( \/\/ BAKE:BEGIN\n)[\s\S]*?(\n \/\/ BAKE:END)/g;
const original=await readFile(source,'utf8');
if([...original.matchAll(markers)].length!==1)throw new Error('Expected exactly one skyline bake marker pair');
const next=original.replace(markers,(_,start,end)=>start+lines.map(s=>' '+JSON.stringify(s)).join(' +\n')+end);
if(next!==original)await writeFile(source,next);
console.log('Lake skyline:',rg.length,'packed bytes',next===original?'(already current)':'(updated)');
