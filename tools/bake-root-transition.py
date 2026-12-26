"""Blend measured bark into the scanned root collar in the *existing* woody
atlas, offline. No runtime sampler, varying, geometry or texture lookup.
Input: freshly generated old-growth pack; the authoring bake calls this last.
"""
from pathlib import Path
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
import hashlib, json, struct, sys
import numpy as np

def srgb_to_linear(x):
    x=x/255.
    return np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)
def linear_to_srgb(x):
    return 255*np.where(x<.0031308,x*12.92,1.055*np.maximum(0,x)**(1/2.4)-.055)
def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
def soften(folder):
    meta=json.loads((folder/'provenance.json').read_text()); recap={}
    for kind in ('fir','pine'):
        mesh=(folder/(kind+'-near.bin')).read_bytes()
        _,v,n=struct.unpack_from('<4sII',mesh)
        pos=np.ndarray((v,3),'<f4',mesh,12,(44,4)).astype(float)
        uv=np.ndarray((v,2),'<f4',mesh,36,(44,4)).astype(float)
        part=np.ndarray((v,),'u1',mesh,52,(44,))
        tri=np.frombuffer(mesh,'<u2',count=n,offset=12+44*v).reshape(-1,3)
        lookup={tuple(pos[i]):uv[i] for i in np.flatnonzero(part==1)}
        boundary=sorted({tuple(pos[i]) for i in np.flatnonzero(part==0) if tuple(pos[i]) in lookup})
        if len(boundary)<12:raise ValueError('root-to-bole boundary not found')
        ring=np.asarray(boundary);barkuv=np.asarray([lookup[p] for p in boundary])
        KD=cKDTree(ring);distance,index=KD.query(pos)
        # The original stem decoder stores exact bark coordinates on each
        # shared root-to-bole vertex, including angular UV wrap islands.
        # Extend those exact samples a short distance down the woody roots.
        centers=np.asarray([s['center'] for s in meta['profiles'][kind]['sampledCrossSections']])
        cx,cz=centers[0];angles=lambda p:np.arctan2(p[:,2]-cz,p[:,0]-cx)
        delta=(angles(pos)-angles(ring[index])+np.pi)%(2*np.pi)-np.pi
        alt=barkuv[index]+np.stack((delta/np.pi,(pos[:,1]-ring[index,1])*22/meta['sources'][kind]['physical_texture_m']),axis=1)
        # Maintain the actual moss/soil image outside this 0.34m band on
        # a 22m specimen. Edge vertices reproduce the neighboring wood.
        mask=1-smooth(distance/.017)
        shade=.44+.56*smooth((pos[:,1]-.023)/.12)
        texfile=folder/(kind+'-wood-atlas.webp')
        if hashlib.sha256(texfile.read_bytes()).hexdigest()!=meta['outputs'][texfile.name]['sha256']:raise ValueError('unexpected input atlas')
        orig=np.asarray(Image.open(texfile).convert('RGB')); height,width=orig.shape[:2]
        photo=srgb_to_linear(np.asarray(Image.open(folder/(kind+'-bark.webp')).convert('RGB')).astype(float))
        full=srgb_to_linear(orig.astype(float)); revised=full.copy()
        touched=np.zeros((height,width),bool); owned=np.zeros_like(touched);ed=[]
        for ids in tri[part[tri[:,0]]==0]:
            tc=uv[ids]*[width,-height]+[-.5,height-.5];x0,y0=np.maximum(0,np.floor(tc.min(0))).astype(int)
            x1,y1=np.minimum([width-1,height-1],np.ceil(tc.max(0))).astype(int)
            if x0>x1 or y0>y1:continue
            a,b=tc[1]-tc[0],tc[2]-tc[0];det=a[0]*b[1]-a[1]*b[0]
            if abs(det)<.00001:continue
            py,px=np.mgrid[y0:y1+1,x0:x1+1];xx,yy=px-tc[0,0],py-tc[0,1]
            u=(xx*b[1]-yy*b[0])/det;w=(a[0]*yy-a[1]*xx)/det;ok=(u>=-1e-5)&(w>=-1e-5)&(u+w<=1.00001)
            px,py=px[ok],py[ok]
            if not len(px):continue
            owned[py,px]=True
            if not mask[ids].any():continue
            q=np.stack((1-u[ok]-w[ok],u[ok],w[ok]),axis=1);amt=q@mask[ids]
            # Preserve the original source's cylindrical unwrap across the
            # seam. Exact shared bark values differ only by integer repeats.
            st=alt[ids].copy();st[:,0]=st[0,0]+((st[:,0]-st[0,0]+.5)%1-.5)
            target=q@st; samples=np.stack([(1-target[:,1])*photo.shape[0]-.5,target[:,0]*photo.shape[1]-.5])
            rgb=np.stack([map_coordinates(photo[:,:,c],samples,order=1,mode='grid-wrap') for c in range(3)],axis=1)*(q@shade[ids])[:,None]
            revised[py,px]=full[py,px]+amt[:,None]*(rgb-full[py,px]);touched[py,px]=amt>.001
            edge=amt>.92
            if edge.any():ed.extend(np.abs(linear_to_srgb(full[py[edge],px[edge]])-linear_to_srgb(rgb[edge])).mean(1))
        if touched.sum()<100 or not ed:raise ValueError('root chart lacking a measurable material seam')
        # Three mips sample atlas borders. Extend into nearby unowned texels,
        # never overwrite another UV island's captured moss/root or branch.
        d,near=distance_transform_edt(~owned,return_indices=True)
        pad=(d<=3)&~owned&touched[near[0],near[1]]
        revised[pad]=revised[near[0][pad],near[1][pad]]
        out=np.rint(np.clip(linear_to_srgb(revised),0,255)).astype('u1')
        Image.fromarray(out).save(texfile,quality=95,method=6)
        recap[kind]={'edgeVertexCount':len(boundary),'blendedTexels':int(touched.sum()),'paddingTexels':int(pad.sum()),'controlledBand':.017,'priorEdgeMeanRgbError':round(float(np.mean(ed)),3)}
        meta['outputs'][texfile.name]={'bytes':texfile.stat().st_size,'sha256':hashlib.sha256(texfile.read_bytes()).hexdigest()}
    meta['rootBarkTransition']=recap
    (folder/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
    print(recap)
if __name__=='__main__':soften(Path(sys.argv[1]) if len(sys.argv)>1 else Path('dist/media/old-growth'))
