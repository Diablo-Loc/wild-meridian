// Two actual opaque marker-colour draws on the unchanged scene preserve
// alpha-cutout/MSAA coverage and depth. A solid-colour-only test mislabels
// fractional water samples behind cutout foliage (R2's actual 45 pixels).
import assert from 'node:assert/strict';
export function compareActualWaterFrames(a,b,black,white,blackRestored,width,height){
 const n=width*height;assert(Number.isInteger(n)&&n>0);for(const p of [a,b,black,white,blackRestored])assert.equal(p.length,n*4);
 assert.deepEqual(black,blackRestored,'actual black water coverage marker is not stable after white render');
 let visible=0,changed=0,outside=0,partial=0;const c=new Uint8Array(n);
 for(let i=0;i<n;i++){const k=i*4;assert.equal(black[k+3],255);assert.equal(white[k+3],255);const r=white[k]-black[k],g=white[k+1]-black[k+1],bl=white[k+2]-black[k+2];
  // White rather than black can only increase the marker contribution. All
  // other fragment/depth/coverage state identical. One-byte resolve rounding
  // between RGB channels is allowed; non-marker RGB changes are not coverage.
  assert(r>=0&&g>=0&&bl>=0&&Math.max(r,g,bl)-Math.min(r,g,bl)<=1,'unstable actual marker colour/depth/alpha coverage at '+i);
  if(r||g||bl){c[i]=1;visible++;if(Math.min(r,g,bl)<255)partial++;}
 }
 for(let i=0;i<n;i++){const k=i*4,d=Math.max(Math.abs(a[k]-b[k]),Math.abs(a[k+1]-b[k+1]),Math.abs(a[k+2]-b[k+2]));if(d<=4)continue;changed++;const x=i%width,y=Math.floor(i/width);let on=false;for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(x+dx>=0&&x+dx<width&&y+dz>=0&&y+dz<height&&c[(y+dz)*width+x+dx])on=true;if(!on)outside++;}
 // EXACT inherited thresholds and one-pixel neighbourhood. Do not weaken
 // unrelated-pixel guard. Only the observed coverage classification changes.
 assert(visible>10000&&changed>1000,'actual water treatment invisible');assert(outside<20,'actual water A/B changed unrelated non-water pixels '+outside);
 return {visibleWaterPixels:visible,changedPixels:changed,outsideWaterPixels:outside,fractionalWaterPixels:partial,stableMarkerRestoration:true,actualTwoColourCoverage:true};
}
