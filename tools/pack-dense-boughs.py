"""Make a compact repeatable branch atlas from our CC0 fir twig atlas.

Each tile is a differently arranged photographic bough, not a tree billboard.
The existing fir provenance records the original Poly Haven inputs.
"""
import hashlib
import json
import math
import numpy as np
from scipy.ndimage import distance_transform_edt
from pathlib import Path
import random
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'dist/media'
SOURCE = MEDIA / 'fir/needles.webp'
OUT = MEDIA / 'fir/boughs-dense.png'
W, H = 512, 256

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    source = Image.open(SOURCE).convert('RGBA')
    # Root positions are the bottom end of the photographed twig stem.
    windows = [(92,18,225,161,149,158), (326,17,489,190,417,185),
               (144,203,305,407,244,400)]
    twigs = [(source.crop((x,y,X,Y)), rx-x, ry-y) for x,y,X,Y,rx,ry in windows]
    atlas = Image.new('RGBA', (2*W,2*H))
    for variant in range(4):
        rng = random.Random(41037+variant*173)
        tile = Image.new('RGBA',(W,H))
        draw = ImageDraw.Draw(tile)
        bend = rng.uniform(-16,16)
        def height(t):
            return H/2 + bend*math.sin(math.pi*t) + rng.uniform(-2,2)
        spine = [(18+466*i/16,height(i/16)) for i in range(17)]
        for i,(x,y) in enumerate(spine[:-1]):
            draw.line((x,y,*spine[i+1]),fill=(46,52,32,255),width=max(1,round(3*(1-i/16))))
        def paste(k,x,y,length,angle):
            twig,rx,ry = twigs[k]
            scale = length/max(1,ry)
            # Forward map: source up-vector points toward the branch tip;
            # rotate around the observed twig root, not the image centre.
            c,s=math.cos(angle),math.sin(angle)
            a,b,d,e=s,-c,c,s
            transform=(a/scale,d/scale,rx-(a*x+d*y)/scale,
                       b/scale,e/scale,ry-(b*x+e*y)/scale)
            layer=twig.transform((W,H),Image.Transform.AFFINE,transform,
                                  resample=Image.Resampling.BICUBIC)
            tile.alpha_composite(layer)
        # Long side shoots first, then overlapping shorter upper shoots.
        for j in range(14):
            t=.045+j*.064+rng.uniform(-.017,.017)
            x=18+466*t
            y=H/2+bend*math.sin(math.pi*t)
            extent=(86+47*math.sin(math.pi*t))*(1-.45*t)
            for side in (-1,1):
                angle=side*rng.uniform(.70,1.22)
                paste(rng.randrange(len(twigs)),x+rng.uniform(-9,7),y,extent*rng.uniform(.78,1.15),angle)
        for j in range(13):
            t=.045+j*.071
            x=18+466*t
            y=H/2+bend*math.sin(math.pi*t)
            paste(rng.randrange(len(twigs)),x,y,(106-43*t)*rng.uniform(.84,1.12),rng.uniform(-.32,.32))
        paste(variant%len(twigs),421,H/2,70,rng.uniform(-.15,.15))
        # Suppress large exposed pale stem pixels; actual photographed fine
        # twigs and needles retain their original alpha and shape.
        pixels=tile.load()
        for py in range(H):
            for px in range(W):
                rr,gg,bb,aa=pixels[px,py]
                if aa and min(rr,gg,bb)>190 and max(rr,gg,bb)-min(rr,gg,bb)<32:
                    pixels[px,py]=(0,0,0,0)
                elif aa and rr>gg+3 and rr>bb*1.14:
                    pixels[px,py]=(round(rr*.72),round(gg*.80),round(bb*.78),aa)
        # Extend actual nearest foliage RGB into low-alpha texels so GPU
        # mipmaps cannot blend pale source artefacts/black void into cards.
        data=np.array(tile)
        opaque=data[:,:,3]>=160
        assert opaque.any()
        indices=distance_transform_edt(~opaque,return_distances=False,return_indices=True)
        nearest=data[indices[0],indices[1],:3]
        blend=np.clip(data[:,:,3:4].astype(float)/160,0,1)
        data[:,:,:3]=np.rint(data[:,:,:3]*blend+nearest*(1-blend)).astype(np.uint8)
        atlas.paste(Image.fromarray(data,'RGBA'),(variant%2*W,variant//2*H))
    atlas.save(OUT, 'PNG',optimize=True)
    meta={"derived_from":str(SOURCE.relative_to(ROOT)),"source_sha256":digest(SOURCE),
          "license":"CC0-1.0","authors":["Rico Cilliers","Rob Tuytel"],
          "page":"https://polyhaven.com/a/fir_sapling_medium","license_url":"https://polyhaven.com/license",
          "description":"Denser four original arrangements of licensed fir needle twigs; thinner muted stems, overlapping foliage, transparent RGB extension for mip stability.",
          "files":[{"name":OUT.name,"size":OUT.stat().st_size,"sha256":digest(OUT)}]}
    (OUT.parent/'boughs-dense-provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
if __name__=='__main__':
    main()
