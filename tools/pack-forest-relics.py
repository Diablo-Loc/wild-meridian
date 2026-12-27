"""Rebuild from Poly Haven CC0: python tools/pack-forest-relics.py CACHE /path/to/meshopt_simplifier.module.js"""
import json,sys,hashlib,subprocess,concurrent.futures
from pathlib import Path
from PIL import Image,ImageOps
root=Path(__file__).resolve().parents[1]; cache=Path(sys.argv[1]).resolve(); cache.mkdir(parents=True,exist_ok=True)
out=root/'dist/media/forest-relics';out.mkdir(exist_ok=True,parents=True)
src={};tasks=[];license='https://polyhaven.com/license'
def get(url,d):
 if not d.exists():subprocess.run(['curl','-fLsS','--retry','2','--max-time','90',url,'-o',str(d)],check=True)
for k in ['pine_roots','tree_stump_02','dry_branches_medium_01']:
 f=cache/(k+'.json');i=cache/(k+'-info.json');get('https://api.polyhaven.com/files/'+k,f);get('https://api.polyhaven.com/info/'+k,i)
 info=json.loads(i.read_text());g=json.loads(f.read_text())['gltf']['1k']['gltf'];src[k]={'url':'https://polyhaven.com/a/'+k,'authors':info['authors'],'files':{}}
 for name,rec in [(k+'.gltf',g)]+[(Path(n).name,v) for n,v in g['include'].items() if n.endswith('.bin') or '_diff_' in n]:
  tasks.append((k,name,rec))
def fetch(t):
 k,n,rec=t;p=cache/n;get(rec['url'],p);b=p.read_bytes();assert len(b)==rec['size'] and hashlib.md5(b).hexdigest()==rec['md5']
 src[k]['files'][n]={'url':rec['url'],'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
with concurrent.futures.ThreadPoolExecutor(6) as e:list(e.map(fetch,tasks))
atlas=Image.new('RGB',(1024,1024))
for j,n in enumerate(['pine_roots_a','pine_roots_b','tree_stump_02','dry_branches_medium_01']):
 tex=Image.open(cache/(n+'_diff_1k.jpg')).convert('RGB').resize((504,504),Image.Resampling.LANCZOS);pad=Image.new('RGB',(512,512));pad.paste(tex,(4,4))
 for i in range(4):
  pad.paste(tex.crop((0,0,1,504)),(i,4));pad.paste(tex.crop((503,0,504,504)),(508+i,4))
  pad.paste(pad.crop((0,4,512,5)),(0,i));pad.paste(pad.crop((0,507,512,508)),(0,508+i))
 atlas.paste(pad,(j%2*512,j//2*512))
atlas.save(out/'floor.webp',quality=90,method=5)
subprocess.run(['node',str(root/'tools/bake-forest-relics.mjs'),str(cache),sys.argv[2],str(out)],check=True)
manifest={'license':'CC0 1.0 Universal','license_url':license,'sources':src,'method':'Metric scan topology reduced with meshoptimizer 1.3.0, 0.1 mm position quantization, source normal and photographic albedo UV; four registered images packed into one atlas.','surfaces':json.loads((cache/'decimation.json').read_text()),'outputs':{p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in [out/'floor.webp',out/'floor.bin']}};(out/'provenance.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
