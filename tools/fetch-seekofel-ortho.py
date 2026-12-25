from urllib.request import urlopen
from urllib.parse import urlencode
from io import BytesIO
from PIL import Image
im=Image.new('RGB',(1536,2048))
for j in range(2):
 for i in range(2):
  e,n=734200+1500*i,5175700-2100*(j+1)
  url='https://geoservices.buergernetz.bz.it/mapproxy/ows?'+urlencode(dict(SERVICE='WMS',VERSION='1.1.1',REQUEST='GetMap',LAYERS='p_bz-Orthoimagery:Aerial-2006-RGB',STYLES='',SRS='EPSG:25832',BBOX=f'{e},{n},{e+1500},{n+2100}',WIDTH=768,HEIGHT=1024,FORMAT='image/jpeg'))
  b=urlopen(url,timeout=65).read();t=Image.open(BytesIO(b)).convert('RGB');assert t.size==(768,1024);im.paste(t,(i*768,j*1024));print(i,j,len(b),flush=True)
import sys;im.save(sys.argv[1])
