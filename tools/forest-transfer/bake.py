# Run from project root after tools/forest-transfer-export.mjs.
import sys,json,subprocess
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter
dr=Path(sys.argv[1]); m=json.loads((dr/'meta.json').read_text());meta=[str(m[k]) for k in ['x0','z0','nx','nz']]+[str(len(m['templates']))]
for tag,r in m['templates'].items():
 im=Image.open(Path('dist/media')/r['atlas']).convert('RGBA').getchannel('A');(dr/(tag+'-alpha.bin')).write_bytes(im.tobytes());meta.extend(map(str,[tag,r['verts'],r['trees'],im.width,im.height]))
(dr/'input.txt').write_text(' '.join(meta))
subprocess.run(['c++','-O3','-std=c++17','tools/forest-transfer/bake.cpp','-o',str(dr/'bake')],check=True)
subprocess.run([str(dr/'bake'),str(dr),sys.argv[2] if len(sys.argv)>2 else '64'],check=True)
a=np.fromfile(dr/'closure.f32',dtype='<f4').reshape(4,m['nz'],m['nx']);a=gaussian_filter(a,(0,1.25,1.25),mode='nearest')
t=np.clip(np.minimum.reduce(np.broadcast_arrays(np.arange(m['nx'])[None,:],m['nx']-1-np.arange(m['nx'])[None,:],np.arange(m['nz'])[:,None],m['nz']-1-np.arange(m['nz'])[:,None]))/8,0,1)
# This particular receiver model covers the western forest only. Feather
# it out at the real road shoulder rather than shading open eastern meadow.
rd=np.fromfile(dr/'road.f32',dtype='<f4')[:,None]-(m['x0']+np.arange(m['nx'])[None,:]+.5)
mask=np.clip((rd-5.5)/12,0,1);a*=mask*mask*(3-2*mask)
a*=t*t*(3-2*t); a=np.round(255*a).astype(np.uint8)
# Relative ground elevation is needed by all receivers, store all layers as
# three levels + local ground height (45..155). 32m below extinction cutoff.
g=np.fromfile(dr/'height.f32','<f4').reshape(m['nz'],m['nx']); out=np.stack([a[0],a[1],a[2],np.round(np.clip((g-35)/150,0,1)*255).astype('uint8')],axis=-1)
assert np.all((g>35)&(g<185)); p=Path('dist/media/canopy-transfer');p.mkdir(exist_ok=True);(p/'field.rgba').write_bytes(out.tobytes());np.save(dr/'closure.npy',a)
print(json.dumps({'trees':m['trees'],'actualIndexedTriangles':sum(r['indices']//3*r['trees'] for r in m['templates'].values()),'shape':out.shape,'percentiles':np.percentile(a[0],[25,50,75,90,99,100]).tolist(),'groundRange':[float(g.min()),float(g.max())],'over40PercentByLayer':(a>102).sum(axis=(1,2)).tolist()}))
