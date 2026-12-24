"""Build a fixed 3D bough-cluster LOD out of the bundled CC0 Fir Tree 01 B.
No network or external assets. Run from repo root with NumPy, Pillow and SciPy.
A sector/band owns unique source triangles. Each bounded bough volume gets two
orthogonal, non-camera-facing projections; original trunk axis gets a solid mesh.
"""
import hashlib,json,struct
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

base=Path('dist/media/mature-fir');out=Path('dist/media/descent-canopy');out.mkdir(exist_ok=True)
b=(base/'tree.bin').read_bytes(); magic,n,*counts=struct.unpack_from('<4sIIII',b)
assert magic==b'WMF2'
p=np.ndarray((n,3),'<i2',b,20,(14,2)).astype(float)/16384
uv=np.ndarray((n,2),'<i2',b,30,(14,2)).astype(float)/4096
all_tri=np.frombuffer(b,'<u2',offset=20+14*n).reshape(-1,3)
parts=np.split(all_tri,np.cumsum(counts[:2])//3)
maps=[np.array(Image.open(base/name).convert('RGBA')) for name in ['bark.webp','trunk.webp','twigs.webp']]
tri=np.vstack([parts[0],parts[2]]); mat=np.repeat([0,2],[len(parts[0]),len(parts[2])]);center=p[tri].mean(1)
# Track the lean of this actual trunk, rather than rotating around world origin.
trunk=p[np.unique(parts[1])];ys=np.linspace(0,.99,12)
axis=np.array([trunk[np.argsort(abs(trunk[:,1]-y))[:35]][:,[0,2]].mean(0) for y in ys])
rel=center[:,[0,2]]-np.stack([np.interp(center[:,1],ys,axis[:,i]) for i in range(2)],axis=1)
angle=np.mod(np.arctan2(rel[:,1],rel[:,0])+np.pi/8,2*np.pi)
sector=(angle/(np.pi/4)).astype(int)%8
band=np.digitize(center[:,1]+np.linalg.norm(rel,axis=1)*.15,[.34,.44,.54,.64,.74,.84,.92])
tile=96; columns=16; rows=9
atlas=np.zeros((rows*tile,columns*tile,4),dtype=np.uint8); vertices=[];indices=[]
def put(pos,normal,tex):
    vertices.append((*np.round(np.array(pos)*16384).astype(int),*np.round(np.array(normal)*127).astype(int),0,*np.round(np.array(tex)*16384).astype(int)))
    return len(vertices)-1
def texcoord(k,x,y):
    return [(k%columns+(x+.5)/tile)/columns,1-(k//columns+(y+.5)/tile)/rows]
def unit(v): return v/max(np.linalg.norm(v),1e-9)
used=0
for level in range(8):
 for sec in range(8):
    ids=np.where((band==level)&(sector==sec))[0]
    if len(ids)<2: continue
    t=tri[ids]; v=p[t]; pivot=v.reshape(-1,3).mean(0)
    a=sec*np.pi/4;rad=np.array([np.cos(a),0,np.sin(a)]);side=np.array([-np.sin(a),0,np.cos(a)]);up=np.array([0,1,0.])
    for j in range(2):
      # Vertical side view and oblique overhead view intersect inside the bough.
      V=unit(up*(1 if j==0 else .24)+side*(.12 if j==0 else 1));D=unit(np.cross(rad,V));coords=(v-pivot)@np.array([rad,V,D]).T
      low=coords[:,:,:2].min(axis=(0,1));hi=coords[:,:,:2].max(axis=(0,1));ext=np.maximum(hi-low,.001)
      proj=(coords[:,:,:2]-low)/ext*(tile-5)+2;proj[:,:,1]=tile-1-proj[:,:,1]
      Z=np.full((tile,tile),-1000.);rgba=np.zeros((tile,tile,4),dtype=np.uint8)
      for k,pts in enumerate(proj):
        left,top=np.maximum([0,0],np.floor(pts.min(0)).astype(int));right,bottom=np.minimum([tile-1,tile-1],np.ceil(pts.max(0)).astype(int))
        A,B,C=pts;E=B-A;F=C-A;det=E[0]*F[1]-E[1]*F[0]
        if abs(det)<1e-6: continue
        yy,xx=np.mgrid[top:bottom+1,left:right+1];U=xx-A[0];W=yy-A[1]
        b1=(U*F[1]-W*F[0])/det; b2=(W*E[0]-U*E[1])/det;b0=1-b1-b2;inside=(b0>=0)&(b1>=0)&(b2>=0)
        iy,ix=np.where(inside)
        if not len(ix):continue
        weight=np.stack((b0[iy,ix],b1[iy,ix],b2[iy,ix]),axis=1);iy+=top;ix+=left
        depth=weight@coords[k,:,2]; tc=weight@uv[t[k]];im=maps[mat[ids[k]]];H,W=im.shape[:2]
        c=im[np.mod(((1-tc[:,1])*H).astype(int),H),np.mod((tc[:,0]*W).astype(int),W)].copy()
        take=(depth>Z[iy,ix])&(c[:,3]>65);iy=iy[take];ix=ix[take];c=c[take];Z[iy,ix]=depth[take]
        rgba[iy,ix]=c
      vis=rgba[:,:,3]>0
      if not np.any(vis):continue
      # Transparent gutters carry edge RGB for clean WebGL mipmaps.
      nearest=distance_transform_edt(~vis,return_distances=False,return_indices=True)
      rgba[:,:,:3]=rgba[nearest[0],nearest[1],:3]
      x=(used%columns)*tile;y=used//columns*tile;atlas[y:y+tile,x:x+tile]=rgba
      N=unit(rad*.76+up*(.48+.22*j))
      ids4=[]
      for q,w in [(0,0),(1,0),(1,1),(0,1)]:
        horizontal,vertical=low+ext*[q,w];pos=pivot+rad*horizontal+V*vertical
        ids4.append(put(pos,N,texcoord(used,2+q*(tile-5),tile-3-w*(tile-5))))
      a0,a1,a2,a3=ids4;indices.extend([a0,a1,a2,a0,a2,a3]);used+=1
# Reconstruct the taper/lean from the actual trunk; opaque bark shares one draw.
assert used<columns*rows
x=used%columns*tile;y=used//columns*tile
atlas[y:y+tile,x:x+tile]=np.array(Image.fromarray(maps[1]).resize((tile,tile),Image.Resampling.LANCZOS))
rings=[]
for i,ypos in enumerate([-.008,.02,.10,.24,.42,.65,.80,.91,1.0]):
 near=trunk[np.argsort(abs(trunk[:,1]-min(.885,max(0,ypos))))[:36]][:,[0,2]];c=near.mean(0)
 radius=max(.001,np.percentile(np.linalg.norm(near-c,axis=1),68)) if ypos<=.82 else (.004 if ypos<1 else .0007)
 ring=[]
 for k in range(10):
    az=k/9*2*np.pi;normal=np.array([np.cos(az),.015,np.sin(az)])
    ring.append(put([c[0]+radius*normal[0],ypos,c[1]+radius*normal[2]],unit(normal),texcoord(used,2+(tile-5)*k/9,tile-3-(tile-5)*np.clip(ypos,0,1))))
 if rings:
    for k in range(9):
      a,b=rings[-1][k:k+2];c0,d=ring[k:k+2];indices.extend([a,c0,b,b,c0,d])
 rings.append(ring)
im=Image.fromarray(atlas);im.save(out/'bough-volume.webp',quality=91,method=5)
buf=struct.pack('<4sIII',b'WMC1',len(vertices),len(indices),used)+b''.join(struct.pack('<3h3bB2h',*v) for v in vertices)+np.array(indices,dtype='<u2').tobytes()
(out/'bough-volume.bin').write_bytes(buf)
digest=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
meta={'source':'https://polyhaven.com/a/fir_tree_01','license':'CC0 1.0 Universal','authors':['Rico Cilliers','Rob Tuytel'],'derivation':'Fixed volumetric bough clusters and solid trunk from project-packed fir_tree_01_b_LOD2; no new source.','inputs':{n:digest(base/n) for n in ['tree.bin','bark.webp','trunk.webp','twigs.webp']},'outputs':{p.name:digest(p) for p in sorted(out.glob('bough-volume.*'))},'fixed_bough_projections':used,'triangles':len(indices)//3}
(out/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n');print(meta)
