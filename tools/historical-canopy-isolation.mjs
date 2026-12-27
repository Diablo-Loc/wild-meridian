// The named older *pinned material/geometry comparisons* have a different
// causal contract than the new V66 native gate. Preserve those historical
// exact oracles with a genuine missing later module, never runtime options,
// pixel masks, synthetic screenshots or conditional thresholds. General
// gameplay, quality, roads, culling, sky and depth gates still load V66.
const fixtures=new Set(['v63-pinned','v64-verge-pinned','v65-colonies-pinned','old-growth-pinned','ground-geometry-pair','needle-pinned','terrain-material-pinned','botany-pinned','sky-v51-pinned','terrain-v54-identity']);
export function replyHistoricalCanopy(res,path,fixture,receipt=x=>console.log('Historical V66 HTTP receipt',JSON.stringify(x))){
 if(!fixtures.has(fixture))throw Error('Not a pinned historical canopy-isolation fixture: '+fixture);
 if(path!=='/canopy-transfer.mjs'&&path!=='canopy-transfer.mjs')return false;
 res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
 res.once('finish',()=>receipt({fixture,path,status:res.statusCode}));
 res.end('Optional later V66 diffuse transfer unavailable in this exact historical oracle.');return true;
}
