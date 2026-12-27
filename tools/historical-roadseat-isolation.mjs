// Only exact, named historical comparisons may isolate the later optional
// road-seat feature with a genuine HTTP 404. Literal gameplay, shader safety,
// controls and the current V67 gate always use the production import.
const fixtures=new Set(['v63-pinned','v64-verge-pinned','v65-colonies-pinned','old-growth-pinned','ground-geometry-pair','needle-pinned','terrain-material-pinned','botany-pinned','sky-v51-pinned','terrain-v54-identity','headwall-v50-exact']);
export function replyHistoricalRoadSeat(res,path,fixture,receipt=x=>console.log('Historical V67 HTTP receipt',JSON.stringify(x))){
 if(!fixtures.has(fixture))throw Error('Not a pinned historical tyre-seat fixture: '+fixture);
 if(path!=='/road-tyre-seat.mjs'&&path!=='road-tyre-seat.mjs')return false;
 res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
 res.once('finish',()=>receipt({fixture,path,status:res.statusCode}));
 res.end('Optional later road tyre contact unavailable in exact historical oracle.');return true;
}
