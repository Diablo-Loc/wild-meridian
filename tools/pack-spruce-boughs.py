"""Make a compact repeatable branch atlas from our CC0 fir twig atlas.

Each tile is a differently arranged photographic bough, not a tree billboard.
The existing fir provenance records the original Poly Haven inputs.
"""
import hashlib
import json
import math
from pathlib import Path
import random
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'dist/media'
SOURCE = MEDIA / 'fir/needles.webp'
OUT = MEDIA / 'fir/boughs.webp'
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
            draw.line((x,y,*spine[i+1]),fill=(87,77,50,255),width=max(1,round(6*(1-i/16))))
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
        for j in range(10):
            t=.10+j*.082+rng.uniform(-.022,.022)
            x=18+466*t
            y=H/2+bend*math.sin(math.pi*t)
            extent=(82+45*math.sin(math.pi*t))*(1-.51*t)
            for side in (-1,1):
                angle=side*rng.uniform(.70,1.22)
                paste(rng.randrange(len(twigs)),x+rng.uniform(-9,7),y,extent*rng.uniform(.78,1.15),angle)
        for j in range(9):
            t=.10+j*.095
            x=18+466*t
            y=H/2+bend*math.sin(math.pi*t)
            paste(rng.randrange(len(twigs)),x,y,(92-37*t)*rng.uniform(.86,1.15),rng.uniform(-.32,.32))
        paste(variant%len(twigs),421,H/2,70,rng.uniform(-.15,.15))
        atlas.alpha_composite(tile,(variant%2*W,variant//2*H))
    atlas.save(OUT, 'WEBP',quality=89,alpha_quality=100,method=3)
    meta={"derived_from":str(SOURCE.relative_to(ROOT)),"source_sha256":digest(SOURCE),
          "license":"CC0-1.0","authors":["Rico Cilliers","Rob Tuytel"],
          "page":"https://polyhaven.com/a/fir_sapling_medium","license_url":"https://polyhaven.com/license",
          "description":"Four original arrangements of photographed needle twigs into tapered boughs.",
          "files":[{"name":OUT.name,"size":OUT.stat().st_size,"sha256":digest(OUT)}]}
    (OUT.parent/'boughs-provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
if __name__=='__main__':
    main()
