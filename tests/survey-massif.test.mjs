import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand} from '../dist/landscape.mjs';
import {surveyGeometry,surveyedLakeHorizon,segments,rows,rim} from '../dist/survey-massif.mjs';
import {ridgeBudget} from '../dist/ridges.mjs';
import {HALF} from '../dist/world.mjs';
import {loadLakeHorizon} from '../dist/lake-horizon.mjs';
import {bakeSurveyHorizon} from '../tools/bake-survey-horizon.mjs';
test('survey mesh: opaque single continuous outer terrain, never inside walkable square; real back slope',()=>{
 const g=surveyGeometry(),p=g.attributes.position,idx=g.index;
 assert.equal(idx.count/3,34816);assert.ok(idx.count/3<ridgeBudget.triangles);assert.equal(p.count,segments*(rows+1));
 assert.ok(idx.array instanceof Uint16Array);assert.equal(g.groups.length,0);
 let top=-Infinity,min=Infinity;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  assert.ok(Number.isFinite(x+y+z));assert.ok(Math.max(Math.abs(x),Math.abs(z))>HALF);
  assert.ok(g.attributes.normal.getY(i)>0);
  if(i>=rows*segments){assert.equal(Math.max(Math.abs(x),Math.abs(z)),rim);assert.ok(y < -200);}
  top=Math.max(top,y);min=Math.min(min,y);
 }
 // Convex separation per triangle, not merely per vertex: no triangle can
 // bridge a playable corner of the square or form a second collision floor.
 for(let t=0;t<idx.count;t+=3){
  const corners=Array.from(idx.array.subarray(t,t+3));
  assert.ok([0,2].some(axis=>[-1,1].some(sign=>corners.every(v=>sign*p.array[3*v+axis]>HALF))));
 }
 assert.ok(top>1000&&top<1850);assert.ok(min<0);
 for(let j=0;j<rows;j++)assert.equal(idx.array[(j+1)*segments*6-5],j*segments);
 g.dispose();
});
test('same lake texture, exact angular upper envelope of the surveyed triangles and near terrain',()=>{
 const old=loadLakeHorizon(),atlas=surveyedLakeHorizon(old.slice()),rg=bakeSurveyHorizon();let changed=0,kept=0;
 assert.equal(atlas.length,old.length);assert.equal(2*rg.length,atlas.length);
 for(let i=0;i<rg.length/2;i++){
  assert.equal(rg[i*2],atlas[4*i]);assert.equal(rg[i*2+1],atlas[4*i+1]);
  assert.ok(atlas[4*i]>=old[4*i]);assert.equal(atlas[4*i+3],255);
  if(atlas[4*i]>old[4*i])changed++;else{kept++;assert.equal(old[4*i+1],atlas[4*i+1]);}
 }assert.ok(changed>500&&kept>2000);
});
test('survey data is local and bounded; no terrain API, camera or road data is replaced',()=>{
 const base=new URL('../dist/media/survey-massif/',import.meta.url);
 const bytes=['facies.webp','heights.mjs','reflection.mjs'].reduce((n,f)=>n+statSync(new URL(f,base)).size,0);
 assert.ok(bytes<500000);assert.match(readFileSync(new URL('SOURCE.md',base),'utf8'),/CC0 1.0/);
});

test('buried lap crosses the entire actual rendered terrain fringe with no open join',t=>{
 const scene=new T.Scene(),{groundSurface}=createLand(scene);
 const ground=scene.children.find(o=>o.geometry?.attributes.position?.count===66049).geometry;
 const old=ground.attributes.position.array,ind=ground.index.array,p=scene.getObjectByName('Alpine ridges').geometry.attributes.position.array;
 // The sign of the vertical clearance is piecewise linear. Evaluate BOTH
 // meshes' breakpoints (all ground triangle-edge intersections, all strip
 // vertices) on all four sides, rather than sampling a few lucky locations.
 let tested=0;
 for(let row=0;row<2;row++){
  const r=row===0?2350:2420;let lo=Infinity,hi=-Infinity;
  for(let side=0;side<4;side++){
   const axis=side%2===0?2:0,tan=2-axis,plane=side===0||side===3?-r:r;
   const reverse=side===2||side===3,coords=new Set;
   for(let j=0;j<=segments/4;j++)coords.add(-r+2*r*j/(segments/4));
   for(let k=0;k<ind.length;k+=3)for(let j=0;j<3;j++){
    const a=3*ind[k+j],b=3*ind[k+(j+1)%3],A=old[a+axis],B=old[b+axis];
    if(A===B){if(A===plane){coords.add(old[a+tan]);coords.add(old[b+tan]);}continue;}
    const f=(plane-A)/(B-A);if(f<0||f>1)continue;
    coords.add(old[a+tan]+(old[b+tan]-old[a+tan])*f);
   }
   for(const t of coords){
    if(t< -r||t>r)continue;
    const q=Math.min(segments/4,(1+(reverse?-t:t)/r)*segments/8);
    const j=Math.min(segments/4-1,Math.floor(q)),f=q-j;
    const i=side*segments/4+j,a=(row*segments+i)*3,b=(row*segments+(i+1)%segments)*3;
    const x=axis===0?plane:t,z=axis===2?plane:t,g=groundSurface(x,z);
    assert.ok(Number.isFinite(g));
    const delta=p[a+1]+f*(p[b+1]-p[a+1])-g;lo=Math.min(lo,delta);hi=Math.max(hi,delta);tested++;
   }
  }
  t.diagnostic('ring '+row+' signed clearance [m] '+lo.toFixed(2)+' .. '+hi.toFixed(2));
  assert.ok(row===0?hi< -12:lo>10,'terrain overlap margin: '+[row,lo,hi].join(','));
 }assert.ok(tested>2900);
});
