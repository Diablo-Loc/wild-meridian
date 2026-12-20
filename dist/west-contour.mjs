import {columns,rows,samples} from './west-contour-data.mjs';

const mix=(a,b,t)=>a+(b-a)*t;
const rise=(a,b,n)=>{const t=Math.max(0,Math.min(1,(n-a)/(b-a)));return t*t*(3-2*t);};
export const contourBounds=Object.freeze({left:-1770,right:-427,north:-741,south:559});

export function westContour(x,z,fill,roadDistance){
 const {left,right,north,south}=contourBounds;
 if(x<=left||x>=right||z<=north||z>=south||roadDistance<=103||fill<=36)return 0;
 const inWest=rise(left,left+245,x)*(1-rise(right-168,right,x));
 const along=rise(north,north+205,z)*(1-rise(south-215,south,z));
 const weight=inWest*along*rise(103,190,roadDistance)*rise(36,91,fill);
 const u=(x-left)*(columns-1)/(right-left),v=(z-north)*(rows-1)/(south-north);
 const i=Math.min(columns-2,Math.floor(u)),j=Math.min(rows-2,Math.floor(v)),index=j*columns+i;
 const a=mix(samples[index],samples[index+1],u-i),b=mix(samples[index+columns],samples[index+columns+1],u-i);
 const roughness=mix(a,b,v-j)*weight;
 return Math.max(30-fill,roughness);
}
