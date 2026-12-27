import assert from 'node:assert/strict';
import {textureProfileProbe} from './settled-pass-flora.mjs';
const freeze='function frame(ts){requestAnimationFrame(frame);',a='stats.updateWagonContact(car.x,car.z,car.yaw);',z='const cockpit=mode===',eligible='heroVehicle?.ready&&qualityControl?.state.profile===1';
export function instrument(src,mode){
 const i=src.indexOf(a),j=src.indexOf(z,i);assert.ok(i>0&&j>i&&src.includes(freeze));
 let place=src.slice(i,j);
 if(mode!=='base'){assert.equal(place.split(eligible).length,2);place=place.replace(eligible,'compareNext&&('+eligible+')');}
 return src.replace(freeze,freeze+'if(window.__wmSeatHold)return;')+textureProfileProbe+`
window.__wmSeatReady=()=>({webgl:render?.capabilities.isWebGL2&&game.dataset.drawn==='webgl',car:heroVehicle?.state,coat:heroVehicle?.coachwork,phase:stats?.swardState,woodland:stats?.woodlandShadeUpdates??0,shoulder:stats?.shoulderBlendActive,scale:qualityControl?.state.profile,auto:autoQuality,transfer:stats?.transferState,terrain:stats?.terrainDiagnostics(),sky:scene?.userData.passSky,release:document.documentElement.dataset.release});
// Read only. The initial FIXED daylight pose must let the real woodland
// worker finish. This witness reports each production prerequisite even if
// the readiness predicate times out before the candidate is ever loaded.
window.__wmSeatReadiness=()=>{const peek=fn=>{try{return fn();}catch(error){return {readError:String(error)};}};return {state:peek(()=>window.__wmSeatReady()),hour,view:game.dataset.visualView,car:{...car},position:{...p},physical:window.__wmSeatPhysical,woodland:peek(()=>window.__wmShadeWitness?.()??null),texture:peek(()=>window.__wmTextureProfile?.()??null),canvas:[canvas.width,canvas.height],dataset:{...game.dataset}};};
function wmSeatPrepare(hourAt,view){
 if(!render.capabilities.isWebGL2||!heroVehicle?.ready)throw Error('No native licensed SUV');window.__wmSeatHold=true;
 const road=scene.getObjectByName('Mountain road / worn asphalt and gravel'),gl=render.getContext(),level=qualityControl.state.profile,cc=Math.cos(car.yaw),ss=Math.sin(car.yaw),h=terrain(car.x,car.z);
 const point=(x,y,z)=>new T.Vector3(car.x+cc*x-ss*z,h+y,car.z+ss*x+cc*z);
 const lateral=view==='oblique'?-3.1:5.1,along=view==='oblique'?-5.7:.9;
 cam.position.copy(point(lateral,1.72,along));cam.lookAt(point(0,.84,0));cam.near=.12;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 heroVehicle.update({x:car.x,z:car.z,speed:0,turn:0,dt:0,distance:5,cockpit:false,chase:false,hour:hourAt,mist:0});cmesh.visible=true;
 atmo(14,hourAt,cam,0);stats.updateForest(cam.position.x,cam.position.z);stats.updateLivingFlora?.(cam.position.x,cam.position.z,0,0);stats.fir.update(cam.position.x,cam.position.z);
 qualityControl.update(cam.position.x,cam.position.y,cam.position.z,performance.now()/1000);
 hour=hourAt;camera.x=cam.position.x;camera.y=cam.position.y;camera.z=cam.position.z;mist=0;
 return {road,gl,level,point};
}
window.__wmSeatPrepare=(hourAt,view)=>{wmSeatPrepare(hourAt,view);};
window.__wmSeatShot=(hourAt,view)=>{
 const {road,gl,level,point}=wmSeatPrepare(hourAt,view);
 const place=(compareNext)=>{${place}cmesh.updateMatrixWorld(true);};
 const source=road.material,tyres=['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR'];
 const capture=(next)=>{
  place(next);roadsideSubmission??=roadsideSubmissionModule?.createRoadsideSubmission(scene);
  try{roadsideSubmission?.begin(cam);stats.terrainBefore?.(cam);render.render(scene,cam);}finally{roadsideSubmission?.end();stats.terrainAfter?.();}gl.finish();
  const width=canvas.width,height=canvas.height,rgba=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  const p=render.properties.get(road.material).currentProgram?.program;if(!p||!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('road did not link');
  const types=new Set([0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7]);let units=0;const samplerNames=[];
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);if(types.has(u.type)){units+=u.size;samplerNames.push(u.name);}}
  const u=gl.getUniformLocation(p,'wmTyreSeatWeight'),active=cmesh.children.find(o=>o.visible&&o.name==='Licensed SUV near');if(!active)throw Error('unloaded real mesh');
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0)),v=new T.Vector3(),wheels=[];
  for(const name of tyres){const n=active.getObjectByName(name);n.localToWorld(v.set(0,-.39,0));ray.ray.origin.copy(v).y+=2;const hit=ray.intersectObject(road,false)[0];if(!hit)throw Error('no actual asphalt triangle');wheels.push({name,gap:v.y-hit.point.y,matrix:n.matrixWorld.elements.slice(),pivot:n.matrix.elements.slice()});}
  return {rgba,png:canvas.toDataURL('image/png'),meta:{width,height,cap:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),units,samplerNames,weight:u===null?null:gl.getUniform(p,u),originalSurface:source===road.material,draws:render.info.render.calls,tris:render.info.render.triangles,carTris:heroVehicle.triangles,carDraws:heroVehicle.draws,eye:cam.position.toArray(),wheels,level,shadow:qualityControl.state.shadow,transfer:stats?.transferState,glError:gl.getError()}};
 };
 capture(false);const b=capture(false);capture(true);const n=capture(true),r=capture(true);capture(false);const rr=capture(false);
 let difference=0,changed=0,repeat=0,outside=0,opaque=true;
 // Project a conservative physical bounding box covering the guard in the original road shader and the vehicle. No image-derived crop.
 const w=b.meta.width,hg=b.meta.height,xs=[],ys=[];for(const x of [-3.15,3.15])for(const z of [-3.15,3.15])for(const y of [-.5,2.15]){const p=point(x,y,z).project(cam);xs.push((p.x*.5+.5)*w);ys.push((p.y*.5+.5)*hg);}
 const l=Math.min(...xs)-2,t=Math.min(...ys)-2,ri=Math.max(...xs)+2,bo=Math.max(...ys)+2;
 for(let i=0;i<b.rgba.length;i+=4){let d=0;
  for(let c=0;c<3;c++){d=Math.max(d,Math.abs(n.rgba[i+c]-b.rgba[i+c]));if(n.rgba[i+c]!==r.rgba[i+c]||b.rgba[i+c]!==rr.rgba[i+c])repeat++;}
  if(d){difference++;const x=(i>>2)%w,y=Math.floor((i>>2)/w);if(x<l||x>ri||y<t||y>bo)outside++;}if(d>7)changed++;if(b.rgba[i+3]!==255||n.rgba[i+3]!==255)opaque=false;
 }
 // Independent V65-R2 vs real 404: compare the very same physical road pixels.
 // Hide only the car so its own shadow is visible; all scene materials, normal
 // lighting, original road program, uniforms and terrain remain in the game.
 const groundReceipt=[];if(level===1){
  const prior=cmesh.visible;cmesh.visible=false;try{
   const roadOnly=capture(false),ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0));
   for(const x of [-1.43,-.932,-.74,-.43,0,.43,.74,.932,1.43])for(const z of [-2.1,-1.282,-.9,0,.9,1.309,2.1]){
    const world=point(x,2,z);ray.ray.origin.copy(world);const hit=ray.intersectObject(road,false)[0];if(!hit)throw Error('no fallback road probe');
    const v=hit.point.clone().project(cam),X=Math.floor((v.x*.5+.5)*w),Y=Math.floor((v.y*.5+.5)*hg);
    if(X<0||X>=w||Y<0||Y>=hg)throw Error('fallback road probe offscreen');groundReceipt.push(...roadOnly.rgba.slice(4*(X+w*Y),4*(X+w*Y)+4));
   }
  }finally{cmesh.visible=prior;capture(false);}
 }
 const raw64=a=>{let q='';for(let i=0;i<a.length;i+=16384)q+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(q);};
 return {before:b.png,after:n.png,beforeRGBA:raw64(b.rgba),afterRGBA:raw64(n.rgba),original:b.meta,next:n.meta,repeat,difference,changed,outside,opaque,groundReceipt};
};`;
}
