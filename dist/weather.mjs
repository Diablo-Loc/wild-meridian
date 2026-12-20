const unit=x=>Math.max(0,Math.min(1,x));
export function followMist(from,target,dt,reduced=false) {
 const next=unit(target);
 if(reduced)return next;
 const mixed=from+(next-from)*(1-Math.exp(-Math.max(0,dt)*1.85));
 return Math.abs(next-mixed)<.012?next:unit(mixed);
}
export function basinMist(amount,elevation,day) {
 const low=unit(1-(elevation-18)/145);
 const atValley=low*low*(3-2*low);
 return unit(amount)*(.23+.77*atValley)*(.78+.22*unit(day));
}
export function fogDensity(dusk,mist) {
 return .000285+.000055*unit(dusk)+.00086*unit(mist);
}
