"""After the EXACT original standalone pilot seed AND placement validation,
build candidate source canopy assets in temp; verify every chosen Debian G5
byte against pinned receipt before atomically replacing only canopy files.
Run from pilot root: /usr/bin/python3 tools/materialize-canopy-relief.py /path/to/V67/dist/media
"""
from pathlib import Path
from PIL import features
import sys,numpy,scipy,PIL,hashlib,json,tempfile,shutil,subprocess,os
ROOT=Path(__file__).resolve().parents[1]
SRC=Path(sys.argv[1]).resolve();DEST=ROOT/'media/canopy'
expected=ROOT/'tools/relief-expected.json';want=json.loads(expected.read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
v=want['sourceToolchain'];assert '.'.join(map(str,sys.version_info[:3]))==v['python'] and numpy.__version__==v['numpy'] and scipy.__version__==v['scipy'] and PIL.__version__==v['pillow'] and features.version('webp')==v['webp'],'exact toolchain required'
assert sha(ROOT/'tools/source-canopy-raster.c')==v['rasterSHA256']
for n,h in want['sourceInputs'].items():assert sha(SRC/n)==h,n
old=json.loads((DEST/'asset-manifest.json').read_text());assert sha(DEST/'placements.json')==want['placementsSHA256']
for n,h in old['files'].items():assert sha(DEST/n)==h,('seed the original source assets first',n)
env={**os.environ,'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','PYTHONDONTWRITEBYTECODE':'1','PYTHONHASHSEED':'0'}
with tempfile.TemporaryDirectory(prefix='braies-relief-') as td:
 out=Path(td);report=out/'source-proof.json';subprocess.run([sys.executable,str(ROOT/'tools/bake-canopy-relief.py'),str(SRC),str(DEST),str(out),str(report),'5'],check=True,env=env)
 # The true original fir-mid tier stays untouched, full source mid is an
 # independently optional augmentation, not the baseline replacement.
 (out/'fir-mid.brc').rename(out/'fir-mid-full.brc')
 for file,a in want['files'].items():
  p=out/file;assert p.stat().st_size==a['bytes'] and sha(p)==a['sha256'],file
 # Every original byte checked before replacing a single runtime file.
 for file in want['files']:
  src=out/file;temp=DEST/(file+'.validated-tmp');shutil.copyfile(src,temp);os.replace(temp,DEST/file)
 tmp=DEST/'relief-manifest.json.validated-tmp';shutil.copyfile(expected,tmp);os.replace(tmp,DEST/'relief-manifest.json')
 print(json.dumps({'status':'EXACT_DEBIAN_SOURCE_RELIEF_ASSETS','files':want['files'],'manifestSHA256':sha(DEST/'relief-manifest.json'),'sourceAnalysis':want['sourceAnalysis']},indent=2))
