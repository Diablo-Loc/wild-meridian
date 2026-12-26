"""Pack confirmed source scans into local material/data atlases. Never served on demand."""
from PIL import Image
from pathlib import Path
import sys,json,hashlib
S=Path(sys.argv[1]);K=Path(sys.argv[2]);D=Path(__file__).resolve().parents[1]/'dist/media/alpine-sward'
def load(f,n): return Image.open(f).convert('RGB').resize((n,n),Image.Resampling.LANCZOS)
def checksum(f):return hashlib.sha256(Path(f).read_bytes()).hexdigest()
atlas=Image.new('RGB',(512,2048));ref=[];i=0
for name in ['aerial_grass_rock','grass_ground']:
 meta=json.load(open(S/(name+'.json')));ref.append({'asset':name,'author':meta['info']['authors'],'source':'https://polyhaven.com/a/'+name,'dimensions_mm':meta['info']['dimensions'],'files':meta['files']})
 for a in ['Diffuse','nor_gl']:
  im=load(S/(name+'-'+a+'.jpg'),512)
  if a=='nor_gl':im=Image.merge('RGB',(im.getchannel('R'),im.getchannel('G'),load(S/(name+'-Rough.jpg'),512).convert('L')))
  atlas.paste(im,(0,i*512));i+=1
atlas.save(D/'sward-scans.webp',lossless=False,quality=93,method=6)
for x in [('diff','stone-color'),('nor_gl','stone-normal')]:
 im=load(K/('rock_moss_set_01_'+x[0]+'_1k.jpg'),768);im.save(D/(x[1]+'.webp'),quality=93,method=6)
info=json.load(open(K.parent/'rock-info.json'));d=json.load(open(K.parent/'rock-files.json'))['gltf']['1k']['gltf'];files={k:{'url':v['url'],'md5':v['md5'],'sha256':checksum(K/k.split('/')[-1])}for k,v in d['include'].items()if 'rough' not in k};files['source.gltf']={'url':d['url'],'md5':d['md5'],'sha256':checksum(K/'source.gltf')}
ref.append({'asset':'rock_moss_set_01','author':info['authors'],'source':'https://polyhaven.com/a/rock_moss_set_01','source_triangles':info['polycount'],'files':files})
(D/'provenance.json').write_text(json.dumps({'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','assets':ref,'outputs':{x.name:checksum(x) for x in sorted(D.glob('*'))if x.suffix in ('.webp','.bin')}},indent=2)+'\n')
