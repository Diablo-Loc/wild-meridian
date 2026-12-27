"""Independent Braies canopy reconstruction only. Exact V67 CC0 source.
No procedural new trees, no source placement or terrain changes. Reuse real
branch/old-growth root bytes; project all actual source leaf triangles into
source-owned boughs, tessellate alpha-supported relief from measured depth.
CPU source projections only; not WebGL/game screenshot/performance.
"""
from pathlib import Path
import json,sys,math,struct,ctypes,subprocess,tempfile,hashlib,shutil
import numpy as np
from numpy.linalg import norm
from scipy.ndimage import distance_transform_edt,gaussian_filter,maximum_filter
from PIL import Image
src=Path(sys.argv[1]); old=Path(sys.argv[2]); out=Path(sys.argv[3]); report=Path(sys.argv[4]);out.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest=json.loads((old/'asset-manifest.json').read_text())
original=src/'mature-fir/tree.bin';branchTarget=src/'montane-stand/fir-near.bin'
def mesh(path):
 b=path.read_bytes();magic,n,*ct=struct.unpack_from('<4s4I',b);assert magic==b'WMF2'
 return tuple(np.ndarray((n,s),d,b,20+o,(14,v)).astype(float)/scale for s,d,o,v,scale in [(3,'<i2',0,2,16384),(3,'i1',6,1,127),(2,'<i2',10,2,4096)])+(np.split(np.frombuffer(b,'<u2',offset=20+14*n).reshape(-1,3),np.cumsum(ct)[:2]//3),)
def axis(p,t,h):
 tr=p[t];d=[]
 for y in h:
  cuts=tr[(tr[:,:,1].min(1)<=y)&(tr[:,:,1].max(1)>y)];P=[]
  for a,b in zip(cuts.transpose(1,0,2),np.roll(cuts,1,axis=1).transpose(1,0,2)):
   m=(a[:,1]>y)!=(b[:,1]>y);a=a[m];b=b[m]
   if len(a):P.extend(a+(b-a)*((y-a[:,1])/(b[:,1]-a[:,1]))[:,None])
  if len(P):P=np.array(P)[:,[0,2]];d.append((P.max(0)+P.min(0))*.5)
  else:d.append(d[-1])
 return np.array(d)
p0,n0,uv,groups=mesh(original);q,_,_,g2=mesh(branchTarget)
h=np.linspace(.05,.885,100);c=axis(p0,groups[1],h);d=axis(q,g2[1],h)
def warp(v):
 y=v[:,1];orig=np.c_[np.interp(y,h,c[:,0]),np.interp(y,h,c[:,1])];target=np.c_[np.interp(y,h,d[:,0]),np.interp(y,h,d[:,1])]
 lateral=v[:,[0,2]]-orig;r=norm(lateral,axis=1);u=np.clip((r-.023)/.135,0,1);free=u*u*(3-2*u);u=np.clip((y-.54)/.42,0,1);low=1-u*u*(3-2*u);az=lateral[:,0]/np.maximum(.001,r)*.65+lateral[:,1]/np.maximum(.001,r)*.35
 X=target+lateral*(1.16+free*low*(.15+.055*az))[:,None];Y=y-r*free*low*(.59+.11*az);return np.c_[X[:,0],Y,X[:,1]]
p=warp(p0);wood,_,leaves=groups
def unit(a):return a/max(norm(a),1e-12)
def parse_brc(file):
 b=file.read_bytes();magic,n,ni,stride=struct.unpack_from('<4sIII',b);assert magic==b'BRC1' and stride==39 and 16+39*n+2*ni==len(b)
 raw=np.frombuffer(b,'u1',offset=16,count=n*39).reshape(n,39).copy()
 pos=np.ndarray((n,3),'<f4',b,16,(39,4)).copy();tex=np.ndarray((n,2),'<f4',b,40,(39,4)).copy()
 part=raw[:,32];idx=np.frombuffer(b,'<u2',offset=16+39*n).reshape(-1,3).copy()
 return {'raw':raw,'p':pos,'u':tex,'part':part,'ix':idx}
base={k:parse_brc(old/(k+'.brc'))for k in ['fir-near','fir-mid','pine-near','pine-mid']}
# Real V67 branch records are the exact quantized warped source wood. Match
# all source faces by actual coordinates (vertices had seams/UV duplicates).
actual=base['fir-near'];wk=actual['ix'][actual['part'][actual['ix'][:,0]]==0]
def canonical(t):return tuple(np.rint(t*16384).astype(int).ravel())
occupied={canonical(actual['p'][x])for x in wk}
assert all(canonical(p[x])in occupied for x in wood), 'mature source branch coordinate mismatch'
tri=p[leaves];center=tri.mean(1);weights=np.maximum(1e-10,norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1))
def make_clusters(c,w,k,rng):
 cs=[np.average(c,axis=0,weights=w)]
 while len(cs)<k:
  ds=np.min(((c[:,None,:]-cs)**2).sum(2),1)*w;cs.append(c[rng.choice(len(ds),p=ds/ds.sum())])
 for _ in range(45):
  ix=np.argmin(((c[:,None,:]-cs)**2).sum(2),1);cs=np.array([np.average(c[ix==i],axis=0,weights=w[ix==i])for i in range(k)])
 return cs,ix
upper=center[:,1]>=.68;cl=np.zeros(len(leaves),int);cent=[];rng=np.random.default_rng(42471)
for mask,k in [(~upper,17),(upper,22)]:
 cs,l=make_clusters(center[mask],weights[mask],k,rng);cl[mask]=len(cent)+l;cent.extend(cs)
cent=np.array(cent);wc=p[wood].mean(1);wl=((wc[:,None,:]-cent)**2).sum(2).argmin(1)
R=256;T=128;S=2048;tiles=16
img=lambda file:np.ascontiguousarray(np.array(Image.open(file).convert('RGBA')),'u1')
leafim=img(src/'mature-fir/twigs.webp');woodim=img(src/'mature-fir/bark.webp')
oldTex={k:img(old/k)for k in ['fir-needles.webp','fir-wood-atlas.webp','fir-bark.webp','pine-near-needles.webp','pine-wood-atlas.webp','pine-bark.webp']}
tmp=tempfile.TemporaryDirectory();so=Path(tmp.name)/'r.so';subprocess.run(['cc','-O2','-shared','-fPIC',str(Path(__file__).with_name('source-canopy-raster.c')),'-lm','-o',str(so)],check=True)
C=ctypes.CDLL(str(so)).raster;P=ctypes.c_void_p;I=ctypes.c_int;C.argtypes=[P,P,I,P,I,I,I,P,P]
def raster(v,uu,tex,N,im=None,z=None):
 if im is None:im=np.zeros((N,N,4),'u1');z=np.full((N,N),-100.,'f4')
 Q=np.ascontiguousarray(v,'f4');U=np.ascontiguousarray(uu,'f4');C(Q.ctypes.data,U.ctypes.data,len(Q),tex.ctypes.data,tex.shape[1],tex.shape[0],N,im.ctypes.data,z.ctypes.data);return im,z
def pad_image(im):
 valid=im[:,:,3]>5
 if valid.any():
  m=distance_transform_edt(~valid,return_distances=False,return_indices=True);im[:,:,:3]=im[m[0],m[1],:3]
 return im
# Near and mid source pictures share actual source ownership and orientation.
# Near picture contains ONLY foliage, preserving all physical 3D branch faces.
# Mid picture includes complete source woody branches in source bough projection.
atlasNear=np.zeros((S,S,4),'u1');atlasMid=np.zeros((S,S,4),'u1')
nearV=[];nearU=[];nearN=[];nearSky=[];nearI=[];midV=[];midU=[];midN=[];midSky=[];midI=[]
depthStats=[];allProjected=0;minDepth=1e9;maxDepth=0;tileNo=0
def coord_uv(x,y,tx,ty):return [(tx+x)/S,1-(ty+y)/S]
def sky(v):
 dv=cent-v;ds=(dv*dv).sum(1)+.0007;above=np.maximum(0,dv[:,1])/np.sqrt(ds)
 return int(round(255*np.clip(.98-.012*np.sum(above*np.exp(-5*np.sqrt(ds))/(ds+.045)),.08,1)))
def robust_depth(x,y,z,valid,loHi,radius):
 yy,xx=np.where(valid);ds=(xx+.5-x)**2+(yy+.5-y)**2;pick=np.flatnonzero(ds<radius*radius)
 if len(pick)<5:
  n=min(32,len(ds));pick=np.argpartition(ds,n-1)[:n]
 return float(np.clip(np.median(z[yy[pick],xx[pick]]),*loHi))
def put_near(im,z,org,X,Y,Z,lo,sz,tx,ty):
 global allProjected,minDepth,maxDepth
 # Work in high-resolution projected pixel coordinates. Pixel support is
 # actual alpha, not a geometric quad; include each intersected grid triangle
 # and one source pixel halo. No non-empty source bough is discarded.
 valid=z>-99;ys,xs=np.where(valid)
 if not len(xs):return
 loHi=np.percentile(z[valid],[8,92]);spread=float(loHi[1]-loHi[0]);minDepth=min(minDepth,spread);maxDepth=max(maxDepth,spread)
 x0=max(1.,float(xs.min()-2));x1=min(R-1.,float(xs.max()+3));y0=max(1.,float(ys.min()-2));y1=min(R-1.,float(ys.max()+3))
 G=int(sys.argv[5]) if len(sys.argv)>5 else 5
 xx=np.linspace(x0,x1,G+1);yy=np.linspace(y0,y1,G+1);step=max((x1-x0)/G,(y1-y0)/G)
 dd=np.array([[robust_depth(x,y,z,valid,loHi,max(5.,step*.58))for x in xx]for y in yy])
 # Only smooth noisy nearest-depth changes within this physically measured
 # local bough. Preserve actual source depth variation; no painted bump shape.
 dd=gaussian_filter(dd,.50);dd=np.clip(dd,*loHi)
 pos=np.empty((G+1,G+1,3))
 for i,y in enumerate(yy):
  for j,x in enumerate(xx):
   u,v=lo+sz*[x/R,1-y/R];pos[i,j]=org+X*u+Y*v+Z*dd[i,j]
 # Normals from measured relief tangents blended toward radial source bough
 # envelope, avoiding inverted/black cardboard light response.
 dY,dX=np.gradient(pos,axis=(0,1));nn=np.cross(dX,dY);nn/=np.maximum(1e-8,norm(nn,axis=2))[:,:,None]
 # Source atlas is viewed on both sides; ensure normal follows projection.
 sign=np.sign(np.sum(nn*Z,axis=2));nn*=np.where(sign==0,1,sign)[:,:,None]
 base=len(nearV)
 for i,y in enumerate(yy):
  for j,x in enumerate(xx):
   v=pos[i,j];env=unit(np.array([v[0]*.7+org[0]*.3,.08+.04*org[1],v[2]*.7+org[2]*.3]));n=unit(.56*nn[i,j]+.44*env);nearV.append(v);nearN.append(n);nearSky.append(sky(v));nearU.append(coord_uv(x/R*T,y/R*T,tx,ty))
 # Include a whole triangle when actual non-empty alpha pixels fall in it.
 # Conservative max filter retains filtered/supersampled texture edge support.
 valid=maximum_filter(valid,size=5)
 for i in range(G):
  for j in range(G):
   ax,bx=xx[j],xx[j+1];ay,by=yy[i],yy[i+1];gx=np.arange(max(0,int(ax)),min(R,int(math.ceil(bx))+1));gy=np.arange(max(0,int(ay)),min(R,int(math.ceil(by))+1));xxp,yyp=np.meshgrid(gx+.5,gy+.5);local=valid[np.ix_(gy,gx)]
   u=(xxp-ax)/(bx-ax);v=(yyp-ay)/(by-ay);on=(u>=-.03)&(u<=1.03)&(v>=-.03)&(v<=1.03);a=base+i*(G+1)+j;b=a+1;c=a+(G+1);e=c+1
   if np.any(local&on&(v<=u+.05)):nearI.append([a,b,e])
   if np.any(local&on&(v>=u-.05)):nearI.append([a,e,c])
 depthStats.append({'depthRange':spread,'reliefCornerRange':float(np.ptp(dd)),'alphaPixels':int(valid.sum())})
 allProjected+=1
def put_mid(im,z,org,X,Y,Z,lo,sz,tx,ty):
 valid=z>-99;ys,xs=np.where(valid)
 if not len(xs):return
 cov=np.percentile(z[valid],[10,90]);x0=max(1.,float(xs.min()-2));x1=min(R-1.,float(xs.max()+3));y0=max(1.,float(ys.min()-2));y1=min(R-1.,float(ys.max()+3))
 base=len(midV);rad=unit(np.array([org[0],.085+.05*org[1],org[2]]))
 for x,y in [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]:
  dd=robust_depth(x,y,z,valid,cov,24.);u,v=lo+sz*[x/R,1-y/R];v=org+X*u+Y*v+Z*dd
  midV.append(v);midN.append(rad);midSky.append(sky(v));midU.append(coord_uv(x/R*T,y/R*T,tx,ty))
 midI.extend([[base,base+1,base+2],[base,base+2,base+3]])
for k,org in enumerate(cent):
 li=leaves[cl==k];wi=wood[wl==k];V=p[li];dr=V.reshape(-1,3)-org;u=np.linalg.eigh(dr[:,[0,2]].T@dr[:,[0,2]])[1][:,-1];X=unit(np.array([u[0],0,u[1]]));up=np.array([0.,1.,0.]);lat=np.cross(X,up)
 for theta in (.18,1.39):
  Y=up*math.cos(theta)+lat*math.sin(theta);Z=np.cross(X,Y);axes=np.stack([X,Y,Z])
  coords=(np.concatenate([p[wi],V])-org)@axes.T;lo=coords[:,:,:2].min((0,1));hi=coords[:,:,:2].max((0,1));sz=np.maximum(.002,hi-lo);lo-=sz*.042;sz*=1.084
  def trans(tt):
   Q=(p[tt]-org)@axes.T;Q[:,:,:2]=(Q[:,:,:2]-lo)/sz*R;Q[:,:,1]=R-Q[:,:,1];return Q
  im,z=raster(trans(li),uv[li],leafim,R)
  if not np.any(z>-99):raise RuntimeError('empty source bough')
  tx=(tileNo%tiles)*T;ty=(tileNo//tiles)*T;put_near(im,z,org,X,Y,Z,lo,sz,tx,ty)
  # Preserve leaf-only actual near image before overlaying actual branch wood.
  nearImg=pad_image(np.array(Image.fromarray(im).resize((T,T),Image.Resampling.LANCZOS)));atlasNear[ty:ty+T,tx:tx+T]=nearImg
  if len(wi):im,z=raster(trans(wi),uv[wi],woodim,R,im,z)
  put_mid(im,z,org,X,Y,Z,lo,sz,tx,ty);midImg=pad_image(np.array(Image.fromarray(im).resize((T,T),Image.Resampling.LANCZOS)));atlasMid[ty:ty+T,tx:tx+T]=midImg
  tileNo+=1
assert tileNo==78 and allProjected==78
def encode(v,n,u,skyValue):
 return struct.pack('<3f3f2f5B2B',*v,*n,*u,2,skyValue,255,255,255,0,0)
def write_brc(tag,V,N,U,SK,I,keep_root_only=False):
 a=base[tag];ix=a['ix'];keep=a['raw'][:,37]==1 if keep_root_only else a['part']<2
 good=keep[ix].all(1);assert not np.any(keep[ix].any(1)&~good);ids=np.flatnonzero(keep);rem=np.full(len(keep),-1);rem[ids]=np.arange(len(ids));indices=rem[ix[good]]
 vb=a['raw'][ids].tobytes();v=np.ascontiguousarray(np.array(V),'f4');ii=np.asarray(I);used=np.unique(ii.ravel());ind=np.full(len(v),-1);ind[used]=np.arange(len(used));nz=len(ids)
 b=struct.pack('<4sIII',b'BRC1',nz+len(used),(len(indices)+len(ii))*3,39)+vb+b''.join(encode(V[i],N[i],U[i],SK[i])for i in used)+np.concatenate([indices,ind[ii]+nz]).astype('<u2').tobytes()
 file=out/(tag+'.brc');file.write_bytes(b);q=parse_brc(file)
 assert np.array_equal(q['raw'][:nz],a['raw'][ids]) and np.array_equal(q['ix'][:len(indices)],indices)
 # Root/wood vertices byte exact, source depth relief append only. Y top exact
 # source leader kept via unchanged source woody trunk; normalize candidate
 # top to baseline (runtime scale must stay exact).
 top0=float(a['p'][:,1].max());top=float(q['p'][:,1].max());print(tag,'top before root alignment',top0,top)
 # Patches represent actual source silhouettes; ensure canopy max is same
 # original near root/scale. If projected grid misses highest twig only,
 # preserve the actual original highest source leaf connected face(s), not
 # scale whole tree. Runtime uses near manifest top identical via old stem.
 return q,{'faces':len(q['ix']),'vertices':len(q['p']),'keptOriginalSolidFaces':len(indices),'sourceFoliageProjectionFaces':len(ii),'top':top,'oldTop':top0,'sha256':sha(file)}
# Preserve exact existing baseline assets independently as near true 3D
# optional fallback, not whole-crown close billboards.
shutil.copyfile(old/'fir-near.brc',out/'fir-near-fallback.brc')
qN,N=write_brc('fir-near',nearV,nearN,nearU,nearSky,nearI);qM,M=write_brc('fir-mid',midV,midN,midU,midSky,midI,True)
Image.fromarray(atlasNear).save(out/'fir-near-relief.webp',quality=92,method=4)
Image.fromarray(atlasMid).save(out/'fir-mid-full.webp',quality=91,method=4)
print('new relief',N,M,'clusters',allProjected,'depth ranges',minDepth,maxDepth)
# Actual per-species directional photo crown bakes. The underlying full
# source model is not the generic procedural V67 three-card shape.
F=256;FW=768;FH=512;far=np.zeros((FH,FW,4),'u1');farData={}
B=base['fir-near'];pine=base['pine-near']
def part_brc(B,k):
 return [(B['p'][B['ix'][B['part'][B['ix'][:,0]]==i]],B['u'][B['ix'][B['part'][B['ix'][:,0]]==i]],oldTex[k])for i,k in enumerate([k+'-wood-atlas.webp',k+'-bark.webp',k+('-needles.webp' if k=='fir' else '-near-needles.webp')])]
fparts=part_brc(B,'fir')[:2]+[(p[leaves],uv[leaves],leafim)]
pparts=part_brc(pine,'pine');half=.34;bottom=-.02;top=1.028
for sk,parts in enumerate([fparts,pparts]):
 tag=['fir','pine'][sk];vs=[];us=[];ix=[];profiles=[]
 for plane in range(3):
  angle=plane*math.pi/3;X=np.array([math.cos(angle),0,math.sin(angle)]);Y=np.array([0,1,0]);Z=np.cross(X,Y);axes=np.stack([X,Y,Z])
  im=np.zeros((F,F,4),'u1');dep=np.full((F,F),-100.,'f4')
  for V,U,TEX in parts:
   Q=(V@axes.T).copy();Q[:,:,0]=(Q[:,:,0]+half)/(2*half)*(F-6)+3;Q[:,:,1]=(top-Q[:,:,1])/(top-bottom)*(F-6)+3;im,dep=raster(Q,U,TEX,F,im,dep)
  valid=im[:,:,3]>72;assert valid.any();far[sk*F:(sk+1)*F,plane*F:(plane+1)*F]=pad_image(im)
  # Five measured height bands, four strips. Every actual alpha pixel stays
  # inside source envelope: each row endpoint covers both adjoining strips.
  yRows=np.array([0,54,117,180,256]);bounds=[]
  for a,b in zip(yRows[:-1],yRows[1:]):
   yy,xx=np.where(valid[a:b]);bounds.append((max(0,int(xx.min()-2)),min(F,int(xx.max()+3)))if len(xx)else(F//2-2,F//2+2))
  rowBounds=[]
  for i,y in enumerate(yRows):
   adj=bounds[max(0,i-1):min(len(bounds),i+1)];rowBounds.append([int(min(x[0]for x in adj)),int(max(x[1]for x in adj))])
  n0=len(vs)
  for y,(l,r)in zip(yRows,rowBounds):
   Yw=top-(y-3)/(F-6)*(top-bottom)
   for x in [l,r]:
    radius=(x-3)/(F-6)*2*half-half;v=X*radius+np.array([0,Yw,0]);vs.append(v.tolist());us.append([(plane*F+x)/FW,1-(sk*F+y)/FH])
  for j in range(len(yRows)-1):
   a=n0+j*2;b=a+1;c=a+2;e=a+3;ix.extend([a,b,e,a,e,c])
  profiles.append({'angle':angle,'rowXBounds':rowBounds,'sourceAlphaPixels':int(valid.sum())})
 farData[tag]={'positions':vs,'uv':us,'index':ix,'faces':len(ix)//3,'profiles':profiles}
Image.fromarray(far).save(out/'far-source-crowns.webp',quality=91,method=4)
(out/'far-source-geometry.json').write_text(json.dumps(farData,indent=2))
# Source-only multiview: actual full original source foliage vs exact
# existing sparse fir near vs new near relief. Geometry raw projected area
# and alpha union IoU; no real game renderer/timing/occlusion claim.
def gather(B):
 ix=B['ix'][B['part'][B['ix'][:,0]]==2];return B['p'][ix],B['u'][ix]
views=[];Npx=224
def project(V,axes):
 Q=V@axes.T;Q[:,:,0]=Q[:,:,0]*(Npx*.86)+Npx*.50;Q[:,:,1]=-Q[:,:,1]*(Npx*.86)+Npx*.93;return Q
bV,bU=gather(base['fir-near']);nV,nU=gather(qN);mV,mU=gather(qM)
A_N=img(out/'fir-near-relief.webp');A_M=img(out/'fir-mid-full.webp')
def area(q):
 a=q[:,1,:2]-q[:,0,:2];b=q[:,2,:2]-q[:,0,:2];return float(np.abs(a[:,0]*b[:,1]-a[:,1]*b[:,0]).sum()*.5/(Npx*Npx))
for elev in [-42,-20,0,24,50]:
 for azi in range(0,360,45):
  a,b=np.radians([azi,elev]);D=np.array([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)]);X=np.array([np.cos(a),0,-np.sin(a)]);Y=np.cross(D,X);axes=np.stack([X,Y,D])
  # Center actual source at .5m normalized irrespective of view angle.
  def proj(v):return project(v-np.array([0,.5,0]),axes)
  # Use square centered image; re-center vertically after project helper.
  def pp(v):
   q=proj(v);q[:,:,1]-=Npx*.43;return q
  truth=raster(pp(p[leaves]),uv[leaves],leafim,Npx)[0][:,:,3]>72
  row={'azimuth':azi,'elevation':elev,'sourceUnion':int(truth.sum())}
  for label,V,U,tex in [('baseline',bV,bU,oldTex['fir-needles.webp']),('nearRelief',nV,nU,A_N),('midFull',mV,mU,A_M)]:
   q=pp(V);mask=raster(q,U,tex,Npx)[0][:,:,3]>72
   row[label]={'rawArea':area(q),'union':int(mask.sum()),'iou':float((mask&truth).sum()/max(1,(mask|truth).sum())),'sourceRecall':float((mask&truth).sum()/max(1,truth.sum()))}
  views.append(row)
summary={}
for k in ['baseline','nearRelief','midFull']:
 summary[k]={x:float(np.median([r[k][x]for r in views]))for x in ['rawArea','iou','sourceRecall','union']}
summary['nearRawRatio']={'median':float(np.median([r['nearRelief']['rawArea']/r['baseline']['rawArea']for r in views])),'max':float(max(r['nearRelief']['rawArea']/r['baseline']['rawArea']for r in views))}
summary['midRawRatioVsPriorNear']={'median':float(np.median([r['midFull']['rawArea']/r['baseline']['rawArea']for r in views]))}
metadata={'exactPilotCommit':'cd23c9a03011fa0a4c4805c1f27e0c1f5c800a6b','sourceV67':'e1f31f12037ca42a489fc527bb3f945f58ed6a95','source':{'mature-fir/tree.bin':sha(original),'montane-stand/fir-near.bin':sha(branchTarget),'mature-fir/twigs.webp':sha(src/'mature-fir/twigs.webp'),'mature-fir/bark.webp':sha(src/'mature-fir/bark.webp')},'sourceLicense':'Poly Haven Fir Tree 01 by Rico Cilliers / Rob Tuytel, CC0 1.0; existing exact source. Pine existing verified CC0 provenance. No external downloads.','baselinePlacementsSHA256':sha(old/'placements.json'),'sourceLeafFaces':len(leaves),'sourceWoodFacesMatched':len(wood),'ownershipBoughs':len(cent),'projections':78,'gridResolution':int(sys.argv[5]) if len(sys.argv)>5 else 5,'near':N,'mid':M,'far':{k:{'faces':d['faces'],'profiles':d['profiles']}for k,d in farData.items()},'reliefDepth':{'medianSourceDepthSpread':float(np.median([a['depthRange']for a in depthStats])),'medianGeometricDepthSpread':float(np.median([a['reliefCornerRange']for a in depthStats]))},'files':{x:sha(out/x)for x in ['fir-near.brc','fir-mid.brc','fir-near-fallback.brc','fir-near-relief.webp','fir-mid-full.webp','far-source-crowns.webp','far-source-geometry.json']},'multiViewSourceAnalysis':summary,'views':views,'limits':'CPU source orthographic alpha union and clipped geometric proxy, not native game visuals, GPU fill time or FPS; leaf source projection only; no actual camera path assignment or occlusion.'}
report.write_text(json.dumps(metadata,indent=2));print(json.dumps(summary,indent=2))
