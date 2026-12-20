import {WATER,fb,mix,roadX,smooth,terrain} from './world.mjs';

// Re-use the ground mesh. The basin's open west terraces, sheltered
// folds, and steep exposed shelves need distinct colors at medium range.
export function westSlopeWeights(x,y,z,slope){
 if(x>=-385||x<=-1820||z<=-770||z>=520||y<=WATER+2||y>=305)return null;
 const bounds=smooth(-1820,-1350,x)*(1-smooth(-470,-385,x))
   *smooth(-770,-440,z)*(1-smooth(230,520,z))
   *smooth(WATER+2,WATER+12,y)*(1-smooth(215,305,y));
 const verge=smooth(20,58,Math.abs(x-roadX(z)));
 const strength=bounds*verge;
 if(strength<.0001)return null;
 // Concavity at one gulley width anchors the damp color to the relief.
 const nearby=.25*(terrain(x-34,z)+terrain(x+34,z)+terrain(x,z-34)+terrain(x,z+34));
 const fold=smooth(-1.6,2.2,nearby-y);
 const patch=fb((.92*x+.37*z)/114+14,(.86*z-.33*x)/87-18);
 const shelter=smooth(.34,.64,.57*patch+.43*fold);
 const exposed=smooth(.19,.60,slope)*mix(.52,.91,patch);
 const grass=(1-exposed)*(1-shelter);
 const damp=(1-exposed)*shelter;
 return {grass,damp,exposed,strength};
}

export function westSlopePalette(color,w,open,damp,scree,acc){
 if(!w)return;
 acc.copy(open).lerp(damp,w.damp/Math.max(.0001,1-w.exposed)).lerp(scree,w.exposed);
 color.lerp(acc,w.strength*.84);
}
