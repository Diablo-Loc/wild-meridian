import {createValleyAir} from './valley-air.mjs';
import * as T from './vendor/three.module.min.js'; import {HALF,WATER,START_Z,clamp,mix,smooth,noise,terrain,roadX,drive,canEnter,stops,spawn,times,lakeWalk} from './world.mjs';
import {addShoreFir} from './fir.mjs';
import {addAtmo} from './atmosphere.mjs';import {createLand,makeCar,makeHiker} from './landscape.mjs';import {low} from './low.mjs';
import {renderEvidence} from './qa.mjs';
import {followMist,basinMist} from './weather.mjs';
import {createAmbience} from './ambience.mjs';
import {visualCheck} from './visual-check.mjs';
import {westFootWeight} from './west-footing.mjs';
const $=s=>document.getElementById(s),world=$('world'),game=$('game'),dlg=$('journal'),p=spawn(),car={x:roadX(START_Z+3)+1,z:START_Z+3,yaw:.05},keys=new Set();let canvas=document.createElement('canvas');world.append(canvas);
let scene,render,cam,atmo,cmesh,hero,fallback,quality=1,daylight=1,freeYaw=p.yaw,pitch=.032,mode='walk',first=true,active=false,hour=6.3,swift=0,speed=0,footsteps=0,clock=0,last=0,dirty=true,timeIdx=0,noteUntil=0,nextHUD=0,nextFrame=0,cameraInit=true,visited=new Set([0]),quiet=false,stats=null;
let camera={x:p.x,y:terrain(p.x,p.z)+1.76,z:p.z};const point=new T.Vector3(),goal=new T.Vector3(),look=new T.Vector3();
let fixedView=visualCheck(location.search);
const qa=new URLSearchParams(location.search).get('qa')==='1';
let nextReport=0,mist=0,mistTarget=0;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const shoreSound=lakeWalk().at(-1),soundButton=$('ambienceToggle'),soundState=$('ambienceState');
const ambience=createAmbience({notify:state=>{
 soundButton.setAttribute('aria-pressed',String(['on','starting','paused'].includes(state)));
 soundButton.disabled=state==='unavailable';
 soundState.textContent={off:'Đang tắt',starting:'Đang kết nối âm thanh…',on:'Đang bật',paused:'Tạm dừng',retry:'Chưa phát được. Bấm để thử lại.',unavailable:'Trình duyệt không phát được âm thanh.'}[state];
}});
soundButton.onclick=()=>{const a=mode==='drive'?car:p;ambience.update(Math.hypot(a.x-shoreSound.x,a.z-shoreSound.z),speed,performance.now());ambience.toggle();};
function walkerGround(x,z){
 const base=terrain(x,z),weight=render&&stats?westFootWeight(x,z):0;
 const ground=weight?mix(base,stats.groundSurface(x,z)??base,weight):base;
 return render&&stats?.soilFooting?stats.soilFooting(x,z,ground):ground;
}
function reportFrame(ts,ground){
 const e=renderEvidence(render,stats?.fir?.readiness??'idle');
 const a=mode==='drive'?car:p;
 Object.assign(game.dataset,{
  qaDescentCanopy:stats?.descentCanopyState??"disabled",qaDescentCanopyCount:String(stats?.descentCanopyCount??0),qaDescentCanopyTriangles:String(stats?.descentCanopyTriangles??0),
  drawn:e.draw,fir:e.fir,qaFirs:String(stats?.fir?.visibleDetail??0),qaNeedles:stats?.needleState??'idle',qaSprigs:String(stats?.visibleSprigs??0),qaFirFill:String(stats?.fir?.visibleFill??0),qaMatureLitterCount:String(stats?.matureLitterCount??0),qaMatureLitterTriangles:String(stats?.matureLitterTriangles??0),qaMatureSoilState:stats?.matureSoilState??"disabled",qaPassMatureTrees:String(stats?.passMatureTrees??0),qaPassNewTrees:String(stats?.passNewTrees??0),qaPassHighestTree:String(stats?.passHighestTree??0),qaRealFirState:stats?.realFirState??"disabled",qaRealFirCount:String(stats?.realFirCount??0),qaRealFirTriangles:String(stats?.realFirTriangles??0),qaBoughs:stats?.boughState??'idle',qaBoughCount:String(stats?.visibleBoughs??0),qaPassGrove:String(stats?.passGroveCount??0),qaPassUnderstory:String(stats?.passUnderstoryCount??0),qaPassApron:String(stats?.passApronActive??false),qaPassApronCount:String(stats?.passApronCount??0),qaPassApronTriangles:String(stats?.passApronTriangles??0),qaWeatheredBoulders:String(stats?.weatheredBoulderCount??0),qaShoreFloor:String(stats?.shoreFloorActive??false),qaShorePebbles:String(stats?.shorePebbles??0),qaShorePebbleTriangles:String(stats?.shorePebbleTriangles??0),qaEastCount:String(stats?.eastCount??0),qaEastTriangles:String(stats?.eastTriangles??0),qaEastState:stats?.eastState??'disabled',qaEastLocal:String(stats?.eastLocal??0),qaWestPhotoFloor:String(stats?.westPhotoFloor??false),qaWestGrassNear:String(stats?.westGrassNear??0),qaWestGrassFar:String(stats?.westGrassFar??0),qaWestFerns:String(stats?.westFerns??0),qaWestShadeCandidates:String(stats?.westShadeCandidates??0),qaWestStandCount:String(stats?.westStandCount??0),qaWestStandState:stats?.westStandState??'disabled',qaWestStandLocal:String(stats?.westStandLocal??0),qaWestStandTriangles:String(stats?.westStandTriangles??0),qaPassBiomeTrees:String(stats?.passBiomeTrees??0),qaPassGrassNear:String(stats?.passGrassNear??0),qaPassGrassFar:String(stats?.passGrassFar??0),qaPassDenseBoughs:stats?.passDenseBoughs??'disabled',qaDrainageSections:String(stats?.drainageSections??0),qaDrainageTriangles:String(stats?.drainageTriangles??0),qaPavementFinish:String(stats?.pavementFinishActive??false),qaFringeTufts:String(stats?.fringeTuftCount??0),qaFringeState:stats?.fringeState??'disabled',qaFringeCount:String(stats?.fringeCount??0),qaDeadwoodCount:String(stats?.deadwoodCount??0),qaDeadwoodTriangles:String(stats?.deadwoodTriangles??0),qaLimestoneCount:String(stats?.limestoneCount??0),qaLimestoneLarge:String(stats?.limestoneLarge??0),qaRegrowthState:stats?.regrowthState??"disabled",qaRegrowthCount:String(stats?.regrowthCount??0),qaAlderState:stats?.alderState??"disabled",qaAlderCount:String(stats?.alderCount??0),qaMeadowDrifts:String(stats?.meadowDriftCount??0),qaRoadEdgeStones:String(stats?.roadEdgeStoneCount??0),qaRoadEdgeGrass:String(stats?.roadEdgeGrassCount??0),qaFarBoughs:stats?.farBoughState??'disabled',qaFarBoughCount:String(stats?.visibleFarBoughs??0),qaMidBoughs:stats?.midBoughState??'disabled',qaMidBoughCount:String(stats?.visibleMidBoughs??0),qaShoulderBlend:String(stats?.shoulderBlendActive??false),qaLayby:String(stats?.laybyActive??false),qaWoodlandShade:String(stats?.woodlandShadeUpdates??0),qaWoodlandShadeCount:String(stats?.woodlandShadeCount??0),qaWoodlandShadeOrigin:stats?.woodlandShadeOrigin?.join(',')??'',qaRoadFurniture:String(stats?.roadFurnitureActive??false),qaRoadDelineators:String(stats?.roadDelineatorCount??0),qaRoadSigns:String(stats?.roadSignCount??0),qaCarpetCount:String(stats?.meadowCarpetCount??0),qaCarpetUpdates:String(stats?.meadowCarpetUpdates??0),drawCalls:String(e.calls??0),drawTriangles:String(e.triangles??0),
  qaTillRegion:stats?.tillRegion??'off',qaTillTriangles:String(stats?.tillTriangles??0),qaMode:mode,qaPerspective:first?'first':'third',qaMist:mist.toFixed(2),qaX:a.x.toFixed(2),qaZ:a.z.toFixed(2),qaSpeed:speed.toFixed(2),
  qaGround:ground.toFixed(3),qaAnalytic:terrain(a.x,a.z).toFixed(3),
  qaFootY:render&&mode==='walk'?hero.position.y.toFixed(3):'',
  qaMeshY:render&&mode==='walk'&&westFootWeight(a.x,a.z)?stats.groundSurface(a.x,a.z).toFixed(3):'',
  qaCameraY:camera.y.toFixed(3),qaCameraBase:(mode==='walk'?walkerGround(camera.x,camera.z):terrain(camera.x,camera.z)).toFixed(3)
 });
 nextReport=ts+120;
}
function releaseView(){if(fixedView){fixedView=null;delete game.dataset.visualView}}
function message(s){$('status').textContent=s;$('status').classList.add('shown');noteUntil=performance.now()+3200}
function setup(){try{if(new URLSearchParams(location.search).get('renderer')==='relief')throw Error('relief selected');render=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});render.outputColorSpace=T.SRGBColorSpace;scene=new T.Scene();scene.fog=new T.FogExp2(0xa5b9bf,.0003);cam=new T.PerspectiveCamera(67,1,.12,10500);const valleyAir=createValleyAir();stats=createLand(scene);atmo=addAtmo(scene,(dir,mist,hour)=>{stats?.setCanopySun(dir,mist);valleyAir.update(dir,mist,hour)},stats.groundSurface);valleyAir.install(scene);stats.fir=addShoreFir(scene);cmesh=makeCar(scene);hero=makeHiker(scene);game.dataset.renderer='webgl';$('renderInfo').textContent='Three.js · Địa hình 3D · Thung lũng 4,6 × 4,6 km';canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();switchLow('GPU bị ngắt; đã chuyển sang địa hình nhẹ.')},{once:true})}catch(e){switchLow('')}}
function switchLow(msg){stats?.disposeWoodlandShade?.();render=null;if(fallback)return;let c=document.createElement('canvas');world.replaceChildren(c);canvas=c;fallback=low(c);game.dataset.renderer='canvas';$('renderInfo').textContent='Địa hình nhẹ (Canvas) · Chế độ dự phòng khi không có WebGL';if(msg)message(msg);dirty=true}
function size(){let w=innerWidth,h=innerHeight;if(render){render.setPixelRatio(Math.min(devicePixelRatio||1,quality,1.65));render.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}else{let k=Math.min(1,950/w,635/h);canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k))}dirty=false}
function begin(){if(active)return;active=true;$('intro').hidden=true;$('live').hidden=false;$('actions').hidden=false;$('touch').hidden=false;message('Đi vài bước hoặc nhấn E để lên xe.');nextHUD=0}
function swap(){releaseView();begin();if(mode==='drive'){if(Math.abs(speed)>2.0){message('Phanh bằng Space hoặc chờ xe dừng để xuống.');return}p.x=car.x-Math.cos(car.yaw)*1.9;p.z=car.z-Math.sin(car.yaw)*1.9;p.yaw=freeYaw=car.yaw;mode='walk';speed=0;message('Đã xuống xe.');}
 else if(canEnter(p,car)){mode='drive';freeYaw=car.yaw;speed=0;first=false;message('W tăng ga · A/D đánh lái · Space phanh · C vào buồng lái.');}else{message('Đến gần xe trong phạm vi 8 m. Bản đồ có thể đưa bạn về cùng xe.')}cameraInit=true;nextHUD=0}
function changeCam(){releaseView();begin();first=!first;freeYaw=mode==='drive'?car.yaw:p.yaw;pitch=first?.025:-.12;cameraInit=true;nextHUD=0;message(first?'Góc nhìn thứ nhất':'Góc nhìn thứ ba')}
function sky(i){releaseView();timeIdx=i;hour=times[i].hour;$('skySelect').value=String(i);nextHUD=0;message(times[i].name)}
function hideUI(){if(!active)begin();quiet=!quiet;game.classList.toggle('quiet',quiet);$('restore').hidden=!quiet}
function go(i){releaseView();begin();let s=spawn(i);Object.assign(p,s);car.x=roadX(s.z+3)+1;car.z=s.z+3;car.yaw=Math.atan((roadX(car.z-5)-roadX(car.z))/5);freeYaw=s.yaw;pitch=.03;mode='walk';first=true;speed=0;cameraInit=true;visited.add(i);dlg.close();nextHUD=0;message(stops[i].note)}
function map(){let cv=$('map'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;let X=x=>(x/(HALF*2)+.5)*W,Z=z=>(z/(HALF*2)+.5)*H;
 for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){let wx=(x/W-.5)*2*HALF,wz=(y/H-.5)*2*HALF,hh=terrain(wx,wz),n=Math.min(1,hh/315);ctx.fillStyle=hh<WATER?'#497a7c':Math.floor(hh/14)%2?'rgb('+[45+n*66,71+n*56,54+n*48].map(Math.round)+')':'rgb('+[49+n*71,75+n*59,56+n*52].map(Math.round)+')';ctx.fillRect(x,y,3,3)}
 ctx.beginPath();for(let z=-HALF;z<=HALF;z+=20){if(z===-HALF)ctx.moveTo(X(roadX(z)),Z(z));else ctx.lineTo(X(roadX(z)),Z(z))}ctx.strokeStyle='#e5c98f';ctx.lineWidth=2;ctx.stroke();
 for(let i=0;i<stops.length;i++){let s=stops[i],x=X(roadX(s.z)),y=Z(s.z);ctx.fillStyle='#efe5be';ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();ctx.font='12px system-ui';ctx.textBaseline='middle';ctx.fillText(s.name,x+9,y)}
 let t=mode==='drive'?car:p;ctx.strokeStyle='#fff';ctx.fillStyle='#d58562';ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(t.x),Z(t.z),5,0,7);ctx.fill();ctx.stroke()}
function menu(){if(dlg.open){dlg.close();return}keys.clear();map();dlg.showModal()}
for(let i=0;i<stops.length;i++){let b=document.createElement('button');b.textContent=stops[i].name;b.onclick=()=>go(i);$('stops').append(b)}
$('start').onclick=begin;$('vehicle').onclick=swap;$('camera').onclick=changeCam;$('light').onclick=()=>sky((timeIdx+1)%4);$('menuBtn').onclick=menu;$('close').onclick=()=>dlg.close();$('quiet').onclick=hideUI;$('restore').onclick=hideUI;$('skySelect').onchange=e=>sky(+e.target.value);$('weatherSelect').onchange=e=>{mistTarget=e.target.value==='mist'?1:0;};$('quality').onchange=e=>{quality=+e.target.value;dirty=true};dlg.onclick=e=>{if(e.target===dlg){let r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}};
const gestures={KeyE:swap,KeyC:changeCam,KeyT:()=>sky((timeIdx+1)%4),KeyM:menu,KeyH:hideUI};
addEventListener('keydown',e=>{if(dlg.open){if(e.code==='KeyM'&&!e.repeat)dlg.close();return}if(e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT'].includes(e.target.tagName))return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 if(gestures[e.code]){if(!e.repeat)gestures[e.code]();return}if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){releaseView();if(!active)begin()}keys.add(e.code)});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>{keys.clear();last=0;ambience.visibility(!document.hidden)});
let drag=null, idleLook=0;world.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};world.setPointerCapture(e.pointerId);world.style.cursor='grabbing'});world.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id||dlg.open)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(dx||dy)releaseView();freeYaw+=dx*.004;pitch=clamp(pitch-dy*.003,-.8,.9);if(mode==='walk')p.yaw=freeYaw;drag.x=e.clientX;drag.y=e.clientY;idleLook=clock+2});function clearDrag(){drag=null;world.style.cursor='grab'}world.addEventListener('pointerup',clearDrag);world.addEventListener('pointercancel',clearDrag);world.addEventListener('lostpointercapture',clearDrag);
for(const el of document.querySelectorAll('[data-key]')){el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);releaseView();keys.add(el.dataset.key)};el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>keys.delete(el.dataset.key)}
const k=(a,b)=>keys.has(a)||keys.has(b);function ok(x,z,boat){return Math.abs(x)<HALF-4&&Math.abs(z)<HALF-4&&terrain(x,z)>(boat?WATER+.2:WATER+.4)}
function update(dt){let fw=Number(k('KeyW','ArrowUp'))-Number(k('KeyS','ArrowDown')),turn=Number(k('KeyD','ArrowRight'))-Number(k('KeyA','ArrowLeft'));
 if(mode==='drive'){speed=drive(speed,fw,keys.has('Space'),dt,Math.abs(car.x-roadX(car.z))>6);let steer=turn*clamp(Math.abs(speed)/5,0,1)*Math.sign(speed)*(.95-clamp(Math.abs(speed)/55,0,.43))*dt;car.yaw+=steer;let xx=car.x+Math.sin(car.yaw)*speed*dt,zz=car.z-Math.cos(car.yaw)*speed*dt;if(ok(xx,zz,true)){car.x=xx;car.z=zz}else{speed*=Math.exp(-dt*12);if(Math.abs(speed)<.6)speed=0}
 if(!drag&&clock>idleLook&&Math.abs(speed)>.15){let diff=Math.atan2(Math.sin(car.yaw-freeYaw),Math.cos(car.yaw-freeYaw));freeYaw+=diff*(1-Math.exp(-dt*3.2))}
 }else{let yaw=p.yaw=freeYaw;if(k('ArrowLeft','ArrowRight')){freeYaw+=turn*dt*1.35;turn=0}let norm=Math.max(1,Math.hypot(fw,turn)),s=k('ShiftLeft','ShiftRight')?6.6:3.15;let dx=(Math.sin(yaw)*fw+Math.cos(yaw)*turn)*s*dt/norm,dz=(-Math.cos(yaw)*fw+Math.sin(yaw)*turn)*s*dt/norm;if(ok(p.x+dx,p.z,false))p.x+=dx;if(ok(p.x,p.z+dz,false))p.z+=dz;swift=Math.hypot(dx,dz)/Math.max(.001,dt);footsteps+=swift*dt*2.2}
}
function nearest(){let a=mode==='drive'?car:p,idx=0,best=Infinity;for(let i=0;i<stops.length;i++){let d=Math.hypot(a.x-roadX(stops[i].z),a.z-stops[i].z);if(d<best){idx=i;best=d}}if(best<45&&!visited.has(idx)){visited.add(idx);message('Điểm đến mới: '+stops[idx].name)}return [idx,best]}
function hud(){let [i,dist]=nearest(),loc=mode==='drive'?car:p,h=Math.floor(hour),min=Math.floor((hour-h)*60+.001);$('period').textContent=times[timeIdx].name;$('time').textContent=String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');let deg=((freeYaw*180/Math.PI%360)+360)%360;$('heading').textContent=['BẮC','ĐÔNG BẮC','ĐÔNG','ĐÔNG NAM','NAM','TÂY NAM','TÂY','TÂY BẮC'][Math.round(deg/45)%8]+' · '+String(Math.round(deg)%360).padStart(3,'0')+'°';$('kind').textContent=dist<90?stops[i].kind:'TRÊN ĐƯỜNG · GẦN';$('place').textContent=stops[i].name;$('mode').textContent=mode==='drive'?'Lái xe':'Đi bộ';$('height').textContent=Math.round(mode==='walk'?walkerGround(loc.x,loc.z):terrain(loc.x,loc.z))+' m';$('velocity').textContent=Math.round(3.6*(mode==='drive'?Math.abs(speed):swift))+' km/h';$('vehicle').lastElementChild.textContent=mode==='drive'?'Xuống xe':'Lên xe';$('vehicle').title=mode==='drive'?'Dừng xe trước khi xuống':'Cách xe '+Math.round(Math.hypot(p.x-car.x,p.z-car.z))+' m'}
function frame(ts){requestAnimationFrame(frame);if(document.hidden)return;let cap=quality<1?30:60;if(ts<nextFrame)return;nextFrame=ts+1000/cap-1.1;let dt=last?clamp((ts-last)/1000,0,.09):0;last=ts;if(!fixedView)clock+=dt;mist=followMist(mist,mistTarget,dt,reducedMotion.matches);
 if(dirty)size();if(active&&!dlg.open&&!fixedView){update(dt);hour=(hour+dt/165)%24;timeIdx=hour<5||hour>=19?3:hour<8?0:hour<16?1:2}else{swift=0}
 let a=mode==='drive'?car:p,ang=mode==='drive'?car.yaw:p.yaw,ground=mode==='walk'?walkerGround(a.x,a.z):terrain(a.x,a.z),fx=Math.sin(freeYaw),fz=-Math.cos(freeYaw);
 if(render){stats.updateWagonContact(car.x,car.z,car.yaw);let carGround=terrain(car.x,car.z);cmesh.position.set(car.x,carGround+.12,car.z);cmesh.rotation.set(0,-car.yaw,0);cmesh.rotateX(Math.atan2(terrain(car.x+Math.sin(car.yaw)*1.6,car.z-Math.cos(car.yaw)*1.6)-terrain(car.x-Math.sin(car.yaw)*1.6,car.z+Math.cos(car.yaw)*1.6),3.2));cmesh.visible=!(mode==='drive'&&first);
 hero.position.set(p.x,(mode==='walk'?ground:terrain(p.x,p.z))+.08,p.z);hero.rotation.y=-p.yaw;hero.visible=mode==='walk'&&!first;hero.userData.step(footsteps,Math.min(1,swift/3))}
 if(first){let k=mode==='drive'?.42:0;goal.set(a.x+Math.sin(ang)*k,ground+(mode==='drive'?1.84:1.76)+.045*Math.sin(footsteps)*Math.min(1,swift/2),a.z-Math.cos(ang)*k)}else{let back=mode==='drive'?8.2:4.7;goal.set(a.x-fx*back,ground+(mode==='drive'?3.7:2.8)-Math.sin(pitch)*back*.67,a.z-fz*back);goal.y=Math.max(goal.y,(mode==='walk'?walkerGround(goal.x,goal.z):terrain(goal.x,goal.z))+1.1)}
 let ff=cameraInit||first?1:1-Math.exp(-dt*9);camera.x=mix(camera.x,goal.x,ff);camera.y=mix(camera.y,goal.y,ff);camera.z=mix(camera.z,goal.z,ff);cameraInit=false;
 if(render&&mode==='walk'&&!first&&westFootWeight(camera.x,camera.z))camera.y=Math.max(camera.y,walkerGround(camera.x,camera.z)+1.1);
 let viewPitch=first?pitch:pitch-.16,fog=basinMist(mist,camera.y,smooth(-.15,.14,Math.sin((hour-6)*Math.PI/12)));if(render){cam.position.set(camera.x,camera.y,camera.z);look.set(camera.x+fx*Math.cos(viewPitch)*100,camera.y+Math.sin(viewPitch)*100,camera.z+fz*Math.cos(viewPitch)*100);cam.lookAt(look);daylight=atmo(clock,hour,cam,fog);stats.updateForest(camera.x,camera.z);stats.fir.update(camera.x,camera.z);render.render(scene,cam)}else fallback(clock,hour,camera,freeYaw,viewPitch,mode,first,car,p.x,p.z,fog);
 if(ambience.status()==='on'){const a=mode==='drive'?car:p;ambience.update(Math.hypot(a.x-shoreSound.x,a.z-shoreSound.z),speed,ts)}
 if(qa&&ts>nextReport)reportFrame(ts,ground);
 if(ts>nextHUD){hud();nextHUD=ts+160}if(ts>noteUntil)$('status').classList.remove('shown')}
setup();
if(fixedView){
 const {name,stop,time,x,z,yaw,pitch:cameraPitch,hour:fixedHour,clock:fixedClock}=fixedView;
 Object.assign(p,{x,z,yaw});
 const parked=spawn(stop);
 car.x=roadX(parked.z+3)+1;car.z=parked.z+3;
 car.yaw=Math.atan((roadX(car.z-5)-roadX(car.z))/5);
 freeYaw=yaw;pitch=cameraPitch;hour=fixedHour;clock=fixedClock;timeIdx=time;
 $('skySelect').value=String(time);visited.add(stop);
 game.dataset.visualView=name;begin();hideUI();
}
addEventListener('resize',()=>dirty=true);requestAnimationFrame(frame);

