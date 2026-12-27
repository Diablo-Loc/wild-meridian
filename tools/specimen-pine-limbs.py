"""Keep all 304 *original* woody limbs. Walk the authored surface topology
from an open end into its ordered wood cross-section rings (3 or 5 vertices).
Remove redundant rings along a straight section, retaining original XYZ, UV
and normal at every selected corner. No global collapsing, generated girth,
invented branch, or long faces across distinct woody surfaces.
"""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components,dijkstra
def skeletal(old):
 import struct
 _,nv,iw,it,il=struct.unpack_from('<4s4I',old);src=np.ndarray((nv,3),'<i2',old,20,(14,2)).astype(float)/16384;normal=np.ndarray((nv,3),'i1',old,26,(14,1)).astype(float)/127
 UV=np.ndarray((nv,2),'<i2',old,30,(14,2)).astype(float)/4096;orig=np.frombuffer(old,'<u2',offset=20+14*nv)[:iw].reshape(-1,3)
 P,ix=np.unique(src,axis=0,return_inverse=True);T=ix[orig];graph=coo_matrix((np.ones(T.size),(T.ravel(),np.roll(T,1,1).ravel())),shape=(len(P),len(P)))
 _,lab=connected_components(graph,directed=False);parts,tid,count=np.unique(lab[T[:,0]],return_inverse=True,return_counts=True);sections=np.split(np.argsort(tid,kind='stable'),np.cumsum(count)[:-1]);out=[]
 for ids in sections:
  vertices,inv=np.unique(T[ids],return_inverse=True);tr=inv.reshape(-1,3);q=P[vertices]
  ed,n=np.unique(np.sort(np.column_stack((tr.ravel(),np.roll(tr,1,1).ravel())),axis=1),axis=0,return_counts=True);bound=ed[n==1];E={k:set() for k in set(bound.ravel())}
  for a,b in bound:E[a].add(b);E[b].add(a)
  start=min(E,key=lambda i:np.linalg.norm(q[i,[0,2]]));st=[start];base={start}
  while st:
   u=st.pop()
   for v in E[u]-base:base.add(v);st.append(v)
  G=coo_matrix((np.ones(len(ed)),ed.T),shape=(len(q),len(q))).tocsr()
  d=np.min(dijkstra(G,directed=False,indices=list(base),unweighted=True),axis=0).astype(int);rings=[np.where(d==i)[0] for i in np.unique(d)]
  if not all(len(rr)==len(base) or len(rr)==1 for rr in rings):
   # Sixteen genuinely forked limbs have a branching medial axis; retain
   # their exact triangles rather than connecting the forks with a flat sail.
   vi=orig[ids];out.extend(np.concatenate([src[vi],normal[vi],UV[vi]],axis=-1));continue

  cent=np.array([q[r].mean(0) for r in rings]);radius=np.array([np.linalg.norm(q[r]-c,axis=1).mean() for r,c in zip(rings,cent)]);length=np.linalg.norm(np.diff(cent,axis=0),axis=1).sum()
  segs=2+int(length>.132)+int(length>.23);knots=[0,len(rings)-1]
  for _ in range(min(len(rings)-2,segs-1)):
   worst=-1;at=None
   for a,b in zip(knots,knots[1:]):
    if b<=a+1:continue
    delta=cent[a+1:b]-cent[a];seg=cent[b]-cent[a];t=np.clip(delta@seg/(seg@seg+1e-13),0,1)
    dev=np.linalg.norm(delta-np.outer(t,seg),axis=1)+abs(radius[a+1:b]-(radius[a]+t*(radius[b]-radius[a])));j=np.argmax(dev)
    if dev[j]>worst:worst=dev[j];at=a+j+1
   if at is not None:knots.append(at);knots.sort()
  sides=4 if len(base)==5 and radius.max()>.003 and length>.10 else 3
  # Circumferential ordering uses local tangent, but actual positions,
  # diameters, normals and UVs below are always original source vertices.
  take=np.unique(orig[ids]);ring=[];mu={int(ix[i]):int(i) for i in take}
  for j in knots:
   tangent=cent[min(j+1,len(cent)-1)]-cent[max(0,j-1)];tangent/=np.linalg.norm(tangent)+1.e-9
   if not ring:seed=np.eye(3)[abs(tangent).argmin()]
   side=seed-tangent*(seed@tangent);side/=np.linalg.norm(side)+1.e-10;seed=side;up=np.cross(tangent,side);r=rings[j];z=q[r]-cent[j];angles=np.arctan2(z@up,z@side);L=len(r)
   # Handle tapering to one actual tip. No end disk/imagined branch cutoff.
   if L==1:chosen=np.repeat(r,sides)
   else:
    ordered=r[np.argsort(angles)];startR=np.argmax((q[ordered]-cent[j])@side);chosen=np.roll(ordered,-startR)[np.round(np.arange(sides)*L/sides).astype(int)%L]
   curr=[np.r_[src[mu[vertices[v]]],normal[mu[vertices[v]]],UV[mu[vertices[v]]]] for v in chosen]
   if ring:
    for k in range(sides):
     b=(k+1)%sides
     if not np.array_equal(ring[b][:3],ring[k][:3]):out.append((ring[k],ring[b],curr[b]))
     if not np.array_equal(curr[b][:3],curr[k][:3]):out.append((ring[k],curr[b],curr[k]))
   ring=curr
 assert len(parts)==304
 return np.asarray(out)
