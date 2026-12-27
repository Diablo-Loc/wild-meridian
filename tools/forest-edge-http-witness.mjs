import assert from 'node:assert/strict';

// One fresh page/context per episode. Record the status that the real HTTP
// server finishes sending, rather than a browser interception response event.
export function forestEdgeHttpEpisode(mode){
 assert.ok(mode==='base'||mode==='new','unknown R3 HTTP episode');
 const responses=[];
 return {
  async respond(path,res,readHealthy){
   if(path!=='/forest-edge-ecology.mjs')return false;
   let status=404,body='Optional forest edge module not available';
   if(mode==='new'){
    try{body=await readHealthy();status=200;}catch(e){if(e.code!=='ENOENT')throw e;}
   }
   res.writeHead(status,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
   res.end(body,()=>{responses.push(res.statusCode);});
   return true;
  },
  assertResult(){
   assert.deepEqual(responses,[mode==='base'?404:200],'one genuine R3 module HTTP result');
  }
 };
}
