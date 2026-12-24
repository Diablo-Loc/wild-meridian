"""Extract authored Fir Tree 01 C and Pine Tree 01 B using Blender 4.3.
blender -b -t 2 --python tools/pack-montane-stand.py -- <source dir> fir|pine
Only runtime derivatives are committed. Offline pine projections use every twig.
"""
import bpy,bmesh,array,struct,sys,json,math
import numpy as np
from pathlib import Path
src,k=sys.argv[sys.argv.index('--')+1:];src=Path(src);v='c' if k=='fir' else 'b';name=f'{k}_tree_01_{v}_LOD2'
with bpy.data.libraries.load(str((src/(k+'.blend')).resolve()),link=False)as(a,b):b.objects=[name]
ob=b.objects[0];m=ob.data;m.calc_loop_triangles();names=[mat.name for mat in m.materials]
twig=next(i for i,n in enumerate(names)if 'twig' in n);bole=next(i for i,n in enumerate(names)if 'trunk_'in n);categories=[set(range(len(names)))-{twig,bole},{bole},{twig}]
cnt=[sum(t.material_index in ids for t in m.loop_triangles)for ids in categories]
height=max(v.co.z for v in m.vertices);feet=[v.co for v in m.vertices if v.co.z<.1];x=sum(v.x for v in feet)/len(feet);y=sum(v.y for v in feet)/len(feet)
P=lambda p:((p.x-x)/height,p.z/height,-(p.y-y)/height); pack=struct.Struct('<3h3bB2h').pack
if k=='pine':
 data=array.array('f');uv=m.attributes['UVMap'].data
 for tri in m.loop_triangles:
  if tri.material_index==twig:
   for i in tri.loops:data.extend((*P(m.vertices[m.loops[i].vertex_index].co),*uv[i].vector[:2]))
 with (src/'pine-raw.f32').open('wb')as f:data.tofile(f)
for lvl,targets in [('near',[99999,2000,1 if k=='fir'else 0]),('skeleton',[72,124,0])]:
 verts=[];seen={};g=[[],[],[]]
 for group,(indices,target) in enumerate(zip(categories,targets)):
  if not target:continue
  mesh=m.copy();bm=bmesh.new();bm.from_mesh(mesh)
  bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index not in indices],context='FACES');bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
  if group==0 and lvl=='skeleton':
   visited=set();components=[]
   for vert in bm.verts:
    if vert in visited:continue
    stack=[vert];part=[];visited.add(vert)
    while stack:
     a=stack.pop();part.append(a)
     for e in a.link_edges:
      b=e.other_vert(a)
      if b not in visited:visited.add(b);stack.append(b)
    size=sum((max(v.co[j] for v in part)-min(v.co[j] for v in part))**2 for j in range(3));components.append((size,part))
   # Fit five principal branch centerlines from distinct original connected
   # components. Whole-mesh decimation at this scale creates meter-wide
   # triangles across a bent limb. Four-sided local rings cannot form fins.
   good=0
   for _,part in sorted(components,key=lambda e:-e[0]):
    if len(part)<18:continue
    pts=np.array([P(q.co) for q in part]);rr=np.linalg.norm(pts[:,[0,2]],axis=1);begin=pts[np.argmin(rr)];far=pts[np.argmax(np.linalg.norm(pts-begin,axis=1))]
    axis=far-begin;span=np.linalg.norm(axis)
    if span<.035 or rr.min()>.13:continue
    axis/=span;D=(pts-begin)@axis;low=np.percentile(D,1);high=np.percentile(D,99)
    if high-low<.03:continue
    oldring=None
    for j in range(4):
     t=j/3;d=low+(high-low)*t;nn=pts[np.argsort(abs(D-d))[:max(5,len(pts)//16)]];center=np.median(nn,axis=0)
     side=np.cross(axis,np.array([0.,1.,0.]) if abs(axis[1])<.92 else np.array([1.,0.,0.]));side/=max(1e-8,np.linalg.norm(side));cross=np.cross(axis,side)
     delta=nn-center;measure=np.median(np.hypot(delta@side,delta@cross));radius=np.clip(measure,.0004,.0041)*(1-.82*t)
     ring=[]
     for q in range(5):
      theta=q/4*math.tau;n=math.cos(theta)*side+math.sin(theta)*cross;a=center+radius*n
      key=pack(*np.round(a*16384).astype(int),*np.round(n*127).astype(int),0,round(q/4*4096),round(t*4096))
      if key not in seen:seen[key]=len(verts);verts.append(key)
      ring.append(seen[key])
     if oldring:
      for q in range(4):g[0].extend([oldring[q],oldring[q+1],ring[q],oldring[q+1],ring[q+1],ring[q]])
     oldring=ring
    good+=1
    if good==5:break
   bm.free();continue
  bm.to_mesh(mesh);bm.free();mesh.calc_loop_triangles();obj=bpy.data.objects.new('bounded lod',mesh);bpy.context.collection.objects.link(obj)
  if group<2 and len(mesh.loop_triangles)>target:
   dec=obj.modifiers.new('preserve branch and trunk shape','DECIMATE');dec.ratio=target/len(mesh.loop_triangles);bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.modifier_apply(modifier=dec.name);obj.select_set(False)
  mesh=obj.data;mesh.calc_loop_triangles();uv=mesh.attributes['UVMap'].data;n=mesh.corner_normals
  for tri in mesh.loop_triangles:
   for i in tri.loops:
    a=P(mesh.vertices[mesh.loops[i].vertex_index].co);b=n[i].vector;t=uv[i].vector
    key=pack(*(round(q*16384)for q in a),round(b.x*127),round(b.z*127),round(-b.y*127),0,round(t.x*4096),round(t.y*4096))
    if key not in seen:seen[key]=len(verts);verts.append(key)
    g[group].append(seen[key])
  bpy.data.objects.remove(obj,do_unlink=True)
 ix=sum(g,[]);assert len(verts)<65536
 (src/(k+'-'+lvl+'.bin')).write_bytes(struct.pack('<4sIIII',b'WMF2',len(verts),*map(len,g))+b''.join(verts)+struct.pack(f'<{len(ix)}H',*ix));print(name,lvl,[len(s)//3 for s in g],flush=True)
(src/(k+'-source.json')).write_text(json.dumps(dict(object=name,height_m=height,source_triangles=cnt,source_materials=names)))
