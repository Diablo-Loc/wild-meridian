// v59's optional geological layer deliberately replaces the old radial hill.
// Strict historical rock counts need the same v58 surface, not a relaxed
// count or an altered tolerance. Reproduce our real missing-module path in
// a separate Node ESM graph; all prior released terrain remains underneath.
import{copyFile,mkdir,mkdtemp,readdir,rm,symlink}from'node:fs/promises';import{tmpdir}from'node:os';import{join,resolve}from'node:path';import{pathToFileURL}from'node:url';
export async function openV58Terrain(){
 const src=resolve('dist'),dir=await mkdtemp(join(tmpdir(),'wild-meridian-v58-fixture-'));
 for(const e of await readdir(src,{withFileTypes:true})){
  if(e.name==='massif-stone.mjs')continue;
  if(e.isDirectory())await symlink(resolve(src,e.name),join(dir,e.name),'dir');
  else if(e.name.endsWith('.mjs'))await copyFile(resolve(src,e.name),join(dir,e.name));
 }
 const get=n=>import(pathToFileURL(join(dir,n)).href);
 const [land,world,hw]=await Promise.all([get('landscape.mjs'),get('world.mjs'),get('headwall-survey.mjs')]);
 if(world.massifFaciesEnabled)throw Error('Historical optional module unexpectedly present');
 return {...land,...world,...hw,close:()=>rm(dir,{recursive:true,force:true})};
}
