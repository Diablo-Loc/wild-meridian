import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nightVehiclePhotometry,verifyNightVehiclePhotometry,verifyNightVehicleUniforms} from '../tools/night-vehicle-photometry.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('native night photometry accepts moderate reflected moon/sky and rejects stale dawn reflection',()=>{
 // A controlled CPU negative for the assertion itself, never native evidence.
 // Actual native artifacts are processed by the full WebGL test.
 const w=80,h=40,frame=()=>{const f=Buffer.alloc(w*h*4);for(let i=0;i<f.length;i+=4){f[i]=12;f[i+1]=14;f[i+2]=18;f[i+3]=255;}return f;};
 const backdrop=frame(),old=frame(),ok=frame(),stale=frame(),rim=frame();for(let y=10;y<37;y++)for(let x=30;x<70;x++){const i=4*(y*w+x);for(let k=0;k<3;k++){old[i+k]=31;ok[i+k]=33;stale[i+k]=92;rim[i+k]=31;}}
 for(let y=10;y<18;y++)for(let x=33;x<70;x++)for(let k=0;k<3;k++)rim[4*(y*w+x)+k]=100;
 const check=c=>verifyNightVehiclePhotometry(nightVehiclePhotometry(old,c,backdrop,backdrop));
 check(ok);check(old);assert.throws(()=>check(stale),/night SUV/);assert.throws(()=>check(rim),/night SUV/);
 assert.throws(()=>nightVehiclePhotometry(backdrop,backdrop,backdrop,backdrop),/visible vehicle/);
 assert.throws(()=>nightVehiclePhotometry(old,ok,backdrop,backdrop.subarray(4)),/matched RGBA/);
 // A bright car which was dark in the original still joins the silhouette.
 assert.throws(()=>verifyNightVehiclePhotometry(nightVehiclePhotometry(backdrop,stale,backdrop,backdrop)),/night SUV/);
});
test('native linked reflection uniforms must be set to real night, no stale initial day',()=>{
 for(const cap of [16,32]){
 const r=Array.from({length:3},()=>({linked:true,samplers:3,probe:[0,.09,0,0]}));verifyNightVehicleUniforms(r,cap);
 for(const mutate of [a=>a[1].probe[2]=1,a=>a[1].probe[3]=1,a=>a[1].linked=false,a=>a[1].samplers=cap+1,a=>a.pop()]){const q=structuredClone(r);mutate(q);assert.throws(()=>verifyNightVehicleUniforms(q,cap));}}
});
test('actual production frame updates car at current hour; V64 frozen capture calls the same live update before beauty',()=>{
 const prod=read('dist/game.mjs'),qa=read('tools/verge-ecotone-qa.mjs');
 assert.match(prod,/heroVehicle\?\.update\(\{[^}]*dt,hour,mist,[^}]*\}\)/);
 assert.match(qa,/heroVehicle\.update\(\{[^}]*dt:0,hour,mist,[^}]*\}\)/);
 assert.match(qa,/__wm64VehicleSync\(\);/);assert.match(qa,/verifyNightVehicleUniforms\(b.vehicleLight.rows,cap\)/);
 assert.match(qa,/verifyNightVehiclePhotometry\(report.nightVehicle\)/);
});
