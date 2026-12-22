"""Pack the CC0 gravel photograph and GL normals; draw an original P marker."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist/media/layby'
BASE='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/gravel_ground_01/'
SOURCES=[
 ('gravel.jpg','gravel_ground_01_diff_1k.jpg','c3a12b0e3a9399913158dd5cfa1d67ede066970acd1f99e5b89969ac13f89089'),
 ('gravel-normal.jpg','gravel_ground_01_nor_gl_1k.jpg','3a832b27276d1457031b164147434558bd245469dc27fd1ff6ae075bde0b12b2')]
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
 p=argparse.ArgumentParser();p.add_argument('source_directory',type=Path);a=p.parse_args()
 for name,_,sha in SOURCES:
  if digest(a.source_directory/name)!=sha:raise ValueError('Unexpected source: '+name)
 OUT.mkdir(parents=True,exist_ok=True)
 rgb=np.asarray(Image.open(a.source_directory/SOURCES[0][0]).convert('RGB').resize((256,256),Image.Resampling.LANCZOS),dtype=np.float32)/255.
 linear=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
 luma=linear@np.array([.2126,.7152,.0722]);median=float(np.median(luma))
 detail=np.clip(.5+.23*np.log2(np.maximum(.0001,luma)/median),0,1)
 normal=np.asarray(Image.open(a.source_directory/SOURCES[1][0]).convert('RGB').resize((256,256),Image.Resampling.LANCZOS))
 data=np.stack([np.rint(255*detail).astype(np.uint8),normal[:,:,0],normal[:,:,1]],axis=-1)
 photo=OUT/'gravel-photo.png';Image.fromarray(data,'RGB').save(photo,optimize=True)
 image=Image.new('RGB',(256,256),(31,69,116));d=ImageDraw.Draw(image)
 d.rounded_rectangle((8,8,247,247),radius=15,outline=(242,240,224),width=8)
 # Original block P, no font or copied sign artwork.
 d.rounded_rectangle((76,42,194,154),radius=25,fill=(244,243,230))
 d.rectangle((76,42,101,214),fill=(244,243,230))
 d.rounded_rectangle((103,67,165,127),radius=10,fill=(31,69,116))
 sign=OUT/'parking-p.png';image.resize((128,128),Image.Resampling.LANCZOS).save(sign,optimize=True)
 meta={'license':'CC0-1.0','license_url':'https://polyhaven.com/license','asset':{'name':'Gravel Ground 01','author':'Rob Tuytel','page':'https://polyhaven.com/a/gravel_ground_01','width_m':3},
 'description':'R logarithmic relative linear luminance; G/B GL normal X/Y, independent raw channels. Original P pictogram drawn locally; fictional location, not road regulation signage.',
 'linear_luminance_median':median,
 'sources':[{'name':name,'url':BASE+url,'sha256':sha} for name,url,sha in SOURCES],
 'files':[{'name':f.name,'size':f.stat().st_size,'sha256':digest(f)} for f in [photo,sign]]}
 (OUT/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
if __name__=='__main__':main()
