// CPU/geometry witness only. Reconstruct the exact optional east 384m
// district partition from the original world author's real ordered rows.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand} from '../dist/landscape.mjs';
import {roadX,lakeWalk} from '../dist/world.mjs';
import {roadsideDistricts} from '../dist/east-pass-apron.mjs';
import {createRoadsideSubmission} from '../dist/roadside-submission.mjs';
const world=new T.Scene(),stats=createLand(world),original=world.getObjectByName('Roadside grass');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(67,16/9,.12,10500),m4=new T.Matrix4(),color=new T.Color();
const rows=Array.from({length:original.count},(_,i)=>{original.getMatrixAt(i,m4);return [m4.elements[12],m4.elements[13],m4.elements[14],i];});
for(const district of roadsideDistricts(rows)){
 const m=new T.InstancedMesh(original.geometry,original.material,district.length);m.name=original.name;
 district.forEach((row,i)=>{original.getMatrixAt(row[3],m4);m.setMatrixAt(i,m4);original.getColorAt(row[3],color);m.setColorAt(i,color);});m.computeBoundingSphere();scene.add(m);
}
assert.equal(rows.length,4639);assert.equal(scene.children.length,12);scene.updateMatrixWorld();
const hash=()=>{const h=createHash('sha256');for(const m of scene.children){h.update(Buffer.from(m.instanceMatrix.array.buffer));h.update(Buffer.from(m.instanceColor.array.buffer));h.update(String(m.count)+':'+Number(m.visible));}return h.digest('hex');};
const initial=hash(),ctl=createRoadsideSubmission(scene),triangles=original.geometry.attributes.position.count/3;
assert.equal(triangles,21);
const lake=lakeWalk()[0],poses=[['forest293',-609.1,635,293,-.23],['forest311',-609.1,635,311,-.10],['road003',roadX(635),635,3,.03],['east114',-606,635,114,.032],['ground249',-609.1,635,249,-.72],['lake',lake.x,lake.z,84,-.02]];
function pose(a,shift=0){const [,x,z,yaw,pitch]=a,y=stats.groundSurface(x,z)+1.76,angle=yaw*Math.PI/180+shift;cam.position.set(x,y,z);cam.lookAt(x+100*Math.sin(angle)*Math.cos(pitch),y+100*Math.sin(pitch),z-100*Math.cos(angle)*Math.cos(pitch));}
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];let result={},saved=0;
for(const a of poses){
 pose(a);const r=ctl.begin(cam,{measure:true});ctl.end();assert.equal(hash(),initial);assert.ok(r.baseDraws>=r.submittedDraws&&r.baseInstances>=r.submittedInstances);
 const samples=[];for(let i=0;i<1000;i++){pose(a,Math.sin(i*.007)*.3);const t=performance.now();ctl.begin(cam);ctl.end();samples.push((performance.now()-t)*1e3);}
 result[a[0]]={...r,baseTriangles:r.baseInstances*triangles,submittedTriangles:r.submittedInstances*triangles,savedTriangles:(r.baseInstances-r.submittedInstances)*triangles,cpuMicrosecondsMedian:median(samples),cpuMicrosecondsP95:[...samples].sort((x,y)=>x-y)[950]};saved+=result[a[0]].savedTriangles;
}
assert.equal(hash(),initial);assert.ok(saved>50000);console.log(JSON.stringify({method:'Three.js authored V64 grass matrices and exact 384m roadside district cells; CPU frustum submission prediction, no raster or hardware measurements; rotating-camera bounded code overhead',sourceInstances:rows.length,sourceDistricts:scene.children.length,exactSourceSHA256:initial,poses:result},null,2));
