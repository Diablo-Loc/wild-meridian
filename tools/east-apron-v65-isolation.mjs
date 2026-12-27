// Only the original pinned V55 -> east-apron comparison excludes the later
// optional V65 western multi-root colony. Healthy V65 native gates must
// continue to load it, alongside the original eastern vegetation.
import assert from 'node:assert/strict';
const moduleName='woodland-colonies.mjs';
const currentPaths=new Set(['candidate','module-fallback','scan-fallback','art-fallback']);
export function replyHistoricalEastColony(res,kind,name,onFinish){
 if(!currentPaths.has(kind)||name!==moduleName)return false;
 res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
 res.once('finish',()=>onFinish({kind,name,status:res.statusCode}));
 res.end('Later western woodland colonies absent from the pinned East-only comparison.');
 return true;
}
// Verify the delivered HTTP response as observed by both the server and the
// real browser, not a synthetic status or a rewritten module. Pass poses with
// the established botanical pack require one import; art-fallback cannot
// import colonies because its earlier botanical pack is genuinely missing.
export function observeHistoricalEastColony(page,kind){
 const receipts=[];
 page.on('response',r=>{if(new URL(r.url()).pathname==='/'+kind+'/'+moduleName)receipts.push({kind,name:moduleName,status:r.status()});});
 return receipts;
}
export function verifyHistoricalEastColony(kind,served,observed,{pass=true}={}){
 assert.deepEqual(observed,served,'actual browser and server woodland-colony HTTP receipts agree');
 const one=[{kind,name:moduleName,status:404}],requires=pass&&currentPaths.has(kind)&&kind!=='art-fallback';
 if(requires)assert.deepEqual(served,one,'pass uses genuine later-colony module 404');
 else if(pass||kind==='base'||kind==='art-fallback')assert.deepEqual(served,[],'no later colony import without current botanical pack');
 else if(served.length)assert.deepEqual(served,one,'outer view optional colony import must genuinely fail');
 return observed;
}
