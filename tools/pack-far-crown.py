"""Deterministic orthographic bakes from the game's own CC0 photographic boughs.

Three full-crown variants reuse the existing 3D spruce and bark geometry.
This is asset preparation, not a game screenshot or user image. Runtime
cards retain dynamic sun/fog, no baked sky or directional light.
"""
import hashlib
import json
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

ROOT=Path(__file__).resolve().parents[1]
DIR=ROOT/'dist/media/fir'
OUT=DIR/'far-crowns.png'
W,H=256,512 # supersampled tile, 128 × 256 output
HALF=.30
BOTTOM,TOP=-.020,1.028
SOURCES=[DIR/'boughs.webp',DIR/'needles.webp',DIR/'bark.webp',DIR/'tree.bin',
 ROOT/'dist/photographic-spruce.mjs',ROOT/'dist/fir.mjs']
SEEDS=[72,7201,14330]
ANGLES=[.13,1.07,2.19]
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
JS="""
import {readFileSync} from 'node:fs';
import {photographicSpruce} from './dist/photographic-spruce.mjs';
import {decodeFir} from './dist/fir.mjs';
function photo(g){return {p:Array.from(g.attributes.position.array),uv:Array.from(g.attributes.uv.array),
 c:Array.from(g.attributes.color.array)};}
const file=readFileSync('dist/media/fir/tree.bin'),g=decodeFir(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const p=g.attributes.position,uv=g.attributes.uv,h=g.boundingBox.max.y;
function part(group,slender){
 const P=[],U=[];
 for(let i=group.start;i<group.start+group.count;i++){
  const j=g.index.getX(i);
  P.push(p.getX(j)*slender/h,p.getY(j)/h,p.getZ(j)*slender/h);
  U.push(uv.getX(j),uv.getY(j));
 }
 return {p:P,uv:U,c:null};
}
const seeds=[72,7201,14330],forms=[.58,.64,.56];console.log(JSON.stringify(seeds.map((s,i)=>[
 photo(photographicSpruce(s,true)),part(g.groups[1],forms[i]),part(g.groups[0],forms[i])])));
"""
def read_texture(path):return np.array(Image.open(path).convert('RGBA'),dtype=np.float32)/255.
def raster(mesh,tex,angle,depth,rgba,bark=False,alpha_cut=.35):
    pos=np.array(mesh['p'],dtype=np.float32).reshape(-1,3)
    uv=np.array(mesh['uv'],dtype=np.float32).reshape(-1,2)
    color=np.array(mesh['c'],dtype=np.float32).reshape(-1,3) if mesh['c'] is not None else np.ones_like(pos)
    # Rotate the whole tree around vertical before a front orthographic projection.
    c,s=np.cos(angle),np.sin(angle)
    xx=pos[:,0]*c+pos[:,2]*s;zz=-pos[:,0]*s+pos[:,2]*c
    xy=np.stack(((xx+HALF)/(2*HALF)*W,(TOP-pos[:,1])/(TOP-BOTTOM)*H),axis=1)
    th,tw=tex.shape[:2]
    for i in range(0,len(pos),3):
        p=xy[i:i+3];z=zz[i:i+3];u=uv[i:i+3];col=color[i:i+3]
        left=max(0,int(np.floor(p[:,0].min())));right=min(W-1,int(np.ceil(p[:,0].max())))
        top=max(0,int(np.floor(p[:,1].min())));bottom=min(H-1,int(np.ceil(p[:,1].max())))
        if right<left or bottom<top:continue
        a,b=p[1]-p[0],p[2]-p[0];det=a[0]*b[1]-a[1]*b[0]
        if abs(det)<1e-7:continue
        X,Y=np.meshgrid(np.arange(left,right+1,dtype=np.float32)+.5,np.arange(top,bottom+1,dtype=np.float32)+.5)
        X-=p[0,0];Y-=p[0,1]
        w1=(X*b[1]-Y*b[0])/det;w2=(a[0]*Y-a[1]*X)/det;w0=1-w1-w2
        inside=(w0>=0)&(w1>=0)&(w2>=0)
        if not np.any(inside):continue
        weights=np.stack([w0,w1,w2],axis=-1)
        dz=weights@z;local=depth[top:bottom+1,left:right+1]
        front=inside&(dz>local)
        if not np.any(front):continue
        texuv=weights@u
        tx=np.clip((np.mod(texuv[:,:,0],1)*tw).astype(int),0,tw-1)
        ty=np.clip(((1-np.mod(texuv[:,:,1],1))*th).astype(int),0,th-1)
        px=tex[ty,tx];front&=(px[:,:,3]>(.001 if bark else alpha_cut))
        if not np.any(front):continue
        rgb=px[:,:,:3]
        # A mild neutral depth grade retains interior volume, while not baking
        # sun direction; texture remains true-color sRGB after conversion.
        lin=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
        tint=weights@col
        shade=np.clip(.86+dz*.42,.74,.96)
        lin=np.clip(lin*tint*shade[:,:,None]*(.72 if bark else .79)*(np.array([.91,.96,1.38]) if not bark else 1),0,1)
        srgb=np.where(lin<=.0031308,lin*12.92,1.055*lin**(1/2.4)-.055)
        local[front]=dz[front]
        dest=rgba[top:bottom+1,left:right+1]
        dest[front,:3]=np.rint(srgb[front]*255).astype(np.uint8)
        dest[front,3]=255

def main():
    meshes=json.loads(subprocess.check_output(['node','--input-type=module','-e',JS],cwd=ROOT,text=True))
    leaf=read_texture(SOURCES[0]);needle=read_texture(SOURCES[1]);wood=read_texture(SOURCES[2])
    atlas=Image.new('RGBA',(512,256));stats=[]
    for tile,(mesh,angle) in enumerate(zip(meshes,ANGLES)):
        rgba=np.zeros((H,W,4),dtype=np.uint8);depth=np.full((H,W),-999.,dtype=np.float32)
        # z-buffer compositing, so trunks do not occlude foreground foliage.
        raster(mesh[2],wood,angle,depth,rgba,True);raster(mesh[1],needle,angle,depth,rgba,False,.46);raster(mesh[0],leaf,angle,depth,rgba,False,.37)
        image=Image.fromarray(rgba,'RGBA').resize((128,256),Image.Resampling.LANCZOS)
        data=np.array(image)
        # Premultiplied resampling preserves sparse sprays. Fill RGB in empty
        # texels from the closest valid crown so mipmaps never sample black halos.
        solid=data[:,:,3]>=100
        if solid.sum()<100:raise RuntimeError('Empty crown')
        nearest=distance_transform_edt(~solid,return_distances=False,return_indices=True)
        rgb=data[nearest[0],nearest[1],:3]
        m=np.clip(data[:,:,3:4].astype(float)/100,0,1)
        data[:,:,:3]=np.rint(data[:,:,:3]*m+rgb*(1-m)).astype(np.uint8)
        atlas.paste(Image.fromarray(data,'RGBA'),(tile*128,0))
        stats.append({'seed':SEEDS[tile],'angle':angle,'coverage':round(float(np.mean(data[:,:,3]/255)),4),
                      'opaque_pixels':int(solid.sum())})
    # Unused tile copies the first independently, avoids clear-edge atlas bleed.
    atlas.paste(atlas.crop((0,0,128,256)),(384,0));atlas.save(OUT,'PNG',optimize=True)
    meta={'license':'CC0-1.0','license_url':'https://polyhaven.com/license','assets':
        [{'name':'Fir Sapling Medium / original photographic bough derivative','authors':['Rico Cilliers','Rob Tuytel'],'page':'https://polyhaven.com/a/fir_sapling_medium'},
         {'name':'Fir Sapling Medium / source mesh and bark','authors':['Rico Cilliers','Rob Tuytel'],'page':'https://polyhaven.com/a/fir_sapling_medium'}],
        'description':'Three orthographic crowns rendered with deterministic CPU depth/alpha rasterization from CC0 fir mesh and original mature photographic bough geometry, existing local CC0 textures, no sky or directional sun. Premultiplied 2x downsampling and transparent RGB bleed. One 512x256 RGBA atlas; tile 3 duplicate of tile 0.',
        'local_bounds':[-HALF,BOTTOM,HALF,TOP],'variants':stats,
        'sources':[{'path':str(p.relative_to(ROOT)),'sha256':digest(p)} for p in SOURCES],
        'files':[{'name':OUT.name,'size':OUT.stat().st_size,'sha256':digest(OUT)}]}
    (DIR/'far-crowns-provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
if __name__=='__main__':main()
