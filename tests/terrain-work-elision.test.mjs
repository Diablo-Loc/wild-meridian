// v61 f996cb3 numeric fixtures from the unconditionally evaluated escarpment
// kernels. Use tolerances for libc transcendental differences across platforms.
import test from 'node:test';
import assert from 'node:assert/strict';
import {terrain, roadHeight, roadX} from '../dist/world-core.mjs';

test('elevation agrees with v61 inside, outside and at overlapping/faded cliff supports', () => {
 const probes=[
  [1120,-420,69.88398030954257],[1430,-925,632.1132174693296],[1650,-90,476.4486755914326],
  [820,-1260,520.4175912785169],[-1340,-445,394.6403502455466],[-1470,890,447.86569001662076],
  [1020,-820,58.09478936298402],[1010,-1200,205.43376793472532],[1415,-1470,232.87178333085794],
  [1100,620,102.92053890761935],[-1055,-291,153.48702037482073],[-1150,920,203.38252185584096],
  [-945,-600.4,113.66281161634893],[-945.000001,-600.4,113.66281169569217],
  [-945.1,-600.4,113.67379043650416],[-1075,-39,59.22956262417004],[-1015,745.1,94.65566479913218],
  [-1460,2090,327.46023716108954],[-270,51,10.94946781191154],[-607,635,78.6377088553802],[0,0,7.811702435516207],
 ];
 for(const [x,z,h] of probes)assert.ok(Math.abs(terrain(x,z)-h)<1e-9,`legacy ground at ${x}, ${z}`);
});

test('smoothed driving heights and road-edge footing survive off-road work elision', () => {
 for(const [z,h] of [[-2500,193.12219691250652],[-1200,95.27893537639414],[-85,21.1],[635,78.6377088553802],[1800,256.9041035561943]]){
  assert.ok(Math.abs(roadHeight(z)-h)<1e-9);
  for(const offset of [-7,0,7])assert.equal(terrain(roadX(z)+offset,z),roadHeight(z));
 }
});
