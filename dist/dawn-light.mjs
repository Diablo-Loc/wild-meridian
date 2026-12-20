import {smooth} from './world.mjs';

// Borrow a little diffuse skylight for the early-morning ground and hills.
// Direct sun, fog, sky and water don't share this gain. The positive morning
// derivative keeps sunset and night unchanged at the same sun elevation.
export function dawnSkyFill(sunHeight,rising,mist=0){
 const lowSun=smooth(.005,.085,sunHeight)*(1-smooth(.14,.31,sunHeight));
 return .68*lowSun*smooth(0,.7,rising)*(1-.48*mist);
}
