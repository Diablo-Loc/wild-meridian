"""Extract sparse canopy highlight coordinates, not RGB or cast shadows, from the CC0 Braies survey."""
from pathlib import Path
import hashlib, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter
p = Path(sys.argv[1])
assert hashlib.sha256(p.read_bytes()).hexdigest() == '63deb48628f8d9ab3129333032d5d85b7ad01421cc28a2fef2f2eccb9a57ac94'
im=np.asarray(Image.open(p).convert('RGB'), dtype=float)
assert im.shape==(600,600,3)
r,g,b=np.moveaxis(im,-1,0)
# Local *green* convex bright points in the western grove, not dark cast shadows or shoreline.
s=gaussian_filter(g+.35*(g-r)+.5*(g-b),1.8)
background=gaussian_filter(s,9)
yy,xx=np.mgrid[:600,:600]
# This WMS view has lake to right/bottom and a light footpath at the inlet.
bankX=np.interp(yy,[12,68,136,201,255,302,338,362],[159,193,158,157,143,119,87,45])
mask=(xx>=9)&(xx<bankX)&(yy>=12)&(yy<359)&(s==maximum_filter(s,9))&(g-b>2)&(s>background+3)&(r<147)
# Edge of the documented crop is not a biological boundary; lateral space is reserved.
Y,X=np.nonzero(mask)
pts=[]
for y,x in sorted(zip(Y,X),key=lambda t:-float(s[t]-background[t])):
    if any((x-a)**2+(y-bb)**2 < 8**2 for a,bb in pts): continue
    pts.append((int(x),int(y)))
pts.sort(key=lambda t:(t[1],t[0]))
out=Path(__file__).resolve().parents[1]/'dist/forest-edge-traces.mjs'
out.write_text('// CC0 Braies orthophoto, 0.5 m/pixel. Recreate with tools/bake-forest-edge.py.\nexport const surveyedCrownXY = new Uint16Array([\n'+''.join(' '+','.join(str(v) for t in pts[k:k+10] for v in t)+',\n' for k in range(0,len(pts),10))+']);\n')
print(len(pts),'crown proxies;',out.stat().st_size,'bytes;',hashlib.sha256(out.read_bytes()).hexdigest())
