// Only the pinned V57→old-growth historical fixture may use this filter.
// V64 independently measures these optional upgrades with actual full-game
// healthy and 404 native draws. They neither belong to nor test the old bole.
const modules=new Set(['verge-ecotone.mjs','vehicle-coachwork.mjs','layered-aerial.mjs']);
export function replyOldGrowthV64Module(res,name,onFinish){
 if(!modules.has(name))return false;
 res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
 res.once('finish',()=>onFinish?.(name,res.statusCode));
 res.end('Optional V64 improvement unavailable in the pinned old-growth fixture.');
 return true;
}
