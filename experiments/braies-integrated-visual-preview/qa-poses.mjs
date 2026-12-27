// Deterministic source-ground/trunk witness planning. All proposed positions
// must pass the exact same walkable mask and collision used by the player.
const heading=(x,z,u,v)=>Math.atan2(u-x,-(v-z));
function nearestBoundary(data,x,z){let best={d:Infinity,x:0,z:0};for(const r of data.survey.lakeRings)for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [a,b]=r[j],[u,v]=r[i],dx=u-a,dz=v-b,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/l)):0,U=a+t*dx,V=b+t*dz,d=Math.hypot(x-U,z-V);if(d<best.d)best={d,x:U,z:V};}return best;}
export function planPilotWitnesses(data,blocked,trees,spawn){
 const safe=(x,z)=>data.walkable(x,z,.35)&&!blocked(x,z,.35)&&data.slopeAt(x,z)<.86;
 const pos=(x,z,yaw,pitch=0)=>({x,z,yaw,pitch});
 const candidates=[];for(let z=-95;z<=95;z+=2.5)for(let x=-95;x<=95;x+=2.5)if(safe(x,z))candidates.push({x,z,y:data.sampleTerrain(x,z),slope:data.slopeAt(x,z)});
 const views=[{name:'spawn-forest',...pos(spawn.x,spawn.z,Math.PI*.5,-.045)}];
 let treeView=null;treeLoop:for(const t of [...trees].sort((a,b)=>Math.hypot(a.x-spawn.x,a.z-spawn.z)-Math.hypot(b.x-spawn.x,b.z-spawn.z)))for(let i=0;i<12;i++){
  const a=i*Math.PI/6,x=t.x+Math.sin(a)*5.2,z=t.z-Math.cos(a)*5.2;if(!safe(x,z))continue;treeView={name:'real-trunk-and-ground',...pos(x,z,heading(x,z,t.x,t.z),-.12)};break treeLoop;
  }if(treeView)views.push(treeView);
 const shore=candidates.filter(p=>{const d=data.distanceToLake(p.x,p.z);return d>=8&&d<20;}).sort((a,b)=>Math.hypot(a.x-spawn.x,a.z-spawn.z)-Math.hypot(b.x-spawn.x,b.z-spawn.z))[0];if(shore){const q=nearestBoundary(data,shore.x,shore.z);views.push({name:'walkable-near-shore',...pos(shore.x,shore.z,heading(shore.x,shore.z,q.x,q.z),-.18)});}
 views.push({name:'source-ground-lookdown',...pos(spawn.x,spawn.z,Math.PI*.5,-.68)});
 // Choose cases by actual valid initial step and blocked target. No synthetic
 // wall, water or tree is introduced for the QA witness.
 const cases=[];function approach(p,yaw,reason,far=5){const x=p.x+Math.sin(yaw)*.3,z=p.z-Math.cos(yaw)*.3;return safe(x,z)&&reason(p.x+Math.sin(yaw)*far,p.z-Math.cos(yaw)*far);}
 for(const p of candidates){const q=nearestBoundary(data,p.x,p.z);if(q.d<5.7||q.d>9.0)continue;const yaw=heading(p.x,p.z,q.x,q.z);if(approach(p,yaw,(x,z)=>{const d=data.distanceToLake(x,z);return data.lakeContains(x,z)||d<5.35;})){cases.push({name:'water',...pos(p.x,p.z,yaw,-.19),targetDistance:q.d});break;}}
 for(const p of candidates){if(Math.abs(p.x)<91&&Math.abs(p.z)<91)continue;const choices=Math.abs(p.x)>Math.abs(p.z)?[p.x>0?Math.PI/2:-Math.PI/2]:[p.z>0?Math.PI:0];for(const yaw of choices)if(approach(p,yaw,(x,z)=>Math.max(Math.abs(x),Math.abs(z))>data.survey.nativeExtent-2-.35)){cases.push({name:'edge',...pos(p.x,p.z,yaw,-.24)});break;}if(cases.at(-1)?.name==='edge')break;}
 outer:for(const t of trees)for(let j=0;j<12;j++){
 const a=j*Math.PI/6,r=t.collisionRadius+2.2,x=t.x+Math.sin(a)*r,z=t.z-Math.cos(a)*r;if(!safe(x,z))continue;const yaw=heading(x,z,t.x,t.z);if(approach({x,z},yaw,(u,v)=>blocked((u+t.x)/2,(v+t.z)/2,.35)||blocked(t.x,t.z,.35),Math.min(r,3))){
  // Check the entire intended corridor to within trunk radius is safe, so a
  // later literal W witness cannot stop only at unrelated water or edge.
  let clear=true;for(let d=.25;d<1.65;d+=.25){const X=x+Math.sin(yaw)*d,Z=z-Math.cos(yaw)*d;if(!data.walkable(X,Z,.35)||data.slopeAt(X,Z)>.9||blocked(X,Z,.35)){clear=false;break;}}if(clear&&blocked(x+Math.sin(yaw)*1.98,z-Math.cos(yaw)*1.98,.35)){cases.push({name:'trunk',...pos(x,z,yaw,-.12),target:{x:t.x,z:t.z,r:t.collisionRadius}});break outer;}
 }}
 const movement=candidates.find(p=>p.slope<.65&&[[.4,0],[-.4,0],[0,.4],[0,-.4],[1.1,0],[-1.1,0],[0,1.1],[0,-1.1]].every(([dx,dz])=>safe(p.x+dx,p.z+dz)));
 const closestFir=[...trees].filter(t=>t.kind==='fir').sort((a,b)=>Math.hypot(a.x-spawn.x,a.z-spawn.z)-Math.hypot(b.x-spawn.x,b.z-spawn.z)||a.id-b.id)[0];
 const canopyWitness=closestFir&&safe(spawn.x,spawn.z)?{name:'source-fir-crown-relief',...pos(spawn.x,spawn.z,heading(spawn.x,spawn.z,closestFir.x,closestFir.z),Math.max(.35,Math.min(1.08,Math.atan2(closestFir.y+closestFir.height*.55-(data.sampleTerrain(spawn.x,spawn.z)+1.68),Math.hypot(closestFir.x-spawn.x,closestFir.z-spawn.z))))),treeId:closestFir.id}:null;
 return {views,cases,canopyWitness,movement:movement?pos(movement.x,movement.z,0,-.16):null};
}
