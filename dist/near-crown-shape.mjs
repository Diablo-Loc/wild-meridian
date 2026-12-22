// Natural open spruce architecture: alternating low, drooping boughs with
// shorter irregular neighbors and denser inner sprays. Only the near
// photographic branches use this profile; old counts and UVs remain intact.
export function nearCrownShape(y,a,seed,mature){
 const breathing=Math.sin(a*2+seed*.137),asymmetry=Math.cos(a*3+y*17+seed*.071);
 const lower=1-y;
 const bulk=.77+.23*Math.sin(y*Math.PI);
 return {
  length:(1.025+.085*bulk+.055*breathing)*(mature?.92:1),
  width:1.18+.13*bulk+.065*asymmetry,
  lateral:1.25+.10*bulk,
  stagger:(.024*breathing*lower+.023*asymmetry)*Math.min(1,lower*7)+.045*Math.max(0,1-(y-.17)/.19),
  drop:1.10+.15*asymmetry,
  roll:.12*breathing,
  sideReach:1.12+.08*asymmetry
 };
}
export const nearCrownAlpha=.29;
