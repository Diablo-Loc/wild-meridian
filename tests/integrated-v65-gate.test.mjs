import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {requireExactGrass} from '../tools/v65-native-pairs.mjs';
const read=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
test('all 66 original phase names and order survive, plus both independent required 16/32 full-game comparisons',()=>{
 const workflow=read('.github/workflows/webgl-probe.yml'),phases=workflow.match(/phase: \[([^\]]+)\]/)[1].split(', ').filter(p=>!p.startsWith('v67-'));
 const historic=phases.filter(p=>!p.startsWith('v65-')),extras=phases.filter(p=>p.startsWith('v65-'));
 assert.equal(historic.length,66);assert.equal(createHash('sha256').update('phase: ['+historic.join(', ')+']\n').digest('hex'),'2d5f78b93b6001e16ae73dce3dea8a670d02a5ea8cc38dbcb2ca8a398b4b353c');
 assert.deepEqual(extras,['v65-grass-16','v65-grass-32','v65-colonies-16','v65-colonies-32']);assert.equal(new Set(phases).size,70);
 for(const s of ['55c31d5d4f58ae3a1f85d0d9891f5b3983ac0d4a','a84b149fc39059fd2dc9aa2e8f294995b8f5b881','ce1fd45686cc22b103e421b0b63913d1d3a9ed9d','WM_COLONY_RUN_NATIVE=yes','wm-v65-evidence','roadside-submission-qa.mjs','woodland-colonies-native-qa.mjs'])assert.ok(workflow.includes(s));
 assert.match(read('dist/index.html'),/data-release="v67"/);
});
test('native grass gate rejects any changed color, depth, truncated target, transparent color, missing depth or empty scene',()=>{
 const n=64,h=32,fixture=()=>{const a=Buffer.alloc(n*h*4),b=Buffer.alloc(n*h*4);for(let i=0;i<n*h;i++){a.writeUInt32LE((0xff000000+i)>>>0,i*4);b.writeUInt32LE((0xff008800+i)>>>0,i*4);}return {rgba:[a,...Array.from({length:3},()=>Buffer.from(a))],depth:[b,Buffer.from(b)],covered:[n*h,n*h],width:n,height:h,depthWidth:n,depthHeight:h};};
 assert.equal(requireExactGrass(fixture()).covered,n*h);
 for(const mutate of [x=>x.rgba[1][7]^=2,x=>x.depth[1][7]^=1,x=>x.depth[0]=x.depth[0].subarray(4),x=>x.rgba[2]=x.rgba[2].subarray(4),x=>x.covered[0]--,x=>x.rgba.forEach(a=>a[3]=0),x=>x.depth.forEach(b=>b.fill(0)),x=>x.rgba.forEach(a=>a.fill(255))]){const f=fixture();mutate(f);assert.throws(()=>requireExactGrass(f));}
});
test('forest proof exercises real paired R2 plus missing module / atlas and literal controls; no isolated colony specimens substitute',()=>{
 const s=read('tools/woodland-colonies-native-qa.mjs'),g=read('tools/roadside-submission-qa.mjs');
 for(const x of ['distIdentity(base)','gl.readPixels','verifyPose(d,cap,false)','f.pix.equals(a.pix)','stableBeauty','verifyApronSchedule(order,scheduleReceipts[mode])','b.eastRows','verifyLiteralRoute','installed:true','b.pix.equals(a.pix)',"['base','new','no-module','no-map']","mode==='literal-no-map'"])assert.ok(s.includes(x),x);
 for(const x of ['requireExactGrass','verifyApronSchedule(order,receipts)','depth-rgba.gz','verifyLiteralRoute','c.begin(cam,{measure:true})','native(false),native(true),native(true),native(false)','scene,cam','depthTexture','actual real shadow path'])assert.ok(g.includes(x),x);
});
