import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {arrangeForestEdge} from '../dist/forest-edge-ecology.mjs';
import {surveyedCrownXY} from '../dist/forest-edge-traces.mjs';
import {planEastApron,lakeViewClear} from '../dist/east-pass-apron.mjs';
import {planEastApron as pinnedV61Apron} from './reference/east-apron-v61-plan.mjs';
import {roadX,terrain,HALF,WATER} from '../dist/world.mjs';
import {focusAxis} from '../dist/ground-grid.mjs';
import {roadGroundGrader} from '../dist/road.mjs';
import {triangleSurface} from '../dist/west-footing.mjs';
const n=256,ax=k=>Array.from({length:n+1},(_,i)=>focusAxis(i,n,HALF+120,k)),X=ax(-275),Z=ax(-85),grade=roadGroundGrader(X,Z),verts=new Float32Array(257*257*3);
for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)verts.set([X[i],grade(i,j,terrain(X[i],Z[j])),Z[j]],3*(j*257+i));
const ground=triangleSurface(verts,257),old=pinnedV61Apron(ground),next=planEastApron(ground),hash=v=>createHash('sha256').update(v).digest('hex');
const quant=(v,q)=>v.slice().sort((a,b)=>a-b)[Math.floor(v.length*q)];
const stemGap=all=>{const arr=all.filter(a=>a[5]>9);return quant(arr.map(t=>Math.min(...arr.filter(a=>t!==a).map(a=>Math.hypot(a[0]-t[0],a[2]-t[2])))),.5);};
const cells=all=>new Set(all.map(t=>Math.floor(t[0]/112)+':'+Math.floor(t[2]/112))).size;
test('pinned compact historical grove trace; image-free distribution',()=>{
 assert.equal(surveyedCrownXY.length,140);
 assert.equal(hash(readFileSync(new URL('../dist/forest-edge-traces.mjs',import.meta.url))),'536e3b2e22a052e395946bc14696c278f23f994977d8ab3bfc78f7e479456f77');
 for(let i=0;i<surveyedCrownXY.length;i+=2)for(let k=0;k<i;k+=2)assert.ok(Math.hypot(surveyedCrownXY[i]-surveyedCrownXY[k],surveyedCrownXY[i+1]-surveyedCrownXY[k+1])>=8);
});
test('same native-grid stem budget, closer overstory, taller dominants, three cohorts and no extra batches',()=>{
 assert.deepEqual(next.herbs,old.herbs);assert.deepEqual(next.meadowHistory,old.trees);assert.equal(next.fringe,old.fringe);
 const a=old.trees,b=next.trees;assert.equal(b.length,a.length);assert.equal(b.length,69);
 assert.ok(cells(b)<=cells(a));assert.ok(stemGap(b)<stemGap(a)*.85);
 assert.ok(quant(b.map(t=>t[5]),.9)>quant(a.map(t=>t[5]),.9)+3);
 assert.ok(b.filter(t=>t[5]<7).length>=16&&b.filter(t=>t[5]>=7&&t[5]<16).length>=16&&b.filter(t=>t[5]>=16).length>=16);
 for(const [x,y,z,w] of b){assert.ok(lakeViewClear(x,z,.30*w)&&y>WATER+3.9&&x-roadX(z)>24+w*.15);assert.ok(Math.abs(y-ground(x,z)+.025)<1e-8);}
});
test('failed arrangement cannot leak partial plant positions or obstacle claims; disabled path is the pinned predecessor',()=>{
 // The predecessor's raw floating-point rows differ across Node/V8 releases.
 // Pin the immutable source bytes instead, then require exact complete output
 // against that independent planner on this runtime (without any tolerance).
 assert.equal(hash(readFileSync(new URL('./reference/east-apron-v61-plan.mjs',import.meta.url))),'1085315a1db264fe519a09734a52514211d57948a9ffe2d54403c49b0b15e394');
 const flat=()=>79,flatExpected=pinnedV61Apron(flat);
 assert.equal(flatExpected.trees.length,69);assert.equal(flatExpected.herbs.length,1210);
 assert.deepEqual(planEastApron(flat,[],[],null),flatExpected);
 assert.deepEqual(planEastApron(ground,[],[],null),old);
 assert.equal(arrangeForestEdge(old.trees,()=>null),null);
 let claimed=0;const blocked=(rows,accept)=>{claimed=0;for(const r of rows)if(accept(null,r[2],r[3],r[5],r[4],r[6],r[0]))claimed++;return null;};
 assert.deepEqual(planEastApron(ground,[],[],blocked),old);assert.ok(claimed>0);
 // Also observe rollback where real preexisting roots and stones constrain
 // placement. The callback deliberately claims some valid positions first.
 const roots=[[roadX(640)+63,ground(roadX(640)+63,640),640,12,0,12,1]];
 const rocks=[[roadX(639)+35,ground(roadX(639)+35,639),639,3]];
 const reference=pinnedV61Apron(ground,roots,rocks);
 assert.deepEqual(planEastApron(ground,roots,rocks,null),reference);
 assert.deepEqual(planEastApron(ground,roots,rocks,blocked),reference);assert.ok(claimed>0);
 assert.deepEqual(planEastApron(ground),next);
});
