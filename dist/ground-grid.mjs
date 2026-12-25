// The exact common 257 x 257 rendered ground triangulation. Keep horizontal
// tessellation identical for the whole valley and all collision queries.
export const gridSegments=256,gridExtent=2420;
export function focusAxis(i,n,extent,center){
 const a=Math.round(n*.27),b=Math.round(n*.73),lo=center-205,hi=center+205;
 return i<a?-extent+(lo+extent)*i/a:i<b?lo+(hi-lo)*(i-a)/(b-a):hi+(extent-hi)*(i-b)/(n-b);
}
export const groundX=i=>focusAxis(i,gridSegments,gridExtent,-275);
export const groundZ=i=>focusAxis(i,gridSegments,gridExtent,-85);
export function gridCell(q,axis){
 let lo=0,hi=gridSegments;while(hi-lo>1){const m=(lo+hi)>>1;if(axis(m)<=q)lo=m;else hi=m;}
 return lo;
}
