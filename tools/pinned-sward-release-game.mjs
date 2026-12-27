// The historical sward fixture uses old landscape modules. Reuse its actual
// released V65-R3 entry module only for /release/game.mjs, where the older
// landscape API is required. All current game routes use their real source.
import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
export const releasedSwardGame=Object.freeze({commit:'0f04dd3b96d4855098128d7fbd4f46322cef2839',tree:'79ba0b7283278b1dc919d75b275878cfc2821c3d',dist:'69ccf9136183377da4946256350c9873da2b1bce',sourceBlob:'170100f8cc624b2d4ee7ae8bdecdc63c1db0682d',sourceSHA256:'c1cf26df4c49ab55c5c681b07e65bcea9c37ed84ea7bdf4aa5fd632b9a7af05b'});
export function isSwardReleaseGame(baseline,name){return baseline===true&&name==='game.mjs';}
let verified;
export function loadPinnedSwardReleaseGame(){
 if(verified)return Buffer.from(verified);
 const p=releasedSwardGame,git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
 assert.equal(git('rev-parse',p.commit+'^{tree}'),p.tree);assert.equal(git('rev-parse',p.commit+':dist'),p.dist);assert.equal(git('rev-parse',p.commit+':dist/game.mjs'),p.sourceBlob);
 const bytes=execFileSync('git',['show',p.commit+':dist/game.mjs']);assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sourceSHA256);
 verified=bytes;return Buffer.from(verified);
}
export function swardReleaseGameReceipt(path,status,served){
 assert.equal(path,'/release/game.mjs');return {path,status,...releasedSwardGame,servedSHA256:createHash('sha256').update(served).digest('hex')};
}
