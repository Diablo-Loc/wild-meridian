#!/usr/bin/env python3
"""Fail closed if the geospatial/material build toolchain differs from validated versions."""
import json,sys,platform
from PIL import features
import numpy,scipy
from osgeo import gdal,ogr,osr
actual={
 'python':platform.python_version(),'numpy':numpy.__version__,'pillow':features.version('pil'),
 'scipy':scipy.__version__,'gdal':gdal.VersionInfo('RELEASE_NAME'),
 'geos':'.'.join(str(x) for x in (ogr.GetGEOSVersionMajor(),ogr.GetGEOSVersionMinor(),ogr.GetGEOSVersionMicro())),
 'proj':'.'.join(str(x) for x in (osr.GetPROJVersionMajor(),osr.GetPROJVersionMinor(),osr.GetPROJVersionMicro())),
 'webp':features.version('webp'),'libtiff':features.version('libtiff'),
 'byteorder':sys.byteorder,'machine':platform.machine()
}
expected={'python':'3.13.5','numpy':'2.2.4','pillow':'11.1.0','scipy':'1.15.3','gdal':'3.10.3','geos':'3.13.1','proj':'9.6.0','webp':'1.5.0','libtiff':'4.7.0','byteorder':'little','machine':'x86_64'}
print(json.dumps({'actual':actual,'required':expected},indent=2))
assert actual==expected, 'Asset build toolchain differs; stop before deriving data'
