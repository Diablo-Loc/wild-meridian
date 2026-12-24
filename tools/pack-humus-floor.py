#!/usr/bin/env python3
"""Convert official Poly Haven photographic PBR scans; Pillow, curl. Usage: script CACHE."""
from pathlib import Path
import json,hashlib,subprocess,sys,concurrent.futures
from PIL import Image
here=Path(__file__).resolve().parents[1]
dst=here/'dist/media/humus';dst.mkdir(parents=True,exist_ok=True)
cache=Path(sys.argv[1]);cache.mkdir(parents=True,exist_ok=True)
def get(url,dest):
 if not dest.exists():subprocess.run(['curl','--fail','--silent','--show-error','--location','--retry','2','--max-time','90',url,'-o',str(dest)],check=True)
def digest(b,algo='sha256'):return hashlib.new(algo,b).hexdigest()
pairs=[('forest_leaves_02','moss'),('forest_leaves_04','duff')]
def run(pair):
 k,tag=pair; files=cache/(k+'.json');get('https://api.polyhaven.com/files/'+k,files);files=json.loads(files.read_bytes())
 meta=cache/(k+'-info.json');get('https://api.polyhaven.com/info/'+k,meta);meta=json.loads(meta.read_bytes())
 asset={'id':k,'authors':meta['authors'],'source':'https://polyhaven.com/a/'+k,'dimensions_m':[round(i/1000,3) for i in meta['dimensions'][:2]],'inputs':{},'outputs':{}}
 imgs={}
 for channel in ['Diffuse','nor_gl','Rough','AO']:
  actual=next(c for c in files if c.lower()==channel.lower());v=files[actual]['1k']['jpg'];f=cache/Path(v['url']).name;get(v['url'],f);b=f.read_bytes()
  assert digest(b,'md5')==v['md5'] and len(b)==v['size'],f
  asset['inputs'][channel]={**v,'sha256':digest(b)}
  imgs[channel]=Image.open(f).convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
 maps={'albedo':imgs['Diffuse'],'surface':Image.merge('RGBA',(*imgs['nor_gl'].split()[:2],imgs['Rough'].getchannel(0),imgs['AO'].getchannel(0)))}
 for suffix,im in maps.items():
  name=f'{tag}-{suffix}.webp';f=dst/name;im.save(f,'WEBP',quality=91 if suffix=='surface' else 90,method=6,exact=True)
  b=f.read_bytes();asset['outputs'][name]={'bytes':len(b),'sha256':digest(b)}
 return asset
with concurrent.futures.ThreadPoolExecutor(2) as pool:assets=list(pool.map(run,pairs))
(dst/'provenance.json').write_text(json.dumps({'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','conversion':'1k source JPGs to 768px WebP; unlit sRGB albedo; OpenGL normal XY, roughness and AO packed into linear RGBA. No generated pixels other than resampling and compression.','assets':assets},indent=2)+'\n')
