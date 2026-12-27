// Pure walk stepping on exact surveyed triangles, with bounded substeps.
// No invented road curve, no vehicle or water navigation in this pilot.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const walkSettings=Object.freeze({walk:2.6,run:4.1,radius:.35,eye:1.68,maxSlope:.95,maxSubstep:.18,maxDt:.12});
export function createWalker(terrain,spawn,{blocked=()=>false,settings=walkSettings}={}){
 const state={x:spawn.x,z:spawn.z,y:terrain.sampleTerrain(spawn.x,spawn.z),speed:0,metres:0};
 if(state.y===null||!terrain.walkable(state.x,state.z,settings.radius)||blocked(state.x,state.z,settings.radius))throw Error('Unsafe surveyed spawn');
 const can=(x,z)=>{
  if(!terrain.walkable(x,z,settings.radius)||blocked(x,z,settings.radius))return null;
  const y=terrain.sampleTerrain(x,z),slope=terrain.slopeAt(x,z);if(y===null||slope===null||slope>settings.maxSlope)return null;
  const dist=Math.hypot(x-state.x,z-state.z);if(dist<1e-9||Math.abs(y-state.y)>dist*settings.maxSlope+.004)return null;return y;
 };
 function move(dx,dz){const y=can(state.x+dx,state.z+dz);if(y===null)return false;state.x+=dx;state.z+=dz;state.y=y;state.metres+=Math.hypot(dx,dz);return true;}
 function step({forward=0,strafe=0,yaw=0,run=false},dt){
  dt=clamp(Number.isFinite(dt)?dt:0,0,settings.maxDt);const len=Math.hypot(forward,strafe);if(!dt||len<1e-6||!Number.isFinite(yaw)){state.speed=0;return state;}
  const n=Math.max(1,len),v=run?settings.run:settings.walk,dx=(Math.sin(yaw)*forward+Math.cos(yaw)*strafe)/n*v*dt,dz=(-Math.cos(yaw)*forward+Math.sin(yaw)*strafe)/n*v*dt;
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/settings.maxSubstep)),sx=dx/count,sz=dz/count,before=state.metres;
  for(let i=0;i<count;i++){if(move(sx,sz))continue;if(Math.abs(sx)>1e-9)move(sx,0);if(Math.abs(sz)>1e-9)move(0,sz);}
  state.speed=(state.metres-before)/dt;return state;
 }
 function reset(p=spawn){if(!terrain.walkable(p.x,p.z,settings.radius)||blocked(p.x,p.z,settings.radius))return false;const y=terrain.sampleTerrain(p.x,p.z);if(y===null)return false;Object.assign(state,{x:p.x,z:p.z,y,speed:0,metres:0});return true;}
 return {state,step,reset};
}
