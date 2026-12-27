"""Bake Poly Haven Fir Tree 01 B from existing CC0 data. No downloads.
Branch and foliage samples share source coordinates at both tiers. Near uses
whole visible source twig islands; middle uses a multiview exterior selection
from the fixed, depth-relief bough projections.
"""
import struct,math,hashlib,json,ctypes,tempfile,subprocess
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt
from PIL import Image
from numpy.linalg import norm
root=Path('dist/media');out=root/'mature-bough';out.mkdir(exist_ok=True);stem=root/'mature-fir/tree.bin';trunk=root/'montane-stand/fir-near.bin'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def mesh(src):
 b=src.read_bytes();_,n,*counts=struct.unpack_from('<4s4I',b)
 return tuple(np.ndarray((n,s),d,b,20+o,(14,v)).astype(float)/scale for s,d,o,v,scale in [(3,'<i2',0,2,16384),(3,'i1',6,1,127),(2,'<i2',10,2,4096)])+(np.split(np.frombuffer(b,'<u2',offset=20+14*n).reshape(-1,3),np.cumsum(counts)[:2]//3),)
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
p,n,uv,groups=mesh(stem);q,_,_,g2=mesh(trunk)
h=np.linspace(.05,.885,100);c=axis(p,groups[1],h);d=axis(q,g2[1],h)
# Match insertion axes to the existing massive rooted bole, not just origin.
def warp(v):
 y=v[:,1];org=np.c_[np.interp(y,h,c[:,0]),np.interp(y,h,c[:,1])];target=np.c_[np.interp(y,h,d[:,0]),np.interp(y,h,d[:,1])]
 lateral=v[:,[0,2]]-org;r=norm(lateral,axis=1);unit=np.clip((r-.023)/.135,0,1);free=unit*unit*(3-2*unit)
 u=np.clip((y-.54)/.42,0,1);low=1-u*u*(3-2*u)
 az=lateral[:,0]/np.maximum(.001,r)*.65+lateral[:,1]/np.maximum(.001,r)*.35
 # Retained bole and insertion line remain pinned. Outer ends of the
 # lowest, longest limbs bow below their junction as a unit with the
 # attached twig cards. The leader is not shortened or tilted.
 spread=1.16+free*low*(.15+.055*az)
 X=target+lateral*spread[:,None];Y=y-r*free*low*(.59+.11*az)
 return np.c_[X[:,0],Y,X[:,1]]
e=1/16384;D=np.stack([(warp(p+np.eye(3)[i]*e)-warp(p))/e for i in range(3)],axis=2);n=np.linalg.solve(np.swapaxes(D,1,2),n[...,None])[...,0];n/=np.maximum(1e-7,norm(n,axis=1))[:,None];p=warp(p)
wood,_,leaves=groups;tris=p[leaves];center=tris.mean(1);wt=np.maximum(1e-10,norm(np.cross(tris[:,1]-tris[:,0],tris[:,2]-tris[:,0]),axis=1))
def unit(x):return x/max(1e-10,norm(x))
def make_clusters(c,w,k,rng):
 cs=[np.average(c,axis=0,weights=w)]
 while len(cs)<k:
  ds=np.min(((c[:,None,:]-cs)**2).sum(2),1)*w;cs.append(c[rng.choice(len(ds),p=ds/ds.sum())])
 for _ in range(45):
  ix=np.argmin(((c[:,None,:]-cs)**2).sum(2),1);cs=np.array([np.average(c[ix==i],axis=0,weights=w[ix==i]) for i in range(k)])
 return cs,ix
# Separate upper and lower boughs before fitting the middle projections;
# near uses the independent connected-island selection below.
upper=center[:,1]>=.68;cl=np.zeros(len(leaves),int);cent=[];rng=np.random.default_rng(42471)
for mask,k in [(~upper,17),(upper,22)]:
 cs,label=make_clusters(center[mask],wt[mask],k,rng);cl[mask]=len(cent)+label;cent.extend(cs)
cent=np.array(cent);wc=p[wood].mean(1);wlabel=((wc[:,None,:]-cent)**2).sum(2).argmin(1)
twig=root/'mature-fir/twigs.webp';bark=root/'mature-fir/bark.webp';leafim=np.array(Image.open(twig).convert('RGBA'));woodim=np.array(Image.open(bark).convert('RGBA'))
tmp=tempfile.TemporaryDirectory();so=Path(tmp.name)/'r.so';subprocess.run(['cc','-O2','-shared','-fPIC','tools/montane-raster.c','-lm','-o',str(so)],check=True);C=ctypes.CDLL(str(so)).raster;P=ctypes.c_void_p;I=ctypes.c_int;C.argtypes=[P,P,I,P,I,I,I,P,P]
# 78 cell projections and a copy of the ORIGINAL twig region, with a moat
# between cells. No extra sampler relative to the original tree material.
side=1536;T=112;R=T*3;A=np.zeros((side,side,4),np.uint8);rawT=512;pad=8
orig=np.array(Image.fromarray(leafim).resize((rawT,rawT),Image.Resampling.LANCZOS));A[:rawT+2*pad,:rawT+2*pad]=np.pad(orig,((pad,pad),(pad,pad),(0,0)),mode='edge')
tiles=[]
for j in range(side//T):
 for i in range(side//T):
  if i*T<rawT+pad*2 and j*T<rawT+pad*2:continue
  tiles.append((i*T,j*T))
def bounds(a):
 ys,xs=np.where(a>3);pts=np.c_[xs+.5,ys+.5]/T
 poly=[np.array(s)for s in [(0.,0.),(1.,0.),(1.,1.),(0.,1.)]]
 for t in np.arange(8)*math.pi/4:
  v=np.array([math.cos(t),math.sin(t)]);hi=(pts@v).max()+2.3/T;dest=[]
  for a,b in zip(poly,poly[1:]+poly[:1]):
   x=a@v-hi;y=b@v-hi
   if x<=0:dest.append(a)
   if x*y<0:dest.append(a+(b-a)*(x/(x-y)))
  poly=dest
 return poly
def sky(pos):
 # Directional occlusion in a local hemisphere: nearby occupied branches
 # over a sample diminish diffuse sky. Offline only. No tint painted on.
 dv=cent-pos;d2=(dv*dv).sum(1)+.0007;above=np.maximum(0,dv[:,1]) /np.sqrt(d2)
 return np.clip(.98-.012*np.sum(above*np.exp(-5*np.sqrt(d2))/(d2+.045)),.08,1.)
projs=[]
for k,org in enumerate(cent):
 li=leaves[cl==k];wi=wood[wlabel==k]
 # Split real woody limbs by their lower crown membership. If a stem end
 # crosses a group the same complete source triangle goes to one group.
 V=p[li];d=V.reshape(-1,3)-org;v=np.linalg.eigh(d[:,[0,2]].T@d[:,[0,2]])[1][:,-1];X=unit(np.array([v[0],0,v[1]]));up=np.array([0.,1.,0.]);lat=np.cross(X,up)
 for j,theta in enumerate((.18,1.39)):
  Y=up*math.cos(theta)+lat*math.sin(theta);Z=np.cross(X,Y);axes=np.stack((X,Y,Z));both=np.concatenate([p[wi],V]);st=(both-org)@axes.T;lo=st[:,:,:2].min((0,1));hi=st[:,:,:2].max((0,1));sz=np.maximum(.002,hi-lo);lo-=sz*.042;sz*=1.084
  img=np.zeros((R,R,4),np.uint8);depth=np.full((R,R),-100.,np.float32)
  for tri,photo in [(wi,woodim),(li,leafim)]:
   if not len(tri):continue
   Q=(p[tri]-org)@axes.T;Q[:,:,:2]=(Q[:,:,:2]-lo)/sz*R;Q[:,:,1]=R-Q[:,:,1];Q=np.ascontiguousarray(Q,'f');U=np.ascontiguousarray(uv[tri],'f');C(Q.ctypes.data,U.ctypes.data,len(tri),photo.ctypes.data,photo.shape[1],photo.shape[0],R,img.ctypes.data,depth.ctypes.data)
  sm=np.array(Image.fromarray(img).resize((T,T),Image.Resampling.LANCZOS));valid=sm[:,:,3]>5
  if not valid.any():continue
  nn=distance_transform_edt(~valid,return_distances=False,return_indices=True);sm[:,:,:3]=sm[nn[0],nn[1],:3];u0,v0=tiles[len(projs)];A[v0:v0+T,u0:u0+T]=sm;poly=bounds(sm[:,:,3]);recs=[]
  alive=np.where(depth>-99);dy,dx=alive;depthVals=depth[alive]
  for x,y in poly:
   # Lift each footprint boundary back toward actual opaque source samples.
   # No new triangles or parallax shader; fixed world-space facets retain
   # the source bough's relief at changing walking angles.
   ds=(dx-x*R)**2+(dy-y*R)**2;nd=min(32,len(ds));samples=depthVals[np.argpartition(ds,nd-1)[:nd]]
   dd=float(np.median(samples));thickness=float(np.percentile(depthVals,90)-np.percentile(depthVals,10));dd=np.clip(dd,-thickness*.56,thickness*.56)*.82
   u,v=lo+sz*[x,1-y];pos=org+X*u+Y*v+Z*dd;nr=unit(np.array([pos[0]*.7+org[0]*.3,.065+.04*org[1],pos[2]*.7+org[2]*.3]))
   recs.append((pos,nr,[(u0+x*T)/side,1-(v0+y*T)/side],2,sky(pos)))
  projs.append((k,recs))
# Select branch surfaces by exterior visibility across a complete turn.
# This is a static tree mesh. Camera orientation never changes its geometry.
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import maximum_filter
import os
views=[]
for a0,elev,step in [(0,-42,30),(13,-19,30),(0,3,30),(19,24,45),(12,56,60)]:
 for azi in np.arange(a0,a0+360,step):
  a=math.radians(azi);b=math.radians(elev)
  v=np.array([math.sin(a)*math.cos(b),math.sin(b),math.cos(a)*math.cos(b)])
  right=np.array([math.cos(a),0,-math.sin(a)]);up=np.cross(v,right)
  views.append(np.stack([right,-up,v]))
def project(v,axes,N):
 q=np.ascontiguousarray((v-np.array([0.,.57,0.]))@axes.T,'f')
 q[...,:2]=q[...,:2]*(N*.88)+N*.50
 return q
# Each view contributes a true geometric pixel mask and decoded texture alpha.
# Uncovered and outward-facing silhouette samples are worth more than hidden
# inner fragments. Limit the total integrated projected triangle area, not the
# number of triangles or the count of still-useful surfaces.
N=112; nc=len(projs);nv=len(views); mv=np.zeros((nc,nv,N,N),bool);raw=np.zeros(nc)
for j,(k,V) in enumerate(projs):
 V=np.array([r[0] for r in V]);U=np.array([r[2] for r in projs[j][1]]);ix=np.array([[0,i,i+1] for i in range(1,len(V)-1)])
 for l,ax in enumerate(views):
  q=project(V[ix],ax,N);raw[j]+=np.abs(np.cross(q[:,1,:2]-q[:,0,:2],q[:,2,:2]-q[:,0,:2])).sum()*.5
  im=np.zeros((N,N,4),'B');Z=np.full((N,N),-100.,'f');uu=np.ascontiguousarray(U[ix],'f')
  C(q.ctypes.data,uu.ctypes.data,len(ix),A.ctypes.data,side,side,N,im.ctypes.data,Z.ctypes.data)
  mv[j,l]=im[:,:,3]>70
union=mv.any(axis=0);outer=np.stack([1+2.2*np.exp(-distance_transform_edt(maximum_filter(v,size=3))/3) for v in union])
# Slightly favor low branches instead of making a conventional high cone.
weight=outer*union
canvas=np.zeros(union.shape,bool);pick=[];limit=float(os.environ.get("WM_FIR_MID_AREA",".235"))*raw.sum()
while True:
 remaining=[j for j in range(nc) if j not in pick and raw[j]+sum(raw[pick])<=limit]
 if not remaining:break
 gain=np.array([(weight*np.logical_and(mv[j],~canvas)).sum() for j in remaining])
 if not np.any(gain):break
 # Hybrid score prevents a bias toward dust-sized tips and duplicate facets.
 j=remaining[np.argmax(gain/(raw[remaining]**.82))];pick.append(j);canvas|=mv[j]
midSelected=set(pick);selected=mv[pick].sum(axis=0)
# Expose only the source twigs visible on the outside of the low crown,
# keeping whole connected original UV islands (rather than breaking triangles).
# Preserve underlying genuine woody skeleton including branch insertions.
cc=coo_matrix((np.ones(leaves.size),(leaves.ravel(),np.roll(leaves,1,axis=1).ravel())),shape=(len(p),len(p))).tocsr()
_,comp=connected_components(cc,directed=False);groupsNear,faceGroup=np.unique(comp[leaves[:,0]],return_inverse=True)
so2=Path(tmp.name)/"owners.so";subprocess.run(["cc","-O2","-shared","-fPIC","tools/mature-shell-visibility.c","-lm","-o",str(so2)],check=True)
own=ctypes.CDLL(str(so2)).owners;own.argtypes=[P,P,I,P,I,I,I,P,P]
area=np.zeros(len(groupsNear));vis=np.zeros_like(area);uq=np.ascontiguousarray(uv[leaves],'f');N2=240
for ax in views:
 q=project(p[leaves],ax,N2);ids=np.full((N2,N2),-1,'i');dp=np.full((N2,N2),-100.,'f')
 own(q.ctypes.data,uq.ctypes.data,len(q),leafim.ctypes.data,leafim.shape[1],leafim.shape[0],N2,ids.ctypes.data,dp.ctypes.data)
 mask=ids>=0;edge=1+2.7*np.exp(-distance_transform_edt(maximum_filter(mask,size=3))/4)
 vis+=np.bincount(faceGroup[ids[mask]],weights=edge[mask],minlength=len(groupsNear))
 area+=np.bincount(faceGroup,weights=np.abs(np.cross(q[:,1,:2]-q[:,0,:2],q[:,2,:2]-q[:,0,:2]))*.5,minlength=len(groupsNear))
order=np.argsort(-vis/np.maximum(area,1.)**.86,kind="stable");ok=order[(np.cumsum(area[order])<=area.sum()*float(os.environ.get("WM_FIR_NEAR_AREA",".24"))) & (vis[order]>0)]
keepNear=np.isin(faceGroup,ok)
selectMeta=dict(views=nv,mid_faces_chosen=len(pick),selected_mid=pick,mid_raw_fraction=float(raw[pick].sum()/raw.sum()),mid_union_fraction=float(canvas.sum()/union.sum()),mid_layers_full=float(mv.sum()/union.sum()),mid_layers_selected=float(selected.sum()/canvas.sum()),near_source_islands=len(groupsNear),near_selected_islands=len(ok),near_triangles=int(keepNear.sum()),near_raw_fraction=float(area[ok].sum()/area.sum()),near_weighted_outer_visibility=float(vis[ok].sum()/vis.sum()))
print("outer shell",selectMeta, flush=True)
tex=out/'fir-b.webp';Image.fromarray(A).save(tex,quality=89,method=6,exact=True)
outputs={}
for lev in ['near','mid']:
 vs=[];idx=[];lookup={}
 def vert(pos,nr,uv,part,ss):
  key=struct.pack('<3h3bBBx2H',*np.rint(pos*16384).astype(int),*np.clip(np.rint(nr*127),-127,127).astype(int),part,int(round(ss*255)),*np.clip(np.rint(np.array(uv)*65535),0,65535).astype(int))
  if key not in lookup:lookup[key]=len(vs);vs.append(key)
  return lookup[key]
 if lev=='near':
  for tri,part in [(wood,0),(leaves[keepNear],2)]:
   for ix in tri:
    # For direct twigs near, retain original positions, normals and the
    # precise UV charts. Solid branch bark uses the old-growth wood atlas.
    for i in ix:
     u,v=uv[i]
     if part==2:UV=[(pad+rawT*u)/side,1-(pad+rawT*(1-v))/side]
     else:UV=[16/1344+u*512/1344,.34+v*.64]
     idx.append(vert(p[i],n[i],UV,part,1.))
 for j,(k,recs) in enumerate(projs):
  if lev=='near' or j not in midSelected:continue
  ids=[vert(*r) for r in recs]
  for j in range(1,len(ids)-1):idx.extend([ids[0],ids[j+1],ids[j]])
 f=out/(lev+'.bin');f.write_bytes(struct.pack('<4sII',b'WMT1',len(vs),len(idx))+b''.join(vs)+np.array(idx,'<u2').tobytes())
 outputs[lev]=dict(faces=len(idx)//3,verts=len(vs),sha256=sha(f),bytes=f.stat().st_size)
meta=dict(source='https://polyhaven.com/a/fir_tree_01',variant='fir_tree_01_b_LOD2',author='Rico Cilliers, Rob Tuytel',license='CC0-1.0',license_url='https://polyhaven.com/license',inputs={str(a):sha(a) for a in [stem,trunk,twig,bark]},exterior_selection=selectMeta,near_original_leaf_triangles=int(keepNear.sum()),source_leaf_triangles=len(leaves),source_branch_triangles=len(wood),clusters=len(cent),projections=len(projs),outputs=outputs,atlas=dict(size=side,sha256=sha(tex),bytes=tex.stat().st_size))
(out/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n');print(json.dumps(meta,indent=2))
