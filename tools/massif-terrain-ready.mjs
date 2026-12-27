// Runs in the actual live page via waitForFunction. The diagnostics come
// from terrainCompatibility.before/after in the real rendering loop; no
// manufactured program, forced state, synthetic material, or hidden draw.
export function massifNativeTerrainReady(cap){
 const t=globalThis.wmMeta?.()?.terrain,full=cap===32;
 if(!t||t.api!=='WebGL2'||t.fragmentUnits!==cap||t.mode!==(full?'full':'compatible')||t.scan!==(full?'full':'ready'))return false;
 const groups=[full?'natural:forest_ground_04':'Terrain / compatible real scans','Road'];
 return groups.every(name=>{const p=t.groups?.[name];return !!(p?.linked&&p.within&&p.samplers>0&&p.samplers<=cap);});
}
