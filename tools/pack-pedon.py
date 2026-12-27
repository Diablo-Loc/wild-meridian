#!/usr/bin/env python3
"""Bake registered tiled soil assemblages (no new runtime samples). Usage: python tools/pack-pedon.py CACHE
Source cache may be empty; official public endpoints only. Pillow and numpy required."""
from pathlib import Path
import json,hashlib,sys,subprocess,concurrent.futures
import numpy as np
from PIL import Image
base=Path(__file__).resolve().parents[1]; dest=base/'dist/media/pedon';dest.mkdir(parents=True,exist_ok=True)
cache=Path(sys.argv[1]);cache.mkdir(parents=True,exist_ok=True)
def get(url,p):
 if not p.exists():subprocess.run(['curl','-fLsS','--retry','2','--max-time','55',url,'-o',str(p)],check=True)
def sha(b):return hashlib.sha256(b).hexdigest()
meta={}; old=json.loads((base/'dist/media/humus/provenance.json').read_text())
N=768;n=np.arange(N)/N;y,x=np.meshgrid(n,n,indexing='ij');pi2=2*np.pi
def tiled(a,reps):
 m=N//reps;a=np.asarray(a.resize((m,m),Image.Resampling.LANCZOS),np.float32)/255;return np.tile(a,(reps,reps,1))
def make(k,oldid,name,nold):
 f=cache/(k+'.json');i=cache/(k+'-info.json');get('https://api.polyhaven.com/files/'+k,f);get('https://api.polyhaven.com/info/'+k,i)
 files=json.loads(f.read_text());info=json.loads(i.read_text());src={};maps={}
 for ch in ['Diffuse','nor_gl','arm','Displacement']:
  row=files[ch]['1k']['jpg'];p=cache/(k+'-'+ch+'.jpg');get(row['url'],p);b=p.read_bytes();assert len(b)==row['size'] and hashlib.md5(b).hexdigest()==row['md5']
  src[ch]={**row,'sha256':sha(b)};maps[ch]=tiled(Image.open(p).convert('RGB'),2)
 # Each habitat spans exactly two registered captures. Older duff and moss
 # fill the interstices: no procedural roots, needles, leaf shapes or colour.
 floor=np.array(maps['Diffuse']);ms=np.dstack([maps['nor_gl'][:,:,:2],maps['arm'][:,:,1],maps['arm'][:,:,0]])
 op=base/'dist/media/humus';oc=tiled(Image.open(op/(oldid+'-albedo.webp')).convert('RGB'),nold);os=tiled(Image.open(op/(oldid+'-surface.webp')).convert('RGBA'),nold)
 h=maps['Displacement'][:,:,0];h=np.clip((h-np.quantile(h,.08))/max(.005,np.quantile(h,.9)-np.quantile(h,.08)),0,1)
 # Strictly periodic masks with relief-dependent edges. Roots only break
 # through the older moss horizons where the scanned root relief is highest.
 patch=.50+.19*np.sin(pi2*(x+y)+.4)+.16*np.cos(pi2*(x-2*y)+1.7)+.12*np.sin(pi2*(2*x+y)-.4)
 if name=='roots':
  w=np.clip((patch+.38*(h-.51)-.40)/.18,0,1)
 else:
  # Preserve conifer duff over most yellow autumn litter, while retaining
  # exposed sand, actual stone grains and occasional deciduous leaves.
  sat=np.clip((floor[:,:,0]-floor[:,:,2]-.24)*2.8,0,1)
  w=np.clip((patch+.30*(h-.55)-.34*sat-.42)/.20,0,1)
 w=w*w*(3-2*w);w=w[:,:,None]
 def tolinear(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
 def tosrgb(c):return np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,0)**(1/2.4)-.055)
 color=tosrgb(tolinear(floor)*w+tolinear(oc)*(1-w));surface=ms*w+os*(1-w)
 outputs={}
 for tag,a in [('albedo',color),('surface',surface)]:
  p=dest/(name+'-'+tag+'.webp');Image.fromarray(np.uint8(np.clip(a,0,1)*255+.5)).save(p,quality=84 if tag=='surface' else 88,method=5,exact=True);b=p.read_bytes();outputs[p.name]={'bytes':len(b),'sha256':sha(b)}
 meta[k]={'authors':info['authors'],'url':'https://polyhaven.com/a/'+k,'source_span_m':round(info['dimensions'][0]/1000,3),'tile_span_m':round(2*info['dimensions'][0]/1000,3),'input_maps':src,'mixed_with':next(m['source'] for m in old['assets'] if oldid+'-albedo.webp' in m['outputs']),'original_humus_provenance':'../humus/provenance.json','source_area_fraction':round(float(w.mean()),4),'outputs':outputs}
with concurrent.futures.ThreadPoolExecutor(2) as e:list(e.map(lambda a:make(*a),[('roots','moss','roots',1),('forest_floor','duff','mineral',3)]))
(dest/'provenance.json').write_text(json.dumps({'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','method':'2 by 2 measured repeat, cross-layer relief seams, sRGB-to-linear albedo blend; registered GL normalXY/roughness/AO, no baked lights or generative imagery. Original moss and duff retain their existing CC0 license.','sources':meta},sort_keys=True,indent=2)+'\n')
