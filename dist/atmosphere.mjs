import {canopySun} from './canopy-shade.mjs';
import * as T from './vendor/three.module.min.js';
import {fogDensity} from './weather.mjs';
import {dawnSkyFill} from './dawn-light.mjs';
import {WATER,smooth} from './world.mjs';
import {lakeFragment,lakeUniforms} from './lake.mjs';
export const skySource=`
precision highp float;
uniform float clock;
uniform vec3 sunDir;
uniform float day;
uniform float dusk;
uniform float mist;
float hs(vec2 p){return fract(sin(mod(dot(p,vec2(127.1,311.7)), 631.9))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float fb2(vec2 p){return .52*ns(p)+.26*ns(p*2.03+9.)+.135*ns(p*4.07)+.075*ns(p*8.12-3.);}
vec3 sky(vec3 d) {
 float h=max(d.y,0.),nearHor=exp(-h*4.2),towards=clamp(dot(d,sunDir),0.,1.);
 vec3 zen=mix(vec3(.012,.023,.064),vec3(.24,.43,.60),day);
 vec3 hor=mix(vec3(.105,.14,.225),mix(vec3(.70,.79,.83),vec3(.96,.72,.52),dusk*(.16+.84*towards*towards)),day);
 vec3 col=mix(zen,hor,nearHor);
 vec2 p=d.xz/(.20+h)*vec2(1.4,2.8)+vec2(clock*.0016,0);
 float clouds=smoothstep(.50,.745,fb2(p*3.+fb2(p*1.3)*1.4))*smoothstep(-.01,.12,d.y);
 col=mix(col,mix(vec3(.10,.12,.18),mix(vec3(.89,.92,.93),vec3(.99,.81,.68),dusk),day),clouds*(.71-.27*h));
 col+=vec3(1.,.64,.32)*exp((towards-1.)*40.)*day*.42;
 col=mix(col,vec3(1.,.97,.82),smoothstep(.99950,.99988,towards)*day);
 // Thin cirrus high above the actual terrain. World-direction coordinates
 // are continuous all the way around; geometry defines every ridge silhouette.
 vec2 high=(d.xz/(.24+h))*mat2(.90,-.43,.43,.90);
 float wisps=fb2(high*vec2(4.0,10.4)+vec2(clock*.0011,3.));
 float cirrus=smoothstep(.56,.76,wisps)*smoothstep(.065,.25,d.y);
 col=mix(col,mix(vec3(.50,.63,.78),vec3(.86,.86,.80),day),cirrus*(.10+.19*day));
 float cloudDepth=fb2(d.xz/(.31+h)*2.1+vec2(clock*.0009,0.));
 vec3 veil=mix(vec3(.112,.145,.195),mix(vec3(.64,.70,.72),vec3(.77,.81,.81),cloudDepth),day);
 col=mix(col,veil,mist*(.48+.44*nearHor));
 return col;
}
`;
const vert=`varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
export function addAtmo(scene,onSun=()=>{},drawnSurface){
 const u={clock:{value:0},sunDir:{value:new T.Vector3()},day:{value:1},dusk:{value:.5},mist:{value:0}};
 const sm=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:vert,fragmentShader:skySource+`
 varying vec3 wp; void main(){vec3 d=normalize(wp-cameraPosition),col=sky(d),base=col;
 if(day<.8 && d.y>0.){vec2 uv=vec2(atan(d.x,d.z),asin(d.y));float axis=dot(d,normalize(vec3(.47,-.50,.74)));
 float band=exp(-axis*axis*38.)*smoothstep(.01,.28,d.y);
 float dust=pow(fb2(uv*8.+vec2(75.,12.)),1.9);
 col+=vec3(.37,.31,.50)*band*dust*(1.-day);
 for(int i=0;i<2;i++){vec2 g=uv*(i==0?vec2(280.,190.):vec2(625.,425.));vec2 cell=floor(g);float a=hs(cell+float(i)*78.);
 vec2 q=fract(g)-vec2(.15+.7*hs(cell+2.3),.15+.7*hs(cell+56.));float star=exp(-dot(q,q)*(i==0?35.:50.));
 col+=mix(vec3(.69,.82,1.),vec3(1.,.84,.61),hs(cell+7.))*step(.932-.09*band,a)*star*(.24+.72*a)*(1.-day)*smoothstep(0.,.15,d.y);}
 vec3 moon=normalize(vec3(-.26,.4,-.89));float mv=dot(d,moon);col+=vec3(.62,.72,.93)*(smoothstep(.99979,.99994,mv)+.12*exp((mv-1.)*260.))*(1.-day);}
 if(day<.8)col=mix(col,base,mist*.64);
 gl_FragColor=vec4(col,1.);}`});
 const dome=new T.Mesh(new T.SphereGeometry(6200,40,22),sm);dome.renderOrder=-20;dome.frustumCulled=false;scene.add(dome);
 const lake=lakeUniforms(drawnSurface);
 const lakeMat=new T.ShaderMaterial({uniforms:{...u,...lake},vertexShader:vert,depthWrite:true,fragmentShader:lakeFragment(skySource)});
 const water=new T.Mesh(new T.PlaneGeometry(5300,5300),lakeMat);water.rotation.x=-Math.PI/2;water.position.y=WATER;scene.add(water);
 const sun=new T.DirectionalLight(0xffe5bd,2),hemi=new T.HemisphereLight(0xcfe0ee,0x677048,2);scene.add(sun,hemi);
 let photoUpdate=null,mineralUpdate=null;scene.userData.passSky='loading';
 if(scene.userData.nativeWebGL2&&typeof document!=='undefined'){
  scene.userData.lakeMineral='loading';
  import('./lake-shallows.mjs').then(({installLakeMinerals})=>installLakeMinerals(scene,lakeMat))
    .then(update=>{mineralUpdate=update;}).catch(()=>{scene.userData.lakeMineral='fallback';});
 }
 import('./pass-skylight.mjs').then(({installPassSky})=>installPassSky(scene,[sm,lakeMat],skySource))
 .then(update=>{photoUpdate=update;}).catch(()=>{scene.userData.passSky='fallback';});
 let fogDay=new T.Color(),fogNight=new T.Color(0x29364d),fogCloud=new T.Color(),cloudDay=new T.Color(0xaebfc3),cloudNight=new T.Color(0x435065),warm=new T.Color(0xffbf82), reflectedDawn=new T.Color(0x77816c);
 return function(t,h,camera,mist=0){let a=(h-6)*Math.PI/12,sy=Math.sin(a),day=smooth(-.15,.14,sy),dusk=(1-smooth(.00,.66,sy))*day;
 u.clock.value=t;u.day.value=day;u.mist.value=mist;u.dusk.value=dusk;u.sunDir.value.fromArray(canopySun(h));onSun(u.sunDir.value,mist,h);dome.position.copy(camera.position);
 sun.position.copy(u.sunDir.value).multiplyScalar(280);sun.intensity=.12+day*(1.60+.45*(1-dusk))*(1-.57*mist);sun.color.set(day>.5?0xfff1d8:0xabbded).lerp(warm,dusk*.56*(1-mist*.55));
 const dawnFill=dawnSkyFill(sy,Math.cos(a),mist);
 hemi.intensity=.35+day*(1.53+.16*mist)+dawnFill;hemi.color.set(0x8aabc7);hemi.groundColor.set(0x566541).lerp(reflectedDawn,dawnFill*.5);
 fogDay.set(0xa0b3b8).lerp(new T.Color(0xc1abaa),dusk*.49);fogCloud.copy(cloudNight).lerp(cloudDay,day);scene.fog.color.copy(fogNight).lerp(fogDay,day).lerp(fogCloud,mist*.8);scene.fog.density=fogDensity(dusk,mist);if(photoUpdate)photoUpdate({t,sy,dir:u.sunDir.value,mist,sun,hemi});mineralUpdate?.({sun,hemi,dir:u.sunDir.value,active:day>.30});lake.lakeHaze.value.copy(scene.fog.color).convertLinearToSRGB();lake.lakeHazeDensity.value=scene.fog.density;return day}
}
