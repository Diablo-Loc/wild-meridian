import * as T from './vendor/three.module.min.js';
import {clamp,smooth} from './world.mjs';
const common=`
precision highp float;
uniform sampler2D scenery;
uniform float photoReady;
uniform float clock;
uniform vec3 sunDir;
uniform float day;
uniform float dusk;
float hs(vec2 p){return fract(sin(mod(dot(p,vec2(127.1,311.7)), 631.9))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float fb2(vec2 p){return .52*ns(p)+.26*ns(p*2.03+9.)+.135*ns(p*4.07)+.075*ns(p*8.12-3.);}
vec3 sky(vec3 d) {
 float h=max(d.y,0.),nearHor=exp(-h*4.2),towards=clamp(dot(d,sunDir),0.,1.);
 vec3 zen=mix(vec3(.012,.023,.064),vec3(.20,.44,.64),day);
 vec3 hor=mix(vec3(.105,.14,.225),mix(vec3(.77,.84,.84),vec3(.98,.70,.48),dusk*(.35+.65*towards)),day);
 vec3 col=mix(zen,hor,nearHor);
 vec2 p=d.xz/(.20+h)*vec2(1.4,2.8)+vec2(clock*.0016,0);
 float clouds=smoothstep(.50,.745,fb2(p*3.+fb2(p*1.3)*1.4))*smoothstep(-.01,.12,d.y);
 col=mix(col,mix(vec3(.10,.12,.18),mix(vec3(.89,.92,.93),vec3(.99,.81,.68),dusk),day),clouds*(.71-.27*h));
 col+=vec3(1.,.64,.32)*exp((towards-1.)*40.)*day*.42;
 col=mix(col,vec3(1.,.97,.82),smoothstep(.99950,.99988,towards)*day);
 if(photoReady>.5 && day>.02){float U=fract(.22+atan(d.x,-d.z)/6.2831853),V=.50+asin(clamp(d.y,-1.,1.))/3.14159265;vec3 ph=texture2D(scenery,vec2(U,V)).rgb;ph=mix(ph,ph*vec3(1.09,.95,.86)+vec3(.038,.018,.0),dusk*.63);col=mix(col,ph,day*.94*smoothstep(-.07,.00,d.y));}
 return col;
}
`;
const vert=`varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
export function addAtmo(scene){
 const u={clock:{value:0},sunDir:{value:new T.Vector3()},day:{value:1},dusk:{value:.5}};
 u.photoReady={value:0};u.scenery={value:new T.TextureLoader().load(new URL('./media/alps-horizon.webp',import.meta.url).href,()=>u.photoReady.value=1)};
 const sm=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:vert,fragmentShader:common+`
 varying vec3 wp; void main(){vec3 d=normalize(wp-cameraPosition),col=sky(d);
 if(day<.8 && d.y>0.){vec2 uv=vec2(atan(d.x,d.z),asin(d.y));float axis=dot(d,normalize(vec3(.47,-.50,.74)));
 float band=exp(-axis*axis*38.)*smoothstep(.01,.28,d.y);
 float dust=pow(fb2(uv*8.+vec2(75.,12.)),1.9);
 col+=vec3(.37,.31,.50)*band*dust*(1.-day);
 for(int i=0;i<2;i++){vec2 g=uv*(i==0?vec2(280.,190.):vec2(625.,425.));vec2 cell=floor(g);float a=hs(cell+float(i)*78.);
 vec2 q=fract(g)-vec2(.15+.7*hs(cell+2.3),.15+.7*hs(cell+56.));float star=exp(-dot(q,q)*(i==0?35.:50.));
 col+=mix(vec3(.69,.82,1.),vec3(1.,.84,.61),hs(cell+7.))*step(.932-.09*band,a)*star*(.24+.72*a)*(1.-day)*smoothstep(0.,.15,d.y);}
 vec3 moon=normalize(vec3(-.26,.4,-.89));float mv=dot(d,moon);col+=vec3(.62,.72,.93)*(smoothstep(.99979,.99994,mv)+.12*exp((mv-1.)*260.))*(1.-day);}
 gl_FragColor=vec4(col,1.);}`});
 const dome=new T.Mesh(new T.SphereGeometry(6200,40,22),sm);dome.renderOrder=-20;dome.frustumCulled=false;scene.add(dome);
 const lakeMat=new T.ShaderMaterial({uniforms:u,vertexShader:vert,depthWrite:true,fragmentShader:common+`varying vec3 wp;
 void main(){vec3 vd=normalize(cameraPosition-wp);float dx=wp.x*.12,dz=wp.z*.15,t=clock;
 float farFade=1.-smoothstep(240.,1500.,distance(wp,cameraPosition));
 float wave=sin(dx+.7*dz+t*1.13+sin(dz*.29))*.45+sin(.31*dx-1.8*dz+t*.73)*.24+sin(dx*.34+dz*.35+t*.46)*.40;
 vec3 n=normalize(vec3(.10*wave*farFade,1.,.07*(sin(dz+dx*.39+t)+wave)*farFade));vec3 r=reflect(-vd,n);
 float fre=pow(1.-clamp(vd.y,0.,1.),3.5);vec3 water=mix(vec3(.018,.067,.107),vec3(.09,.31,.32),day);
 vec3 ref=sky(r);float spec=pow(max(dot(r,sunDir),0.),215.)*.8; vec3 col=mix(water,ref,.15+.61*fre);
 col+=vec3(.013,.029,.031)*wave*day+vec3(1.,.78,.43)*spec*day;gl_FragColor=vec4(col,1.);}`});
 const water=new T.Mesh(new T.PlaneGeometry(5300,5300),lakeMat);water.rotation.x=-Math.PI/2;water.position.y=19;scene.add(water);
 const sun=new T.DirectionalLight(0xffe5bd,2),hemi=new T.HemisphereLight(0xcfe0ee,0x677048,2);scene.add(sun,hemi);
 let fogDay=new T.Color(),fogNight=new T.Color(0x29364d);
 return function(t,h,camera){let a=(h-6)*Math.PI/12,sy=Math.sin(a),day=smooth(-.15,.14,sy),dusk=(1-smooth(.00,.66,sy))*day;
 u.clock.value=t;u.day.value=day;u.dusk.value=dusk;u.sunDir.value.set(-Math.cos(a)*.82,sy,-.47).normalize();dome.position.copy(camera.position);
 sun.position.copy(u.sunDir.value).multiplyScalar(280);sun.intensity=.12+day*(1.60+.45*(1-dusk));sun.color.set(day>.5?0xfff1d8:0xabbded).lerp(new T.Color(0xffbf82),dusk*.56);
 hemi.intensity=.35+day*1.53;hemi.color.set(0x8aabc7);hemi.groundColor.set(0x566541);
 fogDay.set(0xa0b3b8).lerp(new T.Color(0xc1abaa),dusk*.49);scene.fog.color.copy(fogNight).lerp(fogDay,day);scene.fog.density=.000285+dusk*.000055;return day}
}
