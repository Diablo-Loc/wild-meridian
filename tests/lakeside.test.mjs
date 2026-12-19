import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAKE_WALK_Z,WATER,lakeWalk,roadX,roadHeight,terrain} from '../dist/world.mjs';

test('a continuous dry footpath descends from the road to the shore',()=>{
 const points=lakeWalk(), start=points[0], end=points.at(-1);
 assert.ok(Math.abs(start.x-roadX(LAKE_WALK_Z))<=7);
 assert.ok(end.x-start.x>12 && end.x-start.x<90);
 assert.ok(end.y>WATER+.4 && end.y<WATER+1.8);
 for(let i=1;i<points.length;i++){
  assert.ok(points[i].x>points[i-1].x && points[i].y>WATER+.4);
  assert.ok(Math.abs(points[i].y-points[i-1].y)/Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z)<.2);
 }
 assert.ok(roadHeight(635)>roadHeight(LAKE_WALK_Z)+35);
 assert.ok(terrain(1120,-420)>WATER+400);
});

test('all nine local material maps are bounded WebPs from recorded CC0 sources',()=>{
 const p=JSON.parse(readFileSync(new URL('../dist/media/materials/provenance.json',import.meta.url),'utf8'));
 assert.equal(p.license,'CC0-1.0'); assert.equal(p.files.length,9);
 for(const f of p.files){
  assert.match(f.file,/^dist\/media\/materials\/[a-z0-9_-]+\.webp$/);
  assert.match(f.source,/^https:\/\/dl\.polyhaven\.org\//);
  const b=readFileSync(new URL('../'+f.file,import.meta.url));
  assert.equal(b.subarray(0,4).toString(),'RIFF'); assert.equal(b.subarray(8,12).toString(),'WEBP');
  assert.equal(b.length,f.bytes);
  assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);
 }
 assert.ok(p.files.reduce((a,x)=>a+x.bytes,0)<2_000_000);
});
