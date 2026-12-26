"""Bake habitat classes, never aerial RGB or its fixed shadows, into the game."""
from PIL import Image
from scipy.ndimage import gaussian_filter as blur, distance_transform_edt
import numpy as np, hashlib, sys
from pathlib import Path
p=Path(sys.argv[1])
img=np.asarray(Image.open(p).convert('RGB'),np.float32)/255.
assert img.shape==(720,940,3)
r,g,b=img.transpose(2,0,1);v=.2126*r+.7152*g+.0722*b
# Flat colour classes, not an illumination texture. Replace dark canopy and
# cast shadows with the nearest observed open ground prior to classification.
shade=(v<.32)|(b>g*.99)
ij=distance_transform_edt(shade,return_distances=False,return_indices=True)
for a in (r,g,b,v): a[shade]=a[tuple(ij)][shade]
def ramp(a,l,h): return np.clip((a-l)/(h-l),0,1)
mineral=ramp(blur(v,1.5),.49,.69)*(.4+.6*ramp(1-(g-b)/np.maximum(g,.02),.65,.91))
bed=np.clip(.72*mineral+.28*blur(mineral,6),0,1)
# Persistent vegetation mosaics at two scales, with no sun direction or
# original crown boundaries. Secondary channel denotes heath/sedge pockets.
herb=ramp(blur((g-b)/np.maximum(g,.02),2),.125,.28)*(1-bed)
dry=ramp(blur(v,8)-blur(v,29),-.04,.065)*(.42+.58*herb)
arr=np.uint8(np.clip(np.stack([bed,herb,dry],-1)*255+.5,0,255))
dest=Path(__file__).resolve().parents[1]/'dist/media/alpine-sward/prato.webp'
Image.fromarray(arr).resize((470,360),Image.Resampling.LANCZOS).save(dest,lossless=True,method=6)
for f in [p,dest]:print(f.name,hashlib.sha256(f.read_bytes()).hexdigest(),len(f.read_bytes()))
