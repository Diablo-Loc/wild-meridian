"""Bake conservative hulls and sky exposure from the distributed CC0 fir/pine projections.
Uses only the already-attributed local WMF2 meshes and WebP alphas; no external inputs.
python tools/bake-needle-footprints.py (numpy and Pillow)."""
from pathlib import Path
from PIL import Image
import struct,math,base64,json,hashlib,itertools
import numpy as np
root=Path(__file__).resolve().parents[1]
src=root/'dist/media/montane-stand'; bundle={}
def clip(poly,n,maxdot):
 out=[]
 for i,q in enumerate(poly):
  p=poly[i-1];a=p@n-maxdot;b=q@n-maxdot
  if (a<=0)!=(b<=0):out.append(p+(q-p)*a/(a-b))
  if b<=0:out.append(q)
 return out
def area(P):
 return abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(P,P[1:]+P[:1])))*.5
for kind in ('fir','pine'):
 bb=(src/f'{kind}-mid.bin').read_bytes();_,N,B,T,F=struct.unpack_from('<4s4I',bb);assert F%6==0
 raw=np.ndarray((N,3),'<i2',bb,20,(14,2)).astype(float)/16384
 uv=np.ndarray((N,2),'<i2',bb,30,(14,2)).astype(float)/4096
 A=np.asarray(Image.open(src/f'{kind}-mid.webp').convert('RGBA'))[:,:,3]
 ix=np.frombuffer(bb,'<u2',offset=20+14*N);qs=ix[B+T:].reshape(-1,6)[:,[0,1,5,2]] # 0,1,3,2: local axes s,t; last is opposite corner
 hulls=[];samples=[];sampleArea=[];samplesCard=[]
 square=[np.array(p,float)for p in [(0,0),(1,0),(1,1),(0,1)]]
 for i,g in enumerate(qs):
  U=uv[g[0]];DU=uv[g[1]]-U;DV=uv[g[2]]-U;P=raw[g[0]];X=raw[g[1]]-P;Y=raw[g[2]]-P
  assert np.linalg.norm(U+DU+DV-uv[g[3]])<.0005
  wh=np.array([A.shape[1],A.shape[0]]);scaled=(uv[g]*[1,-1]+[0,1])*wh
  lo=np.floor(scaled.min(0)-2).astype(int);hi=np.ceil(scaled.max(0)+2).astype(int); xx,yy=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1]))
  pix=A[yy.clip(0,A.shape[0]-1),xx.clip(0,A.shape[1]-1)];good=pix>=14 # even needles far below .29 mask cutoff are retained
  pixUV=np.array([(xx+.5)/wh[0],1-(yy+.5)/wh[1]]).transpose(1,2,0)
  st=(pixUV-U)@np.linalg.inv(np.stack([DU,DV]));Q=st[good];assert len(Q)>0
  # 2.2 texel margin for trilinear filtering; quantization is bounded by 1/255.
  guard=2.2/min(np.linalg.norm(DU*wh),np.linalg.norm(DV*wh))+.006
  poly=square.copy()
  for nx,ny in [(1,0),(-1,0),(0,1),(0,-1)]:
   n=np.array([nx,ny]);poly=clip(poly,n,(Q@n).max()+guard)
  # Add at most three well-supported diagonal cuts. Skip trivial slivers: empty corners do not justify extra faces.
  for _ in range(3):
   opts=[]
   for ang in np.arange(0,360,22.5):
    n=np.array([math.cos(math.radians(ang)),math.sin(math.radians(ang))]);p=clip(poly,n,(Q@n).max()+guard)
    if len(p)>=3:opts.append((area(p),p))
   a,p=min(opts,key=lambda q:q[0])
   if area(poly)-a<.028:break
   poly=p
  hulls.append(np.rint(np.array(poly)*255).astype(np.uint8))
  # Area-weighted samples of the actual photographed needles on this oriented branch.
  s,t=np.meshgrid((np.arange(9)+.5)/9,(np.arange(9)+.5)/9);uvs=U+DU*s[:,:,None]+DV*t[:,:,None];weights=A[((1-uvs[:,:,1])*wh[1]).astype(int).clip(0,wh[1]-1),(uvs[:,:,0]*wh[0]).astype(int).clip(0,wh[0]-1)]/255
  samples.extend((P+X*s[:,:,None]+Y*t[:,:,None]).reshape(-1,3));sampleArea.extend((weights*np.linalg.norm(np.cross(X,Y))/81).ravel());samplesCard.extend([i]*81)
 samples=np.array(samples);weights=np.array(sampleArea);card=np.array(samplesCard);positive=weights>.00000001;samples=samples[positive];weights=weights[positive];card=card[positive]
 def exposure(p,i):
  d=samples-p;ds=np.einsum('ij,ij->i',d,d);up=d[:,1]/np.sqrt(ds+.00003)
  # Bounded solid-angle sky integration, excluding the receiver plane. Horizontal and lower cover contribute less.
  obstruction=np.sum(weights*np.maximum(0,up+.12)**1.55/(ds+.00035)*(card!=i))
  return round(255*math.exp(-.40*obstruction))
 byte=bytearray()
 for i,(q,poly) in enumerate(zip(qs,hulls)):
  byte.append(len(poly))
  for st in poly:
   s,t=st/255;p=raw[q[0]]+s*(raw[q[1]]-raw[q[0]])+t*(raw[q[2]]-raw[q[0]]);byte.extend([*map(int,st),exposure(p,i)])
 # Checkpoint original solid exposure too; first Nsolid vertices are exactly the original bark/branches.
 solidN=int(qs.min());solid=bytes(exposure(p,-1) for p in raw[:solidN]);bundle[kind]=[base64.b64encode(byte).decode(),base64.b64encode(solid).decode()]
 print(kind,'cards',len(qs),'mean hull area',np.mean([area(list(p/255))for p in hulls]),'mean new triangles',np.mean([len(p)-2 for p in hulls]),'inputs',hashlib.sha256(bb).hexdigest())
(root/'dist/needle-footprints.mjs').write_text('// Offline CC0 needle envelopes + sky exposure; regenerate with tools/bake-needle-footprints.py.\nexport const footprints='+json.dumps(bundle,separators=(',',':'))+';\n')
