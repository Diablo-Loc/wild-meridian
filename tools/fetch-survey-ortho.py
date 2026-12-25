"""Reproduce the input mosaic from four allowed-size OpenData WMS tiles.
Metadata & CC0 distribution: dist/media/survey-massif/SOURCE.md.
Run only for offline authoring, never requested by the website.
"""
from urllib.request import urlopen
from urllib.parse import urlencode
from io import BytesIO
from PIL import Image
import sys
im=Image.new('RGB',(2048,2048))
for k in range(4):
 x,z=k%2,k//2;e=729500+6000*x;n=5181000-6000*(z+1)
 url='https://geoservices.buergernetz.bz.it/mapproxy/ows?'+urlencode(dict(SERVICE='WMS',VERSION='1.1.1',REQUEST='GetMap',LAYERS='p_bz-Orthoimagery:Aerial-2006-RGB',STYLES='',SRS='EPSG:25832',BBOX=f'{e},{n},{e+6000},{n+6000}',WIDTH=1024,HEIGHT=1024,FORMAT='image/jpeg'))
 with urlopen(url,timeout=65) as r:b=r.read()
 tile=Image.open(BytesIO(b)).convert('RGB');assert tile.size==(1024,1024)
 im.paste(tile,(x*1024,z*1024))
im.save(sys.argv[1])
