import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visualCheck,visualChecks} from '../dist/visual-check.mjs';
import {HALF,WATER,terrain,roadX,lakeWalk} from '../dist/world.mjs';

test('review poses are fixed, dry and explicitly opt-in',()=>{
 assert.equal(visualCheck(''),null);
 assert.equal(visualCheck('?view=nope'),null);
 assert.equal(visualCheck('?view=__proto__'),null);
 for(const id of visualChecks){
  const pose=visualCheck('?view='+id);
  assert.deepEqual(pose,visualCheck('?x=199999&view='+id+'&time=0&pitch=0'));
  for(const key of ['x','z','yaw','pitch','hour','clock'])assert.ok(Number.isFinite(pose[key]));
  assert.ok(Math.abs(pose.x)<HALF&&Math.abs(pose.z)<HALF&&terrain(pose.x,pose.z)>WATER+.4);
  assert.equal(pose.clock,14);
 }
 const drive=visualCheck('?view=drive'),shore=visualCheck('?view=shore'),dusk=visualCheck('?view=dusk'),stars=visualCheck('?view=stars');
 assert.ok(Math.abs(drive.x-roadX(drive.z))<2);
 assert.ok(Math.abs(shore.x-lakeWalk().at(-1).x)<3);
 for(const key of ['x','z','yaw','pitch','clock'])assert.equal(shore[key],dusk[key]);
 assert.ok(dusk.hour>shore.hour&&stars.hour>dusk.hour&&stars.pitch>.3);
});

test('three bay review bearings share the same walk pose and dawn light',()=>{
 const poses=['bay-north','bay-east','bay-west'].map(id=>visualCheck('?view='+id));
 assert.deepEqual(poses.map(p=>Math.round(p.yaw*180/Math.PI)),[17,113,264]);
 for(const pose of poses)for(const key of ['x','z','pitch','hour','clock','time','stop'])assert.equal(pose[key],poses[0][key]);
 assert.equal(poses[0].stop,1);
 assert.ok(poses[0].hour>6&&poses[0].hour<6.5);
});
