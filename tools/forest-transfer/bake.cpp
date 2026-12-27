// Offline directional depth rasters. World-space mesh vertices include the actual
// plant matrices, mature bole offset and V63 crown shape. Alpha is never discarded
// as "solid cards"; each sampled point is tested against its actual leaf atlas.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <string>
#include <vector>
using namespace std;
template<class T>vector<T> readRaw(string p){ifstream f(p,ios::binary|ios::ate);if(!f)abort();auto n=f.tellg();vector<T> a(n/sizeof(T));f.seekg(0);f.read((char*)a.data(),n);return a;}
struct Mesh{int nv,nt,w,h;vector<float> p,uv;vector<unsigned char> part,alpha;vector<unsigned int> ix;};
int main(int argc,char**argv){if(argc!=3)return 1;string d=argv[1];int N=atoi(argv[2]),X,Z,W,H,nmesh;
 ifstream info(d+"/input.txt");info>>X>>Z>>W>>H>>nmesh;auto land=readRaw<float>(d+"/height.f32");vector<Mesh>M(nmesh);for(auto &m:M){string tag;info>>tag>>m.nv>>m.nt>>m.w>>m.h;auto f=d+"/"+tag+"-";m.p=readRaw<float>(f+"verts.bin");m.uv=readRaw<float>(f+"uv.bin");m.part=readRaw<unsigned char>(f+"parts.bin");m.ix=readRaw<unsigned int>(f+"indices.bin");m.alpha=readRaw<unsigned char>(f+"alpha.bin");}
 vector<float> height={.25f,7.f,17.f,32.f};int L=height.size();vector<float> out(L*W*H,0),out2(L*W*H,0);
 const float range=.55f,reference=85; for(int n=0;n<N;n++){// Cosine-weighting in solid angle: uniform samples over projected unit disk.
 double u=(n+.5)/N,phi=n*2.399963229728653+0.73;float dy=sqrt(1-u),sx=sqrt(u)*cos(phi)/dy,sz=sqrt(u)*sin(phi)/dy;
 float xmin=1e9,xmax=-1e9,zmin=1e9,zmax=-1e9;for(float v:height)for(int j=0;j<H;j++)for(int i=0;i<W;i++){float dh=land[i+W*j]+v-reference,x=X+i+.5f-dh*sx,z=Z+j+.5f-dh*sz;xmin=min(xmin,x);xmax=max(xmax,x);zmin=min(zmin,z);zmax=max(zmax,z);}
 xmin-=1;zmin-=1;int w=ceil((xmax-xmin+1)/range),h=ceil((zmax-zmin+1)/range);vector<float> depth(w*h,-1e10);
 for(auto &m:M){vector<float> rx(m.nv),rz(m.nv);for(int inst=0;inst<m.nt;inst++){auto p=m.p.data()+inst*m.nv*3;for(int i=0;i<m.nv;i++){float dh=p[3*i+1]-reference;rx[i]=(p[3*i]-dh*sx-xmin)/range;rz[i]=(p[3*i+2]-dh*sz-zmin)/range;}
 for(unsigned k=0;k<m.ix.size();k+=3){int a=m.ix[k],b=m.ix[k+1],c=m.ix[k+2];float ax=rx[a],az=rz[a],bx=rx[b]-ax,bz=rz[b]-az,cx=rx[c]-ax,cz=rz[c]-az,det=bx*cz-bz*cx;if(abs(det)<1e-9)continue;int lx=max(0,(int)ceil(min(ax,min(rx[b],rx[c]))-.5f)),hx=min(w-1,(int)floor(max(ax,max(rx[b],rx[c]))-.5f)),lz=max(0,(int)ceil(min(az,min(rz[b],rz[c]))-.5f)),hz=min(h-1,(int)floor(max(az,max(rz[b],rz[c]))-.5f));
 for(int j=lz;j<=hz;j++)for(int i=lx;i<=hx;i++){float x=i+.5f-ax,z=j+.5f-az,s=(x*cz-z*cx)/det,t=(bx*z-bz*x)/det,v=1-s-t;if(v<0||s<0||t<0)continue;float y=v*p[3*a+1]+s*p[3*b+1]+t*p[3*c+1];auto &dst=depth[j*w+i];if(y<=dst)continue;if(m.part[a]>1){float U=v*m.uv[2*a]+s*m.uv[2*b]+t*m.uv[2*c],V=v*m.uv[2*a+1]+s*m.uv[2*b+1]+t*m.uv[2*c+1];int A=clamp((int)(U*m.w),0,m.w-1),B=clamp((int)((1-V)*m.h),0,m.h-1);if(m.alpha[B*m.w+A]<74)continue;}dst=y;}
 }}}
 for(int l=0;l<L;l++)for(int j=0;j<H;j++)for(int i=0;i<W;i++){int k=j*W+i;float y=land[k]+height[l],dh=y-reference,rx=(X+i+.5f-dh*sx-xmin)/range-.5f,rz=(Z+j+.5f-dh*sz-zmin)/range-.5f;int a=floor(rx),b=floor(rz);float tx=rx-a,tz=rz-b,hit=0;for(int dz=0;dz<=1;dz++)for(int dx=0;dx<=1;dx++)hit+=(dx?tx:1-tx)*(dz?tz:1-tz)*(depth[(b+dz)*w+a+dx]>y+.07f);out[l*W*H+k]+=hit;}
 }for(float &v:out)v/=N;ofstream f(d+"/closure.f32",ios::binary);f.write((char*)out.data(),out.size()*sizeof(float));}
