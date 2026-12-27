"""After exact integrated R2 G5 seed, generate only physical optional
source near mesh/photo in temp, verify pinned bytes and install atomically.
From integrated pilot root: /usr/bin/python3 tools/materialize-physical-twigs.py /path/to/exact-V67/dist/media
"""
from pathlib import Path
from PIL import features
import sys,numpy,scipy,PIL,hashlib,json,tempfile,shutil,subprocess,os
ROOT=Path(__file__).resolve().parents[1];SRC=Path(sys.argv[1]).resolve();DEST=ROOT/'media/canopy';SURVEY=ROOT/'media/survey'
expected=ROOT/'tools/physical-twig-expected.json';want=json.loads(expected.read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
v=want['sourceToolchain'];p=want['physicalSourceTrial'];assert '.'.join(map(str,sys.version_info[:3]))==v['python'] and numpy.__version__==v['numpy'] and scipy.__version__==v['scipy'] and PIL.__version__==v['pillow'] and features.version('webp')==v['webp'],'exact Debian toolchain required'
assert sha(ROOT/'tools/source-canopy-raster.c')==v['rasterSHA256']
for n,h in p['originalSource'].items():assert sha(SRC/n)==h,n
assert sha(DEST/'placements.json')==want['placementsSHA256']
assert sha(DEST/'fir-near.brc')==p['R2PreviousG5SHA256'],'seed original R2 G5 first'
for n,r in want['files'].items():
 if n not in ['fir-near.brc','fir-near-physical.webp']:assert (DEST/n).stat().st_size==r['bytes'] and sha(DEST/n)==r['sha256'],n
survey=json.loads((SURVEY/'survey.json').read_text());assert sha(SURVEY/'dtm-f32le.bin')==survey['assetHashes']['dtm-f32le.bin']
env={**os.environ,'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','PYTHONDONTWRITEBYTECODE':'1','PYTHONHASHSEED':'0'}
with tempfile.TemporaryDirectory(prefix='braies-physical-twigs-') as td:
 o=Path(td);subprocess.run([sys.executable,str(ROOT/'tools/bake-physical-twigs.py'),str(SRC),str(DEST),str(SURVEY),str(o)],check=True,env=env)
 for n in ['fir-near.brc','fir-near-physical.webp']:
  r=want['files'][n];assert (o/n).stat().st_size==r['bytes'] and sha(o/n)==r['sha256'],n
 for n in ['fir-near.brc','fir-near-physical.webp']:
  tmp=DEST/(n+'.verified-temp');shutil.copyfile(o/n,tmp);os.replace(tmp,DEST/n)
 tmp=DEST/'relief-manifest.json.verified-temp';shutil.copyfile(expected,tmp);os.replace(tmp,DEST/'relief-manifest.json')
 print(json.dumps({'status':'EXACT_R2_PHYSICAL_SOURCE_TWIG_ASSETS','manifestSHA256':sha(DEST/'relief-manifest.json'),'files':{n:want['files'][n]for n in ['fir-near.brc','fir-near-physical.webp']}},indent=2))
