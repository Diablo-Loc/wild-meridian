/* Offline two-sided, alpha-tested visibility for the CC0 source, shared
   conventions with montane-raster.c. Frontmost visible triangle per pixel. */
#include <stdint.h>
#include <math.h>
void owners(const float *p,const float *u,int n,const uint8_t *im,int w,int h,int N,int32_t *ids,float *z){
for(int i=0;i<n;i++,p+=9,u+=6){float x=p[0],y=p[1],e=p[3]-x,f=p[4]-y,g=p[6]-x,b=p[7]-y,D=e*b-f*g;if(fabsf(D)<1.e-7f)continue;
for(int j=fmaxf(0,floorf(fminf(y,fminf(p[4],p[7]))));j<=fminf(N-1,ceilf(fmaxf(y,fmaxf(p[4],p[7]))));j++)
for(int k=fmaxf(0,floorf(fminf(x,fminf(p[3],p[6]))));k<=fminf(N-1,ceilf(fmaxf(x,fmaxf(p[3],p[6]))));k++){
float a=((k+.5f-x)*b-(j+.5f-y)*g)/D,c=((j+.5f-y)*e-(k+.5f-x)*f)/D,d=1-a-c;if(a<0||c<0||d<0)continue;
int s=j*N+k;float depth=d*p[2]+a*p[5]+c*p[8];if(depth<=z[s])continue;float U=d*u[0]+a*u[2]+c*u[4],V=1-(d*u[1]+a*u[3]+c*u[5]);
int ix=(int)((U-floorf(U))*w),iy=(int)((V-floorf(V))*h);if(im[4*((iy%h)*w+(ix%w))+3]<74)continue;z[s]=depth;ids[s]=i;}}}
