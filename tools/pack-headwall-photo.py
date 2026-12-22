"""Pack two CC0 rock photographs and the first rock's GL normal.

The headwall uses artist-scaled macro variation plus metre-scale detail.
Color is intentionally calibrated to neutral luminance: the existing
fictional dolomite vertex albedo remains responsible for geology and hue.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/media/headwall'
SIZE = 256
BASE = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'
SOURCES = [
 ('cliff_side.jpg', 'cliff_side/cliff_side_diff_1k.jpg',
  '5c6858541108fc34e5726ecf4d8d942d6301155c489e7341619260f2909570c5'),
 ('rock_face_03.jpg', 'rock_face_03/rock_face_03_diff_1k.jpg',
  'ea48e0e47ad42c8bd312476178b1248ec66f0eb19156a26a1c222f2a40caaf2d'),
 ('cliff_side-normal.jpg', 'cliff_side/cliff_side_nor_gl_1k.jpg',
  '28583860810a7d6d8ffddeaaff463408fc580338fd5a92c67b058207e75375a3'),
]

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def luminance(path):
    image = Image.open(path).convert('RGB').resize((SIZE,SIZE), Image.Resampling.LANCZOS)
    srgb = np.asarray(image, dtype=np.float32) / 255
    linear = np.where(srgb <= .04045, srgb / 12.92, ((srgb + .055)/1.055)**2.4)
    luma = linear @ np.array([.2126,.7152,.0722])
    median = float(np.median(luma))
    normalized = np.clip(.5 + .25*np.log2(np.maximum(.0001,luma)/median),0,1)
    return np.rint(255*normalized).astype(np.uint8),round(median,7)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('source_directory',type=Path)
    args=parser.parse_args()
    inputs=[]
    for filename,url,sha in SOURCES:
        path=args.source_directory/filename
        if digest(path)!=sha: raise ValueError(f'Unexpected source file hash: {filename}')
        inputs.append({'name':filename,'url':BASE+url,'sha256':sha})
    first,first_median=luminance(args.source_directory/SOURCES[0][0])
    second,second_median=luminance(args.source_directory/SOURCES[1][0])
    normal=np.array(Image.open(args.source_directory/SOURCES[2][0]).convert('RGB').resize((SIZE,SIZE),Image.Resampling.LANCZOS))
    packed=np.stack((first,second,normal[:,:,0],normal[:,:,1]),axis=-1)
    OUT.mkdir(parents=True,exist_ok=True)
    target=OUT/'cliff-photo.png'
    # Raw independent data channels, not a display-color or alpha image.
    Image.fromarray(packed,'RGBA').save(target,'PNG',optimize=True)
    meta={
        'license':'CC0-1.0','license_url':'https://polyhaven.com/license',
        'assets':[
            {'name':'Cliff Side','page':'https://polyhaven.com/a/cliff_side',
             'authors':['Dario Barresi','James Ray Cock','Jenelle van Heerden'],'physical_width_m':1.8},
            {'name':'Rock Face 03','page':'https://polyhaven.com/a/rock_face_03',
             'authors':['Dario Barresi','Rico Cilliers'],'physical_width_m':2.7},
        ],
        'description':'R/G logarithmic relative linear luminance, B/A first GL normal X/Y; artist-scaled macro structure and fine physical detail, no geometry or source photo included.',
        'luminance_medians':[first_median,second_median],
        'sources':inputs,
        'files':[{'name':target.name,'size':target.stat().st_size,'sha256':digest(target)}]
    }
    (OUT/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
if __name__=='__main__':
    main()
