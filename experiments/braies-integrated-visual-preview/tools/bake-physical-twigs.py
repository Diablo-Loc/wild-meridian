"""Braies R2 one source-physical bough trial. No Bough billboard or
depth-relief plates. Restore anatomically coherent complete source branches
of ORIGINAL 3D twig islands, within R2 G5 geometric work and near budget.
Exact existing woody/root BRC bytes, source photo albedo/UV, placement
unchanged. Source-only projection analysis; actual native gate required."""
from pathlib import Path
import struct,sys,json,math,hashlib,ctypes,tempfile,subprocess,shutil
import numpy as np
from numpy.linalg import norm
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from PIL import Image
src=Path(sys.argv[1]);base=Path(sys.argv[2]);survey=Path(sys.argv[3]);out=Path(sys.argv[4]);out.mkdir(exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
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
p0,n0,uv,groups=mesh(src/'mature-fir/tree.bin');q,_,_,g2=mesh(src/'montane-stand/fir-near.bin');wood,_,leaf=groups
h=np.linspace(.05,.885,100);c=axis(p0,groups[1],h);d=axis(q,g2[1],h)
def warp(v):
 y=v[:,1];org=np.c_[np.interp(y,h,c[:,0]),np.interp(y,h,c[:,1])];target=np.c_[np.interp(y,h,d[:,0]),np.interp(y,h,d[:,1])]
 lateral=v[:,[0,2]]-org;r=norm(lateral,axis=1);u=np.clip((r-.023)/.135,0,1);free=u*u*(3-2*u);u=np.clip((y-.54)/.42,0,1);low=1-u*u*(3-2*u);az=lateral[:,0]/np.maximum(.001,r)*.65+lateral[:,1]/np.maximum(.001,r)*.35
 X=target+lateral*(1.16+free*low*(.15+.055*az))[:,None];Y=y-r*free*low*(.59+.11*az);return np.c_[X[:,0],Y,X[:,1]]
e=1/16384;D=np.stack([(warp(p0+np.eye(3)[i]*e)-warp(p0))/e for i in range(3)],axis=2)
n=np.linalg.solve(np.swapaxes(D,1,2),n0[...,None])[...,0];n/=np.maximum(1e-7,norm(n,axis=1))[:,None];p=warp(p0)
# EXACT match original near retained source leaves and woody faces, not a
# numerical recreation guess. The original near WMT1 stored these keys.
def record(i,part):
 a,b=uv[i];a,b=((8+512*a)/1536,1-(8+512*(1-b))/1536)if part==2 else(16/1344+a*512/1344,.34+b*.64)
 return struct.pack('<3h3bBBx2H',*np.rint(p[i]*16384).astype(int),*np.clip(np.rint(n[i]*127),-127,127).astype(int),part,255,*np.clip(np.rint(np.array([a,b])*65535),0,65535).astype(int))
def keys(tri,part):
 cache={int(i):record(i,part)for i in np.unique(tri)};return [tuple(cache[int(i)]for i in t)for t in tri]
blob=(src/'mature-bough/near.bin').read_bytes();_,n0v,nidx=struct.unpack_from('<4sII',blob)
bvert=[blob[12+16*i:12+16*(i+1)]for i in range(n0v)];bi=np.frombuffer(blob,'<u2',offset=12+16*n0v).reshape(-1,3);B={tuple(bvert[int(i)]for i in row)for row in bi}
L=keys(leaf,2);W=keys(wood,0);keep=np.array([k in B for k in L]);assert keep.sum()==4414 and all(k in B for k in W)
# Weld original identical source branch positions across UV seams; identify
# principal physical branches attached to the real measured bole axis.
def origRad(x):return norm(x[:,[0,2]]-np.c_[np.interp(x[:,1],h,c[:,0]),np.interp(x[:,1],h,c[:,1])],axis=1)
def components(tri,sz):
 cc=coo_matrix((np.ones(tri.size),(tri.ravel(),np.roll(tri,1,axis=1).ravel())),shape=(sz,sz)).tocsr();_,labels=connected_components(cc,directed=False);g,ids=np.unique(labels[tri[:,0]],return_inverse=True);return ids,len(g)
wp,rem=np.unique(p0,axis=0,return_inverse=True);wtri=rem[wood];wc,wn=components(wtri,len(wp));parts=[np.unique(wtri[wc==j])for j in range(wn)];wpos=[wp[i]for i in parts]
minr=np.array([origRad(i).min()for i in wpos]);roots=np.array([q[origRad(q).argmin()]for q in wpos]);lab=np.concatenate([np.full(len(v),i)for i,v in enumerate(wpos)]);v=np.concatenate(wpos)
parent=np.full(wn,-1);linkdist=np.zeros(wn)
for j in range(wn):
 if minr[j]<.023:continue
 elig=minr[lab]<minr[j]-.001
 if not elig.any():continue
 dist=norm(v[elig]-roots[j],axis=1);ix=dist.argmin();parent[j]=lab[elig][ix];linkdist[j]=dist[ix]
anchors=np.arange(wn)
for j in range(wn):
 k=j
 while parent[k]>=0:k=parent[k]
 anchors[j]=k
lc,ln=components(leaf,len(p0));tree=cKDTree(v);dst,near=tree.query(p0[leaf].reshape(-1,3),workers=1);ds=dst.reshape(-1,3).min(1);nearVertex=near.reshape(-1,3)[np.arange(len(leaf)),dst.reshape(-1,3).argmin(1)]
owner=np.full(ln,-1);dist=np.full(ln,np.inf)
for i,j in enumerate(lc):
 if ds[i]<dist[j]:dist[j]=ds[i];owner[j]=anchors[lab[nearVertex[i]]]
assert (owner>=0).all();branchOwner=owner[lc];branches=np.unique(branchOwner)
# Actual source leaf photo, original UVs; no broad bough atlas and no tint.
leafPhoto=src/'mature-fir/twigs.webp';photo=np.ascontiguousarray(np.array(Image.open(leafPhoto).convert('RGBA')),'u1')
def brc(path):
 b=path.read_bytes();_,nv,ni,st=struct.unpack_from('<4sIII',b);assert st==39 and 16+nv*39+ni*2==len(b)
 raw=np.frombuffer(b,'u1',offset=16,count=nv*st).reshape(nv,st).copy();pos=np.ndarray((nv,3),'<f4',b,16,(st,4)).copy();uv=np.ndarray((nv,2),'<f4',b,40,(st,4)).copy();ix=np.frombuffer(b,'<u2',offset=16+nv*st).reshape(-1,3).copy()
 return {'raw':raw,'p':pos,'u':uv,'part':raw[:,32],'ix':ix}
old=brc(base/'fir-near-fallback.brc');g5=brc(base/'fir-near.brc')
def foliage(b):
 f=b['ix'][b['part'][b['ix'][:,0]]==2];return b['p'][f],b['u'][f],f
oldV,oldU,oldI=foliage(old);g5V,g5U,g5I=foliage(g5)
assert len(oldI)==4414 and len(g5I)==3338
# Match source-facet positions exactly to prior WMT1 quantized physical geometry.
pQ=np.rint(p*16384)/16384;nQ=np.clip(np.rint(n*127),-127,127)/127;V=pQ[leaf];U=uv[leaf]
tmp=tempfile.TemporaryDirectory();so=Path(tmp.name)/'r.so';subprocess.run(['cc','-O2','-shared','-fPIC',str(Path(__file__).with_name('source-canopy-raster.c')),'-lm','-o',str(so)],check=True)
C=ctypes.CDLL(str(so)).raster;P=ctypes.c_void_p;I=ctypes.c_int;C.argtypes=[P,P,I,P,I,I,I,P,P]
Npx=224
def raster(Q,UV,tex=photo):
 Q=np.ascontiguousarray(Q,'f4');UV=np.ascontiguousarray(UV,'f4');im=np.zeros((Npx,Npx,4),'u1');z=np.full((Npx,Npx),-100.,'f4')
 C(Q.ctypes.data,UV.ctypes.data,len(Q),tex.ctypes.data,tex.shape[1],tex.shape[0],Npx,im.ctypes.data,z.ctypes.data);return im[:,:,3]>72
def area(q):
 a=q[:,1,:2]-q[:,0,:2];b=q[:,2,:2]-q[:,0,:2];return np.abs(a[:,0]*b[:,1]-a[:,1]*b[:,0])*.5/(Npx*Npx)
views=[];Qall=[];rawG5=[];G5tex=np.ascontiguousarray(np.array(Image.open(base/'fir-near-relief.webp').convert('RGBA')),'u1');G5mask=[];truths=[]
for elev in [-42,-20,0,24,50]:
 for azi in range(0,360,45):
  a,b=np.radians([azi,elev]);D=np.array([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)]);X=np.array([np.cos(a),0,-np.sin(a)]);Y=np.cross(D,X);axes=np.stack([X,Y,D])
  def proj(v):
   q=(v-np.array([0,.5,0]))@axes.T;q[:,:,0]=q[:,:,0]*(Npx*.86)+Npx*.50;q[:,:,1]=-q[:,:,1]*(Npx*.86)+Npx*.50;return q
  Q=proj(V);G=proj(g5V);Qall.append(Q);rawG5.append(float(area(G).sum()));truths.append(raster(Q,U));G5mask.append(raster(G,g5U,G5tex));views.append([azi,elev])
Qall=np.asarray(Qall,'f4');truths=np.asarray(truths);G5mask=np.asarray(G5mask);rawG5=np.asarray(rawG5);areas=np.array([area(q)for q in Qall])
baseRaw=areas[:,keep].sum(1);baseMasks=np.array([raster(q[keep],U[keep])for q in Qall])
# Exact actual source target and source camera positions. Per-triangle
# viewport-clipped geometric work proxy, no alpha occlusion or GPU claim.
placements=json.loads((base/'placements.json').read_text());target=placements['trees'][365];Dtm=np.fromfile(survey/'dtm-f32le.bin','<f4').reshape(80,80);H0=1490.4100341796875
def ground(x,z):
 gx=(x+98.75)/2.5;gz=(z+98.75)/2.5;i=min(78,int(gx));j=min(78,int(gz));u=gx-i;v=gz-j;a,b,c,d=map(float,[Dtm[j,i],Dtm[j,i+1],Dtm[j+1,i],Dtm[j+1,i+1]])
 return (a+(b-a)*u+(c-a)*v if u+v<=1 else d+(c-d)*(1-u)+(b-d)*(1-v))-H0
tx,tz=target['x'],target['z'];ty=ground(tx,tz);height=target['height'];sx=height*target['width'];ang=target['rotation'];co,si=math.cos(ang),math.sin(ang)
def world(v):
 x=v[...,0]*sx;z=v[...,2]*sx;return np.stack([tx+co*x+si*z,ty+v[...,1]*height,tz-si*x+co*z],axis=-1)
def clip(poly,k,sgn,b):
 out=[]
 for u,v in zip(poly,np.roll(poly,1,axis=0)):
  x=sgn*(u[k]-b);y=sgn*(v[k]-b)
  if x>=0:out.append(u)
  if (x>=0)!=(y>=0):out.append(u+(v-u)*x/(x-y))
 return np.array(out)
def clipped(q):
 inside=np.all(np.abs(q)<=1,axis=(1,2));outside=(q.max(1)<-1).any(1)|(q.min(1)>1).any(1);ar=np.zeros(len(q));a=q[:,1]-q[:,0];b=q[:,2]-q[:,0];ar[inside]=.125*np.abs(a[inside,0]*b[inside,1]-a[inside,1]*b[inside,0])
 for i in np.flatnonzero(~inside&~outside):
  z=q[i]
  for k,s,b in [(0,1,-1),(0,-1,1),(1,1,-1),(1,-1,1)]:
   if len(z)<3:break
   z=clip(z,k,s,b)
  if len(z)>=3:ar[i]=.125*abs((z[:,0]*np.roll(z[:,1],-1)-z[:,1]*np.roll(z[:,0],-1)).sum())
 return ar
def perspective(tr,eye,yaw,pitch):
 sa,ca=np.sin(yaw),np.cos(yaw);sp,cp=np.sin(pitch),np.cos(pitch);f=np.array([sa*cp,sp,-ca*cp]);r=np.array([ca,0,sa]);up=np.cross(r,f);q=(tr-eye)@np.array([r,up,f]).T;near=.08;ini=q[:,:,2].min(1)>=near;out=q[:,:,2].max(1)<near;ar=np.zeros(len(q));s=math.tan(math.radians(67)/2);scale=np.array([s*16/9,s])
 z=q[ini];ar[ini]=clipped((z[:,:,:2]/z[:,:,2,None])/scale)
 for i in np.flatnonzero(~ini&~out):
  a=clip(q[i],2,1,near)
  if len(a)<3:continue
  a=(a[:,:2]/a[:,2,None])/scale
  for k,sgn,b in [(0,1,-1),(0,-1,1),(1,1,-1),(1,-1,1)]:
   if len(a)<3:break
   a=clip(a,k,sgn,b)
  if len(a)>=3:ar[i]=.125*abs((a[:,0]*np.roll(a[:,1],-1)-a[:,1]*np.roll(a[:,0],-1)).sum())
 return ar
eye=np.array([-21.25,12.5199658203125,-68.75]);camera=[('actual-crown',eye,2.2897360237200846,1.0088539770083709),('actual-293',eye,math.radians(293),-.045),('actual-311',eye,math.radians(311),-.045),('actual-spawn',eye,math.pi/2,-.045),('actual-249',eye,math.radians(249),-.68)]
v=eye[[0,2]]-np.array([tx,tz]);v/=norm(v)
for distance in [3.,5.,8.,12.]:
 x,z=np.array([tx,tz])+v*distance;y=ground(x,z)+1.68;yaw=math.atan2(tx-x,z-tz);pitch=min(1.08,math.atan2(ty+height*.55-y,distance));camera.append((f'approach-source-{distance}',np.array([x,y,z]),yaw,pitch))
W=world(V);GW=world(g5V);pRaw=np.array([perspective(W,e,y,p)for _,e,y,p in camera]);pG5=np.array([perspective(GW,e,y,p)for _,e,y,p in camera])
pBase=pRaw[:,keep].sum(1);pCap=pG5.sum(1);pUpper=np.maximum(pCap,pBase) # avoid impossible base if G5 lacked a view
# Static ONE source-branch selection. Entire anatomical branch UV islands
# only, never arbitrary isolated leaves. Retain all current physical near
# leaf faces; choose fully restored original branch groups by additional
# full-source coverage over baseline, bounded raw area at all 40+9 views.
# 16k total source physical faces cap, same existing tree near72k global.
candidates=[]
for b in branches:
 m=(branchOwner==b)&~keep
 if not m.any():continue
 idx=np.flatnonzero(m);faces=len(idx);orth=areas[:,idx].sum(1);persp=pRaw[:,idx].sum(1)
 if keep.sum()+faces>9684 or np.any(baseRaw+orth>rawG5*1.04+1e-10)or np.any(pBase+persp>pUpper*1.04+1e-8):continue
 masks=np.array([raster(q[idx],U[idx])for q in Qall]);candidates.append({'branch':int(b),'idx':idx,'orth':orth,'persp':persp,'masks':masks,'faces':faces})
selected=keep.copy();mask=baseMasks.copy();cur=baseRaw.copy();curp=pBase.copy();chosen=[];families=set()
while True:
 viable=[]
 for g in candidates:
  if g['branch']in chosen or int(selected.sum())+g['faces']>9684 or np.any(cur+g['orth']>rawG5*1.04+1e-10)or np.any(curp+g['persp']>pUpper*1.04+1e-8):continue
  gain=np.logical_and(g['masks']&truths,~mask).sum()
  if gain<=0:continue
  b=g['branch'];a=roots[b];band=min(3,max(0,int((a[1]-.25)/.18)));sector=int((math.atan2(a[2],a[0])+math.pi)/(math.pi/2))%4;family=(band,sector)
  # Whole coherent boughs across real height/radial families, not random
  # leaves. Gain per projected work plus a small source-family first choice.
  score=float(gain)/(max(1e-7,float(g['orth'].sum()))**.86)*(1.10 if family not in families else 1.)
  viable.append((score,g,family))
 if not viable:break
 _,g,f=max(viable,key=lambda a:a[0]);chosen.append(g['branch']);families.add(f);selected[g['idx']]=True;mask|=g['masks'];cur+=g['orth'];curp+=g['persp']
assert chosen and selected[keep].all() and selected.sum()>keep.sum()
for b in chosen:assert np.all(selected[branchOwner==b])
# Every physical UV island emitted whole, no mesh thinning/cropping.
for j in np.unique(lc[selected]):assert np.all(selected[lc==j])
# BRC retains original 6,316 source woody/root vertex/triangle bytes exactly.
keepSolid=old['part']<2;oldix=old['ix'];solidFaces=keepSolid[oldix].all(1);assert not np.any(keepSolid[oldix].any(1)&~solidFaces)
ids=np.flatnonzero(keepSolid);rm=np.full(len(keepSolid),-1);rm[ids]=np.arange(len(ids));solidix=rm[oldix[solidFaces]]
leafix=leaf[selected];vertices=np.unique(leafix);rmap=np.full(len(pQ),-1);rmap[vertices]=np.arange(len(vertices))+len(ids)
# Use EXACT original full-res CC0 source UV/photo texture, not atlas tint.
def pack(i):return struct.pack('<3f3f2f5B2B',*pQ[i],*nQ[i],*uv[i],2,255,255,255,255,0,0)
idx=np.concatenate([solidix,rmap[leafix]]).astype('<u2');assert len(ids)+len(vertices)<45000
mesh=struct.pack('<4sIII',b'BRC1',len(ids)+len(vertices),idx.size,39)+old['raw'][ids].tobytes()+b''.join(pack(i)for i in vertices)+idx.tobytes();(out/'fir-near.brc').write_bytes(mesh);shutil.copyfile(leafPhoto,out/'fir-near-physical.webp')
candidate=brc(out/'fir-near.brc');assert np.array_equal(candidate['raw'][:len(ids)],old['raw'][ids]) and np.array_equal(candidate['ix'][:len(solidix)],solidix)
# Report exact source morphological and projected geometry evidence. R2 G5
# connected surface is an entire projected bough patch; new source retains
# many small physically independent original twig islands.
def compare_masks(m):
 return {'medianIoU':float(np.median((m&truths).sum((1,2))/np.maximum(1,(m|truths).sum((1,2))))),'medianSourceRecall':float(np.median((m&truths).sum((1,2))/np.maximum(1,truths.sum((1,2)))))}
finalMasks=np.array([raster(q[selected],U[selected])for q in Qall])
patchG5,numG5=components(g5I,len(g5['p']));pix=[]
for i,(name,e,y,pit)in enumerate(camera):
 oldarea=pRaw[i,keep];newarea=pRaw[i,selected];garea=pG5[i];newIsland=lc[selected];oldIsland=lc[keep]
 def patchMax(a,c):return float(np.bincount(c,weights=a).max()) if len(a)else 0.
 def sizes(a):return [float(x)for x in np.percentile(a[a>0],[50,95,99,100])]if np.any(a>0)else [0,0,0,0]
 pix.append({'view':name,'sourcePhysicalOldRaw':float(oldarea.sum()),'r2G5Raw':float(garea.sum()),'candidateRaw':float(newarea.sum()),'oldLargestTwigIslandViewport':patchMax(oldarea,oldIsland),'G5LargestConnectedBoughViewport':patchMax(garea,patchG5),'physicalLargestTwigIslandViewport':patchMax(newarea,newIsland),'positiveTriangleAreaQuantilesCandidate':sizes(newarea),'positiveTriangleAreaQuantilesG5':sizes(garea)})
# For actual source crown, quantify largest actual woody triangle that's
# unchanged: no claim that leaf reconstruction addresses woody source flaws.
solidWorld=world(old['p'][oldix[solidFaces]]);solidArea=perspective(solidWorld,*camera[0][1:]);
meta={'baseR2Commit':'184ba8e8be5e3c34aaff280a4d99e7d4f3647786','baseR2Tree':'dbc2832e019e4b72a38cd77cb59ab3a3ea239a84','V67Source':'e1f31f12037ca42a489fc527bb3f945f58ed6a95','sourceLicense':'Poly Haven Fir Tree 01 B, Rico Cilliers / Rob Tuytel, CC0-1.0; exact original source and twig texture','sources':{n:sha(src/n)for n in ['mature-fir/tree.bin','mature-fir/twigs.webp','mature-bough/near.bin','montane-stand/fir-near.bin']},'placementsSHA256':sha(base/'placements.json'),'R2G5SHA256':sha(base/'fir-near.brc'),'baselineNearSHA256':sha(base/'fir-near-fallback.brc'),'model':{'sourceWoodFacesMatched':4316,'originalSolidFaces':len(solidix),'sourceLeavesTotal':len(leaf),'originalPhysicalRetainedLeaves':int(keep.sum()),'newPhysicalLeaves':int(selected.sum()),'addedSourceLeaves':int((selected&~keep).sum()),'sourceUVIslands':int(len(np.unique(lc[selected]))),'wholeSourceAdditionalBranches':len(chosen),'branchIDs':chosen,'branchAnchorHeights':[float(roots[b,1])for b in chosen],'inferredBranchOwnerMaxNearestNormalized':float(dist[np.isin(owner,chosen)].max()),'faces':len(idx),'vertices':len(candidate['p']),'rootWoodRecordsExact':True,'oldRootAnchorTop':1.0,'newTop':float(candidate['p'][:,1].max()),'files':{n:{'bytes':(out/n).stat().st_size,'sha256':sha(out/n)}for n in ['fir-near.brc','fir-near-physical.webp']}},'sourceAlphaOrthographic40Views':{'old':{**compare_masks(baseMasks),'medianRawArea':float(np.median(baseRaw))},'R2G5':{**compare_masks(G5mask),'medianRawArea':float(np.median(rawG5))},'physical':{**compare_masks(finalMasks),'medianRawArea':float(np.median(areas[:,selected].sum(1)))},'physicalVsG5RawMedianRatio':float(np.median(areas[:,selected].sum(1)/rawG5)),'physicalVsG5RawWorstRatio':float(max(areas[:,selected].sum(1)/rawG5))},'actualPoseProjectedProxy':pix,'actualCrownUnchangedLargestSolidTriangleViewport':float(solidArea.max()),'limits':'Actual source geometry and texture alpha raster, no native renderer, no lighting/occlusion/hardware FPS. Branch principal group assignment is inferred via welded actual topology and nearest physical woody points, not authored leaf labels. Camera projections use exact R2 spawn/target/pose and source TIN; additional approach source poses approximate eye position only.'}
(out/'physical-source-analysis.json').write_text(json.dumps(meta,indent=2));print(json.dumps({k:meta[k]for k in ['model','sourceAlphaOrthographic40Views','actualCrownUnchangedLargestSolidTriangleViewport']},indent=2));print('perspective');print(json.dumps(pix,indent=1))
