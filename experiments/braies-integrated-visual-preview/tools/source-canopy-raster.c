/* Offline alpha-test and z-buffer rasterizer for fixed branch projections. */
#include <math.h>
#include <stdint.h>
void raster(const float *p,const float *u,int n,const uint8_t *im,int w,int h,int N,uint8_t *dst,float *z){
for(int i=0;i<n;i++,p+=9,u+=6){float x=p[0],y=p[1],e=p[3]-x,f=p[4]-y,g=p[6]-x,b=p[7]-y,det=e*b-f*g;if(fabsf(det)<1e-8f)continue;
for(int j=fmaxf(0,floorf(fminf(y,fminf(p[4],p[7]))));j<=fminf(N-1,ceilf(fmaxf(y,fmaxf(p[4],p[7]))));j++)
for(int k=fmaxf(0,floorf(fminf(x,fminf(p[3],p[6]))));k<=fminf(N-1,ceilf(fmaxf(x,fmaxf(p[3],p[6]))));k++){
float a=((k+.5f-x)*b-(j+.5f-y)*g)/det,c=((j+.5f-y)*e-(k+.5f-x)*f)/det,d=1-a-c;if(a<0||c<0||d<0)continue;
int s=j*N+k;float v=d*p[2]+a*p[5]+c*p[8];if(v<z[s])continue;float X=d*u[0]+a*u[2]+c*u[4],Y=1-(d*u[1]+a*u[3]+c*u[5]);int ix=(int)((X-floorf(X))*w),iy=(int)((Y-floorf(Y))*h);const uint8_t *rgba=im+4*(iy%h*w+ix%w);if(rgba[3]<72)continue;z[s]=v;for(int t=0;t<4;t++)dst[4*s+t]=rgba[t];}}}
